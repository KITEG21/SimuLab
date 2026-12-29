using System.Text.Json;
using CncAcademy.Domain.Common;
using CncAcademy.Domain.Machines;
using CncAcademy.Infrastructure.Configuration;
using CncAcademy.Infrastructure.Persistence;
using CncAcademy.Infrastructure.Realtime;
using CncAcademy.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace CncAcademy.Infrastructure.Simulation;

public enum IngestionOutcome
{
    Accepted = 0,
    Duplicate = 1,
    Ignored = 2,
    Rejected = 3
}

public sealed record IngestionResult(IngestionOutcome Outcome, string? Message = null, Guid? SessionId = null)
{
    public bool Changed => Outcome == IngestionOutcome.Accepted;
}

public interface IEventIngestionService
{
    Task<IngestionResult> IngestAsync(SimulationEventDto envelope, CancellationToken cancellationToken = default);
}

/// <summary>
/// Single write path for simulator events. Enforces event-id idempotency (business rule:
/// duplicate events must never double-count production), applies the event to the
/// domain aggregates, persists an append-only audit row and publishes realtime updates.
/// </summary>
public sealed class EventIngestionService : IEventIngestionService
{
    // Events of one session must be applied in order (counters, open stops), but different sessions are
    // independent: a fixed set of locks striped by session lets learners' events be ingested in parallel
    // without growing a lock per session. Cross-instance duplicates are stopped by the unique index on
    // machine_events.event_id.
    private static readonly SemaphoreSlim[] Gates = Enumerable.Range(0, 64).Select(_ => new SemaphoreSlim(1, 1)).ToArray();

    private static SemaphoreSlim GateFor(SimulationEventDto envelope)
    {
        var key = envelope.SessionId?.GetHashCode() ?? StringComparer.Ordinal.GetHashCode(envelope.MachineCode ?? string.Empty);
        return Gates[(key & int.MaxValue) % Gates.Length];
    }

    private readonly AppDbContext _db;
    private readonly IRealtimePublisher _realtime;
    private readonly IOeeService _oee;
    private readonly SimulationOptions _options;
    private readonly ILogger<EventIngestionService> _logger;

    public EventIngestionService(
        AppDbContext db,
        IRealtimePublisher realtime,
        IOeeService oee,
        IOptions<SimulationOptions> options,
        ILogger<EventIngestionService> logger)
    {
        _db = db;
        _realtime = realtime;
        _oee = oee;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<IngestionResult> IngestAsync(SimulationEventDto envelope, CancellationToken cancellationToken = default)
    {
        if (envelope.EventId == Guid.Empty)
        {
            return new IngestionResult(IngestionOutcome.Rejected, "El evento no tiene un identificador válido.");
        }

        if (!MachineEventTypes.TryParseTopicName(envelope.Type, out var eventType))
        {
            return new IngestionResult(IngestionOutcome.Rejected, $"Tipo de evento desconocido: '{envelope.Type}'.");
        }

        var gate = GateFor(envelope);
        await gate.WaitAsync(cancellationToken);
        try
        {
            if (await _db.MachineEvents.AnyAsync(e => e.EventId == envelope.EventId, cancellationToken))
            {
                return new IngestionResult(IngestionOutcome.Duplicate, "Evento duplicado ignorado.", envelope.SessionId);
            }

            var machine = await _db.Machines
                .FirstOrDefaultAsync(m => m.Code == envelope.MachineCode, cancellationToken);
            if (machine is null)
            {
                return new IngestionResult(IngestionOutcome.Rejected, $"Máquina desconocida: '{envelope.MachineCode}'.");
            }

            SimulationSession? session = null;
            if (envelope.SessionId is { } sessionId)
            {
                session = await _db.SimulationSessions
                    .FirstOrDefaultAsync(s => s.Id == sessionId && s.MachineId == machine.Id, cancellationToken);
            }

            var occurredAt = envelope.OccurredAt == default ? DateTimeOffset.UtcNow : envelope.OccurredAt;
            if (session is not null && envelope.ElapsedSeconds is { } elapsed && elapsed > session.SimulatedSeconds)
            {
                session.SimulatedSeconds = elapsed;
            }
            var payloadJson = envelope.Data.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
                ? "{}"
                : envelope.Data.GetRawText();

            if (eventType == MachineEventType.Telemetry && !_options.PersistTelemetryEvents)
            {
                if (session is not null)
                {
                    session.LastEventAt = occurredAt;
                    await _db.SaveChangesAsync(cancellationToken);
                }

                await PublishTelemetryAsync(machine, envelope, session?.UserId, cancellationToken);
                return new IngestionResult(IngestionOutcome.Accepted, SessionId: session?.Id);
            }

            var record = new MachineEvent
            {
                EventId = envelope.EventId,
                MachineId = machine.Id,
                SimulationSessionId = session?.Id,
                Type = eventType,
                State = null,
                PayloadJson = payloadJson,
                OccurredAt = occurredAt,
                ProcessedAt = DateTimeOffset.UtcNow
            };
            _db.MachineEvents.Add(record);

            // Each learner has a private instance of the machine: run the handlers on this session's state.
            if (session is not null)
            {
                machine.State = session.MachineState;
            }

            var changed = eventType switch
            {
                MachineEventType.Production => await ApplyProductionAsync(machine, session, envelope, occurredAt, cancellationToken),
                MachineEventType.StateChanged => ApplyStateChanged(machine, envelope),
                MachineEventType.AlarmRaised => await ApplyAlarmRaisedAsync(machine, session, envelope, occurredAt, cancellationToken),
                MachineEventType.AlarmCleared => await ApplyAlarmClearedAsync(machine, session, envelope, occurredAt, cancellationToken),
                MachineEventType.DowntimeStarted => await ApplyDowntimeStartedAsync(machine, session, envelope, occurredAt, cancellationToken),
                MachineEventType.DowntimeEnded => await ApplyDowntimeEndedAsync(machine, session, envelope, occurredAt, cancellationToken),
                MachineEventType.SessionStarted => ApplySessionStarted(machine, session, envelope, occurredAt),
                MachineEventType.SessionCompleted => await ApplySessionCompletedAsync(machine, session, envelope, occurredAt, cancellationToken),
                MachineEventType.Telemetry => ApplyTelemetry(session, occurredAt),
                MachineEventType.FaultInjected => true,
                _ => false
            };

            if (session is not null)
            {
                session.MachineState = machine.State;
            }

            await _db.SaveChangesAsync(cancellationToken);

            await _realtime.PublishAsync("MachineEvent", ToNotification(machine, envelope, eventType, occurredAt), session?.UserId, cancellationToken);

            if (eventType == MachineEventType.Telemetry)
            {
                await PublishTelemetryAsync(machine, envelope, session?.UserId, cancellationToken);
            }

            if (changed && session is not null)
            {
                await PublishOeeAsync(machine, session, occurredAt, cancellationToken);
            }

            return new IngestionResult(IngestionOutcome.Accepted, SessionId: session?.Id);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            _logger.LogDebug("Duplicate simulation event {EventId} ignored by unique index.", envelope.EventId);
            return new IngestionResult(IngestionOutcome.Duplicate, "Evento duplicado ignorado.", envelope.SessionId);
        }
        finally
        {
            gate.Release();
        }
    }

    private async Task<bool> ApplyProductionAsync(
        Machine machine,
        SimulationSession? session,
        SimulationEventDto envelope,
        DateTimeOffset occurredAt,
        CancellationToken cancellationToken)
    {
        if (session is null || !session.IsActive)
        {
            return false;
        }

        var payload = Deserialize<ProductionPayload>(envelope.Data);
        if (payload is null)
        {
            return false;
        }

        var count = Math.Max(0, payload.Count);
        var scrap = Math.Clamp(payload.ScrapCount, 0, count);
        var good = count - scrap;

        session.TotalCount += count;
        session.ScrapCount += scrap;
        session.GoodCount += good;
        session.LastEventAt = occurredAt;

        _db.ProductionRecords.Add(new ProductionRecord
        {
            MachineId = machine.Id,
            SimulationSessionId = session.Id,
            Count = count,
            ScrapCount = scrap,
            CycleSeconds = Math.Max(0, payload.CycleSeconds),
            RecordedAt = occurredAt
        });

        if (count > 0 && machine.State is MachineOperationalState.Idle or MachineOperationalState.Paused)
        {
            machine.State = MachineOperationalState.Running;
        }

        await _realtime.PublishAsync("Production", new ProductionNotification(
            session.Id,
            machine.Id,
            machine.Code,
            count,
            session.TotalCount,
            session.GoodCount,
            session.ScrapCount,
            occurredAt), session?.UserId, cancellationToken);

        return true;
    }

    private bool ApplyStateChanged(Machine machine, SimulationEventDto envelope)
    {
        var payload = Deserialize<StatePayload>(envelope.Data);
        if (payload is null || !Enum.TryParse<MachineOperationalState>(payload.State, true, out var state))
        {
            return false;
        }

        machine.State = state;
        return true;
    }

    private async Task<bool> ApplyAlarmRaisedAsync(
        Machine machine,
        SimulationSession? session,
        SimulationEventDto envelope,
        DateTimeOffset occurredAt,
        CancellationToken cancellationToken)
    {
        var payload = Deserialize<AlarmPayload>(envelope.Data);
        if (payload is null)
        {
            return false;
        }

        var severity = Enum.TryParse<AlarmSeverity>(payload.Severity, true, out var parsed)
            ? parsed
            : AlarmSeverity.Warning;

        var alarm = new Alarm
        {
            MachineId = machine.Id,
            SimulationSessionId = session?.Id,
            Code = payload.Code,
            Severity = severity,
            Message = payload.Message,
            Source = payload.Source,
            RaisedAt = occurredAt
        };
        _db.Alarms.Add(alarm);
        session?.LastEventAt = occurredAt;

        // Only a critical alarm stops the machine; a warning (e.g. high vibration) is a call to act while it keeps cutting.
        if (severity >= AlarmSeverity.Critical)
        {
            machine.State = MachineOperationalState.Alarm;
        }

        await _realtime.PublishAsync("Alarm", new AlarmNotification(
            alarm.Id,
            machine.Id,
            machine.Code,
            session?.Id,
            alarm.Code,
            alarm.Severity.ToString(),
            alarm.Message,
            alarm.Source,
            alarm.RaisedAt,
            true), session?.UserId, cancellationToken);

        return true;
    }

    private async Task<bool> ApplyAlarmClearedAsync(
        Machine machine,
        SimulationSession? session,
        SimulationEventDto envelope,
        DateTimeOffset occurredAt,
        CancellationToken cancellationToken)
    {
        var payload = Deserialize<AlarmClearedPayload>(envelope.Data);
        if (payload is null)
        {
            return false;
        }

        var alarm = await _db.Alarms
            .Where(a => a.MachineId == machine.Id && a.Code == payload.Code && a.ClearedAt == null)
            .OrderByDescending(a => a.RaisedAt)
            .FirstOrDefaultAsync(cancellationToken);

        alarm?.Clear(occurredAt);
        session?.LastEventAt = occurredAt;

        if (machine.State == MachineOperationalState.Alarm)
        {
            machine.State = session?.Status == SimulationStatus.Paused
                ? MachineOperationalState.Paused
                : MachineOperationalState.Running;
        }

        if (alarm is not null)
        {
            await _realtime.PublishAsync("Alarm", new AlarmNotification(
                alarm.Id,
                machine.Id,
                machine.Code,
                session?.Id,
                alarm.Code,
                alarm.Severity.ToString(),
                alarm.Message,
                alarm.Source,
                alarm.RaisedAt,
                false), session?.UserId, cancellationToken);
        }

        return alarm is not null;
    }

    private async Task<bool> ApplyDowntimeStartedAsync(
        Machine machine,
        SimulationSession? session,
        SimulationEventDto envelope,
        DateTimeOffset occurredAt,
        CancellationToken cancellationToken)
    {
        if (session is null || !session.IsActive)
        {
            return false;
        }

        var payload = Deserialize<DowntimePayload>(envelope.Data);
        if (payload is null)
        {
            return false;
        }

        var category = Enum.TryParse<DowntimeCategory>(payload.Category, true, out var parsed)
            ? parsed
            : DowntimeCategory.Unplanned;

        var downtime = new DowntimeRecord
        {
            MachineId = machine.Id,
            SimulationSessionId = session.Id,
            Reason = payload.Reason,
            Category = category,
            StartedAt = occurredAt
        };
        _db.DowntimeRecords.Add(downtime);
        session.LastEventAt = occurredAt;
        session.CurrentDowntimeStartedAt = occurredAt;
        session.CurrentDowntimeCategory = category;
        session.CurrentDowntimeStartedSimSeconds = envelope.ElapsedSeconds;
        machine.State = category == DowntimeCategory.Planned
            ? MachineOperationalState.Maintenance
            : MachineOperationalState.Alarm;

        await _realtime.PublishAsync("Downtime", new DowntimeNotification(
            machine.Id,
            machine.Code,
            session.Id,
            downtime.Reason,
            category.ToString(),
            downtime.StartedAt,
            null,
            0), session?.UserId, cancellationToken);

        return true;
    }

    private async Task<bool> ApplyDowntimeEndedAsync(
        Machine machine,
        SimulationSession? session,
        SimulationEventDto envelope,
        DateTimeOffset occurredAt,
        CancellationToken cancellationToken)
    {
        if (session is null)
        {
            return false;
        }

        var downtime = await _db.DowntimeRecords
            .Where(d => d.SimulationSessionId == session.Id && d.EndedAt == null)
            .OrderByDescending(d => d.StartedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (downtime is null)
        {
            return false;
        }

        if (envelope.ElapsedSeconds is { } elapsed && session.CurrentDowntimeStartedSimSeconds is { } simStart)
        {
            downtime.End(occurredAt, elapsed - simStart);
        }
        else
        {
            downtime.End(occurredAt);
        }

        if (downtime.Category == DowntimeCategory.Planned)
        {
            session.PlannedDowntimeSeconds += downtime.DurationSeconds;
        }
        else
        {
            session.UnplannedDowntimeSeconds += downtime.DurationSeconds;
        }

        session.CurrentDowntimeStartedAt = null;
        session.CurrentDowntimeCategory = null;
        session.CurrentDowntimeStartedSimSeconds = null;
        session.LastEventAt = occurredAt;
        machine.State = session.Status == SimulationStatus.Paused
            ? MachineOperationalState.Paused
            : MachineOperationalState.Running;

        await _realtime.PublishAsync("Downtime", new DowntimeNotification(
            machine.Id,
            machine.Code,
            session.Id,
            downtime.Reason,
            downtime.Category.ToString(),
            downtime.StartedAt,
            downtime.EndedAt,
            Math.Round(downtime.DurationSeconds, 1)), session?.UserId, cancellationToken);

        return true;
    }

    private bool ApplySessionStarted(Machine machine, SimulationSession? session, SimulationEventDto envelope, DateTimeOffset occurredAt)
    {
        if (session is null)
        {
            return false;
        }

        session.LastEventAt = occurredAt;
        machine.State = session.Status == SimulationStatus.Paused
            ? MachineOperationalState.Paused
            : MachineOperationalState.Running;
        return true;
    }

    private async Task<bool> ApplySessionCompletedAsync(
        Machine machine,
        SimulationSession? session,
        SimulationEventDto envelope,
        DateTimeOffset occurredAt,
        CancellationToken cancellationToken)
    {
        if (session is null || !session.IsActive)
        {
            return false;
        }

        var payload = Deserialize<SessionCompletedPayload>(envelope.Data);
        var reason = string.IsNullOrWhiteSpace(payload?.Reason) ? "Ciclo de producción finalizado" : payload!.Reason;

        session.Complete(occurredAt, reason);
        machine.State = MachineOperationalState.Idle;

        var snapshot = _oee.CreateSnapshot(session, machine.IdealCycleTimeSeconds, DateTimeOffset.UtcNow);
        _db.OeeSnapshots.Add(snapshot);

        await _realtime.PublishAsync("SessionState", ToSessionState(machine, session), session?.UserId, cancellationToken);
        return true;
    }

    private bool ApplyTelemetry(SimulationSession? session, DateTimeOffset occurredAt)
    {
        if (session is null)
        {
            return false;
        }

        session.LastEventAt = occurredAt;
        return true;
    }

    private async Task PublishTelemetryAsync(Machine machine, SimulationEventDto envelope, Guid? userId, CancellationToken cancellationToken)
    {
        var payload = Deserialize<TelemetryPayload>(envelope.Data);
        if (payload is null)
        {
            return;
        }

        await _realtime.PublishAsync("Telemetry", new TelemetryNotification(
            machine.Id,
            machine.Code,
            envelope.SessionId,
            payload.SpindleRpm,
            payload.TemperatureC,
            payload.VibrationMmS,
            payload.LoadPct,
            payload.TotalCount,
            payload.GoodCount,
            payload.PartsSinceToolChange,
            envelope.OccurredAt), userId, cancellationToken);
    }

    private async Task PublishOeeAsync(
        Machine machine,
        SimulationSession session,
        DateTimeOffset occurredAt,
        CancellationToken cancellationToken)
    {
        var result = _oee.Evaluate(session, machine.IdealCycleTimeSeconds);
        await _realtime.PublishAsync("OeeUpdated",
            OeeNotification.From(machine, session.Id, result, occurredAt), session?.UserId, cancellationToken);
    }

    private static MachineEventNotification ToNotification(
        Machine machine,
        SimulationEventDto envelope,
        MachineEventType type,
        DateTimeOffset occurredAt)
        => new(
            envelope.EventId,
            machine.Code,
            envelope.SessionId,
            type.ToTopicName(),
            envelope.Topic ?? $"cnc/{machine.Code}/events",
            occurredAt,
            envelope.Data.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
                ? JsonSerializer.SerializeToElement(new { })
                : envelope.Data);

    public static SessionStateNotification ToSessionState(Machine machine, SimulationSession session)
        => new(
            session.Id,
            machine.Id,
            machine.Code,
            session.Status.ToString(),
            machine.State.ToString(),
            session.TotalCount,
            session.GoodCount,
            session.ScrapCount,
            session.TargetCount,
            session.EndedAt);

    private static T? Deserialize<T>(JsonElement data)
        where T : class
    {
        if (data.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null)
        {
            return null;
        }

        try
        {
            return data.Deserialize<T>(SimulationJson.Options);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static bool IsUniqueViolation(DbUpdateException ex)
    {
        var message = ex.InnerException?.Message ?? ex.Message;
        return message.Contains("duplicate", StringComparison.OrdinalIgnoreCase)
            || message.Contains("unique constraint", StringComparison.OrdinalIgnoreCase)
            || message.Contains("UNIQUE constraint", StringComparison.OrdinalIgnoreCase);
    }
}

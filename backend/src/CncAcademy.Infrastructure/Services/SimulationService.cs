using CncAcademy.Domain.Common;
using CncAcademy.Domain.Machines;
using CncAcademy.Domain.Oee;
using CncAcademy.Infrastructure.Persistence;
using CncAcademy.Infrastructure.Realtime;
using CncAcademy.Infrastructure.Simulation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace CncAcademy.Infrastructure.Services;

public sealed record MachineStatus(
    Guid Id,
    string Code,
    string Name,
    string Type,
    string Description,
    string Controller,
    int AxisCount,
    double IdealCycleTimeSeconds,
    string Location,
    string State,
    string ImageKey,
    SimulationSession? ActiveSession,
    OeeResult? LiveOee,
    int ActiveAlarms,
    DateTimeOffset? LastEventAt);

public sealed record CommandResult(SimulationSession Session, OeeResult? Oee, string Message);

public sealed record ResetResult(Guid? SessionId, string MachineState, string Status);

public interface ISimulationService
{
    Task<IReadOnlyList<MachineStatus>> GetMachinesAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<MachineStatus?> GetMachineAsync(Guid machineId, Guid userId, CancellationToken cancellationToken = default);
    Task<SimulationSession?> GetActiveSessionAsync(Guid machineId, Guid userId, CancellationToken cancellationToken = default);
    Task<SimulationSession> StartAsync(
        Guid userId,
        Guid machineId,
        int targetCount,
        int plannedMinutes,
        string faultProfile,
        int cuttingSpeedPct = CuttingProcess.NominalSpeedPct,
        int feedPct = CuttingProcess.NominalPct,
        int simulationSpeed = 1,
        CancellationToken cancellationToken = default);
    Task<SimulationSession?> GetSessionAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SimulationSession>> GetUserSessionsAsync(Guid userId, int take, CancellationToken cancellationToken = default);
    Task<CommandResult> SendCommandAsync(Guid userId, Guid sessionId, string command, CancellationToken cancellationToken = default);
    Task<ResetResult> ResetMachineAsync(Guid userId, Guid machineId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<MachineEvent>> GetEventsAsync(Guid machineId, Guid userId, int take, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<MachineEvent>> GetUserEventsAsync(Guid userId, int take, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Alarm>> GetAlarmsAsync(Guid machineId, Guid userId, int take, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<OeeSnapshot>> GetOeeHistoryAsync(Guid machineId, Guid userId, DateTimeOffset? from, CancellationToken cancellationToken = default);
    Task<OeeResult> GetMachineOeeAsync(Guid machineId, Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DowntimeRecord>> GetDowntimesAsync(Guid machineId, Guid userId, int take, CancellationToken cancellationToken = default);
    Task<DowntimeRecord> ClassifyDowntimeAsync(
        Guid userId,
        Guid machineId,
        Guid downtimeId,
        string reasonCode,
        CancellationToken cancellationToken = default);
}

public sealed class SimulationService : ISimulationService
{
    /// <summary>Smallest batch the API accepts; the form uses the same minimum.</summary>
    public const int MinTargetCount = 4;

    private static readonly HashSet<string> FaultProfiles = new(StringComparer.OrdinalIgnoreCase)
    {
        "none", "random", "breakdown", "quality-drift", "planned-maintenance"
    };

    private readonly AppDbContext _db;
    private readonly ISimulationGateway _gateway;
    private readonly IRealtimePublisher _realtime;
    private readonly IOeeService _oee;
    private readonly ILogger<SimulationService> _logger;

    public SimulationService(
        AppDbContext db,
        ISimulationGateway gateway,
        IRealtimePublisher realtime,
        IOeeService oee,
        ILogger<SimulationService> logger)
    {
        _db = db;
        _gateway = gateway;
        _realtime = realtime;
        _oee = oee;
        _logger = logger;
    }

    /// <summary>The machine catalogue as this learner sees it: their own instance of each machine.</summary>
    public async Task<IReadOnlyList<MachineStatus>> GetMachinesAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var machines = await _db.Machines
            .AsNoTracking()
            .OrderBy(m => m.Code)
            .ToListAsync(cancellationToken);

        var activeSessions = await _db.SimulationSessions
            .AsNoTracking()
            .Where(s => s.ActiveMachineId != null && s.UserId == userId)
            .ToListAsync(cancellationToken);

        var alarmCounts = await _db.Alarms
            .Where(a => a.ClearedAt == null && a.SimulationSession != null && a.SimulationSession.UserId == userId)
            .GroupBy(a => a.MachineId)
            .Select(g => new { MachineId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.MachineId, x => x.Count, cancellationToken);

        return machines.Select(machine =>
        {
            var active = activeSessions.FirstOrDefault(s => s.MachineId == machine.Id);
            return new MachineStatus(
                machine.Id,
                machine.Code,
                machine.Name,
                machine.Type.ToString(),
                machine.Description,
                machine.Controller,
                machine.AxisCount,
                machine.IdealCycleTimeSeconds,
                machine.Location,
                (active?.MachineState ?? MachineOperationalState.Idle).ToString(),
                machine.ImageKey,
                active,
                active is null ? null : _oee.Evaluate(active, machine.IdealCycleTimeSeconds),
                alarmCounts.GetValueOrDefault(machine.Id),
                active?.LastEventAt);
        }).ToList();
    }

    public async Task<MachineStatus?> GetMachineAsync(Guid machineId, Guid userId, CancellationToken cancellationToken = default)
    {
        var all = await GetMachinesAsync(userId, cancellationToken);
        return all.FirstOrDefault(m => m.Id == machineId);
    }

    public Task<SimulationSession?> GetActiveSessionAsync(Guid machineId, Guid userId, CancellationToken cancellationToken = default)
        => _db.SimulationSessions
            .AsNoTracking()
            .Include(s => s.Machine)
            .FirstOrDefaultAsync(s => s.ActiveMachineId != null && s.MachineId == machineId && s.UserId == userId, cancellationToken);

    public async Task<SimulationSession> StartAsync(
        Guid userId,
        Guid machineId,
        int targetCount,
        int plannedMinutes,
        string faultProfile,
        int cuttingSpeedPct = CuttingProcess.NominalSpeedPct,
        int feedPct = CuttingProcess.NominalPct,
        int simulationSpeed = 1,
        CancellationToken cancellationToken = default)
    {
        if (targetCount is < MinTargetCount or > 10_000)
        {
            throw new DomainException($"El objetivo de producción debe estar entre {MinTargetCount} y 10.000 piezas.");
        }

        if (plannedMinutes is < 1 or > 480)
        {
            throw new DomainException("El tiempo planificado debe estar entre 1 y 480 minutos.");
        }

        faultProfile = string.IsNullOrWhiteSpace(faultProfile) ? "none" : faultProfile.Trim().ToLowerInvariant();
        if (!FaultProfiles.Contains(faultProfile))
        {
            throw new DomainException($"Perfil de fallos no válido: '{faultProfile}'.");
        }

        if (!CuttingProcess.IsValidSpeed(cuttingSpeedPct))
        {
            throw new DomainException(
                $"La velocidad de corte debe estar entre {CuttingProcess.MinSpeedPct} % y {CuttingProcess.MaxSpeedPct} % de la nominal.");
        }

        if (!CuttingProcess.IsValidPct(feedPct))
        {
            throw new DomainException(
                $"El avance debe estar entre {CuttingProcess.MinPct} % y {CuttingProcess.MaxPct} % del nominal.");
        }

        if (!CuttingProcess.IsValidSimulationSpeed(simulationSpeed))
        {
            throw new DomainException("La velocidad de simulación debe ser ×1, ×2, ×5 o ×10.");
        }

        var machine = await _db.Machines.FirstOrDefaultAsync(m => m.Id == machineId, cancellationToken)
            ?? throw new NotFoundException("La máquina no existe.");

        if (!_gateway.IsAvailable)
        {
            throw new ConflictException("El simulador no está disponible. Comprueba el broker MQTT o el modo de simulación.");
        }

        // Each learner has a private instance of every machine: only their own active session blocks a new one.
        if (await _db.SimulationSessions.AnyAsync(s => s.ActiveMachineId == machineId && s.UserId == userId, cancellationToken))
        {
            throw new ConflictException("Ya tienes una simulación activa en esta máquina. Detén o reinicia la sesión actual.");
        }

        var now = DateTimeOffset.UtcNow;
        var session = new SimulationSession
        {
            MachineId = machineId,
            UserId = userId,
            TargetCount = targetCount,
            PlannedMinutes = plannedMinutes,
            FaultProfile = faultProfile,
            CuttingSpeedPct = cuttingSpeedPct,
            FeedPct = feedPct,
            SimulationSpeed = simulationSpeed,
            CreatedAt = now,
            Status = SimulationStatus.Pending
        };
        session.Start(now);

        _db.SimulationSessions.Add(session);
        machine.State = MachineOperationalState.Running;

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
        {
            _logger.LogWarning(ex, "Concurrent simulation start rejected for machine {MachineId}.", machineId);
            throw new ConflictException("Ya tienes una simulación activa en esta máquina.");
        }

        var command = new SimulationCommandDto
        {
            Command = "start",
            MachineCode = machine.Code,
            SessionId = session.Id,
            Config = new SimulationCommandConfig
            {
                TargetCount = targetCount,
                PlannedMinutes = plannedMinutes,
                FaultProfile = faultProfile,
                IdealCycleTimeSeconds = machine.IdealCycleTimeSeconds,
                CuttingSpeedPct = cuttingSpeedPct,
                FeedPct = feedPct,
                SimulationSpeed = simulationSpeed,
                MachineType = machine.Type.ToString()
            }
        };

        try
        {
            await _gateway.PublishCommandAsync(machine.Code, command, cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to start simulator for session {SessionId}.", session.Id);
            session.Fail(now, "No se pudo contactar con el simulador.");
            machine.State = MachineOperationalState.Idle;
            await _db.SaveChangesAsync(cancellationToken);
            throw new ConflictException("No se pudo iniciar el simulador. Inténtalo de nuevo.");
        }

        await _realtime.PublishAsync("SessionState", EventIngestionService.ToSessionState(machine, session), session.UserId, cancellationToken);
        return session;
    }

    public Task<SimulationSession?> GetSessionAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default)
        => _db.SimulationSessions
            .AsNoTracking()
            .Include(s => s.Machine)
            .FirstOrDefaultAsync(s => s.Id == sessionId && s.UserId == userId, cancellationToken);

    public async Task<IReadOnlyList<SimulationSession>> GetUserSessionsAsync(
        Guid userId,
        int take,
        CancellationToken cancellationToken = default)
        => await _db.SimulationSessions
            .AsNoTracking()
            .Include(s => s.Machine)
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CreatedAt)
            .Take(Math.Clamp(take, 1, 100))
            .ToListAsync(cancellationToken);

    public async Task<CommandResult> SendCommandAsync(
        Guid userId,
        Guid sessionId,
        string command,
        CancellationToken cancellationToken = default)
    {
        var session = await _db.SimulationSessions
            .Include(s => s.Machine)
            .FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken)
            ?? throw new NotFoundException("La simulación no existe.");

        if (session.UserId != userId)
        {
            throw new ForbiddenException("Solo el operador de la simulación puede controlarla.");
        }

        command = (command ?? string.Empty).Trim().ToLowerInvariant();
        if (command is not ("pause" or "resume" or "stop" or "reset" or "tool-change"))
        {
            throw new DomainException($"Comando no soportado: '{command}'.");
        }

        if (command == "tool-change")
        {
            if (session.Status != SimulationStatus.Running)
            {
                throw new DomainException("Solo se puede cambiar la herramienta con la simulación en marcha.");
            }

            if (session.CurrentDowntimeStartedAt is not null)
            {
                throw new DomainException("La máquina ya está detenida; espera a que termine la parada en curso.");
            }
        }

        var now = DateTimeOffset.UtcNow;
        OeeResult? finalOee = null;
        SimulationStatus? previous = session.Status;

        if (command == "reset" && !session.IsActive)
        {
            session.Machine.State = MachineOperationalState.Idle;
            session.MachineState = MachineOperationalState.Idle;
            await ClearActiveAlarmsAsync(session.MachineId, session.UserId, now, cancellationToken);
            await ClearActiveDowntimeAsync(session, now, cancellationToken);
            await _db.SaveChangesAsync(cancellationToken);
            await _gateway.PublishCommandAsync(session.Machine.Code, BuildCommand(command, session), cancellationToken);
            await _realtime.PublishAsync("SessionState", EventIngestionService.ToSessionState(session.Machine, session), session.UserId, cancellationToken);
            return new CommandResult(session, null, "Máquina reiniciada.");
        }

        switch (command)
        {
            case "pause":
                session.Pause(now);
                session.Machine.State = MachineOperationalState.Paused;
                session.MachineState = MachineOperationalState.Paused;
                break;
            case "resume":
                session.Resume(now);
                session.Machine.State = MachineOperationalState.Running;
                session.MachineState = MachineOperationalState.Running;
                break;
            case "tool-change":
                // The simulator reports the stop itself (downtime.started/ended), so it is timed like any other stop.
                session.ToolChanges++;
                break;
            case "stop":
                session.Stop(now, "Detenido por el operador");
                session.Machine.State = MachineOperationalState.Idle;
                session.MachineState = MachineOperationalState.Idle;
                await ClearActiveDowntimeAsync(session, now, cancellationToken);
                finalOee = _oee.Evaluate(session, session.Machine.IdealCycleTimeSeconds);
                _db.OeeSnapshots.Add(_oee.CreateSnapshot(session, session.Machine.IdealCycleTimeSeconds, now));
                break;
            case "reset":
                if (session.IsActive)
                {
                    session.Stop(now, "Reinicio del operador");
                    session.Machine.State = MachineOperationalState.Idle;
                    session.MachineState = MachineOperationalState.Idle;
                    await ClearActiveDowntimeAsync(session, now, cancellationToken);
                    finalOee = _oee.Evaluate(session, session.Machine.IdealCycleTimeSeconds);
                    _db.OeeSnapshots.Add(_oee.CreateSnapshot(session, session.Machine.IdealCycleTimeSeconds, now));
                }
                else
                {
                    session.Machine.State = MachineOperationalState.Idle;
                    session.MachineState = MachineOperationalState.Idle;
                    await ClearActiveDowntimeAsync(session, now, cancellationToken);
                }

                await ClearActiveAlarmsAsync(session.MachineId, session.UserId, now, cancellationToken);
                break;
        }

        await _db.SaveChangesAsync(cancellationToken);

        try
        {
            await _gateway.PublishCommandAsync(session.Machine.Code, BuildCommand(command, session), cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Command {Command} could not be forwarded to the simulator.", command);
        }

        await _realtime.PublishAsync("SessionState", EventIngestionService.ToSessionState(session.Machine, session), session.UserId, cancellationToken);
        if (finalOee is not null)
        {
            await _realtime.PublishAsync("OeeUpdated", OeeNotification.From(session.Machine, session.Id, finalOee, now), session.UserId, cancellationToken);
        }

        return new CommandResult(session, finalOee, $"Comando '{command}' aplicado (estado anterior: {previous}).");
    }

    public async Task<ResetResult> ResetMachineAsync(Guid userId, Guid machineId, CancellationToken cancellationToken = default)
    {
        var machine = await _db.Machines.FirstOrDefaultAsync(m => m.Id == machineId, cancellationToken)
            ?? throw new NotFoundException("La máquina no existe.");

        var active = await _db.SimulationSessions
            .FirstOrDefaultAsync(s => s.MachineId == machineId && s.ActiveMachineId != null && s.UserId == userId, cancellationToken);

        Guid? sessionId = null;
        var now = DateTimeOffset.UtcNow;

        if (active is not null)
        {
            active.Stop(now, "Reinicio del operador");
            await ClearActiveDowntimeAsync(active, now, cancellationToken);
            _db.OeeSnapshots.Add(_oee.CreateSnapshot(active, machine.IdealCycleTimeSeconds, now));
            sessionId = active.Id;

            try
            {
                await _gateway.PublishCommandAsync(machine.Code, new SimulationCommandDto
                {
                    Command = "reset",
                    MachineCode = machine.Code,
                    SessionId = active.Id
                }, cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Reset command could not be forwarded to the simulator.");
            }
        }
        else
        {
            machine.State = MachineOperationalState.Idle;
        }

        await ClearActiveAlarmsAsync(machineId, userId, now, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);

        return new ResetResult(sessionId, MachineOperationalState.Idle.ToString(), "Reset completado.");
    }

    public async Task<IReadOnlyList<MachineEvent>> GetEventsAsync(Guid machineId, Guid userId, int take, CancellationToken cancellationToken = default)
        => await _db.MachineEvents
            .AsNoTracking()
            .Where(e => e.MachineId == machineId && e.SimulationSession != null && e.SimulationSession.UserId == userId)
            .OrderByDescending(e => e.OccurredAt)
            .Take(Math.Clamp(take, 1, 500))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<MachineEvent>> GetUserEventsAsync(Guid userId, int take, CancellationToken cancellationToken = default)
    {
        var sessionIds = await _db.SimulationSessions
            .Where(s => s.UserId == userId)
            .Select(s => s.Id)
            .ToListAsync(cancellationToken);

        if (sessionIds.Count == 0)
        {
            return Array.Empty<MachineEvent>();
        }

        return await _db.MachineEvents
            .AsNoTracking()
            .Where(e => e.SimulationSessionId != null && sessionIds.Contains(e.SimulationSessionId.Value))
            .OrderByDescending(e => e.OccurredAt)
            .Take(Math.Clamp(take, 1, 500))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Alarm>> GetAlarmsAsync(Guid machineId, Guid userId, int take, CancellationToken cancellationToken = default)
        => await _db.Alarms
            .AsNoTracking()
            .Where(a => a.MachineId == machineId && a.SimulationSession != null && a.SimulationSession.UserId == userId)
            .OrderByDescending(a => a.RaisedAt)
            .Take(Math.Clamp(take, 1, 200))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<DowntimeRecord>> GetDowntimesAsync(Guid machineId, Guid userId, int take, CancellationToken cancellationToken = default)
        => await _db.DowntimeRecords
            .AsNoTracking()
            .Include(d => d.SimulationSession)
            .Where(d => d.MachineId == machineId && d.SimulationSession.UserId == userId)
            .OrderByDescending(d => d.StartedAt)
            .Take(Math.Clamp(take, 1, 200))
            .ToListAsync(cancellationToken);

    public async Task<DowntimeRecord> ClassifyDowntimeAsync(
        Guid userId,
        Guid machineId,
        Guid downtimeId,
        string reasonCode,
        CancellationToken cancellationToken = default)
    {
        var downtime = await _db.DowntimeRecords
            .Include(d => d.SimulationSession)
            .FirstOrDefaultAsync(d => d.Id == downtimeId && d.MachineId == machineId, cancellationToken)
            ?? throw new NotFoundException("Parada no encontrada en esta máquina.");

        // Only the operator who ran the batch can explain its stops.
        if (downtime.SimulationSession.UserId != userId)
        {
            throw new ForbiddenException("Solo el operador de la sesión puede clasificar sus paradas.");
        }

        downtime.Classify(reasonCode, userId, DateTimeOffset.UtcNow);
        await _db.SaveChangesAsync(cancellationToken);
        return downtime;
    }

    public async Task<IReadOnlyList<OeeSnapshot>> GetOeeHistoryAsync(
        Guid machineId,
        Guid userId,
        DateTimeOffset? from,
        CancellationToken cancellationToken = default)
        => await _oee.GetMachineSnapshotsAsync(machineId, userId, from, cancellationToken);

    public async Task<OeeResult> GetMachineOeeAsync(Guid machineId, Guid userId, CancellationToken cancellationToken = default)
    {
        var machine = await _db.Machines.AsNoTracking().FirstOrDefaultAsync(m => m.Id == machineId, cancellationToken)
            ?? throw new NotFoundException("La máquina no existe.");

        var active = await _db.SimulationSessions
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.MachineId == machineId && s.ActiveMachineId != null && s.UserId == userId, cancellationToken);

        if (active is not null)
        {
            return _oee.Evaluate(active, machine.IdealCycleTimeSeconds);
        }

        var snapshot = await _db.OeeSnapshots
            .AsNoTracking()
            .Where(s => s.MachineId == machineId && s.SimulationSession != null && s.SimulationSession.UserId == userId)
            .OrderByDescending(s => s.PeriodEnd)
            .FirstOrDefaultAsync(cancellationToken);

        if (snapshot is null)
        {
            return OeeCalculator.Calculate(new OeeInput(0, 0, 0, 0, 0, machine.IdealCycleTimeSeconds));
        }

        return new OeeResult(
            snapshot.Availability,
            snapshot.Performance,
            snapshot.Quality,
            snapshot.Oee,
            snapshot.PlannedProductionSeconds,
            snapshot.OperatingSeconds,
            snapshot.PlannedDowntimeSeconds,
            snapshot.UnplannedDowntimeSeconds,
            snapshot.TotalCount,
            snapshot.GoodCount,
            Math.Max(0, snapshot.TotalCount - snapshot.GoodCount),
            snapshot.IdealCycleTimeSeconds);
    }

    private async Task ClearActiveAlarmsAsync(Guid machineId, Guid userId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var alarms = await _db.Alarms
            .Where(a => a.MachineId == machineId && a.ClearedAt == null
                        && a.SimulationSession != null && a.SimulationSession.UserId == userId)
            .ToListAsync(cancellationToken);

        foreach (var alarm in alarms)
        {
            alarm.Clear(now);
        }
    }

    private async Task ClearActiveDowntimeAsync(SimulationSession session, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var open = await _db.DowntimeRecords
            .Where(d => d.SimulationSessionId == session.Id && d.EndedAt == null)
            .ToListAsync(cancellationToken);

        foreach (var downtime in open)
        {
            if (session.SimulatedSeconds > 0 && session.CurrentDowntimeStartedSimSeconds is { } simStart)
            {
                downtime.End(now, session.SimulatedSeconds - simStart);
            }
            else
            {
                downtime.End(now);
            }

            if (downtime.Category == DowntimeCategory.Planned)
            {
                session.PlannedDowntimeSeconds += downtime.DurationSeconds;
            }
            else
            {
                session.UnplannedDowntimeSeconds += downtime.DurationSeconds;
            }
        }

        session.CurrentDowntimeStartedAt = null;
        session.CurrentDowntimeCategory = null;
        session.CurrentDowntimeStartedSimSeconds = null;
    }

    private static SimulationCommandDto BuildCommand(string command, SimulationSession session)
        => new()
        {
            Command = command,
            MachineCode = session.Machine.Code,
            SessionId = session.Id
        };
}

using System.Collections.Concurrent;
using System.Text.Json;
using CncAcademy.Domain.Machines;
using CncAcademy.Infrastructure.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace CncAcademy.Infrastructure.Simulation;

/// <summary>
/// In-process simulator used for local development and the Docker-free demo. It emits the
/// exact same event contract as the Python simulator, so the rest of the system (ingestion,
/// OEE, SignalR) is identical in both modes. The physics live in <see cref="CuttingProcess"/>.
/// </summary>
public sealed class EmbeddedSimulationGateway : BackgroundService, ISimulationGateway
{
    private const string ToolWearAlarm = "TOOL_WEAR";
    private const string SpindleOverloadAlarm = "SPINDLE_OVERLOAD";

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly SimulationOptions _options;
    private readonly ILogger<EmbeddedSimulationGateway> _logger;
    private readonly ConcurrentDictionary<Guid, RunState> _runs = new();

    public EmbeddedSimulationGateway(
        IServiceScopeFactory scopeFactory,
        IOptions<SimulationOptions> options,
        ILogger<EmbeddedSimulationGateway> logger)
    {
        _scopeFactory = scopeFactory;
        _options = options.Value;
        _logger = logger;
    }

    public bool IsAvailable => true;

    public async Task PublishCommandAsync(string machineCode, SimulationCommandDto command, CancellationToken cancellationToken = default)
    {
        switch (command.Command.ToLowerInvariant())
        {
            case "start":
                await StartRunAsync(machineCode, command, cancellationToken);
                break;
            case "pause":
                if (_runs.TryGetValue(command.SessionId, out var paused))
                {
                    paused.Paused = true;
                    await EmitAsync(paused, "state.changed", new { State = "Paused" }, cancellationToken);
                }
                break;
            case "resume":
                if (_runs.TryGetValue(command.SessionId, out var resumed))
                {
                    resumed.Paused = false;
                    await EmitAsync(resumed, "state.changed", new { State = "Running" }, cancellationToken);
                }
                break;
            case "tool-change":
                // Applied on the next tick so it never races with the simulation loop.
                if (_runs.TryGetValue(command.SessionId, out var toolChange))
                {
                    toolChange.ToolChangeRequested = true;
                }
                break;
            case "stop":
            case "reset":
                if (_runs.TryRemove(command.SessionId, out var stopped))
                {
                    stopped.StopRequested = true;
                    if (command.Command.Equals("stop", StringComparison.OrdinalIgnoreCase))
                    {
                        await EmitAsync(stopped, "state.changed", new { State = "Idle" }, cancellationToken);
                    }
                }
                break;
            default:
                _logger.LogWarning("Unsupported embedded simulation command {Command}.", command.Command);
                break;
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(Math.Max(250, _options.TickMilliseconds)));
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (!await timer.WaitForNextTickAsync(stoppingToken))
                {
                    break;
                }

                foreach (var run in _runs.Values.ToList())
                {
                    var keep = true;
                    try
                    {
                        keep = await TickAsync(run, stoppingToken);
                    }
                    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                    {
                        throw;
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Embedded simulator failed for session {SessionId}.", run.SessionId);
                        keep = false;
                    }

                    if (!keep)
                    {
                        _runs.TryRemove(run.SessionId, out _);
                    }
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }

    private async Task StartRunAsync(string machineCode, SimulationCommandDto command, CancellationToken cancellationToken)
    {
        var config = command.Config;
        var profile = string.IsNullOrWhiteSpace(config?.FaultProfile) ? "none" : config!.FaultProfile;
        var speed = Math.Clamp(config?.CuttingSpeedPct ?? CuttingProcess.NominalPct, CuttingProcess.MinPct, CuttingProcess.MaxPct);
        var feed = Math.Clamp(config?.FeedPct ?? CuttingProcess.NominalPct, CuttingProcess.MinPct, CuttingProcess.MaxPct);
        var random = new Random(command.SessionId.GetHashCode());
        var run = new RunState
        {
            SessionId = command.SessionId,
            MachineCode = machineCode,
            MachineType = config?.MachineType ?? "Milling",
            TargetCount = Math.Max(1, config?.TargetCount ?? 20),
            PlannedMinutes = Math.Max(1, config?.PlannedMinutes ?? 2),
            FaultProfile = profile,
            SpeedPct = speed,
            FeedPct = feed,
            SimulationSpeed = config is not null && CuttingProcess.IsValidSimulationSpeed(config.SimulationSpeed) ? config.SimulationSpeed : 1,
            CycleSeconds = CuttingProcess.CycleSeconds(Math.Max(1, config?.IdealCycleTimeSeconds ?? 6), speed, feed),
            ToolWear = CuttingProcess.InitialWear(profile),
            ToolLife = CuttingProcess.DrawToolLife(random),
            Random = random
        };

        if (!_runs.TryAdd(run.SessionId, run))
        {
            return;
        }

        _logger.LogInformation(
            "Embedded simulator started session {SessionId} on {Machine} (target {Target}, profile {Profile}, Vc {Speed} %, f {Feed} %, x{SimSpeed}).",
            run.SessionId, run.MachineCode, run.TargetCount, run.FaultProfile, run.SpeedPct, run.FeedPct, run.SimulationSpeed);

        await EmitAsync(run, "session.started", new { TargetCount = run.TargetCount }, cancellationToken);
        await EmitAsync(run, "state.changed", new { State = "Running" }, cancellationToken);
        await EmitTelemetryAsync(run, cancellationToken);
    }

    /// <summary>Advances every run by <paramref name="ticks"/> real ticks without waiting for the timer (tests).</summary>
    internal async Task AdvanceAsync(int ticks, CancellationToken cancellationToken = default)
    {
        for (var i = 0; i < ticks; i++)
        {
            foreach (var run in _runs.Values.ToList())
            {
                if (!await TickAsync(run, cancellationToken))
                {
                    _runs.TryRemove(run.SessionId, out _);
                }
            }
        }
    }

    internal bool IsRunning(Guid sessionId) => _runs.ContainsKey(sessionId);

    /// <summary>
    /// One real tick. Accelerated sessions run several sub-steps of the normal size instead of one big step, so
    /// a session behaves the same at ×1 and ×10 (a big step would lose time around every stop).
    /// </summary>
    private async Task<bool> TickAsync(RunState run, CancellationToken cancellationToken)
    {
        for (var step = 0; step < run.SimulationSpeed; step++)
        {
            if (!await StepAsync(run, cancellationToken))
            {
                return false;
            }

            if (run.Paused)
            {
                break;
            }
        }

        return true;
    }

    private async Task<bool> StepAsync(RunState run, CancellationToken cancellationToken)
    {
        if (run.StopRequested)
        {
            return false;
        }

        if (run.Paused)
        {
            return true;
        }

        var dt = Math.Max(0.25, _options.TickMilliseconds / 1000.0) * Math.Max(0.1, _options.TimeScale);
        run.ElapsedSeconds += dt;
        run.TicksSinceTelemetry++;

        if (run.Downtime is not null)
        {
            run.Downtime.Remaining -= dt;
            if (run.Downtime.Remaining <= 0)
            {
                await EndDowntimeAsync(run, cancellationToken);
            }

            await MaybeTelemetryAsync(run, cancellationToken);
            return !await MaybeWindowElapsedAsync(run, cancellationToken);
        }

        if (run.ToolChangeRequested)
        {
            run.ToolChangeRequested = false;
            await StartDowntimeAsync(run, new Stop("Cambio de herramienta (operador)", DowntimeCategory.Unplanned,
                CuttingProcess.ToolChangeSeconds, AlarmCode: null, ResetsTool: true, State: "Maintenance"), cancellationToken);
            return true;
        }

        if (run.FaultProfile == "planned-maintenance" && !run.PlannedMaintenanceDone &&
            run.Produced >= Math.Max(1, (int)Math.Ceiling(run.TargetCount * 0.25)))
        {
            run.PlannedMaintenanceDone = true;
            await StartDowntimeAsync(run, new Stop("Mantenimiento preventivo programado", DowntimeCategory.Planned,
                CuttingProcess.PlannedMaintenanceSeconds, AlarmCode: null, ResetsTool: true, State: "Maintenance"), cancellationToken);
            await EmitAsync(run, "fault.injected", new
            {
                Fault = "Mantenimiento preventivo programado",
                Code = "PLANNED_MAINTENANCE",
                Severity = "Info",
                Message = "Parada planificada: incluye cambio de herramienta."
            }, cancellationToken);
            return true;
        }

        if (run.ToolWear >= CuttingProcess.WearBreakage)
        {
            await StartDowntimeAsync(run, new Stop("Rotura de herramienta: sobrecarga del husillo", DowntimeCategory.Unplanned,
                CuttingProcess.BreakageRepairSeconds, SpindleOverloadAlarm, ResetsTool: true, State: "Alarm"), cancellationToken);
            return true;
        }

        if (run.FaultProfile == "random" && run.Random.NextDouble() < 0.004)
        {
            await StartDowntimeAsync(run, new Stop("Atasco de viruta", DowntimeCategory.Unplanned,
                6 + run.Random.NextDouble() * 8, "RANDOM_STOP", ResetsTool: false, State: "Alarm"), cancellationToken);
            return true;
        }

        run.CycleAccumulator += dt;
        var producedNow = 0;
        var scrapNow = 0;

        while (run.CycleAccumulator >= run.CycleSeconds && run.Produced < run.TargetCount &&
               run.ToolWear < CuttingProcess.WearBreakage)
        {
            run.CycleAccumulator -= run.CycleSeconds;
            run.Produced++;
            if (run.Random.NextDouble() < CuttingProcess.ScrapProbability(run.FaultProfile, run.ToolWear, run.FeedPct))
            {
                run.Scrap++;
                scrapNow++;
            }
            else
            {
                run.Good++;
            }

            // Each tool has its own life: the same parts count wears a short-lived tool faster.
            run.ToolWear += CuttingProcess.WearPerPart(run.FaultProfile, run.SpeedPct, run.FeedPct) / run.ToolLife;
            run.PartsSinceToolChange++;
            producedNow++;
        }

        if (producedNow > 0)
        {
            await EmitAsync(run, "production.cycle", new
            {
                Count = producedNow,
                ScrapCount = scrapNow,
                CycleSeconds = Math.Round(run.CycleSeconds, 2)
            }, cancellationToken);
        }

        if (run.ToolWear >= CuttingProcess.WearWarning && !run.WearWarningActive)
        {
            run.WearWarningActive = true;
            await EmitAsync(run, "alarm.raised", new
            {
                Code = ToolWearAlarm,
                Severity = "Warning",
                Message = "Vibración elevada: posible desgaste de herramienta",
                Source = "condition-monitoring"
            }, cancellationToken);
        }

        await MaybeTelemetryAsync(run, cancellationToken);

        if (run.Produced >= run.TargetCount)
        {
            await CompleteAsync(run, "Objetivo de producción alcanzado", cancellationToken);
            return false;
        }

        return !await MaybeWindowElapsedAsync(run, cancellationToken);
    }

    /// <summary>The planned window is the plan: when it runs out the order closes with whatever was produced.</summary>
    private async Task<bool> MaybeWindowElapsedAsync(RunState run, CancellationToken cancellationToken)
    {
        if (run.ElapsedSeconds < run.PlannedMinutes * 60)
        {
            return false;
        }

        if (run.Downtime is not null)
        {
            await EndDowntimeAsync(run, cancellationToken);
        }

        await CompleteAsync(run, "Tiempo planificado agotado", cancellationToken);
        return true;
    }

    private async Task CompleteAsync(RunState run, string reason, CancellationToken cancellationToken)
    {
        if (run.WearWarningActive)
        {
            run.WearWarningActive = false;
            await EmitAsync(run, "alarm.cleared", new { Code = ToolWearAlarm }, cancellationToken);
        }

        await EmitAsync(run, "session.completed", new
        {
            Reason = reason,
            TotalCount = run.Produced,
            GoodCount = run.Good
        }, cancellationToken);
    }

    private async Task StartDowntimeAsync(RunState run, Stop stop, CancellationToken cancellationToken)
    {
        run.Downtime = new ActiveStop(stop) { Remaining = Math.Max(1, stop.Seconds) };

        if (stop.AlarmCode is not null)
        {
            await EmitAsync(run, "alarm.raised", new
            {
                Code = stop.AlarmCode,
                Severity = "Critical",
                Message = stop.Reason,
                Source = "simulator"
            }, cancellationToken);
        }

        await EmitAsync(run, "downtime.started", new { Reason = stop.Reason, Category = stop.Category.ToString() }, cancellationToken);
        await EmitAsync(run, "state.changed", new { State = stop.State }, cancellationToken);
    }

    private async Task EndDowntimeAsync(RunState run, CancellationToken cancellationToken)
    {
        var stop = run.Downtime!.Stop;
        run.Downtime = null;

        await EmitAsync(run, "downtime.ended", new { Reason = stop.Reason }, cancellationToken);
        if (stop.AlarmCode is not null)
        {
            await EmitAsync(run, "alarm.cleared", new { Code = stop.AlarmCode }, cancellationToken);
        }

        if (stop.ResetsTool)
        {
            run.ToolWear = 0;
            run.ToolLife = CuttingProcess.DrawToolLife(run.Random);
            run.PartsSinceToolChange = 0;
            if (run.WearWarningActive)
            {
                run.WearWarningActive = false;
                await EmitAsync(run, "alarm.cleared", new { Code = ToolWearAlarm }, cancellationToken);
            }
        }

        await EmitAsync(run, "state.changed", new { State = "Running" }, cancellationToken);
    }

    private async Task MaybeTelemetryAsync(RunState run, CancellationToken cancellationToken)
    {
        if (run.TicksSinceTelemetry < 3)
        {
            return;
        }

        run.TicksSinceTelemetry = 0;
        await EmitTelemetryAsync(run, cancellationToken);
    }

    private Task EmitTelemetryAsync(RunState run, CancellationToken cancellationToken)
    {
        var reading = CuttingProcess.Telemetry(run.MachineType, run.SpeedPct, run.ToolWear, cutting: run.Downtime is null, run.Random, run.FeedPct);
        return EmitAsync(run, "telemetry", new
        {
            reading.SpindleRpm,
            reading.TemperatureC,
            reading.VibrationMmS,
            reading.LoadPct,
            TotalCount = run.Produced,
            GoodCount = run.Good,
            run.PartsSinceToolChange
        }, cancellationToken);
    }

    private async Task EmitAsync(RunState run, string type, object data, CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var ingestion = scope.ServiceProvider.GetRequiredService<IEventIngestionService>();

        var envelope = new SimulationEventDto
        {
            EventId = Guid.NewGuid(),
            MachineCode = run.MachineCode,
            SessionId = run.SessionId,
            Type = type,
            OccurredAt = DateTimeOffset.UtcNow,
            Data = JsonSerializer.SerializeToElement(data, SimulationJson.Options),
            Topic = $"{_options.TopicPrefix}/{run.MachineCode}/events",
            ElapsedSeconds = Math.Round(run.ElapsedSeconds, 3)
        };

        await ingestion.IngestAsync(envelope, cancellationToken);
    }

    private sealed record Stop(string Reason, DowntimeCategory Category, double Seconds, string? AlarmCode, bool ResetsTool, string State);

    private sealed class ActiveStop(Stop stop)
    {
        public Stop Stop { get; } = stop;
        public double Remaining { get; set; }
    }

    private sealed class RunState
    {
        public Guid SessionId { get; init; }
        public string MachineCode { get; init; } = string.Empty;
        public string MachineType { get; init; } = "Milling";
        public int TargetCount { get; init; }
        public int PlannedMinutes { get; init; }
        public string FaultProfile { get; init; } = "none";
        public int SpeedPct { get; init; } = CuttingProcess.NominalPct;
        public int FeedPct { get; init; } = CuttingProcess.NominalPct;
        public int SimulationSpeed { get; init; } = 1;
        public double CycleSeconds { get; init; }
        public Random Random { get; init; } = Random.Shared;

        public volatile bool Paused;
        public volatile bool StopRequested;
        public volatile bool ToolChangeRequested;

        public int Produced { get; set; }
        public int Good { get; set; }
        public int Scrap { get; set; }

        public double ElapsedSeconds { get; set; }
        public double CycleAccumulator { get; set; }
        public double ToolWear { get; set; }
        public double ToolLife { get; set; } = 1;
        public int PartsSinceToolChange { get; set; }
        public bool WearWarningActive { get; set; }

        public ActiveStop? Downtime { get; set; }
        public bool PlannedMaintenanceDone { get; set; }
        public int TicksSinceTelemetry { get; set; }
    }
}

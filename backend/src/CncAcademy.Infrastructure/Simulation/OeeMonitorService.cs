using CncAcademy.Domain.Machines;
using CncAcademy.Infrastructure.Configuration;
using CncAcademy.Infrastructure.Persistence;
using CncAcademy.Infrastructure.Realtime;
using CncAcademy.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace CncAcademy.Infrastructure.Simulation;

/// <summary>
/// Periodically recomputes live OEE for active sessions, pushes it over the realtime
/// channel and persists snapshots used by historical dashboards and challenges.
/// </summary>
public sealed class OeeMonitorService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IRealtimePublisher _realtime;
    private readonly SimulationOptions _options;
    private readonly ILogger<OeeMonitorService> _logger;

    public OeeMonitorService(
        IServiceScopeFactory scopeFactory,
        IRealtimePublisher realtime,
        IOptions<SimulationOptions> options,
        ILogger<OeeMonitorService> logger)
    {
        _scopeFactory = scopeFactory;
        _realtime = realtime;
        _options = options.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(5));
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (!await timer.WaitForNextTickAsync(stoppingToken))
                {
                    break;
                }

                await TickAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "OEE monitor tick failed.");
            }
        }
    }

    private async Task TickAsync(CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var oee = scope.ServiceProvider.GetRequiredService<IOeeService>();

        var activeSessions = await db.SimulationSessions
            .Include(s => s.Machine)
            .Where(s => s.Status == SimulationStatus.Running || s.Status == SimulationStatus.Paused)
            .ToListAsync(cancellationToken);

        if (activeSessions.Count == 0)
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;
        var snapshotsAdded = false;

        foreach (var session in activeSessions)
        {
            var result = oee.Evaluate(session, session.Machine.IdealCycleTimeSeconds);
            await _realtime.PublishAsync(
                "OeeUpdated",
                OeeNotification.From(session.Machine, session.Id, result, now),
                session.UserId,
                cancellationToken);

            var lastSnapshotAt = await db.OeeSnapshots
                .Where(s => s.SimulationSessionId == session.Id)
                .OrderByDescending(s => s.CreatedAt)
                .Select(s => (DateTimeOffset?)s.CreatedAt)
                .FirstOrDefaultAsync(cancellationToken);

            if (lastSnapshotAt is null ||
                (now - lastSnapshotAt.Value).TotalSeconds >= _options.SnapshotIntervalSeconds)
            {
                db.OeeSnapshots.Add(oee.CreateSnapshot(session, session.Machine.IdealCycleTimeSeconds, now));
                snapshotsAdded = true;
            }
        }

        if (snapshotsAdded)
        {
            await db.SaveChangesAsync(cancellationToken);
        }
    }
}

/// <summary>
/// Fails sessions that stop receiving simulator heartbeats (e.g. the simulator crashed
/// or the broker went down), keeping the "one active simulation" rule usable.
/// </summary>
public sealed class SessionWatchdogService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IRealtimePublisher _realtime;
    private readonly SimulationOptions _options;
    private readonly ILogger<SessionWatchdogService> _logger;

    public SessionWatchdogService(
        IServiceScopeFactory scopeFactory,
        IRealtimePublisher realtime,
        IOptions<SimulationOptions> options,
        ILogger<SessionWatchdogService> logger)
    {
        _scopeFactory = scopeFactory;
        _realtime = realtime;
        _options = options.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (!await timer.WaitForNextTickAsync(stoppingToken))
                {
                    break;
                }

                await TickAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Session watchdog tick failed.");
            }
        }
    }

    private async Task TickAsync(CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var oee = scope.ServiceProvider.GetRequiredService<IOeeService>();

        var now = DateTimeOffset.UtcNow;
        var threshold = now.AddMinutes(-_options.StaleSessionMinutes);

        var stale = await db.SimulationSessions
            .Include(s => s.Machine)
            .Where(s => s.Status == SimulationStatus.Running)
            .Where(s => (s.LastEventAt != null && s.LastEventAt < threshold)
                     || (s.LastEventAt == null && s.StartedAt < threshold))
            .ToListAsync(cancellationToken);

        if (stale.Count == 0)
        {
            return;
        }

        foreach (var session in stale)
        {
            session.Fail(now, "El simulador dejó de enviar telemetría.");
            session.Machine.State = MachineOperationalState.Idle;
            session.MachineState = MachineOperationalState.Idle;
            db.OeeSnapshots.Add(oee.CreateSnapshot(session, session.Machine.IdealCycleTimeSeconds, now));

            await _realtime.PublishAsync(
                "SessionState",
                EventIngestionService.ToSessionState(session.Machine, session),
                session.UserId,
                cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
        _logger.LogWarning("Watchdog failed {Count} stale simulation session(s).", stale.Count);
    }
}

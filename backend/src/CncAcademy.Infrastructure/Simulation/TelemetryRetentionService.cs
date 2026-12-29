using CncAcademy.Domain.Machines;
using CncAcademy.Infrastructure.Configuration;
using CncAcademy.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace CncAcademy.Infrastructure.Simulation;

/// <summary>
/// Telemetry is by far the largest stream (one event every few simulated seconds per session, ten times more at x10)
/// and is only useful while a batch runs. This service deletes old telemetry once an hour; production records,
/// alarms, stops and OEE snapshots, which feed progress and challenges, are kept.
/// </summary>
public sealed class TelemetryRetentionService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly SimulationOptions _options;
    private readonly ILogger<TelemetryRetentionService> _logger;

    public TelemetryRetentionService(
        IServiceScopeFactory scopeFactory,
        IOptions<SimulationOptions> options,
        ILogger<TelemetryRetentionService> logger)
    {
        _scopeFactory = scopeFactory;
        _options = options.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (_options.TelemetryRetentionDays <= 0)
        {
            return;
        }

        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                await PurgeAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Telemetry retention failed.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task<int> PurgeAsync(CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var cutoff = DateTimeOffset.UtcNow.AddDays(-_options.TelemetryRetentionDays);

        var deleted = await db.MachineEvents
            .Where(e => e.Type == MachineEventType.Telemetry && e.OccurredAt < cutoff)
            .ExecuteDeleteAsync(cancellationToken);

        if (deleted > 0)
        {
            _logger.LogInformation("Deleted {Count} telemetry events older than {Days} days.", deleted, _options.TelemetryRetentionDays);
        }

        return deleted;
    }
}

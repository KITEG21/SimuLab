using System.Text.Json;
using CncAcademy.Infrastructure.Configuration;
using CncAcademy.Infrastructure.Simulation;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace CncAcademy.Tests;

/// <summary>The in-process simulator used by default: driven tick by tick against a recording ingestion.</summary>
public sealed class EmbeddedSimulatorTests
{
    [Fact]
    public async Task Accelerated_session_gives_the_same_result_as_real_time()
    {
        var sessionId = Guid.NewGuid();
        var realTime = await RunAsync(sessionId, simulationSpeed: 1);
        var accelerated = await RunAsync(sessionId, simulationSpeed: 10);

        Assert.Equal(Summary(realTime), Summary(accelerated));
        Assert.True(realTime.Count(e => e.Type == "telemetry") > 0);
    }

    [Fact]
    public async Task Every_event_carries_a_monotonic_simulated_clock()
    {
        var events = await RunAsync(Guid.NewGuid(), simulationSpeed: 5);
        var clock = events.Select(e => e.ElapsedSeconds ?? -1).ToList();

        Assert.All(clock, value => Assert.True(value >= 0));
        Assert.Equal(clock.OrderBy(v => v), clock);
        Assert.Equal("session.completed", events[^1].Type);
    }

    [Fact]
    public async Task Changing_the_tool_after_the_wear_warning_prevents_the_breakage()
    {
        var store = new List<SimulationEventDto>();
        var gateway = CreateGateway(store);
        var sessionId = Guid.NewGuid();
        await StartAsync(gateway, sessionId, "breakdown", simulationSpeed: 1, target: 30);

        for (var tick = 0; tick < 2000 && gateway.IsRunning(sessionId); tick++)
        {
            var warningActive = store.Count(e => IsAlarm(e, "alarm.raised", "TOOL_WEAR")) > store.Count(e => IsAlarm(e, "alarm.cleared", "TOOL_WEAR"));
            var stopped = store.Count(e => e.Type == "downtime.started") > store.Count(e => e.Type == "downtime.ended");
            if (warningActive && !stopped)
            {
                await gateway.PublishCommandAsync("lathe-01", new SimulationCommandDto { Command = "tool-change", SessionId = sessionId });
            }

            await gateway.AdvanceAsync(1);
        }

        Assert.False(gateway.IsRunning(sessionId));
        Assert.DoesNotContain(store, e => IsAlarm(e, "alarm.raised", "SPINDLE_OVERLOAD"));
        Assert.Contains(store, e => e.Type == "downtime.started" && e.Data.GetProperty("reason").GetString() == "Cambio de herramienta (operador)");
        Assert.Equal(30, Produced(store));
    }

    private static string Summary(IReadOnlyList<SimulationEventDto> events)
    {
        var stops = string.Join(",", events.Where(e => e.Type == "downtime.started").Select(e => e.Data.GetProperty("reason").GetString()));
        var completed = events.Single(e => e.Type == "session.completed");
        return $"{Produced(events)}|{completed.Data.GetProperty("goodCount").GetInt32()}|{completed.ElapsedSeconds}|{stops}";
    }

    private static int Produced(IEnumerable<SimulationEventDto> events)
        => events.Where(e => e.Type == "production.cycle").Sum(e => e.Data.GetProperty("count").GetInt32());

    private static bool IsAlarm(SimulationEventDto e, string type, string code)
        => e.Type == type && e.Data.TryGetProperty("code", out var c) && c.GetString() == code;

    private static async Task<List<SimulationEventDto>> RunAsync(Guid sessionId, int simulationSpeed)
    {
        var store = new List<SimulationEventDto>();
        var gateway = CreateGateway(store);
        await StartAsync(gateway, sessionId, "breakdown", simulationSpeed, target: 20);

        for (var tick = 0; tick < 5000 && gateway.IsRunning(sessionId); tick++)
        {
            await gateway.AdvanceAsync(1);
        }

        Assert.False(gateway.IsRunning(sessionId));
        return store;
    }

    private static Task StartAsync(EmbeddedSimulationGateway gateway, Guid sessionId, string profile, int simulationSpeed, int target)
        => gateway.PublishCommandAsync("lathe-01", new SimulationCommandDto
        {
            Command = "start",
            MachineCode = "lathe-01",
            SessionId = sessionId,
            Config = new SimulationCommandConfig
            {
                TargetCount = target,
                PlannedMinutes = 30,
                FaultProfile = profile,
                IdealCycleTimeSeconds = 5,
                CuttingSpeedPct = 100,
                FeedPct = 100,
                SimulationSpeed = simulationSpeed,
                MachineType = "Turning"
            }
        });

    private static EmbeddedSimulationGateway CreateGateway(List<SimulationEventDto> store)
    {
        var services = new ServiceCollection()
            .AddSingleton(store)
            .AddScoped<IEventIngestionService, RecordingIngestion>()
            .BuildServiceProvider();

        return new EmbeddedSimulationGateway(
            services.GetRequiredService<IServiceScopeFactory>(),
            Options.Create(new SimulationOptions { TickMilliseconds = 1000, TimeScale = 1 }),
            NullLogger<EmbeddedSimulationGateway>.Instance);
    }

    private sealed class RecordingIngestion(List<SimulationEventDto> store) : IEventIngestionService
    {
        public Task<IngestionResult> IngestAsync(SimulationEventDto envelope, CancellationToken cancellationToken = default)
        {
            // Keep a detached copy: the JsonElement must outlive the serializer's buffer.
            envelope.Data = JsonDocument.Parse(envelope.Data.GetRawText()).RootElement.Clone();
            store.Add(envelope);
            return Task.FromResult(new IngestionResult(IngestionOutcome.Accepted, SessionId: envelope.SessionId));
        }
    }
}

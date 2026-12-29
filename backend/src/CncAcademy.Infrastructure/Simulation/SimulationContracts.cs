using System.Text.Json;
using CncAcademy.Domain.Machines;

namespace CncAcademy.Infrastructure.Simulation;

/// <summary>
/// Event envelope exchanged between the simulator (Python or embedded) and the API.
/// <see cref="Data"/> is a type-specific payload; see <see cref="SimulationPayloads"/>.
/// </summary>
public sealed class SimulationEventDto
{
    public Guid EventId { get; set; }
    public string MachineCode { get; set; } = string.Empty;
    public Guid? SessionId { get; set; }
    public string Type { get; set; } = string.Empty;
    public DateTimeOffset OccurredAt { get; set; } = DateTimeOffset.UtcNow;
    public JsonElement Data { get; set; }
    public string? Topic { get; set; }

    /// <summary>Active simulated seconds since the session started (excludes pauses). Optional.</summary>
    public double? ElapsedSeconds { get; set; }

    public MachineEventType TypeEnum => MachineEventTypes.TryParseTopicName(Type, out var type)
        ? type
        : throw new ArgumentException($"Unknown simulation event type '{Type}'.", nameof(Type));
}

public sealed record ProductionPayload(int Count, int ScrapCount, double CycleSeconds);

public sealed record StatePayload(string State, string? Reason);

public sealed record AlarmPayload(string Code, string Severity, string Message, string? Source);

public sealed record AlarmClearedPayload(string Code);

public sealed record DowntimePayload(string Reason, string Category);

public sealed record DowntimeEndedPayload(string? Reason);

public sealed record TelemetryPayload(
    double? SpindleRpm,
    double? TemperatureC,
    double? VibrationMmS,
    double? LoadPct,
    int? TotalCount,
    int? GoodCount,
    int? PartsSinceToolChange = null);

public sealed record SessionStartedPayload(int TargetCount);

public sealed record SessionCompletedPayload(string Reason, int? TotalCount, int? GoodCount);

public sealed record FaultInjectedPayload(string Fault, string? Code, string? Severity, string? Message);

public static class SimulationJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true
    };
}

public sealed class SimulationCommandDto
{
    public string Command { get; set; } = string.Empty;
    public string MachineCode { get; set; } = string.Empty;
    public Guid SessionId { get; set; }
    public SimulationCommandConfig? Config { get; set; }
    public DateTimeOffset IssuedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class SimulationCommandConfig
{
    public int TargetCount { get; set; }
    public int PlannedMinutes { get; set; }
    public string FaultProfile { get; set; } = "none";
    public double IdealCycleTimeSeconds { get; set; }
    public int CuttingSpeedPct { get; set; } = CuttingProcess.NominalSpeedPct;
    public int FeedPct { get; set; } = CuttingProcess.NominalPct;
    public int SimulationSpeed { get; set; } = 1;

    /// <summary>"Milling" or "Turning"; sets the nominal spindle speed reported in telemetry.</summary>
    public string MachineType { get; set; } = "Milling";
}

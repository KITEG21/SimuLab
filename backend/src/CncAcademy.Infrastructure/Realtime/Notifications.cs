using System.Text.Json;
using CncAcademy.Domain.Oee;
using CncAcademy.Domain.Machines;

namespace CncAcademy.Infrastructure.Realtime;

public sealed record MachineEventNotification(
    Guid EventId,
    string MachineCode,
    Guid? SessionId,
    string Type,
    string Topic,
    DateTimeOffset OccurredAt,
    JsonElement Data);

public sealed record SessionStateNotification(
    Guid SessionId,
    Guid MachineId,
    string MachineCode,
    string Status,
    string MachineState,
    int TotalCount,
    int GoodCount,
    int ScrapCount,
    int TargetCount,
    DateTimeOffset? EndedAt);

public sealed record ProductionNotification(
    Guid SessionId,
    Guid MachineId,
    string MachineCode,
    int DeltaCount,
    int TotalCount,
    int GoodCount,
    int ScrapCount,
    DateTimeOffset At);

public sealed record AlarmNotification(
    Guid AlarmId,
    Guid MachineId,
    string MachineCode,
    Guid? SessionId,
    string Code,
    string Severity,
    string Message,
    string? Source,
    DateTimeOffset RaisedAt,
    bool Active);

public sealed record OeeNotification(
    Guid MachineId,
    string MachineCode,
    Guid? SessionId,
    double AvailabilityPct,
    double PerformancePct,
    double QualityPct,
    double OeePct,
    int TotalCount,
    int GoodCount,
    int ScrapCount,
    double OperatingSeconds,
    double PlannedProductionSeconds,
    DateTimeOffset At)
{
    public static OeeNotification From(Machine machine, Guid? sessionId, OeeResult result, DateTimeOffset at)
        => new(
            machine.Id,
            machine.Code,
            sessionId,
            result.AvailabilityPercent,
            result.PerformancePercent,
            result.QualityPercent,
            result.OeePercent,
            result.TotalCount,
            result.GoodCount,
            result.ScrapCount,
            Math.Round(result.OperatingSeconds, 1),
            Math.Round(result.PlannedProductionSeconds, 1),
            at);
}

public sealed record TelemetryNotification(
    Guid MachineId,
    string MachineCode,
    Guid? SessionId,
    double? SpindleRpm,
    double? TemperatureC,
    double? VibrationMmS,
    double? LoadPct,
    int? TotalCount,
    int? GoodCount,
    int? PartsSinceToolChange,
    DateTimeOffset At);

public sealed record DowntimeNotification(
    Guid MachineId,
    string MachineCode,
    Guid SessionId,
    string Reason,
    string Category,
    DateTimeOffset StartedAt,
    DateTimeOffset? EndedAt,
    double DurationSeconds);

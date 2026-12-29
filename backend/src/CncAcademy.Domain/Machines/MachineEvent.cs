using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Machines;

public enum MachineEventType
{
    SessionStarted = 0,
    StateChanged = 1,
    Production = 2,
    AlarmRaised = 3,
    AlarmCleared = 4,
    DowntimeStarted = 5,
    DowntimeEnded = 6,
    Telemetry = 7,
    SessionCompleted = 8,
    FaultInjected = 9
}

/// <summary>
/// Raw, append-only event received from the simulation layer. <see cref="EventId"/> is
/// supplied by the producer and is unique; re-delivered events are ignored so production
/// counters are never incremented twice.
/// </summary>
public class MachineEvent : Entity
{
    public Guid EventId { get; set; }
    public Guid MachineId { get; set; }
    public Machine Machine { get; set; } = null!;

    public Guid? SimulationSessionId { get; set; }
    public SimulationSession? SimulationSession { get; set; }

    public MachineEventType Type { get; set; }
    public string? State { get; set; }
    public string? PayloadJson { get; set; }
    public DateTimeOffset OccurredAt { get; set; }
    public DateTimeOffset ProcessedAt { get; set; } = DateTimeOffset.UtcNow;
}

public static class MachineEventTypes
{
    public static string ToTopicName(this MachineEventType type) => type switch
    {
        MachineEventType.SessionStarted => "session.started",
        MachineEventType.StateChanged => "state.changed",
        MachineEventType.Production => "production.cycle",
        MachineEventType.AlarmRaised => "alarm.raised",
        MachineEventType.AlarmCleared => "alarm.cleared",
        MachineEventType.DowntimeStarted => "downtime.started",
        MachineEventType.DowntimeEnded => "downtime.ended",
        MachineEventType.Telemetry => "telemetry",
        MachineEventType.SessionCompleted => "session.completed",
        MachineEventType.FaultInjected => "fault.injected",
        _ => "unknown"
    };

    public static bool TryParseTopicName(string? value, out MachineEventType type)
    {
        type = value switch
        {
            "session.started" => MachineEventType.SessionStarted,
            "state.changed" => MachineEventType.StateChanged,
            "production.cycle" => MachineEventType.Production,
            "alarm.raised" => MachineEventType.AlarmRaised,
            "alarm.cleared" => MachineEventType.AlarmCleared,
            "downtime.started" => MachineEventType.DowntimeStarted,
            "downtime.ended" => MachineEventType.DowntimeEnded,
            "telemetry" => MachineEventType.Telemetry,
            "session.completed" => MachineEventType.SessionCompleted,
            "fault.injected" => MachineEventType.FaultInjected,
            _ => (MachineEventType)(-1)
        };

        return (int)type >= 0;
    }
}

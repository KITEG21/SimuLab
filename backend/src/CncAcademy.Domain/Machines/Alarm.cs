using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Machines;

public enum AlarmSeverity
{
    Info = 0,
    Warning = 1,
    Critical = 2
}

public class Alarm : Entity
{
    public Guid MachineId { get; set; }
    public Machine Machine { get; set; } = null!;

    public Guid? SimulationSessionId { get; set; }
    public SimulationSession? SimulationSession { get; set; }

    public string Code { get; set; } = string.Empty;
    public AlarmSeverity Severity { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? Source { get; set; }
    public DateTimeOffset RaisedAt { get; set; }
    public DateTimeOffset? ClearedAt { get; set; }
    public bool Acknowledged { get; set; }

    public bool IsActive => ClearedAt is null;

    public void Clear(DateTimeOffset now)
    {
        if (ClearedAt is null)
        {
            ClearedAt = now;
        }
    }

    public void Acknowledge()
    {
        Acknowledged = true;
    }
}

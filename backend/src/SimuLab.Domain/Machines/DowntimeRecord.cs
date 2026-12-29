using SimuLab.Domain.Common;

namespace SimuLab.Domain.Machines;

public enum DowntimeCategory
{
    Planned = 0,
    Unplanned = 1
}

public class DowntimeRecord : Entity
{
    public Guid MachineId { get; set; }
    public Machine Machine { get; set; } = null!;

    public Guid SimulationSessionId { get; set; }
    public SimulationSession SimulationSession { get; set; } = null!;

    public string Reason { get; set; } = string.Empty;
    public DowntimeCategory Category { get; set; }
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset? EndedAt { get; set; }
    public double DurationSeconds { get; set; }

    /// <summary>Business category chosen by the operator (see <see cref="DowntimeReasons"/>); null until classified.</summary>
    public string? ReasonCode { get; set; }
    public DateTimeOffset? ClassifiedAt { get; set; }
    public Guid? ClassifiedByUserId { get; set; }

    public bool IsOpen => EndedAt is null;

    public void Classify(string reasonCode, Guid userId, DateTimeOffset at)
    {
        if (!DowntimeReasons.IsValid(reasonCode))
        {
            throw new DomainException($"Unknown downtime reason: '{reasonCode}'.");
        }

        ReasonCode = reasonCode;
        ClassifiedByUserId = userId;
        ClassifiedAt = at;
    }

    public void End(DateTimeOffset endedAt)
    {
        if (EndedAt is not null)
        {
            throw new DomainException("The stop has already been closed.");
        }

        if (endedAt < StartedAt)
        {
            throw new DomainException("The end time cannot be earlier than the start time.");
        }

        EndedAt = endedAt;
        DurationSeconds = (endedAt - StartedAt).TotalSeconds;
    }

    /// <summary>Closes the stop with a duration measured on the simulator's clock (accelerated sessions).</summary>
    public void End(DateTimeOffset endedAt, double simulatedSeconds)
    {
        End(endedAt < StartedAt ? StartedAt : endedAt);
        DurationSeconds = Math.Max(0, simulatedSeconds);
    }
}

using CncAcademy.Domain.Common;
using CncAcademy.Domain.Users;

namespace CncAcademy.Domain.Machines;

public enum SimulationStatus
{
    Pending = 0,
    Running = 1,
    Paused = 2,
    Completed = 3,
    Stopped = 4,
    Failed = 5
}

public class SimulationSession : Entity
{
    public Guid MachineId { get; set; }
    public Machine Machine { get; set; } = null!;

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public int TargetCount { get; set; } = 20;
    public int PlannedMinutes { get; set; } = 2;
    public string FaultProfile { get; set; } = "none";

    /// <summary>Cutting speed as a percentage of the tool catalogue's nominal Vc (see <see cref="CuttingProcess"/>).</summary>
    public int CuttingSpeedPct { get; set; } = CuttingProcess.NominalSpeedPct;

    /// <summary>Feed as a percentage of the catalogue's nominal feed (see <see cref="CuttingProcess"/>).</summary>
    public int FeedPct { get; set; } = CuttingProcess.NominalPct;

    /// <summary>How many simulated seconds pass per real second (1, 2, 5 or 10).</summary>
    public int SimulationSpeed { get; set; } = 1;

    /// <summary>
    /// Active simulated time reported by the simulator (excludes pauses). When present it is the OEE clock, so
    /// accelerated sessions stay consistent; sessions fed by other sources fall back to the wall clock.
    /// </summary>
    public double SimulatedSeconds { get; set; }
    public double? CurrentDowntimeStartedSimSeconds { get; set; }

    /// <summary>Operator-requested tool changes during the session.</summary>
    public int ToolChanges { get; set; }

    public SimulationStatus Status { get; set; } = SimulationStatus.Pending;

    /// <summary>
    /// State of the learner's own instance of the machine (running, alarm, maintenance…). Every learner works on a
    /// private virtual copy of each machine, so this lives on the session, not on the shared machine catalogue.
    /// </summary>
    public MachineOperationalState MachineState { get; set; } = MachineOperationalState.Idle;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset StartedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? EndedAt { get; set; }
    public DateTimeOffset? LastEventAt { get; set; }

    public int TotalCount { get; set; }
    public int GoodCount { get; set; }
    public int ScrapCount { get; set; }

    public double PlannedDowntimeSeconds { get; set; }
    public double UnplannedDowntimeSeconds { get; set; }
    public string? CompletionReason { get; set; }

    /// <summary>Accumulated paused time. Paused time is excluded from the OEE window.</summary>
    public double PausedSeconds { get; set; }
    public DateTimeOffset? PausedAt { get; set; }

    /// <summary>Start and category of the stop in progress, so live OEE can account for it before it ends.</summary>
    public DateTimeOffset? CurrentDowntimeStartedAt { get; set; }
    public DowntimeCategory? CurrentDowntimeCategory { get; set; }

    /// <summary>
    /// Mirrors MachineId while the session is active (Running/Paused) and is null once terminal. A unique index on
    /// (UserId, ActiveMachineId) enforces "one active simulation per learner and machine" in the database, while
    /// different learners can use the same machine at the same time.
    /// </summary>
    public Guid? ActiveMachineId { get; set; }

    public List<ProductionRecord> ProductionRecords { get; set; } = new();
    public List<DowntimeRecord> DowntimeRecords { get; set; } = new();
    public List<Alarm> Alarms { get; set; } = new();
    public List<OeeSnapshot> OeeSnapshots { get; set; } = new();

    public bool IsActive => Status is SimulationStatus.Running or SimulationStatus.Paused;

    public double PlannedProductionSeconds => Math.Max(0, PlannedMinutes * 60.0);

    public void Start(DateTimeOffset now)
    {
        if (Status != SimulationStatus.Pending)
        {
            throw new DomainException("La simulación ya ha sido iniciada.");
        }

        Status = SimulationStatus.Running;
        StartedAt = now;
        ActiveMachineId = MachineId;
        MachineState = MachineOperationalState.Running;
    }

    public void Pause(DateTimeOffset now)
    {
        if (Status != SimulationStatus.Running)
        {
            throw new DomainException("Solo se puede pausar una simulación en ejecución.");
        }

        Status = SimulationStatus.Paused;
        PausedAt = now;
    }

    public void Resume(DateTimeOffset now)
    {
        if (Status != SimulationStatus.Paused)
        {
            throw new DomainException("Solo se puede reanudar una simulación pausada.");
        }

        Status = SimulationStatus.Running;
        ClosePause(now);
    }

    /// <summary>
    /// Time the order has actually been on the machine: wall-clock since start, minus pauses.
    /// This is the window OEE is measured over, both live and once the order is closed.
    /// </summary>
    public double ActiveSeconds(DateTimeOffset now)
    {
        if (SimulatedSeconds > 0)
        {
            return SimulatedSeconds;
        }

        var end = EndedAt ?? now;
        var paused = PausedSeconds + (PausedAt is { } since ? Math.Max(0, (end - since).TotalSeconds) : 0);
        return Math.Max(0, (end - StartedAt).TotalSeconds - paused);
    }

    /// <summary>Downtime of the given category, including the stop still in progress.</summary>
    public double DowntimeSeconds(DowntimeCategory category, DateTimeOffset now)
    {
        var closed = category == DowntimeCategory.Planned ? PlannedDowntimeSeconds : UnplannedDowntimeSeconds;
        if (CurrentDowntimeCategory != category)
        {
            return closed;
        }

        if (SimulatedSeconds > 0 && CurrentDowntimeStartedSimSeconds is { } simStart)
        {
            closed += Math.Max(0, SimulatedSeconds - simStart);
        }
        else if (CurrentDowntimeStartedAt is { } started)
        {
            closed += Math.Max(0, ((EndedAt ?? now) - started).TotalSeconds);
        }

        return closed;
    }

    private void ClosePause(DateTimeOffset now)
    {
        if (PausedAt is { } since)
        {
            PausedSeconds += Math.Max(0, (now - since).TotalSeconds);
            PausedAt = null;
        }
    }

    public void Stop(DateTimeOffset now, string reason)
    {
        EnsureActive();
        Status = SimulationStatus.Stopped;
        CompletedAt(now, reason);
    }

    public void Complete(DateTimeOffset now, string reason)
    {
        EnsureActive();
        Status = SimulationStatus.Completed;
        CompletedAt(now, reason);
    }

    public void Fail(DateTimeOffset now, string reason)
    {
        EnsureActive();
        Status = SimulationStatus.Failed;
        CompletedAt(now, reason);
    }

    private void EnsureActive()
    {
        if (!IsActive)
        {
            throw new DomainException("La simulación no está activa.");
        }
    }

    private void CompletedAt(DateTimeOffset now, string reason)
    {
        ClosePause(now);
        MachineState = MachineOperationalState.Idle;
        EndedAt = now;
        CompletionReason = reason;
        ActiveMachineId = null;
    }
}

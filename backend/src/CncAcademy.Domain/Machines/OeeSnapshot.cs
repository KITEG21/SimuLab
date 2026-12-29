using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Machines;

/// <summary>
/// Immutable OEE measurement for a machine/session over a period. Snapshots are the
/// historical source of truth for dashboards and for challenge evaluation.
/// </summary>
public class OeeSnapshot : Entity
{
    public Guid MachineId { get; set; }
    public Machine Machine { get; set; } = null!;

    public Guid? SimulationSessionId { get; set; }
    public SimulationSession? SimulationSession { get; set; }

    public DateTimeOffset PeriodStart { get; set; }
    public DateTimeOffset PeriodEnd { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public double PlannedProductionSeconds { get; set; }
    public double PlannedDowntimeSeconds { get; set; }
    public double UnplannedDowntimeSeconds { get; set; }
    public double OperatingSeconds { get; set; }

    public int TotalCount { get; set; }
    public int GoodCount { get; set; }
    public double IdealCycleTimeSeconds { get; set; }

    public double Availability { get; set; }
    public double Performance { get; set; }
    public double Quality { get; set; }
    public double Oee { get; set; }
}

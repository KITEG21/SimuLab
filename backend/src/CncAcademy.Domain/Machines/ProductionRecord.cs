using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Machines;

/// <summary>
/// A batch of finished cycles reported by the simulator. Batches keep the write volume
/// low while preserving the ordered production history used for OEE calculations.
/// </summary>
public class ProductionRecord : Entity
{
    public Guid MachineId { get; set; }
    public Machine Machine { get; set; } = null!;

    public Guid SimulationSessionId { get; set; }
    public SimulationSession SimulationSession { get; set; } = null!;

    public int Count { get; set; }
    public int ScrapCount { get; set; }
    public double CycleSeconds { get; set; }
    public DateTimeOffset RecordedAt { get; set; }
}

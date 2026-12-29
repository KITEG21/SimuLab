using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Machines;

public enum MachineType
{
    Milling = 0,
    Turning = 1
}

public enum MachineOperationalState
{
    Idle = 0,
    Running = 1,
    Paused = 2,
    Alarm = 3,
    Maintenance = 4,
    Offline = 5
}

public class Machine : Entity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public MachineType Type { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Controller { get; set; } = string.Empty;
    public int AxisCount { get; set; }
    public double IdealCycleTimeSeconds { get; set; }
    public string Location { get; set; } = "Planta virtual";
    public bool IsActive { get; set; } = true;
    public MachineOperationalState State { get; set; } = MachineOperationalState.Idle;
    public string ImageKey { get; set; } = "mill";

    public List<SimulationSession> Sessions { get; set; } = new();
}

using SimuLab.Domain.Machines;

namespace SimuLab.Infrastructure.Persistence;

/// <summary>
/// The virtual plant: machine definitions are part of the simulator, so they stay in code. Course content
/// (lessons, question banks, challenges) lives in the content/ folder and is loaded by <see cref="ContentLoader"/>.
/// </summary>
public static class PlantCatalog
{
    public static IReadOnlyList<Machine> BuildMachines() => new List<Machine>
    {
        new()
        {
            Code = "mill-01",
            Name = "VMC-01 Mill",
            Type = MachineType.Milling,
            Description = "3-axis vertical machining centre for facing, contouring and drilling.",
            Controller = "Fanuc 0i-MF",
            AxisCount = 3,
            IdealCycleTimeSeconds = 6,
            Location = "Cell A · Milling",
            ImageKey = "mill",
            State = MachineOperationalState.Idle
        },
        new()
        {
            Code = "mill-02",
            Name = "VMC-02 Mill",
            Type = MachineType.Milling,
            Description = "Vertical machining centre with a fourth axis for complex prismatic parts.",
            Controller = "Siemens SINUMERIK 828D",
            AxisCount = 4,
            IdealCycleTimeSeconds = 8,
            Location = "Cell A · Milling",
            ImageKey = "mill",
            State = MachineOperationalState.Idle
        },
        new()
        {
            Code = "lathe-01",
            Name = "TL-01 CNC Lathe",
            Type = MachineType.Turning,
            Description = "Two-axis lathe for turning, facing and threading round parts.",
            Controller = "Fanuc 0i-TF",
            AxisCount = 2,
            IdealCycleTimeSeconds = 5,
            Location = "Cell B · Turning",
            ImageKey = "lathe",
            State = MachineOperationalState.Idle
        }
    };
}

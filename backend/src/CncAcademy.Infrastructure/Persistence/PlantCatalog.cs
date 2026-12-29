using CncAcademy.Domain.Machines;

namespace CncAcademy.Infrastructure.Persistence;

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
            Name = "Fresadora VMC-01",
            Type = MachineType.Milling,
            Description = "Centro de mecanizado vertical de 3 ejes para planeado, contorneado y taladrado.",
            Controller = "Fanuc 0i-MF",
            AxisCount = 3,
            IdealCycleTimeSeconds = 6,
            Location = "Celda A · Fresado",
            ImageKey = "mill",
            State = MachineOperationalState.Idle
        },
        new()
        {
            Code = "mill-02",
            Name = "Fresadora VMC-02",
            Type = MachineType.Milling,
            Description = "Centro vertical con cuarto eje para piezas prismáticas complejas.",
            Controller = "Siemens SINUMERIK 828D",
            AxisCount = 4,
            IdealCycleTimeSeconds = 8,
            Location = "Celda A · Fresado",
            ImageKey = "mill",
            State = MachineOperationalState.Idle
        },
        new()
        {
            Code = "lathe-01",
            Name = "Torno CNC TL-01",
            Type = MachineType.Turning,
            Description = "Torno de dos ejes para cilindrado, refrentado y roscado de piezas de revolución.",
            Controller = "Fanuc 0i-TF",
            AxisCount = 2,
            IdealCycleTimeSeconds = 5,
            Location = "Celda B · Torneado",
            ImageKey = "lathe",
            State = MachineOperationalState.Idle
        }
    };
}

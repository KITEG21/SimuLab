namespace CncAcademy.Infrastructure.Simulation;

/// <summary>
/// Sends control commands to the simulation layer. Two implementations exist:
/// an in-process engine for local/demo runs and an MQTT gateway for the Python simulator.
/// </summary>
public interface ISimulationGateway
{
    bool IsAvailable { get; }
    Task PublishCommandAsync(string machineCode, SimulationCommandDto command, CancellationToken cancellationToken = default);
}

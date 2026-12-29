using CncAcademy.Api.Contracts;
using CncAcademy.Api.Extensions;
using CncAcademy.Api.Mapping;
using CncAcademy.Infrastructure.Configuration;
using CncAcademy.Infrastructure.Services;
using CncAcademy.Infrastructure.Simulation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace CncAcademy.Api.Controllers;

/// <summary>
/// Industry 4.0 lab: exposes the live factory state plus the MQTT topology so students
/// can inspect the same event stream the simulator publishes.
/// </summary>
[ApiController]
[Route("api/lab")]
[Authorize]
public sealed class LabController : ControllerBase
{
    private readonly ISimulationService _simulations;
    private readonly IChallengeService _challenges;
    private readonly ISimulationGateway _gateway;
    private readonly SimulationOptions _options;

    public LabController(
        ISimulationService simulations,
        IChallengeService challenges,
        ISimulationGateway gateway,
        IOptions<SimulationOptions> options)
    {
        _simulations = simulations;
        _challenges = challenges;
        _gateway = gateway;
        _options = options.Value;
    }

    [HttpGet("overview")]
    public async Task<ActionResult<LabOverviewDto>> GetOverview(CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var machines = await _simulations.GetMachinesAsync(User.GetUserId(), cancellationToken);
        var events = await _simulations.GetUserEventsAsync(userId, 25, cancellationToken);
        var metrics = await _challenges.ComputeMetricsAsync(userId, cancellationToken);

        var broker = new LabBrokerInfoDto(
            _options.IsMqtt ? "MQTT · Mosquitto" : "Simulador embebido",
            _options.TopicPrefix,
            $"{_options.TopicPrefix}/{{machineCode}}/events",
            $"{_options.TopicPrefix}/{{machineCode}}/commands",
            _gateway.IsAvailable);

        return Ok(new LabOverviewDto(
            machines.Select(m => m.ToDto()).ToList(),
            events.Select(e => e.ToDto()).ToList(),
            metrics.ToDto(),
            broker));
    }

    [HttpGet("events")]
    public async Task<ActionResult<IReadOnlyList<MachineEventDto>>> GetEvents(
        [FromQuery] int take = 50,
        CancellationToken cancellationToken = default)
    {
        var events = await _simulations.GetUserEventsAsync(User.GetUserId(), take, cancellationToken);
        return Ok(events.Select(e => e.ToDto()).ToList());
    }
}

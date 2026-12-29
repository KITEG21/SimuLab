using CncAcademy.Api.Contracts;
using CncAcademy.Api.Extensions;
using CncAcademy.Api.Mapping;
using CncAcademy.Domain.Machines;
using CncAcademy.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CncAcademy.Api.Controllers;

[ApiController]
[Route("api/machines")]
[Authorize]
public sealed class MachinesController : ControllerBase
{
    private readonly ISimulationService _simulations;

    public MachinesController(ISimulationService simulations)
    {
        _simulations = simulations;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<MachineDto>>> GetMachines(CancellationToken cancellationToken)
    {
        var machines = await _simulations.GetMachinesAsync(User.GetUserId(), cancellationToken);
        return Ok(machines.Select(m => m.ToDto()).ToList());
    }

    [HttpGet("{machineId:guid}")]
    public async Task<ActionResult<MachineDto>> GetMachine(Guid machineId, CancellationToken cancellationToken)
    {
        var machine = await _simulations.GetMachineAsync(machineId, User.GetUserId(), cancellationToken);
        return machine is null ? NotFound() : Ok(machine.ToDto());
    }

    [HttpGet("{machineId:guid}/oee")]
    public async Task<ActionResult<OeeDto>> GetOee(Guid machineId, CancellationToken cancellationToken)
    {
        var oee = await _simulations.GetMachineOeeAsync(machineId, User.GetUserId(), cancellationToken);
        return Ok(oee.ToDto());
    }

    [HttpGet("{machineId:guid}/oee/history")]
    public async Task<ActionResult<IReadOnlyList<OeeSnapshotDto>>> GetOeeHistory(
        Guid machineId,
        [FromQuery] DateTimeOffset? from,
        CancellationToken cancellationToken)
    {
        var history = await _simulations.GetOeeHistoryAsync(machineId, User.GetUserId(), from, cancellationToken);
        return Ok(history.Select(s => s.ToDto()).ToList());
    }

    [HttpGet("{machineId:guid}/events")]
    public async Task<ActionResult<IReadOnlyList<MachineEventDto>>> GetEvents(
        Guid machineId,
        [FromQuery] int take = 50,
        CancellationToken cancellationToken = default)
    {
        var events = await _simulations.GetEventsAsync(machineId, User.GetUserId(), take, cancellationToken);
        return Ok(events.Select(e => e.ToDto()).ToList());
    }

    [HttpGet("{machineId:guid}/alarms")]
    public async Task<ActionResult<IReadOnlyList<AlarmDto>>> GetAlarms(
        Guid machineId,
        [FromQuery] int take = 50,
        CancellationToken cancellationToken = default)
    {
        var alarms = await _simulations.GetAlarmsAsync(machineId, User.GetUserId(), take, cancellationToken);
        return Ok(alarms.Select(a => a.ToDto()).ToList());
    }

    [HttpGet("downtime-reasons")]
    public ActionResult<IReadOnlyList<DowntimeReasonDto>> GetDowntimeReasons()
        => Ok(DowntimeReasons.All.Select(r => new DowntimeReasonDto(r.Code, r.Label, r.Description)).ToList());

    [HttpGet("{machineId:guid}/downtimes")]
    public async Task<ActionResult<IReadOnlyList<DowntimeDto>>> GetDowntimes(
        Guid machineId,
        [FromQuery] int take = 50,
        CancellationToken cancellationToken = default)
    {
        var downtimes = await _simulations.GetDowntimesAsync(machineId, User.GetUserId(), take, cancellationToken);
        var userId = User.GetUserId();
        return Ok(downtimes.Select(d => d.ToDto(userId)).ToList());
    }

    [HttpPost("{machineId:guid}/downtimes/{downtimeId:guid}/classify")]
    public async Task<ActionResult<DowntimeDto>> ClassifyDowntime(
        Guid machineId,
        Guid downtimeId,
        [FromBody] ClassifyDowntimeRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var downtime = await _simulations.ClassifyDowntimeAsync(userId, machineId, downtimeId, request.ReasonCode, cancellationToken);
        return Ok(downtime.ToDto(userId));
    }

    [HttpGet("{machineId:guid}/active-session")]
    public async Task<ActionResult<SessionDto>> GetActiveSession(Guid machineId, CancellationToken cancellationToken)
    {
        var session = await _simulations.GetActiveSessionAsync(machineId, User.GetUserId(), cancellationToken);
        return session is null ? NoContent() : Ok(session.ToDto());
    }

    [HttpPost("{machineId:guid}/sessions")]
    public async Task<ActionResult<SessionDto>> StartSession(
        Guid machineId,
        [FromBody] StartSimulationRequest request,
        CancellationToken cancellationToken)
    {
        var session = await _simulations.StartAsync(
            User.GetUserId(),
            machineId,
            request.TargetCount,
            request.PlannedMinutes,
            request.FaultProfile,
            request.CuttingSpeedPct ?? CuttingProcess.NominalSpeedPct,
            request.FeedPct ?? CuttingProcess.NominalPct,
            request.SimulationSpeed ?? 1,
            cancellationToken);

        return StatusCode(StatusCodes.Status201Created, session.ToDto());
    }

    [HttpPost("{machineId:guid}/reset")]
    public async Task<ActionResult<ResetMachineResponseDto>> ResetMachine(Guid machineId, CancellationToken cancellationToken)
    {
        var result = await _simulations.ResetMachineAsync(User.GetUserId(), machineId, cancellationToken);
        return Ok(result.ToDto());
    }
}

using CncAcademy.Api.Contracts;
using CncAcademy.Api.Extensions;
using CncAcademy.Api.Mapping;
using CncAcademy.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CncAcademy.Api.Controllers;

[ApiController]
[Route("api/simulations")]
[Authorize]
public sealed class SimulationsController : ControllerBase
{
    private readonly ISimulationService _simulations;
    private readonly IOeeService _oee;

    public SimulationsController(ISimulationService simulations, IOeeService oee)
    {
        _simulations = simulations;
        _oee = oee;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SessionDto>>> GetSessions(
        [FromQuery] int take = 20,
        CancellationToken cancellationToken = default)
    {
        var sessions = await _simulations.GetUserSessionsAsync(User.GetUserId(), take, cancellationToken);
        return Ok(sessions.Select(s => s.ToDto()).ToList());
    }

    [HttpGet("{sessionId:guid}")]
    public async Task<ActionResult<SessionDetailDto>> GetSession(Guid sessionId, CancellationToken cancellationToken)
    {
        var session = await _simulations.GetSessionAsync(User.GetUserId(), sessionId, cancellationToken);
        if (session is null)
        {
            return NotFound();
        }

        var oee = _oee.Evaluate(session, session.Machine.IdealCycleTimeSeconds);
        return Ok(new SessionDetailDto(session.ToDto(), oee.ToDto()));
    }

    [HttpPost("{sessionId:guid}/commands")]
    public async Task<ActionResult<CommandResponseDto>> SendCommand(
        Guid sessionId,
        [FromBody] SimulationCommandRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _simulations.SendCommandAsync(
            User.GetUserId(),
            sessionId,
            request.Command,
            cancellationToken);

        return Ok(result.ToDto());
    }

    [HttpGet("{sessionId:guid}/events")]
    public async Task<ActionResult<IReadOnlyList<MachineEventDto>>> GetSessionEvents(
        Guid sessionId,
        [FromQuery] int take = 100,
        CancellationToken cancellationToken = default)
    {
        var session = await _simulations.GetSessionAsync(User.GetUserId(), sessionId, cancellationToken);
        if (session is null)
        {
            return NotFound();
        }

        var events = await _simulations.GetUserEventsAsync(User.GetUserId(), 500, cancellationToken);
        var sessionEvents = events
            .Where(e => e.SimulationSessionId == sessionId)
            .Take(Math.Clamp(take, 1, 500))
            .ToList();

        return Ok(sessionEvents.Select(e => e.ToDto()).ToList());
    }
}

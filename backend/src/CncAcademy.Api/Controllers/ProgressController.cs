using CncAcademy.Api.Contracts;
using CncAcademy.Api.Extensions;
using CncAcademy.Api.Mapping;
using CncAcademy.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CncAcademy.Api.Controllers;

[ApiController]
[Route("api")]
[Authorize]
public sealed class ProgressController : ControllerBase
{
    private readonly IProgressService _progress;

    public ProgressController(IProgressService progress)
    {
        _progress = progress;
    }

    [HttpGet("progress")]
    public async Task<ActionResult<ProgressDto>> GetProgress(CancellationToken cancellationToken)
    {
        var progress = await _progress.GetProgressAsync(User.GetUserId(), cancellationToken);
        return Ok(progress.ToDto());
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<DashboardDto>> GetDashboard(CancellationToken cancellationToken)
    {
        var dashboard = await _progress.GetDashboardAsync(User.GetUserId(), cancellationToken);
        return dashboard is null ? NotFound() : Ok(dashboard.ToDto());
    }
}

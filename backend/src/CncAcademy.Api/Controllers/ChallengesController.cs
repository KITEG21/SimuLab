using CncAcademy.Api.Contracts;
using CncAcademy.Api.Extensions;
using CncAcademy.Api.Mapping;
using CncAcademy.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CncAcademy.Api.Controllers;

[ApiController]
[Route("api/challenges")]
[Authorize]
public sealed class ChallengesController : ControllerBase
{
    private readonly IChallengeService _challenges;

    public ChallengesController(IChallengeService challenges)
    {
        _challenges = challenges;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ChallengeDto>>> GetChallenges(CancellationToken cancellationToken)
    {
        var challenges = await _challenges.GetOverviewAsync(User.GetUserId(), cancellationToken);
        return Ok(challenges.Select(c => c.ToDto()).ToList());
    }

    [HttpGet("metrics")]
    public async Task<ActionResult<ChallengeMetricsDto>> GetMetrics(CancellationToken cancellationToken)
    {
        var metrics = await _challenges.ComputeMetricsAsync(User.GetUserId(), cancellationToken);
        return Ok(metrics.ToDto());
    }

    [HttpGet("attempts")]
    public async Task<ActionResult<IReadOnlyList<ChallengeAttemptDto>>> GetAttempts(CancellationToken cancellationToken)
    {
        var attempts = await _challenges.GetAttemptsAsync(User.GetUserId(), cancellationToken);
        return Ok(attempts.Select(a => a.ToDto()).ToList());
    }

    [HttpPost("{slug}/submit")]
    public async Task<ActionResult<ChallengeSubmitResultDto>> Submit(string slug, CancellationToken cancellationToken)
    {
        var result = await _challenges.SubmitAsync(User.GetUserId(), slug, cancellationToken);
        return Ok(result.ToDto());
    }
}

using SimuLab.Api.Contracts;
using SimuLab.Api.Extensions;
using SimuLab.Api.Mapping;
using SimuLab.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace SimuLab.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController : ControllerBase
{
    private readonly IAuthService _auth;
    private readonly IAccountService _accounts;

    public AuthController(IAuthService auth, IAccountService accounts)
    {
        _auth = auth;
        _accounts = accounts;
    }

    [HttpPost("register")]
    [EnableRateLimiting("auth")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Register(
        [FromBody] RegisterRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _auth.RegisterAsync(request.Email, request.DisplayName, request.Password, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, result.ToDto());
    }

    [HttpPost("login")]
    [EnableRateLimiting("auth")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _auth.LoginAsync(request.Email, request.Password, cancellationToken);
        if (result is null)
        {
            return Unauthorized(new { message = "Incorrect email or password." });
        }

        return Ok(result.ToDto());
    }

    /// <summary>Starts a private demo: a temporary guest account with sample activity, deleted after a day.</summary>
    [HttpPost("demo")]
    [EnableRateLimiting("auth")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> StartDemo(CancellationToken cancellationToken)
    {
        var result = await _accounts.StartGuestAsync(cancellationToken);
        return StatusCode(StatusCodes.Status201Created, result.ToDto());
    }

    /// <summary>Deletes the signed-in account and all its progress, batches and attempts.</summary>
    [HttpDelete("me")]
    [Authorize]
    public async Task<IActionResult> DeleteMe(CancellationToken cancellationToken)
    {
        await _accounts.DeleteAsync(User.GetUserId(), cancellationToken);
        return NoContent();
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UserProfileDto>> Me(CancellationToken cancellationToken)
    {
        var user = await _auth.GetUserAsync(User.GetUserId(), cancellationToken);
        return user is null ? NotFound() : Ok(user.ToProfileDto());
    }
}

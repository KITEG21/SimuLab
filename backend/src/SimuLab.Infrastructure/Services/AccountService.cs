using System.Security.Cryptography;
using SimuLab.Domain.Common;
using SimuLab.Domain.Users;
using SimuLab.Infrastructure.Auth;
using SimuLab.Infrastructure.Configuration;
using SimuLab.Infrastructure.Persistence;
using SimuLab.Infrastructure.Simulation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace SimuLab.Infrastructure.Services;

public interface IAccountService
{
    /// <summary>Creates a private, temporary demo account with sample activity and signs it in.</summary>
    Task<AuthResult> StartGuestAsync(CancellationToken cancellationToken = default);

    /// <summary>Deletes an account and everything it produced. Running batches are stopped first.</summary>
    Task DeleteAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Deletes guest accounts older than <see cref="DemoOptions.GuestLifetimeHours"/>; returns how many.</summary>
    Task<int> DeleteExpiredGuestsAsync(CancellationToken cancellationToken = default);
}

/// <summary>
/// Account lifecycle beyond sign-in: per-visitor demo accounts (so visitors never share, or stop, each other's
/// batches) and deletion, used both by "delete my account" and by the guest cleanup job.
/// </summary>
public sealed class AccountService : IAccountService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly ITokenService _tokens;
    private readonly ISimulationGateway _gateway;
    private readonly DemoOptions _options;
    private readonly ILogger<AccountService> _logger;

    public AccountService(
        AppDbContext db,
        IPasswordHasher hasher,
        ITokenService tokens,
        ISimulationGateway gateway,
        IOptions<DemoOptions> options,
        ILogger<AccountService> logger)
    {
        _db = db;
        _hasher = hasher;
        _tokens = tokens;
        _gateway = gateway;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<AuthResult> StartGuestAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var user = new User
        {
            Email = $"guest-{Guid.NewGuid():N}@{DemoActivitySeeder.GuestEmailDomain}",
            DisplayName = "Guest",
            // Nobody signs in with this password: the guest only ever uses the token issued here.
            PasswordHash = _hasher.Hash(Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))),
            Role = UserRoles.Student,
            CreatedAt = now,
            LastActivityAt = now
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync(cancellationToken);

        await DemoActivitySeeder.SeedActivityAsync(_db, user, cancellationToken);

        var token = _tokens.CreateToken(user);
        return new AuthResult(user, token.Token, token.ExpiresAt);
    }

    public async Task DeleteAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("The user does not exist.");

        var sessions = await _db.SimulationSessions
            .Include(s => s.Machine)
            .Where(s => s.UserId == userId)
            .ToListAsync(cancellationToken);

        foreach (var session in sessions.Where(s => s.IsActive))
        {
            try
            {
                await _gateway.PublishCommandAsync(session.Machine.Code, new SimulationCommandDto
                {
                    Command = "reset",
                    MachineCode = session.Machine.Code,
                    SessionId = session.Id
                }, cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not stop session {SessionId} before deleting its account.", session.Id);
            }
        }

        // Every child row is removed explicitly instead of relying on the database: events and alarms would only
        // lose their session link (SET NULL), and providers without cascades would leave orphans behind.
        var sessionIds = sessions.Select(s => s.Id).ToList();
        _db.ProductionRecords.RemoveRange(await _db.ProductionRecords.Where(r => sessionIds.Contains(r.SimulationSessionId)).ToListAsync(cancellationToken));
        _db.DowntimeRecords.RemoveRange(await _db.DowntimeRecords.Where(r => sessionIds.Contains(r.SimulationSessionId)).ToListAsync(cancellationToken));
        _db.OeeSnapshots.RemoveRange(await _db.OeeSnapshots
            .Where(s => s.SimulationSessionId != null && sessionIds.Contains(s.SimulationSessionId.Value))
            .ToListAsync(cancellationToken));
        _db.MachineEvents.RemoveRange(await _db.MachineEvents
            .Where(e => e.SimulationSessionId != null && sessionIds.Contains(e.SimulationSessionId.Value))
            .ToListAsync(cancellationToken));
        _db.Alarms.RemoveRange(await _db.Alarms
            .Where(a => a.SimulationSessionId != null && sessionIds.Contains(a.SimulationSessionId.Value))
            .ToListAsync(cancellationToken));
        _db.ChallengeAttempts.RemoveRange(await _db.ChallengeAttempts.Where(a => a.UserId == userId).ToListAsync(cancellationToken));
        _db.AssessmentAttempts.RemoveRange(await _db.AssessmentAttempts.Where(a => a.UserId == userId).ToListAsync(cancellationToken));
        _db.LessonProgresses.RemoveRange(await _db.LessonProgresses.Where(p => p.UserId == userId).ToListAsync(cancellationToken));
        _db.LessonTaskProgress.RemoveRange(await _db.LessonTaskProgress.Where(p => p.UserId == userId).ToListAsync(cancellationToken));
        _db.SimulationSessions.RemoveRange(sessions);
        _db.Users.Remove(user);

        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task<int> DeleteExpiredGuestsAsync(CancellationToken cancellationToken = default)
    {
        var cutoff = DateTimeOffset.UtcNow.AddHours(-Math.Max(1, _options.GuestLifetimeHours));
        var expired = await _db.Users
            .Where(u => u.Email.EndsWith("@" + DemoActivitySeeder.GuestEmailDomain) && u.CreatedAt < cutoff)
            .Select(u => u.Id)
            .ToListAsync(cancellationToken);

        foreach (var id in expired)
        {
            await DeleteAsync(id, cancellationToken);
        }

        return expired.Count;
    }
}

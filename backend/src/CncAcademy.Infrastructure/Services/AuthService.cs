using System.Net.Mail;
using CncAcademy.Domain.Common;
using CncAcademy.Domain.Users;
using CncAcademy.Infrastructure.Auth;
using CncAcademy.Infrastructure.Configuration;
using Microsoft.Extensions.Options;
using CncAcademy.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CncAcademy.Infrastructure.Services;

public sealed record AuthResult(User User, string Token, DateTimeOffset ExpiresAt);

public interface IAuthService
{
    Task<AuthResult> RegisterAsync(string email, string displayName, string password, CancellationToken cancellationToken = default);
    Task<AuthResult?> LoginAsync(string email, string password, CancellationToken cancellationToken = default);
    Task<User?> GetUserAsync(Guid userId, CancellationToken cancellationToken = default);
}

public sealed class AuthService : IAuthService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly ITokenService _tokens;
    private readonly AuthOptions _options;

    public AuthService(AppDbContext db, IPasswordHasher hasher, ITokenService tokens, IOptions<AuthOptions> options)
    {
        _db = db;
        _hasher = hasher;
        _tokens = tokens;
        _options = options.Value;
    }

    public async Task<AuthResult> RegisterAsync(
        string email,
        string displayName,
        string password,
        CancellationToken cancellationToken = default)
    {
        email = NormalizeEmail(email);
        displayName = displayName.Trim();

        if (!IsValidEmail(email))
        {
            throw new DomainException("El correo electrónico no es válido.");
        }

        if (displayName.Length is < 2 or > 120)
        {
            throw new DomainException("El nombre debe tener entre 2 y 120 caracteres.");
        }

        if (password.Length < 8)
        {
            throw new DomainException("La contraseña debe tener al menos 8 caracteres.");
        }

        if (await _db.Users.AnyAsync(u => u.Email == email, cancellationToken))
        {
            throw new DomainException("Ya existe una cuenta con ese correo electrónico.");
        }

        var user = new User
        {
            Email = email,
            DisplayName = displayName,
            PasswordHash = _hasher.Hash(password),
            Role = _options.InstructorEmails.Any(e => NormalizeEmail(e) == email) ? UserRoles.Instructor : UserRoles.Student,
            LastActivityAt = DateTimeOffset.UtcNow
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync(cancellationToken);

        var token = _tokens.CreateToken(user);
        return new AuthResult(user, token.Token, token.ExpiresAt);
    }

    public async Task<AuthResult?> LoginAsync(
        string email,
        string password,
        CancellationToken cancellationToken = default)
    {
        email = NormalizeEmail(email);

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken);
        if (user is null || !_hasher.Verify(password, user.PasswordHash))
        {
            return null;
        }

        user.LastActivityAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);

        var token = _tokens.CreateToken(user);
        return new AuthResult(user, token.Token, token.ExpiresAt);
    }

    public Task<User?> GetUserAsync(Guid userId, CancellationToken cancellationToken = default)
        => _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);

    private static string NormalizeEmail(string email) => (email ?? string.Empty).Trim().ToLowerInvariant();

    private static bool IsValidEmail(string email)
    {
        try
        {
            return new MailAddress(email).Address == email;
        }
        catch (FormatException)
        {
            return false;
        }
    }
}

using SimuLab.Domain.Learning;
using SimuLab.Domain.Machines;
using SimuLab.Domain.Users;
using SimuLab.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace SimuLab.Infrastructure.Services;

/// <summary>One row of the instructor's class overview.</summary>
public sealed record ClassStudent(
    Guid Id,
    string DisplayName,
    string Email,
    DateTimeOffset CreatedAt,
    DateTimeOffset? LastActivityAt,
    int LessonsCompleted,
    int TotalLessons,
    int AssessmentsPassed,
    int SessionsCompleted,
    int ChallengesPassed,
    int TotalChallenges,
    double BestFinalOeePercent);

public interface IClassService
{
    Task<IReadOnlyList<ClassStudent>> GetStudentsAsync(CancellationToken cancellationToken = default);
    Task<bool> IsStudentAsync(Guid userId, CancellationToken cancellationToken = default);
}

/// <summary>Read-only view of every learner's progress for instructors.</summary>
public sealed class ClassService : IClassService
{
    private readonly AppDbContext _db;

    public ClassService(AppDbContext db)
    {
        _db = db;
    }

    public Task<bool> IsStudentAsync(Guid userId, CancellationToken cancellationToken = default)
        => _db.Users.AnyAsync(u => u.Id == userId && u.Role == UserRoles.Student, cancellationToken);

    public async Task<IReadOnlyList<ClassStudent>> GetStudentsAsync(CancellationToken cancellationToken = default)
    {
        var students = await _db.Users
            .AsNoTracking()
            .Where(u => u.Role == UserRoles.Student && !u.Email.EndsWith("@" + DemoActivitySeeder.GuestEmailDomain))
            .OrderBy(u => u.DisplayName)
            .ToListAsync(cancellationToken);

        var totalLessons = await _db.Lessons.CountAsync(cancellationToken);
        var totalChallenges = await _db.Challenges.CountAsync(c => c.IsActive, cancellationToken);

        var lessons = await _db.LessonProgresses
            .Where(p => p.Status == LessonProgressStatus.Completed)
            .GroupBy(p => p.UserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count, cancellationToken);

        var assessments = await _db.AssessmentAttempts
            .Where(a => a.Passed)
            .Select(a => new { a.UserId, a.AssessmentId })
            .Distinct()
            .GroupBy(a => a.UserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count, cancellationToken);

        var challenges = await _db.ChallengeAttempts
            .Where(a => a.Passed)
            .Select(a => new { a.UserId, a.ChallengeId })
            .Distinct()
            .GroupBy(a => a.UserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count, cancellationToken);

        var completed = await _db.SimulationSessions
            .Where(s => s.Status == SimulationStatus.Completed)
            .Select(s => new { s.Id, s.UserId })
            .ToListAsync(cancellationToken);
        var sessionOwner = completed.ToDictionary(s => s.Id, s => s.UserId);

        // Best final OEE: the latest snapshot of each completed session.
        var snapshots = await _db.OeeSnapshots
            .Where(s => s.SimulationSessionId != null && s.SimulationSession!.Status == SimulationStatus.Completed)
            .Select(s => new { SessionId = s.SimulationSessionId!.Value, s.CreatedAt, s.Oee })
            .ToListAsync(cancellationToken);
        var finals = snapshots
            .GroupBy(s => s.SessionId)
            .Select(g => g.OrderByDescending(s => s.CreatedAt).First());
        var bestOee = finals
            .Where(f => sessionOwner.ContainsKey(f.SessionId))
            .GroupBy(f => sessionOwner[f.SessionId])
            .ToDictionary(g => g.Key, g => Math.Round(g.Max(f => f.Oee) * 100, 1));

        return students.Select(student => new ClassStudent(
            student.Id,
            student.DisplayName,
            student.Email,
            student.CreatedAt,
            student.LastActivityAt,
            lessons.GetValueOrDefault(student.Id),
            totalLessons,
            assessments.GetValueOrDefault(student.Id),
            completed.Count(s => s.UserId == student.Id),
            challenges.GetValueOrDefault(student.Id),
            totalChallenges,
            bestOee.GetValueOrDefault(student.Id))).ToList();
    }
}

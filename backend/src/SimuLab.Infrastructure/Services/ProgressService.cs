using SimuLab.Domain.Challenges;
using SimuLab.Domain.Common;
using SimuLab.Domain.Learning;
using SimuLab.Domain.Machines;
using SimuLab.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace SimuLab.Infrastructure.Services;

public sealed record BadgeView(string Code, string Title, string Description, string Icon, bool Earned);

public sealed record ContinueLearning(
    Guid LessonId,
    string LessonTitle,
    string CourseTitle,
    string CourseSlug,
    string PathTitle,
    string PathSlug);

public sealed record ProgressOverview(
    Guid UserId,
    string DisplayName,
    string Email,
    AcademyProgress Academy,
    int SimulationsTotal,
    int SimulationsCompleted,
    double BestOeePercent,
    double AverageOeePercent,
    double BestQualityPercent,
    int ChallengesPassed,
    int ChallengesTotal,
    int ChallengeAttempts,
    int Xp,
    IReadOnlyList<BadgeView> Badges,
    IReadOnlyList<SimulationSession> RecentSessions,
    IReadOnlyList<AssessmentAttempt> RecentAssessmentAttempts,
    IReadOnlyList<ChallengeOverview> Challenges);

public sealed record DashboardOverview(
    Guid UserId,
    string DisplayName,
    AcademyProgress Academy,
    ContinueLearning? Continue,
    SimulationSession? ActiveSession,
    IReadOnlyList<SimulationSession> RecentSessions,
    double BestOeePercent,
    int SimulationsCompleted,
    int ChallengesPassed,
    int ChallengesTotal,
    ChallengeOverview? NextChallenge,
    int Xp);

public interface IProgressService
{
    Task<ProgressOverview> GetProgressAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<DashboardOverview?> GetDashboardAsync(Guid userId, CancellationToken cancellationToken = default);
}

public sealed class ProgressService : IProgressService
{
    /// <summary>Smallest completed batch whose quality counts for the quality badge.</summary>
    public const int MinPartsForQualityBadge = 20;

    private readonly AppDbContext _db;
    private readonly IAcademyService _academy;
    private readonly IChallengeService _challenges;

    public ProgressService(AppDbContext db, IAcademyService academy, IChallengeService challenges)
    {
        _db = db;
        _academy = academy;
        _challenges = challenges;
    }

    public async Task<ProgressOverview> GetProgressAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("The user does not exist.");

        var academy = await _academy.GetAcademyProgressAsync(userId, cancellationToken);
        var challenges = await _challenges.GetOverviewAsync(userId, cancellationToken);

        var sessions = await _db.SimulationSessions
            .AsNoTracking()
            .Include(s => s.Machine)
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync(cancellationToken);

        var sessionIds = sessions.Select(s => s.Id).ToList();
        var snapshots = sessionIds.Count == 0
            ? new List<OeeSnapshot>()
            : await _db.OeeSnapshots
                .AsNoTracking()
                .Where(s => s.SimulationSessionId != null && sessionIds.Contains(s.SimulationSessionId.Value))
                .ToListAsync(cancellationToken);

        var latestSnapshots = snapshots
            .GroupBy(s => s.SimulationSessionId!.Value)
            .Select(g => g.OrderByDescending(s => s.CreatedAt).First())
            .ToList();

        // Best final OEE of an order, not a mid-run peak.
        var bestOee = latestSnapshots.Count == 0 ? 0 : Math.Round(latestSnapshots.Max(s => s.Oee) * 100, 1);
        var averageOee = latestSnapshots.Count == 0 ? 0 : Math.Round(latestSnapshots.Average(s => s.Oee) * 100, 1);
        // Final quality of a completed batch of a meaningful size: a mid-run snapshot or a 4-part batch proves nothing.
        var qualifyingQuality = sessions
            .Where(s => s.Status == SimulationStatus.Completed && s.TotalCount >= MinPartsForQualityBadge)
            .Select(s => (double)s.GoodCount / s.TotalCount)
            .ToList();
        var bestQuality = qualifyingQuality.Count == 0 ? 0 : Math.Round(qualifyingQuality.Max() * 100, 1);

        var assessmentAttempts = await _db.AssessmentAttempts
            .AsNoTracking()
            .Include(a => a.Assessment)
            .Where(a => a.UserId == userId)
            .OrderByDescending(a => a.CompletedAt)
            .Take(20)
            .ToListAsync(cancellationToken);

        var completedSimulations = sessions.Count(s => s.Status == SimulationStatus.Completed);
        var passedChallenges = challenges.Where(c => c.Passed).ToList();
        var xp = academy.CompletedLessons * 10
               + academy.AssessmentsPassed * 25
               + passedChallenges.Sum(c => c.Challenge.XpReward);

        var badges = BuildBadges(academy, sessions, bestOee, bestQuality, challenges);

        return new ProgressOverview(
            user.Id,
            user.DisplayName,
            user.Email,
            academy,
            sessions.Count,
            completedSimulations,
            bestOee,
            averageOee,
            bestQuality,
            passedChallenges.Count,
            challenges.Count,
            challenges.Sum(c => c.Attempts),
            xp,
            badges,
            sessions.Take(10).ToList(),
            assessmentAttempts,
            challenges);
    }

    public async Task<DashboardOverview?> GetDashboardAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null)
        {
            return null;
        }

        var academy = await _academy.GetAcademyProgressAsync(userId, cancellationToken);
        var challenges = await _challenges.GetOverviewAsync(userId, cancellationToken);

        var lessons = await _db.Lessons
            .AsNoTracking()
            .Include(l => l.Course)
                .ThenInclude(c => c.LearningPath)
            .OrderBy(l => l.Course.LearningPath.Order)
            .ThenBy(l => l.Course.Order)
            .ThenBy(l => l.Order)
            .ToListAsync(cancellationToken);

        var completedLessonIds = await _db.LessonProgresses
            .Where(lp => lp.UserId == userId && lp.Status == LessonProgressStatus.Completed)
            .Select(lp => lp.LessonId)
            .ToListAsync(cancellationToken);

        var completedSet = completedLessonIds.ToHashSet();
        var nextLesson = lessons.FirstOrDefault(l => !completedSet.Contains(l.Id));
        var continueLearning = nextLesson is null
            ? null
            : new ContinueLearning(
                nextLesson.Id,
                nextLesson.Title,
                nextLesson.Course.Title,
                nextLesson.Course.Slug,
                nextLesson.Course.LearningPath.Title,
                nextLesson.Course.LearningPath.Slug);

        var sessions = await _db.SimulationSessions
            .AsNoTracking()
            .Include(s => s.Machine)
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CreatedAt)
            .Take(10)
            .ToListAsync(cancellationToken);

        var active = sessions.FirstOrDefault(s => s.IsActive);
        var passedChallenges = challenges.Where(c => c.Passed).ToList();

        var sessionIds = sessions.Select(s => s.Id).ToList();
        var snapshots = sessionIds.Count == 0
            ? new List<OeeSnapshot>()
            : await _db.OeeSnapshots
                .AsNoTracking()
                .Where(s => s.SimulationSessionId != null && sessionIds.Contains(s.SimulationSessionId.Value))
                .ToListAsync(cancellationToken);

        var bestOee = snapshots.Count == 0
            ? 0
            : Math.Round(snapshots
                .GroupBy(s => s.SimulationSessionId!.Value)
                .Max(g => g.OrderByDescending(s => s.CreatedAt).First().Oee) * 100, 1);

        var xp = academy.CompletedLessons * 10
               + academy.AssessmentsPassed * 25
               + passedChallenges.Sum(c => c.Challenge.XpReward);

        return new DashboardOverview(
            user.Id,
            user.DisplayName,
            academy,
            continueLearning,
            active,
            sessions.Take(5).ToList(),
            bestOee,
            sessions.Count(s => s.Status == SimulationStatus.Completed),
            passedChallenges.Count,
            challenges.Count,
            challenges.FirstOrDefault(c => !c.Passed),
            xp);
    }

    private static IReadOnlyList<BadgeView> BuildBadges(
        AcademyProgress academy,
        IReadOnlyList<SimulationSession> sessions,
        double bestOee,
        double bestQuality,
        IReadOnlyList<ChallengeOverview> challenges)
    {
        bool ChallengePassed(string slug) => challenges.Any(c => c.Challenge.Slug == slug && c.Passed);
        var completed = sessions.Count(s => s.Status == SimulationStatus.Completed);

        return new List<BadgeView>
        {
            new("first-steps", "First steps", "Complete your first lesson.", "book",
                academy.CompletedLessons >= 1),
            new("apprentice", "Apprentice", "Complete 5 lessons.", "graduation",
                academy.CompletedLessons >= 5),
            new("course-finisher", "Course finisher", "Complete a whole course.", "award",
                academy.CompletedCourses >= 1),
            new("cnc-scholar", "Scholar", "Complete every lesson in the academy.", "brain",
                academy.TotalLessons > 0 && academy.CompletedLessons >= academy.TotalLessons),
            new("first-run", "First production", "Finish your first simulation.", "play",
                completed >= 1),
            new("operator", "Operator", "Finish 3 simulations.", "factory",
                completed >= 3),
            new("oee-analyst", "OEE analyst", "Finish an order with a final OEE of 75 %.", "chart",
                bestOee >= 75),
            new("quality-star", "Quality star", $"Finish an order of at least {MinPartsForQualityBadge} parts with 98 % quality.", "shield",
                bestQuality >= 98),
            new("fault-hunter", "Fault hunter", "Pass the Machine breakdown challenge.", "wrench",
                ChallengePassed("machine-breakdown")),
            new("connected-factory", "Connected factory", "Pass the MQTT explorer challenge.", "wifi",
                ChallengePassed("mqtt-explorer")),
            new("oee-master", "OEE master", "Pass the Improve the OEE challenge.", "target",
                ChallengePassed("improve-oee")),
            new("factory-optimizer", "Optimizer", "Pass the Optimize the factory challenge.", "settings",
                ChallengePassed("factory-optimization"))
        };
    }
}

using Microsoft.Extensions.Options;
using SimuLab.Infrastructure.Configuration;
using SimuLab.Domain.Challenges;
using SimuLab.Domain.Learning;
using SimuLab.Domain.Machines;
using SimuLab.Domain.Users;
using SimuLab.Infrastructure.Auth;
using SimuLab.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace SimuLab.Infrastructure.Persistence;

public interface IDatabaseSeeder
{
    Task SeedAsync(CancellationToken cancellationToken = default);
}

public sealed class DatabaseSeeder : IDatabaseSeeder
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly DemoOptions _demo;
    private readonly ILogger<DatabaseSeeder> _logger;
    private readonly ContentLoader _content;

    public DatabaseSeeder(AppDbContext db, IPasswordHasher hasher, ILogger<DatabaseSeeder> logger, ContentLoader content, IOptions<DemoOptions> demo)
    {
        _demo = demo.Value;
        _db = db;
        _hasher = hasher;
        _logger = logger;
        _content = content;
    }

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        var seededSomething = false;

        if (await SyncLearningContentAsync(cancellationToken))
        {
            seededSomething = true;
        }

        if (!await _db.Machines.AnyAsync(cancellationToken))
        {
            _db.Machines.AddRange(PlantCatalog.BuildMachines());
            seededSomething = true;
        }

        if (await SyncChallengesAsync(cancellationToken))
        {
            seededSomething = true;
        }

        if (seededSomething)
        {
            await _db.SaveChangesAsync(cancellationToken);
            _logger.LogInformation("Base academy content seeded.");
        }

        await DemoActivitySeeder.SeedAsync(_db, _hasher, _logger, _demo.SeedInstructor, cancellationToken);
    }
    /// <summary>
    /// Keeps version-controlled content in sync without touching learner data: adds missing paths, courses and
    /// lessons (matched by slug), refreshes their metadata and text, and replaces an assessment's question bank
    /// when it changed. Attempts keep their score; they only reference the assessment, never a question row.
    /// </summary>
    private async Task<bool> SyncLearningContentAsync(CancellationToken cancellationToken)
    {
        var existing = await _db.LearningPaths
            .Include(p => p.Courses).ThenInclude(c => c.Lessons)
            .Include(p => p.Courses).ThenInclude(c => c.Assessment).ThenInclude(a => a!.Questions)
            .Include(p => p.FinalExam).ThenInclude(e => e!.Questions)
            .ToListAsync(cancellationToken);

        var desired = _content.LoadPaths();
        _logger.LogInformation("Academy content loaded from {Root}.", _content.Root);
        var changed = false;

        foreach (var path in desired)
        {
            var current = existing.FirstOrDefault(p => p.Slug == path.Slug);
            if (current is null)
            {
                _db.LearningPaths.Add(path);
                changed = true;
                continue;
            }

            changed |= Assign(current.Title, path.Title, v => current.Title = v)
                     | Assign(current.Description, path.Description, v => current.Description = v)
                     | Assign(current.Icon, path.Icon, v => current.Icon = v)
                     | Assign(current.Accent, path.Accent, v => current.Accent = v)
                     | Assign(current.Order, path.Order, v => current.Order = v)
                     | SyncAssessment(current.FinalExam, path.FinalExam, exam => exam.LearningPathId = current.Id);

            foreach (var course in path.Courses)
            {
                var currentCourse = current.Courses.FirstOrDefault(c => c.Slug == course.Slug);
                if (currentCourse is null)
                {
                    course.LearningPathId = current.Id;
                    _db.Courses.Add(course);
                    changed = true;
                    continue;
                }

                changed |= Assign(currentCourse.Title, course.Title, v => currentCourse.Title = v)
                         | Assign(currentCourse.Description, course.Description, v => currentCourse.Description = v)
                         | Assign(currentCourse.Level, course.Level, v => currentCourse.Level = v)
                         | Assign(currentCourse.EstimatedMinutes, course.EstimatedMinutes, v => currentCourse.EstimatedMinutes = v)
                         | Assign(currentCourse.Order, course.Order, v => currentCourse.Order = v);

                foreach (var lesson in course.Lessons)
                {
                    var currentLesson = currentCourse.Lessons.FirstOrDefault(l => l.Slug == lesson.Slug);
                    if (currentLesson is null)
                    {
                        lesson.CourseId = currentCourse.Id;
                        _db.Lessons.Add(lesson);
                        changed = true;
                        continue;
                    }

                    changed |= Assign(currentLesson.ContentMarkdown, lesson.ContentMarkdown, v => currentLesson.ContentMarkdown = v)
                             | Assign(currentLesson.Title, lesson.Title, v => currentLesson.Title = v)
                             | Assign(currentLesson.Summary, lesson.Summary, v => currentLesson.Summary = v)
                             | Assign(currentLesson.EstimatedMinutes, lesson.EstimatedMinutes, v => currentLesson.EstimatedMinutes = v)
                             | Assign(currentLesson.Order, lesson.Order, v => currentLesson.Order = v);
                }

                changed |= SyncAssessment(currentCourse.Assessment, course.Assessment, test => test.CourseId = currentCourse.Id);
            }
        }

        return changed;
    }

    /// <summary>Adds or refreshes a course test or a path's final exam; <paramref name="attach"/> sets its owner when new.</summary>
    private bool SyncAssessment(Assessment? assessment, Assessment? desired, Action<Assessment> attach)
    {
        if (desired is null)
        {
            return false;
        }

        if (assessment is null)
        {
            attach(desired);
            _db.Assessments.Add(desired);
            return true;
        }

        var changed = Assign(assessment.Title, desired.Title, v => assessment.Title = v)
                    | Assign(assessment.Description, desired.Description, v => assessment.Description = v)
                    | Assign(assessment.PassingScore, desired.PassingScore, v => assessment.PassingScore = v)
                    | Assign(assessment.TimeLimitMinutes, desired.TimeLimitMinutes, v => assessment.TimeLimitMinutes = v)
                    | Assign(assessment.QuestionsPerAttempt, desired.QuestionsPerAttempt, v => assessment.QuestionsPerAttempt = v);

        static string Fingerprint(IEnumerable<AssessmentQuestion> questions) => string.Join("\u241E", questions
            .OrderBy(q => q.Order)
            .Select(q => $"{q.Generator}\u241F{q.Prompt}\u241F{string.Join("\u241F", q.Options)}\u241F{q.CorrectIndex}\u241F{q.Explanation}"));

        if (Fingerprint(assessment.Questions) != Fingerprint(desired.Questions))
        {
            _db.AssessmentQuestions.RemoveRange(assessment.Questions);
            foreach (var question in desired.Questions)
            {
                question.AssessmentId = assessment.Id;
                _db.AssessmentQuestions.Add(question);
            }

            changed = true;
        }

        return changed;
    }

    /// <summary>Adds new challenges, refreshes existing ones by slug and retires the ones no longer authored.</summary>
    private async Task<bool> SyncChallengesAsync(CancellationToken cancellationToken)
    {
        var existing = await _db.Challenges.ToListAsync(cancellationToken);
        var desired = _content.LoadChallenges();
        var changed = false;

        foreach (var challenge in desired)
        {
            var current = existing.FirstOrDefault(c => c.Slug == challenge.Slug);
            if (current is null)
            {
                _db.Challenges.Add(challenge);
                changed = true;
                continue;
            }

            changed |= Assign(current.Title, challenge.Title, v => current.Title = v)
                     | Assign(current.Description, challenge.Description, v => current.Description = v)
                     | Assign(current.Briefing, challenge.Briefing, v => current.Briefing = v)
                     | Assign(current.Difficulty, challenge.Difficulty, v => current.Difficulty = v)
                     | Assign(current.XpReward, challenge.XpReward, v => current.XpReward = v)
                     | Assign(current.Order, challenge.Order, v => current.Order = v)
                     | Assign(current.CriteriaJson, challenge.CriteriaJson, v => current.CriteriaJson = v)
                     | Assign(current.IsActive, true, v => current.IsActive = v);
        }

        foreach (var retired in existing.Where(c => c.IsActive && desired.All(d => d.Slug != c.Slug)))
        {
            retired.IsActive = false;
            changed = true;
        }

        return changed;
    }

    private static bool Assign<T>(T current, T desired, Action<T> set)
    {
        if (EqualityComparer<T>.Default.Equals(current, desired))
        {
            return false;
        }

        set(desired);
        return true;
    }
}

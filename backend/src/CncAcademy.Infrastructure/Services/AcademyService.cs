using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using CncAcademy.Domain.Common;
using CncAcademy.Domain.Learning;
using CncAcademy.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CncAcademy.Infrastructure.Services;

public sealed record CourseProgressSummary(
    Guid CourseId,
    string Slug,
    string Title,
    string Description,
    string Level,
    int EstimatedMinutes,
    int LessonCount,
    int CompletedLessons,
    bool Completed,
    Guid? AssessmentId,
    bool AssessmentPassed,
    int? BestAssessmentScore);

public sealed record LearningPathOverview(
    Guid Id,
    string Slug,
    string Title,
    string Description,
    string Icon,
    string Accent,
    int Order,
    int CourseCount,
    int LessonCount,
    int CompletedLessons,
    int PassedAssessments,
    double ProgressPercent);

public sealed record LearningPathDetail(
    Guid Id,
    string Slug,
    string Title,
    string Description,
    string Icon,
    string Accent,
    IReadOnlyList<CourseProgressSummary> Courses,
    PathExamSummary? FinalExam = null)
{
    public int LessonCount => Courses.Sum(c => c.LessonCount);
    public int CompletedLessons => Courses.Sum(c => c.CompletedLessons);
    public double ProgressPercent => LessonCount == 0 ? 0 : Math.Round(CompletedLessons * 100.0 / LessonCount, 1);
}

public sealed record LessonDetail(
    Lesson Lesson,
    Course Course,
    LearningPath LearningPath,
    LessonProgressStatus Status,
    DateTimeOffset? CompletedAt,
    Guid? AssessmentId,
    string SanitizedContent,
    IReadOnlyList<string> TaskKeys,
    IReadOnlyList<string> SolvedTasks);

/// <summary>
/// Result of checking one task. The solution is only revealed when correct or after a few wrong attempts (two for an
/// exercise, three for a G-code objective). <see cref="Feedback"/> says why a G-code program was rejected.
/// </summary>
public sealed record LessonTaskCheck(string TaskKey, bool Correct, int Attempts, string? Solution, int PendingTasks, string? Feedback = null);

/// <summary>The final exam of a path as seen from the path page. It stays locked while <see cref="PendingCourses"/> is not empty.</summary>
public sealed record PathExamSummary(
    Guid Id,
    string Title,
    string Description,
    int QuestionBankSize,
    int QuestionsPerAttempt,
    int PassingScore,
    int TimeLimitMinutes,
    IReadOnlyList<string> PendingCourses,
    bool Passed,
    int? BestScore);

public sealed record AssessmentQuestionView(Guid Id, int Order, string Prompt, IReadOnlyList<string> Options);

/// <summary>
/// One attempt ready to answer. For a locked final exam <see cref="Questions"/> is empty and
/// <see cref="PendingCourses"/> lists the course tests still to pass.
/// </summary>
public sealed record AssessmentView(
    Guid Id,
    Guid? CourseId,
    string? CourseSlug,
    string PathSlug,
    string PathTitle,
    bool IsFinalExam,
    IReadOnlyList<string> PendingCourses,
    string Title,
    string Description,
    int PassingScore,
    int TimeLimitMinutes,
    IReadOnlyList<AssessmentQuestionView> Questions,
    Guid AttemptToken,
    int QuestionBankSize,
    int PreviousAttempts,
    bool PreviouslyPassed,
    int RevealAfterAttempts);

public sealed record AssessmentAnswer(Guid QuestionId, int SelectedIndex);

/// <summary>A graded answer. <see cref="CorrectIndex"/> and <see cref="Explanation"/> are null while solutions are hidden.</summary>
public sealed record QuestionResult(
    Guid QuestionId,
    string Prompt,
    int SelectedIndex,
    int? CorrectIndex,
    bool Correct,
    string? Explanation);

public sealed record AssessmentSubmitResult(
    Guid AttemptId,
    int Score,
    bool Passed,
    int PassingScore,
    int CorrectAnswers,
    int TotalQuestions,
    IReadOnlyList<QuestionResult> Results,
    bool SolutionsRevealed,
    int AttemptNumber,
    int RevealAfterAttempts);

public sealed record CourseCompletion(Guid CourseId, string Slug, string Title, int LessonCount, int CompletedLessons, string PathTitle = "")
{
    public bool Completed => LessonCount > 0 && CompletedLessons >= LessonCount;
}

public sealed record CourseLessonSummary(
    Guid Id,
    string Slug,
    string Title,
    string Summary,
    int Order,
    int EstimatedMinutes,
    LessonProgressStatus Status);

public sealed record CourseDetail(
    CourseProgressSummary Course,
    IReadOnlyList<CourseLessonSummary> Lessons);

public sealed record AcademyProgress(
    int TotalLessons,
    int CompletedLessons,
    int TotalCourses,
    int CompletedCourses,
    int AssessmentsPassed,
    int AssessmentAttempts,
    int LearningSeconds,
    IReadOnlyList<CourseCompletion> Courses);

public interface IAcademyService
{
    Task<IReadOnlyList<LearningPathOverview>> GetLearningPathsAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<LearningPathDetail?> GetLearningPathAsync(string slug, Guid userId, CancellationToken cancellationToken = default);
    Task<CourseProgressSummary?> GetCourseAsync(string slug, Guid userId, CancellationToken cancellationToken = default);
    Task<CourseDetail?> GetCourseDetailAsync(string slug, Guid userId, CancellationToken cancellationToken = default);
    Task<LessonDetail?> GetLessonAsync(Guid lessonId, Guid userId, CancellationToken cancellationToken = default);
    Task<LessonProgress> CompleteLessonAsync(Guid userId, Guid lessonId, int timeSpentSeconds, CancellationToken cancellationToken = default);
    Task<LessonTaskCheck> CheckLessonTaskAsync(Guid userId, Guid lessonId, string taskKey, string? answer, CancellationToken cancellationToken = default);
    Task<AssessmentView?> GetAssessmentAsync(Guid assessmentId, Guid userId, CancellationToken cancellationToken = default);
    Task<AssessmentSubmitResult> SubmitAssessmentAsync(Guid userId, Guid assessmentId, Guid attemptToken, IReadOnlyList<AssessmentAnswer> answers, CancellationToken cancellationToken = default);
    Task<AcademyProgress> GetAcademyProgressAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Lesson>> GetLessonsAsync(CancellationToken cancellationToken = default);
}

public sealed class AcademyService : IAcademyService
{
    /// <summary>Correct answers and explanations are shown once the learner passes or after this many attempts.</summary>
    public const int RevealAfterAttempts = 3;

    private readonly AppDbContext _db;

    public AcademyService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<LearningPathOverview>> GetLearningPathsAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var paths = await _db.LearningPaths
            .AsNoTracking()
            .Include(p => p.Courses)
                .ThenInclude(c => c.Lessons)
            .Include(p => p.Courses)
                .ThenInclude(c => c.Assessment)
            .Where(p => p.IsPublished)
            .OrderBy(p => p.Order)
            .ToListAsync(cancellationToken);

        var lessonIds = paths.SelectMany(p => p.Courses).SelectMany(c => c.Lessons).Select(l => l.Id).ToList();
        var assessmentIds = paths.SelectMany(p => p.Courses)
            .Where(c => c.Assessment is not null)
            .Select(c => c.Assessment!.Id)
            .ToList();

        var completedLessonIds = lessonIds.Count == 0
            ? new List<Guid>()
            : await _db.LessonProgresses
                .Where(lp => lp.UserId == userId && lp.Status == LessonProgressStatus.Completed && lessonIds.Contains(lp.LessonId))
                .Select(lp => lp.LessonId)
                .ToListAsync(cancellationToken);

        var passedAssessmentIds = assessmentIds.Count == 0
            ? new HashSet<Guid>()
            : (await _db.AssessmentAttempts
                .Where(a => a.UserId == userId && a.Passed && assessmentIds.Contains(a.AssessmentId))
                .Select(a => a.AssessmentId)
                .Distinct()
                .ToListAsync(cancellationToken)).ToHashSet();

        var completed = completedLessonIds.ToHashSet();

        return paths.Select(path =>
        {
            var lessons = path.Courses.SelectMany(c => c.Lessons).ToList();
            var completedCount = lessons.Count(l => completed.Contains(l.Id));
            var passed = path.Courses.Count(c => c.Assessment is not null && passedAssessmentIds.Contains(c.Assessment.Id));

            return new LearningPathOverview(
                path.Id,
                path.Slug,
                path.Title,
                path.Description,
                path.Icon,
                path.Accent,
                path.Order,
                path.Courses.Count,
                lessons.Count,
                completedCount,
                passed,
                lessons.Count == 0 ? 0 : Math.Round(completedCount * 100.0 / lessons.Count, 1));
        }).ToList();
    }

    public async Task<LearningPathDetail?> GetLearningPathAsync(
        string slug,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var path = await _db.LearningPaths
            .AsNoTracking()
            .Include(p => p.Courses)
                .ThenInclude(c => c.Lessons)
            .Include(p => p.Courses)
                .ThenInclude(c => c.Assessment)
            .Include(p => p.FinalExam)
                .ThenInclude(e => e!.Questions)
            .FirstOrDefaultAsync(p => p.Slug == slug && p.IsPublished, cancellationToken);

        if (path is null)
        {
            return null;
        }

        var courses = path.Courses.OrderBy(c => c.Order).ToList();
        var lessonIds = courses.SelectMany(c => c.Lessons).Select(l => l.Id).ToList();
        var assessmentIds = courses.Where(c => c.Assessment is not null).Select(c => c.Assessment!.Id).ToList();

        var completedLessonIds = lessonIds.Count == 0
            ? new HashSet<Guid>()
            : (await _db.LessonProgresses
                .Where(lp => lp.UserId == userId && lp.Status == LessonProgressStatus.Completed && lessonIds.Contains(lp.LessonId))
                .Select(lp => lp.LessonId)
                .ToListAsync(cancellationToken)).ToHashSet();

        var attempts = assessmentIds.Count == 0
            ? new List<AssessmentAttempt>()
            : await _db.AssessmentAttempts
                .Where(a => a.UserId == userId && assessmentIds.Contains(a.AssessmentId))
                .ToListAsync(cancellationToken);

        var summaries = courses.Select(course =>
        {
            var lessons = course.Lessons.OrderBy(l => l.Order).ToList();
            var completedCount = lessons.Count(l => completedLessonIds.Contains(l.Id));
            var courseAttempts = course.Assessment is null
                ? new List<AssessmentAttempt>()
                : attempts.Where(a => a.AssessmentId == course.Assessment.Id).ToList();

            return new CourseProgressSummary(
                course.Id,
                course.Slug,
                course.Title,
                course.Description,
                course.Level,
                course.EstimatedMinutes,
                lessons.Count,
                completedCount,
                lessons.Count > 0 && completedCount >= lessons.Count,
                course.Assessment?.Id,
                courseAttempts.Any(a => a.Passed),
                courseAttempts.Count == 0 ? null : courseAttempts.Max(a => a.Score));
        }).ToList();

        PathExamSummary? exam = null;
        if (path.FinalExam is { } finalExam)
        {
            var examAttempts = await _db.AssessmentAttempts
                .AsNoTracking()
                .Where(a => a.UserId == userId && a.AssessmentId == finalExam.Id)
                .Select(a => new { a.Passed, a.Score })
                .ToListAsync(cancellationToken);

            exam = new PathExamSummary(
                finalExam.Id,
                finalExam.Title,
                finalExam.Description,
                finalExam.Questions.Count,
                Math.Min(finalExam.QuestionsPerAttempt, finalExam.Questions.Count),
                finalExam.PassingScore,
                finalExam.TimeLimitMinutes,
                summaries.Where(c => c.AssessmentId is not null && !c.AssessmentPassed).Select(c => c.Title).ToList(),
                examAttempts.Any(a => a.Passed),
                examAttempts.Count == 0 ? null : examAttempts.Max(a => a.Score));
        }

        return new LearningPathDetail(path.Id, path.Slug, path.Title, path.Description, path.Icon, path.Accent, summaries, exam);
    }

    /// <summary>Course tests of the path the learner has not passed yet: the final exam opens when none is left.</summary>
    private async Task<List<string>> PendingCourseTestsAsync(Guid userId, Guid pathId, CancellationToken cancellationToken)
    {
        var courses = await _db.Courses
            .AsNoTracking()
            .Where(c => c.LearningPathId == pathId && c.Assessment != null)
            .OrderBy(c => c.Order)
            .Select(c => new { c.Title, AssessmentId = c.Assessment!.Id })
            .ToListAsync(cancellationToken);

        var ids = courses.Select(c => c.AssessmentId).ToList();
        var passed = (await _db.AssessmentAttempts
            .Where(a => a.UserId == userId && a.Passed && ids.Contains(a.AssessmentId))
            .Select(a => a.AssessmentId)
            .ToListAsync(cancellationToken)).ToHashSet();

        return courses.Where(c => !passed.Contains(c.AssessmentId)).Select(c => c.Title).ToList();
    }

    public async Task<CourseProgressSummary?> GetCourseAsync(
        string slug,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var course = await _db.Courses
            .AsNoTracking()
            .Include(c => c.Lessons)
            .Include(c => c.Assessment)
            .FirstOrDefaultAsync(c => c.Slug == slug, cancellationToken);

        if (course is null)
        {
            return null;
        }

        var lessons = course.Lessons.OrderBy(l => l.Order).ToList();
        var completedCount = await _db.LessonProgresses
            .CountAsync(lp => lp.UserId == userId && lp.Status == LessonProgressStatus.Completed && lessons.Select(l => l.Id).Contains(lp.LessonId), cancellationToken);

        var attempts = course.Assessment is null
            ? new List<AssessmentAttempt>()
            : await _db.AssessmentAttempts
                .Where(a => a.UserId == userId && a.AssessmentId == course.Assessment.Id)
                .ToListAsync(cancellationToken);

        return new CourseProgressSummary(
            course.Id,
            course.Slug,
            course.Title,
            course.Description,
            course.Level,
            course.EstimatedMinutes,
            lessons.Count,
            completedCount,
            lessons.Count > 0 && completedCount >= lessons.Count,
            course.Assessment?.Id,
            attempts.Any(a => a.Passed),
            attempts.Count == 0 ? null : attempts.Max(a => a.Score));
    }

    public async Task<CourseDetail?> GetCourseDetailAsync(
        string slug,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var course = await _db.Courses
            .AsNoTracking()
            .Include(c => c.Lessons)
            .Include(c => c.Assessment)
            .FirstOrDefaultAsync(c => c.Slug == slug, cancellationToken);

        if (course is null)
        {
            return null;
        }

        var lessons = course.Lessons.OrderBy(l => l.Order).ToList();
        var lessonIds = lessons.Select(l => l.Id).ToList();

        var progresses = lessonIds.Count == 0
            ? new List<LessonProgress>()
            : await _db.LessonProgresses
                .AsNoTracking()
                .Where(lp => lp.UserId == userId && lessonIds.Contains(lp.LessonId))
                .ToListAsync(cancellationToken);

        var byLesson = progresses.ToDictionary(p => p.LessonId);
        var completedCount = lessons.Count(l => byLesson.TryGetValue(l.Id, out var p) && p.Status == LessonProgressStatus.Completed);

        var attempts = course.Assessment is null
            ? new List<AssessmentAttempt>()
            : await _db.AssessmentAttempts
                .AsNoTracking()
                .Where(a => a.UserId == userId && a.AssessmentId == course.Assessment.Id)
                .ToListAsync(cancellationToken);

        var summary = new CourseProgressSummary(
            course.Id,
            course.Slug,
            course.Title,
            course.Description,
            course.Level,
            course.EstimatedMinutes,
            lessons.Count,
            completedCount,
            lessons.Count > 0 && completedCount >= lessons.Count,
            course.Assessment?.Id,
            attempts.Any(a => a.Passed),
            attempts.Count == 0 ? null : attempts.Max(a => a.Score));

        var lessonSummaries = lessons.Select(lesson => new CourseLessonSummary(
            lesson.Id,
            lesson.Slug,
            lesson.Title,
            lesson.Summary,
            lesson.Order,
            lesson.EstimatedMinutes,
            byLesson.TryGetValue(lesson.Id, out var progress) ? progress.Status : LessonProgressStatus.NotStarted))
            .ToList();

        return new CourseDetail(summary, lessonSummaries);
    }

    public async Task<LessonDetail?> GetLessonAsync(
        Guid lessonId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var lesson = await _db.Lessons
            .AsNoTracking()
            .Include(l => l.Course)
                .ThenInclude(c => c.LearningPath)
            .Include(l => l.Course)
                .ThenInclude(c => c.Assessment)
            .FirstOrDefaultAsync(l => l.Id == lessonId, cancellationToken);

        if (lesson is null)
        {
            return null;
        }

        var progress = await _db.LessonProgresses
            .FirstOrDefaultAsync(lp => lp.UserId == userId && lp.LessonId == lessonId, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        if (progress is null)
        {
            progress = new LessonProgress
            {
                UserId = userId,
                LessonId = lessonId,
                Status = LessonProgressStatus.InProgress,
                StartedAt = now,
                LastActivityAt = now
            };
            _db.LessonProgresses.Add(progress);
        }
        else if (progress.Status == LessonProgressStatus.NotStarted)
        {
            progress.Status = LessonProgressStatus.InProgress;
            progress.LastActivityAt = now;
        }

        await _db.SaveChangesAsync(cancellationToken);

        var (sanitized, tasks) = LessonTasks.Parse(lesson.ContentMarkdown);
        var solved = await _db.LessonTaskProgress
            .AsNoTracking()
            .Where(t => t.UserId == userId && t.LessonId == lessonId && t.SolvedAt != null)
            .Select(t => t.TaskKey)
            .ToListAsync(cancellationToken);

        return new LessonDetail(
            lesson,
            lesson.Course,
            lesson.Course.LearningPath,
            progress.Status,
            progress.CompletedAt,
            lesson.Course.Assessment?.Id,
            sanitized,
            tasks.Select(t => t.Key).ToList(),
            solved);
    }

    public async Task<LessonTaskCheck> CheckLessonTaskAsync(
        Guid userId,
        Guid lessonId,
        string taskKey,
        string? answer,
        CancellationToken cancellationToken = default)
    {
        var lesson = await _db.Lessons.AsNoTracking().FirstOrDefaultAsync(l => l.Id == lessonId, cancellationToken)
            ?? throw new NotFoundException("La lección no existe.");

        var tasks = LessonTasks.Parse(lesson.ContentMarkdown).Tasks;
        var task = tasks.FirstOrDefault(t => t.Key == taskKey)
            ?? throw new NotFoundException("El ejercicio no existe.");

        var progress = await _db.LessonTaskProgress
            .FirstOrDefaultAsync(t => t.UserId == userId && t.LessonId == lessonId && t.TaskKey == taskKey, cancellationToken);
        if (progress is null)
        {
            progress = new LessonTaskProgress { UserId = userId, LessonId = lessonId, TaskKey = taskKey };
            _db.LessonTaskProgress.Add(progress);
        }

        // A G-code program is always run again, so the learner can keep experimenting after solving the task;
        // a solved task stays solved either way.
        var grade = LessonTasks.Grade(task, answer);
        var correct = grade.Correct || (task.Kind == LessonTaskKind.Exercise && progress.SolvedAt is not null);

        if (progress.SolvedAt is null)
        {
            progress.Attempts++;
            if (correct)
            {
                progress.SolvedAt = DateTimeOffset.UtcNow;
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        var solvedKeys = await _db.LessonTaskProgress
            .Where(t => t.UserId == userId && t.LessonId == lessonId && t.SolvedAt != null)
            .Select(t => t.TaskKey)
            .ToListAsync(cancellationToken);

        return new LessonTaskCheck(
            taskKey,
            correct,
            progress.Attempts,
            correct || progress.Attempts >= task.RevealAfterAttempts ? task.Solution : null,
            tasks.Count(t => !solvedKeys.Contains(t.Key)),
            grade.Feedback);
    }

    public async Task<LessonProgress> CompleteLessonAsync(
        Guid userId,
        Guid lessonId,
        int timeSpentSeconds,
        CancellationToken cancellationToken = default)
    {
        var lesson = await _db.Lessons.AsNoTracking().FirstOrDefaultAsync(l => l.Id == lessonId, cancellationToken)
            ?? throw new DomainException("La lección no existe.");

        // A lesson with exercises is completed by solving them, not by clicking a button.
        var taskKeys = LessonTasks.Parse(lesson.ContentMarkdown).Tasks.Select(t => t.Key).ToList();
        if (taskKeys.Count > 0)
        {
            var solved = await _db.LessonTaskProgress
                .Where(t => t.UserId == userId && t.LessonId == lessonId && t.SolvedAt != null)
                .Select(t => t.TaskKey)
                .ToListAsync(cancellationToken);
            var pending = taskKeys.Count(key => !solved.Contains(key));
            if (pending > 0)
            {
                throw new DomainException(pending == 1
                    ? "Resuelve el ejercicio pendiente para completar la lección."
                    : $"Resuelve los {pending} ejercicios pendientes para completar la lección.");
            }
        }

        var progress = await _db.LessonProgresses
            .FirstOrDefaultAsync(lp => lp.UserId == userId && lp.LessonId == lessonId, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        if (progress is null)
        {
            progress = new LessonProgress
            {
                UserId = userId,
                LessonId = lessonId,
                StartedAt = now
            };
            _db.LessonProgresses.Add(progress);
        }

        progress.TimeSpentSeconds += Math.Clamp(timeSpentSeconds, 0, 86_400);
        progress.LastActivityAt = now;
        progress.Status = LessonProgressStatus.Completed;
        progress.CompletedAt ??= now;

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is not null)
        {
            user.LastActivityAt = now;
        }

        await _db.SaveChangesAsync(cancellationToken);
        return progress;
    }

    public async Task<AssessmentView?> GetAssessmentAsync(
        Guid assessmentId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var assessment = await _db.Assessments
            .AsNoTracking()
            .Include(a => a.Questions)
            .Include(a => a.Course)
                .ThenInclude(c => c!.LearningPath)
            .Include(a => a.LearningPath)
            .FirstOrDefaultAsync(a => a.Id == assessmentId, cancellationToken);

        if (assessment is null)
        {
            return null;
        }

        var attempts = await _db.AssessmentAttempts
            .AsNoTracking()
            .Where(a => a.UserId == userId && a.AssessmentId == assessmentId)
            .Select(a => a.Passed)
            .ToListAsync(cancellationToken);

        var path = assessment.LearningPath ?? assessment.Course!.LearningPath;
        var pending = assessment.IsFinalExam
            ? await PendingCourseTestsAsync(userId, path.Id, cancellationToken)
            : new List<string>();

        // A locked exam shows what is missing and draws nothing.
        var token = pending.Count == 0 ? Guid.NewGuid() : Guid.Empty;
        var drawn = pending.Count == 0
            ? Draw(assessment, token).Select((q, i) => new AssessmentQuestionView(q.Id, i + 1, q.Prompt, q.Options)).ToList()
            : new List<AssessmentQuestionView>();

        return new AssessmentView(
            assessment.Id,
            assessment.CourseId,
            assessment.Course?.Slug,
            path.Slug,
            path.Title,
            assessment.IsFinalExam,
            pending,
            assessment.Title,
            assessment.Description,
            assessment.PassingScore,
            assessment.TimeLimitMinutes,
            drawn,
            token,
            assessment.Questions.Count,
            attempts.Count,
            attempts.Any(passed => passed),
            RevealAfterAttempts);
    }

    public async Task<AssessmentSubmitResult> SubmitAssessmentAsync(
        Guid userId,
        Guid assessmentId,
        Guid attemptToken,
        IReadOnlyList<AssessmentAnswer> answers,
        CancellationToken cancellationToken = default)
    {
        var assessment = await _db.Assessments
            .Include(a => a.Questions)
            .FirstOrDefaultAsync(a => a.Id == assessmentId, cancellationToken);

        if (assessment is null)
        {
            throw new DomainException("La evaluación no existe.");
        }

        if (assessment.Questions.Count == 0)
        {
            throw new DomainException("La evaluación no tiene preguntas.");
        }

        if (attemptToken == Guid.Empty)
        {
            throw new DomainException("Falta el identificador del intento.");
        }

        if (assessment.LearningPathId is { } pathId)
        {
            var pending = await PendingCourseTestsAsync(userId, pathId, cancellationToken);
            if (pending.Count > 0)
            {
                throw new DomainException($"El examen final se desbloquea al superar las evaluaciones de todos los cursos de la ruta. Te faltan: {string.Join(", ", pending)}.");
            }
        }

        // The token reproduces exactly the questions, numbers and option order the learner saw.
        var drawn = Draw(assessment, attemptToken).ToDictionary(q => q.Id);
        if (answers.Count != drawn.Count
            || answers.Select(a => a.QuestionId).Distinct().Count() != answers.Count
            || answers.Any(a => !drawn.ContainsKey(a.QuestionId)))
        {
            throw new DomainException($"Debes responder las {drawn.Count} preguntas de este intento.");
        }

        var previous = await _db.AssessmentAttempts
            .Where(a => a.UserId == userId && a.AssessmentId == assessmentId)
            .Select(a => a.Passed)
            .ToListAsync(cancellationToken);

        var graded = answers.Select(answer =>
        {
            var question = drawn[answer.QuestionId];
            var invalid = answer.SelectedIndex < 0 || answer.SelectedIndex >= question.Options.Count;
            return (Question: question, Selected: invalid ? -1 : answer.SelectedIndex,
                Correct: !invalid && answer.SelectedIndex == question.CorrectIndex);
        }).ToList();

        var correct = graded.Count(g => g.Correct);
        var score = (int)Math.Round(correct * 100.0 / graded.Count);
        var passed = score >= assessment.PassingScore;
        var attemptNumber = previous.Count + 1;
        var reveal = passed || previous.Any(p => p) || attemptNumber >= RevealAfterAttempts;
        var now = DateTimeOffset.UtcNow;

        var attempt = new AssessmentAttempt
        {
            UserId = userId,
            AssessmentId = assessmentId,
            Score = score,
            Passed = passed,
            AnswersJson = JsonSerializer.Serialize(new { attemptToken, answers }),
            StartedAt = now,
            CompletedAt = now
        };
        _db.AssessmentAttempts.Add(attempt);

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is not null)
        {
            user.LastActivityAt = now;
        }

        await _db.SaveChangesAsync(cancellationToken);

        var results = graded.Select(g => new QuestionResult(
                g.Question.Id,
                g.Question.Prompt,
                g.Selected,
                reveal ? g.Question.CorrectIndex : null,
                g.Correct,
                reveal ? g.Question.Explanation : null))
            .ToList();

        return new AssessmentSubmitResult(
            attempt.Id,
            score,
            passed,
            assessment.PassingScore,
            correct,
            graded.Count,
            results,
            reveal,
            attemptNumber,
            RevealAfterAttempts);
    }

    private sealed record DrawnQuestion(Guid Id, string Prompt, IReadOnlyList<string> Options, int CorrectIndex, string Explanation);

    /// <summary>
    /// Deterministic draw for an attempt token: which questions, the numbers of the parametric ones and the order of
    /// every option list. Nothing is stored; grading recomputes the same draw from the token, so the correct option
    /// never travels to the client and its position carries no information.
    /// </summary>
    private static List<DrawnQuestion> Draw(Assessment assessment, Guid token)
    {
        var pickRandom = Seeded(token, assessment.Id, "draw");
        var picked = assessment.Questions
            .OrderBy(q => q.Order)
            .ToList()
            .OrderBy(_ => pickRandom.Next())
            .Take(Math.Min(assessment.QuestionsPerAttempt, assessment.Questions.Count))
            .ToList();

        return picked.Select(question =>
        {
            var (prompt, options, correctIndex, explanation) = question.Generator is { } key && QuestionGenerators.Exists(key)
                ? FromInstance(QuestionGenerators.Generate(key, Seeded(token, question.Id, "values")))
                : (question.Prompt, (IReadOnlyList<string>)question.Options, question.CorrectIndex, question.Explanation);

            var orderRandom = Seeded(token, question.Id, "order");
            var order = Enumerable.Range(0, options.Count).OrderBy(_ => orderRandom.Next()).ToList();
            return new DrawnQuestion(
                question.Id,
                prompt,
                order.Select(i => options[i]).ToList(),
                order.IndexOf(correctIndex),
                explanation);
        }).ToList();

        static (string, IReadOnlyList<string>, int, string) FromInstance(QuestionInstance instance)
            => (instance.Prompt, instance.Options, 0, instance.Explanation);
    }

    private static Random Seeded(Guid token, Guid id, string purpose)
    {
        var bytes = SHA256.HashData([.. token.ToByteArray(), .. id.ToByteArray(), .. Encoding.UTF8.GetBytes(purpose)]);
        return new Random(BitConverter.ToInt32(bytes, 0));
    }

    public async Task<AcademyProgress> GetAcademyProgressAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        // Same order as the academy: by path, then by course within the path.
        var courses = await _db.Courses
            .AsNoTracking()
            .Include(c => c.LearningPath)
            .Include(c => c.Lessons)
            .Include(c => c.Assessment)
            .OrderBy(c => c.LearningPath.Order)
            .ThenBy(c => c.Order)
            .ToListAsync(cancellationToken);

        var lessonIds = courses.SelectMany(c => c.Lessons).Select(l => l.Id).ToList();
        var completedLessonIds = lessonIds.Count == 0
            ? new HashSet<Guid>()
            : (await _db.LessonProgresses
                .Where(lp => lp.UserId == userId && lp.Status == LessonProgressStatus.Completed && lessonIds.Contains(lp.LessonId))
                .Select(lp => lp.LessonId)
                .ToListAsync(cancellationToken)).ToHashSet();

        var assessmentIds = courses.Where(c => c.Assessment is not null).Select(c => c.Assessment!.Id).ToList();
        var attempts = assessmentIds.Count == 0
            ? new List<AssessmentAttempt>()
            : await _db.AssessmentAttempts
                .Where(a => a.UserId == userId && assessmentIds.Contains(a.AssessmentId))
                .ToListAsync(cancellationToken);

        var learningSeconds = await _db.LessonProgresses
            .Where(lp => lp.UserId == userId)
            .SumAsync(lp => lp.TimeSpentSeconds, cancellationToken);

        var completions = courses.Select(course =>
        {
            var ids = course.Lessons.Select(l => l.Id).ToList();
            var done = ids.Count(id => completedLessonIds.Contains(id));
            return new CourseCompletion(course.Id, course.Slug, course.Title, ids.Count, done, course.LearningPath.Title);
        }).ToList();

        return new AcademyProgress(
            TotalLessons: lessonIds.Count,
            CompletedLessons: completedLessonIds.Count,
            TotalCourses: courses.Count,
            CompletedCourses: completions.Count(c => c.Completed),
            AssessmentsPassed: attempts.Where(a => a.Passed).Select(a => a.AssessmentId).Distinct().Count(),
            AssessmentAttempts: attempts.Count,
            LearningSeconds: learningSeconds,
            Courses: completions);
    }

    public async Task<IReadOnlyList<Lesson>> GetLessonsAsync(CancellationToken cancellationToken = default)
        => await _db.Lessons.AsNoTracking().OrderBy(l => l.CourseId).ThenBy(l => l.Order).ToListAsync(cancellationToken);
}

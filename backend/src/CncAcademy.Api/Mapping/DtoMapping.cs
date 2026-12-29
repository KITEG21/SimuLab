using System.Text.Json;
using CncAcademy.Api.Contracts;
using CncAcademy.Domain.Challenges;
using CncAcademy.Domain.Machines;
using CncAcademy.Domain.Oee;
using CncAcademy.Domain.Users;
using CncAcademy.Infrastructure.Services;

namespace CncAcademy.Api.Mapping;

public static class DtoMapping
{
    private static double Percent(double ratio) => Math.Round(ratio * 100, 2);

    public static AuthResponse ToDto(this AuthResult result) => new(
        result.User.Id,
        result.User.Email,
        result.User.DisplayName,
        result.User.Role,
        result.Token,
        result.ExpiresAt);

    public static UserProfileDto ToProfileDto(this User user) => new(
        user.Id,
        user.Email,
        user.DisplayName,
        user.Role);

    public static LearningPathSummaryDto ToDto(this LearningPathOverview path) => new(
        path.Id,
        path.Slug,
        path.Title,
        path.Description,
        path.Icon,
        path.Accent,
        path.CourseCount,
        path.LessonCount,
        path.CompletedLessons,
        path.PassedAssessments,
        path.ProgressPercent);

    public static CourseSummaryDto ToDto(this CourseProgressSummary course) => new(
        course.CourseId,
        course.Slug,
        course.Title,
        course.Description,
        course.Level,
        course.EstimatedMinutes,
        course.LessonCount,
        course.CompletedLessons,
        course.Completed,
        course.AssessmentId,
        course.AssessmentPassed,
        course.BestAssessmentScore,
        course.LessonCount == 0 ? 0 : Math.Round(course.CompletedLessons * 100.0 / course.LessonCount, 1));

    public static LearningPathDetailDto ToDto(this LearningPathDetail path) => new(
        path.Id,
        path.Slug,
        path.Title,
        path.Description,
        path.Icon,
        path.Accent,
        path.LessonCount,
        path.CompletedLessons,
        path.ProgressPercent,
        path.Courses.Select(c => c.ToDto()).ToList(),
        path.FinalExam is { } exam
            ? new PathExamDto(exam.Id, exam.Title, exam.Description, exam.QuestionBankSize, exam.QuestionsPerAttempt, exam.PassingScore,
                exam.TimeLimitMinutes, exam.PendingCourses.Count > 0, exam.PendingCourses, exam.Passed, exam.BestScore)
            : null);

    public static CourseDetailDto ToDto(this CourseDetail detail) => new(
        detail.Course.ToDto(),
        detail.Lessons
            .Select(l => new CourseLessonDto(l.Id, l.Slug, l.Title, l.Summary, l.Order, l.EstimatedMinutes, l.Status.ToString()))
            .ToList());

    public static LessonDto ToDto(this LessonDetail detail) => new(
        detail.Lesson.Id,
        detail.Lesson.Slug,
        detail.Lesson.Title,
        detail.Lesson.Summary,
        // Answers and solutions never leave the server.
        detail.SanitizedContent,
        detail.Lesson.Order,
        detail.Lesson.EstimatedMinutes,
        detail.Course.Id,
        detail.Course.Title,
        detail.Course.Slug,
        detail.LearningPath.Id,
        detail.LearningPath.Title,
        detail.LearningPath.Slug,
        detail.Status.ToString(),
        detail.CompletedAt,
        detail.AssessmentId,
        detail.TaskKeys,
        detail.SolvedTasks);

    public static ClassStudentDto ToDto(this ClassStudent s) => new(
        s.Id, s.DisplayName, s.Email, s.CreatedAt, s.LastActivityAt, s.LessonsCompleted, s.TotalLessons,
        s.AssessmentsPassed, s.SessionsCompleted, s.ChallengesPassed, s.TotalChallenges, s.BestFinalOeePercent);

    public static LessonTaskCheckDto ToDto(this LessonTaskCheck check) => new(
        check.TaskKey, check.Correct, check.Attempts, check.Solution, check.PendingTasks, check.Feedback);

    public static LessonProgressDto ToDto(this Domain.Learning.LessonProgress progress) => new(
        progress.LessonId,
        progress.Status.ToString(),
        progress.CompletedAt,
        progress.TimeSpentSeconds);

    public static AssessmentDto ToDto(this AssessmentView assessment) => new(
        assessment.Id,
        assessment.CourseId,
        assessment.CourseSlug,
        assessment.PathSlug,
        assessment.PathTitle,
        assessment.IsFinalExam,
        assessment.PendingCourses.Count > 0,
        assessment.PendingCourses,
        assessment.Title,
        assessment.Description,
        assessment.PassingScore,
        assessment.TimeLimitMinutes,
        assessment.Questions
            .Select(q => new AssessmentQuestionDto(q.Id, q.Order, q.Prompt, q.Options))
            .ToList(),
        assessment.AttemptToken,
        assessment.QuestionBankSize,
        assessment.PreviousAttempts,
        assessment.PreviouslyPassed,
        assessment.RevealAfterAttempts);

    public static AssessmentResultDto ToDto(this AssessmentSubmitResult result) => new(
        result.AttemptId,
        result.Score,
        result.Passed,
        result.PassingScore,
        result.CorrectAnswers,
        result.TotalQuestions,
        result.Results
            .Select(r => new QuestionResultDto(r.QuestionId, r.Prompt, r.SelectedIndex, r.CorrectIndex, r.Correct, r.Explanation))
            .ToList(),
        result.SolutionsRevealed,
        result.AttemptNumber,
        result.RevealAfterAttempts);

    public static OeeDto ToDto(this OeeResult oee) => new(
        Percent(oee.Availability),
        Percent(oee.Performance),
        Percent(oee.Quality),
        Percent(oee.Oee),
        oee.TotalCount,
        oee.GoodCount,
        oee.ScrapCount,
        Math.Round(oee.PlannedProductionSeconds, 1),
        Math.Round(oee.OperatingSeconds, 1),
        Math.Round(oee.PlannedDowntimeSeconds, 1),
        Math.Round(oee.UnplannedDowntimeSeconds, 1),
        oee.IdealCycleTimeSeconds);

    public static OeeSnapshotDto ToDto(this OeeSnapshot snapshot) => new(
        snapshot.Id,
        snapshot.MachineId,
        snapshot.SimulationSessionId,
        snapshot.PeriodStart,
        snapshot.PeriodEnd,
        snapshot.CreatedAt,
        new OeeDto(
            Percent(snapshot.Availability),
            Percent(snapshot.Performance),
            Percent(snapshot.Quality),
            Percent(snapshot.Oee),
            snapshot.TotalCount,
            snapshot.GoodCount,
            Math.Max(0, snapshot.TotalCount - snapshot.GoodCount),
            Math.Round(snapshot.PlannedProductionSeconds, 1),
            Math.Round(snapshot.OperatingSeconds, 1),
            Math.Round(snapshot.PlannedDowntimeSeconds, 1),
            Math.Round(snapshot.UnplannedDowntimeSeconds, 1),
            snapshot.IdealCycleTimeSeconds));

    public static SessionDto ToDto(this SimulationSession session) => new(
        session.Id,
        session.MachineId,
        session.Machine?.Code ?? string.Empty,
        session.Machine?.Name ?? string.Empty,
        session.Status.ToString(),
        session.TargetCount,
        session.PlannedMinutes,
        session.FaultProfile,
        session.CuttingSpeedPct,
        session.FeedPct,
        session.SimulationSpeed,
        session.ToolChanges,
        session.StartedAt,
        session.EndedAt,
        session.TotalCount,
        session.GoodCount,
        session.ScrapCount,
        Math.Round(session.PlannedDowntimeSeconds, 1),
        Math.Round(session.UnplannedDowntimeSeconds, 1),
        session.CompletionReason,
        session.IsActive,
        session.TargetCount <= 0
            ? 0
            : Math.Min(100, Math.Round(session.TotalCount * 100.0 / session.TargetCount, 1)));

    public static MachineDto ToDto(this MachineStatus machine) => new(
        machine.Id,
        machine.Code,
        machine.Name,
        machine.Type,
        machine.Description,
        machine.Controller,
        machine.AxisCount,
        machine.IdealCycleTimeSeconds,
        machine.Location,
        machine.State,
        machine.ImageKey,
        machine.ActiveSession?.ToDto(),
        machine.LiveOee?.ToDto(),
        machine.ActiveAlarms,
        machine.LastEventAt);

    public static MachineEventDto ToDto(this MachineEvent machineEvent) => new(
        machineEvent.Id,
        machineEvent.EventId,
        machineEvent.MachineId,
        machineEvent.SimulationSessionId,
        machineEvent.Type.ToTopicName(),
        machineEvent.State,
        machineEvent.OccurredAt,
        ParsePayload(machineEvent.PayloadJson));

    public static AlarmDto ToDto(this Alarm alarm) => new(
        alarm.Id,
        alarm.MachineId,
        alarm.SimulationSessionId,
        alarm.Code,
        alarm.Severity.ToString(),
        alarm.Message,
        alarm.Source,
        alarm.RaisedAt,
        alarm.ClearedAt,
        alarm.Acknowledged,
        alarm.IsActive);

    public static DowntimeDto ToDto(this DowntimeRecord downtime, Guid currentUserId) => new(
        downtime.Id,
        downtime.MachineId,
        downtime.SimulationSessionId,
        downtime.Reason,
        downtime.Category.ToString(),
        downtime.StartedAt,
        downtime.EndedAt,
        // Open stops keep growing; report elapsed time so the operator sees the real cost.
        downtime.IsOpen ? Math.Max(0, (DateTimeOffset.UtcNow - downtime.StartedAt).TotalSeconds) : downtime.DurationSeconds,
        downtime.IsOpen,
        downtime.ReasonCode,
        DowntimeReasons.LabelFor(downtime.ReasonCode),
        DowntimeReasons.Suggest(downtime.Reason),
        downtime.ClassifiedAt,
        downtime.SimulationSession?.UserId == currentUserId);

    public static CommandResponseDto ToDto(this CommandResult result) => new(
        result.Session.ToDto(),
        result.Oee?.ToDto(),
        result.Message);

    public static ResetMachineResponseDto ToDto(this ResetResult result) => new(
        result.SessionId,
        result.MachineState,
        result.Status);

    public static ChallengeCriterionDto ToDto(this ChallengeCriterion criterion) => new(
        criterion.Metric,
        criterion.Comparison,
        criterion.Target,
        criterion.Label);

    public static ChallengeDto ToDto(this ChallengeOverview overview) => new(
        overview.Challenge.Id,
        overview.Challenge.Slug,
        overview.Challenge.Title,
        overview.Challenge.Description,
        overview.Challenge.Briefing,
        overview.Challenge.Difficulty.ToString(),
        overview.Challenge.XpReward,
        overview.Criteria.Select(c => c.ToDto()).ToList(),
        overview.Passed,
        overview.PassedAt,
        overview.Attempts,
        overview.BestScore);

    public static ChallengeCriterionResultDto ToDto(this CriterionResult criterion) => new(
        criterion.Metric,
        criterion.Label,
        criterion.Comparison,
        criterion.Target,
        criterion.Actual,
        criterion.Passed);

    public static ChallengeMetricsDto ToDto(this ChallengeMetrics metrics) => new(
        metrics.SessionsCompleted,
        metrics.TotalCount,
        metrics.GoodCount,
        metrics.ScrapCount,
        metrics.QualityPercent,
        metrics.AvailabilityPercent,
        metrics.PerformancePercent,
        metrics.OeePercent,
        metrics.BestOeePercent,
        metrics.UnplannedDowntimeSeconds,
        metrics.AlarmCount,
        metrics.DistinctEventTypes,
        metrics.HasBreakdown,
        metrics.RecoveredFromBreakdown);

    public static ChallengeSubmitResultDto ToDto(this ChallengeSubmitResult result) => new(
        result.Attempt.Id,
        result.Evaluation.Passed,
        result.Evaluation.Score,
        result.Attempt.CompletedAt,
        result.Metrics.ToDto(),
        result.Evaluation.Criteria.Select(c => c.ToDto()).ToList());

    public static ChallengeAttemptDto ToDto(this ChallengeAttempt attempt) => new(
        attempt.Id,
        attempt.ChallengeId,
        attempt.Challenge?.Slug ?? string.Empty,
        attempt.Challenge?.Title ?? string.Empty,
        attempt.Passed,
        attempt.Score,
        attempt.CompletedAt);

    public static BadgeDto ToDto(this BadgeView badge) => new(
        badge.Code,
        badge.Title,
        badge.Description,
        badge.Icon,
        badge.Earned);

    public static CourseCompletionDto ToDto(this CourseCompletion course) => new(
        course.CourseId,
        course.Slug,
        course.Title,
        course.LessonCount,
        course.CompletedLessons,
        course.Completed,
        course.PathTitle);

    public static AcademyProgressDto ToDto(this AcademyProgress progress) => new(
        progress.TotalLessons,
        progress.CompletedLessons,
        progress.TotalCourses,
        progress.CompletedCourses,
        progress.AssessmentsPassed,
        progress.AssessmentAttempts,
        progress.LearningSeconds,
        progress.Courses.Select(c => c.ToDto()).ToList());

    public static AssessmentAttemptDto ToDto(this Domain.Learning.AssessmentAttempt attempt) => new(
        attempt.Id,
        attempt.AssessmentId,
        attempt.Assessment?.Title ?? string.Empty,
        attempt.Score,
        attempt.Passed,
        attempt.CompletedAt);

    public static ContinueLearningDto ToDto(this ContinueLearning learning) => new(
        learning.LessonId,
        learning.LessonTitle,
        learning.CourseTitle,
        learning.CourseSlug,
        learning.PathTitle,
        learning.PathSlug);

    public static ProgressDto ToDto(this ProgressOverview progress) => new(
        progress.UserId,
        progress.DisplayName,
        progress.Email,
        progress.Academy.ToDto(),
        progress.SimulationsTotal,
        progress.SimulationsCompleted,
        progress.BestOeePercent,
        progress.AverageOeePercent,
        progress.BestQualityPercent,
        progress.ChallengesPassed,
        progress.ChallengesTotal,
        progress.ChallengeAttempts,
        progress.Xp,
        progress.Badges.Select(b => b.ToDto()).ToList(),
        progress.RecentSessions.Select(s => s.ToDto()).ToList(),
        progress.RecentAssessmentAttempts.Select(a => a.ToDto()).ToList(),
        progress.Challenges.Select(c => c.ToDto()).ToList());

    public static DashboardDto ToDto(this DashboardOverview dashboard) => new(
        dashboard.UserId,
        dashboard.DisplayName,
        dashboard.Academy.ToDto(),
        dashboard.Continue?.ToDto(),
        dashboard.ActiveSession?.ToDto(),
        dashboard.RecentSessions.Select(s => s.ToDto()).ToList(),
        dashboard.BestOeePercent,
        dashboard.SimulationsCompleted,
        dashboard.ChallengesPassed,
        dashboard.ChallengesTotal,
        dashboard.NextChallenge?.ToDto(),
        dashboard.Xp);

    private static JsonElement ParsePayload(string? payloadJson)
    {
        if (string.IsNullOrWhiteSpace(payloadJson))
        {
            return JsonSerializer.SerializeToElement(new { });
        }

        try
        {
            return JsonSerializer.Deserialize<JsonElement>(payloadJson);
        }
        catch (JsonException)
        {
            return JsonSerializer.SerializeToElement(new { raw = payloadJson });
        }
    }
}

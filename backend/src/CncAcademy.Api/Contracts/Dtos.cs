using System.Text.Json;

namespace CncAcademy.Api.Contracts;

public sealed record RegisterRequest(string Email, string DisplayName, string Password);

public sealed record LoginRequest(string Email, string Password);

public sealed record AuthResponse(
    Guid UserId,
    string Email,
    string DisplayName,
    string Role,
    string Token,
    DateTimeOffset ExpiresAt);

public sealed record UserProfileDto(
    Guid UserId,
    string Email,
    string DisplayName,
    string Role);

public sealed record LearningPathSummaryDto(
    Guid Id,
    string Slug,
    string Title,
    string Description,
    string Icon,
    string Accent,
    int CourseCount,
    int LessonCount,
    int CompletedLessons,
    int PassedAssessments,
    double ProgressPercent);

public sealed record CourseSummaryDto(
    Guid Id,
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
    int? BestAssessmentScore,
    double ProgressPercent);

public sealed record LearningPathDetailDto(
    Guid Id,
    string Slug,
    string Title,
    string Description,
    string Icon,
    string Accent,
    int LessonCount,
    int CompletedLessons,
    double ProgressPercent,
    IReadOnlyList<CourseSummaryDto> Courses,
    PathExamDto? FinalExam);

public sealed record PathExamDto(
    Guid Id,
    string Title,
    string Description,
    int QuestionBankSize,
    int QuestionsPerAttempt,
    int PassingScore,
    int TimeLimitMinutes,
    bool Locked,
    IReadOnlyList<string> PendingCourses,
    bool Passed,
    int? BestScore);

public sealed record CourseLessonDto(
    Guid Id,
    string Slug,
    string Title,
    string Summary,
    int Order,
    int EstimatedMinutes,
    string Status);

public sealed record CourseDetailDto(
    CourseSummaryDto Course,
    IReadOnlyList<CourseLessonDto> Lessons);

public sealed record LessonDto(
    Guid Id,
    string Slug,
    string Title,
    string Summary,
    string ContentMarkdown,
    int Order,
    int EstimatedMinutes,
    Guid CourseId,
    string CourseTitle,
    string CourseSlug,
    Guid PathId,
    string PathTitle,
    string PathSlug,
    string Status,
    DateTimeOffset? CompletedAt,
    Guid? AssessmentId,
    IReadOnlyList<string> TaskKeys,
    IReadOnlyList<string> SolvedTasks);

public sealed record CheckLessonTaskRequest(string? Answer);

public sealed record ClassStudentDto(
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
    double BestFinalOeePct);

public sealed record LessonTaskCheckDto(string TaskKey, bool Correct, int Attempts, string? Solution, int PendingTasks, string? Feedback);

public sealed record CompleteLessonRequest(int TimeSpentSeconds);

public sealed record LessonProgressDto(
    Guid LessonId,
    string Status,
    DateTimeOffset? CompletedAt,
    int TimeSpentSeconds);

public sealed record AssessmentQuestionDto(
    Guid Id,
    int Order,
    string Prompt,
    IReadOnlyList<string> Options);

public sealed record AssessmentDto(
    Guid Id,
    Guid? CourseId,
    string? CourseSlug,
    string PathSlug,
    string PathTitle,
    bool IsFinalExam,
    bool Locked,
    IReadOnlyList<string> PendingCourses,
    string Title,
    string Description,
    int PassingScore,
    int TimeLimitMinutes,
    IReadOnlyList<AssessmentQuestionDto> Questions,
    Guid AttemptToken,
    int QuestionBankSize,
    int PreviousAttempts,
    bool PreviouslyPassed,
    int RevealAfterAttempts);

public sealed record AssessmentAnswerDto(Guid QuestionId, int SelectedIndex);

public sealed record SubmitAssessmentRequest(Guid AttemptToken, IReadOnlyList<AssessmentAnswerDto>? Answers);

public sealed record QuestionResultDto(
    Guid QuestionId,
    string Prompt,
    int SelectedIndex,
    int? CorrectIndex,
    bool Correct,
    string? Explanation);

public sealed record AssessmentResultDto(
    Guid AttemptId,
    int Score,
    bool Passed,
    int PassingScore,
    int CorrectAnswers,
    int TotalQuestions,
    IReadOnlyList<QuestionResultDto> Results,
    bool SolutionsRevealed,
    int AttemptNumber,
    int RevealAfterAttempts);

public sealed record SessionDto(
    Guid Id,
    Guid MachineId,
    string MachineCode,
    string MachineName,
    string Status,
    int TargetCount,
    int PlannedMinutes,
    string FaultProfile,
    int CuttingSpeedPct,
    int FeedPct,
    int SimulationSpeed,
    int ToolChanges,
    DateTimeOffset StartedAt,
    DateTimeOffset? EndedAt,
    int TotalCount,
    int GoodCount,
    int ScrapCount,
    double PlannedDowntimeSeconds,
    double UnplannedDowntimeSeconds,
    string? CompletionReason,
    bool IsActive,
    double ProgressPercent);

public sealed record OeeDto(
    double AvailabilityPct,
    double PerformancePct,
    double QualityPct,
    double OeePct,
    int TotalCount,
    int GoodCount,
    int ScrapCount,
    double PlannedProductionSeconds,
    double OperatingSeconds,
    double PlannedDowntimeSeconds,
    double UnplannedDowntimeSeconds,
    double IdealCycleTimeSeconds);

public sealed record OeeSnapshotDto(
    Guid Id,
    Guid MachineId,
    Guid? SessionId,
    DateTimeOffset PeriodStart,
    DateTimeOffset PeriodEnd,
    DateTimeOffset CreatedAt,
    OeeDto Metrics);

public sealed record MachineEventDto(
    Guid Id,
    Guid EventId,
    Guid MachineId,
    Guid? SessionId,
    string Type,
    string? State,
    DateTimeOffset OccurredAt,
    JsonElement Data);

public sealed record AlarmDto(
    Guid Id,
    Guid MachineId,
    Guid? SessionId,
    string Code,
    string Severity,
    string Message,
    string? Source,
    DateTimeOffset RaisedAt,
    DateTimeOffset? ClearedAt,
    bool Acknowledged,
    bool Active);

public sealed record MachineDto(
    Guid Id,
    string Code,
    string Name,
    string Type,
    string Description,
    string Controller,
    int AxisCount,
    double IdealCycleTimeSeconds,
    string Location,
    string State,
    string ImageKey,
    SessionDto? ActiveSession,
    OeeDto? LiveOee,
    int ActiveAlarms,
    DateTimeOffset? LastEventAt);

public sealed record StartSimulationRequest(
    int TargetCount,
    int PlannedMinutes,
    string FaultProfile,
    int? CuttingSpeedPct = null,
    int? FeedPct = null,
    int? SimulationSpeed = null);

public sealed record SimulationCommandRequest(string Command);

public sealed record DowntimeDto(
    Guid Id,
    Guid MachineId,
    Guid SessionId,
    string SystemReason,
    string Category,
    DateTimeOffset StartedAt,
    DateTimeOffset? EndedAt,
    double DurationSeconds,
    bool IsOpen,
    string? ReasonCode,
    string? ReasonLabel,
    string? SuggestedCode,
    DateTimeOffset? ClassifiedAt,
    bool CanClassify);

public sealed record DowntimeReasonDto(string Code, string Label, string Description);

public sealed record ClassifyDowntimeRequest(string ReasonCode);

public sealed record CommandResponseDto(SessionDto Session, OeeDto? Oee, string Message);

public sealed record SessionDetailDto(SessionDto Session, OeeDto Oee);

public sealed record ResetMachineResponseDto(Guid? SessionId, string MachineState, string Status);

public sealed record ChallengeCriterionDto(
    string Metric,
    string Comparison,
    double Target,
    string Label);

public sealed record ChallengeDto(
    Guid Id,
    string Slug,
    string Title,
    string Description,
    string Briefing,
    string Difficulty,
    int XpReward,
    IReadOnlyList<ChallengeCriterionDto> Criteria,
    bool Passed,
    DateTimeOffset? PassedAt,
    int Attempts,
    int BestScore);

public sealed record ChallengeCriterionResultDto(
    string Metric,
    string Label,
    string Comparison,
    double Target,
    double Actual,
    bool Passed);

public sealed record ChallengeMetricsDto(
    int SessionsCompleted,
    int TotalCount,
    int GoodCount,
    int ScrapCount,
    double QualityPct,
    double AvailabilityPct,
    double PerformancePct,
    double OeePct,
    double BestOeePct,
    double UnplannedDowntimeSeconds,
    int AlarmCount,
    int DistinctEventTypes,
    bool HasBreakdown,
    bool RecoveredFromBreakdown);

public sealed record ChallengeSubmitResultDto(
    Guid AttemptId,
    bool Passed,
    int Score,
    DateTimeOffset CompletedAt,
    ChallengeMetricsDto Metrics,
    IReadOnlyList<ChallengeCriterionResultDto> Criteria);

public sealed record ChallengeAttemptDto(
    Guid Id,
    Guid ChallengeId,
    string ChallengeSlug,
    string ChallengeTitle,
    bool Passed,
    int Score,
    DateTimeOffset CompletedAt);

public sealed record BadgeDto(
    string Code,
    string Title,
    string Description,
    string Icon,
    bool Earned);

public sealed record CourseCompletionDto(
    Guid CourseId,
    string Slug,
    string Title,
    int LessonCount,
    int CompletedLessons,
    bool Completed,
    string PathTitle);

public sealed record AcademyProgressDto(
    int TotalLessons,
    int CompletedLessons,
    int TotalCourses,
    int CompletedCourses,
    int AssessmentsPassed,
    int AssessmentAttempts,
    int LearningSeconds,
    IReadOnlyList<CourseCompletionDto> Courses);

public sealed record AssessmentAttemptDto(
    Guid Id,
    Guid AssessmentId,
    string AssessmentTitle,
    int Score,
    bool Passed,
    DateTimeOffset CompletedAt);

public sealed record ContinueLearningDto(
    Guid LessonId,
    string LessonTitle,
    string CourseTitle,
    string CourseSlug,
    string PathTitle,
    string PathSlug);

public sealed record ProgressDto(
    Guid UserId,
    string DisplayName,
    string Email,
    AcademyProgressDto Academy,
    int SimulationsTotal,
    int SimulationsCompleted,
    double BestOeePct,
    double AverageOeePct,
    double BestQualityPct,
    int ChallengesPassed,
    int ChallengesTotal,
    int ChallengeAttempts,
    int Xp,
    IReadOnlyList<BadgeDto> Badges,
    IReadOnlyList<SessionDto> RecentSessions,
    IReadOnlyList<AssessmentAttemptDto> RecentAssessmentAttempts,
    IReadOnlyList<ChallengeDto> Challenges);

public sealed record DashboardDto(
    Guid UserId,
    string DisplayName,
    AcademyProgressDto Academy,
    ContinueLearningDto? Continue,
    SessionDto? ActiveSession,
    IReadOnlyList<SessionDto> RecentSessions,
    double BestOeePct,
    int SimulationsCompleted,
    int ChallengesPassed,
    int ChallengesTotal,
    ChallengeDto? NextChallenge,
    int Xp);

public sealed record LabBrokerInfoDto(
    string Transport,
    string TopicPrefix,
    string EventsTopicPattern,
    string CommandsTopicPattern,
    bool SimulatorAvailable);

public sealed record LabOverviewDto(
    IReadOnlyList<MachineDto> Machines,
    IReadOnlyList<MachineEventDto> RecentEvents,
    ChallengeMetricsDto Metrics,
    LabBrokerInfoDto Broker);

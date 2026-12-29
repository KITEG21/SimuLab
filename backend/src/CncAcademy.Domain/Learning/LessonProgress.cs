using CncAcademy.Domain.Common;
using CncAcademy.Domain.Users;

namespace CncAcademy.Domain.Learning;

public enum LessonProgressStatus
{
    NotStarted = 0,
    InProgress = 1,
    Completed = 2
}

public class LessonProgress : Entity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid LessonId { get; set; }
    public Lesson Lesson { get; set; } = null!;

    public LessonProgressStatus Status { get; set; } = LessonProgressStatus.InProgress;
    public DateTimeOffset StartedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset LastActivityAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? CompletedAt { get; set; }
    public int TimeSpentSeconds { get; set; }
}

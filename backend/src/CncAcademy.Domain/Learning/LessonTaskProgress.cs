using CncAcademy.Domain.Common;
using CncAcademy.Domain.Users;

namespace CncAcademy.Domain.Learning;

/// <summary>A learner's attempts at one task (exercise or G-code objective) of a lesson.</summary>
public class LessonTaskProgress : Entity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid LessonId { get; set; }
    public Lesson Lesson { get; set; } = null!;

    /// <summary>Stable key of the task within the lesson (t1, t2…), assigned in order of appearance.</summary>
    public string TaskKey { get; set; } = string.Empty;

    public int Attempts { get; set; }
    public DateTimeOffset? SolvedAt { get; set; }
}

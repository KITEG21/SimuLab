using CncAcademy.Domain.Common;
using CncAcademy.Domain.Users;

namespace CncAcademy.Domain.Learning;

public class AssessmentAttempt : Entity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid AssessmentId { get; set; }
    public Assessment Assessment { get; set; } = null!;

    public int Score { get; set; }
    public bool Passed { get; set; }
    public string AnswersJson { get; set; } = "[]";
    public DateTimeOffset StartedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset CompletedAt { get; set; } = DateTimeOffset.UtcNow;
}

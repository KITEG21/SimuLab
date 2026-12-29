using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Challenges;

public enum ChallengeDifficulty
{
    Beginner = 0,
    Intermediate = 1,
    Advanced = 2
}

public sealed class ChallengeCriterion
{
    public string Metric { get; set; } = string.Empty;
    public string Comparison { get; set; } = "Gte";
    public double Target { get; set; }
    public string Label { get; set; } = string.Empty;

    public static ChallengeCriterion AtLeast(string metric, double target, string label)
        => new() { Metric = metric, Comparison = "Gte", Target = target, Label = label };

    public static ChallengeCriterion AtMost(string metric, double target, string label)
        => new() { Metric = metric, Comparison = "Lte", Target = target, Label = label };

    public static ChallengeCriterion EqualTo(string metric, double target, string label)
        => new() { Metric = metric, Comparison = "Eq", Target = target, Label = label };
}

public class Challenge : Entity
{
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Briefing { get; set; } = string.Empty;
    public ChallengeDifficulty Difficulty { get; set; }
    public int XpReward { get; set; } = 100;
    public int Order { get; set; }
    public bool IsActive { get; set; } = true;
    public string CriteriaJson { get; set; } = "[]";
}

public class ChallengeAttempt : Entity
{
    public Guid ChallengeId { get; set; }
    public Challenge Challenge { get; set; } = null!;

    public Guid UserId { get; set; }
    public Users.User User { get; set; } = null!;

    public bool Passed { get; set; }
    public int Score { get; set; }
    public string ResultJson { get; set; } = "{}";
    public DateTimeOffset StartedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset CompletedAt { get; set; } = DateTimeOffset.UtcNow;
}

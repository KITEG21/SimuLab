using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Challenges;

/// <summary>
/// Indicators of one finished simulation (or, for the progress overview, the user's aggregate).
/// Challenges are evaluated per session: past sessions can never drag a new result down, and a single
/// lucky peak cannot pass a challenge either, because every value is the session's final figure.
/// </summary>
public sealed record ChallengeMetrics(
    int SessionsCompleted,
    int TotalCount,
    int GoodCount,
    int ScrapCount,
    double QualityPercent,
    double AvailabilityPercent,
    double PerformancePercent,
    double OeePercent,
    double BestOeePercent,
    double UnplannedDowntimeSeconds,
    int AlarmCount,
    int DistinctEventTypes,
    bool HasBreakdown,
    bool RecoveredFromBreakdown,
    string FaultProfile = "",
    int ToolChanges = 0,
    int CuttingSpeedPct = 100)
{
    public static ChallengeMetrics Empty { get; } = new(
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, false, false);
}

public sealed record CriterionResult(
    string Metric,
    string Comparison,
    double Target,
    double Actual,
    string Label,
    bool Passed);

public sealed record ChallengeEvaluation(
    bool Passed,
    int Score,
    IReadOnlyList<CriterionResult> Criteria);

public static class ChallengeEvaluator
{
    /// <summary>Criterion that counts how many sessions meet every other criterion (default: at least one).</summary>
    public const string SessionsMetric = "SessionsCompleted";

    /// <summary>Prefix for profile criteria, e.g. <c>Profile:quality-drift</c> resolves to 1 when the session used it.</summary>
    public const string ProfilePrefix = "Profile:";

    public static ChallengeEvaluation Evaluate(
        IReadOnlyCollection<ChallengeCriterion> criteria,
        IReadOnlyCollection<ChallengeMetrics> sessions)
    {
        if (criteria.Count == 0)
        {
            return new ChallengeEvaluation(false, 0, Array.Empty<CriterionResult>());
        }

        var countCriterion = criteria.FirstOrDefault(c => c.Metric == SessionsMetric);
        var perSession = criteria.Where(c => c.Metric != SessionsMetric).ToList();

        var evaluated = sessions
            .Select(session => perSession.Select(c => EvaluateCriterion(c, session)).ToList())
            .ToList();

        var qualifying = evaluated.Count(results => results.All(r => r.Passed));

        // Show the session that came closest, so the feedback says what is still missing.
        var best = evaluated
            .OrderByDescending(results => results.Count(r => r.Passed))
            .FirstOrDefault()
            ?? perSession.Select(c => EvaluateCriterion(c, ChallengeMetrics.Empty)).ToList();

        var results = new List<CriterionResult>();
        var requiredSessions = countCriterion?.Target ?? 1;
        if (countCriterion is not null)
        {
            results.Add(new CriterionResult(
                countCriterion.Metric,
                countCriterion.Comparison,
                countCriterion.Target,
                qualifying,
                countCriterion.Label,
                qualifying >= countCriterion.Target));
        }

        // A per-session criterion only counts as met when enough sessions meet all of them together.
        var passed = qualifying >= requiredSessions;
        results.AddRange(best.Select(r => passed ? r with { Passed = true } : r));

        var score = (int)Math.Round(results.Count(r => r.Passed) * 100.0 / results.Count);
        return new ChallengeEvaluation(passed, passed ? 100 : Math.Min(score, 99), results);
    }

    private static CriterionResult EvaluateCriterion(ChallengeCriterion criterion, ChallengeMetrics metrics)
    {
        var actual = ResolveMetric(metrics, criterion.Metric);

        var passed = criterion.Comparison.ToLowerInvariant() switch
        {
            "gte" => actual >= criterion.Target,
            "lte" => actual <= criterion.Target,
            "eq" => Math.Abs(actual - criterion.Target) < 0.0001,
            _ => throw new DomainException($"Comparador de desafío no soportado: {criterion.Comparison}")
        };

        return new CriterionResult(
            criterion.Metric,
            criterion.Comparison,
            criterion.Target,
            Math.Round(actual, 2),
            criterion.Label,
            passed);
    }

    public static double ResolveMetric(ChallengeMetrics m, string metric)
    {
        if (metric.StartsWith(ProfilePrefix, StringComparison.Ordinal))
        {
            return string.Equals(m.FaultProfile, metric[ProfilePrefix.Length..], StringComparison.OrdinalIgnoreCase) ? 1 : 0;
        }

        return metric switch
        {
            "SessionsCompleted" => m.SessionsCompleted,
            "TotalCount" => m.TotalCount,
            "GoodCount" => m.GoodCount,
            "ScrapCount" => m.ScrapCount,
            "QualityPct" => m.QualityPercent,
            "AvailabilityPct" => m.AvailabilityPercent,
            "PerformancePct" => m.PerformancePercent,
            "OeePct" => m.OeePercent,
            "BestOeePct" => m.BestOeePercent,
            "UnplannedDowntimeSeconds" => m.UnplannedDowntimeSeconds,
            "AlarmCount" => m.AlarmCount,
            "DistinctEventTypes" => m.DistinctEventTypes,
            "HasBreakdown" => m.HasBreakdown ? 1 : 0,
            "RecoveredFromBreakdown" => m.RecoveredFromBreakdown ? 1 : 0,
            "ToolChanges" => m.ToolChanges,
            "CuttingSpeedPct" => m.CuttingSpeedPct,
            _ => throw new DomainException($"Métrica de desafío desconocida: {metric}")
        };
    }
}

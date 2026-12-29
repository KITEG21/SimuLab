using System.Text.Json;
using CncAcademy.Domain.Challenges;
using CncAcademy.Domain.Common;
using CncAcademy.Domain.Machines;
using CncAcademy.Domain.Oee;
using CncAcademy.Infrastructure.Persistence;
using CncAcademy.Infrastructure.Simulation;
using Microsoft.EntityFrameworkCore;

namespace CncAcademy.Infrastructure.Services;

public sealed record ChallengeOverview(
    Challenge Challenge,
    IReadOnlyList<ChallengeCriterion> Criteria,
    int Attempts,
    bool Passed,
    DateTimeOffset? PassedAt,
    int BestScore);

public sealed record ChallengeSubmitResult(
    ChallengeAttempt Attempt,
    ChallengeEvaluation Evaluation,
    ChallengeMetrics Metrics);

public interface IChallengeService
{
    Task<IReadOnlyList<ChallengeOverview>> GetOverviewAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<ChallengeSubmitResult> SubmitAsync(Guid userId, string slug, CancellationToken cancellationToken = default);

    /// <summary>Aggregate indicators across all of the user's sessions, for the overview panels.</summary>
    Task<ChallengeMetrics> ComputeMetricsAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Final indicators of each completed session; challenges are evaluated against these.</summary>
    Task<IReadOnlyList<ChallengeMetrics>> ComputeSessionMetricsAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ChallengeAttempt>> GetAttemptsAsync(Guid userId, CancellationToken cancellationToken = default);
}

public sealed class ChallengeService : IChallengeService
{
    private readonly AppDbContext _db;

    public ChallengeService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<ChallengeOverview>> GetOverviewAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var challenges = await _db.Challenges
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Order)
            .ToListAsync(cancellationToken);

        var attempts = await _db.ChallengeAttempts
            .AsNoTracking()
            .Where(a => a.UserId == userId)
            .ToListAsync(cancellationToken);

        return challenges.Select(challenge =>
        {
            var criteria = DeserializeCriteria(challenge);
            var mine = attempts.Where(a => a.ChallengeId == challenge.Id).ToList();
            var passed = mine.Where(a => a.Passed).OrderBy(a => a.CompletedAt).FirstOrDefault();

            return new ChallengeOverview(
                challenge,
                criteria,
                mine.Count,
                passed is not null,
                passed?.CompletedAt,
                mine.Count == 0 ? 0 : mine.Max(a => a.Score));
        }).ToList();
    }

    public async Task<ChallengeSubmitResult> SubmitAsync(
        Guid userId,
        string slug,
        CancellationToken cancellationToken = default)
    {
        var challenge = await _db.Challenges
            .FirstOrDefaultAsync(c => c.Slug == slug && c.IsActive, cancellationToken)
            ?? throw new NotFoundException("El desafío no existe.");

        var sessions = await ComputeSessionMetricsAsync(userId, cancellationToken);
        var metrics = Aggregate(sessions);
        var criteria = DeserializeCriteria(challenge);
        var evaluation = ChallengeEvaluator.Evaluate(criteria, sessions);

        var now = DateTimeOffset.UtcNow;
        var attempt = new ChallengeAttempt
        {
            ChallengeId = challenge.Id,
            UserId = userId,
            Passed = evaluation.Passed,
            Score = evaluation.Score,
            ResultJson = JsonSerializer.Serialize(evaluation, SimulationJson.Options),
            StartedAt = now,
            CompletedAt = now
        };

        _db.ChallengeAttempts.Add(attempt);
        await _db.SaveChangesAsync(cancellationToken);

        return new ChallengeSubmitResult(attempt, evaluation, metrics);
    }

    public async Task<ChallengeMetrics> ComputeMetricsAsync(Guid userId, CancellationToken cancellationToken = default)
        => Aggregate(await ComputeSessionMetricsAsync(userId, cancellationToken));

    public async Task<IReadOnlyList<ChallengeMetrics>> ComputeSessionMetricsAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var sessions = await _db.SimulationSessions
            .AsNoTracking()
            .Include(s => s.Machine)
            .Where(s => s.UserId == userId && s.Status == SimulationStatus.Completed)
            .ToListAsync(cancellationToken);

        if (sessions.Count == 0)
        {
            return Array.Empty<ChallengeMetrics>();
        }

        var sessionIds = sessions.Select(s => s.Id).ToList();

        var alarms = await _db.Alarms
            .AsNoTracking()
            .Where(a => a.SimulationSessionId != null && sessionIds.Contains(a.SimulationSessionId.Value))
            .Select(a => new { SessionId = a.SimulationSessionId!.Value, a.Severity })
            .ToListAsync(cancellationToken);

        var eventTypes = await _db.MachineEvents
            .AsNoTracking()
            .Where(e => e.SimulationSessionId != null && sessionIds.Contains(e.SimulationSessionId.Value))
            .Select(e => new { SessionId = e.SimulationSessionId!.Value, e.Type })
            .Distinct()
            .ToListAsync(cancellationToken);

        var now = DateTimeOffset.UtcNow;
        return sessions.Select(session =>
        {
            var oee = OeeCalculator.Calculate(OeeInput.FromSession(session, session.Machine.IdealCycleTimeSeconds, now));
            var sessionAlarms = alarms.Where(a => a.SessionId == session.Id).ToList();
            var breakdown = sessionAlarms.Any(a => a.Severity == AlarmSeverity.Critical);

            return new ChallengeMetrics(
                SessionsCompleted: 1,
                TotalCount: session.TotalCount,
                GoodCount: session.GoodCount,
                ScrapCount: session.ScrapCount,
                QualityPercent: oee.QualityPercent,
                AvailabilityPercent: oee.AvailabilityPercent,
                PerformancePercent: oee.PerformancePercent,
                OeePercent: oee.OeePercent,
                BestOeePercent: oee.OeePercent,
                UnplannedDowntimeSeconds: Math.Round(session.UnplannedDowntimeSeconds, 1),
                AlarmCount: sessionAlarms.Count,
                DistinctEventTypes: eventTypes.Count(e => e.SessionId == session.Id),
                HasBreakdown: breakdown,
                RecoveredFromBreakdown: breakdown,
                FaultProfile: session.FaultProfile,
                ToolChanges: session.ToolChanges,
                CuttingSpeedPct: session.CuttingSpeedPct);
        }).ToList();
    }

    public async Task<IReadOnlyList<ChallengeAttempt>> GetAttemptsAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
        => await _db.ChallengeAttempts
            .AsNoTracking()
            .Include(a => a.Challenge)
            .Where(a => a.UserId == userId)
            .OrderByDescending(a => a.CompletedAt)
            .Take(100)
            .ToListAsync(cancellationToken);

    private static ChallengeMetrics Aggregate(IReadOnlyCollection<ChallengeMetrics> sessions)
    {
        if (sessions.Count == 0)
        {
            return ChallengeMetrics.Empty;
        }

        var total = sessions.Sum(s => s.TotalCount);
        var good = sessions.Sum(s => s.GoodCount);
        return new ChallengeMetrics(
            SessionsCompleted: sessions.Count,
            TotalCount: total,
            GoodCount: good,
            ScrapCount: sessions.Sum(s => s.ScrapCount),
            QualityPercent: total > 0 ? Math.Round(good * 100.0 / total, 2) : 0,
            AvailabilityPercent: Math.Round(sessions.Average(s => s.AvailabilityPercent), 2),
            PerformancePercent: Math.Round(sessions.Average(s => s.PerformancePercent), 2),
            OeePercent: Math.Round(sessions.Average(s => s.OeePercent), 2),
            BestOeePercent: sessions.Max(s => s.OeePercent),
            UnplannedDowntimeSeconds: Math.Round(sessions.Sum(s => s.UnplannedDowntimeSeconds), 1),
            AlarmCount: sessions.Sum(s => s.AlarmCount),
            DistinctEventTypes: sessions.Max(s => s.DistinctEventTypes),
            HasBreakdown: sessions.Any(s => s.HasBreakdown),
            RecoveredFromBreakdown: sessions.Any(s => s.RecoveredFromBreakdown),
            ToolChanges: sessions.Sum(s => s.ToolChanges));
    }

    private static IReadOnlyList<ChallengeCriterion> DeserializeCriteria(Challenge challenge)
    {
        try
        {
            return JsonSerializer.Deserialize<List<ChallengeCriterion>>(challenge.CriteriaJson, SimulationJson.Options)
                ?? new List<ChallengeCriterion>();
        }
        catch (JsonException)
        {
            return new List<ChallengeCriterion>();
        }
    }
}

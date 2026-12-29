namespace CncAcademy.Domain.Oee;

public sealed record OeeInput(
    double PlannedProductionSeconds,
    double PlannedDowntimeSeconds,
    double UnplannedDowntimeSeconds,
    int TotalCount,
    int GoodCount,
    double IdealCycleTimeSeconds)
{
    public static OeeInput FromSession(
        double plannedMinutes,
        double plannedDowntimeSeconds,
        double unplannedDowntimeSeconds,
        int totalCount,
        int goodCount,
        double idealCycleTimeSeconds)
        => new(
            PlannedProductionSeconds: Math.Max(0, plannedMinutes * 60.0),
            PlannedDowntimeSeconds: Math.Max(0, plannedDowntimeSeconds),
            UnplannedDowntimeSeconds: Math.Max(0, unplannedDowntimeSeconds),
            TotalCount: Math.Max(0, totalCount),
            GoodCount: Math.Clamp(goodCount, 0, Math.Max(0, totalCount)),
            IdealCycleTimeSeconds: Math.Max(0, idealCycleTimeSeconds));

    /// <summary>
    /// OEE of an order measured over the time it has actually occupied the machine (start → now or end, minus
    /// pauses), including the stop still in progress. Live values therefore describe how the order is going right
    /// now, and a finished order is not charged for time it was never scheduled to use.
    /// </summary>
    public static OeeInput FromSession(Machines.SimulationSession session, double idealCycleTimeSeconds, DateTimeOffset now)
        => new(
            PlannedProductionSeconds: session.ActiveSeconds(now),
            PlannedDowntimeSeconds: session.DowntimeSeconds(Machines.DowntimeCategory.Planned, now),
            UnplannedDowntimeSeconds: session.DowntimeSeconds(Machines.DowntimeCategory.Unplanned, now),
            TotalCount: Math.Max(0, session.TotalCount),
            GoodCount: Math.Clamp(session.GoodCount, 0, Math.Max(0, session.TotalCount)),
            IdealCycleTimeSeconds: Math.Max(0, idealCycleTimeSeconds));
}

public sealed record OeeResult(
    double Availability,
    double Performance,
    double Quality,
    double Oee,
    double PlannedProductionSeconds,
    double OperatingSeconds,
    double PlannedDowntimeSeconds,
    double UnplannedDowntimeSeconds,
    int TotalCount,
    int GoodCount,
    int ScrapCount,
    double IdealCycleTimeSeconds)
{
    public double AvailabilityPercent => Math.Round(Availability * 100, 2);
    public double PerformancePercent => Math.Round(Performance * 100, 2);
    public double QualityPercent => Math.Round(Quality * 100, 2);
    public double OeePercent => Math.Round(Oee * 100, 2);
}

/// <summary>
/// Pure OEE implementation following the standard formulas:
/// Availability = Operating Time / Planned Production Time
/// Performance  = (Ideal Cycle Time * Total Count) / Operating Time
/// Quality      = Good Count / Total Count
/// OEE          = Availability * Performance * Quality
/// Planned downtime is excluded from planned production time, per business rule.
/// </summary>
public static class OeeCalculator
{
    public static OeeResult Calculate(OeeInput input)
    {
        var plannedProduction = Math.Max(0,
            input.PlannedProductionSeconds - input.PlannedDowntimeSeconds);
        var operating = Math.Max(0, plannedProduction - input.UnplannedDowntimeSeconds);

        var availability = plannedProduction > 0 ? operating / plannedProduction : 0;
        var performance = operating > 0 && input.IdealCycleTimeSeconds > 0
            ? input.IdealCycleTimeSeconds * input.TotalCount / operating
            : 0;
        var quality = input.TotalCount > 0
            ? (double)input.GoodCount / input.TotalCount
            : 0;

        // OEE factors are capped at 100%: producing faster than the ideal standard or
        // more good parts than total parts is a data error, not a bonus.
        availability = Clamp01(availability);
        performance = Clamp01(performance);
        quality = Clamp01(quality);

        return new OeeResult(
            Availability: availability,
            Performance: performance,
            Quality: quality,
            Oee: availability * performance * quality,
            PlannedProductionSeconds: plannedProduction,
            OperatingSeconds: operating,
            PlannedDowntimeSeconds: input.PlannedDowntimeSeconds,
            UnplannedDowntimeSeconds: input.UnplannedDowntimeSeconds,
            TotalCount: input.TotalCount,
            GoodCount: input.GoodCount,
            ScrapCount: Math.Max(0, input.TotalCount - input.GoodCount),
            IdealCycleTimeSeconds: input.IdealCycleTimeSeconds);
    }

    private static double Clamp01(double value) => double.IsNaN(value) ? 0 : Math.Clamp(value, 0, 1);
}

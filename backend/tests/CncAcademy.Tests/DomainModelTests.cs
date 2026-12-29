using CncAcademy.Domain.Challenges;
using CncAcademy.Domain.Machines;
using CncAcademy.Domain.Oee;

namespace CncAcademy.Tests;

public sealed class DomainModelTests
{
    [Fact]
    public void Ideal_cycle_is_reached_only_at_maximum_cutting_speed()
    {

        Assert.Equal(6, CuttingProcess.CycleSeconds(6, 130, 130), 6);

        var nominal = CuttingProcess.CycleSeconds(6, 100, 100);
        Assert.InRange(6 / nominal, 0.68, 0.70);
        Assert.True(CuttingProcess.CycleSeconds(6, 70, 100) > nominal);
        Assert.InRange(6 / CuttingProcess.CycleSeconds(6, 130, 115), 0.91, 0.93);
    }

    [Fact]
    public void Wear_per_part_follows_taylor_cube_law()
    {
        var nominal = CuttingProcess.WearPerPart("none", 100);
        var fast = CuttingProcess.WearPerPart("none", 130);

        Assert.Equal(Math.Pow(1.3, 3), fast / nominal, 6);
        // Feed costs tool life linearly, speed with the cube.
        Assert.Equal(1.3, CuttingProcess.WearPerPart("none", 100, 130) / nominal, 6);
        Assert.True(CuttingProcess.WearPerPart("quality-drift", 100) > nominal);
    }

    [Fact]
    public void Worn_tool_shows_in_telemetry_and_scrap()
    {
        var random = new Random(7);
        var sharp = Enumerable.Range(0, 50).Average(_ => CuttingProcess.Telemetry("Milling", 100, 0, true, random).VibrationMmS);
        var worn = Enumerable.Range(0, 50).Average(_ => CuttingProcess.Telemetry("Milling", 100, 0.6, true, random).VibrationMmS);

        Assert.InRange(sharp, 0.71, 1.8);   // ISO 10816-1 class I, zone B
        Assert.InRange(worn, 1.8, 4.5);     // zone C
        Assert.True(CuttingProcess.ScrapProbability("quality-drift", 0.8) > 10 * CuttingProcess.ScrapProbability("quality-drift", 0));
        Assert.Equal(2400, CuttingProcess.NominalRpm("Turning"));
    }

    [Fact]
    public void Golden_values_match_the_python_simulator()
    {
        // Same reference values as simulator/tests/test_machine.py::test_golden_values_match_the_dotnet_tests.
        Assert.Equal(8.691, CuttingProcess.CycleSeconds(6, 100, 100), 9);
        Assert.Equal(0.05170975, CuttingProcess.WearPerPart("quality-drift", 115, 85), 9);
        Assert.Equal(0.124, CuttingProcess.ScrapProbability("quality-drift", 0.5, 130), 9);
        Assert.Equal(2.645, CuttingProcess.RoughnessMicrons(115), 9);
    }

    [Fact]
    public void High_feed_breaks_the_roughness_limit()
    {
        Assert.Equal(2.0, CuttingProcess.RoughnessMicrons(100), 6);
        Assert.Equal(0, CuttingProcess.ScrapProbability("none", 0, 115) - CuttingProcess.ScrapProbability("none", 0, 100), 6);
        Assert.InRange(CuttingProcess.ScrapProbability("none", 0, 130), 0.05, 0.08);
    }

    [Fact]
    public void Tool_life_scatters_so_a_parts_counter_cannot_predict_failure()
    {
        var random = new Random(3);
        var lives = Enumerable.Range(0, 2000).Select(_ => CuttingProcess.DrawToolLife(random)).ToList();
        Assert.InRange(lives.Average(), 0.95, 1.05);
        Assert.True(lives.Min() < 0.7 && lives.Max() > 1.3);
        Assert.All(lives, life => Assert.InRange(life, CuttingProcess.ToolLifeMin, CuttingProcess.ToolLifeMax));
    }

    [Fact]
    public void Simulated_clock_overrides_the_wall_clock()
    {
        var start = new DateTimeOffset(2026, 1, 1, 8, 0, 0, TimeSpan.Zero);
        var session = new SimulationSession { TotalCount = 50, GoodCount = 50, SimulatedSeconds = 400 };
        session.Start(start);
        session.CurrentDowntimeCategory = DowntimeCategory.Unplanned;
        session.CurrentDowntimeStartedSimSeconds = 380;

        // Only 40 s of real time, but 400 s simulated with a 20 s stop in progress.
        var result = OeeCalculator.Calculate(OeeInput.FromSession(session, 6, start.AddSeconds(40)));
        Assert.Equal(400, result.PlannedProductionSeconds, 6);
        Assert.Equal(0.95, result.Availability, 6);
    }

    [Fact]
    public void Oee_window_is_active_time_and_excludes_pauses()
    {
        var start = new DateTimeOffset(2026, 1, 1, 8, 0, 0, TimeSpan.Zero);
        var session = new SimulationSession { PlannedMinutes = 30, TotalCount = 10, GoodCount = 10 };
        session.Start(start);
        session.Pause(start.AddSeconds(60));
        session.Resume(start.AddSeconds(90));

        // 120 s since start, 30 s paused → 90 s active; 10 parts × 6 s ideal = 60 s → 66.7 % performance.
        var result = OeeCalculator.Calculate(OeeInput.FromSession(session, 6, start.AddSeconds(120)));
        Assert.Equal(90, result.PlannedProductionSeconds, 6);
        Assert.Equal(1, result.Availability, 6);
        Assert.Equal(60.0 / 90, result.Performance, 6);
    }

    [Fact]
    public void Stop_in_progress_counts_against_availability_before_it_ends()
    {
        var start = new DateTimeOffset(2026, 1, 1, 8, 0, 0, TimeSpan.Zero);
        var session = new SimulationSession { TotalCount = 5, GoodCount = 5 };
        session.Start(start);
        session.CurrentDowntimeStartedAt = start.AddSeconds(80);
        session.CurrentDowntimeCategory = DowntimeCategory.Unplanned;

        var result = OeeCalculator.Calculate(OeeInput.FromSession(session, 6, start.AddSeconds(100)));
        Assert.Equal(0.8, result.Availability, 6);
        Assert.Equal(30.0 / 80, result.Performance, 6);
    }

    [Fact]
    public void Challenge_needs_one_session_meeting_every_criterion()
    {
        var criteria = new[]
        {
            ChallengeCriterion.AtLeast("TotalCount", 40, "40 piezas"),
            ChallengeCriterion.AtLeast("QualityPct", 97, "Calidad"),
            ChallengeCriterion.AtLeast("Profile:quality-drift", 1, "Perfil")
        };

        var manyButLow = Metrics(total: 60, quality: 92, profile: "quality-drift");
        var fewButGood = Metrics(total: 20, quality: 100, profile: "quality-drift");
        var wrongProfile = Metrics(total: 50, quality: 99, profile: "none");

        var failed = ChallengeEvaluator.Evaluate(criteria, [manyButLow, fewButGood, wrongProfile]);
        Assert.False(failed.Passed);
        Assert.True(failed.Score < 100);

        var passed = ChallengeEvaluator.Evaluate(criteria, [manyButLow, Metrics(total: 45, quality: 97.8, profile: "quality-drift")]);
        Assert.True(passed.Passed);
        Assert.Equal(100, passed.Score);
    }

    [Fact]
    public void Sessions_criterion_counts_qualifying_sessions()
    {
        var criteria = new[]
        {
            ChallengeCriterion.AtLeast("SessionsCompleted", 2, "Dos órdenes"),
            ChallengeCriterion.AtLeast("OeePct", 85, "OEE")
        };

        Assert.False(ChallengeEvaluator.Evaluate(criteria, [Metrics(oee: 90), Metrics(oee: 70)]).Passed);
        var result = ChallengeEvaluator.Evaluate(criteria, [Metrics(oee: 90), Metrics(oee: 70), Metrics(oee: 86)]);
        Assert.True(result.Passed);
        Assert.Equal(2, result.Criteria.Single(c => c.Metric == "SessionsCompleted").Actual);
    }

    private static ChallengeMetrics Metrics(int total = 20, double quality = 100, double oee = 80, string profile = "none")
        => new(1, total, (int)(total * quality / 100), total - (int)(total * quality / 100), quality, 95, 90, oee, oee,
            0, 0, 5, false, false, profile, 0, 100);
}

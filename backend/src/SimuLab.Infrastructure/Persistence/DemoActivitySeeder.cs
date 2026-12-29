using System.Text.Json;
using SimuLab.Domain.Challenges;
using SimuLab.Domain.Learning;
using SimuLab.Domain.Machines;
using SimuLab.Domain.Oee;
using SimuLab.Domain.Users;
using SimuLab.Infrastructure.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace SimuLab.Infrastructure.Persistence;

/// <summary>
/// Demo data: a shared demo account, an optional instructor and the sample activity (learning progress, batch
/// history, OEE and challenge results) that every guest account starts with, so a visitor sees a lived-in app.
/// </summary>
public static class DemoActivitySeeder
{
    public const string DemoEmail = "demo@simulab.dev";
    public const string DemoPassword = "Demo1234!";
    public const string InstructorEmail = "profesor@simulab.dev";
    public const string InstructorPassword = "Profe1234!";

    /// <summary>Guest accounts live under this domain; the cleanup job and the class view recognise them by it.</summary>
    public const string GuestEmailDomain = "guest.simulab.dev";

    public static bool IsGuest(string email) => email.EndsWith("@" + GuestEmailDomain, StringComparison.OrdinalIgnoreCase);

    public static async Task SeedAsync(
        AppDbContext db,
        IPasswordHasher hasher,
        ILogger logger,
        bool seedInstructor,
        CancellationToken cancellationToken = default)
    {
        if (seedInstructor && !await db.Users.AnyAsync(u => u.Email == InstructorEmail, cancellationToken))
        {
            db.Users.Add(new User
            {
                Email = InstructorEmail,
                DisplayName = "Demo Instructor",
                PasswordHash = hasher.Hash(InstructorPassword),
                Role = UserRoles.Instructor,
                CreatedAt = DateTimeOffset.UtcNow.AddDays(-30)
            });
            await db.SaveChangesAsync(cancellationToken);
        }

        var existing = await db.Users.FirstOrDefaultAsync(u => u.Email == DemoEmail, cancellationToken);
        if (existing is not null)
        {
            await RefreshOutdatedSimulationsAsync(db, existing, logger, cancellationToken);
            return;
        }

        if (!await db.Machines.AnyAsync(cancellationToken) || !await db.Lessons.AnyAsync(cancellationToken))
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;
        var user = new User
        {
            Email = DemoEmail,
            DisplayName = "Demo Operator",
            PasswordHash = hasher.Hash(DemoPassword),
            Role = UserRoles.Student,
            CreatedAt = now.AddDays(-30),
            LastActivityAt = now.AddHours(-2)
        };
        db.Users.Add(user);
        await db.SaveChangesAsync(cancellationToken);

        await SeedActivityAsync(db, user, cancellationToken);
        logger.LogInformation("Demo activity seeded for {Email}.", DemoEmail);
    }

    /// <summary>Gives an existing account the sample learning progress, batch history and challenge results.</summary>
    public static async Task SeedActivityAsync(AppDbContext db, User user, CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        await SeedLearningAsync(db, user, now, cancellationToken);
        await SeedSimulationsAsync(db, user, now, cancellationToken);
        await SeedChallengesAsync(db, user, now, cancellationToken);
    }

    /// <summary>
    /// Demo history generated before the simulator reported its own clock (or with the old process model) shows
    /// impossible figures. Replace it; the demo account's learning progress is left untouched.
    /// </summary>
    private static async Task RefreshOutdatedSimulationsAsync(AppDbContext db, User user, ILogger logger, CancellationToken ct)
    {
        var sessions = await db.SimulationSessions.Where(s => s.UserId == user.Id).ToListAsync(ct);
        if (sessions.Count == 0 || sessions.Any(s => s.SimulatedSeconds > 0) || sessions.Any(s => s.IsActive))
        {
            return;
        }

        var ids = sessions.Select(s => s.Id).ToList();
        db.Alarms.RemoveRange(await db.Alarms.Where(a => a.SimulationSessionId != null && ids.Contains(a.SimulationSessionId.Value)).ToListAsync(ct));
        db.MachineEvents.RemoveRange(await db.MachineEvents.Where(e => e.SimulationSessionId != null && ids.Contains(e.SimulationSessionId.Value)).ToListAsync(ct));
        db.ChallengeAttempts.RemoveRange(await db.ChallengeAttempts.Where(a => a.UserId == user.Id).ToListAsync(ct));
        db.SimulationSessions.RemoveRange(sessions);
        await db.SaveChangesAsync(ct);

        var now = DateTimeOffset.UtcNow;
        await SeedSimulationsAsync(db, user, now, ct);
        await SeedChallengesAsync(db, user, now, ct);
        logger.LogInformation("Outdated demo simulations replaced for {Email}.", DemoEmail);
    }

    private static async Task SeedLearningAsync(AppDbContext db, User user, DateTimeOffset now, CancellationToken ct)
    {
        var introLessons = await db.Lessons
            .Where(l => l.Course.Slug == "introduction-to-cnc")
            .OrderBy(l => l.Order)
            .ToListAsync(ct);

        var parameterLessons = await db.Lessons
            .Where(l => l.Course.Slug == "tools-and-parameters")
            .OrderBy(l => l.Order)
            .Take(3)
            .ToListAsync(ct);

        var completed = introLessons.Concat(parameterLessons).ToList();
        for (var i = 0; i < completed.Count; i++)
        {
            var when = now.AddDays(-20 + i);
            db.LessonProgresses.Add(new LessonProgress
            {
                UserId = user.Id,
                LessonId = completed[i].Id,
                Status = LessonProgressStatus.Completed,
                StartedAt = when.AddMinutes(-12),
                CompletedAt = when,
                LastActivityAt = when,
                TimeSpentSeconds = 300 + i * 35
            });
        }

        var inProgress = await db.Lessons
            .Where(l => l.Course.Slug == "essential-gcode")
            .OrderBy(l => l.Order)
            .FirstOrDefaultAsync(ct);

        if (inProgress is not null)
        {
            db.LessonProgresses.Add(new LessonProgress
            {
                UserId = user.Id,
                LessonId = inProgress.Id,
                Status = LessonProgressStatus.InProgress,
                StartedAt = now.AddHours(-3),
                LastActivityAt = now.AddHours(-2),
                TimeSpentSeconds = 180
            });
        }

        var introAssessment = await db.Assessments
            .Include(a => a.Questions)
            .FirstOrDefaultAsync(a => a.Course!.Slug == "introduction-to-cnc", ct);

        if (introAssessment is not null)
        {
            // Seeded history: the score is what matters; answers belong to a draw that never existed.
            var answers = new { seeded = true };
            db.AssessmentAttempts.Add(new AssessmentAttempt
            {
                UserId = user.Id,
                AssessmentId = introAssessment.Id,
                Score = 100,
                Passed = true,
                AnswersJson = JsonSerializer.Serialize(answers),
                StartedAt = now.AddDays(-12).AddMinutes(-8),
                CompletedAt = now.AddDays(-12)
            });
        }

        var gcodeAssessment = await db.Assessments
            .Include(a => a.Questions)
            .FirstOrDefaultAsync(a => a.Course!.Slug == "essential-gcode", ct);

        if (gcodeAssessment is not null)
        {
            var answers = new { seeded = true };
            db.AssessmentAttempts.Add(new AssessmentAttempt
            {
                UserId = user.Id,
                AssessmentId = gcodeAssessment.Id,
                Score = 60,
                Passed = false,
                AnswersJson = JsonSerializer.Serialize(answers),
                StartedAt = now.AddDays(-4).AddMinutes(-6),
                CompletedAt = now.AddDays(-4)
            });
        }

        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedSimulationsAsync(AppDbContext db, User user, DateTimeOffset now, CancellationToken ct)
    {
        var machines = await db.Machines.ToDictionaryAsync(m => m.Code, ct);
        if (!machines.TryGetValue("mill-01", out var mill) ||
            !machines.TryGetValue("mill-02", out var mill2) ||
            !machines.TryGetValue("lathe-01", out var lathe))
        {
            return;
        }

        // Batches generated with the same process model as the simulators, so the history is believable:
        // a good optimised run, a nominal run with planned maintenance and a breakdown.
        db.SimulationSessions.AddRange(
            BuildSession(db, user, mill, now.AddDays(-3), new DemoBatch(
                "none", SpeedPct: 115, FeedPct: 115, PlannedMinutes: 5, Total: 24, Good: 23,
                PlannedDowntime: 0, UnplannedDowntime: 8, ToolChanges: 1, Breakdown: false)),
            BuildSession(db, user, lathe, now.AddDays(-2), new DemoBatch(
                "planned-maintenance", SpeedPct: 100, FeedPct: 100, PlannedMinutes: 4, Total: 20, Good: 19,
                PlannedDowntime: 8, UnplannedDowntime: 0, ToolChanges: 0, Breakdown: false)),
            BuildSession(db, user, mill2, now.AddDays(-1), new DemoBatch(
                "breakdown", SpeedPct: 100, FeedPct: 100, PlannedMinutes: 4, Total: 12, Good: 11,
                PlannedDowntime: 0, UnplannedDowntime: 20, ToolChanges: 0, Breakdown: true)));

        await db.SaveChangesAsync(ct);
    }

    private sealed record DemoBatch(
        string FaultProfile,
        int SpeedPct,
        int FeedPct,
        int PlannedMinutes,
        int Total,
        int Good,
        double PlannedDowntime,
        double UnplannedDowntime,
        int ToolChanges,
        bool Breakdown);

    private static SimulationSession BuildSession(AppDbContext db, User user, Machine machine, DateTimeOffset startedAt, DemoBatch batch)
    {
        var cycle = CuttingProcess.CycleSeconds(machine.IdealCycleTimeSeconds, batch.SpeedPct, batch.FeedPct);
        var activeSeconds = batch.Total * cycle + batch.PlannedDowntime + batch.UnplannedDowntime;
        var endedAt = startedAt.AddSeconds(activeSeconds);
        var stopReason = batch.Breakdown ? "Tool breakage: spindle overload" : "Tool change (operator)";

        var session = new SimulationSession
        {
            MachineId = machine.Id,
            UserId = user.Id,
            TargetCount = batch.Total,
            PlannedMinutes = batch.PlannedMinutes,
            FaultProfile = batch.FaultProfile,
            CuttingSpeedPct = batch.SpeedPct,
            FeedPct = batch.FeedPct,
            ToolChanges = batch.ToolChanges,
            CreatedAt = startedAt,
            LastEventAt = endedAt
        };

        session.Start(startedAt);
        session.TotalCount = batch.Total;
        session.GoodCount = batch.Good;
        session.ScrapCount = batch.Total - batch.Good;
        session.PlannedDowntimeSeconds = batch.PlannedDowntime;
        session.UnplannedDowntimeSeconds = batch.UnplannedDowntime;
        session.SimulatedSeconds = activeSeconds;
        session.Complete(endedAt, "Production target reached");

        for (var i = 0; i < 3; i++)
        {
            var count = i == 2 ? batch.Total - 2 * (batch.Total / 3) : batch.Total / 3;
            db.ProductionRecords.Add(new ProductionRecord
            {
                MachineId = machine.Id,
                SimulationSessionId = session.Id,
                Count = count,
                ScrapCount = i == 2 ? batch.Total - batch.Good : 0,
                CycleSeconds = Math.Round(cycle, 2),
                RecordedAt = startedAt.AddSeconds(activeSeconds * (i + 1) / 3.0)
            });
        }

        var stopStart = startedAt.AddSeconds(activeSeconds * 0.45);
        if (batch.PlannedDowntime > 0)
        {
            db.DowntimeRecords.Add(new DowntimeRecord
            {
                MachineId = machine.Id,
                SimulationSessionId = session.Id,
                Reason = "Scheduled preventive maintenance",
                Category = DowntimeCategory.Planned,
                StartedAt = stopStart,
                EndedAt = stopStart.AddSeconds(batch.PlannedDowntime),
                DurationSeconds = batch.PlannedDowntime,
                ReasonCode = "maintenance",
                ClassifiedAt = stopStart.AddMinutes(2),
                ClassifiedByUserId = user.Id
            });
        }

        if (batch.UnplannedDowntime > 0)
        {
            db.DowntimeRecords.Add(new DowntimeRecord
            {
                MachineId = machine.Id,
                SimulationSessionId = session.Id,
                Reason = stopReason,
                Category = DowntimeCategory.Unplanned,
                StartedAt = stopStart,
                EndedAt = stopStart.AddSeconds(batch.UnplannedDowntime),
                DurationSeconds = batch.UnplannedDowntime,
                ReasonCode = batch.Breakdown ? "breakdown" : "tooling",
                ClassifiedAt = stopStart.AddMinutes(2),
                ClassifiedByUserId = user.Id
            });
        }

        // The wear warning precedes every tool change or breakage, as in the simulator.
        if (batch.UnplannedDowntime > 0)
        {
            var warningAt = stopStart.AddSeconds(-cycle * 3);
            db.Alarms.Add(new Alarm
            {
                MachineId = machine.Id,
                SimulationSessionId = session.Id,
                Code = "TOOL_WEAR",
                Severity = AlarmSeverity.Warning,
                Message = "High vibration: possible tool wear",
                Source = "condition-monitoring",
                RaisedAt = warningAt,
                ClearedAt = stopStart.AddSeconds(batch.UnplannedDowntime),
                Acknowledged = true
            });
        }

        if (batch.Breakdown)
        {
            db.Alarms.Add(new Alarm
            {
                MachineId = machine.Id,
                SimulationSessionId = session.Id,
                Code = "SPINDLE_OVERLOAD",
                Severity = AlarmSeverity.Critical,
                Message = stopReason,
                Source = "simulator",
                RaisedAt = stopStart,
                ClearedAt = stopStart.AddSeconds(batch.UnplannedDowntime),
                Acknowledged = true
            });
        }

        // OEE snapshots at 40 %, 70 % and 100 % of the order, on the simulator's clock.
        foreach (var fraction in new[] { 0.4, 0.7, 1.0 })
        {
            var stopsSoFar = fraction >= 0.45 ? 1.0 : 0.0;
            var result = OeeCalculator.Calculate(new OeeInput(
                PlannedProductionSeconds: activeSeconds * fraction,
                PlannedDowntimeSeconds: batch.PlannedDowntime * stopsSoFar,
                UnplannedDowntimeSeconds: batch.UnplannedDowntime * stopsSoFar,
                TotalCount: (int)Math.Round(batch.Total * fraction),
                GoodCount: (int)Math.Round(batch.Good * fraction),
                IdealCycleTimeSeconds: machine.IdealCycleTimeSeconds));
            var at = startedAt.AddSeconds(activeSeconds * fraction);

            db.OeeSnapshots.Add(new OeeSnapshot
            {
                MachineId = machine.Id,
                SimulationSessionId = session.Id,
                PeriodStart = startedAt,
                PeriodEnd = at,
                CreatedAt = at,
                PlannedProductionSeconds = result.PlannedProductionSeconds,
                PlannedDowntimeSeconds = result.PlannedDowntimeSeconds,
                UnplannedDowntimeSeconds = result.UnplannedDowntimeSeconds,
                OperatingSeconds = result.OperatingSeconds,
                TotalCount = result.TotalCount,
                GoodCount = result.GoodCount,
                IdealCycleTimeSeconds = result.IdealCycleTimeSeconds,
                Availability = result.Availability,
                Performance = result.Performance,
                Quality = result.Quality,
                Oee = result.Oee
            });
        }

        // Event history (powers the lab monitor and the Explorador MQTT challenge).
        var telemetry = CuttingProcess.Telemetry(machine.Type.ToString(), batch.SpeedPct, 0.1, cutting: true, new Random(machine.Code.Length), batch.FeedPct);
        AddEvent(db, machine, session, MachineEventType.SessionStarted, startedAt, payload: new { targetCount = batch.Total });
        AddEvent(db, machine, session, MachineEventType.StateChanged, startedAt.AddSeconds(1), state: "Running", payload: new { state = "Running" });
        AddEvent(db, machine, session, MachineEventType.Telemetry, startedAt.AddSeconds(3), payload: new
        {
            spindleRpm = telemetry.SpindleRpm,
            temperatureC = telemetry.TemperatureC,
            vibrationMmS = telemetry.VibrationMmS,
            loadPct = telemetry.LoadPct,
            totalCount = 0,
            goodCount = 0,
            partsSinceToolChange = 0
        });
        AddEvent(db, machine, session, MachineEventType.Production, startedAt.AddSeconds(activeSeconds / 3), payload: new
        {
            count = batch.Total / 3,
            scrapCount = 0,
            cycleSeconds = Math.Round(cycle, 2)
        });

        if (batch.UnplannedDowntime > 0)
        {
            AddEvent(db, machine, session, MachineEventType.AlarmRaised, stopStart.AddSeconds(-cycle * 3), payload: new
            {
                code = "TOOL_WEAR",
                severity = "Warning",
                message = "High vibration: possible tool wear",
                source = "condition-monitoring"
            });
            AddEvent(db, machine, session, MachineEventType.DowntimeStarted, stopStart, payload: new { reason = stopReason, category = "Unplanned" });
            AddEvent(db, machine, session, MachineEventType.DowntimeEnded, stopStart.AddSeconds(batch.UnplannedDowntime), payload: new { reason = stopReason });
            AddEvent(db, machine, session, MachineEventType.AlarmCleared, stopStart.AddSeconds(batch.UnplannedDowntime), payload: new { code = "TOOL_WEAR" });
        }

        if (batch.PlannedDowntime > 0)
        {
            AddEvent(db, machine, session, MachineEventType.DowntimeStarted, stopStart, payload: new { reason = "Scheduled preventive maintenance", category = "Planned" });
            AddEvent(db, machine, session, MachineEventType.DowntimeEnded, stopStart.AddSeconds(batch.PlannedDowntime), payload: new { reason = "Scheduled preventive maintenance" });
        }

        AddEvent(db, machine, session, MachineEventType.SessionCompleted, endedAt, payload: new
        {
            reason = "Production target reached",
            totalCount = batch.Total,
            goodCount = batch.Good
        });

        return session;
    }

    private static void AddEvent(
        AppDbContext db,
        Machine machine,
        SimulationSession session,
        MachineEventType type,
        DateTimeOffset occurredAt,
        object payload,
        string? state = null)
    {
        db.MachineEvents.Add(new MachineEvent
        {
            EventId = Guid.NewGuid(),
            MachineId = machine.Id,
            SimulationSessionId = session.Id,
            Type = type,
            State = state,
            PayloadJson = JsonSerializer.Serialize(payload),
            OccurredAt = occurredAt,
            ProcessedAt = occurredAt
        });
    }

    private static async Task SeedChallengesAsync(AppDbContext db, User user, DateTimeOffset now, CancellationToken ct)
    {
        var challenges = await db.Challenges.ToDictionaryAsync(c => c.Slug, ct);

        AddAttempt(db, user, challenges, "first-production", true, 100, now.AddDays(-3).AddMinutes(3), ct);
        AddAttempt(db, user, challenges, "machine-breakdown", true, 100, now.AddDays(-2).AddMinutes(2), ct);

        await db.SaveChangesAsync(ct);
    }

    private static void AddAttempt(
        AppDbContext db,
        User user,
        IReadOnlyDictionary<string, Challenge> challenges,
        string slug,
        bool passed,
        int score,
        DateTimeOffset completedAt,
        CancellationToken ct)
    {
        if (!challenges.TryGetValue(slug, out var challenge))
        {
            return;
        }

        db.ChallengeAttempts.Add(new ChallengeAttempt
        {
            ChallengeId = challenge.Id,
            UserId = user.Id,
            Passed = passed,
            Score = score,
            ResultJson = JsonSerializer.Serialize(new { seeded = true, passed, score }),
            StartedAt = completedAt.AddMinutes(-5),
            CompletedAt = completedAt
        });
    }
}

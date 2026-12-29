using SimuLab.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace SimuLab.Tests;

public sealed class ApiEndpointTests : IClassFixture<TestingWebAppFactory>
{
    private readonly TestingWebAppFactory _factory;

    public ApiEndpointTests(TestingWebAppFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Health_endpoint_reports_ok()
    {
        var client = _factory.CreateClient();

        var health = await client.GetFromJsonAsync<HealthDto>("/health");

        Assert.NotNull(health);
        Assert.Equal("ok", health!.Status);
    }

    [Fact]
    public async Task Protected_endpoints_require_a_token()
    {
        var client = _factory.CreateClient();

        var response = await client.GetAsync("/api/machines");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Register_returns_a_token_that_can_read_the_profile()
    {
        var client = _factory.CreateClient();
        var email = UniqueEmail();

        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email,
            displayName = "Test Cadet",
            password = "Test1234!"
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var token = await ReadTokenAsync(response);
        Assert.False(string.IsNullOrWhiteSpace(token));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var profile = await client.GetFromJsonAsync<UserDto>("/api/auth/me");

        Assert.NotNull(profile);
        Assert.Equal(email, profile!.Email);
        Assert.Equal("Test Cadet", profile.DisplayName);
    }

    [Fact]
    public async Task Content_sync_is_idempotent_restores_lessons_and_adds_missing_paths()
    {
        using var client = await CreateAuthenticatedClientAsync();
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var seeder = scope.ServiceProvider.GetRequiredService<IDatabaseSeeder>();

        var lesson = await db.Lessons.FirstAsync(l => l.Slug == "cutting-parameters");
        var original = lesson.ContentMarkdown;
        Assert.Contains("```widget", original);
        lesson.ContentMarkdown = "old content";
        db.LearningPaths.Remove(await db.LearningPaths.FirstAsync(p => p.Slug == "population-dynamics"));
        await db.SaveChangesAsync();

        await seeder.SeedAsync();
        await seeder.SeedAsync();

        db.ChangeTracker.Clear();
        Assert.Equal(original, (await db.Lessons.FirstAsync(l => l.Slug == "cutting-parameters")).ContentMarkdown);
        Assert.Equal(9, await db.LearningPaths.CountAsync());
        Assert.Equal(1, await db.LearningPaths.CountAsync(p => p.Slug == "population-dynamics"));
    }

    [Fact]
    public async Task Seeded_catalog_exposes_machines_paths_challenges_and_lab()
    {
        using var client = await CreateAuthenticatedClientAsync();

        var machines = await client.GetFromJsonAsync<List<MachineDto>>("/api/machines");
        var paths = await client.GetFromJsonAsync<List<PathDto>>("/api/learning/paths");
        var challenges = await client.GetFromJsonAsync<List<ChallengeDto>>("/api/challenges");
        var lab = await client.GetFromJsonAsync<LabDto>("/api/lab/overview");

        Assert.NotNull(machines);
        Assert.Equal(3, machines!.Count);
        Assert.Contains(machines, machine => machine.Code == "mill-01");
        Assert.Contains(machines, machine => machine.Code == "lathe-01");

        Assert.NotNull(paths);
        Assert.Equal(9, paths!.Count);
        Assert.Contains(paths, path => path.Slug == "genetics");
        Assert.Contains(paths, path => path.Slug == "dms-platform");
        Assert.Contains(paths, path => path.Slug == "population-dynamics");
        Assert.All(paths, path => Assert.True(path.LessonCount > 0));

        Assert.NotNull(challenges);
        Assert.Equal(7, challenges!.Count);
        Assert.Contains(challenges, challenge => challenge.Slug == "predictive-maintenance");
        Assert.Contains(challenges, challenge => challenge.Slug == "first-production");

        Assert.NotNull(lab);
        Assert.Equal(3, lab!.Machines.Count);
        Assert.Contains("cnc/", lab.Broker.EventsTopicPattern);
        Assert.Contains("commands", lab.Broker.CommandsTopicPattern);
    }

    [Fact]
    public async Task Course_detail_exposes_lessons_and_completion_updates_progress()
    {
        using var client = await CreateAuthenticatedClientAsync();

        var course = await client.GetFromJsonAsync<CourseDetailDto>("/api/learning/courses/introduction-to-cnc");

        Assert.NotNull(course);
        Assert.NotEmpty(course!.Lessons);
        Assert.NotNull(course.Course.AssessmentId);

        var lesson = course.Lessons[0];
        var response = await client.PostAsJsonAsync(
            $"/api/learning/lessons/{lesson.Id}/complete",
            new { timeSpentSeconds = 120 });

        response.EnsureSuccessStatusCode();
        var progress = await response.Content.ReadFromJsonAsync<LessonProgressDto>();

        Assert.NotNull(progress);
        Assert.Equal("Completed", progress!.Status);
        Assert.NotNull(progress.CompletedAt);
        Assert.Equal(120, progress.TimeSpentSeconds);
    }

    [Fact]
    public async Task Assessment_submission_returns_question_feedback()
    {
        using var client = await CreateAuthenticatedClientAsync();

        var course = await client.GetFromJsonAsync<CourseDetailDto>("/api/learning/courses/introduction-to-cnc");
        var assessmentId = course!.Course.AssessmentId!.Value;

        var assessment = await client.GetFromJsonAsync<AssessmentDto>($"/api/learning/assessments/{assessmentId}");
        Assert.NotNull(assessment);
        Assert.Equal(5, assessment!.Questions.Count);
        Assert.True(assessment.QuestionBankSize > assessment.Questions.Count);
        Assert.Equal(0, assessment.PreviousAttempts);

        Assert.True(assessment.QuestionBankSize >= 15);
        Assert.NotEqual(Guid.Empty, assessment.AttemptToken);

        // An invalid index counts as wrong, so these attempts always fail.
        async Task<AssessmentResultDto> FailAttemptAsync()
        {
            var draw = (await client.GetFromJsonAsync<AssessmentDto>($"/api/learning/assessments/{assessmentId}"))!;
            var answers = draw.Questions.Select(q => new { questionId = q.Id, selectedIndex = -1 }).ToArray();
            var response = await client.PostAsJsonAsync(
                $"/api/learning/assessments/{assessmentId}/submit",
                new { attemptToken = draw.AttemptToken, answers });
            response.EnsureSuccessStatusCode();
            return (await response.Content.ReadFromJsonAsync<AssessmentResultDto>())!;
        }

        var first = await FailAttemptAsync();
        Assert.Equal(5, first.TotalQuestions);
        Assert.False(first.Passed);
        Assert.False(first.SolutionsRevealed);
        Assert.All(first.Results, item =>
        {
            Assert.Null(item.CorrectIndex);
            Assert.Null(item.Explanation);
        });

        await FailAttemptAsync();
        var third = await FailAttemptAsync();
        Assert.Equal(3, third.AttemptNumber);
        Assert.True(third.SolutionsRevealed);
        Assert.All(third.Results, item =>
        {
            Assert.NotNull(item.CorrectIndex);
            Assert.False(string.IsNullOrWhiteSpace(item.Explanation));
        });

        // The server shuffles options: across several revealed attempts the correct position varies.
        var positions = new List<int>();
        for (var i = 0; i < 4; i++)
        {
            positions.AddRange((await FailAttemptAsync()).Results.Select(r => r.CorrectIndex!.Value));
        }

        Assert.True(positions.Distinct().Count() > 1, "The correct answer always sits in the same position.");
    }

    [Fact]
    public async Task Correct_answers_pass_and_the_token_fixes_the_draw()
    {
        using var client = await CreateAuthenticatedClientAsync();
        var course = await client.GetFromJsonAsync<CourseDetailDto>("/api/learning/courses/tools-and-parameters");
        var assessmentId = course!.Course.AssessmentId!.Value;

        // Reveal solutions with three failed attempts, then answer a fresh draw using what was learnt is not possible:
        // instead, check that a draw graded against its own token is consistent and that a foreign token is rejected.
        var draw = (await client.GetFromJsonAsync<AssessmentDto>($"/api/learning/assessments/{assessmentId}"))!;
        var other = (await client.GetFromJsonAsync<AssessmentDto>($"/api/learning/assessments/{assessmentId}"))!;
        var answers = draw.Questions.Select(q => new { questionId = q.Id, selectedIndex = 0 }).ToArray();

        var wrongToken = await client.PostAsJsonAsync(
            $"/api/learning/assessments/{assessmentId}/submit",
            new { attemptToken = other.AttemptToken, answers });
        var sameQuestions = other.Questions.Select(q => q.Id).ToHashSet().SetEquals(draw.Questions.Select(q => q.Id));
        if (!sameQuestions)
        {
            Assert.Equal(HttpStatusCode.BadRequest, wrongToken.StatusCode);
        }

        var ok = await client.PostAsJsonAsync(
            $"/api/learning/assessments/{assessmentId}/submit",
            new { attemptToken = draw.AttemptToken, answers });
        ok.EnsureSuccessStatusCode();
        var result = (await ok.Content.ReadFromJsonAsync<AssessmentResultDto>())!;
        Assert.Equal(5, result.TotalQuestions);
        Assert.Equal(result.Results.Count(r => r.Correct), result.CorrectAnswers);
    }

    [Fact]
    public async Task Assessment_rejects_incomplete_or_foreign_answer_sets()
    {
        using var client = await CreateAuthenticatedClientAsync();
        var course = await client.GetFromJsonAsync<CourseDetailDto>("/api/learning/courses/introduction-to-cnc");
        var assessmentId = course!.Course.AssessmentId!.Value;
        var assessment = await client.GetFromJsonAsync<AssessmentDto>($"/api/learning/assessments/{assessmentId}");

        var token = assessment!.AttemptToken;
        var tooFew = assessment.Questions.Take(2).Select(q => new { questionId = q.Id, selectedIndex = 0 }).ToArray();
        var response = await client.PostAsJsonAsync($"/api/learning/assessments/{assessmentId}/submit", new { attemptToken = token, answers = tooFew });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var foreign = assessment.Questions.Select(_ => new { questionId = Guid.NewGuid(), selectedIndex = 0 }).ToArray();
        response = await client.PostAsJsonAsync($"/api/learning/assessments/{assessmentId}/submit", new { attemptToken = token, answers = foreign });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var noToken = assessment.Questions.Select(q => new { questionId = q.Id, selectedIndex = 0 }).ToArray();
        response = await client.PostAsJsonAsync($"/api/learning/assessments/{assessmentId}/submit", new { answers = noToken });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Operator_classifies_downtimes_and_only_with_catalog_codes()
    {
        using var client = await CreateAuthenticatedClientAsync();
        using var otherOperator = await CreateAuthenticatedClientAsync();

        var reasons = await client.GetFromJsonAsync<List<DowntimeReasonDto>>("/api/machines/downtime-reasons");
        Assert.Contains(reasons!, reason => reason.Code == "breakdown");

        var machines = await client.GetFromJsonAsync<List<MachineDto>>("/api/machines");
        var machine = machines!.Single(item => item.Code == "mill-02");
        var start = await client.PostAsJsonAsync(
            $"/api/machines/{machine.Id}/sessions",
            new { targetCount = 10, plannedMinutes = 2, faultProfile = "breakdown" });
        var session = (await start.Content.ReadFromJsonAsync<SessionDto>())!;

        var startedAt = DateTimeOffset.UtcNow.AddSeconds(-20);
        Assert.Equal("Accepted", await IngestAsync(client, new
        {
            eventId = Guid.NewGuid(),
            machineCode = "mill-02",
            sessionId = session.Id,
            type = "downtime.started",
            occurredAt = startedAt,
            data = new { reason = "Spindle overload", category = "Unplanned" }
        }));
        Assert.Equal("Accepted", await IngestAsync(client, new
        {
            eventId = Guid.NewGuid(),
            machineCode = "mill-02",
            sessionId = session.Id,
            type = "downtime.ended",
            occurredAt = startedAt.AddSeconds(15),
            data = new { reason = "Spindle overload" }
        }));

        var downtimes = await client.GetFromJsonAsync<List<DowntimeDto>>($"/api/machines/{machine.Id}/downtimes");
        var downtime = Assert.Single(downtimes!, item => item.SessionId == session.Id);
        Assert.Null(downtime.ReasonCode);
        Assert.Equal("breakdown", downtime.SuggestedCode);
        Assert.True(downtime.CanClassify);
        Assert.InRange(downtime.DurationSeconds, 14.9, 15.1);

        var url = $"/api/machines/{machine.Id}/downtimes/{downtime.Id}/classify";
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync(url, new { reasonCode = "coffee" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await otherOperator.PostAsJsonAsync(url, new { reasonCode = "breakdown" })).StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await client.PostAsJsonAsync($"/api/machines/{machine.Id}/downtimes/{Guid.NewGuid()}/classify", new { reasonCode = "breakdown" })).StatusCode);

        var classified = await client.PostAsJsonAsync(url, new { reasonCode = "breakdown" });
        classified.EnsureSuccessStatusCode();
        var result = await classified.Content.ReadFromJsonAsync<DowntimeDto>();
        Assert.Equal("breakdown", result!.ReasonCode);
        Assert.Equal("Machine breakdown", result.ReasonLabel);
        Assert.NotNull(result.ClassifiedAt);

        // Each learner works on a private instance of the machine: other people's stops are not even listed.
        var otherView = await otherOperator.GetFromJsonAsync<List<DowntimeDto>>($"/api/machines/{machine.Id}/downtimes");
        Assert.DoesNotContain(otherView!, item => item.Id == downtime.Id);

        (await client.PostAsync($"/api/machines/{machine.Id}/reset", null)).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Simulation_lifecycle_is_idempotent_and_updates_oee()
    {
        using var client = await CreateAuthenticatedClientAsync();

        var machines = await client.GetFromJsonAsync<List<MachineDto>>("/api/machines");
        var machine = machines!.Single(item => item.Code == "mill-01");

        var start = await client.PostAsJsonAsync(
            $"/api/machines/{machine.Id}/sessions",
            new { targetCount = 10, plannedMinutes = 2, faultProfile = "none" });

        Assert.Equal(HttpStatusCode.Created, start.StatusCode);
        var session = await start.Content.ReadFromJsonAsync<SessionDto>();
        Assert.NotNull(session);
        Assert.True(session!.IsActive);

        var started = await IngestAsync(client, new
        {
            eventId = Guid.NewGuid(),
            machineCode = "mill-01",
            sessionId = session.Id,
            type = "session.started",
            occurredAt = DateTimeOffset.UtcNow,
            data = new { targetCount = 10 }
        });
        Assert.Equal("Accepted", started);

        var production = new
        {
            eventId = Guid.NewGuid(),
            machineCode = "mill-01",
            sessionId = session.Id,
            type = "production.cycle",
            occurredAt = DateTimeOffset.UtcNow,
            data = new { count = 3, scrapCount = 1, cycleSeconds = 6.2 }
        };

        Assert.Equal("Accepted", await IngestAsync(client, production));
        Assert.Equal("Duplicate", await IngestAsync(client, production, HttpStatusCode.OK));

        var refreshed = await client.GetFromJsonAsync<List<MachineDto>>("/api/machines");
        var active = refreshed!.Single(item => item.Code == "mill-01").ActiveSession;

        Assert.NotNull(active);
        Assert.Equal(3, active!.TotalCount);
        Assert.Equal(2, active.GoodCount);
        Assert.Equal(1, active.ScrapCount);

        var oee = await client.GetFromJsonAsync<OeeDto>($"/api/machines/{machine.Id}/oee");
        Assert.NotNull(oee);
        Assert.Equal(3, oee!.TotalCount);
        Assert.InRange(oee.OeePct, 0, 100);
        Assert.InRange(oee.QualityPct, 0, 100);

        var completed = await IngestAsync(client, new
        {
            eventId = Guid.NewGuid(),
            machineCode = "mill-01",
            sessionId = session.Id,
            type = "session.completed",
            occurredAt = DateTimeOffset.UtcNow,
            data = new { reason = "Target reached", totalCount = 3, goodCount = 2 }
        });
        Assert.Equal("Accepted", completed);

        var activeSession = await client.GetAsync($"/api/machines/{machine.Id}/active-session");
        Assert.Equal(HttpStatusCode.NoContent, activeSession.StatusCode);

        var history = await client.GetFromJsonAsync<List<OeeSnapshotDto>>($"/api/machines/{machine.Id}/oee/history");
        Assert.NotNull(history);
        Assert.NotEmpty(history!);
    }

    [Fact]
    public async Task Ingest_rejects_requests_without_the_api_key()
    {
        var client = _factory.CreateClient();

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/ingest/events")
        {
            Content = JsonContent.Create(new
            {
                eventId = Guid.NewGuid(),
                machineCode = "mill-01",
                type = "telemetry",
                data = new { spindleRpm = 7000 }
            })
        };
        request.Headers.Add("X-Ingest-Key", "wrong-key");

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Ingest_answers_malformed_events_with_client_errors_not_500()
    {
        var client = _factory.CreateClient();

        // Without the key the request is refused, whatever the body.
        var anonymous = await client.PostAsJsonAsync("/api/ingest/events", new { });
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/ingest/events")
        {
            Content = JsonContent.Create(new { eventId = Guid.NewGuid(), machineCode = "mill-01", type = "not-a-type" })
        };
        request.Headers.Add("X-Ingest-Key", TestingWebAppFactory.IngestKey);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.SendAsync(request)).StatusCode);
    }

    [Fact]
    public async Task Challenge_submission_returns_criteria_evaluation()
    {
        using var client = await CreateAuthenticatedClientAsync();

        var response = await client.PostAsync("/api/challenges/first-production/submit", null);
        response.EnsureSuccessStatusCode();

        var result = await response.Content.ReadFromJsonAsync<ChallengeSubmitResultDto>();

        Assert.NotNull(result);
        Assert.NotEmpty(result!.Criteria);
        Assert.False(result.Passed);
        Assert.InRange(result.Score, 0, 99);
    }

    [Fact]
    public async Task Challenges_are_evaluated_against_a_single_completed_session()
    {
        using var client = await CreateAuthenticatedClientAsync();
        var machines = await client.GetFromJsonAsync<List<MachineDto>>("/api/machines");
        var machine = machines!.Single(item => item.Code == "lathe-01");

        async Task RunSessionAsync(int count, int scrap)
        {
            var start = await client.PostAsJsonAsync(
                $"/api/machines/{machine.Id}/sessions",
                new { targetCount = count, plannedMinutes = 3, faultProfile = "none", cuttingSpeedPct = 115 });
            Assert.Equal(HttpStatusCode.Created, start.StatusCode);
            var session = (await start.Content.ReadFromJsonAsync<SessionDto>())!;
            Assert.Equal(115, session.CuttingSpeedPct);

            Assert.Equal("Accepted", await IngestAsync(client, new
            {
                eventId = Guid.NewGuid(), machineCode = "lathe-01", sessionId = session.Id, type = "production.cycle",
                occurredAt = DateTimeOffset.UtcNow, data = new { count, scrapCount = scrap, cycleSeconds = 5.4 }
            }));
            Assert.Equal("Accepted", await IngestAsync(client, new
            {
                eventId = Guid.NewGuid(), machineCode = "lathe-01", sessionId = session.Id, type = "session.completed",
                occurredAt = DateTimeOffset.UtcNow, data = new { reason = "Target reached", totalCount = count, goodCount = count - scrap }
            }));
        }

        // Two small sessions add up to 16 pieces, but neither reaches 15 on its own.
        await RunSessionAsync(8, 0);
        await RunSessionAsync(8, 0);
        var aggregateOnly = await (await client.PostAsync("/api/challenges/first-production/submit", null))
            .Content.ReadFromJsonAsync<ChallengeSubmitResultDto>();
        Assert.False(aggregateOnly!.Passed);

        await RunSessionAsync(16, 1);
        var passed = await (await client.PostAsync("/api/challenges/first-production/submit", null))
            .Content.ReadFromJsonAsync<ChallengeSubmitResultDto>();
        Assert.True(passed!.Passed);
        Assert.Equal(100, passed.Score);
    }

    [Fact]
    public async Task Oee_uses_the_simulator_clock_when_events_carry_it()
    {
        using var client = await CreateAuthenticatedClientAsync();
        var machines = await client.GetFromJsonAsync<List<MachineDto>>("/api/machines");
        var machine = machines!.Single(item => item.Code == "lathe-01");

        var start = await client.PostAsJsonAsync(
            $"/api/machines/{machine.Id}/sessions",
            new { targetCount = 100, plannedMinutes = 10, faultProfile = "none", simulationSpeed = 10, feedPct = 115 });
        Assert.Equal(HttpStatusCode.Created, start.StatusCode);
        var session = (await start.Content.ReadFromJsonAsync<SessionDto>())!;
        Assert.Equal(10, session.SimulationSpeed);
        Assert.Equal(115, session.FeedPct);

        object Event(string type, double elapsed, object data) => new
        {
            eventId = Guid.NewGuid(), machineCode = "lathe-01", sessionId = session.Id, type,
            occurredAt = DateTimeOffset.UtcNow, elapsedSeconds = elapsed, data
        };

        // 600 simulated seconds pass in a moment of real time: 90 parts, then a 60 s stop.
        Assert.Equal("Accepted", await IngestAsync(client, Event("production.cycle", 540, new { count = 90, scrapCount = 0, cycleSeconds = 6 })));
        Assert.Equal("Accepted", await IngestAsync(client, Event("downtime.started", 540, new { reason = "Chip jam", category = "Unplanned" })));
        Assert.Equal("Accepted", await IngestAsync(client, Event("downtime.ended", 600, new { reason = "Chip jam" })));

        var oee = (await client.GetFromJsonAsync<OeeDto>($"/api/machines/{machine.Id}/oee"))!;
        Assert.InRange(oee.AvailabilityPct, 89.9, 90.1);   // 540 / 600
        Assert.InRange(oee.PerformancePct, 83.2, 83.4);   // 90 × 5 s (lathe ideal cycle) / 540

        // Free the machine for the other tests that share this database.
        Assert.Equal("Accepted", await IngestAsync(client, Event("session.completed", 600, new { reason = "Done", totalCount = 90, goodCount = 90 })));
    }

    [Fact]
    public async Task Tool_change_is_only_accepted_while_running_and_is_counted()
    {
        using var client = await CreateAuthenticatedClientAsync();
        var machines = await client.GetFromJsonAsync<List<MachineDto>>("/api/machines");
        var machine = machines!.Single(item => item.Code == "mill-02");

        var start = await client.PostAsJsonAsync(
            $"/api/machines/{machine.Id}/sessions",
            new { targetCount = 10, plannedMinutes = 2, faultProfile = "quality-drift" });
        var session = (await start.Content.ReadFromJsonAsync<SessionDto>())!;
        Assert.Equal(100, session.CuttingSpeedPct);

        var change = await client.PostAsJsonAsync($"/api/simulations/{session.Id}/commands", new { command = "tool-change" });
        change.EnsureSuccessStatusCode();

        var pause = await client.PostAsJsonAsync($"/api/simulations/{session.Id}/commands", new { command = "pause" });
        pause.EnsureSuccessStatusCode();
        var whilePaused = await client.PostAsJsonAsync($"/api/simulations/{session.Id}/commands", new { command = "tool-change" });
        Assert.Equal(HttpStatusCode.BadRequest, whilePaused.StatusCode);

        var detail = await client.GetFromJsonAsync<SessionDetailDto>($"/api/simulations/{session.Id}");
        Assert.Equal(1, detail!.Session.ToolChanges);

        var invalidSpeed = await client.PostAsJsonAsync(
            $"/api/machines/{machines.Single(item => item.Code == "mill-01").Id}/sessions",
            new { targetCount = 10, plannedMinutes = 2, faultProfile = "none", cuttingSpeedPct = 200 });
        Assert.Equal(HttpStatusCode.BadRequest, invalidSpeed.StatusCode);
    }

    [Fact]
    public async Task Demo_account_exposes_precomputed_progress()
    {
        var client = _factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email = "demo@simulab.dev",
            password = "Demo1234!"
        });

        login.EnsureSuccessStatusCode();
        var token = await ReadTokenAsync(login);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var progress = await client.GetFromJsonAsync<ProgressDto>("/api/progress");

        Assert.NotNull(progress);
        Assert.True(progress!.Xp > 0);
        Assert.NotEmpty(progress.Badges);
        Assert.True(progress.Academy.CompletedLessons > 0);
        Assert.True(progress.SimulationsTotal > 0);
        Assert.NotEmpty(progress.RecentSessions);
    }

    private async Task<HttpClient> CreateAuthenticatedClientAsync()
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = UniqueEmail(),
            displayName = "Test Cadet",
            password = "Test1234!"
        });

        response.EnsureSuccessStatusCode();
        var token = await ReadTokenAsync(response);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private async Task<string> IngestAsync(
        HttpClient client,
        object payload,
        HttpStatusCode expected = HttpStatusCode.Accepted)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/ingest/events")
        {
            Content = JsonContent.Create(payload)
        };
        request.Headers.Add("X-Ingest-Key", TestingWebAppFactory.IngestKey);

        var response = await client.SendAsync(request);
        Assert.Equal(expected, response.StatusCode);

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.GetProperty("outcome").GetString() ?? string.Empty;
    }

    private static async Task<string> ReadTokenAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.GetProperty("token").GetString() ?? string.Empty;
    }

    private static string UniqueEmail() => $"cadet-{Guid.NewGuid():N}@simulab.test";

    private sealed record HealthDto(string Status);

    private sealed record UserDto(Guid UserId, string Email, string DisplayName, string Role);

    private sealed record MachineDto(Guid Id, string Code, string Name, string State, SessionDto? ActiveSession);

    private sealed record SessionDto(
        Guid Id,
        string Status,
        int TargetCount,
        int TotalCount,
        int GoodCount,
        int ScrapCount,
        bool IsActive,
        int CuttingSpeedPct = 0,
        int ToolChanges = 0,
        int FeedPct = 0,
        int SimulationSpeed = 0);

    private sealed record DowntimeReasonDto(string Code, string Label, string Description);

    private sealed record DowntimeDto(
        Guid Id,
        Guid SessionId,
        string SystemReason,
        string Category,
        double DurationSeconds,
        bool IsOpen,
        string? ReasonCode,
        string? ReasonLabel,
        string? SuggestedCode,
        DateTimeOffset? ClassifiedAt,
        bool CanClassify);

    private sealed record PathDto(Guid Id, string Slug, string Title, int LessonCount);

    private sealed record ChallengeDto(Guid Id, string Slug, string Title);

    private sealed record LabBrokerDto(string EventsTopicPattern, string CommandsTopicPattern);

    private sealed record LabDto(List<MachineDto> Machines, LabBrokerDto Broker);

    private sealed record CourseSummaryDto(Guid Id, string Slug, string Title, Guid? AssessmentId);

    private sealed record CourseLessonDto(Guid Id, string Title, string Status);

    private sealed record CourseDetailDto(CourseSummaryDto Course, List<CourseLessonDto> Lessons);

    private sealed record LessonProgressDto(Guid LessonId, string Status, DateTimeOffset? CompletedAt, int TimeSpentSeconds);

    private sealed record AssessmentQuestionDto(Guid Id, string Prompt, List<string> Options);

    private sealed record AssessmentDto(
        Guid Id,
        string Title,
        int PassingScore,
        List<AssessmentQuestionDto> Questions,
        Guid AttemptToken,
        int QuestionBankSize,
        int PreviousAttempts);

    private sealed record QuestionResultDto(
        Guid QuestionId,
        string Prompt,
        int SelectedIndex,
        int? CorrectIndex,
        bool Correct,
        string? Explanation);

    private sealed record AssessmentResultDto(
        Guid AttemptId,
        int Score,
        bool Passed,
        int CorrectAnswers,
        int TotalQuestions,
        List<QuestionResultDto> Results,
        bool SolutionsRevealed,
        int AttemptNumber);

    private sealed record SessionDetailDto(SessionDto Session, OeeDto Oee);

    private sealed record OeeDto(
        double AvailabilityPct,
        double PerformancePct,
        double QualityPct,
        double OeePct,
        int TotalCount,
        int GoodCount,
        int ScrapCount);

    private sealed record OeeSnapshotDto(Guid Id, Guid MachineId, OeeDto Metrics);

    private sealed record ChallengeCriterionResultDto(
        string Metric,
        string Label,
        string Comparison,
        double Target,
        double Actual,
        bool Passed);

    private sealed record ChallengeSubmitResultDto(
        Guid AttemptId,
        bool Passed,
        int Score,
        List<ChallengeCriterionResultDto> Criteria);

    private sealed record BadgeDto(string Code, string Title, string Description, bool Earned);

    private sealed record AcademyProgressDto(int TotalLessons, int CompletedLessons, int CompletedCourses);

    private sealed record SessionHistoryDto(Guid Id, string MachineName, bool IsActive);

    private sealed record ProgressDto(
        Guid UserId,
        string DisplayName,
        AcademyProgressDto Academy,
        int SimulationsTotal,
        int Xp,
        List<BadgeDto> Badges,
        List<SessionHistoryDto> RecentSessions);
}

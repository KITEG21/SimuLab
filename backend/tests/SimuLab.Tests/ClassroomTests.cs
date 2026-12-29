using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using SimuLab.Infrastructure.Services;

namespace SimuLab.Tests;

/// <summary>Several learners at once, server-graded exercises and the authentication rate limit.</summary>
public sealed class ClassroomTests : IClassFixture<TestingWebAppFactory>
{
    private readonly TestingWebAppFactory _factory;

    public ClassroomTests(TestingWebAppFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Two_learners_can_run_the_same_machine_at_the_same_time_and_only_see_their_own_batch()
    {
        using var ana = await RegisterAsync();
        using var ben = await RegisterAsync();
        var lathe = (await ana.GetFromJsonAsync<List<MachineDto>>("/api/machines"))!.Single(m => m.Code == "lathe-01");

        var anaStart = await ana.PostAsJsonAsync($"/api/machines/{lathe.Id}/sessions", new { targetCount = 10, plannedMinutes = 3, faultProfile = "none" });
        var benStart = await ben.PostAsJsonAsync($"/api/machines/{lathe.Id}/sessions", new { targetCount = 12, plannedMinutes = 3, faultProfile = "none" });
        Assert.Equal(HttpStatusCode.Created, anaStart.StatusCode);
        Assert.Equal(HttpStatusCode.Created, benStart.StatusCode);

        // The same learner still cannot run two batches on one machine.
        var again = await ana.PostAsJsonAsync($"/api/machines/{lathe.Id}/sessions", new { targetCount = 10, plannedMinutes = 3, faultProfile = "none" });
        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);

        var anaSession = (await anaStart.Content.ReadFromJsonAsync<SessionDto>())!;
        var benSession = (await benStart.Content.ReadFromJsonAsync<SessionDto>())!;
        var anaView = (await ana.GetFromJsonAsync<MachineDto>($"/api/machines/{lathe.Id}"))!;
        var benView = (await ben.GetFromJsonAsync<MachineDto>($"/api/machines/{lathe.Id}"))!;
        Assert.Equal(anaSession.Id, anaView.ActiveSession!.Id);
        Assert.Equal(benSession.Id, benView.ActiveSession!.Id);

        // Stopping one batch leaves the other running.
        (await ana.PostAsJsonAsync($"/api/simulations/{anaSession.Id}/commands", new { command = "stop" })).EnsureSuccessStatusCode();
        Assert.Null((await ana.GetFromJsonAsync<MachineDto>($"/api/machines/{lathe.Id}"))!.ActiveSession);
        Assert.Equal(benSession.Id, (await ben.GetFromJsonAsync<MachineDto>($"/api/machines/{lathe.Id}"))!.ActiveSession!.Id);
        (await ben.PostAsJsonAsync($"/api/simulations/{benSession.Id}/commands", new { command = "stop" })).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Lesson_answers_stay_on_the_server_and_completion_requires_the_exercises()
    {
        using var client = await RegisterAsync();
        var course = (await client.GetFromJsonAsync<CourseDetailDto>("/api/learning/courses/tools-and-parameters"))!;
        var lessonId = course.Lessons.Single(l => l.Slug == "cutting-parameters").Id;
        var lesson = (await client.GetFromJsonAsync<LessonDto>($"/api/learning/lessons/{lessonId}"))!;

        Assert.NotEmpty(lesson.TaskKeys);
        Assert.DoesNotContain("answer:", lesson.ContentMarkdown);
        Assert.DoesNotContain("solution:", lesson.ContentMarkdown);
        Assert.Contains($"id: {lesson.TaskKeys[0]}", lesson.ContentMarkdown);

        var blocked = await client.PostAsJsonAsync($"/api/learning/lessons/{lessonId}/complete", new { timeSpentSeconds = 300 });
        Assert.Equal(HttpStatusCode.BadRequest, blocked.StatusCode);

        // First exercise: rpm for Ø12 mm at 150 m/min (3979). Wrong twice reveals the solution.
        var first = lesson.TaskKeys[0];
        var wrong = await CheckAsync(client, lessonId, first, "3000");
        Assert.False(wrong.Correct);
        Assert.Null(wrong.Solution);
        wrong = await CheckAsync(client, lessonId, first, "3100");
        Assert.NotNull(wrong.Solution);
        var right = await CheckAsync(client, lessonId, first, "3979");
        Assert.True(right.Correct);

        // Solve the rest with the answers the server knows.
        var source = new Infrastructure.Persistence.ContentLoader(Infrastructure.Persistence.ContentLoader.ResolveRoot(null)).LoadPaths()
            .SelectMany(p => p.Courses).SelectMany(c => c.Lessons).Single(l => l.Slug == "cutting-parameters");
        foreach (var task in LessonTasks.Parse(source.ContentMarkdown).Tasks.Skip(1))
        {
            var answer = task.Answer?.ToString(System.Globalization.CultureInfo.InvariantCulture);
            Assert.True((await CheckAsync(client, lessonId, task.Key, answer)).Correct, task.Key);
        }

        var reloaded = (await client.GetFromJsonAsync<LessonDto>($"/api/learning/lessons/{lessonId}"))!;
        Assert.Equal(reloaded.TaskKeys.Count, reloaded.SolvedTasks.Count);
        (await client.PostAsJsonAsync($"/api/learning/lessons/{lessonId}/complete", new { timeSpentSeconds = 300 })).EnsureSuccessStatusCode();
    }

    [Fact]
    public void Exercise_blocks_are_sanitized_with_stable_keys()
    {
        const string markdown = "Text\n\n```widget\nexercise\nquestion: 2 + 2?\nanswer: 4\ntolerance: 0\nunit: u\nhint: add\nsolution: 4\n```\n\n```widget\ngcode-viewer\n@objective no-warnings\nG00 X0\n```\n";
        var (sanitized, tasks) = LessonTasks.Parse(markdown);

        Assert.Equal(new[] { "t1", "t2" }, tasks.Select(t => t.Key));
        Assert.Equal(LessonTaskKind.GcodeObjective, tasks[1].Kind);
        Assert.DoesNotMatch(new Regex("answer|solution"), sanitized);
        Assert.Contains("id: t1", sanitized);
        Assert.Contains("@id t2", sanitized);
        Assert.True(LessonTasks.IsCorrect(tasks[0], "4"));
        Assert.True(LessonTasks.IsCorrect(tasks[0], " 4,0 "));
        Assert.False(LessonTasks.IsCorrect(tasks[0], "5"));
    }

    [Fact]
    public async Task Only_instructors_see_the_class_and_never_other_instructors()
    {
        using var student = await RegisterAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await student.GetAsync("/api/class/students")).StatusCode);

        var instructor = _factory.CreateClient();
        var login = await instructor.PostAsJsonAsync("/api/auth/login", new { email = "profesor@simulab.dev", password = "Profe1234!" });
        login.EnsureSuccessStatusCode();
        var auth = (await login.Content.ReadFromJsonAsync<AuthDto>())!;
        instructor.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);

        var students = (await instructor.GetFromJsonAsync<List<ClassStudentDto>>("/api/class/students"))!;
        Assert.Contains(students, s => s.Email == "demo@simulab.dev");
        Assert.DoesNotContain(students, s => s.Email == "profesor@simulab.dev");

        var demo = students.Single(s => s.Email == "demo@simulab.dev");
        Assert.True(demo.SessionsCompleted >= 3);
        var progress = await instructor.GetAsync($"/api/class/students/{demo.Id}/progress");
        progress.EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NotFound, (await instructor.GetAsync($"/api/class/students/{Guid.NewGuid()}/progress")).StatusCode);
    }

    private async Task<LessonTaskCheckDto> CheckAsync(HttpClient client, Guid lessonId, string key, string? answer)
    {
        var response = await client.PostAsJsonAsync($"/api/learning/lessons/{lessonId}/tasks/{key}/check", new { answer });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<LessonTaskCheckDto>())!;
    }

    private async Task<HttpClient> RegisterAsync()
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = $"aula-{Guid.NewGuid():N}@test.dev",
            displayName = "Test Student",
            password = "Prueba1234!"
        });
        response.EnsureSuccessStatusCode();
        var auth = (await response.Content.ReadFromJsonAsync<AuthDto>())!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);
        return client;
    }

    private sealed record AuthDto(string Token);
    private sealed record ClassStudentDto(Guid Id, string Email, int SessionsCompleted);
    private sealed record SessionDto(Guid Id);
    private sealed record MachineDto(Guid Id, string Code, SessionDto? ActiveSession);
    private sealed record CourseLessonDto(Guid Id, string Slug);
    private sealed record CourseDetailDto(List<CourseLessonDto> Lessons);
    private sealed record LessonDto(Guid Id, string ContentMarkdown, List<string> TaskKeys, List<string> SolvedTasks);
    private sealed record LessonTaskCheckDto(string TaskKey, bool Correct, int Attempts, string? Solution, int PendingTasks);
}

/// <summary>A host with the production rate limit, to check that brute force is throttled.</summary>
public sealed class RateLimitTests
{
    [Fact]
    public async Task Login_is_throttled_after_too_many_attempts()
    {
        await using var factory = new TestingWebAppFactory(authPermitLimit: 3);
        var client = factory.CreateClient();

        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 5; i++)
        {
            var response = await client.PostAsJsonAsync("/api/auth/login", new { email = "nobody@test.dev", password = "wrong-password" });
            statuses.Add(response.StatusCode);
        }

        Assert.Equal(3, statuses.Count(s => s == HttpStatusCode.Unauthorized));
        Assert.Equal(2, statuses.Count(s => s == HttpStatusCode.TooManyRequests));
    }

    [Fact]
    public async Task Behind_a_proxy_each_client_ip_has_its_own_limit()
    {
        await using var factory = new TestingWebAppFactory(authPermitLimit: 2, behindProxy: true);
        var client = factory.CreateClient();

        async Task<HttpStatusCode> LoginFrom(string ip)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
            {
                Content = JsonContent.Create(new { email = "nobody@test.dev", password = "wrong-password" })
            };
            request.Headers.Add("X-Forwarded-For", ip);
            return (await client.SendAsync(request)).StatusCode;
        }

        Assert.Equal(HttpStatusCode.Unauthorized, await LoginFrom("203.0.113.10"));
        Assert.Equal(HttpStatusCode.Unauthorized, await LoginFrom("203.0.113.10"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await LoginFrom("203.0.113.10"));

        // Another visitor behind the same proxy is not blocked by the first one.
        Assert.Equal(HttpStatusCode.Unauthorized, await LoginFrom("198.51.100.7"));
    }
}

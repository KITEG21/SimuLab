using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using CncAcademy.Domain.Learning;
using CncAcademy.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace CncAcademy.Tests;

/// <summary>The final exam of a path opens only after every course test of the path is passed.</summary>
public sealed class FinalExamTests : IClassFixture<TestingWebAppFactory>
{
    private readonly TestingWebAppFactory _factory;

    public FinalExamTests(TestingWebAppFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Final_exam_is_locked_until_the_course_tests_are_passed()
    {
        var email = $"examen-{Guid.NewGuid():N}@test.dev";
        using var client = await RegisterAsync(email);

        var path = (await client.GetFromJsonAsync<PathDto>("/api/learning/paths/cnc-fundamentals"))!;
        var exam = path.FinalExam!;
        Assert.True(exam.Locked);
        Assert.Equal(3, exam.PendingCourses.Count);
        Assert.Equal(12, exam.QuestionsPerAttempt);

        var locked = (await client.GetFromJsonAsync<AssessmentDto>($"/api/learning/assessments/{exam.Id}"))!;
        Assert.True(locked.IsFinalExam);
        Assert.True(locked.Locked);
        Assert.Empty(locked.Questions);
        Assert.Equal("cnc-fundamentals", locked.PathSlug);

        var refused = await client.PostAsJsonAsync($"/api/learning/assessments/{exam.Id}/submit", new { attemptToken = Guid.NewGuid(), answers = Array.Empty<object>() });
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);

        // Pass the three course tests directly in the database.
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var userId = (await db.Users.SingleAsync(u => u.Email == email)).Id;
            var tests = await db.Courses
                .Where(c => c.LearningPath.Slug == "cnc-fundamentals" && c.Assessment != null)
                .Select(c => c.Assessment!.Id)
                .ToListAsync();
            db.AssessmentAttempts.AddRange(tests.Select(id => new AssessmentAttempt { UserId = userId, AssessmentId = id, Score = 100, Passed = true }));
            await db.SaveChangesAsync();
        }

        var open = (await client.GetFromJsonAsync<AssessmentDto>($"/api/learning/assessments/{exam.Id}"))!;
        Assert.False(open.Locked);
        Assert.Equal(12, open.Questions.Count);
        Assert.True(open.QuestionBankSize >= 24);

        var answers = open.Questions.Select(q => new { questionId = q.Id, selectedIndex = 0 }).ToList();
        var submitted = await client.PostAsJsonAsync($"/api/learning/assessments/{exam.Id}/submit", new { attemptToken = open.AttemptToken, answers });
        submitted.EnsureSuccessStatusCode();
        var result = (await submitted.Content.ReadFromJsonAsync<ResultDto>())!;
        Assert.Equal(12, result.TotalQuestions);

        var after = (await client.GetFromJsonAsync<PathDto>("/api/learning/paths/cnc-fundamentals"))!;
        Assert.False(after.FinalExam!.Locked);
        Assert.Equal(result.Score, after.FinalExam.BestScore);
    }

    [Fact]
    public async Task Paths_with_a_single_course_have_no_final_exam()
    {
        using var client = await RegisterAsync($"examen-{Guid.NewGuid():N}@test.dev");
        var path = (await client.GetFromJsonAsync<PathDto>("/api/learning/paths/industrial-automation"))!;
        Assert.Null(path.FinalExam);
    }

    private async Task<HttpClient> RegisterAsync(string email)
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/register", new { email, displayName = "Alumno de examen", password = "Prueba1234!" });
        response.EnsureSuccessStatusCode();
        var auth = (await response.Content.ReadFromJsonAsync<AuthDto>())!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);
        return client;
    }

    private sealed record AuthDto(string Token);
    private sealed record PathExamDto(Guid Id, int QuestionsPerAttempt, bool Locked, List<string> PendingCourses, bool Passed, int? BestScore);
    private sealed record PathDto(string Slug, PathExamDto? FinalExam);
    private sealed record QuestionDto(Guid Id);
    private sealed record AssessmentDto(Guid Id, string PathSlug, bool IsFinalExam, bool Locked, List<QuestionDto> Questions, Guid AttemptToken, int QuestionBankSize);
    private sealed record ResultDto(int Score, int TotalQuestions);
}

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using SimuLab.Infrastructure.Persistence;
using SimuLab.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace SimuLab.Tests;

/// <summary>Per-visitor demo accounts, account deletion and the guest cleanup.</summary>
public sealed class AccountTests : IClassFixture<TestingWebAppFactory>
{
    private readonly TestingWebAppFactory _factory;

    public AccountTests(TestingWebAppFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Each_visitor_gets_a_private_demo_account_with_sample_activity()
    {
        var (first, firstAuth) = await StartDemoAsync();
        var (second, secondAuth) = await StartDemoAsync();

        Assert.NotEqual(firstAuth.UserId, secondAuth.UserId);
        Assert.EndsWith("@" + DemoActivitySeeder.GuestEmailDomain, firstAuth.Email);
        Assert.Equal("Student", firstAuth.Role);

        var progress = (await first.GetFromJsonAsync<ProgressDto>("/api/progress"))!;
        Assert.True(progress.SimulationsCompleted >= 3);
        Assert.True(progress.Academy.CompletedLessons > 0);

        // Two visitors can run a batch on the same machine: they no longer share one account.
        var mill = (await first.GetFromJsonAsync<List<MachineDto>>("/api/machines"))!.Single(m => m.Code == "mill-01");
        var start = new { targetCount = 10, plannedMinutes = 3, faultProfile = "none" };
        Assert.Equal(HttpStatusCode.Created, (await first.PostAsJsonAsync($"/api/machines/{mill.Id}/sessions", start)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await second.PostAsJsonAsync($"/api/machines/{mill.Id}/sessions", start)).StatusCode);
    }

    [Fact]
    public async Task Guests_are_not_listed_in_the_class_view()
    {
        var (_, guest) = await StartDemoAsync();

        var instructor = _factory.CreateClient();
        var login = await instructor.PostAsJsonAsync("/api/auth/login", new { email = DemoActivitySeeder.InstructorEmail, password = DemoActivitySeeder.InstructorPassword });
        login.EnsureSuccessStatusCode();
        instructor.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", (await login.Content.ReadFromJsonAsync<AuthDto>())!.Token);

        var students = (await instructor.GetFromJsonAsync<List<ClassStudentDto>>("/api/class/students"))!;
        Assert.DoesNotContain(students, s => s.Id == guest.UserId);
    }

    [Fact]
    public async Task Deleting_an_account_removes_the_user_and_its_activity()
    {
        var (client, auth) = await StartDemoAsync();

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/auth/me")).StatusCode);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.False(await db.Users.AnyAsync(u => u.Id == auth.UserId));
        Assert.False(await db.SimulationSessions.AnyAsync(s => s.UserId == auth.UserId));
        Assert.False(await db.LessonProgresses.AnyAsync(p => p.UserId == auth.UserId));
        Assert.False(await db.ChallengeAttempts.AnyAsync(a => a.UserId == auth.UserId));
    }

    [Fact]
    public async Task Expired_guests_are_cleaned_up_and_recent_ones_are_kept()
    {
        var (_, expired) = await StartDemoAsync();
        var (_, recent) = await StartDemoAsync();

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var user = await db.Users.SingleAsync(u => u.Id == expired.UserId);
            user.CreatedAt = DateTimeOffset.UtcNow.AddDays(-2);
            await db.SaveChangesAsync();
        }

        using (var scope = _factory.Services.CreateScope())
        {
            await scope.ServiceProvider.GetRequiredService<IAccountService>().DeleteExpiredGuestsAsync();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            Assert.False(await db.Users.AnyAsync(u => u.Id == expired.UserId));
            Assert.True(await db.Users.AnyAsync(u => u.Id == recent.UserId));
            // Registered accounts are never touched by the cleanup.
            Assert.True(await db.Users.AnyAsync(u => u.Email == DemoActivitySeeder.DemoEmail));
        }
    }

    private async Task<(HttpClient Client, AuthDto Auth)> StartDemoAsync()
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsync("/api/auth/demo", null);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var auth = (await response.Content.ReadFromJsonAsync<AuthDto>())!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);
        return (client, auth);
    }

    private sealed record AuthDto(Guid UserId, string Email, string Role, string Token);
    private sealed record AcademyDto(int CompletedLessons);
    private sealed record ProgressDto(AcademyDto Academy, int SimulationsCompleted);
    private sealed record MachineDto(Guid Id, string Code);
    private sealed record ClassStudentDto(Guid Id, string Email);
}

using CncAcademy.Domain.Challenges;
using CncAcademy.Domain.Learning;
using CncAcademy.Domain.Machines;
using CncAcademy.Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace CncAcademy.Infrastructure.Persistence;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<LearningPath> LearningPaths => Set<LearningPath>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<Lesson> Lessons => Set<Lesson>();
    public DbSet<LessonProgress> LessonProgresses => Set<LessonProgress>();
    public DbSet<LessonTaskProgress> LessonTaskProgress => Set<LessonTaskProgress>();
    public DbSet<Assessment> Assessments => Set<Assessment>();
    public DbSet<AssessmentQuestion> AssessmentQuestions => Set<AssessmentQuestion>();
    public DbSet<AssessmentAttempt> AssessmentAttempts => Set<AssessmentAttempt>();
    public DbSet<Machine> Machines => Set<Machine>();
    public DbSet<SimulationSession> SimulationSessions => Set<SimulationSession>();
    public DbSet<MachineEvent> MachineEvents => Set<MachineEvent>();
    public DbSet<ProductionRecord> ProductionRecords => Set<ProductionRecord>();
    public DbSet<DowntimeRecord> DowntimeRecords => Set<DowntimeRecord>();
    public DbSet<Alarm> Alarms => Set<Alarm>();
    public DbSet<OeeSnapshot> OeeSnapshots => Set<OeeSnapshot>();
    public DbSet<Challenge> Challenges => Set<Challenge>();
    public DbSet<ChallengeAttempt> ChallengeAttempts => Set<ChallengeAttempt>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}

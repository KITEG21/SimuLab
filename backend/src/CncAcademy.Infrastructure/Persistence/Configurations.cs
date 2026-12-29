using CncAcademy.Domain.Challenges;
using CncAcademy.Domain.Learning;
using CncAcademy.Domain.Machines;
using CncAcademy.Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CncAcademy.Infrastructure.Persistence;

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> b)
    {
        b.ToTable("users");
        b.HasKey(x => x.Id);
        b.Property(x => x.Email).HasMaxLength(320).IsRequired();
        b.HasIndex(x => x.Email).IsUnique();
        b.Property(x => x.DisplayName).HasMaxLength(120).IsRequired();
        b.Property(x => x.PasswordHash).HasMaxLength(300).IsRequired();
        b.Property(x => x.Role).HasMaxLength(40).IsRequired();
    }
}

public sealed class LearningPathConfiguration : IEntityTypeConfiguration<LearningPath>
{
    public void Configure(EntityTypeBuilder<LearningPath> b)
    {
        b.ToTable("learning_paths");
        b.HasKey(x => x.Id);
        b.Property(x => x.Slug).HasMaxLength(120).IsRequired();
        b.HasIndex(x => x.Slug).IsUnique();
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000).IsRequired();
        b.Property(x => x.Icon).HasMaxLength(60);
        b.Property(x => x.Accent).HasMaxLength(40);
        b.HasMany(x => x.Courses).WithOne(x => x.LearningPath).HasForeignKey(x => x.LearningPathId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class CourseConfiguration : IEntityTypeConfiguration<Course>
{
    public void Configure(EntityTypeBuilder<Course> b)
    {
        b.ToTable("courses");
        b.HasKey(x => x.Id);
        b.Property(x => x.Slug).HasMaxLength(120).IsRequired();
        b.HasIndex(x => x.Slug).IsUnique();
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000).IsRequired();
        b.Property(x => x.Level).HasMaxLength(40);
        b.HasMany(x => x.Lessons).WithOne(x => x.Course).HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Assessment).WithOne(x => x.Course).HasForeignKey<Assessment>(x => x.CourseId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class LessonConfiguration : IEntityTypeConfiguration<Lesson>
{
    public void Configure(EntityTypeBuilder<Lesson> b)
    {
        b.ToTable("lessons");
        b.HasKey(x => x.Id);
        b.Property(x => x.Slug).HasMaxLength(120).IsRequired();
        b.HasIndex(x => x.Slug).IsUnique();
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Summary).HasMaxLength(600).IsRequired();
        b.Property(x => x.ContentMarkdown).IsRequired();
    }
}

public sealed class LessonProgressConfiguration : IEntityTypeConfiguration<LessonProgress>
{
    public void Configure(EntityTypeBuilder<LessonProgress> b)
    {
        b.ToTable("lesson_progress");
        b.HasKey(x => x.Id);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(30);
        b.HasIndex(x => new { x.UserId, x.LessonId }).IsUnique();
        b.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Lesson).WithMany().HasForeignKey(x => x.LessonId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class LessonTaskProgressConfiguration : IEntityTypeConfiguration<LessonTaskProgress>
{
    public void Configure(EntityTypeBuilder<LessonTaskProgress> b)
    {
        b.ToTable("lesson_task_progress");
        b.HasKey(x => x.Id);
        b.Property(x => x.TaskKey).HasMaxLength(20).IsRequired();
        b.HasIndex(x => new { x.UserId, x.LessonId, x.TaskKey }).IsUnique();
        b.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Lesson).WithMany().HasForeignKey(x => x.LessonId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class AssessmentConfiguration : IEntityTypeConfiguration<Assessment>
{
    public void Configure(EntityTypeBuilder<Assessment> b)
    {
        // A course test or a path's final exam, never both or neither.
        b.ToTable("assessments", t => t.HasCheckConstraint("ck_assessments_owner", "(\"CourseId\" IS NULL) <> (\"LearningPathId\" IS NULL)"));
        b.HasKey(x => x.Id);
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000).IsRequired();
        b.Property(x => x.QuestionsPerAttempt).HasDefaultValue(5);
        b.HasIndex(x => x.CourseId).IsUnique();
        b.HasIndex(x => x.LearningPathId).IsUnique();
        b.HasOne(x => x.LearningPath).WithOne(x => x.FinalExam).HasForeignKey<Assessment>(x => x.LearningPathId).OnDelete(DeleteBehavior.Cascade);
        b.HasMany(x => x.Questions).WithOne(x => x.Assessment).HasForeignKey(x => x.AssessmentId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class AssessmentQuestionConfiguration : IEntityTypeConfiguration<AssessmentQuestion>
{
    public void Configure(EntityTypeBuilder<AssessmentQuestion> b)
    {
        b.ToTable("assessment_questions");
        b.HasKey(x => x.Id);
        b.Property(x => x.Prompt).HasMaxLength(700).IsRequired();
        b.Property(x => x.Explanation).HasMaxLength(1200).IsRequired();
        b.Property(x => x.Generator).HasMaxLength(60);
        b.PrimitiveCollection(x => x.Options);
    }
}

public sealed class AssessmentAttemptConfiguration : IEntityTypeConfiguration<AssessmentAttempt>
{
    public void Configure(EntityTypeBuilder<AssessmentAttempt> b)
    {
        b.ToTable("assessment_attempts");
        b.HasKey(x => x.Id);
        b.Property(x => x.AnswersJson).IsRequired();
        b.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Assessment).WithMany().HasForeignKey(x => x.AssessmentId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class MachineConfiguration : IEntityTypeConfiguration<Machine>
{
    public void Configure(EntityTypeBuilder<Machine> b)
    {
        b.ToTable("machines");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(60).IsRequired();
        b.HasIndex(x => x.Code).IsUnique();
        b.Property(x => x.Name).HasMaxLength(160).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000).IsRequired();
        b.Property(x => x.Controller).HasMaxLength(120);
        b.Property(x => x.Location).HasMaxLength(120);
        b.Property(x => x.ImageKey).HasMaxLength(60);
        b.Property(x => x.Type).HasConversion<string>().HasMaxLength(30);
        b.Property(x => x.State).HasConversion<string>().HasMaxLength(30);
    }
}

public sealed class SimulationSessionConfiguration : IEntityTypeConfiguration<SimulationSession>
{
    public void Configure(EntityTypeBuilder<SimulationSession> b)
    {
        b.ToTable("simulation_sessions");
        b.HasKey(x => x.Id);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(30);
        b.Property(x => x.FaultProfile).HasMaxLength(40);
        b.Property(x => x.CompletionReason).HasMaxLength(300);
        b.Property(x => x.CuttingSpeedPct).HasDefaultValue(100);
        b.Property(x => x.FeedPct).HasDefaultValue(100);
        b.Property(x => x.SimulationSpeed).HasDefaultValue(1);
        b.Property(x => x.CurrentDowntimeCategory).HasConversion<string>().HasMaxLength(20);

        // Portable enforcement of "one active simulation per learner and machine": the column holds the machine id
        // while active and is null when terminal. Multiple NULLs are allowed by unique indexes in PostgreSQL and SQLite.
        b.HasIndex(x => new { x.UserId, x.ActiveMachineId }).IsUnique();
        b.Property(x => x.MachineState).HasConversion<string>().HasMaxLength(30);

        b.HasOne(x => x.Machine).WithMany(x => x.Sessions).HasForeignKey(x => x.MachineId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasMany(x => x.ProductionRecords).WithOne(x => x.SimulationSession).HasForeignKey(x => x.SimulationSessionId).OnDelete(DeleteBehavior.Cascade);
        b.HasMany(x => x.DowntimeRecords).WithOne(x => x.SimulationSession).HasForeignKey(x => x.SimulationSessionId).OnDelete(DeleteBehavior.Cascade);
        b.HasMany(x => x.OeeSnapshots).WithOne(x => x.SimulationSession).HasForeignKey(x => x.SimulationSessionId).OnDelete(DeleteBehavior.Cascade);
        b.Ignore(x => x.IsActive);
        b.Ignore(x => x.PlannedProductionSeconds);
    }
}

public sealed class MachineEventConfiguration : IEntityTypeConfiguration<MachineEvent>
{
    public void Configure(EntityTypeBuilder<MachineEvent> b)
    {
        b.ToTable("machine_events");
        b.HasKey(x => x.Id);
        b.Property(x => x.Type).HasConversion<string>().HasMaxLength(40);
        b.Property(x => x.State).HasMaxLength(40);
        b.Property(x => x.PayloadJson).HasColumnType("jsonb");
        b.HasIndex(x => x.EventId).IsUnique();
        b.HasIndex(x => new { x.MachineId, x.OccurredAt });
        b.HasIndex(x => new { x.SimulationSessionId, x.Type });
        b.HasOne(x => x.Machine).WithMany().HasForeignKey(x => x.MachineId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.SimulationSession).WithMany().HasForeignKey(x => x.SimulationSessionId).OnDelete(DeleteBehavior.SetNull);
    }
}

public sealed class ProductionRecordConfiguration : IEntityTypeConfiguration<ProductionRecord>
{
    public void Configure(EntityTypeBuilder<ProductionRecord> b)
    {
        b.ToTable("production_records");
        b.HasKey(x => x.Id);
        b.HasIndex(x => new { x.SimulationSessionId, x.RecordedAt });
        b.HasOne(x => x.Machine).WithMany().HasForeignKey(x => x.MachineId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.SimulationSession).WithMany(x => x.ProductionRecords).HasForeignKey(x => x.SimulationSessionId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class DowntimeRecordConfiguration : IEntityTypeConfiguration<DowntimeRecord>
{
    public void Configure(EntityTypeBuilder<DowntimeRecord> b)
    {
        b.ToTable("downtime_records");
        b.HasKey(x => x.Id);
        b.Property(x => x.Reason).HasMaxLength(300).IsRequired();
        b.Property(x => x.Category).HasConversion<string>().HasMaxLength(30);
        b.Property(x => x.ReasonCode).HasMaxLength(40);
        b.HasIndex(x => new { x.SimulationSessionId, x.StartedAt });
        b.HasIndex(x => new { x.MachineId, x.StartedAt });
        b.HasOne(x => x.Machine).WithMany().HasForeignKey(x => x.MachineId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.SimulationSession).WithMany(x => x.DowntimeRecords).HasForeignKey(x => x.SimulationSessionId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class AlarmConfiguration : IEntityTypeConfiguration<Alarm>
{
    public void Configure(EntityTypeBuilder<Alarm> b)
    {
        b.ToTable("alarms");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(80).IsRequired();
        b.Property(x => x.Message).HasMaxLength(500).IsRequired();
        b.Property(x => x.Source).HasMaxLength(120);
        b.Property(x => x.Severity).HasConversion<string>().HasMaxLength(30);
        b.HasIndex(x => new { x.MachineId, x.RaisedAt });
        b.HasOne(x => x.Machine).WithMany().HasForeignKey(x => x.MachineId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.SimulationSession).WithMany(x => x.Alarms).HasForeignKey(x => x.SimulationSessionId).OnDelete(DeleteBehavior.SetNull);
    }
}

public sealed class OeeSnapshotConfiguration : IEntityTypeConfiguration<OeeSnapshot>
{
    public void Configure(EntityTypeBuilder<OeeSnapshot> b)
    {
        b.ToTable("oee_snapshots");
        b.HasKey(x => x.Id);
        b.HasIndex(x => new { x.MachineId, x.PeriodEnd });
        b.HasIndex(x => x.SimulationSessionId);
        b.HasOne(x => x.Machine).WithMany().HasForeignKey(x => x.MachineId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.SimulationSession).WithMany(x => x.OeeSnapshots).HasForeignKey(x => x.SimulationSessionId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class ChallengeConfiguration : IEntityTypeConfiguration<Challenge>
{
    public void Configure(EntityTypeBuilder<Challenge> b)
    {
        b.ToTable("challenges");
        b.HasKey(x => x.Id);
        b.Property(x => x.Slug).HasMaxLength(120).IsRequired();
        b.HasIndex(x => x.Slug).IsUnique();
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000).IsRequired();
        b.Property(x => x.Briefing).IsRequired();
        b.Property(x => x.Difficulty).HasConversion<string>().HasMaxLength(30);
        b.Property(x => x.CriteriaJson).HasColumnType("jsonb");
    }
}

public sealed class ChallengeAttemptConfiguration : IEntityTypeConfiguration<ChallengeAttempt>
{
    public void Configure(EntityTypeBuilder<ChallengeAttempt> b)
    {
        b.ToTable("challenge_attempts");
        b.HasKey(x => x.Id);
        b.Property(x => x.ResultJson).HasColumnType("jsonb");
        b.HasIndex(x => new { x.UserId, x.ChallengeId, x.CompletedAt });
        b.HasOne(x => x.Challenge).WithMany().HasForeignKey(x => x.ChallengeId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}

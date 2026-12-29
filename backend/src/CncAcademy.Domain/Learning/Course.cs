using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Learning;

public class Course : Entity
{
    public Guid LearningPathId { get; set; }
    public LearningPath LearningPath { get; set; } = null!;

    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int Order { get; set; }
    public int EstimatedMinutes { get; set; }
    public string Level { get; set; } = "Beginner";

    public List<Lesson> Lessons { get; set; } = new();
    public Assessment? Assessment { get; set; }
}

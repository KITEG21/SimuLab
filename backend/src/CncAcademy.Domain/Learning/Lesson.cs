using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Learning;

public class Lesson : Entity
{
    public Guid CourseId { get; set; }
    public Course Course { get; set; } = null!;

    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string ContentMarkdown { get; set; } = string.Empty;
    public int Order { get; set; }
    public int EstimatedMinutes { get; set; }
}

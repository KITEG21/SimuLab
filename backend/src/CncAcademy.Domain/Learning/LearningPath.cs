using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Learning;

public class LearningPath : Entity
{
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Icon { get; set; } = "cpu";
    public string Accent { get; set; } = "cyan";
    public int Order { get; set; }
    public bool IsPublished { get; set; } = true;

    public List<Course> Courses { get; set; } = new();

    /// <summary>Optional exam over the whole path.</summary>
    public Assessment? FinalExam { get; set; }
}

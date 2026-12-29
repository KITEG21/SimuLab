using CncAcademy.Domain.Common;

namespace CncAcademy.Domain.Learning;

/// <summary>
/// A bank of questions with a pass mark. It belongs either to a course (the course test) or to a learning path
/// (the final exam of the path, which draws more questions and is unlocked once every course test is passed).
/// </summary>
public class Assessment : Entity
{
    public Guid? CourseId { get; set; }
    public Course? Course { get; set; }

    public Guid? LearningPathId { get; set; }
    public LearningPath? LearningPath { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int PassingScore { get; set; } = 70;
    public int TimeLimitMinutes { get; set; } = 15;

    /// <summary>Questions drawn from the bank on each attempt.</summary>
    public int QuestionsPerAttempt { get; set; } = 5;

    public bool IsFinalExam => LearningPathId is not null;

    public List<AssessmentQuestion> Questions { get; set; } = new();
}

public class AssessmentQuestion : Entity
{
    public Guid AssessmentId { get; set; }
    public Assessment Assessment { get; set; } = null!;

    public string Prompt { get; set; } = string.Empty;
    public List<string> Options { get; set; } = new();
    public int CorrectIndex { get; set; }
    public string Explanation { get; set; } = string.Empty;
    public int Order { get; set; }

    /// <summary>
    /// Key of a parametric generator. When set, prompt, options and explanation are generated with new numbers on
    /// every attempt and the stored <see cref="Prompt"/> only describes the question for authors.
    /// </summary>
    public string? Generator { get; set; }
}

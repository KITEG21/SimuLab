using System.Text.Json;
using CncAcademy.Domain.Challenges;
using CncAcademy.Domain.Learning;

namespace CncAcademy.Infrastructure.Persistence;

/// <summary>
/// Loads the academy from the <c>content/</c> folder: one directory per path and course, one Markdown file per
/// lesson (with a small front matter), an <c>assessment.json</c> per course, an optional <c>exam.json</c> per path
/// (its final exam) and <c>challenges.json</c>. Editing those
/// files and restarting the API is enough to update the content; the seeder syncs it into the database.
/// </summary>
public sealed class ContentLoader
{
    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true
    };

    private readonly string _root;

    public ContentLoader(string root)
    {
        _root = root;
    }

    public string Root => _root;

    /// <summary>Finds the content folder: explicit setting, then the working directory and its parents.</summary>
    public static string ResolveRoot(string? configured)
    {
        if (!string.IsNullOrWhiteSpace(configured))
        {
            return Path.GetFullPath(configured);
        }

        foreach (var start in new[] { AppContext.BaseDirectory, Directory.GetCurrentDirectory() })
        {
            for (var dir = new DirectoryInfo(start); dir is not null; dir = dir.Parent)
            {
                var candidate = Path.Combine(dir.FullName, "content");
                if (Directory.Exists(Path.Combine(candidate, "paths")))
                {
                    return candidate;
                }
            }
        }

        throw new DirectoryNotFoundException(
            "No se encuentra la carpeta de contenido (content/paths). Configura Content:Path con su ruta.");
    }

    public IReadOnlyList<LearningPath> LoadPaths()
    {
        var pathsDir = Path.Combine(_root, "paths");
        return Directory.GetDirectories(pathsDir)
            .Order(StringComparer.Ordinal)
            .Select(LoadPath)
            .OrderBy(p => p.Order)
            .ToList();
    }

    public IReadOnlyList<Challenge> LoadChallenges()
    {
        var file = Path.Combine(_root, "challenges.json");
        var items = Read<List<ChallengeFile>>(file);
        return items.Select(c => new Challenge
        {
            Slug = Required(c.Slug, file, "slug"),
            Title = Required(c.Title, file, "title"),
            Description = c.Description ?? string.Empty,
            Briefing = c.Briefing ?? string.Empty,
            Difficulty = Enum.TryParse<ChallengeDifficulty>(c.Difficulty, true, out var difficulty)
                ? difficulty
                : throw Invalid(file, $"dificultad desconocida «{c.Difficulty}» en el reto {c.Slug}"),
            XpReward = c.Xp,
            Order = c.Order,
            CriteriaJson = JsonSerializer.Serialize(c.Criteria.Select(x => new ChallengeCriterion
            {
                Metric = Required(x.Metric, file, "metric"),
                Comparison = Required(x.Comparison, file, "comparison"),
                Target = x.Target,
                Label = x.Label ?? string.Empty
            }).ToList())
        }).ToList();
    }

    private LearningPath LoadPath(string dir)
    {
        var file = Path.Combine(dir, "path.json");
        var meta = Read<PathFile>(file);
        var path = new LearningPath
        {
            Slug = Required(meta.Slug, file, "slug"),
            Title = Required(meta.Title, file, "title"),
            Description = meta.Description ?? string.Empty,
            Icon = meta.Icon ?? "cpu",
            Accent = meta.Accent ?? "cyan",
            Order = meta.Order
        };

        foreach (var courseDir in Directory.GetDirectories(dir).Order(StringComparer.Ordinal))
        {
            path.Courses.Add(LoadCourse(courseDir));
        }

        var examFile = Path.Combine(dir, "exam.json");
        if (File.Exists(examFile))
        {
            path.FinalExam = LoadAssessment(examFile);
        }

        return path;
    }

    private static Course LoadCourse(string dir)
    {
        var file = Path.Combine(dir, "course.json");
        var meta = Read<CourseFile>(file);
        var course = new Course
        {
            Slug = Required(meta.Slug, file, "slug"),
            Title = Required(meta.Title, file, "title"),
            Description = meta.Description ?? string.Empty,
            Order = meta.Order,
            EstimatedMinutes = meta.EstimatedMinutes,
            Level = meta.Level ?? "Principiante"
        };

        foreach (var lessonFile in Directory.GetFiles(dir, "*.md").Order(StringComparer.Ordinal))
        {
            course.Lessons.Add(LoadLesson(lessonFile));
        }

        var assessmentFile = Path.Combine(dir, "assessment.json");
        if (File.Exists(assessmentFile))
        {
            course.Assessment = LoadAssessment(assessmentFile);
        }

        return course;
    }

    private static Lesson LoadLesson(string file)
    {
        var text = File.ReadAllText(file).Replace("\r\n", "\n");
        if (!text.StartsWith("---\n", StringComparison.Ordinal))
        {
            throw Invalid(file, "falta la cabecera (front matter) entre líneas «---»");
        }

        var end = text.IndexOf("\n---\n", 4, StringComparison.Ordinal);
        if (end < 0)
        {
            throw Invalid(file, "la cabecera no se cierra con «---»");
        }

        var fields = text[4..end]
            .Split('\n')
            .Select(line => line.Split(':', 2))
            .Where(parts => parts.Length == 2)
            .ToDictionary(parts => parts[0].Trim().ToLowerInvariant(), parts => parts[1].Trim());

        var body = text[(end + 5)..].Trim('\n');
        return new Lesson
        {
            Slug = Required(fields.GetValueOrDefault("slug"), file, "slug"),
            Title = Required(fields.GetValueOrDefault("title"), file, "title"),
            Summary = fields.GetValueOrDefault("summary") ?? string.Empty,
            Order = int.TryParse(fields.GetValueOrDefault("order"), out var order) ? order : throw Invalid(file, "«order» no es un número"),
            EstimatedMinutes = int.TryParse(fields.GetValueOrDefault("minutes"), out var minutes) ? minutes : 5,
            ContentMarkdown = body
        };
    }

    private static Assessment LoadAssessment(string file)
    {
        var meta = Read<AssessmentFile>(file);
        var questions = meta.Questions.Select((q, index) =>
        {
            if (!string.IsNullOrWhiteSpace(q.Generator))
            {
                return new AssessmentQuestion
                {
                    Generator = q.Generator,
                    Prompt = q.Description ?? q.Generator,
                    Options = new List<string>(),
                    CorrectIndex = 0,
                    Explanation = string.Empty,
                    Order = index + 1
                };
            }

            if (q.Options is not { Count: >= 2 } options || q.Correct is not { } correct || correct < 0 || correct >= options.Count)
            {
                throw Invalid(file, $"la pregunta {index + 1} necesita al menos dos opciones y un índice «correct» válido");
            }

            return new AssessmentQuestion
            {
                Prompt = Required(q.Prompt, file, $"prompt de la pregunta {index + 1}"),
                Options = options,
                CorrectIndex = correct,
                Explanation = q.Explanation ?? string.Empty,
                Order = index + 1
            };
        }).ToList();

        return new Assessment
        {
            Title = Required(meta.Title, file, "title"),
            Description = meta.Description ?? string.Empty,
            PassingScore = meta.PassingScore,
            TimeLimitMinutes = meta.TimeLimitMinutes,
            QuestionsPerAttempt = meta.QuestionsPerAttempt is >= 1 and var perAttempt && perAttempt <= questions.Count
                ? perAttempt
                : throw Invalid(file, $"«questionsPerAttempt» debe estar entre 1 y el número de preguntas ({questions.Count})"),
            Questions = questions
        };
    }

    private static T Read<T>(string file)
    {
        if (!File.Exists(file))
        {
            throw Invalid(file, "no existe");
        }

        try
        {
            return JsonSerializer.Deserialize<T>(File.ReadAllText(file), Json) ?? throw Invalid(file, "está vacío");
        }
        catch (JsonException ex)
        {
            throw Invalid(file, $"JSON no válido: {ex.Message}");
        }
    }

    private static string Required(string? value, string file, string field)
        => string.IsNullOrWhiteSpace(value) ? throw Invalid(file, $"falta «{field}»") : value;

    private static InvalidDataException Invalid(string file, string problem)
        => new($"Contenido no válido en {file}: {problem}.");

    private sealed record PathFile(string? Slug, string? Title, string? Description, string? Icon, string? Accent, int Order);

    private sealed record CourseFile(string? Slug, string? Title, string? Description, int Order, int EstimatedMinutes, string? Level);

    private sealed record AssessmentFile(string? Title, string? Description, int PassingScore = 70, int TimeLimitMinutes = 10, int QuestionsPerAttempt = 5)
    {
        public List<QuestionFile> Questions { get; init; } = new();
    }

    private sealed record QuestionFile(
        string? Prompt,
        List<string>? Options,
        int? Correct,
        string? Explanation,
        string? Generator,
        string? Description);

    private sealed record ChallengeFile(string? Slug, string? Title, string? Description, string? Briefing, string? Difficulty, int Xp, int Order)
    {
        public List<CriterionFile> Criteria { get; init; } = new();
    }

    private sealed record CriterionFile(string? Metric, string? Comparison, double Target, string? Label);
}

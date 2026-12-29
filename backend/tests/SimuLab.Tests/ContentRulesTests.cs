using SimuLab.Infrastructure.Persistence;
using SimuLab.Infrastructure.Services;

namespace SimuLab.Tests;

/// <summary>Authoring rules for the question banks, so quality does not depend on remembering them.</summary>
public sealed class ContentRulesTests
{
    private static readonly ContentLoader Loader = new(ContentLoader.ResolveRoot(null));

    private static readonly IReadOnlyList<SimuLab.Domain.Learning.Course> Courses = Loader.LoadPaths()
        .SelectMany(path => path.Courses)
        .ToList();

    private static readonly IReadOnlyList<SimuLab.Domain.Learning.LearningPath> Paths = Loader.LoadPaths();

    /// <summary>Every question bank: course tests and the final exams of the paths.</summary>
    private static readonly IReadOnlyList<(string Slug, SimuLab.Domain.Learning.Assessment Bank)> Banks = Courses
        .Select(c => (c.Slug, c.Assessment!))
        .Concat(Paths.Where(p => p.FinalExam is not null).Select(p => ($"{p.Slug} (examen final)", p.FinalExam!)))
        .ToList();

    [Fact]
    public void Content_folder_loads_every_path_lesson_and_challenge()
    {
        var paths = Loader.LoadPaths();
        Assert.Equal(9, paths.Count);
        Assert.Equal(42, paths.SelectMany(p => p.Courses).SelectMany(c => c.Lessons).Count());
        Assert.Equal(7, Loader.LoadChallenges().Count);
        Assert.Equal(paths.Count, paths.Select(p => p.Slug).Distinct().Count());
        Assert.All(paths.SelectMany(p => p.Courses), c => Assert.Equal(c.Lessons.Count, c.Lessons.Select(l => l.Order).Distinct().Count()));
    }

    [Fact]
    public void Invalid_content_is_reported_with_the_file_that_breaks_it()
    {
        var dir = Path.Combine(Path.GetTempPath(), $"content-{Guid.NewGuid():N}");
        var course = Path.Combine(dir, "paths", "01-test", "01-curso");
        Directory.CreateDirectory(course);
        File.WriteAllText(Path.Combine(dir, "paths", "01-test", "path.json"), "{ \"slug\": \"test\", \"title\": \"Test\", \"order\": 1 }");
        File.WriteAllText(Path.Combine(course, "course.json"), "{ \"slug\": \"curso\", \"title\": \"Curso\", \"order\": 1 }");
        File.WriteAllText(Path.Combine(course, "01-lesson.md"), "no front matter");
        try
        {
            var error = Assert.Throws<InvalidDataException>(() => new ContentLoader(dir).LoadPaths());
            Assert.Contains("01-lesson.md", error.Message);
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }

    [Fact]
    public void Every_course_has_a_bank_of_at_least_fifteen_questions()
    {
        Assert.All(Courses, course =>
        {
            Assert.NotNull(course.Assessment);
            Assert.True(course.Assessment!.Questions.Count >= 15, $"{course.Slug}: {course.Assessment.Questions.Count} preguntas");
        });
    }

    [Fact]
    public void Final_exams_draw_a_large_sample_from_a_bank_at_least_twice_as_big()
    {
        var exams = Paths.Where(p => p.FinalExam is not null).ToList();
        Assert.Equal(new[] { "cnc-fundamentals", "cnc-programming" }, exams.Select(p => p.Slug));
        Assert.All(exams, path =>
        {
            var exam = path.FinalExam!;
            Assert.True(exam.QuestionsPerAttempt >= 10, $"{path.Slug}: only {exam.QuestionsPerAttempt} questions per attempt");
            Assert.True(exam.Questions.Count >= 2 * exam.QuestionsPerAttempt, $"{path.Slug}: bank of {exam.Questions.Count}");
            Assert.True(exam.PassingScore >= 70, path.Slug);
        });
    }

    [Fact]
    public void Generated_questions_reference_existing_generators()
    {
        var used = Banks.SelectMany(b => b.Bank.Questions).Where(q => q.Generator is not null).ToList();
        Assert.NotEmpty(used);
        Assert.All(used, q => Assert.True(QuestionGenerators.Exists(q.Generator!), q.Generator));
    }

    [Fact]
    public void Every_generator_produces_four_distinct_options_for_many_seeds()
    {
        foreach (var key in QuestionGenerators.Keys)
        {
            for (var seed = 0; seed < 300; seed++)
            {
                var instance = QuestionGenerators.Generate(key, new Random(seed));
                Assert.Equal(4, instance.Options.Count);
                Assert.Equal(4, instance.Options.Distinct().Count());
                Assert.False(string.IsNullOrWhiteSpace(instance.Prompt));
                Assert.False(string.IsNullOrWhiteSpace(instance.Explanation));
                Assert.DoesNotContain(instance.Options, o => o.Contains("NaN") || o.Contains("∞"));
            }
        }
    }

    [Fact]
    public void Correct_option_does_not_stand_out_by_length()
    {
        var statics = Banks.SelectMany(b => b.Bank.Questions.Select(q => (b.Slug, q))).Where(x => x.q.Generator is null).ToList();
        var offenders = new List<string>();
        var longest = 0;

        foreach (var (slug, q) in statics)
        {
            var correct = q.Options[q.CorrectIndex].Length;
            var maxDistractor = q.Options.Where((_, i) => i != q.CorrectIndex).Max(o => o.Length);
            if (correct > maxDistractor)
            {
                longest++;
            }

            if (correct > maxDistractor * 1.15 + 2)
            {
                offenders.Add($"{slug}: «{q.Prompt}» ({correct} vs {maxDistractor})");
            }
        }

        Assert.True(offenders.Count == 0, "Correct option clearly longer:\n" + string.Join("\n", offenders));
        Assert.True(longest <= statics.Count * 0.35, $"The correct option is the longest in {longest} of {statics.Count} questions.");
    }

    [Fact]
    public void Lesson_exercises_are_well_formed()
    {
        var lessons = Courses.SelectMany(c => c.Lessons).ToList();
        var exercises = lessons
            .SelectMany(l => System.Text.RegularExpressions.Regex.Matches(l.ContentMarkdown, @"```widget\r?\nexercise\r?\n([\s\S]*?)```")
                .Select(m => (l.Slug, Body: m.Groups[1].Value)))
            .ToList();

        Assert.True(exercises.Count >= 30, $"There are only {exercises.Count} exercises in the lessons.");
        Assert.All(exercises, exercise =>
        {
            var fields = exercise.Body.Split('\n')
                .Select(line => line.Split(':', 2))
                .Where(parts => parts.Length == 2)
                .ToDictionary(parts => parts[0].Trim(), parts => parts[1].Trim());
            Assert.True(fields.ContainsKey("pregunta"), exercise.Slug);
            Assert.True(double.TryParse(fields.GetValueOrDefault("respuesta"), System.Globalization.NumberStyles.Float,
                System.Globalization.CultureInfo.InvariantCulture, out _), $"{exercise.Slug}: non-numeric answer");
            Assert.False(string.IsNullOrWhiteSpace(fields.GetValueOrDefault("pista")), exercise.Slug);
            Assert.False(string.IsNullOrWhiteSpace(fields.GetValueOrDefault("solucion")), exercise.Slug);
        });
    }

    [Fact]
    public void Gcode_objectives_have_a_clean_reference_that_the_starting_program_does_not_meet()
    {
        var objectives = Courses.SelectMany(c => c.Lessons)
            .SelectMany(l => System.Text.RegularExpressions.Regex.Matches(l.ContentMarkdown, @"```widget\r?\ngcode-viewer\r?\n([\s\S]*?)```")
                .Select(m => (l.Slug, Body: m.Groups[1].Value.Replace("\r\n", "\n"))))
            .Where(x => x.Body.Contains("@objetivo"))
            .ToList();

        Assert.True(objectives.Count >= 7, $"There are only {objectives.Count} G-code exercises.");
        Assert.All(objectives, objective =>
        {
            var (_, tasks) = LessonTasks.Parse($"```widget\ngcode-viewer\n{objective.Body}```");
            var task = Assert.Single(tasks);
            Assert.False(string.IsNullOrWhiteSpace(task.Solution), $"{objective.Slug}: falta @solucion");

            var reference = GcodeInterpreter.Parse(task.Solution!, task.Lathe);
            Assert.True(reference.Warnings.Count == 0, $"{objective.Slug}: the solution has warnings: {string.Join("; ", reference.Warnings.Select(w => w.Message))}");
            Assert.True(LessonTasks.Grade(task, task.Solution).Correct, $"{objective.Slug}: the solution does not pass its own check");

            var lines = objective.Body.Split('\n');
            var start = string.Join('\n', lines.SkipWhile(l => l.StartsWith('@')).TakeWhile(l => !l.StartsWith("@solucion")));
            Assert.False(LessonTasks.Grade(task, start).Correct, $"{objective.Slug}: the starting program already meets the objective");
        });
    }

    [Fact]
    public void Options_are_unique_within_each_question()
    {
        var statics = Banks.SelectMany(b => b.Bank.Questions).Where(q => q.Generator is null);
        Assert.All(statics, q => Assert.Equal(q.Options.Count, q.Options.Distinct().Count()));
    }
}

using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace SimuLab.Infrastructure.Services;

public enum LessonTaskKind
{
    /// <summary>Numeric exercise graded by the server.</summary>
    Exercise,

    /// <summary>G-code viewer with an objective; the server runs the program and compares it with the reference.</summary>
    GcodeObjective
}

/// <param name="Solution">Worked solution of an exercise, or the reference program of a G-code objective.</param>
/// <param name="Lathe">G-code objectives only: the program is interpreted in lathe mode.</param>
public sealed record LessonTask(string Key, LessonTaskKind Kind, double? Answer, double TolerancePercent, string? Solution, bool Lathe = false)
{
    /// <summary>Wrong attempts after which the solution is revealed.</summary>
    public int RevealAfterAttempts => Kind == LessonTaskKind.GcodeObjective ? 3 : 2;
}

/// <summary>Grading of one answer; <see cref="Feedback"/> explains a wrong G-code program.</summary>
public sealed record LessonTaskGrade(bool Correct, string? Feedback);

/// <summary>
/// Lesson tasks are the widgets a learner must solve before completing a lesson. The stored Markdown holds the
/// answers; <see cref="Parse"/> returns the tasks for grading plus a sanitized copy for the client, with answers and
/// solutions removed and a stable key (<c>id: t1</c>, <c>@id t2</c>) added to every task block.
/// <para>
/// A G-code objective (<c>@objective no-warnings</c> or <c>@objective toolpath</c>) carries its reference program
/// after a <c>@solution</c> line. The reference never reaches the browser: for <c>toolpath</c> the client gets
/// only the cut it must reproduce, as <c>@plan</c> polylines to draw.
/// </para>
/// </summary>
public static partial class LessonTasks
{
    private static readonly HashSet<string> HiddenFields = new(StringComparer.OrdinalIgnoreCase) { "answer", "solution" };

    public static (string Sanitized, IReadOnlyList<LessonTask> Tasks) Parse(string markdown)
    {
        var tasks = new List<LessonTask>();
        var sanitized = WidgetBlock().Replace(markdown, match =>
        {
            var body = match.Groups["body"].Value;
            var lines = body.Split('\n').Select(line => line.TrimEnd('\r')).ToList();
            var name = lines.FirstOrDefault()?.Trim() ?? string.Empty;

            if (name == "exercise")
            {
                var key = $"t{tasks.Count + 1}";
                var fields = lines.Skip(1)
                    .Select(line => line.Split(':', 2))
                    .Where(parts => parts.Length == 2)
                    .ToDictionary(parts => parts[0].Trim().ToLowerInvariant(), parts => parts[1].Trim());

                tasks.Add(new LessonTask(
                    key,
                    LessonTaskKind.Exercise,
                    ParseNumber(fields.GetValueOrDefault("answer")),
                    ParseNumber(fields.GetValueOrDefault("tolerance")) ?? 0,
                    fields.GetValueOrDefault("solution")));

                var visible = lines.Skip(1).Where(line =>
                {
                    var field = line.Split(':', 2)[0].Trim();
                    return !HiddenFields.Contains(field);
                });
                return Block(new[] { "exercise", $"id: {key}" }.Concat(visible));
            }

            if (name == "gcode-viewer")
            {
                var payload = lines.Skip(1).ToList();
                var solutionAt = payload.FindIndex(l => l.Trim().Equals("@solution", StringComparison.OrdinalIgnoreCase));
                var visible = payload.Take(solutionAt < 0 ? payload.Count : solutionAt).ToList();
                var directives = visible.TakeWhile(l => l.TrimStart().StartsWith('@')).Select(l => l.Trim()).ToList();
                var objective = directives.FirstOrDefault(d => d.StartsWith("@objective", StringComparison.OrdinalIgnoreCase));
                var program = visible.Skip(directives.Count);

                if (objective is null)
                {
                    return Block(new[] { "gcode-viewer" }.Concat(directives).Concat(program));
                }

                var key = $"t{tasks.Count + 1}";
                var lathe = directives.Any(d => d.Equals("@lathe", StringComparison.OrdinalIgnoreCase));
                var reference = solutionAt < 0 ? null : string.Join('\n', payload.Skip(solutionAt + 1)).Trim();
                tasks.Add(new LessonTask(key, LessonTaskKind.GcodeObjective, null, 0, reference, lathe));

                var plan = objective.EndsWith("toolpath", StringComparison.OrdinalIgnoreCase) && reference is not null
                    ? PlanLines(GcodeInterpreter.Parse(reference, lathe), lathe)
                    : [];
                return Block(new[] { "gcode-viewer", $"@id {key}" }.Concat(directives).Concat(plan).Concat(program));
            }

            return match.Value;
        });

        return (sanitized, tasks);
    }

    public static bool IsCorrect(LessonTask task, string? input)
    {
        if (task.Answer is not { } answer || ParseNumber(input) is not { } value)
        {
            return false;
        }

        var allowed = Math.Max(Math.Abs(answer) * task.TolerancePercent / 100, 1e-6);
        return Math.Abs(value - answer) <= allowed;
    }

    public static LessonTaskGrade Grade(LessonTask task, string? input)
        => task.Kind == LessonTaskKind.GcodeObjective ? GradeGcode(task, input) : new LessonTaskGrade(IsCorrect(task, input), null);

    /// <summary>
    /// A G-code objective is met when the program has no warnings and cuts what the reference cuts. Comparing the
    /// cut, not the text, accepts any correct program and rejects "fixing" a warning by deleting the lines.
    /// </summary>
    public static LessonTaskGrade GradeGcode(LessonTask task, string? program)
    {
        if (string.IsNullOrWhiteSpace(program))
        {
            return new LessonTaskGrade(false, "Submit the program to check it.");
        }

        if (program.Length > GcodeInterpreter.MaxLength || program.Count(c => c == '\n') >= GcodeInterpreter.MaxLines)
        {
            return new LessonTaskGrade(false, $"The program is too long (maximum {GcodeInterpreter.MaxLines} lines).");
        }

        var learner = GcodeInterpreter.Parse(program, task.Lathe, Math.PI / 180);
        if (learner.Warnings.Count > 0)
        {
            var first = learner.Warnings[0];
            return new LessonTaskGrade(false, learner.Warnings.Count == 1
                ? $"One warning left (line {first.Line}): {first.Message}"
                : $"{learner.Warnings.Count} warnings left; the first one is on line {first.Line}: {first.Message}");
        }

        if (task.Solution is null)
        {
            return new LessonTaskGrade(true, null);
        }

        var expected = GcodeInterpreter.Parse(task.Solution, task.Lathe, Math.PI / 180);
        var match = GcodePathComparer.Compare(expected, learner, task.Lathe);
        if (match.Matches)
        {
            return new LessonTaskGrade(true, null);
        }

        return new LessonTaskGrade(false, match.Missing is { } missing
            ? $"No warnings, but a cut is missing: the part must be machined at {Describe(missing, task.Lathe)} and your program does not cut there."
            : $"No warnings, but there is an extra cut: your program cuts at {Describe(match.Extra!.Value, task.Lathe)}, outside the intended toolpath.");
    }

    private static string Describe(GcodePoint point, bool lathe)
    {
        static string F(double value) => Math.Round(value, 2).ToString("0.##", CultureInfo.InvariantCulture);
        return lathe ? $"X{F(point.Y * 2)} Z{F(point.X)}" : $"X{F(point.X)} Y{F(point.Y)} Z{F(point.Z)}";
    }

    /// <summary>One <c>@plan</c> line per cut of the reference, as viewer points «x,y,z».</summary>
    private static List<string> PlanLines(GcodeResult reference, bool lathe)
    {
        static string F(double value) => Math.Round(value, 3).ToString("0.###", CultureInfo.InvariantCulture);
        return reference.Segments
            .Where(s => s.Kind == GcodeSegmentKind.Cut)
            .Select(s => "@plan " + string.Join(' ', s.Points.Select(p => $"{F(p.X)},{F(p.Y)},{F(lathe ? 0 : p.Z)}")))
            .ToList();
    }

    private static string Block(IEnumerable<string> lines)
    {
        var builder = new StringBuilder("```widget\n");
        foreach (var line in lines)
        {
            builder.Append(line).Append('\n');
        }

        return builder.Append("```").ToString();
    }

    private static double? ParseNumber(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return null;
        }

        var normalized = text.Trim().Replace(" ", string.Empty).Replace('−', '-');
        // "1,146" groups thousands; any other comma is a decimal separator ("3,6").
        normalized = ThousandsGrouped().IsMatch(normalized) ? normalized.Replace(",", string.Empty) : normalized.Replace(',', '.');
        return double.TryParse(normalized, NumberStyles.Float, CultureInfo.InvariantCulture, out var value) ? value : null;
    }

    [GeneratedRegex(@"^-?\d{1,3}(,\d{3})+(\.\d+)?$")]
    private static partial Regex ThousandsGrouped();

    [GeneratedRegex(@"```widget\r?\n(?<body>[\s\S]*?)```")]
    private static partial Regex WidgetBlock();
}

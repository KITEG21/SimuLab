using System.Text.Json;
using CncAcademy.Infrastructure.Services;

namespace CncAcademy.Tests;

/// <summary>The server's interpreter must agree with the lesson viewer, and G-code objectives must grade the cut.</summary>
public sealed class GcodeInterpreterTests
{
    private const string Contour = """
        G21 G90 G17
        G00 X0 Y0 Z5.
        G01 Z-1. F150.
        G01 X50. F400.
        G01 Y30.
        G01 X0
        G01 Y0
        G00 Z5.
        """;

    public static TheoryData<string> FixtureNames()
    {
        var data = new TheoryData<string>();
        foreach (var fixture in LoadFixtures())
        {
            data.Add(fixture.Name);
        }

        return data;
    }

    [Theory]
    [MemberData(nameof(FixtureNames))]
    public void Matches_the_viewer_on_the_shared_fixtures(string name)
    {
        var fixture = LoadFixtures().Single(f => f.Name == name);
        var result = GcodeInterpreter.Parse(fixture.Program, fixture.Mode == "lathe");

        Assert.Equal(fixture.WarningLines, result.Warnings.Select(w => w.Line).ToArray());
        var cutLength = result.Segments
            .Where(s => s.Kind == GcodeSegmentKind.Cut)
            .Sum(s => s.Points.Zip(s.Points.Skip(1), (a, b) => Math.Sqrt(Math.Pow(b.X - a.X, 2) + Math.Pow(b.Y - a.Y, 2) + Math.Pow(b.Z - a.Z, 2))).Sum());
        Assert.True(Math.Abs(cutLength - fixture.CutLength) < 0.05, $"{name}: {cutLength:0.###} ≠ {fixture.CutLength}");
    }

    [Fact]
    public void Same_cut_written_differently_matches()
    {
        // Reverse direction, incremental moves and a higher approach: the material sees the same cut.
        const string other = """
            G21 G90
            G00 X0 Y0 Z25.
            G01 Z-1. F100.
            G91 Y30.
            X50.
            Y-30.
            X-50.
            G90 G00 Z25.
            """;
        var match = GcodePathComparer.Compare(GcodeInterpreter.Parse(Contour, false), GcodeInterpreter.Parse(other, false), false);
        Assert.True(match.Matches);
    }

    [Fact]
    public void Arc_with_radius_matches_arc_with_centre()
    {
        var ij = GcodeInterpreter.Parse("G00 X0 Y0 Z2.\nG01 Z-1. F100.\nG02 X50. Y0 I25. J0 F300.", false, Math.PI / 180);
        var r = GcodeInterpreter.Parse("G00 X0 Y0 Z2.\nG01 Z-1. F100.\nG02 X50. Y0 R25. F300.", false, Math.PI / 180);
        Assert.True(GcodePathComparer.Compare(ij, r, false).Matches);
    }

    [Fact]
    public void Missing_and_extra_cut_are_located()
    {
        var expected = GcodeInterpreter.Parse(Contour, false);
        var partial = GcodeInterpreter.Parse(Contour.Replace("G01 Y30.\n", string.Empty).Replace("G01 X0\n", string.Empty).Replace("G01 Y0\n", string.Empty), false);
        var missing = GcodePathComparer.Compare(expected, partial, false);
        Assert.False(missing.Matches);
        Assert.NotNull(missing.Missing);
        Assert.Null(missing.Extra);

        var deeper = GcodeInterpreter.Parse(Contour.Replace("Z-1.", "Z-3."), false);
        var extra = GcodePathComparer.Compare(expected, deeper, false);
        Assert.False(extra.Matches);
        Assert.NotNull(extra.Extra);
        Assert.True(extra.Extra!.Value.Z < -1.04);
    }

    [Fact]
    public void Gcode_objective_rejects_deleting_the_faulty_lines()
    {
        const string markdown = """
            ```widget
            gcode-viewer
            @objetivo sin-avisos
            G21 G90
            G00 X0 Y0 Z10.
            G01 Z-1. F150.
            G01 X60. F600.
            G00 Y40.
            @solucion
            G21 G90
            G00 X0 Y0 Z10.
            G01 Z-1. F150.
            G01 X60. F600.
            G01 Y40.
            ```
            """;
        var (sanitized, tasks) = LessonTasks.Parse(markdown);
        var task = Assert.Single(tasks);

        Assert.DoesNotContain("@solucion", sanitized);
        Assert.DoesNotContain("G01 Y40.", sanitized);
        Assert.DoesNotContain("@plano", sanitized);

        var original = "G21 G90\nG00 X0 Y0 Z10.\nG01 Z-1. F150.\nG01 X60. F600.\nG00 Y40.";
        var stillWarned = LessonTasks.Grade(task, original);
        Assert.False(stillWarned.Correct);
        Assert.Contains("línea 5", stillWarned.Feedback);

        var deleted = LessonTasks.Grade(task, "G21 G90\nG00 X0 Y0 Z10.\nG01 Z-1. F150.\nG01 X60. F600.");
        Assert.False(deleted.Correct);
        Assert.Contains("falta corte", deleted.Feedback);

        Assert.True(LessonTasks.Grade(task, original.Replace("G00 Y40.", "G01 Y40.")).Correct);
    }

    [Fact]
    public void Trajectory_objective_sends_the_plan_but_never_the_reference()
    {
        var markdown = $"```widget\ngcode-viewer\n@objetivo trayectoria\nG21 G90\n@solucion\n{Contour}\n```";
        var (sanitized, tasks) = LessonTasks.Parse(markdown);

        Assert.Contains("@plano ", sanitized);
        Assert.DoesNotContain("G01 X50.", sanitized);
        Assert.Equal(Contour, tasks[0].Solution);
        Assert.False(LessonTasks.Grade(tasks[0], "G21 G90").Correct);
        Assert.True(LessonTasks.Grade(tasks[0], Contour).Correct);
    }

    [Fact]
    public void Lathe_objective_compares_in_diameter_and_ignores_the_approach()
    {
        const string reference = "G21 G18 G99\nG50 S3000\nG96 S200 M03\nG00 X26. Z2.\nG01 Z0 F0.1\nG01 X30. Z-2.\nG01 Z-25. F0.2\nG00 X42. Z2.";
        // Approach from further away in front of the face (Z5): that cut is in the air and does not count.
        const string learner = "G21 G18 G99\nG50 S3000\nG96 S200 M03\nG00 X26. Z5.\nG01 Z0 F0.1\nG01 X30. Z-2.\nG01 Z-25. F0.2\nG00 X42.\nG00 Z5.";
        var task = new LessonTask("t1", LessonTaskKind.GcodeObjective, null, 0, reference, Lathe: true);

        Assert.True(LessonTasks.Grade(task, learner).Correct);
        var shorter = LessonTasks.Grade(task, learner.Replace("Z-25.", "Z-20."));
        Assert.False(shorter.Correct);
        Assert.Contains("X30 Z-25", shorter.Feedback);
    }

    [Fact]
    public void Oversized_programs_are_not_interpreted()
    {
        var task = new LessonTask("t1", LessonTaskKind.GcodeObjective, null, 0, Contour);
        var huge = string.Join('\n', Enumerable.Repeat("G01 X1. F100.", GcodeInterpreter.MaxLines + 1));
        Assert.False(LessonTasks.Grade(task, huge).Correct);
    }

    private sealed record Fixture(string Name, string Mode, string Program, int[] WarningLines, double CutLength);

    private static List<Fixture> LoadFixtures()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            var file = Path.Combine(dir.FullName, "frontend", "src", "lib", "gcode-fixtures.json");
            if (File.Exists(file))
            {
                return JsonSerializer.Deserialize<List<Fixture>>(File.ReadAllText(file), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
            }
        }

        throw new FileNotFoundException("No se encuentra frontend/src/lib/gcode-fixtures.json.");
    }
}

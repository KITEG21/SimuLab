using System.Globalization;
using System.Text.RegularExpressions;

namespace CncAcademy.Infrastructure.Services;

public readonly record struct GcodePoint(double X, double Y, double Z);

public enum GcodeSegmentKind
{
    Rapid,
    Cut
}

public sealed record GcodeSegment(GcodeSegmentKind Kind, IReadOnlyList<GcodePoint> Points, int Line);

public sealed record GcodeWarning(int Line, string Message);

public sealed record GcodeResult(IReadOnlyList<GcodeSegment> Segments, IReadOnlyList<GcodeWarning> Warnings);

/// <summary>
/// Server-side twin of the lesson viewer's interpreter (<c>frontend/src/lib/gcode.ts</c>): same subset of Fanuc-style
/// G-code, same toolpath and same didactic warnings, so a G-code objective can be graded without trusting the
/// browser. Both implementations are checked against <c>frontend/src/lib/gcode-fixtures.json</c>.
/// <para>
/// Mill: G0/G1/G2/G3 in G17, G90/G91, F, I/J/R and drilling cycles G73/G81/G82/G83 with G98/G99/G80.
/// Lathe (system A): X in diameter, U/W incremental, G2/G3 with I/K or R, G96/G97/G50. In lathe mode points are
/// stored as X = Z (horizontal) and Y = radius, like the viewer draws them.
/// </para>
/// </summary>
public static partial class GcodeInterpreter
{
    /// <summary>Longest program accepted for grading.</summary>
    public const int MaxLength = 12_000;

    public const int MaxLines = 400;

    private static readonly HashSet<int> DrillCycles = [73, 81, 82, 83];

    public static GcodeResult Parse(string source, bool lathe, double arcStep = Math.PI / 36)
    {
        var segments = new List<GcodeSegment>();
        var warnings = new List<GcodeWarning>();
        var warnOnce = new HashSet<string>();

        void Warn(int line, string message, string? key = null)
        {
            if (key is not null && !warnOnce.Add(key))
            {
                return;
            }

            warnings.Add(new GcodeWarning(line, message));
        }

        var position = new GcodePoint(0, 0, 0);
        var motion = 0;
        var absolute = true;
        double? feed = null;

        // Mill state
        var toolChanged = false;
        var lengthComp = false;
        int? cycle = null;
        double? cycleR = null;
        double? cycleZ = null;
        var returnToInitial = true;
        var initialZ = 0.0;

        // Lathe state
        var css = false;
        double? maxRpm = null;

        void AddSegment(GcodeSegmentKind kind, int line, IReadOnlyList<GcodePoint> points)
        {
            segments.Add(new GcodeSegment(kind, [position, .. points], line));
            position = points[^1];
        }

        var lines = source.Replace("\r\n", "\n").Split('\n');
        for (var index = 0; index < lines.Length; index++)
        {
            var line = index + 1;
            var block = StripComments(lines[index]);
            if (block.Length == 0 || block == "%" || ProgramNumber().IsMatch(block))
            {
                continue;
            }

            var words = ParseWords(block);
            var gs = words.GetValueOrDefault('G') ?? [];
            var ms = words.GetValueOrDefault('M') ?? [];

            // ---- modal state
            var referenceReturn = false;
            foreach (var value in gs)
            {
                var g = (int)value;
                if (g is 0 or 1 or 2 or 3)
                {
                    motion = g;
                    cycle = null;
                }
                else if (g == 28) referenceReturn = true;
                else if (g == 80) cycle = null;
                else if (lathe)
                {
                    if (g == 96) css = true;
                    else if (g == 97) css = false;
                    else if (g == 50 && words.TryGetValue('S', out var s)) maxRpm = s[^1];
                }
                else
                {
                    if (g == 90) absolute = true;
                    else if (g == 91) absolute = false;
                    else if (g == 43) lengthComp = true;
                    else if (g == 49) lengthComp = false;
                    else if (g == 98) returnToInitial = true;
                    else if (g == 99) returnToInitial = false;
                    else if (DrillCycles.Contains(g))
                    {
                        cycle = g;
                        initialZ = position.Z;
                    }
                }
            }

            if (words.TryGetValue('F', out var f))
            {
                feed = f[^1];
            }

            if (!lathe && ms.Contains(6))
            {
                toolChanged = true;
                lengthComp = false;
            }

            if (referenceReturn)
            {
                continue;
            }

            // ---- target
            GcodePoint target;
            if (lathe)
            {
                var zAbs = Last(words, 'Z');
                var xAbs = Last(words, 'X');
                var w = Last(words, 'W');
                var u = Last(words, 'U');
                if (zAbs is null && xAbs is null && w is null && u is null)
                {
                    continue;
                }

                target = new GcodePoint(
                    zAbs ?? position.X + (w ?? 0),
                    xAbs is { } x ? x / 2 : position.Y + (u ?? 0) / 2,
                    0);
            }
            else
            {
                if (!words.ContainsKey('X') && !words.ContainsKey('Y') && !words.ContainsKey('Z'))
                {
                    continue;
                }

                double Resolve(char axis, double current) => Last(words, axis) is { } value ? (absolute ? value : current + value) : current;

                if (cycle is not null)
                {
                    // Drilling cycle: Z and R are the hole bottom and the approach plane (absolute in G90).
                    if (words.ContainsKey('Z')) cycleZ = Resolve('Z', position.Z);
                    if (words.ContainsKey('R')) cycleR = absolute ? Last(words, 'R') ?? 0 : initialZ + (Last(words, 'R') ?? 0);
                    target = new GcodePoint(Resolve('X', position.X), Resolve('Y', position.Y), position.Z);
                }
                else
                {
                    target = new GcodePoint(Resolve('X', position.X), Resolve('Y', position.Y), Resolve('Z', position.Z));
                }
            }

            // ---- mill drilling cycle
            if (!lathe && cycle is not null)
            {
                if (cycleZ is not { } bottom || cycleR is not { } approach)
                {
                    Warn(line, "Ciclo de taladrado sin Z (fondo) o sin R (plano de aproximación).");
                    continue;
                }

                if (feed is not > 0) Warn(line, "Ciclo de taladrado sin avance F.", "drill-feed");
                if (toolChanged && !lengthComp) Warn(line, "Taladrado tras un cambio de herramienta sin G43 H: la longitud no está compensada.", "g43");
                if (target.X != position.X || target.Y != position.Y) AddSegment(GcodeSegmentKind.Rapid, line, [target with { Z = position.Z }]);
                AddSegment(GcodeSegmentKind.Rapid, line, [position with { Z = approach }]);
                AddSegment(GcodeSegmentKind.Cut, line, [position with { Z = bottom }]);
                AddSegment(GcodeSegmentKind.Rapid, line, [position with { Z = returnToInitial ? Math.Max(initialZ, approach) : approach }]);
                continue;
            }

            // ---- warnings
            var isCut = motion != 0;
            if (isCut && feed is not > 0)
            {
                Warn(line, "Movimiento de corte sin avance F definido.");
            }

            if (!lathe)
            {
                if (toolChanged && !lengthComp && target.Z != position.Z)
                {
                    Warn(line, "Movimiento en Z tras un cambio de herramienta sin G43 H: el control no compensa la longitud de la herramienta.", "g43");
                }

                if (motion == 0 && position.Z < 0 && (target.X != position.X || target.Y != position.Y))
                {
                    Warn(line, "G00 en XY con la herramienta dentro del material (Z < 0): riesgo de colisión.");
                }
                else if (motion == 0 && target.Z < 0 && target.Z < position.Z)
                {
                    Warn(line, "G00 bajando por debajo de Z0: la entrada en el material se hace con G01.");
                }

                if (motion == 1 && target.Z > 0 && position.Z > 0)
                {
                    Warn(line, "G01 por encima de la pieza (Z > 0): corte en el aire.");
                }
            }
            else if (isCut && css && maxRpm is null)
            {
                Warn(line, "G96 activo sin límite G50 S: al acercarse al centro las rpm crecerían sin límite.", "g50");
            }

            // ---- geometry
            IReadOnlyList<GcodePoint> points;
            if (motion is 2 or 3)
            {
                var clockwise = motion == 2;
                (double X, double Y)? center = null;
                var i = Last(words, 'I');
                var j = Last(words, 'J');
                var k = Last(words, 'K');
                var r = Last(words, 'R');
                if (lathe && (i is not null || k is not null))
                {
                    center = (position.X + (k ?? 0), position.Y + (i ?? 0));
                }
                else if (!lathe && (i is not null || j is not null))
                {
                    center = (position.X + (i ?? 0), position.Y + (j ?? 0));
                }
                else if (r is { } radius)
                {
                    center = RadiusCenter(position, target, radius, clockwise);
                    if (center is null) Warn(line, "Radio R incompatible con los puntos inicial y final.");
                }
                else
                {
                    Warn(line, lathe ? "Arco sin centro (I/K) ni radio (R)." : "Arco sin centro (I/J) ni radio (R).");
                }

                points = center is { } c ? ArcPoints(position, target, c, clockwise, arcStep) : [target];
            }
            else
            {
                points = [target];
            }

            AddSegment(isCut ? GcodeSegmentKind.Cut : GcodeSegmentKind.Rapid, line, points);
        }

        return new GcodeResult(segments, warnings);
    }

    private static string StripComments(string raw)
        => LineComment().Replace(Comment().Replace(raw, string.Empty), string.Empty).Trim().ToUpperInvariant();

    private static Dictionary<char, List<double>> ParseWords(string block)
    {
        var words = new Dictionary<char, List<double>>();
        foreach (Match match in Word().Matches(block))
        {
            var letter = match.Groups[1].Value[0];
            var value = double.Parse(match.Groups[2].Value, NumberStyles.Float, CultureInfo.InvariantCulture);
            if (!words.TryGetValue(letter, out var list))
            {
                list = new List<double>();
                words[letter] = list;
            }

            list.Add(value);
        }

        return words;
    }

    private static double? Last(Dictionary<char, List<double>> words, char letter)
        => words.TryGetValue(letter, out var values) && values.Count > 0 ? values[^1] : null;

    private static List<GcodePoint> ArcPoints(GcodePoint start, GcodePoint end, (double X, double Y) center, bool clockwise, double arcStep)
    {
        var radius = Math.Sqrt(Math.Pow(start.X - center.X, 2) + Math.Pow(start.Y - center.Y, 2));
        var a0 = Math.Atan2(start.Y - center.Y, start.X - center.X);
        var a1 = Math.Atan2(end.Y - center.Y, end.X - center.X);
        if (clockwise)
        {
            if (a1 >= a0) a1 -= Math.PI * 2;
        }
        else if (a1 <= a0)
        {
            a1 += Math.PI * 2;
        }

        var steps = Math.Max(8, (int)Math.Ceiling(Math.Abs(a1 - a0) / arcStep));
        var points = new List<GcodePoint>(steps);
        for (var i = 1; i <= steps; i++)
        {
            var t = i / (double)steps;
            var angle = a0 + (a1 - a0) * t;
            points.Add(new GcodePoint(
                center.X + radius * Math.Cos(angle),
                center.Y + radius * Math.Sin(angle),
                start.Z + (end.Z - start.Z) * t));
        }

        return points;
    }

    private static (double X, double Y)? RadiusCenter(GcodePoint start, GcodePoint end, double r, bool clockwise)
    {
        var dx = end.X - start.X;
        var dy = end.Y - start.Y;
        var d = Math.Sqrt(dx * dx + dy * dy);
        if (d == 0 || Math.Abs(r) < d / 2 - 1e-9)
        {
            return null;
        }

        var h = Math.Sqrt(Math.Max(0, r * r - Math.Pow(d / 2, 2)));
        var sign = (clockwise ? -1 : 1) * (r > 0 ? 1 : -1);
        return (start.X + dx / 2 + sign * h * -dy / d, start.Y + dy / 2 + sign * h * dx / d);
    }

    [GeneratedRegex(@"\([^)]*\)")]
    private static partial Regex Comment();

    [GeneratedRegex(";.*$")]
    private static partial Regex LineComment();

    [GeneratedRegex(@"([A-Z])\s*([+-]?\d*\.?\d+)")]
    private static partial Regex Word();

    [GeneratedRegex(@"^O\d+")]
    private static partial Regex ProgramNumber();
}

/// <summary>Where two toolpaths disagree, if they do.</summary>
public sealed record GcodePathMatch(bool Matches, GcodePoint? Missing, GcodePoint? Extra);

/// <summary>
/// Compares what two programs cut, regardless of how they are written: order of operations, direction of travel,
/// I/J or R, absolute or incremental. Only the cut that is inside the material counts (Z ≤ 0 on a mill, in front
/// of the face Z0 on a lathe), so approach heights and lead-ins above the part are free. The test is a symmetric
/// Hausdorff distance between the two sets of cuts.
/// </summary>
public static class GcodePathComparer
{
    public const double Tolerance = 0.05;

    private const double Epsilon = 1e-6;

    public static GcodePathMatch Compare(GcodeResult expected, GcodeResult actual, bool lathe, double tolerance = Tolerance)
    {
        var target = MaterialCuts(expected, lathe);
        var learner = MaterialCuts(actual, lathe);

        var missing = Farthest(target, learner, tolerance);
        var extra = Farthest(learner, target, tolerance);
        return new GcodePathMatch(missing is null && extra is null, missing, extra);
    }

    private static List<(GcodePoint A, GcodePoint B)> MaterialCuts(GcodeResult result, bool lathe)
    {
        double Outside(GcodePoint p) => lathe ? p.X : p.Z;

        var pieces = new List<(GcodePoint, GcodePoint)>();
        foreach (var segment in result.Segments.Where(s => s.Kind == GcodeSegmentKind.Cut))
        {
            for (var i = 1; i < segment.Points.Count; i++)
            {
                var a = segment.Points[i - 1];
                var b = segment.Points[i];
                var oa = Outside(a);
                var ob = Outside(b);
                if (oa > Epsilon && ob > Epsilon)
                {
                    continue;
                }

                if (oa > Epsilon) a = Lerp(a, b, oa / (oa - ob));
                else if (ob > Epsilon) b = Lerp(a, b, oa / (oa - ob));
                pieces.Add((a, b));
            }
        }

        return pieces;
    }

    /// <summary>The sample of <paramref name="from"/> farthest from <paramref name="to"/>, if beyond the tolerance.</summary>
    private static GcodePoint? Farthest(List<(GcodePoint A, GcodePoint B)> from, List<(GcodePoint A, GcodePoint B)> to, double tolerance)
    {
        if (from.Count == 0)
        {
            return null;
        }

        if (to.Count == 0)
        {
            return from[0].A;
        }

        var total = from.Sum(p => Distance(p.A, p.B));
        var step = Math.Max(0.25, total / 4000);
        GcodePoint? worst = null;
        var worstDistance = tolerance;

        foreach (var (a, b) in from)
        {
            var samples = Math.Max(1, (int)Math.Ceiling(Distance(a, b) / step));
            for (var i = 0; i <= samples; i++)
            {
                var point = Lerp(a, b, i / (double)samples);
                var nearest = double.MaxValue;
                foreach (var (c, d) in to)
                {
                    nearest = Math.Min(nearest, DistanceToSegment(point, c, d));
                    if (nearest <= tolerance) break;
                }

                if (nearest > worstDistance)
                {
                    worstDistance = nearest;
                    worst = point;
                }
            }
        }

        return worst;
    }

    private static GcodePoint Lerp(GcodePoint a, GcodePoint b, double t)
        => new(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t, a.Z + (b.Z - a.Z) * t);

    private static double Distance(GcodePoint a, GcodePoint b)
        => Math.Sqrt(Math.Pow(b.X - a.X, 2) + Math.Pow(b.Y - a.Y, 2) + Math.Pow(b.Z - a.Z, 2));

    private static double DistanceToSegment(GcodePoint p, GcodePoint a, GcodePoint b)
    {
        var abx = b.X - a.X;
        var aby = b.Y - a.Y;
        var abz = b.Z - a.Z;
        var lengthSquared = abx * abx + aby * aby + abz * abz;
        var t = lengthSquared == 0 ? 0 : Math.Clamp(((p.X - a.X) * abx + (p.Y - a.Y) * aby + (p.Z - a.Z) * abz) / lengthSquared, 0, 1);
        return Distance(p, new GcodePoint(a.X + abx * t, a.Y + aby * t, a.Z + abz * t));
    }
}

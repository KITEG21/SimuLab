using System.Globalization;

namespace SimuLab.Infrastructure.Services;

/// <summary>One concrete question: options with the correct one first (the caller shuffles them).</summary>
public sealed record QuestionInstance(string Prompt, IReadOnlyList<string> Options, string Explanation);

/// <summary>
/// Parametric questions: every attempt gets new numbers, so memorising a previous solution does not help.
/// Distractors are the results of typical mistakes (forgetting π, radius vs diameter, forgetting the number of
/// teeth…), which keeps them plausible and the same length as the correct answer.
/// </summary>
public static class QuestionGenerators
{
    private static readonly CultureInfo En = CultureInfo.GetCultureInfo("en-US");

    private static readonly Dictionary<string, Func<Random, QuestionInstance>> Generators = new()
    {
        ["rpm"] = Rpm,
        ["table-feed"] = TableFeed,
        ["limited-vc"] = LimitedVc,
        ["taylor"] = Taylor,
        ["lathe-depth"] = LatheDepth,
        ["gcode-incremental"] = GcodeIncremental,
        ["arc-center"] = ArcCenter,
        ["work-offset"] = WorkOffset,
        ["wear-offset"] = WearOffset,
        ["lathe-css-rpm"] = LatheCssRpm,
        ["turning-time"] = TurningTime,
        ["scallop"] = Scallop,
        ["bolt-circle"] = BoltCircle,
        ["cp"] = Cp,
        ["cpk"] = Cpk,
        ["thermal"] = Thermal,
        ["ma-scaling"] = MaScaling,
        ["scan-time"] = ScanTime,
        ["availability"] = Availability,
        ["performance"] = Performance,
        ["oee"] = Oee,
        ["quality"] = Quality,
        ["exp-growth"] = ExpGrowth,
        ["logistic-step"] = LogisticStep,
        ["cross-prob"] = CrossProbability,
        ["dihybrid-prob"] = DihybridProbability,
        ["lv-equilibrium"] = LvEquilibrium,
        ["lv-growth"] = LvGrowth,
        ["mm-velocity"] = MmVelocity,
        ["competitive-km"] = CompetitiveKm,
    };

    public static IReadOnlyCollection<string> Keys => Generators.Keys;

    public static bool Exists(string key) => Generators.ContainsKey(key);

    public static QuestionInstance Generate(string key, Random random)
    {
        if (!Generators.TryGetValue(key, out var generator))
        {
            throw new InvalidOperationException($"Unknown question generator '{key}'.");
        }

        // Rare parameter combinations can make two options print the same: draw again.
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var instance = generator(random);
            if (instance.Options.Distinct().Count() == instance.Options.Count)
            {
                return instance;
            }
        }

        throw new InvalidOperationException($"Generator '{key}' could not produce distinct options.");
    }

    // ---------------------------------------------------------------- helpers

    private static T Pick<T>(Random r, params T[] values) => values[r.Next(values.Length)];

    private static int Between(Random r, int min, int max, int step = 1) => min + step * r.Next((max - min) / step + 1);

    private static string N(double value, int decimals = 0) => value.ToString("N" + decimals, En);

    private static QuestionInstance Q(string prompt, string explanation, params string[] options) => new(prompt, options, explanation);

    // ---------------------------------------------------------------- machining

    private static QuestionInstance Rpm(Random r)
    {
        var vc = Between(r, 80, 300, 10);
        var d = Pick(r, 6, 8, 10, 12, 16, 20);
        var n = 1000.0 * vc / (Math.PI * d);
        return Q(
            $"A Ø{d} mm end mill must cut at Vc = {vc} m/min. How fast must the spindle turn?",
            $"n = 1000 · Vc / (π · D) = 1000 · {vc} / (π · {d}) ≈ {N(n)} rpm. Without π you would get {N(1000.0 * vc / d)} rpm.",
            $"{N(n)} rpm", $"{N(1000.0 * vc / d)} rpm", $"{N(2 * n)} rpm", $"{N(n / 2)} rpm");
    }

    private static QuestionInstance TableFeed(Random r)
    {
        var n = Between(r, 1500, 9000, 500);
        var z = Pick(r, 2, 3, 4, 6);
        var fz = Pick(r, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1);
        var f = n * fz * z;
        return Q(
            $"A {z}-flute end mill turns at {N(n)} rpm with fz = {N(fz, 2)} mm/tooth. What table feed F should be programmed?",
            $"F = n · fz · z = {N(n)} · {N(fz, 2)} · {z} = {N(f)} mm/min. Forgetting the flutes gives {N(n * fz)} mm/min.",
            $"{N(f)} mm/min", $"{N(n * fz)} mm/min", $"{N(f * 2)} mm/min", $"{N(f / 60, 1)} mm/min");
    }

    private static QuestionInstance LimitedVc(Random r)
    {
        var d = Pick(r, 4, 5, 6, 8);
        var vc = Between(r, 200, 400, 20);
        var max = Pick(r, 6000, 8000, 10000, 12000);
        var ideal = 1000.0 * vc / (Math.PI * d);
        if (ideal <= max)
        {
            max = (int)(Math.Floor(ideal / 1000) * 1000) - 1000;
        }

        var real = Math.PI * d * max / 1000;
        return Q(
            $"You program Vc = {vc} m/min with a Ø{d} mm end mill, but the machine only reaches {N(max)} rpm. What cutting speed are you actually running?",
            $"The ideal speed would be {N(ideal)} rpm; capped at {N(max)} rpm, Vc = π · D · n / 1000 = π · {d} · {N(max)} / 1000 ≈ {N(real)} m/min.",
            $"{N(real)} m/min", $"{N(vc)} m/min", $"{N(real / 2)} m/min", $"{N(real * 2)} m/min");
    }

    private static QuestionInstance Taylor(Random r)
    {
        var up = Pick(r, 10, 15, 20, 25, 30);
        var (material, n) = Pick(r, ("carbide", 0.25), ("HSS", 0.125));
        var factor = Math.Pow(1 + up / 100.0, -1 / n);
        string Pct(double value) => $"{N(value * 100)} % of the original life";
        return Q(
            $"With a {material} tool (Taylor exponent n = {N(n, n < 0.2 ? 3 : 2)}) you raise the cutting speed by {up} %. How long does the tool last now?",
            $"From V·Tⁿ = C it follows that T ∝ V^(−1/n): (1 + {N(up / 100.0, 2)})^(−{N(1 / n)}) ≈ {N(factor, 2)}. A small speed increase burns a lot of tool life.",
            Pct(factor), Pct(1 - up / 100.0), Pct(1 / (1 + up / 100.0)), Pct(Math.Pow(1 + up / 100.0, -n)));
    }

    private static QuestionInstance LatheDepth(Random r)
    {
        var from = Between(r, 30, 80, 2);
        var cut = Pick(r, 1, 2, 3, 4, 5, 6);
        var to = from - cut;
        return Q(
            $"On a lathe programmed in diameter, the tool goes from X{from} to X{to} in one turning pass. What depth of cut is that on the radius?",
            $"X is a diameter: {from} − {to} = {cut} mm on the diameter, that is, {N(cut / 2.0, 1)} mm on the radius.",
            $"{N(cut / 2.0, 1)} mm", $"{N(cut, 1)} mm", $"{N(cut / 4.0, 2)} mm", $"{N(to / 2.0, 1)} mm");
    }

    private static QuestionInstance GcodeIncremental(Random r)
    {
        var a = Between(r, 5, 60, 5);
        var b = Between(r, 5, 40, 5);
        var c = Pick(r, -15, -10, -5, 5, 10, 15, 20);
        return Q(
            $"The blocks `G90 G01 X{a}. F300.`, `G91 X{b}.` and `X{c}.` run in that order. At which X does the tool end up?",
            $"G91 is modal: after X{a} (absolute), {b} and {c} are added: X = {a + b + c}.",
            $"X{a + b + c}", $"X{c}", $"X{a + b}", $"X{b + c}");
    }

    private static QuestionInstance ArcCenter(Random r)
    {
        var x0 = Between(r, 0, 60, 10);
        var y0 = Between(r, 0, 40, 10);
        var i = Pick(r, -30, -20, -15, -10, 10, 15, 20, 30);
        var j = Pick(r, -20, -10, 0, 10, 20);
        return Q(
            $"The tool is at X{x0} Y{y0} and the block is `G02 … I{i}. J{j}.`. Where is the centre of the arc?",
            $"I and J are incremental from the start point: centre = (X{x0} + {i}, Y{y0} + {j}) = X{x0 + i} Y{y0 + j}.",
            $"X{x0 + i} Y{y0 + j}", $"X{i} Y{j}", $"X{x0 - i} Y{y0 - j}", $"X{x0 + j} Y{y0 + i}");
    }

    private static QuestionInstance WorkOffset(Random r)
    {
        var offset = -Between(r, 200, 500, 5) - 0.5 * r.Next(2);
        var x = Between(r, 10, 80, 5);
        return Q(
            $"The G54 work zero is at X{N(offset, 3)} (machine coordinates). The program commands `G54 G00 X{x}.`. At which machine X does the tool stop?",
            $"Machine position = offset + programmed value = {N(offset, 3)} + {x} = {N(offset + x, 3)}.",
            $"X{N(offset + x, 3)}", $"X{N(offset - x, 3)}", $"X{N(-offset + x, 3)}", $"X{N(x, 3)}");
    }

    private static QuestionInstance WearOffset(Random r)
    {
        var error = Pick(r, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08);
        var outside = r.Next(2) == 0;
        var part = outside ? "An outside contour measures" : "A pocket measures";
        var sign = outside ? -1 : 1;
        string Mm(double v) => $"{(v > 0 ? "+" : "")}{N(v, 3)} mm";
        return Q(
            $"{part} {N(error, 2)} mm more than intended in diameter (or width). How much do you correct the cutter's radius wear offset (D)?",
            outside
                ? $"An oversized outside contour means the tool stayed too far away: each side carries half the error, so the effective radius must go down by {Mm(-error / 2)}."
                : $"An oversized pocket means the tool cut too much: each wall moved by half the error, so the effective radius must go up by {Mm(error / 2)} to cut less.",
            Mm(sign * error / 2), Mm(sign * error), Mm(-sign * error / 2), Mm(-sign * error));
    }

    private static QuestionInstance LatheCssRpm(Random r)
    {
        var vc = Between(r, 120, 260, 20);
        var limit = Pick(r, 2500, 3000, 3500, 4000);
        var d = Pick(r, 8, 10, 12, 16, 20, 30, 40, 60);
        var ideal = 1000.0 * vc / (Math.PI * d);
        var real = Math.Min(ideal, limit);
        return Q(
            $"The lathe runs with `G50 S{limit}` and `G96 S{vc}`. How many rpm does it turn when the tool is at Ø{d} mm?",
            ideal > limit
                ? $"G96 would ask for 1000 · {vc} / (π · {d}) ≈ {N(ideal)} rpm, but G50 caps it at {N(limit)} rpm."
                : $"n = 1000 · {vc} / (π · {d}) ≈ {N(ideal)} rpm, below the G50 limit of {N(limit)} rpm.",
            $"{N(real)} rpm",
            ideal > limit ? $"{N(ideal)} rpm" : $"{N(limit)} rpm",
            $"{N(1000.0 * vc / d)} rpm",
            $"{N(real / 2)} rpm");
    }

    private static QuestionInstance TurningTime(Random r)
    {
        var length = Between(r, 40, 200, 10);
        var f = Pick(r, 0.1, 0.15, 0.2, 0.25, 0.3);
        var n = Between(r, 800, 2400, 200);
        var minutes = length / (f * n);
        return Q(
            $"You turn {length} mm with G97 S{n} and G99 F{N(f, 2)}. How long does the pass take?",
            $"F = n · f = {n} · {N(f, 2)} = {N(n * f)} mm/min; t = {length} / {N(n * f)} = {N(minutes, 3)} min ≈ {N(minutes * 60, 1)} s.",
            $"{N(minutes * 60, 1)} s", $"{N(minutes, 2)} s", $"{N(length / (double)n * 60, 1)} s", $"{N(minutes * 120, 1)} s");
    }

    private static QuestionInstance Scallop(Random r)
    {
        var radius = Pick(r, 3, 4, 5, 6);
        var height = Pick(r, 0.002, 0.003, 0.005, 0.008, 0.01);
        var step = Math.Sqrt(8 * radius * height);
        return Q(
            $"You finish with a Ø{2 * radius} mm ball-nose end mill and the drawing allows a {N(height, 3)} mm scallop. What is the maximum stepover? (h ≈ s² / 8R)",
            $"s = √(8 · R · h) = √(8 · {radius} · {N(height, 3)}) ≈ {N(step, 3)} mm. Using the diameter instead of the radius would give {N(Math.Sqrt(16 * radius * height), 3)} mm.",
            $"{N(step, 3)} mm", $"{N(Math.Sqrt(16 * radius * height), 3)} mm", $"{N(8 * radius * height, 3)} mm", $"{N(step / 2, 3)} mm");
    }

    private static QuestionInstance BoltCircle(Random r)
    {
        var holes = Pick(r, 4, 5, 6, 8, 10, 12);
        var radius = Pick(r, 20, 25, 30, 40, 50);
        var centre = Pick(r, 0, 50, 100);
        var start = Pick(r, 0, 15, 30, 45);
        var index = Between(r, 1, holes - 1);
        double Rad(double degrees) => degrees * Math.PI / 180;
        double Clean(double value) => Math.Abs(value) < 0.005 ? 0 : value;
        var angle = start + index * 360.0 / holes;
        var x = Clean(centre + radius * Math.Cos(Rad(angle)));
        return Q(
            $"A bolt circle of {holes} holes with radius {radius} mm is centred at X{centre} Y0 and the first hole (number 0) is at {start}°. Holes are numbered counterclockwise. What is the X of hole number {index}?",
            $"Angle = {start} + {index} · 360 / {holes} = {N(angle, 1)}°; X = {centre} + {radius} · cos {N(angle, 1)}° ≈ {N(x, 2)}.",
            $"X{N(x, 2)}",
            $"X{N(Clean(centre + radius * Math.Sin(Rad(angle))), 2)}",
            $"X{N(Clean(radius * Math.Cos(Rad(angle))), 2)}",
            $"X{N(Clean(centre + radius * Math.Cos(Rad(start + (index + 1) * 360.0 / holes))), 2)}");
    }

    // ---------------------------------------------------------------- metrology

    private static QuestionInstance Cp(Random r)
    {
        var tolerance = Pick(r, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12);
        var sigma = Pick(r, 0.004, 0.005, 0.006, 0.008, 0.01);
        var cp = tolerance / (6 * sigma);
        return Q(
            $"A dimension has a total tolerance of {N(tolerance, 2)} mm and the process has σ = {N(sigma, 3)} mm. What is Cp?",
            $"Cp = tolerance / (6σ) = {N(tolerance, 2)} / {N(6 * sigma, 3)} ≈ {N(cp, 2)}.",
            N(cp, 2), N(tolerance / (3 * sigma), 2), N(6 * sigma / tolerance, 2), N(tolerance / sigma, 2));
    }

    private static QuestionInstance Cpk(Random r)
    {
        var nominal = Pick(r, 20, 25, 30, 40, 50);
        var half = Pick(r, 0.02, 0.03, 0.05);
        var sigma = Pick(r, 0.004, 0.005, 0.006);
        var shift = Pick(r, -1, 1) * Pick(r, 0.005, 0.01, 0.015);
        var mean = nominal + shift;
        var usl = nominal + half;
        var lsl = nominal - half;
        var cpk = Math.Min(usl - mean, mean - lsl) / (3 * sigma);
        var far = Math.Max(usl - mean, mean - lsl) / (3 * sigma);
        var cp = 2 * half / (6 * sigma);
        return Q(
            $"Dimension {nominal} ±{N(half, 2)} mm. The process has a mean of {N(mean, 3)} mm and σ = {N(sigma, 3)} mm. What is Cpk?",
            $"Cpk = min(USL − μ, μ − LSL) / 3σ = {N(Math.Min(usl - mean, mean - lsl), 3)} / {N(3 * sigma, 3)} ≈ {N(cpk, 2)}. Cp ({N(cp, 2)}) ignores the off-centre shift.",
            N(cpk, 2), N(cp, 2), N(far, 2), N(cpk / 2, 2));
    }

    private static QuestionInstance Thermal(Random r)
    {
        var length = Between(r, 50, 300, 25);
        var delta = Pick(r, 5, 8, 10, 12, 15);
        var microns = 11.5e-6 * length * delta * 1000;
        return Q(
            $"You measure a {length} mm steel part at {20 + delta} °C instead of 20 °C. How much longer is it because of thermal expansion? (α ≈ 11.5 µm/m·K)",
            $"ΔL = α · L · ΔT = 11.5·10⁻⁶ · {length} mm · {delta} K ≈ {N(microns, 1)} µm.",
            $"{N(microns, 1)} µm", $"{N(microns * 10, 1)} µm", $"{N(microns / 10, 2)} µm", $"{N(microns * 2, 1)} µm");
    }

    // ---------------------------------------------------------------- automation

    private static QuestionInstance MaScaling(Random r)
    {
        var (unit, range) = Pick(r, ("bar", 10), ("bar", 16), ("°C", 200), ("°C", 150), ("mm", 500));
        var current = Pick(r, 6, 8, 10, 12, 14, 16, 18);
        var value = (current - 4) / 16.0 * range;
        return Q(
            $"A 0–{range} {unit} transmitter with a 4–20 mA output reads {current} mA. What value does it indicate?",
            $"Value = (I − 4) / 16 · range = ({current} − 4) / 16 · {range} = {N(value, 1)} {unit}.",
            $"{N(value, 1)} {unit}", $"{N(current / 20.0 * range, 1)} {unit}", $"{N((current - 4) / 20.0 * range, 1)} {unit}", $"{N(current / 16.0 * range, 1)} {unit}");
    }

    private static QuestionInstance ScanTime(Random r)
    {
        var scan = Pick(r, 5, 8, 10, 15, 20);
        var filter = Pick(r, 2, 3, 5, 10);
        var worst = 2 * scan + filter;
        return Q(
            $"A PLC has a {scan} ms scan cycle and the input has a {filter} ms filter. What is, roughly, the worst-case input → output response time?",
            $"In the worst case the signal changes right after the inputs are read: it waits a full cycle until the next read and another until the output is written. 2 · {scan} + {filter} = {worst} ms.",
            $"{worst} ms", $"{scan} ms", $"{scan + filter} ms", $"{2 * scan} ms");
    }

    // ---------------------------------------------------------------- OEE

    private static QuestionInstance Availability(Random r)
    {
        var window = Pick(r, 3600, 4800, 7200, 28800);
        var planned = Pick(r, 300, 600, 900, 1200);
        var unplanned = Pick(r, 180, 300, 450, 600, 900);
        var a = (window - planned - unplanned) / (double)(window - planned);
        string P(double v) => $"{N(v * 100, 1)} %";
        return Q(
            $"A {N(window)} s window with {N(planned)} s of planned maintenance and {N(unplanned)} s of breakdowns. What is the availability?",
            $"Planned time = {N(window)} − {N(planned)} = {N(window - planned)} s; operating = {N(window - planned - unplanned)} s; {N(window - planned - unplanned)} / {N(window - planned)} = {P(a)}.",
            P(a), P((window - planned - unplanned) / (double)window), P((window - unplanned) / (double)window), P(unplanned / (double)(window - planned)));
    }

    private static QuestionInstance Performance(Random r)
    {
        var cycle = Pick(r, 5, 6, 8, 10, 12);
        var operating = Pick(r, 1800, 2700, 3000, 3600);
        var parts = (int)(operating / (double)cycle * Pick(r, 0.7, 0.75, 0.8, 0.85, 0.9));
        var p = cycle * parts / (double)operating;
        string P(double v) => $"{N(v * 100, 1)} %";
        return Q(
            $"Ideal cycle {cycle} s; the machine produced {parts} parts in {N(operating)} s of operating time. What is the performance?",
            $"Performance = ideal cycle · parts / operating time = {cycle} · {parts} / {N(operating)} = {P(p)}.",
            P(p), P(1 / p), P(p * p), P(Math.Min(0.99, p + 0.08)));
    }

    private static QuestionInstance Oee(Random r)
    {
        var a = Pick(r, 0.85, 0.88, 0.9, 0.92, 0.95);
        var p = Pick(r, 0.8, 0.85, 0.9, 0.93);
        var q = Pick(r, 0.95, 0.97, 0.98, 0.99);
        string P(double v) => $"{N(v * 100, 1)} %";
        return Q(
            $"Availability {P(a)}, performance {P(p)} and quality {P(q)}. What is the OEE?",
            $"OEE = {N(a, 2)} · {N(p, 2)} · {N(q, 2)} = {P(a * p * q)}. The average ({P((a + p + q) / 3)}) hides how much is lost.",
            P(a * p * q), P((a + p + q) / 3), P(a * p), P(Math.Min(a, Math.Min(p, q))));
    }

    private static QuestionInstance Quality(Random r)
    {
        var total = Between(r, 120, 600, 20);
        var scrap = Between(r, 3, 30);
        var q = (total - scrap) / (double)total;
        string P(double v) => $"{N(v * 100, 1)} %";
        return Q(
            $"Out of {total} parts produced, {scrap} are scrap. What is the quality?",
            $"Quality = good / total = {total - scrap} / {total} = {P(q)}.",
            P(q), P(scrap / (double)total), P((total - scrap) / (double)(total + scrap)), P(1 - scrap / (double)(total - scrap)));
    }

    // ---------------------------------------------------------------- biology

    private static QuestionInstance ExpGrowth(Random r)
    {
        var n0 = Pick(r, 50, 100, 200, 500);
        var rate = Pick(r, 0.1, 0.2, 0.25, 0.5);
        var t = Pick(r, 2, 3, 4);
        var n = n0 * Math.Pow(1 + rate, t);
        return Q(
            $"A population of {n0} individuals grows exponentially with r = {N(rate, 2)} per generation. How many will there be after {t} generations?",
            $"N(t) = N₀ · (1 + r)ᵗ = {n0} · {N(1 + rate, 2)}^{t} ≈ {N(n)}. Adding r·N₀ every generation (linear growth) would give {N(n0 * (1 + rate * t))}.",
            N(n), N(n0 * (1 + rate * t)), N(n0 * Math.Pow(1 + rate, t - 1)), N(n0 * rate * t));
    }

    private static QuestionInstance LogisticStep(Random r)
    {
        var k = Pick(r, 500, 1000, 2000);
        var n = (int)(k * Pick(r, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75));
        var rate = Pick(r, 0.2, 0.3, 0.4, 0.5);
        var dn = rate * n * (1 - n / (double)k);
        return Q(
            $"Discrete logistic model with r = {N(rate, 1)} and K = {N(k)}. If N = {N(n)}, how much does the population grow in the next generation?",
            $"ΔN = r · N · (1 − N/K) = {N(rate, 1)} · {N(n)} · (1 − {N(n)}/{N(k)}) = {N(dn)}.",
            N(dn), N(rate * n), N(rate * n * n / k), N(rate * (k - n)));
    }

    private static QuestionInstance CrossProbability(Random r)
    {
        var parents = new[] { "AA", "Aa", "aa" };
        string a, b;
        do
        {
            a = Pick(r, parents);
            b = Pick(r, parents);
        } while (a == "AA" && b == "AA");

        double Recessive(string g) => g.Count(c => c == 'a') / 2.0;
        var p = Recessive(a) * Recessive(b);
        var all = new[] { 0.0, 0.25, 0.5, 0.75, 1.0 };
        string P(double v) => $"{N(v * 100)} %";
        var distractors = all.Where(v => Math.Abs(v - p) > 1e-9).OrderBy(_ => r.Next()).Take(3).Select(P);
        return Q(
            $"Cross {a} × {b}, with A dominant over a. What proportion of the offspring shows the recessive phenotype?",
            $"An offspring must receive a from both parents: {N(Recessive(a), 2)} · {N(Recessive(b), 2)} = {P(p)}.",
            new[] { P(p) }.Concat(distractors).ToArray());
    }

    private static QuestionInstance DihybridProbability(Random r)
    {
        var classes = new (string Label, int Ninths)[]
        {
            ("dominant for both traits", 9),
            ("dominant for A and recessive for B", 3),
            ("recessive for A and dominant for B", 3),
            ("recessive for both traits", 1),
        };
        var target = Pick(r, classes);
        var others = new[] { 9, 3, 1, 4, 6, 12 }.Where(v => v != target.Ninths).OrderBy(_ => r.Next()).Take(3);
        return Q(
            $"In an AaBb × AaBb cross with independent assortment, what fraction of the offspring is {target.Label}?",
            $"Each trait splits 3/4 dominant and 1/4 recessive; the probabilities multiply: {target.Ninths}/16.",
            new[] { $"{target.Ninths}/16" }.Concat(others.Select(v => $"{v}/16")).ToArray());
    }

    private static QuestionInstance LvEquilibrium(Random r)
    {
        var alpha = Pick(r, 0.6, 0.8, 1.0, 1.2);
        var beta = Pick(r, 0.02, 0.04, 0.05);
        var gamma = Pick(r, 0.4, 0.6, 0.8, 1.0);
        var delta = Pick(r, 0.01, 0.02, 0.025);
        var prey = r.Next(2) == 0;
        var answer = prey ? gamma / delta : alpha / beta;
        return Q(
            $"Lotka–Volterra with α = {N(alpha, 1)}, β = {N(beta, 3)}, γ = {N(gamma, 1)} and δ = {N(delta, 3)}. How many {(prey ? "prey" : "predators")} are there at equilibrium?",
            prey
                ? $"x* = γ / δ = {N(gamma, 1)} / {N(delta, 3)} = {N(gamma / delta)}."
                : $"y* = α / β = {N(alpha, 1)} / {N(beta, 3)} = {N(alpha / beta)}.",
            N(answer), N(prey ? alpha / beta : gamma / delta), N(gamma / beta), N(alpha / delta));
    }

    private static QuestionInstance LvGrowth(Random r)
    {
        var alpha = Pick(r, 0.5, 0.8, 1.0);
        var beta = Pick(r, 0.02, 0.04, 0.05);
        var x = Between(r, 20, 60, 5);
        var y = Between(r, 5, 30, 5);
        var dx = alpha * x - beta * x * y;
        return Q(
            $"With α = {N(alpha, 1)} and β = {N(beta, 2)}, there are {x} prey and {y} predators. What is dx/dt (change in prey per unit of time)?",
            $"dx/dt = α·x − β·x·y = {N(alpha * x, 1)} − {N(beta * x * y, 1)} = {N(dx, 1)}.",
            N(dx, 1), N(alpha * x, 1), N(alpha * x + beta * x * y, 1), N(-beta * x * y, 1));
    }

    private static QuestionInstance MmVelocity(Random r)
    {
        var vmax = Between(r, 50, 200, 10);
        var km = Pick(r, 5, 10, 20, 25, 40);
        var s = Pick(r, 5, 10, 20, 40, 80, 100);
        var v = vmax * s / (double)(km + s);
        return Q(
            $"An enzyme has Vmax = {vmax} µmol/min and Km = {km} µM. What velocity does it reach at [S] = {s} µM?",
            $"v = Vmax · [S] / (Km + [S]) = {vmax} · {s} / ({km} + {s}) ≈ {N(v, 1)} µmol/min.",
            $"{N(v, 1)} µmol/min", $"{N(Math.Min(vmax * s / (double)km, 999), 1)} µmol/min", $"{N(vmax / 2.0, 1)} µmol/min", $"{N(vmax * km / (double)(km + s), 1)} µmol/min");
    }

    private static QuestionInstance CompetitiveKm(Random r)
    {
        var km = Pick(r, 5, 10, 20, 40);
        var ki = Pick(r, 5, 10, 20);
        var inhibitor = Pick(r, 5, 10, 20, 40);
        var apparent = km * (1 + inhibitor / (double)ki);
        return Q(
            $"Km = {km} µM. You add a competitive inhibitor with Ki = {ki} µM at [I] = {inhibitor} µM. What is the apparent Km?",
            $"Apparent Km = Km · (1 + [I]/Ki) = {km} · (1 + {inhibitor}/{ki}) = {N(apparent, 1)} µM. Vmax does not change.",
            $"{N(apparent, 1)} µM", $"{N(km, 1)} µM", $"{N(km * inhibitor / (double)ki, 1)} µM", $"{N(km / (1 + inhibitor / (double)ki), 1)} µM");
    }
}

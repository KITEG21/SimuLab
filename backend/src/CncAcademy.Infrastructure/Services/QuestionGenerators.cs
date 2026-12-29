using System.Globalization;

namespace CncAcademy.Infrastructure.Services;

/// <summary>One concrete question: options with the correct one first (the caller shuffles them).</summary>
public sealed record QuestionInstance(string Prompt, IReadOnlyList<string> Options, string Explanation);

/// <summary>
/// Parametric questions: every attempt gets new numbers, so memorising a previous solution does not help.
/// Distractors are the results of typical mistakes (forgetting π, radius vs diameter, forgetting the number of
/// teeth…), which keeps them plausible and the same length as the correct answer.
/// </summary>
public static class QuestionGenerators
{
    private static readonly CultureInfo Es = CultureInfo.GetCultureInfo("es-ES");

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

    private static string N(double value, int decimals = 0) => value.ToString("N" + decimals, Es);

    private static QuestionInstance Q(string prompt, string explanation, params string[] options) => new(prompt, options, explanation);

    // ---------------------------------------------------------------- mecanizado

    private static QuestionInstance Rpm(Random r)
    {
        var vc = Between(r, 80, 300, 10);
        var d = Pick(r, 6, 8, 10, 12, 16, 20);
        var n = 1000.0 * vc / (Math.PI * d);
        return Q(
            $"Una fresa de Ø{d} mm debe trabajar a Vc = {vc} m/min. ¿A qué velocidad debe girar el husillo?",
            $"n = 1000 · Vc / (π · D) = 1000 · {vc} / (π · {d}) ≈ {N(n)} rpm. Sin π saldría {N(1000.0 * vc / d)} rpm.",
            $"{N(n)} rpm", $"{N(1000.0 * vc / d)} rpm", $"{N(2 * n)} rpm", $"{N(n / 2)} rpm");
    }

    private static QuestionInstance TableFeed(Random r)
    {
        var n = Between(r, 1500, 9000, 500);
        var z = Pick(r, 2, 3, 4, 6);
        var fz = Pick(r, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1);
        var f = n * fz * z;
        return Q(
            $"Una fresa de {z} dientes gira a {N(n)} rpm con fz = {N(fz, 2)} mm/diente. ¿Qué avance de mesa F debe programarse?",
            $"F = n · fz · z = {N(n)} · {N(fz, 2)} · {z} = {N(f)} mm/min. Olvidar los dientes da {N(n * fz)} mm/min.",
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
            $"Programas Vc = {vc} m/min con una fresa de Ø{d} mm, pero la máquina solo llega a {N(max)} rpm. ¿A qué velocidad de corte trabajas realmente?",
            $"Las rpm ideales serían {N(ideal)}; limitadas a {N(max)} rpm, Vc = π · D · n / 1000 = π · {d} · {N(max)} / 1000 ≈ {N(real)} m/min.",
            $"{N(real)} m/min", $"{N(vc)} m/min", $"{N(real / 2)} m/min", $"{N(real * 2)} m/min");
    }

    private static QuestionInstance Taylor(Random r)
    {
        var up = Pick(r, 10, 15, 20, 25, 30);
        var (material, n) = Pick(r, ("metal duro", 0.25), ("HSS", 0.125));
        var factor = Math.Pow(1 + up / 100.0, -1 / n);
        string Pct(double value) => $"Al {N(value * 100)} % de la vida inicial";
        return Q(
            $"Con una herramienta de {material} (exponente de Taylor n = {N(n, n < 0.2 ? 3 : 2)}) subes la velocidad de corte un {up} %. ¿Cuánto dura ahora la herramienta?",
            $"De V·Tⁿ = C se obtiene T ∝ V^(−1/n): (1 + {N(up / 100.0, 2)})^(−{N(1 / n)}) ≈ {N(factor, 2)}. Una subida pequeña de velocidad consume mucha vida.",
            Pct(factor), Pct(1 - up / 100.0), Pct(1 / (1 + up / 100.0)), Pct(Math.Pow(1 + up / 100.0, -n)));
    }

    private static QuestionInstance LatheDepth(Random r)
    {
        var from = Between(r, 30, 80, 2);
        var cut = Pick(r, 1, 2, 3, 4, 5, 6);
        var to = from - cut;
        return Q(
            $"En un torno programado en diámetro, la herramienta pasa de X{from} a X{to} en una pasada de cilindrado. ¿Qué profundidad de corte da por el radio?",
            $"X es diámetro: {from} − {to} = {cut} mm de diámetro, es decir, {N(cut / 2.0, 1)} mm por el radio.",
            $"{N(cut / 2.0, 1)} mm", $"{N(cut, 1)} mm", $"{N(cut / 4.0, 2)} mm", $"{N(to / 2.0, 1)} mm");
    }

    private static QuestionInstance GcodeIncremental(Random r)
    {
        var a = Between(r, 5, 60, 5);
        var b = Between(r, 5, 40, 5);
        var c = Pick(r, -15, -10, -5, 5, 10, 15, 20);
        return Q(
            $"Se ejecutan en orden `G90 G01 X{a}. F300.`, `G91 X{b}.` y `X{c}.`. ¿En qué X termina la herramienta?",
            $"G91 es modal: tras X{a} (absoluto) se suman {b} y {c}: X = {a + b + c}.",
            $"X{a + b + c}", $"X{c}", $"X{a + b}", $"X{b + c}");
    }

    private static QuestionInstance ArcCenter(Random r)
    {
        var x0 = Between(r, 0, 60, 10);
        var y0 = Between(r, 0, 40, 10);
        var i = Pick(r, -30, -20, -15, -10, 10, 15, 20, 30);
        var j = Pick(r, -20, -10, 0, 10, 20);
        return Q(
            $"La herramienta está en X{x0} Y{y0} y el bloque es `G02 … I{i}. J{j}.`. ¿Dónde está el centro del arco?",
            $"I y J son incrementales desde el punto de inicio: centro = (X{x0} + {i}, Y{y0} + {j}) = X{x0 + i} Y{y0 + j}.",
            $"X{x0 + i} Y{y0 + j}", $"X{i} Y{j}", $"X{x0 - i} Y{y0 - j}", $"X{x0 + j} Y{y0 + i}");
    }

    private static QuestionInstance WorkOffset(Random r)
    {
        var offset = -Between(r, 200, 500, 5) - 0.5 * r.Next(2);
        var x = Between(r, 10, 80, 5);
        return Q(
            $"El cero de pieza G54 está en X{N(offset, 3)} (coordenadas de máquina). El programa manda `G54 G00 X{x}.`. ¿En qué X de máquina queda la herramienta?",
            $"Posición de máquina = offset + cota programada = {N(offset, 3)} + {x} = {N(offset + x, 3)}.",
            $"X{N(offset + x, 3)}", $"X{N(offset - x, 3)}", $"X{N(-offset + x, 3)}", $"X{N(x, 3)}");
    }

    private static QuestionInstance WearOffset(Random r)
    {
        var error = Pick(r, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08);
        var outside = r.Next(2) == 0;
        var part = outside ? "Un contorno exterior mide" : "Una cajera mide";
        var sign = outside ? -1 : 1;
        string Mm(double v) => $"{(v > 0 ? "+" : "")}{N(v, 3)} mm";
        return Q(
            $"{part} {N(error, 2)} mm más de lo previsto en diámetro (o ancho). ¿Cuánto corriges en el desgaste de radio (D) de la fresa?",
            outside
                ? $"Un exterior grande significa que la herramienta se quedó lejos: cada lado lleva la mitad del error, así que el radio efectivo debe bajar {Mm(-error / 2)}."
                : $"Una cajera grande significa que la herramienta cortó de más: cada pared se desplazó la mitad del error, así que el radio efectivo debe subir {Mm(error / 2)} para cortar menos.",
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
            $"El torno trabaja con `G50 S{limit}` y `G96 S{vc}`. ¿A cuántas rpm gira cuando la herramienta está en Ø{d} mm?",
            ideal > limit
                ? $"G96 pediría 1000 · {vc} / (π · {d}) ≈ {N(ideal)} rpm, pero G50 limita a {N(limit)} rpm."
                : $"n = 1000 · {vc} / (π · {d}) ≈ {N(ideal)} rpm, por debajo del límite de {N(limit)} rpm de G50.",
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
            $"Cilindras {length} mm con G97 S{n} y G99 F{N(f, 2)}. ¿Cuánto dura la pasada?",
            $"F = n · f = {n} · {N(f, 2)} = {N(n * f)} mm/min; t = {length} / {N(n * f)} = {N(minutes, 3)} min ≈ {N(minutes * 60, 1)} s.",
            $"{N(minutes * 60, 1)} s", $"{N(minutes, 2)} s", $"{N(length / (double)n * 60, 1)} s", $"{N(minutes * 120, 1)} s");
    }

    private static QuestionInstance Scallop(Random r)
    {
        var radius = Pick(r, 3, 4, 5, 6);
        var height = Pick(r, 0.002, 0.003, 0.005, 0.008, 0.01);
        var step = Math.Sqrt(8 * radius * height);
        return Q(
            $"Acabas con una fresa esférica de Ø{2 * radius} mm y el plano admite una cresta de {N(height, 3)} mm. ¿Qué paso lateral máximo programas? (h ≈ s² / 8R)",
            $"s = √(8 · R · h) = √(8 · {radius} · {N(height, 3)}) ≈ {N(step, 3)} mm. Con el diámetro en lugar del radio saldría {N(Math.Sqrt(16 * radius * height), 3)} mm.",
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
            $"Un círculo de {holes} taladros de radio {radius} mm tiene el centro en X{centre} Y0 y el primer agujero (número 0) a {start}°. Se numeran en sentido antihorario. ¿Cuál es la X del agujero número {index}?",
            $"Ángulo = {start} + {index} · 360 / {holes} = {N(angle, 1)}°; X = {centre} + {radius} · cos {N(angle, 1)}° ≈ {N(x, 2)}.",
            $"X{N(x, 2)}",
            $"X{N(Clean(centre + radius * Math.Sin(Rad(angle))), 2)}",
            $"X{N(Clean(radius * Math.Cos(Rad(angle))), 2)}",
            $"X{N(Clean(centre + radius * Math.Cos(Rad(start + (index + 1) * 360.0 / holes))), 2)}");
    }

    // ---------------------------------------------------------------- metrología

    private static QuestionInstance Cp(Random r)
    {
        var tolerance = Pick(r, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12);
        var sigma = Pick(r, 0.004, 0.005, 0.006, 0.008, 0.01);
        var cp = tolerance / (6 * sigma);
        return Q(
            $"Una cota tiene {N(tolerance, 2)} mm de tolerancia total y el proceso tiene σ = {N(sigma, 3)} mm. ¿Cuánto vale Cp?",
            $"Cp = tolerancia / (6σ) = {N(tolerance, 2)} / {N(6 * sigma, 3)} ≈ {N(cp, 2)}.",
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
            $"Cota {nominal} ±{N(half, 2)} mm. El proceso tiene media {N(mean, 3)} mm y σ = {N(sigma, 3)} mm. ¿Cuánto vale Cpk?",
            $"Cpk = mín(LSE − μ, μ − LIE) / 3σ = {N(Math.Min(usl - mean, mean - lsl), 3)} / {N(3 * sigma, 3)} ≈ {N(cpk, 2)}. El Cp ({N(cp, 2)}) ignora el descentrado.",
            N(cpk, 2), N(cp, 2), N(far, 2), N(cpk / 2, 2));
    }

    private static QuestionInstance Thermal(Random r)
    {
        var length = Between(r, 50, 300, 25);
        var delta = Pick(r, 5, 8, 10, 12, 15);
        var microns = 11.5e-6 * length * delta * 1000;
        return Q(
            $"Mides una pieza de acero de {length} mm a {20 + delta} °C en lugar de a 20 °C. ¿Cuánto más larga es por la dilatación? (α ≈ 11,5 µm/m·K)",
            $"ΔL = α · L · ΔT = 11,5·10⁻⁶ · {length} mm · {delta} K ≈ {N(microns, 1)} µm.",
            $"{N(microns, 1)} µm", $"{N(microns * 10, 1)} µm", $"{N(microns / 10, 2)} µm", $"{N(microns * 2, 1)} µm");
    }

    // ---------------------------------------------------------------- automatización

    private static QuestionInstance MaScaling(Random r)
    {
        var (unit, range) = Pick(r, ("bar", 10), ("bar", 16), ("°C", 200), ("°C", 150), ("mm", 500));
        var current = Pick(r, 6, 8, 10, 12, 14, 16, 18);
        var value = (current - 4) / 16.0 * range;
        return Q(
            $"Un transmisor de 0–{range} {unit} con salida 4–20 mA marca {current} mA. ¿Qué valor indica?",
            $"Valor = (I − 4) / 16 · rango = ({current} − 4) / 16 · {range} = {N(value, 1)} {unit}.",
            $"{N(value, 1)} {unit}", $"{N(current / 20.0 * range, 1)} {unit}", $"{N((current - 4) / 20.0 * range, 1)} {unit}", $"{N(current / 16.0 * range, 1)} {unit}");
    }

    private static QuestionInstance ScanTime(Random r)
    {
        var scan = Pick(r, 5, 8, 10, 15, 20);
        var filter = Pick(r, 2, 3, 5, 10);
        var worst = 2 * scan + filter;
        return Q(
            $"Un PLC tiene un ciclo de scan de {scan} ms y la entrada un filtro de {filter} ms. ¿Cuál es, aproximadamente, el peor tiempo de respuesta entrada → salida?",
            $"En el peor caso la señal cambia justo después de leer las entradas: espera un ciclo entero hasta la lectura siguiente y otro hasta que se escribe la salida. 2 · {scan} + {filter} = {worst} ms.",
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
            $"Ventana de {N(window)} s con {N(planned)} s de mantenimiento planificado y {N(unplanned)} s de averías. ¿Qué disponibilidad resulta?",
            $"Tiempo planificado = {N(window)} − {N(planned)} = {N(window - planned)} s; operativo = {N(window - planned - unplanned)} s; {N(window - planned - unplanned)} / {N(window - planned)} = {P(a)}.",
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
            $"Ciclo ideal {cycle} s; la máquina ha producido {parts} piezas en {N(operating)} s de tiempo operativo. ¿Cuál es el rendimiento?",
            $"Rendimiento = ciclo ideal · piezas / tiempo operativo = {cycle} · {parts} / {N(operating)} = {P(p)}.",
            P(p), P(1 / p), P(p * p), P(Math.Min(0.99, p + 0.08)));
    }

    private static QuestionInstance Oee(Random r)
    {
        var a = Pick(r, 0.85, 0.88, 0.9, 0.92, 0.95);
        var p = Pick(r, 0.8, 0.85, 0.9, 0.93);
        var q = Pick(r, 0.95, 0.97, 0.98, 0.99);
        string P(double v) => $"{N(v * 100, 1)} %";
        return Q(
            $"Disponibilidad {P(a)}, rendimiento {P(p)} y calidad {P(q)}. ¿Cuánto vale el OEE?",
            $"OEE = {N(a, 2)} · {N(p, 2)} · {N(q, 2)} = {P(a * p * q)}. La media ({P((a + p + q) / 3)}) oculta cuánto se pierde.",
            P(a * p * q), P((a + p + q) / 3), P(a * p), P(Math.Min(a, Math.Min(p, q))));
    }

    private static QuestionInstance Quality(Random r)
    {
        var total = Between(r, 120, 600, 20);
        var scrap = Between(r, 3, 30);
        var q = (total - scrap) / (double)total;
        string P(double v) => $"{N(v * 100, 1)} %";
        return Q(
            $"De {total} piezas fabricadas, {scrap} son scrap. ¿Qué calidad resulta?",
            $"Calidad = buenas / totales = {total - scrap} / {total} = {P(q)}.",
            P(q), P(scrap / (double)total), P((total - scrap) / (double)(total + scrap)), P(1 - scrap / (double)(total - scrap)));
    }

    // ---------------------------------------------------------------- biología

    private static QuestionInstance ExpGrowth(Random r)
    {
        var n0 = Pick(r, 50, 100, 200, 500);
        var rate = Pick(r, 0.1, 0.2, 0.25, 0.5);
        var t = Pick(r, 2, 3, 4);
        var n = n0 * Math.Pow(1 + rate, t);
        return Q(
            $"Una población de {n0} individuos crece de forma exponencial con r = {N(rate, 2)} por generación. ¿Cuántos habrá tras {t} generaciones?",
            $"N(t) = N₀ · (1 + r)ᵗ = {n0} · {N(1 + rate, 2)}^{t} ≈ {N(n)}. Sumar r·N₀ cada generación (crecimiento lineal) daría {N(n0 * (1 + rate * t))}.",
            N(n), N(n0 * (1 + rate * t)), N(n0 * Math.Pow(1 + rate, t - 1)), N(n0 * rate * t));
    }

    private static QuestionInstance LogisticStep(Random r)
    {
        var k = Pick(r, 500, 1000, 2000);
        var n = (int)(k * Pick(r, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75));
        var rate = Pick(r, 0.2, 0.3, 0.4, 0.5);
        var dn = rate * n * (1 - n / (double)k);
        return Q(
            $"Modelo logístico discreto con r = {N(rate, 1)} y K = {N(k)}. Si N = {N(n)}, ¿cuánto crece la población en la siguiente generación?",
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
            $"Cruce {a} × {b}, con A dominante sobre a. ¿Qué proporción de la descendencia muestra el fenotipo recesivo?",
            $"Hace falta recibir a de los dos progenitores: {N(Recessive(a), 2)} · {N(Recessive(b), 2)} = {P(p)}.",
            new[] { P(p) }.Concat(distractors).ToArray());
    }

    private static QuestionInstance DihybridProbability(Random r)
    {
        var classes = new (string Label, int Ninths)[]
        {
            ("dominante para los dos caracteres", 9),
            ("dominante para A y recesivo para B", 3),
            ("recesivo para A y dominante para B", 3),
            ("recesivo para los dos caracteres", 1),
        };
        var target = Pick(r, classes);
        var others = new[] { 9, 3, 1, 4, 6, 12 }.Where(v => v != target.Ninths).OrderBy(_ => r.Next()).Take(3);
        return Q(
            $"En un cruce AaBb × AaBb con asociación independiente, ¿qué fracción de la descendencia es {target.Label}?",
            $"Cada carácter se reparte 3/4 dominante y 1/4 recesivo; las probabilidades se multiplican: {target.Ninths}/16.",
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
            $"Lotka–Volterra con α = {N(alpha, 1)}, β = {N(beta, 3)}, γ = {N(gamma, 1)} y δ = {N(delta, 3)}. ¿Cuántos {(prey ? "presas" : "depredadores")} hay en el equilibrio?",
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
            $"Con α = {N(alpha, 1)} y β = {N(beta, 2)}, hay {x} presas y {y} depredadores. ¿Cuánto vale dx/dt (variación de presas por unidad de tiempo)?",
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
            $"Una enzima tiene Vmax = {vmax} µmol/min y Km = {km} µM. ¿Qué velocidad alcanza con [S] = {s} µM?",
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
            $"Km = {km} µM. Añades un inhibidor competitivo con Ki = {ki} µM a [I] = {inhibitor} µM. ¿Cuál es el Km aparente?",
            $"Km aparente = Km · (1 + [I]/Ki) = {km} · (1 + {inhibitor}/{ki}) = {N(apparent, 1)} µM. Vmax no cambia.",
            $"{N(apparent, 1)} µM", $"{N(km, 1)} µM", $"{N(km * inhibitor / (double)ki, 1)} µM", $"{N(km / (1 + inhibitor / (double)ki), 1)} µM");
    }
}

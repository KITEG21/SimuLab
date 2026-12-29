namespace CncAcademy.Domain.Machines;

/// <summary>
/// Educational model of a cutting process, shared by the embedded simulator and mirrored by the Python one
/// (simulator/cnc_simulator/process.py). It links the academy theory to the plant:
/// <list type="bullet">
/// <item>Cutting speed (Vc) and feed (f), both as % of the catalogue's nominal values, set the spindle rpm
/// (n ∝ Vc), the feed rate (F ∝ n·f) and therefore the real cycle time.</item>
/// <item>Tool wear per part follows the extended Taylor equation V·Tⁿ·fᵃ = C with n = 0.25 and a = 0.5:
/// tool life T ∝ V⁻⁴·f⁻² and cutting time per part ∝ 1/(V·f), so wear per part ∝ V³·f. Speed costs tool life
/// much more than feed.</item>
/// <item>Feed sets the surface roughness (Ra ∝ f², as in Ra ≈ f²/32r for turning): above the drawing's limit,
/// parts are rejected.</item>
/// <item>Every tool has its own life (scatter around the nominal value), so a parts counter cannot predict the
/// failure; vibration, load and temperature follow the real wear and can.</item>
/// </list>
/// Values are didactic, not machining recommendations.
/// </summary>
public static class CuttingProcess
{
    public const int MinPct = 70;
    public const int NominalPct = 100;

    /// <summary>Highest speed and feed the catalogue allows. The machine's ideal cycle is defined at both maxima.</summary>
    public const int MaxPct = 130;

    // Kept for readability at call sites that only deal with speed.
    public const int MinSpeedPct = MinPct;
    public const int NominalSpeedPct = NominalPct;
    public const int MaxSpeedPct = MaxPct;

    /// <summary>Share of the ideal cycle spent cutting; the rest (rapids, tool approach, part handling) does not scale.</summary>
    public const double CuttingShare = 0.65;

    public const double WearWarning = 0.6;
    public const double WearBreakage = 1.0;

    public const double ToolChangeSeconds = 8;
    public const double BreakageRepairSeconds = 20;
    public const double PlannedMaintenanceSeconds = 8;

    /// <summary>Roughness at nominal feed and the drawing's limit (N8, Ra 3.2 µm).</summary>
    public const double NominalRaMicrons = 2.0;
    public const double RaLimitMicrons = 3.2;

    /// <summary>Spread of individual tool life around the nominal value (standard deviation, clamped).</summary>
    public const double ToolLifeSigma = 0.25;
    public const double ToolLifeMin = 0.55;
    public const double ToolLifeMax = 1.5;

    public static readonly int[] Options = [70, 85, 100, 115, 130];
    public static readonly int[] SimulationSpeeds = [1, 2, 5, 10];

    public static bool IsValidPct(int pct) => pct is >= MinPct and <= MaxPct;
    public static bool IsValidSpeed(int speedPct) => IsValidPct(speedPct);
    public static bool IsValidSimulationSpeed(int speed) => SimulationSpeeds.Contains(speed);

    private static double Factor(int pct) => Math.Clamp(pct, MinPct, MaxPct) / (double)NominalPct;

    /// <summary>Real cycle time: only the cutting share scales, with 1/(Vc·f).</summary>
    public static double CycleSeconds(double idealCycleSeconds, int speedPct, int feedPct = NominalPct)
    {
        var max = MaxPct / (double)NominalPct;
        var factor = max * max / (Factor(speedPct) * Factor(feedPct));
        return idealCycleSeconds * ((1 - CuttingShare) + CuttingShare * factor);
    }

    /// <summary>Wear (fraction of a nominal tool life) consumed by one part with a tool of nominal life.</summary>
    public static double WearPerPart(string faultProfile, int speedPct, int feedPct = NominalPct)
    {
        var baseWear = faultProfile switch
        {
            "quality-drift" => 0.04,
            "breakdown" => 0.03,
            "random" => 0.015,
            _ => 0.012
        };

        var v = Factor(speedPct);
        return baseWear * v * v * v * Factor(feedPct);
    }

    /// <summary>The breakdown profile starts with a half-worn tool that nobody replaced.</summary>
    public static double InitialWear(string faultProfile) => faultProfile == "breakdown" ? 0.5 : 0;

    /// <summary>Life of a new tool relative to the nominal one: normal around 1 (σ 0.25), clamped to [0.55, 1.5].</summary>
    public static double DrawToolLife(Random random)
    {
        // Box–Muller transform.
        var u1 = 1.0 - random.NextDouble();
        var u2 = random.NextDouble();
        var normal = Math.Sqrt(-2.0 * Math.Log(u1)) * Math.Cos(2.0 * Math.PI * u2);
        return Math.Clamp(1 + ToolLifeSigma * normal, ToolLifeMin, ToolLifeMax);
    }

    /// <summary>Expected roughness for a feed: Ra ∝ f².</summary>
    public static double RoughnessMicrons(int feedPct)
    {
        var f = Factor(feedPct);
        return NominalRaMicrons * f * f;
    }

    /// <summary>Probability that a part is rejected: base rate, worn-tool term (∝ wear³) and roughness above the limit.</summary>
    public static double ScrapProbability(string faultProfile, double wear, int feedPct = NominalPct)
    {
        var (baseRate, sensitivity) = faultProfile switch
        {
            "quality-drift" => (0.004, 0.45),
            "random" => (0.02, 0.2),
            "breakdown" => (0.01, 0.2),
            "planned-maintenance" => (0.006, 0.2),
            _ => (0.004, 0.2)
        };

        var w = Math.Clamp(wear, 0, 1);
        var roughness = 0.6 * Math.Max(0, RoughnessMicrons(feedPct) / RaLimitMicrons - 0.95);
        return Math.Min(1, baseRate + sensitivity * w * w * w + roughness);
    }

    public static double NominalRpm(string machineType)
        => string.Equals(machineType, nameof(MachineType.Turning), StringComparison.OrdinalIgnoreCase) ? 2400 : 8000;

    public static TelemetryReading Telemetry(string machineType, int speedPct, double wear, bool cutting, Random random, int feedPct = NominalPct)
    {
        var v = Factor(speedPct);
        var f = Factor(feedPct);
        var w = Math.Clamp(wear, 0, 1);
        double Noise(double amplitude) => (random.NextDouble() * 2 - 1) * amplitude;

        if (!cutting)
        {
            return new TelemetryReading(0, Math.Round(30 + 10 * w + Noise(0.3), 1), Math.Round(0.2 + Noise(0.05), 2), Math.Round(5 + Noise(1), 1));
        }

        return new TelemetryReading(
            SpindleRpm: Math.Round(NominalRpm(machineType) * v * (1 + Noise(0.01))),
            TemperatureC: Math.Round(30 + 8 * v + 12 * w + Noise(0.5), 1),
            VibrationMmS: Math.Round(0.6 + 0.4 * v * f + 3.2 * w + Noise(0.2), 2),
            LoadPct: Math.Round(35 + 20 * v * f + 30 * w + Noise(3), 1));
    }
}

public sealed record TelemetryReading(double SpindleRpm, double TemperatureC, double VibrationMmS, double LoadPct);

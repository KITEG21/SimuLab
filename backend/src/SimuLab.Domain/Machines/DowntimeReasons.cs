namespace SimuLab.Domain.Machines;

public sealed record DowntimeReason(string Code, string Label, string Description);

/// <summary>
/// Business categories an operator uses to classify a stop. The machine only reports a technical
/// message ("Spindle overload"); turning it into a category is what makes OEE losses analysable.
/// </summary>
public static class DowntimeReasons
{
    public static readonly IReadOnlyList<DowntimeReason> All =
    [
        new("breakdown", "Machine breakdown", "Mechanical or electrical failure that requires intervention."),
        new("jam", "Jam or minor stop", "Short stop: chips, misplaced part, sensor."),
        new("tooling", "Tooling", "Unplanned tool change or breakage."),
        new("material", "Material shortage", "The station is waiting for material or parts."),
        new("maintenance", "Planned maintenance", "Work scheduled in advance."),
        new("quality", "Quality adjustment", "Stop to correct out-of-tolerance parts."),
        new("other", "Other", "Cause not listed in the catalogue."),
    ];

    public static bool IsValid(string? code) => All.Any(r => r.Code == code);

    public static string? LabelFor(string? code) => All.FirstOrDefault(r => r.Code == code)?.Label;

    /// <summary>The category an experienced operator would pick for a technical message; used for feedback.</summary>
    public static string? Suggest(string? systemReason)
    {
        if (string.IsNullOrWhiteSpace(systemReason)) return null;
        var text = systemReason.ToLowerInvariant();
        if (text.Contains("maintenance")) return "maintenance";
        if (text.Contains("tool")) return "tooling";
        if (text.Contains("jam") || text.Contains("chip")) return "jam";
        if (text.Contains("material")) return "material";
        if (text.Contains("quality")) return "quality";
        if (text.Contains("spindle") || text.Contains("breakdown") || text.Contains("overload")) return "breakdown";
        return null;
    }
}

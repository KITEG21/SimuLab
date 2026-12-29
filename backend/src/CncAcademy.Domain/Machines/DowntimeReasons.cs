namespace CncAcademy.Domain.Machines;

public sealed record DowntimeReason(string Code, string Label, string Description);

/// <summary>
/// Business categories an operator uses to classify a stop. The machine only reports a technical
/// message ("Sobrecarga del husillo"); turning it into a category is what makes OEE losses analysable.
/// </summary>
public static class DowntimeReasons
{
    public static readonly IReadOnlyList<DowntimeReason> All =
    [
        new("breakdown", "Avería de máquina", "Fallo mecánico o eléctrico que obliga a intervenir."),
        new("jam", "Atasco o microparada", "Parada corta: viruta, pieza mal colocada, sensor."),
        new("tooling", "Herramienta", "Cambio o rotura de herramienta no previsto."),
        new("material", "Falta de material", "La estación espera material o piezas."),
        new("maintenance", "Mantenimiento planificado", "Intervención programada de antemano."),
        new("quality", "Ajuste por calidad", "Parada para corregir piezas fuera de tolerancia."),
        new("other", "Otro", "Causa no recogida en el catálogo."),
    ];

    public static bool IsValid(string? code) => All.Any(r => r.Code == code);

    public static string? LabelFor(string? code) => All.FirstOrDefault(r => r.Code == code)?.Label;

    /// <summary>The category an experienced operator would pick for a technical message; used for feedback.</summary>
    public static string? Suggest(string? systemReason)
    {
        if (string.IsNullOrWhiteSpace(systemReason)) return null;
        var text = systemReason.ToLowerInvariant();
        if (text.Contains("mantenimiento")) return "maintenance";
        if (text.Contains("herramienta")) return "tooling";
        if (text.Contains("atasco") || text.Contains("viruta")) return "jam";
        if (text.Contains("material")) return "material";
        if (text.Contains("calidad")) return "quality";
        if (text.Contains("husillo") || text.Contains("avería") || text.Contains("sobrecarga")) return "breakdown";
        return null;
    }
}

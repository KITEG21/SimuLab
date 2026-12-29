namespace SimuLab.Infrastructure.Configuration;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "simulab";
    public string Audience { get; set; } = "simulab-web";
    public string SigningKey { get; set; } = string.Empty;
    public int ExpiryMinutes { get; set; } = 60 * 12;
}

public sealed class AuthOptions
{
    public const string SectionName = "Auth";

    /// <summary>Accounts registered with one of these emails get the instructor role (class overview).</summary>
    public string[] InstructorEmails { get; set; } = [];
}

public sealed class DemoOptions
{
    public const string SectionName = "Demo";

    /// <summary>Seeds the profesor@simulab.dev instructor account. Off by default: the platform is self-paced.</summary>
    public bool SeedInstructor { get; set; }

    /// <summary>Guest demo accounts (one per visitor) are deleted after this many hours.</summary>
    public int GuestLifetimeHours { get; set; } = 24;
}

public sealed class SimulationOptions
{
    public const string SectionName = "Simulation";

    /// <summary>"Embedded" (in-process fallback) or "Mqtt" (Python simulator over Mosquitto).</summary>
    public string Mode { get; set; } = "Embedded";

    public string TopicPrefix { get; set; } = "cnc";
    public int TickMilliseconds { get; set; } = 1000;

    /// <summary>Accelerates the embedded simulator only; OEE still uses the ideal cycle time.</summary>
    public double TimeScale { get; set; } = 1.0;

    public bool PersistTelemetryEvents { get; set; } = true;

    /// <summary>Telemetry events older than this are deleted; production, alarms and stops are kept. 0 keeps everything.</summary>
    public int TelemetryRetentionDays { get; set; } = 7;
    public int SnapshotIntervalSeconds { get; set; } = 20;
    public int StaleSessionMinutes { get; set; } = 5;

    /// <summary>API key used by the HTTP ingestion fallback (optional).</summary>
    public string? IngestApiKey { get; set; }

    public bool IsMqtt => string.Equals(Mode, "Mqtt", StringComparison.OrdinalIgnoreCase);
}

public sealed class MqttOptions
{
    public const string SectionName = "Mqtt";

    public string Host { get; set; } = "localhost";
    public int Port { get; set; } = 1883;
    public string? Username { get; set; }
    public string? Password { get; set; }
    public string ClientIdPrefix { get; set; } = "simulab-api";
}


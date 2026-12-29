using CncAcademy.Infrastructure.Configuration;
using CncAcademy.Infrastructure.Simulation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace CncAcademy.Api.Controllers;

/// <summary>
/// Optional HTTP fallback for simulators that cannot reach the MQTT broker. Protected
/// by the X-Ingest-Key header configured in <see cref="SimulationOptions.IngestApiKey"/>.
/// </summary>
[ApiController]
[Route("api/ingest")]
[AllowAnonymous]
public sealed class IngestController : ControllerBase
{
    private readonly IEventIngestionService _ingestion;
    private readonly SimulationOptions _options;

    public IngestController(IEventIngestionService ingestion, IOptions<SimulationOptions> options)
    {
        _ingestion = ingestion;
        _options = options.Value;
    }

    [HttpPost("events")]
    public async Task<IActionResult> Ingest(
        [FromBody] SimulationEventDto envelope,
        [FromHeader(Name = "X-Ingest-Key")] string? ingestKey,
        CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(_options.IngestApiKey) &&
            !string.Equals(ingestKey, _options.IngestApiKey, StringComparison.Ordinal))
        {
            return Unauthorized(new { message = "Clave de ingesta no válida." });
        }

        var result = await _ingestion.IngestAsync(envelope, cancellationToken);

        return result.Outcome switch
        {
            IngestionOutcome.Rejected => BadRequest(new { outcome = result.Outcome.ToString(), result.Message }),
            IngestionOutcome.Duplicate => Ok(new { outcome = result.Outcome.ToString(), result.Message, result.SessionId }),
            _ => Accepted(new { outcome = result.Outcome.ToString(), result.Message, result.SessionId })
        };
    }
}

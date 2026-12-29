using SimuLab.Infrastructure.Configuration;
using SimuLab.Infrastructure.Simulation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace SimuLab.Api.Controllers;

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
        // Without a configured key the endpoint is off: an empty key must never mean "anyone may write events".
        if (string.IsNullOrWhiteSpace(_options.IngestApiKey))
        {
            return NotFound(new { message = "HTTP ingestion is disabled." });
        }

        if (!string.Equals(ingestKey, _options.IngestApiKey, StringComparison.Ordinal))
        {
            return Unauthorized(new { message = "Invalid ingest key." });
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

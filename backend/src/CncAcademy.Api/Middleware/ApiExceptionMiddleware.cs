using CncAcademy.Domain.Common;

namespace CncAcademy.Api.Middleware;

/// <summary>
/// Translates domain exceptions into consistent HTTP problem responses so controllers
/// stay free of try/catch noise.
/// </summary>
public sealed class ApiExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ApiExceptionMiddleware> _logger;

    public ApiExceptionMiddleware(RequestDelegate next, ILogger<ApiExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception exception)
        {
            if (context.Response.HasStarted)
            {
                throw;
            }

            var status = exception switch
            {
                NotFoundException => StatusCodes.Status404NotFound,
                ForbiddenException => StatusCodes.Status403Forbidden,
                ConflictException => StatusCodes.Status409Conflict,
                DomainException => StatusCodes.Status400BadRequest,
                UnauthorizedAccessException => StatusCodes.Status401Unauthorized,
                _ => StatusCodes.Status500InternalServerError
            };

            if (status >= 500)
            {
                _logger.LogError(exception, "Unhandled exception for {Method} {Path}.", context.Request.Method, context.Request.Path);
            }
            else
            {
                _logger.LogInformation("Request rejected ({Status}): {Message}", status, exception.Message);
            }

            var message = status >= 500
                ? "Se ha producido un error interno. Inténtalo de nuevo."
                : exception.Message;

            context.Response.Clear();
            context.Response.StatusCode = status;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsJsonAsync(new
            {
                status,
                message,
                traceId = context.TraceIdentifier
            });
        }
    }
}

using System.Security.Claims;
using SimuLab.Domain.Common;

namespace SimuLab.Api.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal principal)
    {
        var value = principal.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? principal.FindFirstValue("sub");

        if (!Guid.TryParse(value, out var userId))
        {
            throw new UnauthorizedAccessException("The token does not contain a valid user identifier.");
        }

        return userId;
    }
}

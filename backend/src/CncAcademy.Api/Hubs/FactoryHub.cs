using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace CncAcademy.Api.Hubs;

/// <summary>
/// Realtime factory feed. The API publishes machine events, telemetry, production and OEE
/// updates to every authenticated client; the React app subscribes by event name.
/// </summary>
[Authorize]
public sealed class FactoryHub : Hub
{
    public override async Task OnConnectedAsync()
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, "factory");
        await base.OnConnectedAsync();
    }

    public Task Ping() => Clients.Caller.SendAsync("Pong", DateTimeOffset.UtcNow);
}

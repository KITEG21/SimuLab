using CncAcademy.Api.Hubs;
using CncAcademy.Infrastructure.Realtime;
using Microsoft.AspNetCore.SignalR;

namespace CncAcademy.Api.Realtime;

public sealed class SignalRRealtimePublisher : IRealtimePublisher
{
    private readonly IHubContext<FactoryHub> _hub;

    public SignalRRealtimePublisher(IHubContext<FactoryHub> hub)
    {
        _hub = hub;
    }

    public Task PublishAsync(string eventName, object payload, Guid? userId, CancellationToken cancellationToken = default)
        => userId is { } id
            // The default IUserIdProvider maps users by the NameIdentifier claim that the JWT carries.
            ? _hub.Clients.User(id.ToString()).SendAsync(eventName, payload, cancellationToken)
            : _hub.Clients.All.SendAsync(eventName, payload, cancellationToken);
}

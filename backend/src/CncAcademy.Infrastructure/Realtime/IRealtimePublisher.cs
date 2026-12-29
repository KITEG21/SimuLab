namespace CncAcademy.Infrastructure.Realtime;

/// <summary>
/// Transport-agnostic realtime notification sink. Implemented by the API with SignalR,
/// so the infrastructure layer stays independent of the web framework.
/// </summary>
public interface IRealtimePublisher
{
    /// <summary>
    /// Sends a notification to the user who owns the session it belongs to. Every learner works on their own
    /// sessions, so nobody receives someone else's telemetry. Without an owner (events not tied to a session)
    /// the notification goes to everyone.
    /// </summary>
    Task PublishAsync(string eventName, object payload, Guid? userId, CancellationToken cancellationToken = default);
}

public sealed class NoOpRealtimePublisher : IRealtimePublisher
{
    public Task PublishAsync(string eventName, object payload, Guid? userId, CancellationToken cancellationToken = default)
        => Task.CompletedTask;
}

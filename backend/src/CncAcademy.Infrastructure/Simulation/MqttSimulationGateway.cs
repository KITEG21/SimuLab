using System.Text;
using System.Text.Json;
using CncAcademy.Infrastructure.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MQTTnet;
using MQTTnet.Client;
using MQTTnet.Protocol;

namespace CncAcademy.Infrastructure.Simulation;

/// <summary>
/// Connects to Mosquitto, forwards simulator events to the ingestion service and publishes
/// session control commands to the Python simulator. Topic contract:
///   cnc/{machineCode}/events    (simulator -> API)
///   cnc/{machineCode}/commands  (API -> simulator)
/// </summary>
public sealed class MqttSimulationGateway : BackgroundService, ISimulationGateway
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly SimulationOptions _simulationOptions;
    private readonly MqttOptions _mqttOptions;
    private readonly ILogger<MqttSimulationGateway> _logger;
    private readonly IMqttClient _client;
    private readonly MqttClientOptions _clientOptions;

    public MqttSimulationGateway(
        IServiceScopeFactory scopeFactory,
        IOptions<SimulationOptions> simulationOptions,
        IOptions<MqttOptions> mqttOptions,
        ILogger<MqttSimulationGateway> logger)
    {
        _scopeFactory = scopeFactory;
        _simulationOptions = simulationOptions.Value;
        _mqttOptions = mqttOptions.Value;
        _logger = logger;

        var factory = new MqttFactory();
        _client = factory.CreateMqttClient();

        var builder = new MqttClientOptionsBuilder()
            .WithTcpServer(_mqttOptions.Host, _mqttOptions.Port)
            .WithClientId($"{_mqttOptions.ClientIdPrefix}-{Guid.NewGuid():N}")
            .WithCleanSession()
            .WithKeepAlivePeriod(TimeSpan.FromSeconds(30));

        if (!string.IsNullOrWhiteSpace(_mqttOptions.Username))
        {
            builder = builder.WithCredentials(_mqttOptions.Username, _mqttOptions.Password);
        }

        _clientOptions = builder.Build();
        _client.ApplicationMessageReceivedAsync += OnMessageAsync;
        _client.DisconnectedAsync += args =>
        {
            _logger.LogWarning(args.Exception, "MQTT disconnected. Reconnecting...");
            return Task.CompletedTask;
        };
    }

    public bool IsAvailable => _client.IsConnected;

    public async Task PublishCommandAsync(string machineCode, SimulationCommandDto command, CancellationToken cancellationToken = default)
    {
        if (!_client.IsConnected)
        {
            throw new InvalidOperationException("El broker MQTT no está disponible.");
        }

        command.MachineCode = machineCode;
        var topic = $"{_simulationOptions.TopicPrefix}/{machineCode}/commands";
        var payload = JsonSerializer.Serialize(command, SimulationJson.Options);

        await _client.PublishStringAsync(
            topic,
            payload,
            MqttQualityOfServiceLevel.AtLeastOnce,
            retain: false,
            cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (!_client.IsConnected)
                {
                    await _client.ConnectAsync(_clientOptions, stoppingToken);

                    var subscribeOptions = new MqttClientSubscribeOptionsBuilder()
                        .WithTopicFilter(
                            $"{_simulationOptions.TopicPrefix}/+/events",
                            MqttQualityOfServiceLevel.AtLeastOnce)
                        .Build();

                    await _client.SubscribeAsync(subscribeOptions, stoppingToken);
                    _logger.LogInformation(
                        "MQTT connected to {Host}:{Port}; subscribed to {Prefix}/+/events.",
                        _mqttOptions.Host, _mqttOptions.Port, _simulationOptions.TopicPrefix);
                }

                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "MQTT connection attempt failed; retrying in 5 seconds.");
                try
                {
                    await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
            }
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        if (_client.IsConnected)
        {
            await _client.DisconnectAsync(cancellationToken: cancellationToken);
        }

        await base.StopAsync(cancellationToken);
    }

    private async Task OnMessageAsync(MqttApplicationMessageReceivedEventArgs args)
    {
        try
        {
            var json = Encoding.UTF8.GetString(args.ApplicationMessage.PayloadSegment);
            var envelope = JsonSerializer.Deserialize<SimulationEventDto>(json, SimulationJson.Options);
            if (envelope is null)
            {
                return;
            }

            envelope.Topic = args.ApplicationMessage.Topic;
            envelope.MachineCode = string.IsNullOrWhiteSpace(envelope.MachineCode)
                ? ExtractMachineCode(args.ApplicationMessage.Topic)
                : envelope.MachineCode;

            using var scope = _scopeFactory.CreateScope();
            var ingestion = scope.ServiceProvider.GetRequiredService<IEventIngestionService>();
            var result = await ingestion.IngestAsync(envelope);

            if (result.Outcome is IngestionOutcome.Rejected)
            {
                _logger.LogWarning("Rejected MQTT event on {Topic}: {Message}", args.ApplicationMessage.Topic, result.Message);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process MQTT message on {Topic}.", args.ApplicationMessage.Topic);
        }
    }

    private string ExtractMachineCode(string topic)
    {
        var parts = topic.Split('/', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length >= 3 ? parts[1] : string.Empty;
    }
}

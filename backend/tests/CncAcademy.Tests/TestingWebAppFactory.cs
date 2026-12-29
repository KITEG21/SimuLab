using CncAcademy.Infrastructure.Persistence;
using CncAcademy.Infrastructure.Simulation;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace CncAcademy.Tests;

/// <summary>
/// Boots the real API pipeline with an isolated in-memory database and a no-op
/// simulation gateway, so endpoint tests never depend on Postgres, MQTT or timers.
/// </summary>
public sealed class TestingWebAppFactory : WebApplicationFactory<Program>
{
    public const string IngestKey = "integration-test-ingest-key";

    private readonly string _databaseName = $"cnc-academy-tests-{Guid.NewGuid():N}";
    private readonly int _authPermitLimit;

    public TestingWebAppFactory() : this(authPermitLimit: 100_000)
    {
    }

    /// <param name="authPermitLimit">Login/registration attempts per minute; high by default because every test registers users.</param>
    internal TestingWebAppFactory(int authPermitLimit)
    {
        _authPermitLimit = authPermitLimit;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Simulation:Mode"] = "Embedded",
                ["Simulation:IngestApiKey"] = IngestKey,
                ["RateLimiting:AuthPermitLimit"] = _authPermitLimit.ToString(System.Globalization.CultureInfo.InvariantCulture)
            });
        });

        builder.ConfigureServices(services =>
        {
            // Background simulators would race with the events injected by the tests.
            foreach (var descriptor in services.Where(d => d.ServiceType == typeof(IHostedService)).ToList())
            {
                services.Remove(descriptor);
            }

            RemoveAll<ISimulationGateway>(services);
            RemoveAll<EmbeddedSimulationGateway>(services);
            RemoveAll<MqttSimulationGateway>(services);

            // Swap Npgsql for a private in-memory store.
            RemoveAll<AppDbContext>(services);
            RemoveAll<DbContextOptions<AppDbContext>>(services);
            RemoveAll<DbContextOptions>(services);

            var contextConfigurations = services
                .Where(d => d.ServiceType.IsGenericType &&
                            d.ServiceType.GetGenericTypeDefinition().Name
                                .StartsWith("IDbContextOptionsConfiguration", StringComparison.Ordinal))
                .ToList();

            foreach (var descriptor in contextConfigurations)
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<AppDbContext>(options => options.UseInMemoryDatabase(_databaseName));
            services.AddSingleton<ISimulationGateway, NoOpSimulationGateway>();
        });
    }

    private static void RemoveAll<TService>(IServiceCollection services) where TService : class
    {
        foreach (var descriptor in services.Where(d => d.ServiceType == typeof(TService)).ToList())
        {
            services.Remove(descriptor);
        }
    }
}

internal sealed class NoOpSimulationGateway : ISimulationGateway
{
    public bool IsAvailable => true;

    public Task PublishCommandAsync(
        string machineCode,
        SimulationCommandDto command,
        CancellationToken cancellationToken = default) => Task.CompletedTask;
}

using SimuLab.Infrastructure.Auth;
using SimuLab.Infrastructure.Configuration;
using SimuLab.Infrastructure.Persistence;
using SimuLab.Infrastructure.Realtime;
using SimuLab.Infrastructure.Services;
using SimuLab.Infrastructure.Simulation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace SimuLab.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<AuthOptions>(configuration.GetSection(AuthOptions.SectionName));
        services.Configure<DemoOptions>(configuration.GetSection(DemoOptions.SectionName));
        // Academy content lives in /content (Markdown + JSON), not in the code; Content:Path overrides the lookup.
        services.AddSingleton(_ => new ContentLoader(ContentLoader.ResolveRoot(configuration["Content:Path"])));
        services.Configure<SimulationOptions>(configuration.GetSection(SimulationOptions.SectionName));
        services.Configure<MqttOptions>(configuration.GetSection(MqttOptions.SectionName));

        var connectionString = configuration.GetConnectionString("Default");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException("Missing connection string 'Default' (set ConnectionStrings__Default).");
        }

        // Split queries: several screens load more than one collection per entity, which as a single query
        // multiplies rows (and EF warns about it on every start).
        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(ConnectionStrings.Normalize(connectionString), npgsql => npgsql
                .EnableRetryOnFailure(3)
                .UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery)));

        services.AddSingleton<IPasswordHasher, BcryptPasswordHasher>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IAccountService, AccountService>();
        services.AddScoped<IAcademyService, AcademyService>();
        services.AddScoped<ISimulationService, SimulationService>();
        services.AddScoped<IOeeService, OeeService>();
        services.AddScoped<IChallengeService, ChallengeService>();
        services.AddScoped<IProgressService, ProgressService>();
        services.AddScoped<IClassService, ClassService>();
        services.AddScoped<IEventIngestionService, EventIngestionService>();
        services.AddScoped<IDatabaseSeeder, DatabaseSeeder>();

        services.TryAddSingleton<IRealtimePublisher, NoOpRealtimePublisher>();

        var mode = configuration[$"{SimulationOptions.SectionName}:Mode"] ?? "Embedded";
        if (string.Equals(mode, "Mqtt", StringComparison.OrdinalIgnoreCase))
        {
            services.AddSingleton<MqttSimulationGateway>();
            services.AddSingleton<ISimulationGateway>(sp => sp.GetRequiredService<MqttSimulationGateway>());
            services.AddHostedService(sp => sp.GetRequiredService<MqttSimulationGateway>());
        }
        else
        {
            services.AddSingleton<EmbeddedSimulationGateway>();
            services.AddSingleton<ISimulationGateway>(sp => sp.GetRequiredService<EmbeddedSimulationGateway>());
            services.AddHostedService(sp => sp.GetRequiredService<EmbeddedSimulationGateway>());
        }

        services.AddHostedService<OeeMonitorService>();
        services.AddHostedService<SessionWatchdogService>();
        services.AddHostedService<TelemetryRetentionService>();
        services.AddHostedService<GuestCleanupService>();

        return services;
    }
}

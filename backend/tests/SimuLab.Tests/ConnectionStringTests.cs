using Npgsql;
using SimuLab.Infrastructure.Persistence;

namespace SimuLab.Tests;

public sealed class ConnectionStringTests
{
    [Fact]
    public void Neon_style_urls_are_converted_to_keyword_form()
    {
        var normalized = ConnectionStrings.Normalize(
            "postgresql://simulab_owner:p%40ss@ep-cool-sky-123456.eu-central-1.aws.neon.tech/simulab?sslmode=require&channel_binding=require");
        var builder = new NpgsqlConnectionStringBuilder(normalized);

        Assert.Equal("ep-cool-sky-123456.eu-central-1.aws.neon.tech", builder.Host);
        Assert.Equal(5432, builder.Port);
        Assert.Equal("simulab", builder.Database);
        Assert.Equal("simulab_owner", builder.Username);
        Assert.Equal("p@ss", builder.Password);
        Assert.Equal(SslMode.Require, builder.SslMode);
        Assert.Equal(ChannelBinding.Require, builder.ChannelBinding);
        Assert.Equal(GssEncryptionMode.Disable, builder.GssEncryptionMode);
    }

    [Fact]
    public void Keyword_connection_strings_keep_their_values()
    {
        var builder = new NpgsqlConnectionStringBuilder(
            ConnectionStrings.Normalize("Host=postgres;Port=5433;Database=simulab;Username=simulab;Password=secret"));

        Assert.Equal("postgres", builder.Host);
        Assert.Equal(5433, builder.Port);
        Assert.Equal("secret", builder.Password);
        Assert.Equal(GssEncryptionMode.Disable, builder.GssEncryptionMode);
    }
}

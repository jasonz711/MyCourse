using Dapper;
using Microsoft.Extensions.Configuration;

namespace Api.Data;

/// <summary>
/// Idempotent first-admin bootstrap (design doc §5.4): sets role='admin' for the
/// configured AdminEmail__Seed address. No self-serve admin registration in v1.
/// </summary>
public static class AdminBootstrapper
{
    public static void Run(IConfiguration configuration, IDbConnectionFactory connectionFactory)
    {
        var seedEmail = configuration["AdminEmail:Seed"]?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(seedEmail))
        {
            return;
        }

        using var connection = connectionFactory.CreateOpenConnection();
        connection.Execute(
            """
            INSERT INTO users (email, role)
            VALUES (@email, 'admin')
            ON CONFLICT (email) DO UPDATE SET role = 'admin'
            """,
            new { email = seedEmail });
    }
}
using DbUp;
using Microsoft.Extensions.Configuration;

namespace Api.Data;

/// <summary>Runs DbUp numbered migrations from embedded resources at API startup; fails fast.</summary>
public static class Migrator
{
    public static void Run(IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Postgres")
            ?? throw new InvalidOperationException("ConnectionStrings:Postgres is not configured.");

        var upgrader = DeployChanges.To
            .PostgresqlDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(typeof(Migrator).Assembly)
            .LogToConsole()
            .Build();

        var result = upgrader.PerformUpgrade();
        if (!result.Successful)
        {
            throw new InvalidOperationException($"Database migration failed: {result.Error}", result.Error);
        }
    }
}
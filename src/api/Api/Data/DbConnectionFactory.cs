using System.Data;
using Npgsql;

namespace Api.Data;

public interface IDbConnectionFactory
{
    string ConnectionString { get; }
    IDbConnection CreateOpenConnection();
}

/// <summary>Opens Npgsql connections for Dapper. Dapper parameterized queries only — never string-built SQL.</summary>
public sealed class NpgsqlDbConnectionFactory : IDbConnectionFactory
{
    private readonly string _connectionString;

    public NpgsqlDbConnectionFactory(Microsoft.Extensions.Configuration.IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("Postgres")
            ?? throw new InvalidOperationException("ConnectionStrings:Postgres is not configured.");
    }

    public string ConnectionString => _connectionString;

    public IDbConnection CreateOpenConnection()
    {
        var connection = new NpgsqlConnection(_connectionString);
        connection.Open();
        return connection;
    }
}
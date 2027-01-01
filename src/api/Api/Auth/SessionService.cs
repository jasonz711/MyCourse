using Dapper;
using Api.Configuration;
using Api.Data;
using Microsoft.Extensions.Options;

namespace Api.Auth;

public sealed class SessionService(IDbConnectionFactory connectionFactory, IOptions<AuthOptions> authOptions) : ISessionService
{
    public async Task<string> CreateSessionAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var rawToken = TokenHasher.GenerateToken();
        var days = authOptions.Value.SessionDays > 0 ? authOptions.Value.SessionDays : 30;

        using var connection = connectionFactory.CreateOpenConnection();
        await connection.ExecuteAsync(
            """
            INSERT INTO sessions (token_hash, user_id, expires_at)
            VALUES (@hash, @userId, now() + make_interval(days => @days))
            """,
            new { hash = TokenHasher.Hash(rawToken), userId, days },
            transaction: null,
            commandTimeout: 30);

        return rawToken;
    }

    public async Task<CurrentUser?> ResolveAsync(string? rawToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(rawToken))
        {
            return null;
        }

        using var connection = connectionFactory.CreateOpenConnection();
        return await connection.QueryFirstOrDefaultAsync<CurrentUser>(
            """
            SELECT u.id, u.email, u.name, u.role
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = @hash
              AND s.revoked_at IS NULL
              AND s.expires_at > now()
            """,
            new { hash = TokenHasher.Hash(rawToken) });
    }

    public async Task RevokeAsync(string? rawToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(rawToken))
        {
            return;
        }

        using var connection = connectionFactory.CreateOpenConnection();
        await connection.ExecuteAsync(
            "UPDATE sessions SET revoked_at = now() WHERE token_hash = @hash AND revoked_at IS NULL",
            new { hash = TokenHasher.Hash(rawToken) });
    }
}
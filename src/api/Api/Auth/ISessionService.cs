namespace Api.Auth;

public sealed record CurrentUser(Guid Id, string Email, string? Name, string Role);

public interface ISessionService
{
    /// <summary>Creates a session row and returns the raw cookie token (hashed SHA-256 at rest).</summary>
    Task<string> CreateSessionAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Resolves a raw cookie token to its user, or null when missing/expired/revoked.</summary>
    Task<CurrentUser?> ResolveAsync(string? rawToken, CancellationToken cancellationToken = default);

    /// <summary>Revokes the session behind a raw cookie token (idempotent).</summary>
    Task RevokeAsync(string? rawToken, CancellationToken cancellationToken = default);
}
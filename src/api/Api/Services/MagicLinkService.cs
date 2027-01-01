using Dapper;
using System.Text.RegularExpressions;
using Api.Auth;
using Api.Configuration;
using Api.Contracts;
using Api.Data;
using Microsoft.Extensions.Options;

namespace Api.Services;

/// <summary>Magic-link issue + verify (design doc §5.2). Always returns 200 on request (no account enumeration).</summary>
public sealed partial class MagicLinkService(IDbConnectionFactory connectionFactory, IEmailSender emailSender)
{
    private static readonly TimeSpan TokenLifetime = TimeSpan.FromMinutes(15);

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.IgnoreCase)]
    private static partial Regex EmailPattern();

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    public static bool IsValidEmail(string? email) => email is not null && EmailPattern().IsMatch(email);

    public async Task RequestAsync(string email, string verifyBaseUrl, CancellationToken cancellationToken = default)
    {
        var normalized = NormalizeEmail(email);
        var rawToken = TokenHasher.GenerateToken();

        using var connection = connectionFactory.CreateOpenConnection();
        await connection.ExecuteAsync(
            """
            INSERT INTO magic_link_tokens (email, token_hash, expires_at)
            VALUES (@email, @hash, now() + @lifetime)
            """,
            new { email = normalized, hash = TokenHasher.Hash(rawToken), lifetime = TokenLifetime });

        var link = $"{verifyBaseUrl.TrimEnd('/')}/api/v1/auth/verify?token={Uri.EscapeDataString(rawToken)}";
        await emailSender.SendAsync(normalized, "Your sign-in link", MagicLinkEmailBody(link), cancellationToken);
    }

    /// <summary>Claims a raw token with a conditional update; returns the email when valid, null when expired/used.</summary>
    public async Task<string?> ClaimAsync(string rawToken, CancellationToken cancellationToken = default)
    {
        using var connection = connectionFactory.CreateOpenConnection();
        var claimed = await connection.ExecuteScalarAsync<string?>(
            """
            UPDATE magic_link_tokens SET used_at = now()
            WHERE id = (
                SELECT id FROM magic_link_tokens
                WHERE token_hash = @hash AND used_at IS NULL AND expires_at > now()
                LIMIT 1
            )
            RETURNING email
            """,
            new { hash = TokenHasher.Hash(rawToken) });

        return claimed;
    }

    private static string MagicLinkEmailBody(string link) =>
        $"""
        <p>Click the link below to sign in. It expires in 15 minutes and can be used once.</p>
        <p><a href="{link}">Sign in</a></p>
        <p>If you did not request this email you can ignore it.</p>
        """;
}
using System.Security.Cryptography;
using System.Text;

namespace Api.Auth;

/// <summary>
/// 256-bit random tokens (base64url) for magic links and sessions; SHA-256 hashes at rest
/// (design doc §5.1, §5.2). The raw token only ever travels in an email/cookie.
/// </summary>
public static class TokenHasher
{
    public static string GenerateToken(int bytes = 32) =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(bytes))
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');

    public static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token))).ToLowerInvariant();
}
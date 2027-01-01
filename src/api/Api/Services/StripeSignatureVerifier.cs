using System.Security.Cryptography;
using System.Text;

namespace Api.Services;

/// <summary>
/// Stripe-Signature verification (design doc §5.4). The signature header is the real webhook
/// protection; never grant entitlement from a browser redirect (architecture rule 2).
/// </summary>
public static class StripeSignatureVerifier
{
    /// <summary>Verifies a Stripe webhook signature. Header format: <c>t=timestamp,v1=hex[,v1=hex]</c>.</summary>
    public static bool Verify(string payload, string? signatureHeader, string signingSecret, DateTimeOffset nowUtc, TimeSpan? tolerance = null)
    {
        if (string.IsNullOrEmpty(signingSecret) || string.IsNullOrEmpty(signatureHeader))
        {
            return false;
        }

        var maxSkew = tolerance ?? TimeSpan.FromMinutes(5);
        string? timestampPart = null;
        var signatures = new List<string>();

        foreach (var element in signatureHeader.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var parts = element.Split('=', 2);
            if (parts.Length != 2)
            {
                continue;
            }

            if (parts[0] == "t")
            {
                timestampPart = parts[1];
            }
            else if (parts[0] == "v1")
            {
                signatures.Add(parts[1]);
            }
        }

        if (timestampPart is null || signatures.Count == 0)
        {
            return false;
        }

        if (!long.TryParse(timestampPart, out var timestampSeconds))
        {
            return false;
        }

        var signedAt = DateTimeOffset.FromUnixTimeSeconds(timestampSeconds);
        if (nowUtc - signedAt > maxSkew || signedAt - nowUtc > maxSkew)
        {
            return false; // tolerance window (design doc §5.4)
        }

        var expected = ComputeSignature($"{timestampPart}.{payload}", signingSecret);
        return signatures.Any(candidate => FixedTimeEqualsHex(candidate, expected));
    }

    /// <summary>HMAC-SHA256 hex of the signed payload. Exposed for tests and the Stripe API surface.</summary>
    public static string ComputeSignature(string signedPayload, string signingSecret)
    {
        var key = Encoding.UTF8.GetBytes(signingSecret);
        var mac = HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(signedPayload));
        return Convert.ToHexString(mac).ToLowerInvariant();
    }

    private static bool FixedTimeEqualsHex(string left, string right)
    {
        try
        {
            var leftBytes = Convert.FromHexString(left);
            var rightBytes = Convert.FromHexString(right);
            return CryptographicOperations.FixedTimeEquals(leftBytes, rightBytes);
        }
        catch (FormatException)
        {
            return false;
        }
    }
}
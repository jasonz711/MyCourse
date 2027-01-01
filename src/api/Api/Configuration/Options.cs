namespace Api.Configuration;

/// <summary>Env-backed options; see .env.example and design doc §10.</summary>
public sealed class StripeOptions
{
    public const string SectionName = "Stripe";
    public string ApiKey { get; init; } = "";
    public string WebhookSecret { get; init; } = "";
    public string SuccessUrl { get; init; } = "";
    public string CancelUrl { get; init; } = "";
}

public sealed class CloudflareOptions
{
    public const string SectionName = "Cloudflare";
    public string AccountId { get; init; } = "";
    public string ApiToken { get; init; } = "";
    public string StreamGatewayUrl { get; init; } = "";

    /// <summary>Max duration (seconds) reserved per Stream direct-upload ticket (design doc §7.1).</summary>
    public int DirectUploadMaxDurationSeconds { get; init; } = 3600;
}

public sealed class ResendOptions
{
    public const string SectionName = "Resend";
    public string ApiKey { get; init; } = "";
    public string FromEmail { get; init; } = "";
}

public sealed class AuthOptions
{
    public const string SectionName = "Auth";
    public string CookieDomain { get; init; } = "";
    public int SessionDays { get; init; } = 30;
    public string GoogleClientId { get; init; } = "";
    public string GoogleClientSecret { get; init; } = "";
    public string GoogleRedirectUri { get; init; } = "";

    /// <summary>
    /// Public origin of the storefront (design doc §10). The API and web app run on
    /// different origins in dev (:5000 vs :3000); when set, the magic-link verify
    /// endpoint bounces to this origin after setting the session cookie.
    /// </summary>
    public string StorefrontUrl { get; init; } = "";
}
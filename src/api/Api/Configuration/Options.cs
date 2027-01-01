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
}
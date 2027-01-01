using Api.Configuration;

namespace Api.Auth;

/// <summary>Opaque session cookie plumbing (design doc §5.1): HttpOnly, Secure, SameSite=Lax.</summary>
public static class SessionCookie
{
    public const string ProductionName = "__Host-session";
    public const string DevelopmentName = "session";

    public static string CookieName(IHostEnvironment environment) =>
        environment.IsDevelopment() ? DevelopmentName : ProductionName;

    public static CookieOptions Build(IHostEnvironment environment, AuthOptions options)
    {
        var cookieOptions = new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = SameSiteMode.Lax,
            Path = "/",
            MaxAge = TimeSpan.FromDays(options.SessionDays > 0 ? options.SessionDays : 30),
        };

        if (!string.IsNullOrWhiteSpace(options.CookieDomain))
        {
            cookieOptions.Domain = options.CookieDomain;
        }

        return cookieOptions;
    }
}
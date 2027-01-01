using Api.Auth;
using Api.Configuration;
using Api.Data;
using Api.Services;
using Dapper;
using Api.Contracts;
using Microsoft.Extensions.Options;

namespace Api.Endpoints;

public static class AuthEndpoints
{
    private static readonly TimeSpan MagicLinkWindow = TimeSpan.FromMinutes(10);

    public static RouteGroupBuilder MapAuthEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/v1/auth").WithTags("auth");

        // Always returns 200 — no account enumeration (architecture rule 5).
        group.MapPost("/magic-link", async (
            MagicLinkRequest request,
            MagicLinkService magicLinks,
            SlidingWindowRateLimiter rateLimiter,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var email = request.Email?.Trim().ToLowerInvariant();
            if (!MagicLinkService.IsValidEmail(email))
            {
                throw new ApiException(StatusCodes.Status400BadRequest, ApiErrorCodes.Validation, "A valid email address is required.");
            }

            var clientIp = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
            if (!rateLimiter.IsAllowed($"magic:ip:{clientIp}", 10, MagicLinkWindow) ||
                !rateLimiter.IsAllowed($"magic:email:{email}", 3, MagicLinkWindow))
            {
                throw new ApiException(StatusCodes.Status429TooManyRequests, ApiErrorCodes.RateLimited, "Too many requests; try again later.");
            }

            var verifyBaseUrl = $"{httpContext.Request.Scheme}://{httpContext.Request.Host}";
            await magicLinks.RequestAsync(email!, verifyBaseUrl, cancellationToken);

            return Results.Ok(new { status = "check_your_email" });
        });

        group.MapGet("/verify", async (
            string? token,
            string? next,
            ISessionService sessions,
            MagicLinkService magicLinks,
            IHostEnvironment environment,
            IOptions<AuthOptions> authOptions,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            // Claim exactly once: the conditional update both validates and consumes the token.
            var email = string.IsNullOrWhiteSpace(token) ? null : await magicLinks.ClaimAsync(token, cancellationToken);
            if (email is null)
            {
                throw new ApiException(StatusCodes.Status401Unauthorized, ApiErrorCodes.InvalidToken, "This sign-in link is invalid or has expired.");
            }

            var user = await ResolveUserByEmailAsync(httpContext, email);

            var rawToken = await sessions.CreateSessionAsync(user.Id, cancellationToken);
            httpContext.Response.Cookies.Append(
                SessionCookie.CookieName(environment),
                rawToken,
                SessionCookie.Build(environment, authOptions.Value));

            return RedirectToStorefront(authOptions.Value, SanitizeNext(next));
        });

        // Google OAuth (design doc §5.3) — not implemented in the scaffold.
        group.MapGet("/google/start", () => NotImplementedGoogle());
        group.MapGet("/google/callback", () => NotImplementedGoogle());

        // Design doc §4.2 lists the current-user endpoint at /api/v1/me (not under /auth).
        routes.MapGet("/api/v1/me", (HttpContext httpContext) =>
        {
            var user = httpContext.GetCurrentUser();
            return Results.Ok(new MeDto(user.Id, user.Email, user.Name, user.Role));
        }).RequireAuth();

        group.MapPost("/logout", async (HttpContext httpContext, ISessionService sessions) =>
        {
            var environment = httpContext.RequestServices.GetRequiredService<IHostEnvironment>();
            await sessions.RevokeAsync(httpContext.Request.Cookies[SessionCookie.CookieName(environment)]);
            httpContext.Response.Cookies.Delete(SessionCookie.CookieName(environment), new CookieOptions { Path = "/" });
            return Results.Ok(new { status = "logged_out" });
        });

        return group;
    }

    private static async Task<CurrentUser> ResolveUserByEmailAsync(HttpContext httpContext, string? email)
    {
        var factory = httpContext.RequestServices.GetRequiredService<IDbConnectionFactory>();
        using var connection = factory.CreateOpenConnection();
        var user = await connection.QueryFirstOrDefaultAsync<CurrentUser>(
            """
            INSERT INTO users (email, last_login_at)
            VALUES (@email, now())
            ON CONFLICT (email) DO UPDATE SET last_login_at = now()
            RETURNING id, email, name, role
            """,
            new { email });

        return user ?? throw new ApiException(StatusCodes.Status500InternalServerError, ApiErrorCodes.Internal, "User lookup failed.");
    }

    /// <summary>Allow-list relative redirect targets only (open-redirect protection).</summary>
    private static IResult NotImplementedGoogle() =>
        Results.Json(
            new ApiErrorResponse(new ApiError(ApiErrorCodes.NotImplemented, "Google sign-in is not implemented yet.")),
            statusCode: StatusCodes.Status501NotImplemented);

    /// <summary>
    /// Post-verify bounce. With Auth:StorefrontUrl configured (storefront and API on
    /// separate origins) redirect to the configured origin; otherwise a local relative
    /// redirect. The path is always a sanitised same-site relative path and the origin
    /// comes from server config only, so this cannot be abused for open redirects.
    /// </summary>
    private static IResult RedirectToStorefront(AuthOptions options, string next) =>
        !string.IsNullOrWhiteSpace(options.StorefrontUrl)
            ? Results.Redirect($"{options.StorefrontUrl.TrimEnd('/')}{next}")
            : Results.LocalRedirect(next);

    internal static string SanitizeNext(string? next) =>
        !string.IsNullOrWhiteSpace(next) && next.StartsWith('/') && !next.StartsWith("//") && !next.Contains('\\')
            ? next
            : "/my-courses";
}
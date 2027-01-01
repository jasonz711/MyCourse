using Api.Configuration;
using Api.Contracts;

namespace Api.Auth;

/// <summary>
/// Endpoint filters enforcing server-side auth on every request (architecture rule 1:
/// the API is the only gate; hiding UI is cosmetic, never a security control).
/// </summary>
public static class AuthFilters
{
    public const string CurrentUserItemKey = "__currentUser";

    public static RouteHandlerBuilder RequireAuth(this RouteHandlerBuilder builder) =>
        builder.AddEndpointFilter(async (context, next) =>
        {
            var httpContext = context.HttpContext;
            var sessions = httpContext.RequestServices.GetRequiredService<ISessionService>();
            var environment = httpContext.RequestServices.GetRequiredService<IHostEnvironment>();
            var options = httpContext.RequestServices.GetRequiredService<Microsoft.Extensions.Options.IOptions<AuthOptions>>();

            var rawToken = httpContext.Request.Cookies[SessionCookie.CookieName(environment)];
            var user = await sessions.ResolveAsync(rawToken);
            if (user is null)
            {
                return Results.Json(
                    new ApiErrorResponse(new ApiError(ApiErrorCodes.Unauthenticated, "Authentication required.")),
                    statusCode: StatusCodes.Status401Unauthorized);
            }

            httpContext.Items[CurrentUserItemKey] = user;
            return await next(context);
        });

    public static RouteHandlerBuilder RequireAdmin(this RouteHandlerBuilder builder) =>
        RequireAuth(builder).AddEndpointFilter(async (context, next) =>
        {
            var user = context.HttpContext.GetCurrentUser();
            if (!string.Equals(user.Role, "admin", StringComparison.Ordinal))
            {
                return Results.Json(
                    new ApiErrorResponse(new ApiError(ApiErrorCodes.Forbidden, "Admin role required.")),
                    statusCode: StatusCodes.Status403Forbidden);
            }

            return await next(context);
        });

    public static CurrentUser GetCurrentUser(this HttpContext context) =>
        context.Items.TryGetValue(CurrentUserItemKey, out var value) && value is CurrentUser user
            ? user
            : throw new InvalidOperationException("No authenticated user on the current request.");
}
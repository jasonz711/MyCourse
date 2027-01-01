using Api.Auth;
using Api.Contracts;
using Api.Services;

namespace Api.Endpoints;

public static class BillingEndpoints
{
    private static readonly TimeSpan CheckoutWindow = TimeSpan.FromMinutes(10);

    public static RouteGroupBuilder MapBillingEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/v1/billing").WithTags("billing");

        // Guests may check out too (design doc 4.1/6.2 - sign-in after payment): unauthenticated
        // requests are limited per-IP only; a valid session adds a per-user cap and prefills email.
        group.MapPost("/checkout-session", async (
            CheckoutSessionRequest request,
            StripeCheckoutService checkout,
            SlidingWindowRateLimiter rateLimiter,
            ISessionService sessions,
            IHostEnvironment environment,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            string? customerEmail = null;
            var clientIp = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
            var limited = !rateLimiter.IsAllowed($"checkout:ip:{clientIp}", 10, CheckoutWindow);
            if (!limited)
            {
                var user = await sessions.ResolveAsync(httpContext.Request.Cookies[SessionCookie.CookieName(environment)], cancellationToken);
                if (user is not null)
                {
                    customerEmail = user.Email;
                    limited = !rateLimiter.IsAllowed($"checkout:user:{user.Id}", 5, CheckoutWindow);
                }
            }
            if (limited)
            {
                throw new ApiException(StatusCodes.Status429TooManyRequests, ApiErrorCodes.RateLimited, "Too many checkout attempts; try again later.");
            }

            var slug = request.CourseSlug?.Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(slug))
            {
                throw new ApiException(StatusCodes.Status400BadRequest, ApiErrorCodes.Validation, "courseSlug is required.");
            }

            var url = await checkout.CreateCheckoutSessionAsync(slug, customerEmail, cancellationToken);
            return Results.Ok(new CheckoutSessionResponse(url));
        });

        // Public return page: shows order status after Stripe redirect. Never grants entitlement here
        // (architecture rule 2 — only the webhook does); it merely reports session state.
        group.MapGet("/return", async (string? session_id, StripeCheckoutService checkout, CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(session_id))
            {
                throw new ApiException(StatusCodes.Status400BadRequest, ApiErrorCodes.Validation, "session_id is required.");
            }

            var status = await checkout.GetSessionAsync(session_id, cancellationToken);
            return status is null
                ? Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Session not found.")), statusCode: StatusCodes.Status404NotFound)
                : Results.Ok(status);
        });

        return group;
    }
}
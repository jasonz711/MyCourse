using System.Text;
using Api.Configuration;
using Api.Contracts;
using Api.Services;
using Microsoft.Extensions.Options;

namespace Api.Endpoints;

public static class WebhookEndpoints
{
    public static RouteGroupBuilder MapWebhookEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/v1/stripe").WithTags("webhooks");

        // The Stripe signature header is the real protection (design doc §5.4). Respond 200 for
        // valid events; Stripe retries anything else.
        group.MapPost("/webhook", async (HttpContext httpContext, StripeWebhookHandler handler, IOptions<StripeOptions> stripeOptions) =>
        {
            using var reader = new StreamReader(httpContext.Request.Body, Encoding.UTF8);
            var payload = await reader.ReadToEndAsync(httpContext.RequestAborted);

            var signature = httpContext.Request.Headers["Stripe-Signature"];
            if (!StripeSignatureVerifier.Verify(payload, signature, stripeOptions.Value.WebhookSecret, DateTimeOffset.UtcNow))
            {
                return Results.Json(
                    new ApiErrorResponse(new ApiError(ApiErrorCodes.InvalidSignature, "Invalid webhook signature.")),
                    statusCode: StatusCodes.Status400BadRequest);
            }

            await handler.HandleAsync(payload, httpContext.RequestAborted);
            return Results.Ok(new { received = true });
        });

        return group;
    }
}
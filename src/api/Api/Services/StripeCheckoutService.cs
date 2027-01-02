using Dapper;
using Api.Configuration;
using Api.Contracts;
using Api.Data;
using Microsoft.Extensions.Options;

namespace Api.Services;

/// <summary>
/// Creates Stripe hosted Checkout sessions via the REST API (no SDK; form-encoded requests).
/// The webhook — never this endpoint — is the source of truth for entitlements.
/// </summary>
public sealed class StripeCheckoutService(HttpClient httpClient, IOptions<StripeOptions> options, IDbConnectionFactory connectionFactory, ILogger<StripeCheckoutService> logger)
{
    public async Task<string> CreateCheckoutSessionAsync(string courseSlug, string? customerEmail = null, CancellationToken cancellationToken = default)
    {
        var settings = options.Value;
        if (string.IsNullOrWhiteSpace(settings.ApiKey))
        {
            throw new ApiException(StatusCodes.Status503ServiceUnavailable, ApiErrorCodes.NotImplemented, "Stripe is not configured.");
        }

        var course = await connectionFactory.CreateOpenConnection().QueryFirstOrDefaultAsync<CourseRow?>(
            """
            SELECT id, slug, title, price_cents AS "PriceCents", currency, stripe_price_id AS "StripePriceId"
            FROM courses
            WHERE published AND slug = @slug
            """,
            new { slug = courseSlug });

        if (course is null)
        {
            throw new ApiException(StatusCodes.Status404NotFound, ApiErrorCodes.NotFound, "Course not found.");
        }

        var priceId = course.StripePriceId;
        if (string.IsNullOrWhiteSpace(priceId))
        {
            throw new ApiException(StatusCodes.Status503ServiceUnavailable, ApiErrorCodes.NotImplemented, $"Course '{courseSlug}' has no Stripe price yet; publish it first.");
        }

        var form = new Dictionary<string, string>
        {
            ["mode"] = "payment",
            ["client_reference_id"] = course.Slug,
            ["line_items[0][price]"] = priceId,
            ["line_items[0][quantity]"] = "1",
            ["success_url"] = settings.SuccessUrl,
            ["cancel_url"] = settings.CancelUrl,
        };
        if (!string.IsNullOrWhiteSpace(customerEmail))
        {
            form["customer_email"] = MagicLinkService.NormalizeEmail(customerEmail);
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.stripe.com/v1/checkout/sessions")
        {
            Content = new FormUrlEncodedContent(form),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", settings.ApiKey);

        using var response = await httpClient.SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            logger.LogError("Stripe checkout session creation failed ({Status}): {Body}", (int)response.StatusCode, body);
            throw new ApiException(StatusCodes.Status502BadGateway, ApiErrorCodes.Internal, "Payment provider error.");
        }

        using var document = System.Text.Json.JsonDocument.Parse(body);
        var url = document.RootElement.TryGetProperty("url", out var urlElement) ? urlElement.GetString() : null;
        if (string.IsNullOrWhiteSpace(url))
        {
            throw new ApiException(StatusCodes.Status502BadGateway, ApiErrorCodes.Internal, "Payment provider error.");
        }

        return url;
    }

    public async Task<CheckoutReturnDto?> GetSessionAsync(string sessionId, CancellationToken cancellationToken = default)
    {
        var settings = options.Value;
        if (string.IsNullOrWhiteSpace(settings.ApiKey))
        {
            throw new ApiException(StatusCodes.Status503ServiceUnavailable, ApiErrorCodes.NotImplemented, "Stripe is not configured.");
        }

        using var request = new HttpRequestMessage(HttpMethod.Get, $"https://api.stripe.com/v1/checkout/sessions/{Uri.EscapeDataString(sessionId)}");
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", settings.ApiKey);

        using var response = await httpClient.SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            throw new ApiException(StatusCodes.Status502BadGateway, ApiErrorCodes.Internal, "Payment provider error.");
        }

        using var document = System.Text.Json.JsonDocument.Parse(body);
        var root = document.RootElement;
        var status = root.TryGetProperty("status", out var statusElement) ? statusElement.GetString() : null;
        var paymentStatus = root.TryGetProperty("payment_status", out var paymentElement) ? paymentElement.GetString() : null;
        var customerEmail = root.TryGetProperty("customer_details", out var details) && details.TryGetProperty("email", out var email) ? email.GetString() : null;

        return new CheckoutReturnDto(sessionId, status ?? "unknown", paymentStatus, customerEmail);
    }

    private sealed record CourseRow(Guid Id, string Slug, string Title, int PriceCents, string Currency, string? StripePriceId);
}

using System.Text.Json;
using Dapper;
using Api.Data;

namespace Api.Services;

/// <summary>
/// Processes Stripe webhook events idempotently via the webhook_events table
/// (architecture rule 2: the webhook is the source of truth for entitlements).
/// </summary>
public sealed class StripeWebhookHandler(IDbConnectionFactory connectionFactory, ILogger<StripeWebhookHandler> logger)
{
    public async Task HandleAsync(string payload, CancellationToken cancellationToken = default)
    {
        using var document = JsonDocument.Parse(payload);
        var root = document.RootElement;
        var eventType = root.GetProperty("type").GetString() ?? "unknown";
        var eventId = root.GetProperty("id").GetString()
            ?? throw new InvalidOperationException("Stripe event has no id.");

        using var connection = connectionFactory.CreateOpenConnection();
        using var transaction = (System.Data.Common.DbTransaction)connection.BeginTransaction();
        try
        {
            // Idempotency gate: first writer wins; duplicates are acknowledged without re-processing.
            var inserted = await connection.ExecuteAsync(
                """
                INSERT INTO webhook_events (stripe_event_id, event_type)
                VALUES (@eventId, @eventType)
                ON CONFLICT DO NOTHING
                """,
                new { eventId, eventType },
                transaction);

            if (inserted == 0)
            {
                logger.LogInformation("Webhook event {EventId} already processed; skipping.", eventId);
                await transaction.CommitAsync(cancellationToken);
                return;
            }

            if (eventType == "checkout.session.completed")
            {
                await ProcessCheckoutCompletedAsync(connection, transaction, root.GetProperty("data").GetProperty("object"), cancellationToken);
            }
            else
            {
                logger.LogInformation("Webhook event {EventId} ({EventType}) acknowledged; no processing rule yet.", eventId, eventType);
            }

            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private async Task ProcessCheckoutCompletedAsync(
        System.Data.IDbConnection connection,
        System.Data.IDbTransaction transaction,
        JsonElement session,
        CancellationToken cancellationToken)
    {
        var sessionId = session.GetProperty("id").GetString()
            ?? throw new InvalidOperationException("checkout.session has no id.");

        var customerEmail = ReadOptionalString(session, "customer_details", "email")
            ?? ReadOptionalString(session, "customer", "email");
        if (string.IsNullOrWhiteSpace(customerEmail))
        {
            throw new InvalidOperationException($"Checkout session {sessionId} has no customer email; cannot attribute entitlement.");
        }

        customerEmail = MagicLinkService.NormalizeEmail(customerEmail);
        var amountTotal = session.TryGetProperty("amount_total", out var amount) ? amount.GetInt32() : 0;
        var currency = session.TryGetProperty("currency", out var currencyElement) ? currencyElement.GetString() ?? "aud" : "aud";

        // The course is resolved from client_reference_id, which the checkout-session endpoint
        // sets to the course slug when creating the session.
        var courseSlug = ReadOptionalString(session, "client_reference_id");
        if (string.IsNullOrWhiteSpace(courseSlug))
        {
            throw new InvalidOperationException($"Checkout session {sessionId} has no client_reference_id (course slug); cannot attribute entitlement.");
        }

        var paymentIntentId = ReadOptionalString(session, "payment_intent");
        if (string.IsNullOrWhiteSpace(paymentIntentId))
        {
            throw new InvalidOperationException($"Checkout session {sessionId} has no payment_intent.");
        }

        // Users are created here because guests check out before any login ever happens.
        var userId = await connection.ExecuteScalarAsync<Guid>(
            """
            INSERT INTO users (email) VALUES (@email)
            ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
            RETURNING id
            """,
            new { email = customerEmail },
            transaction);

        var insertedOrder = await connection.ExecuteAsync(
            """
            INSERT INTO orders (user_id, course_id, stripe_payment_intent_id, stripe_checkout_session_id, amount_cents, currency, status)
            SELECT @userId, c.id, @paymentIntentId, @sessionId, @amountCents, @currency, 'paid'
            FROM courses c
            WHERE c.slug = @courseSlug
            """,
            new { userId, paymentIntentId, sessionId, amountCents = amountTotal, currency, courseSlug },
            transaction);

        if (insertedOrder == 0)
        {
            throw new InvalidOperationException($"No published course with slug {courseSlug} for checkout session {sessionId}.");
        }

        logger.LogInformation("Order recorded for {Email} (checkout session {SessionId}).", customerEmail, sessionId);
    }

    private static string? ReadOptionalString(JsonElement parent, params string[] propertyNames)
    {
        JsonElement current = parent;
        foreach (var name in propertyNames)
        {
            if (current.ValueKind != JsonValueKind.Object || !current.TryGetProperty(name, out current))
            {
                return null;
            }

            if (current.ValueKind == JsonValueKind.Null)
            {
                return null;
            }
        }

        return current.ValueKind == JsonValueKind.String ? current.GetString() : current.ToString();
    }
}
using Dapper;
using Api.Auth;
using Api.Configuration;
using Api.Contracts;
using Api.Data;
using Api.Services;
using Microsoft.Extensions.Options;

namespace Api.Endpoints;

public static class AdminEndpoints
{
    public static RouteGroupBuilder MapAdminEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/v1/admin").WithTags("admin");

        group.MapGet("/courses", async (IDbConnectionFactory connectionFactory, CancellationToken cancellationToken) =>
        {
            using var connection = connectionFactory.CreateOpenConnection();
            var rows = await connection.QueryAsync<AdminCourseRow>(
                """
                SELECT id, slug, title, summary, description, level, price_cents AS "PriceCents", currency,
                       stripe_price_id AS "StripePriceId", published, sort_order, created_at AS "CreatedAt", updated_at AS "UpdatedAt"
                FROM courses
                ORDER BY sort_order, created_at
                """);

            return Results.Ok(rows.AsList());
        }).RequireAuth().RequireAdmin();

        group.MapPost("/courses", async (
            AdminCourseCreateRequest request,
            IDbConnectionFactory connectionFactory,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            ValidateCourseRequest(request);
            using var connection = connectionFactory.CreateOpenConnection();

            var slug = request.Slug.Trim().ToLowerInvariant();
            var slugExists = await connection.ExecuteScalarAsync<bool>(
                "SELECT EXISTS (SELECT 1 FROM courses WHERE slug = @slug)",
                new { slug });
            if (slugExists)
            {
                throw new ApiException(StatusCodes.Status409Conflict, ApiErrorCodes.Conflict, "A course with this slug already exists.");
            }

            var id = await connection.ExecuteScalarAsync<Guid>(
                """
                INSERT INTO courses (slug, title, summary, description, level, price_cents, currency, sort_order)
                VALUES (@slug, @title, @summary, @description, @level, @priceCents, 'AUD',
                        COALESCE((SELECT MAX(sort_order) + 1 FROM courses), 0))
                RETURNING id
                """,
                new
                {
                    slug,
                    request.Title,
                    request.Summary,
                    request.Description,
                    request.Level,
                    request.PriceCents,
                });

            LogAdmin(httpContext, "Admin {AdminEmail} created course {CourseId}.", httpContext.GetCurrentUser().Email, id);
            return Results.Created($"/api/v1/admin/courses/{id}", new { id });
        }).RequireAuth().RequireAdmin();

        group.MapPut("/courses/{id:guid}", async (
            Guid id,
            AdminCourseUpdateRequest request,
            IDbConnectionFactory connectionFactory,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            ValidateCourseRequestParts(request.Title, request.Summary, request.Description, request.Level, request.PriceCents);
            using var connection = connectionFactory.CreateOpenConnection();
            var affected = await connection.ExecuteAsync(
                """
                UPDATE courses
                SET title = @title, summary = @summary, description = @description,
                    level = @level, price_cents = @priceCents, updated_at = now()
                WHERE id = @id
                """,
                new { id, request.Title, request.Summary, request.Description, request.Level, request.PriceCents });

            return affected == 0
                ? Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Course not found.")), statusCode: StatusCodes.Status404NotFound)
                : Results.NoContent();
        }).RequireAuth().RequireAdmin();

        group.MapDelete("/courses/{id:guid}", async (
            Guid id,
            IDbConnectionFactory connectionFactory,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            using var connection = connectionFactory.CreateOpenConnection();
            var orderCount = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM orders WHERE course_id = @id",
                new { id });

            if (orderCount > 0)
            {
                // Never delete a course with sales history; unpublish instead (architecture rule 3).
                throw new ApiException(StatusCodes.Status409Conflict, ApiErrorCodes.Conflict, "Course has orders; unpublish it instead of deleting.");
            }

            var affected = await connection.ExecuteAsync("DELETE FROM courses WHERE id = @id", new { id });
            return affected == 0
                ? Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Course not found.")), statusCode: StatusCodes.Status404NotFound)
                : Results.NoContent();
        }).RequireAuth().RequireAdmin();

        group.MapPost("/courses/{id:guid}/publish", async (
            Guid id,
            IDbConnectionFactory connectionFactory,
            HttpClient httpClient,
            IOptions<StripeOptions> stripeOptions,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            using var connection = connectionFactory.CreateOpenConnection();
            var course = await connection.QueryFirstOrDefaultAsync<CourseRow?>(
                "SELECT slug, title, summary, description, price_cents AS \"PriceCents\", currency, stripe_price_id AS \"StripePriceId\" FROM courses WHERE id = @id",
                new { id });

            if (course is null)
            {
                return Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Course not found.")), statusCode: StatusCodes.Status404NotFound);
            }

            var stripe = stripeOptions.Value;
            if (!string.IsNullOrWhiteSpace(stripe.ApiKey) && string.IsNullOrWhiteSpace(course.StripePriceId))
            {
                // Create the Stripe product + one-time price on first publish.
                var productId = await CreateStripeProductAsync(httpClient, stripe, course.Title, course.Summary, cancellationToken);
                var priceId = await CreateStripePriceAsync(httpClient, stripe, productId, course.PriceCents, course.Currency, cancellationToken);
                await connection.ExecuteAsync(
                    "UPDATE courses SET stripe_price_id = @priceId, published = true, updated_at = now() WHERE id = @id",
                    new { id, priceId });
            }
            else
            {
                await connection.ExecuteAsync("UPDATE courses SET published = true, updated_at = now() WHERE id = @id", new { id });
            }

            LogAdmin(httpContext, "Admin {AdminEmail} published course {CourseId}.", httpContext.GetCurrentUser().Email, id);
            return Results.Ok(new { id, published = true });
        }).RequireAuth().RequireAdmin();

        group.MapPost("/courses/{courseId:guid}/lessons", async (
            Guid courseId,
            LessonCreateRequest request,
            IDbConnectionFactory connectionFactory,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(request.Title))
            {
                throw new ApiException(StatusCodes.Status400BadRequest, ApiErrorCodes.Validation, "Lesson title is required.");
            }

            using var connection = connectionFactory.CreateOpenConnection();
            var courseExists = await connection.ExecuteScalarAsync<bool>(
                "SELECT EXISTS (SELECT 1 FROM courses WHERE id = @courseId)",
                new { courseId });

            if (!courseExists)
            {
                return Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Course not found.")), statusCode: StatusCodes.Status404NotFound);
            }

            var id = await connection.ExecuteScalarAsync<Guid>(
                """
                INSERT INTO lessons (course_id, title, position)
                VALUES (@courseId, @title, @position)
                RETURNING id
                """,
                new { courseId, request.Title, request.Position });

            return Results.Created($"/api/v1/admin/lessons/{id}", new { id });
        }).RequireAuth().RequireAdmin();

        group.MapGet("/courses/{courseId:guid}/lessons", async (
            Guid courseId,
            IDbConnectionFactory connectionFactory,
            CancellationToken cancellationToken) =>
        {
            using var connection = connectionFactory.CreateOpenConnection();
            var courseExists = await connection.ExecuteScalarAsync<bool>(
                "SELECT EXISTS (SELECT 1 FROM courses WHERE id = @courseId)",
                new { courseId });

            if (!courseExists)
            {
                return Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Course not found.")), statusCode: StatusCodes.Status404NotFound);
            }

            var lessons = await connection.QueryAsync<LessonRow>(
                "SELECT id, title, position, stream_asset_id AS streamAssetId FROM lessons WHERE course_id = @courseId ORDER BY position",
                new { courseId });

            return Results.Ok(lessons);
        }).RequireAuth().RequireAdmin();

        group.MapPut("/lessons/{lessonId:guid}", async (
            Guid lessonId,
            LessonUpdateRequest request,
            IDbConnectionFactory connectionFactory,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(request.Title))
            {
                throw new ApiException(StatusCodes.Status400BadRequest, ApiErrorCodes.Validation, "Lesson title is required.");
            }

            using var connection = connectionFactory.CreateOpenConnection();
            var affected = await connection.ExecuteAsync(
                "UPDATE lessons SET title = @title, position = @position WHERE id = @lessonId",
                new { lessonId, request.Title, request.Position });

            return affected == 0
                ? Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Lesson not found.")), statusCode: StatusCodes.Status404NotFound)
                : Results.NoContent();
        }).RequireAuth().RequireAdmin();

        group.MapDelete("/lessons/{lessonId:guid}", async (
            Guid lessonId,
            IDbConnectionFactory connectionFactory,
            CancellationToken cancellationToken) =>
        {
            using var connection = connectionFactory.CreateOpenConnection();
            var affected = await connection.ExecuteAsync(
                "DELETE FROM lessons WHERE id = @lessonId",
                new { lessonId });

            return affected == 0
                ? Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Lesson not found.")), statusCode: StatusCodes.Status404NotFound)
                : Results.NoContent();
        }).RequireAuth().RequireAdmin();

        group.MapPost("/lessons/{lessonId:guid}/video", async (
            Guid lessonId,
            IDbConnectionFactory connectionFactory,
            IOptions<CloudflareOptions> cloudflareOptions,
            IHttpClientFactory httpClientFactory,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var cloudflare = cloudflareOptions.Value;
            if (string.IsNullOrWhiteSpace(cloudflare.AccountId) || string.IsNullOrWhiteSpace(cloudflare.ApiToken))
            {
                throw new ApiException(StatusCodes.Status501NotImplemented, ApiErrorCodes.NotImplemented,
                    "Cloudflare Stream is not configured; cannot issue a direct-upload ticket (design doc §7.1).");
            }

            using var connection = connectionFactory.CreateOpenConnection();
            var lessonExists = await connection.ExecuteScalarAsync<bool>(
                "SELECT EXISTS (SELECT 1 FROM lessons WHERE id = @lessonId)",
                new { lessonId });

            if (!lessonExists)
            {
                return Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Lesson not found.")), statusCode: StatusCodes.Status404NotFound);
            }

            var maxDurationSeconds = cloudflare.DirectUploadMaxDurationSeconds > 0 ? cloudflare.DirectUploadMaxDurationSeconds : 3600;
            var (assetId, uploadUrl) = await CreateDirectUploadTicketAsync(httpClientFactory, cloudflare, maxDurationSeconds, cancellationToken);

            // Store the asset id on the lesson; the one-time upload URL is never persisted (architecture rule 4).
            await connection.ExecuteAsync(
                "UPDATE lessons SET stream_asset_id = @streamAssetId WHERE id = @lessonId",
                new { streamAssetId = assetId, lessonId });

            LogAdmin(httpContext, "Admin {AdminEmail} issued a Stream upload ticket for lesson {LessonId} (asset {AssetId}).", httpContext.GetCurrentUser().Email, lessonId, assetId);
            return Results.Ok(new VideoUploadTicketDto(assetId, uploadUrl, maxDurationSeconds));
        }).RequireAuth().RequireAdmin();

        group.MapGet("/courses/{courseId:guid}/students", async (
            Guid courseId,
            IDbConnectionFactory connectionFactory,
            CancellationToken cancellationToken) =>
        {
            using var connection = connectionFactory.CreateOpenConnection();
            var rows = await connection.QueryAsync<StudentRow>(
                """
                SELECT u.id AS "UserId", u.email, u.name, MIN(o.created_at) AS "PurchasedAt"
                FROM orders o
                JOIN users u ON u.id = o.user_id
                WHERE o.course_id = @courseId
                GROUP BY u.id, u.email, u.name
                ORDER BY MIN(o.created_at) DESC
                """, new { courseId });

            return Results.Ok(rows.Select(r => new StudentDto(r.UserId, r.Email, r.Name, r.PurchasedAt)).ToList());
        }).RequireAuth().RequireAdmin();

        return group;
    }

    private static void ValidateCourseRequest(AdminCourseCreateRequest request)
    {
        ValidateCourseRequestParts(request.Title, request.Summary, request.Description, request.Level, request.PriceCents);

        if (string.IsNullOrWhiteSpace(request.Slug))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, ApiErrorCodes.Validation, "slug is required.");
        }
    }

    private static void ValidateCourseRequestParts(string? title, string? summary, string? description, string? level, int priceCents)
    {
        if (string.IsNullOrWhiteSpace(title) || string.IsNullOrWhiteSpace(summary) ||
            string.IsNullOrWhiteSpace(description) || string.IsNullOrWhiteSpace(level) || priceCents < 0)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, ApiErrorCodes.Validation, "Invalid course payload.");
        }

        if (level is not ("beginner" or "intermediate" or "advanced"))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, ApiErrorCodes.Validation, "level must be beginner, intermediate, or advanced.");
        }
    }

    private static void LogAdmin(HttpContext httpContext, string message, params object[] args) =>
        httpContext.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Api.Admin").LogInformation(message, args);

    /// <summary>
    /// Issues a short-lived Cloudflare Stream direct-upload ticket (design doc §7.1). The client
    /// POSTs the video file to the one-time upload URL; the API never proxies large uploads.
    /// </summary>
    private static async Task<(string AssetId, string UploadUrl)> CreateDirectUploadTicketAsync(
        IHttpClientFactory httpClientFactory,
        CloudflareOptions cloudflare,
        int maxDurationSeconds,
        CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"https://api.cloudflare.com/client/v4/accounts/{cloudflare.AccountId}/stream/direct_upload")
        {
            Content = JsonContent.Create(new { maxDurationSeconds }),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", cloudflare.ApiToken);

        using var response = await httpClientFactory.CreateClient("cloudflare-stream").SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            throw new ApiException(StatusCodes.Status502BadGateway, ApiErrorCodes.Internal, "Cloudflare Stream direct-upload ticket creation failed.");
        }

        try
        {
            using var document = System.Text.Json.JsonDocument.Parse(body);
            var result = document.RootElement.GetProperty("result");
            var assetId = result.GetProperty("uid").GetString();
            var uploadUrl = result.GetProperty("uploadURL").GetString();
            if (string.IsNullOrEmpty(assetId) || string.IsNullOrEmpty(uploadUrl))
            {
                throw new ApiException(StatusCodes.Status502BadGateway, ApiErrorCodes.Internal, "Cloudflare Stream direct-upload ticket creation failed.");
            }

            return (assetId, uploadUrl);
        }
        catch (System.Text.Json.JsonException)
        {
            throw new ApiException(StatusCodes.Status502BadGateway, ApiErrorCodes.Internal, "Cloudflare Stream direct-upload ticket creation failed.");
        }
    }

    private static async Task<string> CreateStripeProductAsync(HttpClient httpClient, StripeOptions stripe, string name, string description, CancellationToken cancellationToken)
    {
        var form = new Dictionary<string, string> { ["name"] = name, ["description"] = description };
        return await PostStripeAsync(httpClient, stripe, "products", form, cancellationToken);
    }

    private static async Task<string> CreateStripePriceAsync(HttpClient httpClient, StripeOptions stripe, string productId, int unitAmountCents, string currency, CancellationToken cancellationToken)
    {
        var form = new Dictionary<string, string>
        {
            ["product"] = productId,
            ["unit_amount"] = unitAmountCents.ToString(),
            ["currency"] = currency.ToLowerInvariant(),
        };
        return await PostStripeAsync(httpClient, stripe, "prices", form, cancellationToken);
    }

    private static async Task<string> PostStripeAsync(HttpClient httpClient, StripeOptions stripe, string path, Dictionary<string, string> form, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"https://api.stripe.com/v1/{path}")
        {
            Content = new FormUrlEncodedContent(form),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", stripe.ApiKey);

        using var response = await httpClient.SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            throw new ApiException(StatusCodes.Status502BadGateway, ApiErrorCodes.Internal, $"Stripe {path} creation failed.");
        }

        using var document = System.Text.Json.JsonDocument.Parse(body);
        return document.RootElement.GetProperty("id").GetString()
            ?? throw new ApiException(StatusCodes.Status502BadGateway, ApiErrorCodes.Internal, $"Stripe {path} creation failed.");
    }

    private sealed record AdminCourseRow(
        Guid Id, string Slug, string Title, string Summary, string Description,
        string Level, int PriceCents, string Currency, string? StripePriceId,
        bool Published, int SortOrder, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);

    private sealed record StudentRow(Guid UserId, string Email, string? Name, DateTimeOffset PurchasedAt);
    private sealed record LessonRow(Guid Id, string Title, int Position, string? StreamAssetId);

    private sealed record CourseRow(string Slug, string Title, string Summary, string Description, int PriceCents, string Currency, string? StripePriceId);
}

namespace Api.Contracts;

// ---- Public catalog ----

public sealed record CourseSummaryDto(Guid Id, string Slug, string Title, string Summary, string Level, int PriceCents, string Currency);

public sealed record LessonDto(Guid Id, string Title, int Position, int? DurationSeconds);

public sealed record CourseDetailDto(
    Guid Id,
    string Slug,
    string Title,
    string Summary,
    string Description,
    string Level,
    int PriceCents,
    string Currency,
    IReadOnlyList<LessonDto> Lessons);

// ---- Auth ----

public sealed record MagicLinkRequest(string Email);

public sealed record MeDto(Guid Id, string Email, string? Name, string Role);

// ---- Billing ----

public sealed record CheckoutSessionRequest(string CourseSlug);

public sealed record CheckoutSessionResponse(string Url);

public sealed record CheckoutReturnDto(string SessionId, string Status, string? PaymentStatus, string? CustomerEmail);

// ---- Learning (entitled) ----

public sealed record OwnedLessonDto(Guid Id, string Title, int Position, int? DurationSeconds, bool HasVideo);

public sealed record PlaybackDto(string? SignedUrl, string? EmbedHtml);

// ---- Admin ----

public sealed record AdminCourseCreateRequest(string Slug, string Title, string Summary, string Description, string Level, int PriceCents);

public sealed record AdminCourseUpdateRequest(string Title, string Summary, string Description, string Level, int PriceCents);

public sealed record LessonCreateRequest(string Title, int Position);

public sealed record LessonUpdateRequest(string Title, int Position);

public sealed record StudentDto(Guid UserId, string Email, string? Name, DateTimeOffset PurchasedAt);

/// <summary>One-time Cloudflare Stream direct-upload ticket (design doc §4.3 / §7.1).</summary>
public sealed record VideoUploadTicketDto(string AssetId, string UploadUrl, int MaxDurationSeconds);
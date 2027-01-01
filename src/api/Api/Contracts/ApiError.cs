namespace Api.Contracts;

/// <summary>Shared error envelope (design doc §4): { "error": { "code", "message" } }.</summary>
public sealed record ApiError(string Code, string Message);

public sealed record ApiErrorResponse(ApiError Error);

/// <summary>Throw to produce a typed error response; mapped by the error-envelope middleware.</summary>
public sealed class ApiException(int statusCode, string code, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
    public string Code { get; } = code;
}

public static class ApiErrorCodes
{
    public const string Validation = "validation_error";
    public const string Unauthenticated = "unauthenticated";
    public const string Forbidden = "forbidden";
    public const string NotEntitled = "not_entitled";
    public const string NotFound = "not_found";
    public const string Conflict = "conflict";
    public const string RateLimited = "rate_limited";
    public const string NotImplemented = "not_implemented";
    public const string Internal = "internal_error";
    public const string InvalidToken = "invalid_or_expired_token";
    public const string InvalidSignature = "invalid_signature";
}
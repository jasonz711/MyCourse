using System.Text.Json;
using Api.Configuration;
using Api.Contracts;

namespace Api.UnitTests;

/// <summary>
/// Guards the JSON wire contract (design doc §4): the API serializes member names as
/// snake_case (PriceCents -> price_cents), matching the PostgreSQL columns and the web's
/// typed client. Without this, camelCase drift silently renders NaN prices on the storefront.
/// </summary>
public class SnakeCaseJsonWireFormatTests
{
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        PropertyNamingPolicy = SnakeCaseNamingPolicy.Instance,
    };

    [Theory]
    [InlineData("PriceCents", "price_cents")]
    [InlineData("DurationSeconds", "duration_seconds")]
    [InlineData("SessionId", "session_id")]
    [InlineData("Id", "id")]
    [InlineData("Email", "email")]
    [InlineData("HTTPResponseCode", "http_response_code")]
    public void ConvertName_converts_pascal_case_to_snake_case(string input, string expected)
    {
        Assert.Equal(expected, SnakeCaseNamingPolicy.Instance.ConvertName(input));
    }

    [Fact]
    public void course_summary_serializes_with_snake_case_property_names()
    {
        var dto = new CourseSummaryDto(
            Guid.Parse("11111111-1111-1111-1111-111111111111"),
            "ai-fundamentals",
            "AI Fundamentals",
            "Start here.",
            "beginner",
            19900,
            "AUD");

        var json = JsonSerializer.Serialize(dto, Options);
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;

        Assert.Equal(19900, root.GetProperty("price_cents").GetInt32());
        Assert.Equal("ai-fundamentals", root.GetProperty("slug").GetString());
        Assert.Equal("AUD", root.GetProperty("currency").GetString());
        Assert.False(root.TryGetProperty("priceCents", out _), "camelCase must not leak onto the wire");
    }

    [Fact]
    public void error_envelope_keeps_the_shared_shape()
    {
        var json = JsonSerializer.Serialize(
            new ApiErrorResponse(new ApiError(ApiErrorCodes.RateLimited, "Slow down")),
            Options);

        using var document = JsonDocument.Parse(json);
        var error = document.RootElement.GetProperty("error");
        Assert.Equal("rate_limited", error.GetProperty("code").GetString());
        Assert.Equal("Slow down", error.GetProperty("message").GetString());
    }

    [Fact]
    public void snake_case_bodies_deserialize_back_into_dtos()
    {
        const string body = """
            {"id":"11111111-1111-1111-1111-111111111111","slug":"ai-fundamentals","title":"AI Fundamentals","summary":"Start here.","level":"beginner","price_cents":19900,"currency":"AUD"}
            """;

        var dto = JsonSerializer.Deserialize<CourseSummaryDto>(body, Options);

        Assert.NotNull(dto);
        Assert.Equal(19900, dto.PriceCents);
        Assert.Equal("ai-fundamentals", dto.Slug);
    }
}
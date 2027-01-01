using Api.Endpoints;

namespace Api.UnitTests;

public class SanitizeNextTests
{
    [Theory]
    [InlineData("/my-courses", "/my-courses")]
    [InlineData("/courses/abc/lessons", "/courses/abc/lessons")]
    [InlineData("https://evil.example.com", "/my-courses")]
    [InlineData("//evil.example.com", "/my-courses")]
    [InlineData("/\\evil.example.com", "/my-courses")]
    [InlineData(null, "/my-courses")]
    [InlineData("", "/my-courses")]
    public void SanitizeNext_allows_only_relative_same_site_targets(string? next, string expected)
    {
        Assert.Equal(expected, AuthEndpoints.SanitizeNext(next));
    }
}
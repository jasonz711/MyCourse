using Api.Services;

namespace Api.UnitTests;

public class MagicLinkServiceValidationTests
{
    [Theory]
    [InlineData("student@example.com", true)]
    [InlineData("STUDENT@Example.com", true)]
    [InlineData("a@b.co", true)]
    [InlineData("not-an-email", false)]
    [InlineData("@example.com", false)]
    [InlineData("student@example@sub.com", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void IsValidEmail_matches_expected_strings(string? email, bool expected)
    {
        Assert.Equal(expected, MagicLinkService.IsValidEmail(email));
    }

    [Theory]
    [InlineData("  Student@Example.COM ", "student@example.com")]
    [InlineData("a@b.co", "a@b.co")]
    public void NormalizeEmail_trims_and_lowercases(string input, string expected)
    {
        Assert.Equal(expected, MagicLinkService.NormalizeEmail(input));
    }
}
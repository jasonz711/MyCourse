using Api.Auth;

namespace Api.UnitTests;

public class TokenHasherTests
{
    [Fact]
    public void GenerateToken_returns_url_safe_tokens_of_expected_length()
    {
        var token = TokenHasher.GenerateToken();

        Assert.Matches(@"^[A-Za-z0-9_-]+$", token);
        // 32 bytes -> 43 base64url chars without padding
        Assert.Equal(43, token.Length);
    }

    [Fact]
    public void GenerateToken_is_unique_per_call()
    {
        var tokens = Enumerable.Range(0, 100).Select(_ => TokenHasher.GenerateToken()).ToList();

        Assert.Equal(100, tokens.Distinct().Count());
    }

    [Fact]
    public void Hash_is_deterministic_lowercase_hex64()
    {
        var first = TokenHasher.Hash("some-token");
        var second = TokenHasher.Hash("some-token");

        Assert.Equal(first, second);
        Assert.Matches(@"^[0-9a-f]{64}$", first);
    }

    [Fact]
    public void Hash_differs_for_different_inputs()
    {
        Assert.NotEqual(TokenHasher.Hash("a"), TokenHasher.Hash("b"));
    }
}
using Api.Services;

namespace Api.UnitTests;

public class StripeSignatureVerifierTests
{
    private const string Secret = "whsec_test_secret";
    private static readonly DateTimeOffset Now = DateTimeOffset.FromUnixTimeSeconds(1_700_000_000);

    private static string Header(string payload, string secret, DateTimeOffset timestamp)
    {
        var sig = StripeSignatureVerifier.ComputeSignature($"{timestamp.ToUnixTimeSeconds()}.{payload}", secret);
        return $"t={timestamp.ToUnixTimeSeconds()},v1={sig}";
    }

    [Fact]
    public void Valid_signature_passes()
    {
        var payload = """{"type":"checkout.session.completed"}""";
        var header = Header(payload, Secret, Now);

        Assert.True(StripeSignatureVerifier.Verify(payload, header, Secret, Now));
    }

    [Fact]
    public void Tampered_payload_fails()
    {
        var payload = """{"type":"checkout.session.completed"}""";
        var header = Header(payload, Secret, Now);

        Assert.False(StripeSignatureVerifier.Verify(payload + "x", header, Secret, Now));
    }

    [Fact]
    public void Wrong_secret_fails()
    {
        var payload = "payload";
        var header = Header(payload, Secret, Now);

        Assert.False(StripeSignatureVerifier.Verify(payload, header, "whsec_other", Now));
    }

    [Fact]
    public void Stale_timestamp_outside_tolerance_fails()
    {
        var payload = "payload";
        var stale = Now.AddMinutes(-10);
        var header = Header(payload, Secret, stale);

        Assert.False(StripeSignatureVerifier.Verify(payload, header, Secret, Now));
    }

    [Fact]
    public void Malformed_or_missing_header_fails()
    {
        Assert.False(StripeSignatureVerifier.Verify("payload", null, Secret, Now));
        Assert.False(StripeSignatureVerifier.Verify("payload", "garbage", Secret, Now));
        Assert.False(StripeSignatureVerifier.Verify("payload", "t=notanumber,v1=zzz", Secret, Now));
    }

    [Fact]
    public void ComputeSignature_is_lowercase_hex64()
    {
        var sig = StripeSignatureVerifier.ComputeSignature("signed", "secret");
        Assert.Matches(@"^[0-9a-f]{64}$", sig);
    }
}
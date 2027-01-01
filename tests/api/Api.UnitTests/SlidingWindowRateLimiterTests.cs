using Api.Auth;

namespace Api.UnitTests;

public class SlidingWindowRateLimiterTests
{
    private sealed class FakeTimeProvider : TimeProvider
    {
        public DateTimeOffset UtcNow { get; set; } = DateTimeOffset.UnixEpoch;
        public override DateTimeOffset GetUtcNow() => UtcNow;
    }

    [Fact]
    public void Allows_up_to_limit_within_window()
    {
        var time = new FakeTimeProvider();
        var limiter = new SlidingWindowRateLimiter(time);

        for (var i = 0; i < 3; i++)
        {
            Assert.True(limiter.IsAllowed("key", limit: 3, TimeSpan.FromMinutes(1)));
        }

        // Fourth hit inside the window is rejected.
        Assert.False(limiter.IsAllowed("key", limit: 3, TimeSpan.FromMinutes(1)));
    }

    [Fact]
    public void Window_slides_and_frees_capacity()
    {
        var time = new FakeTimeProvider();
        var limiter = new SlidingWindowRateLimiter(time);
        var window = TimeSpan.FromMinutes(1);

        Assert.True(limiter.IsAllowed("key", limit: 1, window));
        Assert.False(limiter.IsAllowed("key", limit: 1, window));

        time.UtcNow = time.UtcNow.Add(window).Add(TimeSpan.FromSeconds(1));
        Assert.True(limiter.IsAllowed("key", limit: 1, window));
    }

    [Fact]
    public void Keys_are_independent()
    {
        var time = new FakeTimeProvider();
        var limiter = new SlidingWindowRateLimiter(time);

        Assert.True(limiter.IsAllowed("a", limit: 1, TimeSpan.FromMinutes(1)));
        Assert.True(limiter.IsAllowed("b", limit: 1, TimeSpan.FromMinutes(1)));
        Assert.False(limiter.IsAllowed("a", limit: 1, TimeSpan.FromMinutes(1)));
    }
}
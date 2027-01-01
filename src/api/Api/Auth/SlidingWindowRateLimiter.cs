using System.Collections.Concurrent;

namespace Api.Auth;

/// <summary>
/// In-memory sliding-window rate limiter (design doc §5.2). Adequate while App Service runs a
/// single instance; promote to a DB/Redis-backed limiter before scaling out.
/// </summary>
public sealed class SlidingWindowRateLimiter
{
    private readonly ConcurrentDictionary<string, Window> _windows = new(StringComparer.Ordinal);
    private readonly TimeProvider _timeProvider;

    public SlidingWindowRateLimiter(TimeProvider? timeProvider = null) =>
        _timeProvider = timeProvider ?? TimeProvider.System;

    /// <summary>Records a hit for <paramref name="key"/> and returns false once <paramref name="limit"/> is exceeded within the window.</summary>
    public bool IsAllowed(string key, int limit, TimeSpan window)
    {
        ArgumentNullException.ThrowIfNull(key);
        var now = _timeProvider.GetUtcNow();
        var entries = _windows.GetOrAdd(key, _ => new Window());
        lock (entries)
        {
            entries.Hits.RemoveAll(hit => now - hit > window);
            if (entries.Hits.Count >= limit)
            {
                return false;
            }
            entries.Hits.Add(now);
            return true;
        }
    }
}

internal sealed class Window
{
    public List<DateTimeOffset> Hits { get; } = [];
}
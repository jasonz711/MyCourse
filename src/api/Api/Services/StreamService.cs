using Api.Contracts;

namespace Api.Services;

public interface IStreamService
{
    /// <summary>Returns a short-TTL signed playback URL for an entitled lesson. Never expose raw assets (architecture rule 4).</summary>
    Task<PlaybackDto> GetPlaybackAsync(Guid lessonId, CancellationToken cancellationToken = default);
}

/// <summary>
/// Cloudflare Stream direct-upload integration is not wired yet (design doc §9).
/// This stub fails loudly with 501 so the entitlement check still runs first.
/// TODO: implement signed token playback per design doc §9 and remove this stub.
/// </summary>
public sealed class NotImplementedStreamService(ILogger<NotImplementedStreamService> logger) : IStreamService
{
    public Task<PlaybackDto> GetPlaybackAsync(Guid lessonId, CancellationToken cancellationToken = default)
    {
        logger.LogWarning("Playback requested for lesson {LessonId}; Cloudflare Stream integration is not wired yet.", lessonId);
        throw new ApiException(
            StatusCodes.Status501NotImplemented,
            ApiErrorCodes.NotImplemented,
            "Video playback is not available yet — Cloudflare Stream integration is pending (design doc §9).");
    }
}
using Api.Auth;
using Api.Contracts;
using Api.Services;

namespace Api.Endpoints;

public static class LearningEndpoints
{
    public static RouteGroupBuilder MapLearningEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/v1").WithTags("learning");

        group.MapGet("/my-courses", async (HttpContext httpContext, EntitlementService entitlements, CancellationToken cancellationToken) =>
        {
            var user = httpContext.GetCurrentUser();
            return Results.Ok(await entitlements.ListOwnedCoursesAsync(user.Id, cancellationToken));
        }).RequireAuth();

        group.MapGet("/my-courses/{slug}/lessons", async (
            string slug,
            HttpContext httpContext,
            EntitlementService entitlements,
            CancellationToken cancellationToken) =>
        {
            var user = httpContext.GetCurrentUser();
            if (!await entitlements.OwnsCourseAsync(user.Id, slug))
            {
                throw new ApiException(StatusCodes.Status403Forbidden, ApiErrorCodes.NotEntitled, "You do not own this course.");
            }

            return Results.Ok(await entitlements.ListEntitledLessonsAsync(user.Id, slug, cancellationToken));
        }).RequireAuth();

        group.MapGet("/lessons/{lessonId:guid}/playback", async (
            Guid lessonId,
            HttpContext httpContext,
            EntitlementService entitlements,
            IStreamService stream,
            CancellationToken cancellationToken) =>
        {
            var user = httpContext.GetCurrentUser();
            if (!await entitlements.OwnsLessonAsync(user.Id, lessonId))
            {
                throw new ApiException(StatusCodes.Status403Forbidden, ApiErrorCodes.NotEntitled, "You do not own this lesson.");
            }

            // Short-TTL signed playback URLs only (architecture rule 4).
            return Results.Ok(await stream.GetPlaybackAsync(lessonId, cancellationToken));
        }).RequireAuth();

        return group;
    }
}
using Api.Contracts;
using Api.Services;

namespace Api.Endpoints;

public static class CatalogEndpoints
{
    public static RouteGroupBuilder MapCatalogEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/v1").WithTags("catalog");

        group.MapGet("/courses", async (CatalogService catalog, CancellationToken cancellationToken) =>
            Results.Ok(await catalog.ListPublishedAsync(cancellationToken)));

        group.MapGet("/courses/{slug}", async (string slug, CatalogService catalog, CancellationToken cancellationToken) =>
        {
            var course = await catalog.GetBySlugAsync(slug, cancellationToken);
            return course is null
                ? Results.Json(new ApiErrorResponse(new ApiError(ApiErrorCodes.NotFound, "Course not found.")), statusCode: StatusCodes.Status404NotFound)
                : Results.Ok(course);
        });

        return group;
    }
}
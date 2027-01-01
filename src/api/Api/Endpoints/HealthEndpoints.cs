using Dapper;
using Api.Auth;
using Api.Contracts;
using Api.Data;
using Api.Services;

namespace Api.Endpoints;

public static class HealthEndpoints
{
    public static RouteGroupBuilder MapHealthEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/v1").WithTags("health");

        group.MapGet("/health", async (IDbConnectionFactory connectionFactory, CancellationToken cancellationToken) =>
        {
            try
            {
                using var connection = connectionFactory.CreateOpenConnection();
                await connection.ExecuteScalarAsync<long>("SELECT 1", commandTimeout: 5);
                return Results.Json(new { status = "ok" });
            }
            catch (Exception ex)
            {
                return Results.Json(
                    new ApiErrorResponse(new ApiError("db_unavailable", ex.Message)),
                    statusCode: StatusCodes.Status503ServiceUnavailable);
            }
        });

        return group;
    }
}
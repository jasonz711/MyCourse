using Api.Contracts;

namespace Api.Middleware;

/// <summary>Maps exceptions to the shared error envelope { "error": { "code", "message" } } (design doc §4).</summary>
public static class ErrorEnvelopeMiddlewareExtensions
{
    public static IApplicationBuilder UseErrorEnvelope(this IApplicationBuilder app) =>
        app.Use(async (context, next) =>
        {
            try
            {
                await next(context);
            }
            catch (ApiException ex)
            {
                await WriteAsync(context, ex.StatusCode, ex.Code, ex.Message);
            }
            catch (Exception ex)
            {
                var logger = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Api.ErrorEnvelope");
                logger.LogError(ex, "Unhandled exception for {Method} {Path}", context.Request.Method, context.Request.Path);
                await WriteAsync(context, StatusCodes.Status500InternalServerError, ApiErrorCodes.Internal, "An unexpected error occurred.");
            }
        });

    private static async Task WriteAsync(HttpContext context, int statusCode, string code, string message)
    {
        if (context.Response.HasStarted)
        {
            throw new InvalidOperationException("Response already started; cannot write error envelope.");
        }

        context.Response.Clear();
        context.Response.StatusCode = statusCode;
        await context.Response.WriteAsJsonAsync(new ApiErrorResponse(new ApiError(code, message)));
    }
}
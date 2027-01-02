using Dapper;
using Api.Contracts;
using Api.Data;

namespace Api.Services;

/// <summary>
/// Entitlement is derived, not stored (architecture rule 3): a user owns a course iff an
/// `orders` row links them to it. Uses EXISTS so duplicate orders can never double-grant.
/// </summary>
public sealed class EntitlementService(IDbConnectionFactory connectionFactory)
{
    public async Task<IReadOnlyList<CourseSummaryDto>> ListOwnedCoursesAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        using var connection = connectionFactory.CreateOpenConnection();
        var rows = await connection.QueryAsync<CourseSummaryDto>(
            """
            SELECT c.id, c.slug, c.title, c.summary, c.level, c.price_cents AS "PriceCents", c.currency
            FROM courses c
            WHERE c.published
              AND EXISTS (
                  SELECT 1 FROM orders o
                  WHERE o.user_id = @userId AND o.course_id = c.id
              )
            ORDER BY c.sort_order, c.title
            """,
            new { userId });

        return rows.AsList();
    }

    public async Task<bool> OwnsCourseAsync(Guid userId, string courseSlug)
    {
        using var connection = connectionFactory.CreateOpenConnection();
        return await connection.ExecuteScalarAsync<bool>(
            """
            SELECT EXISTS (
                SELECT 1
                FROM orders o
                JOIN courses c ON c.id = o.course_id
                WHERE o.user_id = @userId AND c.slug = @courseSlug
            )
            """,
            new { userId, courseSlug });
    }

    public async Task<bool> OwnsLessonAsync(Guid userId, Guid lessonId)
    {
        using var connection = connectionFactory.CreateOpenConnection();
        return await connection.ExecuteScalarAsync<bool>(
            """
            SELECT EXISTS (
                SELECT 1
                FROM orders o
                JOIN courses c ON c.id = o.course_id
                JOIN lessons l ON l.course_id = c.id
                WHERE o.user_id = @userId AND l.id = @lessonId
            )
            """,
            new { userId, lessonId });
        }

    public async Task<IReadOnlyList<OwnedLessonDto>> ListEntitledLessonsAsync(Guid userId, string courseSlug, CancellationToken cancellationToken = default)
    {
        using var connection = connectionFactory.CreateOpenConnection();
        var rows = await connection.QueryAsync<OwnedLessonDto>(
            """
            SELECT l.id, l.title, l.position, l.duration_seconds AS "DurationSeconds",
                   (l.stream_asset_id IS NOT NULL) AS "HasVideo"
            FROM lessons l
            JOIN courses c ON c.id = l.course_id
            WHERE c.slug = @courseSlug
              AND l.is_published
              AND EXISTS (
                  SELECT 1 FROM orders o
                  WHERE o.user_id = @userId AND o.course_id = c.id
              )
            ORDER BY l.position
            """,
            new { userId, courseSlug });

        return rows.AsList();
    }
}

using Dapper;
using Api.Contracts;
using Api.Data;

namespace Api.Services;

/// <summary>Public storefront catalog queries (published courses only).</summary>
public sealed class CatalogService(IDbConnectionFactory connectionFactory)
{
    public async Task<IReadOnlyList<CourseSummaryDto>> ListPublishedAsync(CancellationToken cancellationToken = default)
    {
        using var connection = connectionFactory.CreateOpenConnection();
        var rows = await connection.QueryAsync<CourseSummaryDto>(
            """
            SELECT id, slug, title, summary, level, price_cents AS "PriceCents", currency
            FROM courses
            WHERE published
            ORDER BY sort_order, title
            """);

        return rows.AsList();
    }

    public async Task<CourseDetailDto?> GetBySlugAsync(string slug, CancellationToken cancellationToken = default)
    {
        using var connection = connectionFactory.CreateOpenConnection();
        var course = await connection.QueryFirstOrDefaultAsync<CourseDetailRow?>(
            """
            SELECT id, slug, title, summary, description, level, price_cents AS "PriceCents", currency
            FROM courses
            WHERE published AND slug = @slug
            """,
            new { slug });

        if (course is null)
        {
            return null;
        }

        // Lesson titles only — never expose Stream asset ids on public endpoints (architecture rule 4).
        var lessons = await connection.QueryAsync<LessonDto>(
            """
            SELECT id, title, position, duration_seconds AS "DurationSeconds"
            FROM lessons
            WHERE course_id = @courseId AND is_published
            ORDER BY position
            """,
            new { courseId = course.Id });

        return course.ToDto(lessons.AsList());
    }

    private sealed record CourseDetailRow(
        Guid Id, string Slug, string Title, string Summary, string Description,
        string Level, int PriceCents, string Currency)
    {
        public CourseDetailDto ToDto(IReadOnlyList<LessonDto> lessons) =>
            new(Id, Slug, Title, Summary, Description, Level, PriceCents, Currency, lessons);
    }
}

import { fetchPublishedCourses } from "@/lib/api";
import { CourseDetailContent } from "@/components/storefront/course-detail-content";

/**
 * Course detail route — a real dynamic segment so course URLs are shareable
 * and crawlable (/courses/<slug>).
 *
 * Slugs are enumerated at build time from the published-courses endpoint.
 * Cache Components (Vercel, local build) and the static export both require
 * at least one param set, so when the API is unreachable (e.g. an offline
 * build) or the catalog is empty we fall back to a placeholder param; the
 * detail view itself renders its not-found state for it.
 */
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  try {
    const courses = await fetchPublishedCourses();
    if (courses.length > 0) {
      return courses.map((course) => ({ slug: course.slug }));
    }
  } catch {
    // Fall through to the placeholder below.
  }
  return [{ slug: "offline" }];
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CourseDetailContent slug={slug} />;
}

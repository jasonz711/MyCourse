import Link from "next/link";
import { fetchPublishedCourses, type CourseSummary } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { PLACEHOLDER_COURSES } from "./placeholder-courses";

function CourseRow({ course, isPlaceholder }: { course: CourseSummary; isPlaceholder: boolean }) {
  return (
    <tr className="transition-colors hover:bg-hl-soft [&:last-child_td]:border-b-0">
      <td className="border-b border-line px-[22px] py-5 align-middle">
        {isPlaceholder ? (
          <span className="font-serif text-[19px]">{course.title}</span>
        ) : (
          <Link
            href={`/courses?course=${encodeURIComponent(course.slug)}`}
            className="font-serif text-[19px] underline decoration-line underline-offset-4 hover:decoration-ink"
          >
            {course.title}
          </Link>
        )}
        <p className="mt-1 max-w-[46ch] text-[13.5px] text-ink-soft">
          {course.summary}
        </p>
      </td>
      <td className="border-b border-line px-[22px] py-5 align-middle text-right">
        <span className="block font-mono text-[12.5px] tracking-[0.08em] text-ink-soft uppercase">
          {course.level}
        </span>
        <span className="mt-1 block font-serif text-[19px]">
          {formatPrice(course.price_cents, course.currency)}
        </span>
      </td>
    </tr>
  );
}

export async function CoursesSection() {
  let courses: CourseSummary[];
  try {
    const published = await fetchPublishedCourses();
    courses = published.length > 0 ? published : PLACEHOLDER_COURSES;
  } catch (error) {
    // API unreachable (pre-launch or outage): keep the page alive with
    // placeholder rows rather than showing an error to visitors.
    //
    // During `next build`, static generation rejects every cache: "no-store"
    // fetch at prerender completion (digest HANGING_PROMISE_REJECTION) — that
    // is Next.js's expected deopt-to-dynamic signal for no-store data, not an
    // outage, so don't log it as one. At request time the fetch runs for real.
    const digest = (error as { digest?: string } | null)?.digest;
    if (digest !== "HANGING_PROMISE_REJECTION") {
      console.error("fetchPublishedCourses failed; showing placeholders", error);
    }
    courses = PLACEHOLDER_COURSES;
  }

  return (
    <section id="courses" className="scroll-mt-20 pt-16">
      <div className="mx-auto max-w-[1040px] px-6">
        <div className="mb-[18px] flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-3xl">What I teach</h2>
          <span className="-rotate-1 font-hand text-xl text-ink-soft">
            one-time payment, keep forever
          </span>
        </div>
        <div className="overflow-hidden rounded-[10px] border border-line bg-card">
          <table className="w-full border-collapse">
            <tbody>
              {courses.map((course) => (
                <CourseRow key={course.id} course={course} isPlaceholder={PLACEHOLDER_COURSES.some((p) => p.id === course.id)} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

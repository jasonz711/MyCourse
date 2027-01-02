"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { LocaleHeader } from "@/components/storefront/locale-header";
import { LocaleFooter } from "@/components/storefront/locale-footer";
import { CourseDetailContent } from "@/components/storefront/course-detail-content";
import { getMessages, useLocale } from "@/lib/i18n";
import { fetchPublishedCourses, type CourseSummary } from "@/lib/api";
import { formatPrice } from "@/lib/format";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; courses: CourseSummary[] }
  | { status: "error" };

/**
 * Storefront catalog (/courses). When the URL carries ?course=<slug> the
 * dynamic segment is resolved client-side by swapping in the detail view —
 * no [slug] route is used (the user asked for query strings instead).
 */
function CatalogView() {
  const locale = useLocale();
  const t = getMessages(locale).courses;
  const detailSlug = useSearchParams().get("course");
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetchPublishedCourses()
      .then((courses) => {
        if (!cancelled) setState({ status: "ready", courses });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (detailSlug) {
    return <CourseDetailContent slug={detailSlug} />;
  }

  return (
    <>
      <LocaleHeader />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-[1040px] px-6 py-12">
        <h1 className="font-serif text-3xl">{t.title}</h1>
        <p className="mt-2 max-w-[60ch] text-ink-soft">{t.subtitle}</p>

        {state.status === "loading" && (
          <p className="mt-8 text-ink-soft">{t.loading}</p>
        )}

        {state.status === "error" && (
          <p role="alert" className="mt-8 text-ink-soft">
            {t.error}
          </p>
        )}

        {state.status === "ready" && state.courses.length === 0 && (
          <p className="mt-8 text-ink-soft">{t.empty}</p>
        )}

        {state.status === "ready" && state.courses.length > 0 && (
          <ul className="mt-8 grid gap-4">
            {state.courses.map((course) => (
              <li
                key={course.id}
                className="rounded-[10px] border-[1.5px] border-ink bg-card p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="text-lg font-semibold">{course.title}</h2>
                  <span className="text-[14px] text-ink-soft">
                    {formatPrice(course.price_cents, course.currency)}
                  </span>
                </div>
                {course.summary && (
                  <p className="mt-2 text-[14px] text-ink-soft">
                    {course.summary}
                  </p>
                )}
                <Link
                  href={`/courses?course=${encodeURIComponent(course.slug)}`}
                  className="btn mt-4 inline-block"
                >
                  {t.view}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <LocaleFooter />
    </>
  );
}

export default function CoursesPage() {
  return (
    <Suspense fallback={null}>
      <CatalogView />
    </Suspense>
  );
}

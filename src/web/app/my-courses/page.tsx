"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { LocaleHeader } from "@/components/storefront/locale-header";
import { PlayerContent } from "@/components/storefront/player-content";
import { getMessages, useLocale } from "@/lib/i18n";
import { ApiError, fetchMyCourses, type CourseSummary } from "@/lib/api";
import { formatPrice } from "@/lib/format";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; courses: CourseSummary[] }
  | { status: "error"; message: string };

/**
 * Authenticated landing page for the post-magic-link bounce (design doc §9:
 * /my-courses). The API is the only gate: if there is no valid session cookie
 * the request 401s and this page shows the sign-in prompt — hiding it in the
 * UI would never be a security control. When the URL carries ?course=<slug>
 * the lesson player is swapped in client-side (no [slug] route is used).
 */
function MyCoursesView() {
  const locale = useLocale();
  const t = getMessages(locale).myCourses;
  const detailSlug = useSearchParams().get("course");
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetchMyCourses()
      .then((courses) => {
        if (!cancelled) setState({ status: "ready", courses });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof ApiError && err.status === 401
            ? t.errorAuth
            : t.errorGeneric;
        setState({ status: "error", message });
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (detailSlug) {
    return <PlayerContent slug={detailSlug} />;
  }

  return (
    <>
      <LocaleHeader />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-[1040px] px-6 py-12">
        <h1 className="font-serif text-3xl">{t.title}</h1>

        {state.status === "loading" && (
          <p className="mt-8 text-ink-soft">{t.loading}</p>
        )}

        {state.status === "error" && (
          <p role="alert" className="mt-8 text-ink-soft">
            {state.message}
          </p>
        )}

        {state.status === "ready" && state.courses.length === 0 && (
          <div className="mt-8">
            <p className="text-ink-soft">{t.emptyBody}</p>
            <Link
              href="/#courses"
              className="btn btn-primary mt-4 inline-block"
            >
              {t.browse}
            </Link>
          </div>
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
                  href={`/my-courses?course=${encodeURIComponent(course.slug)}`}
                  className="btn mt-4 inline-block"
                >
                  {t.watch}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

export default function MyCoursesPage() {
  return (
    <Suspense fallback={null}>
      <MyCoursesView />
    </Suspense>
  );
}

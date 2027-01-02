"use client";

import { useCallback, useEffect, useState } from "react";

import Link from "next/link";
import { LocaleHeader } from "@/components/storefront/locale-header";
import { LocaleFooter } from "@/components/storefront/locale-footer";
import { getMessages, useLocale } from "@/lib/i18n";
import { ApiError, createCheckoutSession, fetchCourseDetail, type CourseDetail } from "@/lib/api";
import { formatDuration, formatPrice } from "@/lib/format";

type BuyState = "idle" | "buying" | "owned" | "error";

/**
 * Public course detail + purchase CTA (design doc §8.1). The buy button only
 * asks the API for a hosted Stripe Checkout URL — entitlement still arrives
 * via the webhook (architecture rule 2), so this page never claims ownership.
 */
export function CourseDetailContent({ slug }: { slug: string }) {
  const locale = useLocale();
  const t = getMessages(locale).courseDetail;
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loadError, setLoadError] = useState<"notFound" | "generic" | null>(null);
  const [buy, setBuy] = useState<BuyState>("idle");

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    fetchCourseDetail(slug)
      .then((detail) => {
        if (!cancelled) setCourse(detail);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof ApiError && err.status === 404 ? "notFound" : "generic");
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleBuy = useCallback(() => {
    if (!course) return;
    setBuy("buying");
    createCheckoutSession(course.slug)
      .then(({ url }) => {
        window.location.assign(url);
      })
      .catch((err: unknown) => {
        setBuy(err instanceof ApiError && err.status === 409 ? "owned" : "error");
      });
  }, [course]);

  return (
    <>
      <LocaleHeader />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-[760px] px-6 py-12">
        <Link href="/courses" className="text-[13.5px] text-ink-soft hover:text-ink no-underline">
          {t.back}
        </Link>

        {loadError && (
          <p role="alert" className="mt-8 text-ink-soft">
            {loadError === "notFound" ? t.notFound : t.error}
          </p>
        )}

        {!loadError && !course && (
          <p className="mt-8 text-ink-soft">{t.loading}</p>
        )}

        {course && (
          <article className="mt-4">
            <p className="font-mono text-[12.5px] tracking-[0.08em] text-ink-soft uppercase">
              {course.level}
            </p>
            <h1 className="mt-1 font-serif text-3xl">{course.title}</h1>
            {course.summary && (
              <p className="mt-3 text-ink-soft">{course.summary}</p>
            )}
            {course.description && (
              <p className="mt-6 whitespace-pre-line text-[15px] leading-relaxed">
                {course.description}
              </p>
            )}

            <section className="mt-8">
              <h2 className="font-serif text-xl">{t.curriculum}</h2>
              {course.lessons.length === 0 ? (
                <p className="mt-3 text-[14px] text-ink-soft">{t.noLessons}</p>
              ) : (
                <ol className="mt-3 divide-y divide-line rounded-[10px] border-[1.5px] border-ink bg-card">
                  {course.lessons.map((lesson) => (
                    <li
                      key={lesson.id}
                      className="flex items-baseline justify-between gap-4 px-4 py-3"
                    >
                      <span className="text-[14.5px]">
                        <span className="mr-3 font-mono text-[12.5px] text-ink-soft">
                          {String(lesson.position).padStart(2, "0")}
                        </span>
                        {lesson.title}
                      </span>
                      {lesson.duration_seconds != null && (
                        <span className="shrink-0 font-mono text-[12.5px] text-ink-soft">
                          {formatDuration(lesson.duration_seconds)}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2">
              {buy !== "owned" && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleBuy}
                  disabled={buy === "buying"}
                >
                  {buy === "buying" ? t.buying : t.buy}
                </button>
              )}
              <p className="font-serif text-[20px]">
                {formatPrice(course.price_cents, course.currency)}
              </p>
            </div>
            <p className="mt-2 text-[13px] text-ink-soft">{t.priceNote}</p>
            {buy === "error" && (
              <p role="alert" className="mt-2 text-[13.5px] text-ink-soft">
                {t.buyError}
              </p>
            )}
            {buy === "owned" && (
              <p className="mt-2 text-[13.5px]">
                {t.alreadyOwned}{" "}
                <Link href="/my-courses" className="underline">
                  {t.goToMyCourses}
                </Link>
              </p>
            )}
          </article>
        )}
      </main>
      <LocaleFooter />
    </>
  );
}


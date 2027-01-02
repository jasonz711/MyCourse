"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LocaleHeader } from "@/components/storefront/locale-header";
import { LocaleFooter } from "@/components/storefront/locale-footer";
import { getMessages, useLocale } from "@/lib/i18n";
import { fetchCheckoutReturn, type CheckoutReturn } from "@/lib/api";

type Outcome =
  | { status: "checking" }
  | { status: "paid"; email: string | null }
  | { status: "pending" }
  | { status: "failed" };

/**
 * Stripe success landing page. Reports order status only — entitlement is
 * granted by the webhook, never by this page (architecture rule 2). useSearchParams
 * needs a Suspense boundary so the static export can prerender.
 */
function SuccessContent() {
  const searchParams = useSearchParams();
  const locale = useLocale();
  const t = getMessages(locale).checkout;
  const [outcome, setOutcome] = useState<Outcome>({ status: "checking" });
  const sessionId = searchParams.get("session_id");

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    fetchCheckoutReturn(sessionId)
      .then((data: CheckoutReturn) => {
        if (cancelled) return;
        if (data.payment_status === "paid") {
          setOutcome({ status: "paid", email: data.customer_email });
        } else if (data.status === "open") {
          setOutcome({ status: "pending" });
        } else {
          setOutcome({ status: "failed" });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setOutcome({ status: "failed" });
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  return (
    <div className="mx-auto max-w-[560px]">
      {!sessionId && (
        <p role="alert" className="mt-8 text-ink-soft">{t.noSession}</p>
      )}
      {sessionId && outcome.status === "checking" && (
        <p className="mt-8 text-ink-soft">{t.checking}</p>
      )}
      {sessionId && outcome.status === "failed" && (
        <p role="alert" className="mt-8 text-ink-soft">{t.notFound}</p>
      )}
      {outcome.status === "pending" && (
        <p className="mt-8 text-ink-soft">{t.pending}</p>
      )}
      {outcome.status === "paid" && (
        <div className="mt-8">
          <h1 className="font-serif text-2xl">{t.successTitle}</h1>
          <p className="mt-3 text-ink-soft">
            {t.successBody}
            {outcome.email ? ` (${outcome.email})` : ""}
          </p>
          <p className="mt-6 flex flex-wrap gap-4">
            <Link href="/login" className="btn btn-primary inline-block">
              {t.signIn}
            </Link>
            <Link href="/my-courses" className="btn inline-block">
              {t.myCourses}
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}

export default function CheckoutSuccessPage() {
  const locale = useLocale();
  const t = getMessages(locale).checkout;

  return (
    <>
      <LocaleHeader />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-[1040px] px-6 py-12">
        <Suspense fallback={<p className="mt-8 text-ink-soft">{t.checking}</p>}>
          <SuccessContent />
        </Suspense>
      </main>
      <LocaleFooter />
    </>
  );
}

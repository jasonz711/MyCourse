"use client";

import Link from "next/link";
import { LocaleHeader } from "@/components/storefront/locale-header";
import { LocaleFooter } from "@/components/storefront/locale-footer";
import { getMessages, useLocale } from "@/lib/i18n";

/** Stripe cancel landing page — static, no payment state to report. */
export default function CheckoutCancelPage() {
  const locale = useLocale();
  const t = getMessages(locale).checkout;

  return (
    <>
      <LocaleHeader />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-[560px] px-6 py-12">
        <h1 className="mt-8 font-serif text-2xl">{t.cancelTitle}</h1>
        <p className="mt-3 text-ink-soft">{t.cancelBody}</p>
        <p className="mt-6">
          <Link href="/courses" className="btn btn-primary inline-block">
            {t.browse}
          </Link>
        </p>
      </main>
      <LocaleFooter />
    </>
  );
}

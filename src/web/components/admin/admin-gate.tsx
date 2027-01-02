"use client";

import { useEffect, type ReactNode } from "react";
import { loadSession, useSession } from "@/lib/session";
import { getMessages, useLocale } from "@/lib/i18n";
import { LocaleHeader } from "@/components/storefront/locale-header";
import { LocaleFooter } from "@/components/storefront/locale-footer";

/**
 * Client-side role gate for the admin area. This is cosmetic only — the API
 * re-checks the admin role on every request (architecture rule 1); hiding the
 * UI is never the security control.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const t = getMessages(locale).admin;
  const { status, me } = useSession();

  useEffect(() => {
    loadSession();
  }, []);

  let body: ReactNode;
  if (status === "loading") {
    body = <p className="mt-8 text-ink-soft">{t.loading}</p>;
  } else if (status === "authenticated" && me?.role === "admin") {
    body = children;
  } else {
    body = (
      <p role="alert" className="mt-8 text-ink-soft">
        {t.forbidden}
      </p>
    );
  }

  return (
    <>
      <LocaleHeader />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-[1040px] px-6 py-12">
        <h1 className="font-serif text-3xl">{t.title}</h1>
        {body}
      </main>
      <LocaleFooter />
    </>
  );
}

"use client";

import { Suspense } from "react";
import { getMessages, useLocale } from "@/lib/i18n";
import { SiteHeader } from "./site-header";

/**
 * Header chrome in the visitor's locale (see useLocale for static-host notes).
 * SiteHeader reads the pathname/session at runtime, so it needs a Suspense
 * boundary for the static export's prerender pass (Next.js 16 blocks dynamic
 * client hooks outside one).
 */
export function LocaleHeader() {
  const locale = useLocale();
  return (
    <Suspense fallback={null}>
      <SiteHeader messages={getMessages(locale)} />
    </Suspense>
  );
}

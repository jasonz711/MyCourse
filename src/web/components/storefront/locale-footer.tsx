"use client";

import { getMessages, useLocale } from "@/lib/i18n";
import { SiteFooter } from "./site-footer";

/** Footer chrome in the visitor's locale (see useLocale for static-host notes). */
export function LocaleFooter() {
  const locale = useLocale();
  return <SiteFooter messages={getMessages(locale)} />;
}
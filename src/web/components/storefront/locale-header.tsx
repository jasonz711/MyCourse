"use client";

import { getMessages, useLocale } from "@/lib/i18n";
import { SiteHeader } from "./site-header";

/** Header chrome in the visitor's locale (see useLocale for static-host notes). */
export function LocaleHeader() {
  const locale = useLocale();
  return <SiteHeader messages={getMessages(locale)} />;
}
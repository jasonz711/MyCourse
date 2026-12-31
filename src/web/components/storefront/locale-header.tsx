import { cookies } from "next/headers";
import { getMessages, normalizeLocale } from "@/lib/i18n";
import { SiteHeader } from "./site-header";

/** Reads the locale cookie server-side; wrapped in <Suspense> by the page. */
export async function LocaleHeader() {
  const cookieStore = await cookies();
  const messages = getMessages(normalizeLocale(cookieStore.get("locale")?.value));
  return <SiteHeader messages={messages} />;
}
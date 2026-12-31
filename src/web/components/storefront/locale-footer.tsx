import { cookies } from "next/headers";
import { getMessages, normalizeLocale } from "@/lib/i18n";
import { SiteFooter } from "./site-footer";

/** Reads the locale cookie server-side; wrapped in <Suspense> by the page. */
export async function LocaleFooter() {
  const cookieStore = await cookies();
  const messages = getMessages(normalizeLocale(cookieStore.get("locale")?.value));
  return <SiteFooter messages={messages} />;
}
"use client";

import Link from "next/link";
import { getMessages, useLocale } from "@/lib/i18n";
import { brand } from "@/lib/theme";

/**
 * Slim header for the sign-in page (docs/mockups/v1.html #login): wordmark +
 * a single back link, no storefront nav. Locale chrome resolves client-side
 * after hydration, same pattern as the locale-header used on the homepage.
 */
export function SignInHeader() {
  const locale = useLocale();
  const t = getMessages(locale).login;
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-[1040px] items-center gap-7 px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-serif text-xl no-underline"
        >
          <span
            aria-hidden
            className="inline-block size-[18px] -rotate-6 rounded-[2px] bg-hl"
          />
          {brand.name}
        </Link>
        <nav className="ml-auto flex items-center text-[14.5px]">
          <Link href="/#courses" className="text-ink-soft hover:text-ink">
            {t.back}
          </Link>
        </nav>
      </div>
    </header>
  );
}
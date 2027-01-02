"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { brand } from "@/lib/theme";
import type { Messages } from "@/lib/i18n";
import { loadSession, signOutAndClear, useSession } from "@/lib/session";

export function SiteHeader({ messages }: { messages: Messages }) {
  const { status, me } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  // Probe the session cookie once per mount. The API stays the only gate —
  // this only decides which nav links to offer.
  useEffect(() => {
    loadSession();
  }, []);

  const handleSignOut = async () => {
    await signOutAndClear();
    // Protected pages (/my-courses, course player) no longer make sense
    // signed out — land on the storefront instead of a 401 prompt.
    if (pathname !== "/") router.replace("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-[1040px] items-center gap-7 px-6">
        <Link href="/" className="flex items-center gap-2.5 font-serif text-xl no-underline">
          <span
            aria-hidden
            className="inline-block size-[18px] -rotate-6 rounded-[2px] bg-hl"
          />
          {brand.name}
        </Link>
        <nav className="ml-auto flex items-center gap-5 text-[14.5px]">
          <Link href="/#courses" className="text-ink-soft hover:text-ink">
            {messages.nav.courses}
          </Link>
          <Link href="/#letter" className="text-ink-soft hover:text-ink">
            {messages.nav.about}
          </Link>
          {status === "authenticated" ? (
            <>
              <Link href="/my-courses" className="text-ink-soft hover:text-ink">
                {messages.nav.myCourses}
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="cursor-pointer text-ink-soft hover:text-ink"
              >
                {messages.nav.signOut}
              </button>
            </>
          ) : (
            <Link href="/login" className="text-ink-soft hover:text-ink">
              {messages.nav.signIn}
            </Link>
          )}
          {me?.role === "admin" && (
            <Link href="/admin" className="text-ink-soft hover:text-ink">
              {messages.nav.admin}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

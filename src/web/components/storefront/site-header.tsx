import Link from "next/link";
import { brand } from "@/lib/theme";
import type { Messages } from "@/lib/i18n";

export function SiteHeader({ messages }: { messages: Messages }) {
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
          <a href="#courses" className="text-ink-soft hover:text-ink">
            {messages.nav.courses}
          </a>
          <a href="#letter" className="text-ink-soft hover:text-ink">
            {messages.nav.about}
          </a>
          <Link href="/login" className="text-ink-soft hover:text-ink">
            {messages.nav.signIn}
          </Link>
        </nav>
      </div>
    </header>
  );
}

import Link from "next/link";
import { brand } from "@/lib/theme";
import type { Messages } from "@/lib/i18n";

const CONTACT_EMAIL = "hello@ledgerline.com.au";

export function SiteFooter({ messages }: { messages: Messages }) {
  return (
    <footer className="mt-20 border-t border-line pt-[30px] pb-24">
      <div className="mx-auto flex max-w-[1040px] flex-wrap items-baseline gap-x-6 gap-y-2 px-6 text-[13.5px] text-ink-soft">
        <span>© 2026 {brand.name}</span>
        <Link href="/privacy" className="hover:text-ink">
          {messages.footer.privacy}
        </Link>
        <Link href="/refund" className="hover:text-ink">
          {messages.footer.refund}
        </Link>
        <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-ink">
          {messages.footer.contact}
        </a>
      </div>
    </footer>
  );
}

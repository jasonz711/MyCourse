import { PlayerContent } from "@/components/storefront/player-content";

/**
 * Lesson player route — a real dynamic segment so player URLs are shareable
 * and bookmarkable (/my-courses/<slug>). Access is enforced server-side per
 * request (architecture rules 1 and 4): PlayerContent renders its own
 * sign-in prompt / not-found state; hiding it here would never be a security
 * control.
 *
 * Static export requires at least one param set, and owned courses can't be
 * enumerated at build time (they need a session cookie), so we emit a single
 * placeholder param; the player renders its auth/error state for it.
 */
export function generateStaticParams(): { slug: string }[] {
  return [{ slug: "offline" }];
}

export default async function MyCoursePlayerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PlayerContent slug={slug} />;
}
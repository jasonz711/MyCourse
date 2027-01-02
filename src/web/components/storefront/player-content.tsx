"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { LocaleHeader } from "@/components/storefront/locale-header";
import { LocaleFooter } from "@/components/storefront/locale-footer";
import { getMessages, useLocale } from "@/lib/i18n";
import {
  ApiError,
  fetchLessonPlayback,
  fetchOwnedLessons,
  type OwnedLesson,
  type Playback,
} from "@/lib/api";
import { loadSession, useSession } from "@/lib/session";
import { formatDuration } from "@/lib/format";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; lessons: OwnedLesson[] }
  | { status: "error"; kind: "auth" | "forbidden" | "notFound" | "generic" };

/** Extracts the iframe src from Cloudflare's embed HTML, if present. */
function iframeSrc(html: string | null): string | null {
  if (!html) return null;
  const match = html.match(/src="([^"]+)"/i);
  return match ? match[1] : null;
}

/**
 * Faint, tiled overlay naming the signed-in buyer over the player — a
 * deterrent against casual screen-recording, not a DRM control (the API only
 * ever issues short-TTL signed playback URLs; architecture rule 4).
 */
function WatermarkOverlay({ text }: { text: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <div className="flex h-full w-full -rotate-12 flex-wrap content-start gap-x-16 gap-y-24 opacity-[0.08]">
        {Array.from({ length: 24 }, (_, i) => (
          <span key={i} className="font-mono text-[13px] whitespace-nowrap">
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}

type PlayerState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; playback: Playback }
  | { status: "error" };

/**
 * Entitled lesson player (design doc §7). The signed playback URL is fetched
 * per lesson, on demand — never stored, never bulk (architecture rule 4). The
 * API is the only gate: 401/403 from the server decides what this page shows.
 */
export function PlayerContent({ slug }: { slug: string }) {
  const locale = useLocale();
  const t = getMessages(locale).player;
  const { status: sessionStatus, me } = useSession();
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [selected, setSelected] = useState<OwnedLesson | null>(null);
  const [player, setPlayer] = useState<PlayerState>({ status: "idle" });

  useEffect(() => {
    loadSession();
  }, []);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    fetchOwnedLessons(slug)
      .then((lessons) => {
        if (cancelled) return;
        setLoad({ status: "ready", lessons });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          const kind =
            err.status === 401
              ? "auth"
              : err.status === 403
                ? "forbidden"
                : err.status === 404
                  ? "notFound"
                  : "generic";
          setLoad({ status: "error", kind });
        } else {
          setLoad({ status: "error", kind: "generic" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handlePlay = (lesson: OwnedLesson) => {
    setSelected(lesson);
    setPlayer({ status: "loading" });
    fetchLessonPlayback(lesson.id)
      .then((playback) => setPlayer({ status: "ready", playback }))
      .catch(() => setPlayer({ status: "error" }));
  };

  const errorMessage =
    load.status === "error"
      ? load.kind === "auth"
        ? t.errorAuth
        : load.kind === "forbidden"
          ? t.errorForbidden
          : load.kind === "notFound"
            ? t.errorNotFound
            : t.errorGeneric
      : null;

  const src =
    player.status === "ready"
      ? iframeSrc(player.playback.embed_html) ?? player.playback.signed_url
      : null;

  return (
    <>
      <LocaleHeader />
      <main className="mx-auto min-h-[calc(100vh-64px)] max-w-[1040px] px-6 py-12">
        <Link href="/my-courses" className="text-[13.5px] text-ink-soft hover:text-ink no-underline">
          {t.back}
        </Link>
        {sessionStatus === "authenticated" && me?.email && (
          <p className="mt-1 text-[12.5px] text-ink-soft">
            {t.watchingAs}: {me.email}
          </p>
        )}

        {load.status === "loading" && (
          <p className="mt-8 text-ink-soft">{t.loading}</p>
        )}

        {load.status === "error" && (
          <p role="alert" className="mt-8 text-ink-soft">
            {errorMessage}
            {load.kind === "auth" && (
              <>
                {" "}
                <Link href="/login" className="underline">
                  {getMessages(locale).nav.signIn}
                </Link>
              </>
            )}
          </p>
        )}

        {load.status === "ready" && (
          <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_280px]">
            <section>
              {selected && (
                <div
                  className="relative overflow-hidden rounded-[10px] border-[1.5px] border-ink bg-black"
                  onContextMenu={(event) => event.preventDefault()}
                >
                  {player.status === "loading" && (
                    <p className="absolute inset-0 grid place-items-center text-ink-soft">
                      {t.loadingPlayer}
                    </p>
                  )}
                  {player.status === "error" && (
                    <p role="alert" className="absolute inset-0 grid place-items-center text-ink-soft">
                      {t.playbackError}
                    </p>
                  )}
                  {src && (
                    <>
                      {iframeSrc(player.status === "ready" ? player.playback.embed_html : null) ? (
                        <iframe
                          key={selected.id}
                          src={src ?? undefined}
                          className="aspect-video w-full"
                          allow="fullscreen; picture-in-picture"
                          allowFullScreen
                          title={selected.title}
                        />
                      ) : (
                        <video
                          key={selected.id}
                          className="aspect-video w-full"
                          src={src ?? undefined}
                          controls
                          controlsList="nodownload"
                          disablePictureInPicture
                          preload="none"
                        />
                      )}
                      {me?.email && <WatermarkOverlay text={me.email} />}
                    </>
                  )}
                </div>
              )}
              {!selected && load.status === "ready" && load.lessons.length === 0 && (
                <p className="text-ink-soft">{t.noVideo}</p>
              )}
              {selected && (
                <h1 className="mt-4 font-serif text-2xl">{selected.title}</h1>
              )}
            </section>

            <aside>
              <h2 className="font-serif text-xl">{t.curriculum}</h2>
              <ol className="mt-3 divide-y divide-line rounded-[10px] border-[1.5px] border-ink bg-card">
                {load.status === "ready" &&
                  load.lessons.map((lesson) => (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        onClick={() => handlePlay(lesson)}
                        className="flex w-full items-baseline justify-between gap-3 bg-transparent px-4 py-3 text-left hover:bg-ink/5"
                      >
                        <span className="text-[14.5px]">
                          <span className="mr-3 font-mono text-[12.5px] text-ink-soft">
                            {String(lesson.position).padStart(2, "0")}
                          </span>
                          {lesson.title}
                        </span>
                        <span className="shrink-0 font-mono text-[12.5px] text-ink-soft">
                          {lesson.has_video
                            ? formatDuration(lesson.duration_seconds)
                            : t.noVideo}
                        </span>
                      </button>
                    </li>
                  ))}
              </ol>
            </aside>
          </div>
        )}
      </main>
      <LocaleFooter />
    </>
  );
}


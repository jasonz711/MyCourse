import type { ReactNode } from "react";

function HandArrow() {
  return (
    <svg width="64" height="34" viewBox="0 0 64 34" fill="none" aria-hidden="true" className="shrink-0">
      <path
        d="M2 4 C 20 6, 40 10, 56 26 M56 26 l-9 -2 M56 26 l1 -9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StickyNote({
  children,
  className = "",
  tape = false,
}: {
  children: ReactNode;
  className?: string;
  tape?: boolean;
}) {
  return (
    <div
      className={`relative max-w-[300px] px-[22px] pt-5 pb-[18px] font-hand text-[22px] leading-[1.25] shadow-[3px_4px_0_rgba(21,26,38,0.14)] ${className}`}
    >
      {tape && (
        <span
          aria-hidden
          className="absolute -top-2.5 left-1/2 h-[22px] w-[86px] -translate-x-1/2 -rotate-2 border border-ink/8 bg-white/60"
        />
      )}
      {children}
    </div>
  );
}

function NoteCluster() {
  return (
    <div className="relative max-w-[340px] pt-2" aria-label="Notes from past students">
      <StickyNote tape className="rotate-[1.6deg] bg-hl">
        &ldquo;I finished the close in two days instead of five. I checked twice
        because I didn&rsquo;t believe it.&rdquo;
      </StickyNote>
      <StickyNote className="mt-[18px] ml-14 -rotate-[1.8deg] bg-pink">
        &ldquo;Finally, training that assumes I&rsquo;ve heard of a general
        ledger.&rdquo;
      </StickyNote>
    </div>
  );
}

export function Hero() {
  return (
    <section className="pt-[76px] pb-16">
      <div className="mx-auto grid max-w-[1040px] grid-cols-1 items-start gap-12 px-6 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <h1 className="text-[clamp(38px,5vw,56px)]">
            I closed the books by hand for a decade. Then I{" "}
            <span className="hl">taught AI to do it for me.</span>
          </h1>
          <p className="mt-[22px] max-w-[52ch] text-[17.5px] text-ink-soft">
            I&rsquo;m Jason — a finance person, not a guru. I got curious, made
            a mess, found what actually works on a real month-end, and turned it
            into short courses for people with day jobs. No hype. No 40-hour
            modules.
          </p>
          <div className="mt-[30px] flex flex-wrap items-center gap-3.5">
            <a href="#courses" className="btn btn-primary">
              See what I teach
            </a>
            <a href="#letter" className="btn btn-ghost">
              Read my note
            </a>
          </div>
          <div className="mt-3.5 flex items-center gap-2">
            <HandArrow />
            <span className="font-hand text-[21px] leading-[1.3]">
              yes, your spreadsheet skills are enough
            </span>
          </div>
        </div>
        <NoteCluster />
      </div>
    </section>
  );
}
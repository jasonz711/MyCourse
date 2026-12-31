"use client";

import { useState, type FormEvent } from "react";
import { getMessages, useLocale } from "@/lib/i18n";
import {
  ApiError,
  googleSignInStartUrl,
  requestMagicLink,
} from "@/lib/api";

type Status = "idle" | "submitting" | "sent";

const cardClass =
  "w-full max-w-[400px] rounded-[10px] border-[1.5px] border-ink bg-card p-[34px] shadow-[6px_6px_0_var(--color-hl)]";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.7 1.22 9.2 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-3-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24s.92 7.54 2.55 10.78l7.98-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/**
 * Magic-link + Google sign-in card (docs/mockups/v1.html #login, design doc
 * §5). The magic-link endpoint always returns 200 for valid input, so success
 * and "no such account" look identical in this UI — that is deliberate
 * (no account enumeration). The API remains the only auth gate.
 */
export function SignInForm() {
  const locale = useLocale();
  const t = getMessages(locale).login;
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;
    setStatus("submitting");
    setError(null);
    try {
      await requestMagicLink(email.trim());
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(
        err instanceof ApiError && err.status === 429
          ? t.errorRateLimited
          : t.errorGeneric,
      );
    }
  }

  if (status === "sent") {
    return (
      <div className={cardClass} role="status">
        <h1 className="text-[26px]">{t.sentTitle}</h1>
        <p className="mt-1.5 text-[14px] text-ink-soft">{t.sentBody}</p>
        <p className="mt-4 -rotate-1 font-hand text-[19px] text-ink-soft">
          {t.handNote}
        </p>
        <button
          type="button"
          className="btn btn-ghost mt-4 w-full text-center"
          onClick={() => {
            setEmail("");
            setStatus("idle");
          }}
        >
          {t.changeEmail}
        </button>
      </div>
    );
  }

  return (
    <div className={cardClass}>
      <h1 className="text-[26px]">{t.title}</h1>
      <p className="mt-1.5 mb-6 text-[14px] text-ink-soft">{t.subtitle}</p>
      <form onSubmit={onSubmit}>
        <div>
          <label
            htmlFor="sign-in-email"
            className="mb-1.5 block text-[13.5px] font-semibold"
          >
            {t.emailLabel}
          </label>
          <input
            id="sign-in-email"
            type="email"
            required
            autoComplete="email"
            placeholder={t.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-lg border border-line bg-white px-3 py-[11px] font-sans text-base focus:border-ink focus:outline-2 focus:outline-hl focus:outline-offset-1"
          />
        </div>
        {error && (
          <p role="alert" className="mt-3 text-[13.5px] text-ink-soft">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={status === "submitting"}
          className="btn btn-primary mt-4 w-full text-center disabled:cursor-wait disabled:opacity-60"
        >
          {status === "submitting" ? t.submitting : t.submit}
        </button>
      </form>
      <div className="mt-5 mb-1 flex items-center gap-3 text-[12.5px] text-ink-soft">
        <span aria-hidden className="flex-1 border-t border-line" />
        {t.or}
        <span aria-hidden className="flex-1 border-t border-line" />
      </div>
      <a
        href={googleSignInStartUrl}
        className="mt-[4px] flex w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-white px-[11px] py-[11px] text-[14.5px] font-semibold no-underline transition-colors hover:border-ink"
      >
        <GoogleIcon />
        {t.google}
      </a>
      <p className="mt-[18px] text-[12.5px] text-ink-soft">{t.finePrint}</p>
      <p className="mt-4 -rotate-1 font-hand text-[19px] text-ink-soft">
        {t.handNote}
      </p>
    </div>
  );
}
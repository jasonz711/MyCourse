"use client";

import { useState, type FormEvent } from "react";
import type { CourseLevel } from "@/lib/api";
import type { Messages } from "@/lib/i18n";

export interface CourseFormValues {
  slug: string;
  title: string;
  summary: string;
  description: string;
  level: CourseLevel;
  priceCents: number;
}

const LEVELS: CourseLevel[] = ["beginner", "intermediate", "advanced"];

/**
 * Shared course create/edit form. Submission is delegated to the page so each
 * route owns its own API call and refresh behaviour.
 */
export function CourseForm({
  messages,
  showSlug,
  initial,
  submitLabel,
  busyLabel,
  onSubmit,
}: {
  messages: Messages["admin"];
  showSlug: boolean;
  initial?: CourseFormValues;
  submitLabel: string;
  busyLabel: string;
  onSubmit: (values: CourseFormValues) => Promise<boolean> | boolean;
}) {
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [level, setLevel] = useState<CourseLevel>(initial?.level ?? "beginner");
  const [price, setPrice] = useState(initial ? String(initial.priceCents) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const priceCents = Number.parseInt(price, 10);
    if (!slug.trim() || !title.trim() || Number.isNaN(priceCents) || priceCents < 0) {
      setError(messages.errorGeneric);
      return;
    }
    setError(null);
    setBusy(true);
    await onSubmit({
      slug: slug.trim(),
      title: title.trim(),
      summary: summary.trim(),
      description: description.trim(),
      level,
      priceCents,
    });
    setBusy(false);
  };

  const fieldClass =
    "mt-1 w-full rounded-[8px] border-[1.5px] border-ink bg-card px-3 py-2 text-[14.5px]";

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      {showSlug && (
        <label className="block text-[13.5px]">
          {messages.slug}
          <input
            className={fieldClass}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
            pattern="[a-z0-9-]+"
            placeholder="ai-for-controllers"
          />
        </label>
      )}
      <label className="block text-[13.5px]">
        {messages.titleLabel}
        <input
          className={fieldClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </label>
      <label className="block text-[13.5px]">
        {messages.summaryLabel}
        <input
          className={fieldClass}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
      </label>
      <label className="block text-[13.5px]">
        {messages.descriptionLabel}
        <textarea
          className={`${fieldClass} min-h-[120px]`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-4">
        <label className="block text-[13.5px]">
          {messages.levelLabel}
          <select
            className={fieldClass}
            value={level}
            onChange={(e) => setLevel(e.target.value as CourseLevel)}
          >
            {LEVELS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-[13.5px]">
          {messages.priceLabel}
          <input
            className={fieldClass}
            type="number"
            min="0"
            step="1"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-[13.5px] text-ink-soft">
          {error}
        </p>
      )}
      <div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? busyLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}

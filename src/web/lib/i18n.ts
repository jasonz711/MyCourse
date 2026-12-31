import en from "@/messages/en.json";
import zh from "@/messages/zh.json";

/**
 * i18n scaffolding (design doc §8.2). v1 content is English-only; chrome
 * strings come from per-locale messages files so zh can catch up later
 * without architecture changes.
 */
export const locales = ["en", "zh"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export type Messages = typeof en;

const dictionaries: Record<Locale, Messages> = { en, zh };

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale];
}

export function normalizeLocale(value?: string | null): Locale {
  return locales.includes(value as Locale) ? (value as Locale) : defaultLocale;
}
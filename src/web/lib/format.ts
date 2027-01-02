/**
 * Display formatting helpers shared across the web app.
 */

/**
 * Formats a minor-unit amount for display, e.g. 34900 AUD -> "$349".
 * Whole-dollar amounts render without decimals; anything else keeps cents.
 */
export function formatPrice(cents: number, currency = "AUD"): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/**
 * Formats a duration in seconds as m:ss or h:mm:ss, e.g. 930 -> "15:30".
 * Returns an empty string when the duration is unknown.
 */
export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null || totalSeconds < 0) return "";
  const seconds = Math.floor(totalSeconds);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = String(seconds % 60).padStart(2, "0");
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${secs}`;
  return `${minutes}:${secs}`;
}

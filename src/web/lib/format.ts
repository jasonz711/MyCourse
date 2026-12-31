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
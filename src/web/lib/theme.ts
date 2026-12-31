/**
 * Placeholder brand theme (design doc §8.1): single accent colour, simple
 * wordmark, two display faces. Replace this module — and the matching
 * @theme tokens in app/globals.css — when the real brand exists.
 */
export const brand = {
  name: "Ledgerline",
  colors: {
    paper: "#fbf9f3",
    card: "#ffffff",
    ink: "#151a26",
    inkSoft: "#5d6270",
    line: "#e6e2d6",
    highlight: "#ffe45c",
    highlightSoft: "#fff6c9",
    pink: "#fbdce4",
    night: "#0f131d",
    night2: "#161b28",
    nightLine: "#2a3040",
    onNight: "#f2efe6",
    onNightSoft: "#98a0ae",
  },
  fonts: {
    serif: '"Young Serif", Georgia, serif',
    hand: '"Caveat", cursive',
    sans: 'system-ui, "Segoe UI", Roboto, sans-serif',
    mono: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
  },
} as const;
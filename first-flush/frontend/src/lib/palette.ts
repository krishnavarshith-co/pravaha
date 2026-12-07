/**
 * Coastal Atelier semantic palette for WebGL, Three.js, Recharts, and Leaflet renderers.
 * Mirrors the centralized CSS design tokens in src/app/globals.css.
 */
export const atlanticPlatinum = {
  // Foundation
  atlanticBlack: "#F6F3ED",
  midnightNavy: "#FCFBF8",
  oceanSlate: "#E8E5DE",
  titaniumBlue: "#77978D",
  elevatedSurface: "#FCFBF8",

  // Brand accents
  oceanCrystal: "#214D46",
  glacierBlue: "#77978D",
  arcticSilver: "#9DABA2",
  glacialPlatinum: "#214D46",

  // Light editorial surfaces
  porcelain: "#FCFBF8",
  pearlWhite: "#FCFBF8",
  softMist: "#ECEFEA",

  // Typography
  inkPrimary: "#192B28",
  inkSecondary: "#495D58",
  inkMuted: "#65756F",
  inkInverse: "#192B28",
} as const;

export const riskPalette: Record<string, string> = {
  low: "#397C69",
  moderate: "#A67B29",
  high: "#C06B37",
  critical: "#B64C49",
  unassessed: "#65756F",
};

export const rendererPalette = {
  seaGlass: atlanticPlatinum.oceanCrystal,
  oceanCrystal: atlanticPlatinum.oceanCrystal,
  glacierBlue: atlanticPlatinum.glacierBlue,
  arcticSilver: atlanticPlatinum.arcticSilver,
  glacialPlatinum: atlanticPlatinum.glacialPlatinum,
  champagne: atlanticPlatinum.glacialPlatinum,
  obsidian: atlanticPlatinum.atlanticBlack,
  graphite: atlanticPlatinum.oceanSlate,
  titanium: atlanticPlatinum.titaniumBlue,
} as const;

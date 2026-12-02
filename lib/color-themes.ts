export const colorThemes = [
  {
    id: "aurelion",
    name: "Aurelion",
    swatches: ["oklch(0.9777 0.0041 301.4256)", "oklch(0.6104 0.0767 299.7335)", "oklch(0.2166 0.0215 292.8474)"],
  },
  {
    id: "amber",
    name: "Amber",
    swatches: ["oklch(1 0 0)", "oklch(0.7686 0.1647 70.0804)", "oklch(0.2046 0 0)"],
  },
  {
    id: "claude",
    name: "Claude",
    swatches: ["oklch(0.9818 0.0054 95.0986)", "oklch(0.6171 0.1375 39.0427)", "oklch(0.2679 0.0036 106.6427)"],
  },
  {
    id: "nature",
    name: "Nature",
    swatches: ["oklch(0.9711 0.0074 80.7211)", "oklch(0.5234 0.1347 144.1672)", "oklch(0.2683 0.0279 150.7681)"],
  },
  {
    id: "retro-arcade",
    name: "Retro Arcade",
    swatches: ["oklch(0.9735 0.0261 90.0953)", "oklch(0.5924 0.2025 355.8943)", "oklch(0.2673 0.0486 219.8169)"],
  },
  {
    id: "vintage",
    name: "Vintage",
    swatches: ["oklch(0.9582 0.0152 90.2357)", "oklch(0.6180 0.0778 65.5444)", "oklch(0.2747 0.0139 57.6523)"],
  },
  {
    id: "aurora",
    name: "Aurora",
    swatches: ["oklch(0.9510 0.0220 190)", "oklch(0.5500 0.1300 185)", "oklch(0.1900 0.0400 210)"],
  },
  {
    id: "cosmic-tide",
    name: "Cosmic Tide",
    swatches: ["oklch(0.9550 0.0200 292)", "oklch(0.5800 0.1900 292)", "oklch(0.1800 0.0500 275)"],
  },
] as const;

export type ColorThemeId = (typeof colorThemes)[number]["id"];

export function isColorThemeId(value: unknown): value is ColorThemeId {
  return typeof value === "string" && colorThemes.some((theme) => theme.id === value);
}

/** Tile colour per code: one hue per vehicle family, all dark enough for white text. */
const CATEGORY_COLORS: Record<string, string> = {
  ALL: "#047857",
  MOTO: "#C2410C",
  AUTO: "#1D4ED8",
  TAXI1: "#B45309",
  TAXI2: "#92400E",
  PUBLIC1: "#6D28D9",
  PUBLIC2: "#5B21B6",
  DRY1: "#BE123C",
  DRY2: "#9F1239",
  LIQUID1: "#0E7490",
  LIQUID2: "#155E75",
};

/** Colour for a category code; unknown codes fall back to slate. */
export function licenceColor(code: string): string {
  return CATEGORY_COLORS[code] ?? "#334155";
}

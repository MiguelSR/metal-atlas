/** Genre colors. Fixed per genre (never reassigned when filters change); defined as CSS variables in index.html. */

/** legend key of every genre without a color of its own */
export const OTHER_GENRE = "Other genre";

/** genre -> CSS variable, in legend order */
export const COLORED_GENRES: [string, string][] = [
  ["Black Metal", "--g-black"],
  ["Death Metal", "--g-death"],
  ["Thrash Metal", "--g-thrash"],
  ["Heavy Metal", "--g-heavy"],
];

/** Stops of the scale used with a genre filter (bands per country), from few to many; defined in index.html. */
export const HEAT_VARS = ["--h-0", "--h-1", "--h-2", "--h-3"];

const hexRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Where a count falls on the scale, 0–1: logarithmic, as a few countries have hundreds of times more bands. */
export function heatLevel(bands: number, max: number): number {
  if (bands <= 0) return 0;
  if (max <= 1) return 1;
  return Math.min(1, Math.log(bands) / Math.log(max));
}

/** The color at a level (0–1) of a scale given by hex stops. */
export function heatColor(stops: string[], level: number): string {
  const scaled = Math.max(0, Math.min(1, level)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(scaled));
  const a = hexRgb(stops[i]!);
  const b = hexRgb(stops[i + 1]!);
  const f = scaled - i;
  const mix = a.map((v, k) => Math.round(v + (b[k]! - v) * f));
  return `rgb(${mix.join(",")})`;
}

export class GenreColors {
  readonly genres: string[] = COLORED_GENRES.map(([genre]) => genre);
  private readonly colors: Map<string, string>;
  readonly other: string;
  readonly land: string;
  readonly heatStops: string[];

  constructor(cssVar: (name: string) => string) {
    this.colors = new Map(COLORED_GENRES.map(([genre, variable]) => [genre, cssVar(variable)]));
    this.other = cssVar("--g-other");
    this.land = cssVar("--land");
    this.heatStops = HEAT_VARS.map(cssVar);
  }

  /** The color of a unit with `bands` bands when the most has `max` (genre filter). */
  heat(bands: number, max: number): string {
    return heatColor(this.heatStops, heatLevel(bands, max));
  }

  static fromDocument(): GenreColors {
    const style = getComputedStyle(document.documentElement);
    return new GenreColors((name) => style.getPropertyValue(name).trim());
  }

  of(genre: string): string {
    return this.colors.get(genre) ?? this.other;
  }

  has(genre: string): boolean {
    return this.colors.has(genre);
  }

  /** The legend entry a leading genre falls under. */
  legendKey(genre: string | null): string | null {
    if (genre == null) return null;
    return this.colors.has(genre) ? genre : OTHER_GENRE;
  }
}

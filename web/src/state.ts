/** What the map views share: the countries, the regions loaded so far, the filters and the counts they give. */

import { type BandIndex, type CountrySummary, type RegionFile, type SiteIndex, getJson, lazy } from "./data";
import { fold } from "./format";
import type { Translate } from "./i18n";
import {
  ALL_YEARS,
  EMPTY_STATS,
  type Stats,
  type Unit,
  type YearRange,
  matchNames,
  matchStats,
  toUnit,
  unitStats,
} from "./stats";

export interface Country extends CountrySummary {
  unit: Unit;
}

export interface Regions {
  names: string[];
  units: Unit[];
  unassigned: number;
  file: RegionFile;
  stats: Stats[];
}

/** The map's genre filter: one genre, or every genre whose name contains some words ("doom": 65 genres). */
export interface GenreFilter {
  /** the genre's name, or the words as typed */
  text: string;
  /** one genre picked from the list (false: every genre containing the words) */
  exact: boolean;
  genres: ReadonlySet<number>;
  /** only bands with no genre outside the filter ("Gothic/Doom Metal" is left out of pure doom) */
  pure: boolean;
}

/** Whether a band's genres pass a genre filter. */
export function genresPass(filter: GenreFilter, genres: readonly number[]): boolean {
  return filter.pure
    ? genres.length > 0 && genres.every((g) => filter.genres.has(g))
    : genres.some((g) => filter.genres.has(g));
}

export interface LoadedBands extends BandIndex {
  /** folded names, for searching */
  folded: string[];
}

export class AppState {
  readonly countries = new Map<string, Country>();
  readonly genres: string[];
  readonly regions = new Map<string, Regions>();

  years: YearRange = ALL_YEARS;
  /** folded name filter ("" = none) and the text as typed */
  query = "";
  queryText = "";
  /** band positions matching the name filter */
  private matches: number[] | null = null;
  /** genre filter (needs the band index loaded) */
  genre: GenreFilter | null = null;

  private countryStats = new Map<string, Stats>();
  /** genre -> bands in the current selection */
  genreTotals = new Map<number, number>();
  /** genre -> bands for the year filter alone (what the genre search suggests) */
  yearGenreTotals = new Map<number, number>();

  bands: LoadedBands | null = null;
  readonly loadBands = lazy(async () => {
    const index = await getJson<BandIndex>("bands.json");
    this.bands = { ...index, folded: index.n.map(fold) };
    return this.bands;
  });

  constructor(
    readonly index: SiteIndex,
    readonly t: Translate,
    readonly countryName: (country: string) => string,
    readonly nf: (n: number) => string,
  ) {
    this.genres = index.genres;
    for (const summary of index.countries) this.countries.set(summary.name, { ...summary, unit: toUnit(summary) });
    this.recompute();
  }

  get matchList(): number[] | null {
    return this.matches;
  }

  /** Applies a name filter (needs the band index loaded). Fewer than 2 characters clear it. */
  setQuery(text: string): void {
    const folded = fold(text.trim());
    if (folded.length < 2 || !this.bands) {
      this.query = "";
      this.queryText = "";
      this.matches = null;
    } else {
      this.query = folded;
      this.queryText = text.trim();
      this.matches = matchNames(this.bands.folded, folded);
    }
    this.recompute();
  }

  /** Sets or clears the genre filter (a filter needs the band index loaded: `loadBands`). */
  setGenre(filter: GenreFilter | null): void {
    this.genre = filter && this.bands && filter.genres.size ? filter : null;
    this.recompute();
  }

  /** Whether a band (position in the band index) passes the genre filter. */
  inGenre(band: number): boolean {
    return !this.genre || genresPass(this.genre, this.bands?.g[band] ?? []);
  }

  setYears(years: YearRange): void {
    this.years = years;
    this.recompute();
  }

  stats(country: string): Stats {
    return this.countryStats.get(country) ?? EMPTY_STATS;
  }

  /** The most bands any country on the map has: the top of the color scale with a genre filter. */
  heatMax(): number {
    let max = 0;
    for (const name of this.countries.keys()) {
      if (name !== "International" && name !== "Unknown") max = Math.max(max, this.stats(name).bands);
    }
    return max;
  }

  /** Stats of a country (region null) or one of its regions. */
  unitStats(country: string, region: number | null): Stats {
    if (region == null) return this.stats(country);
    return this.regions.get(country)?.stats[region] ?? EMPTY_STATS;
  }

  unitName(country: string, region: number | null): string {
    return region == null ? this.countryName(country) : (this.regions.get(country)?.names[region] ?? "");
  }

  leadingGenre(stats: Stats | undefined): string | null {
    return stats?.bands && stats.genres.length ? this.genres[stats.genres[0]![0]]! : null;
  }

  async loadRegions(country: string): Promise<Regions> {
    const summary = this.countries.get(country)!;
    const file = await getJson<RegionFile>(`r/${summary.file}.json`);
    const units = file.cubes.map(toUnit);
    const regions: Regions = { names: file.regions, units, unassigned: file.unassigned, file, stats: [] };
    this.regions.set(country, regions);
    this.recompute();
    return regions;
  }

  /** Recounts every country and loaded region for the current filters. */
  recompute(): void {
    const totals = new Map<number, number>();
    for (const [name, country] of this.countries)
      this.countryStats.set(name, unitStats(country.unit, this.years, totals));
    this.yearGenreTotals = totals;
    if ((!this.matches && !this.genre) || !this.bands) {
      for (const regions of this.regions.values()) regions.stats = regions.units.map((u) => unitStats(u, this.years));
      this.genreTotals = totals;
    } else {
      const genres = this.genre?.genres ?? null;
      const pure = this.genre?.pure ?? false;
      const counted = matchStats(this.bands, this.matches, this.years, this.index.countries.length, genres, pure);
      this.index.countries.forEach((c, i) => this.countryStats.set(c.name, counted.countries[i]!));
      for (const [name, regions] of this.regions) {
        const perRegion = counted.regions.get(this.countries.get(name)!.file);
        regions.stats = regions.names.map((_, r) => perRegion?.get(r) ?? EMPTY_STATS);
      }
      this.genreTotals = counted.totals;
    }
  }

  yearsText(): string {
    const { lo, hi } = this.years;
    if (lo == null && hi == null) return "";
    if (lo != null && hi != null) return this.t("yrRange", lo, hi);
    return lo != null ? this.t("yrFrom", lo) : this.t("yrTo", hi!);
  }

  /** "of any “doom” genre", "genre: Doom Metal", or "" with no genre filter. */
  genreText(): string {
    if (!this.genre) return "";
    const { text, exact, pure } = this.genre;
    if (pure) return exact ? this.t("genreOnly", text) : this.t("genreAnyOnly", text);
    return exact ? this.t("genreOne", text) : this.t("genreAny", text);
  }

  /** "formed 1990–1999 · name contains “x” · of any “doom” genre", or "all eras". */
  selectionText(): string {
    const parts = [this.yearsText(), this.query ? this.t("nameContains", this.queryText) : "", this.genreText()];
    return parts.filter(Boolean).join(" · ") || this.t("allEras");
  }

  hasYearFilter(): boolean {
    return this.years.lo != null || this.years.hi != null;
  }
}

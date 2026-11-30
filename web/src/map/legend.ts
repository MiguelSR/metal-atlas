/**
 * The legend: leading genres by number of countries they lead (clicking one highlights its countries), and a genre
 * search that filters the map by a genre or by every genre containing some words; with a filter, the legend shows
 * the scale of bands per country instead.
 */

import { esc, fold } from "../format";
import type { AppState, GenreFilter } from "../state";
import { genreMatches } from "../stats";
import { type GenreColors, OTHER_GENRE } from "./colors";

export interface LegendItem {
  key: string;
  countries: number;
  /** bands of that genre in the selection (not counted for "Other genre") */
  bands: number;
}

/** Colored genres that lead some country, most bands first, then "Other genre". */
export function legendItems(
  leading: (string | null)[],
  colored: string[],
  bandsOf: (genre: string) => number,
): LegendItem[] {
  const countries = new Map<string, number>();
  for (const key of leading) if (key) countries.set(key, (countries.get(key) ?? 0) + 1);
  const items = colored
    .filter((g) => countries.has(g))
    .map((g) => ({ key: g, countries: countries.get(g)!, bands: bandsOf(g) }))
    .sort((a, b) => b.bands - a.bands);
  if (countries.has(OTHER_GENRE)) items.push({ key: OTHER_GENRE, countries: countries.get(OTHER_GENRE)!, bands: 0 });
  return items;
}

/** Genre suggestions for a folded query: genres containing every word, most bands first (none with 0 bands). */
export function genreSuggestions(names: string[], totals: ReadonlyMap<number, number>, query: string): number[] {
  const found: number[] = [];
  names.forEach((name, g) => {
    if ((totals.get(g) ?? 0) > 0 && genreMatches(name, query)) found.push(g);
  });
  return found.sort((a, b) => totals.get(b)! - totals.get(a)! || a - b);
}

/** Suggestions shown under the genre search (the "every genre with…" choice comes first). */
const MAX_SUGGESTIONS = 8;

export class Legend {
  focus: string | null = null;
  private readonly input: HTMLInputElement;
  private readonly suggestions: HTMLElement;
  private readonly body: HTMLElement;
  private loading = false;

  constructor(
    element: HTMLElement,
    private readonly state: AppState,
    private readonly colors: GenreColors,
    private readonly onFocus: (focus: string | null) => void,
    /** a genre filter was picked (null: cleared); resolves once it is applied */
    private readonly onGenre: (filter: GenreFilter | null) => Promise<void>,
  ) {
    const t = state.t;
    element.innerHTML = `<div class="lgs"><input type="search" class="lgq" autocomplete="off" placeholder="${esc(t("genreFilterPh"))}" aria-label="${esc(t("genreFilterAl"))}">
      <div class="lgsug" hidden></div></div><div class="lgb"></div>`;
    this.input = element.querySelector(".lgq")!;
    this.suggestions = element.querySelector(".lgsug")!;
    this.body = element.querySelector(".lgb")!;

    this.body.addEventListener("click", (e) => {
      const target = e.target as Element;
      if (target.closest("[data-clear]")) {
        void this.pick(null);
        return;
      }
      const pure = target.closest<HTMLInputElement>("input[data-pure]");
      if (pure && state.genre) {
        void this.onGenre({ ...state.genre, pure: pure.checked });
        return;
      }
      const key = target.closest<HTMLElement>("button[data-k]")?.dataset.k;
      if (!key) return;
      this.focus = this.focus === key ? null : key;
      this.onFocus(this.focus);
    });
    this.input.addEventListener("input", () => this.suggest());
    this.input.addEventListener("focus", () => this.suggest());
    this.input.addEventListener("blur", () => (this.suggestions.hidden = true));
    this.input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.suggestions.querySelector<HTMLElement>("button")?.click();
      if (e.key === "Escape") {
        this.input.value = "";
        this.input.blur();
      }
    });
    // mousedown, not click: the input's blur would hide the list first
    this.suggestions.addEventListener("mousedown", (e) => e.preventDefault());
    this.suggestions.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLElement>("button");
      if (!button) return;
      const query = this.input.value.trim();
      if (button.dataset.any != null) {
        const genres = genreSuggestions(state.genres, state.yearGenreTotals, fold(query));
        void this.pick({ text: query, exact: false, genres: new Set(genres), pure: false });
      } else {
        const genre = Number(button.dataset.g);
        void this.pick({ text: state.genres[genre]!, exact: true, genres: new Set([genre]), pure: false });
      }
    });
  }

  private async pick(filter: GenreFilter | null): Promise<void> {
    this.input.value = "";
    this.suggestions.hidden = true;
    this.input.blur();
    this.focus = null;
    this.loading = !!filter && !this.state.bands;
    if (this.loading) this.render();
    try {
      await this.onGenre(filter);
    } finally {
      this.loading = false;
      this.render();
    }
  }

  private suggest(): void {
    const { state } = this;
    const t = state.t;
    const typed = this.input.value.trim();
    const query = fold(typed);
    if (query.length < 2) {
      this.suggestions.hidden = true;
      return;
    }
    const found = genreSuggestions(state.genres, state.yearGenreTotals, query);
    const rows = found
      .slice(0, MAX_SUGGESTIONS)
      .map(
        (g) =>
          `<button data-g="${g}"><span>${esc(state.genres[g])}</span><span class="n">${state.nf(state.yearGenreTotals.get(g) ?? 0)}</span></button>`,
      );
    if (found.length > 1)
      rows.unshift(`<button data-any class="any"><span>${esc(t("genreAll", typed, found.length))}</span></button>`);
    this.suggestions.innerHTML = rows.length ? rows.join("") : `<div class="n">${esc(t("genreNoMatch", typed))}</div>`;
    this.suggestions.hidden = false;
  }

  render(): void {
    if (this.state.genre || this.loading) this.renderHeat();
    else this.renderLeading();
  }

  private renderLeading(): void {
    const { state, colors } = this;
    const t = state.t;
    const leading = [...state.countries.keys()].map((c) => colors.legendKey(state.leadingGenre(state.stats(c))));
    const items = legendItems(leading, colors.genres, (g) => state.genreTotals.get(state.genres.indexOf(g)) ?? 0);
    if (this.focus && !items.some((i) => i.key === this.focus)) this.focus = null;
    const buttons = items.map((item) => {
      const isOther = item.key === OTHER_GENRE;
      const cls = this.focus === item.key ? "on" : this.focus ? "off" : "";
      return `<button data-k="${esc(item.key)}" class="${cls}" aria-pressed="${this.focus === item.key}">
        <span class="sw" style="background:${isOther ? colors.other : colors.of(item.key)}"></span>
        <span>${esc(isOther ? t("otherGenre") : item.key)}</span>
        <span class="n">${isOther ? "" : t("legendBands", item.bands)}${t("countries", item.countries)}</span></button>`;
    });
    this.body.innerHTML =
      `<div class="t">${t("legendT")}</div>` +
      (buttons.length ? buttons.join("") : `<div class="n" style="padding:4px 0">${t("legendNone")}</div>`);
  }

  /** With a genre filter: what is filtered, the color scale (logarithmic: its middle is √max) and the totals. */
  private renderHeat(): void {
    const { state } = this;
    const t = state.t;
    const label = state.genre ? state.genreText() : t("loadingIndex");
    const clear = state.genre
      ? `<button class="lgx" data-clear aria-label="${esc(t("genreClear"))}" title="${esc(t("genreClear"))}">×</button>`
      : "";
    const max = state.heatMax();
    let countries = 0;
    for (const c of state.countries.keys()) if (state.stats(c).bands) countries++;
    const scale = max
      ? `<div class="heat"></div><div class="heatn"><span>1</span>${max >= 10 ? `<span>${state.nf(Math.round(Math.sqrt(max)))}</span>` : ""}<span>${state.nf(max)}</span></div>
        <div class="n">${t("heatCountries", countries)}</div>`
      : `<div class="n" style="padding:4px 0">${t("legendNone")}</div>`;
    const genre = state.genre;
    const pure = genre
      ? `<label class="lgp" title="${esc(t("genrePureTip"))}"><input type="checkbox" data-pure${genre.pure ? " checked" : ""}> ${esc(genre.exact ? t("genrePureOne") : t("genrePureAny"))}</label>`
      : "";
    this.body.innerHTML = `<div class="t">${t("heatT")}</div><div class="lgf"><span>${esc(label)}</span>${clear}</div>${pure}${genre ? scale : ""}`;
  }
}

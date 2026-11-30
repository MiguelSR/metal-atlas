import { describe, expect, it } from "vitest";

import {
  ALL_YEARS,
  genreMatches,
  inRange,
  matchNames,
  matchStats,
  searchGenres,
  toUnit,
  unitStats,
} from "../src/stats";
import { BANDS } from "./fixtures";

const unit = toUnit({
  y: { "0": [2, 1], "1990": [3, 2], "2005": [1, 0] },
  g: { "0": { "0": 1, "1990": 3 }, "1": { "1990": 1, "2005": 1 }, "2": { "0": 1 } },
});

describe("stats", () => {
  it("filters years; unknown years only pass without a filter", () => {
    expect(inRange(0, ALL_YEARS)).toBe(true);
    expect(inRange(0, { lo: 1980, hi: null })).toBe(false);
    expect(inRange(1990, { lo: 1980, hi: 1995 })).toBe(true);
    expect(inRange(2000, { lo: null, hi: 1995 })).toBe(false);
  });

  it("counts a unit with and without a year filter", () => {
    const all = unitStats(unit, ALL_YEARS);
    expect([all.bands, all.active]).toEqual([6, 3]);
    expect(all.genres).toEqual([
      [0, 4],
      [1, 2],
      [2, 1],
    ]);
    const nineties = unitStats(unit, { lo: 1990, hi: 1999 });
    expect([nineties.bands, nineties.active]).toEqual([3, 2]);
    expect(nineties.genres).toEqual([
      [0, 3],
      [1, 1],
    ]);
  });

  it("adds to genre totals", () => {
    const totals = new Map<number, number>();
    unitStats(unit, ALL_YEARS, totals);
    unitStats(unit, ALL_YEARS, totals);
    expect(totals.get(0)).toBe(8);
  });

  it("matches folded names", () => {
    expect(matchNames(["machete", "black machete", "mayhem"], "machete")).toEqual([0, 1]);
  });

  it("counts matching bands by country and region", () => {
    const counted = matchStats(BANDS, [0, 1, 2], ALL_YEARS, 2);
    expect(counted.countries[0]).toEqual({
      bands: 2,
      active: 2,
      genres: [
        [0, 2],
        [1, 1],
      ],
    });
    expect(counted.countries[1]!.bands).toBe(2);
    expect(counted.regions.get(1)?.get(2)?.bands).toBe(2);
    expect(counted.totals.get(1)).toBe(2);
    expect(matchStats(BANDS, [0, 1, 2, 3], { lo: 2000, hi: null }, 2).countries[0]!.bands).toBe(1);
  });

  it("searches genres by every word, keeping the rank", () => {
    const names = ["Death Metal", "Funeral Doom Metal", "Doom Grindcore", "Sludge Metal"];
    const genres: [number, number][] = [
      [0, 500],
      [1, 230],
      [3, 40],
      [2, 1],
    ];
    expect(searchGenres(genres, names, "doom")).toEqual([
      { rank: 2, genre: 1, bands: 230 },
      { rank: 4, genre: 2, bands: 1 },
    ]);
    expect(searchGenres(genres, names, "metal doom").map((m) => m.genre)).toEqual([1]);
  });

  it("counts every band of a genre filter once, tallying only the filtered genres", () => {
    // band 1 has genres 0 and 1: one band for the filter {0, 1}, and only genre 1 tallied for the filter {1}
    const both = matchStats(BANDS, null, ALL_YEARS, 2, new Set([0, 1]));
    expect(both.countries[0]!.bands).toBe(3);
    expect(both.countries[1]!.bands).toBe(2);
    const one = matchStats(BANDS, null, ALL_YEARS, 2, new Set([1]));
    expect(one.countries[0]).toEqual({ bands: 1, active: 1, genres: [[1, 1]] });
    expect(one.regions.get(1)?.get(2)?.bands).toBe(2);
    expect([...one.totals]).toEqual([[1, 2]]);
    // pure: only bands without other genres (band 1 also plays genre 0)
    expect(matchStats(BANDS, null, ALL_YEARS, 2, new Set([1]), true).countries[1]!.bands).toBe(1);
    expect(matchStats(BANDS, null, ALL_YEARS, 2, new Set([0, 1]), true).countries[0]!.bands).toBe(3);
    // with a name filter too: only the matching bands
    expect(matchStats(BANDS, [0, 1], ALL_YEARS, 2, new Set([1])).countries[0]!.bands).toBe(1);
  });

  it("matches genre names by every word, without accents or case", () => {
    expect(genreMatches("Funeral Doom Metal", "doom")).toBe(true);
    expect(genreMatches("Funeral Doom Metal", "metal funeral")).toBe(true);
    expect(genreMatches("Doom Metal", "funeral doom")).toBe(false);
    expect(genreMatches("Música Folk", "musica")).toBe(true);
  });
});

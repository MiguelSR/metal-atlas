import { describe, expect, it } from "vitest";

import {
  Clue,
  MAX_POINTS,
  SONG_CHANGES,
  albumClue,
  clueOrder,
  editDistance,
  isCorrectGuess,
  maskName,
  nextClip,
  normalizeName,
  roundWorth,
  shareGrid,
  shuffled,
  suggestNames,
  verdictIndex,
} from "../src/game/rules";
import { gameBand } from "./fixtures";

/** A deterministic "random" that always returns the same value. */
const fixed = (value: number) => () => value;

describe("game rules", () => {
  it("normalizes names", () => {
    expect(normalizeName("The Black Dahlia Murder")).toBe("blackdahliamurder");
    expect(normalizeName("Motörhead!")).toBe("motorhead");
  });

  it("measures small typos only", () => {
    expect(editDistance("nevermore", "nevermroe")).toBe(2);
    expect(editDistance("abc", "abcdefg")).toBe(9);
  });

  it("forgives case, accents, 'the' and typos depending on the length", () => {
    expect(isCorrectGuess("motorhead", "Motörhead")).toBe(true);
    expect(isCorrectGuess("black dahlia murder", "The Black Dahlia Murder")).toBe(true);
    expect(isCorrectGuess("Nevermor", "Nevermore")).toBe(true); // 1 typo, 9 letters
    expect(isCorrectGuess("Nevrmor", "Nevermore")).toBe(false); // 2 typos
    expect(isCorrectGuess("Asphix", "Asphyx")).toBe(true);
    expect(isCorrectGuess("Sodam", "Sodom")).toBe(true);
    expect(isCorrectGuess("Kix", "Kiss")).toBe(false); // short names must be exact
    expect(isCorrectGuess("  ", "Kiss")).toBe(false);
  });

  it("masks the band's name in clues", () => {
    expect(maskName("Nevermore riffs, nevermore!", "Nevermore", "(self-titled)")).toBe("▒▒▒ riffs, ▒▒▒!");
    expect(maskName("Nevermore", "Nevermore", "(self-titled)")).toBe("▒▒▒ (self-titled)");
    expect(maskName("Mob Rules", "Ox", "(self-titled)")).toBe("Mob Rules"); // too short to mask safely
  });

  it("shuffles without losing items", () => {
    expect(shuffled([1, 2, 3, 4], fixed(0))).toEqual([2, 3, 4, 1]);
    expect(shuffled([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
  });

  it("only uses the clues a band has", () => {
    expect(clueOrder(gameBand())).toHaveLength(5);
    const noPhoto = clueOrder(gameBand({ 7: null }));
    expect(noPhoto).toHaveLength(4);
    expect(noPhoto).not.toContain(Clue.Photo);
  });

  it("picks an album other than the one playing", () => {
    expect(albumClue(["A", "B (Remastered)"], [], ["A"], fixed(0))).toBe("B (Remastered)");
    expect(albumClue(["A"], [], ["A"], fixed(0))).toBe("A");
    expect(albumClue([], ["Greatest Hits", "Real Album"], ["x"], fixed(0))).toBe("Real Album");
    expect(albumClue([], [], ["x"])).toBe("—");
    expect(albumClue(["A", "B", "C"], [], ["A", "B"], fixed(0))).toBe("C");
  });

  it("draws the result as rows of squares", () => {
    expect(shareGrid([6, 5, 4, 3, 2, 1, 0, 6, 6, 6])).toBe("🟩🟩🟨🟨🟧\n🟧⬛🟩🟩🟩");
    expect(shareGrid([])).toBe("");
  });

  it("changes songs for a point each, never below zero", () => {
    expect(SONG_CHANGES).toBe(2);
    expect(roundWorth(0, 0)).toBe(MAX_POINTS);
    expect(roundWorth(2, 1)).toBe(MAX_POINTS - 3);
    expect(roundWorth(5, 2)).toBe(0);
  });

  it("picks another clip not heard yet, skipping other versions of the same song", () => {
    const track = (title: string, url = title) => ({ title, url });
    const tracks = [track("One"), track("One (Live)", "one-live"), track("Two"), track("Three")];
    expect(nextClip(tracks, [tracks[0]!], 10, fixed(0))).toEqual(track("Two"));
    expect(nextClip(tracks, [tracks[0]!, tracks[2]!], 10, fixed(0))).toEqual(track("Three"));
    expect(nextClip(tracks, [tracks[0]!, tracks[2]!, tracks[3]!], 10)).toBeUndefined();
    expect(nextClip(tracks, [tracks[0]!], 1, fixed(0.99))).toEqual(track("Two"));
  });

  it("gives a verdict from the final score", () => {
    expect(MAX_POINTS).toBe(6); // five clues
    expect(verdictIndex(60)).toBe(0);
    expect(verdictIndex(36)).toBe(1);
    expect(verdictIndex(0)).toBe(4);
  });

  it("suggests names starting with the text first", () => {
    const names = ["Black Sabbath", "Sabbat", "Sabbath Assembly", "Sabbat"];
    expect(
      suggestNames(
        names.map((n) => n.toLowerCase()),
        names,
        "sabbat",
        3,
      ),
    ).toEqual(["Sabbat", "Sabbath Assembly", "Black Sabbath"]);
  });
});

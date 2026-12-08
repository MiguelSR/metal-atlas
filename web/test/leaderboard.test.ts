import { describe, expect, it } from "vitest";

import {
  Leaderboard,
  boardId,
  fameParts,
  fameScore,
  gameIdOf,
  parseEntries,
  parseToken,
  validAlias,
  withEntry,
} from "../src/game/leaderboard";

describe("wall of fame", () => {
  it("reads the game id from the key", () => {
    expect(gameIdOf("cb_metal-atlas_abc123")).toBe("metal-atlas");
    expect(gameIdOf("cb_my_game_abc123")).toBe("my_game");
    expect(gameIdOf("nonsense")).toBeNull();
    expect(Leaderboard.create("")).toBeNull();
  });

  it("accepts CheddaBoards aliases only", () => {
    expect(validAlias("doom_fan_77")).toBe(true);
    expect(validAlias("ab")).toBe(false);
    expect(validAlias("Peña")).toBe(false);
    expect(validAlias("with space")).toBe(false);
    expect(validAlias("a".repeat(17))).toBe(false);
  });

  it("stores points first, then the faster game", () => {
    expect(fameScore(52, 221_200)).toBe(52 * 100_000 + 99_999 - 2212);
    expect(fameScore(52, 100_000)).toBeGreaterThan(fameScore(52, 200_000));
    expect(fameScore(53, 9_000_000)).toBeGreaterThan(fameScore(52, 0));
    expect(fameParts(fameScore(60, 125_400))).toEqual({ points: 60, ms: 125_400 });
    expect(fameParts(fameScore(7, 1e12))).toEqual({ points: 7, ms: 9_999_900 }); // capped at ~2.7 h
  });

  it("adds a just-saved score the cached list lacks", () => {
    const e = (name: string, points: number, ms: number, rank = 0) => ({ rank, name, points, ms });
    const list = [e("a", 50, 100, 1), e("b", 30, 100, 2)];
    expect(withEntry(list, e("me", 40, 100))).toEqual([e("a", 50, 100, 1), e("me", 40, 100, 2), e("b", 30, 100, 3)]);
    expect(withEntry(list, e("me", 50, 50))[0]).toEqual(e("me", 50, 50, 1));
    expect(withEntry(list, e("a", 20, 100))).toEqual(list); // its better score stays
    expect(withEntry([], e("me", 5, 9))).toEqual([e("me", 5, 9, 1)]);
    expect(withEntry(list, e("me", 1, 1), 2)).toEqual(list);
  });

  it("parses boards and tokens", () => {
    expect(boardId(0)).toBe("level-1");
    const body = {
      ok: true,
      data: {
        entries: [
          { rank: 1, nickname: "x_1", score: fameScore(52, 221_200) },
          { rank: 2, displayName: "Ana", nickname: "a", score: fameScore(40, 0) },
        ],
      },
    };
    expect(parseEntries(body)).toEqual([
      { rank: 1, name: "x_1", points: 52, ms: 221_200 },
      { rank: 2, name: "Ana", points: 40, ms: 0 },
    ]);
    expect(parseEntries(null)).toEqual([]);
    expect(parseToken({ ok: true, data: { ok: "tok", message: "Play session started" } })).toBe("tok");
    expect(parseToken({ ok: true, data: { playSessionToken: "t2" } })).toBe("t2");
    expect(parseToken({})).toBeNull();
  });

  it("submits a score with a new alias, then confirms the name given", async () => {
    const calls: { url: string; method: string; body: unknown; headers: Record<string, string> }[] = [];
    const replies: unknown[] = [
      { ok: true, data: { ok: "tok" } },
      { ok: true, data: { message: "saved" } },
      { ok: true, data: { nickname: "doom_1" } },
    ];
    const fakeFetch = ((url: string, init: RequestInit) => {
      calls.push({
        url,
        method: init.method ?? "GET",
        body: init.body ? JSON.parse(init.body as string) : undefined,
        headers: init.headers as Record<string, string>,
      });
      return Promise.resolve(new Response(JSON.stringify(replies.shift()), { status: 200 }));
    }) as typeof fetch;
    const fame = Leaderboard.create("cb_metal-atlas_k", fakeFetch)!;
    fame.startGame();
    expect(await fame.submit(2, 41, 300_000, "doom")).toBe("doom_1");
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "POST https://api.cheddaboards.com/play-sessions/start",
      "POST https://api.cheddaboards.com/scores",
      expect.stringMatching(/^PUT https:\/\/api\.cheddaboards\.com\/players\/.+\/nickname$/),
    ]);
    expect(calls[1]!.body).toMatchObject({
      gameId: "metal-atlas",
      score: fameScore(41, 300_000),
      streak: 0,
      scoreboardId: "level-3",
      nickname: "doom",
      playSessionToken: "tok",
    });
    expect(calls[1]!.headers).toMatchObject({ "X-Game-ID": "metal-atlas", "X-API-Key": "cb_metal-atlas_k" });
  });

  it("reports a failed request", async () => {
    const fakeFetch = (() =>
      Promise.resolve(
        new Response(JSON.stringify({ ok: false, error: "rejected" }), { status: 400 }),
      )) as unknown as typeof fetch;
    const fame = Leaderboard.create("cb_g_k", fakeFetch)!;
    await expect(fame.top(0)).rejects.toThrow("rejected");
  });
});

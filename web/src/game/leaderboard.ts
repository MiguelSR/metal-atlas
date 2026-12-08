/**
 * The wall of fame: one CheddaBoards scoreboard per game level ("level-1" … "level-5", created in their console).
 * Players are anonymous: a random id kept in this browser, and an alias they choose. The API key is public by
 * necessity (it ships in app.js); CheddaBoards' own checks (score caps, play-session timing) are the protection.
 */

declare const __CHEDDABOARDS_KEY__: string | undefined;
/** set by the build (scripts/build.mjs); undefined in tests */
const BUILD_KEY = typeof __CHEDDABOARDS_KEY__ === "string" ? __CHEDDABOARDS_KEY__ : "";

const API = "https://api.cheddaboards.com";
const PLAYER_KEY = "metal-atlas-player";
const ALIAS_KEY = "metal-atlas-alias";

export interface FameEntry {
  rank: number;
  name: string;
  points: number;
  /** time playing the rounds */
  ms: number;
}

/** Time slots in a stored score: tenths of a second, up to about 2.7 hours. */
const TIME_SLOTS = 100_000;

/**
 * The number stored on the board: points first, then the faster game (boards sort by one number, and with 60
 * points at most an all-time board would be full of ties). 52 points in 3:41.2 -> 52·100000 + (99999 − 2212).
 */
export function fameScore(points: number, ms: number): number {
  const tenths = Math.min(TIME_SLOTS - 1, Math.max(0, Math.round(ms / 100)));
  return points * TIME_SLOTS + (TIME_SLOTS - 1 - tenths);
}

export function fameParts(score: number): { points: number; ms: number } {
  const points = Math.floor(score / TIME_SLOTS);
  return { points, ms: (TIME_SLOTS - 1 - (score % TIME_SLOTS)) * 100 };
}

/** The game id is part of the key: "cb_<gameId>_<random>". */
export function gameIdOf(key: string): string | null {
  const match = /^cb_(.+)_[^_]+$/.exec(key);
  return match ? match[1]! : null;
}

/**
 * The list with a score this browser just saved: board reads are cached for about 30 s, so a fresh score may be
 * missing. A player's better entry wins; ranks are recounted (more points, then less time).
 */
export function withEntry(entries: readonly FameEntry[], mine: FameEntry, limit = 10): FameEntry[] {
  const better = (a: FameEntry, b: FameEntry): number => b.points - a.points || a.ms - b.ms;
  const own = entries.find((e) => e.name === mine.name);
  if (own && better(own, mine) <= 0) return [...entries];
  return [...entries.filter((e) => e !== own), mine]
    .sort(better)
    .slice(0, limit)
    .map((e, i) => ({ ...e, rank: i + 1 }));
}

/** CheddaBoards nicknames: 3–16 ASCII letters, digits or underscores. */
export function validAlias(alias: string): boolean {
  return /^\w{3,16}$/.test(alias) && /^[\x20-\x7e]*$/.test(alias);
}

export function boardId(level: number): string {
  return `level-${level + 1}`;
}

export function parseEntries(body: unknown): FameEntry[] {
  const entries = (body as { data?: { entries?: unknown[] } } | null)?.data?.entries ?? [];
  return entries.map((raw) => {
    const e = raw as { rank?: number; nickname?: string; displayName?: string; score?: number };
    return { rank: e.rank ?? 0, name: e.displayName ?? e.nickname ?? "?", ...fameParts(e.score ?? 0) };
  });
}

/** The play-session token; the docs show it in `data.ok`, so other plausible names are accepted too. */
export function parseToken(body: unknown): string | null {
  const data = (body as { data?: Record<string, unknown> } | null)?.data ?? {};
  for (const key of ["playSessionToken", "token", "ok"]) if (typeof data[key] === "string") return data[key];
  return null;
}

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode: the id lasts this visit only
  }
}

export class Leaderboard {
  private readonly gameId: string;
  private readonly playerId: string;
  private session: Promise<string | null> | null = null;

  private constructor(
    private readonly key: string,
    gameId: string,
    private readonly fetcher: typeof fetch,
  ) {
    this.gameId = gameId;
    let player = stored(PLAYER_KEY);
    if (!player) {
      player = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      store(PLAYER_KEY, player);
    }
    this.playerId = player;
  }

  /** The wall of fame, or null when the build has no key (local builds, CI). */
  static create(
    key: string = BUILD_KEY,
    fetcher: typeof fetch = (input, init) => fetch(input, init),
  ): Leaderboard | null {
    const gameId = key ? gameIdOf(key) : null;
    return gameId ? new Leaderboard(key, gameId, fetcher) : null;
  }

  get alias(): string {
    return stored(ALIAS_KEY) ?? "";
  }

  private async call(path: string, init: { method?: string; body?: unknown } = {}): Promise<unknown> {
    const response = await this.fetcher(`${API}${path}`, {
      method: init.method ?? "GET",
      headers: { "Content-Type": "application/json", "X-Game-ID": this.gameId, "X-API-Key": this.key },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!response.ok || !body?.ok) throw new Error(body?.error ?? `HTTP ${response.status}`);
    return body;
  }

  /** Starts a play session when a game starts (CheddaBoards checks the score against the time played). */
  startGame(): void {
    this.session = this.call("/play-sessions/start", {
      method: "POST",
      body: { gameId: this.gameId, playerId: this.playerId },
    })
      .then(parseToken)
      .catch(() => null);
  }

  async top(level: number, limit = 10): Promise<FameEntry[]> {
    const body = await this.call(
      `/games/${encodeURIComponent(this.gameId)}/scoreboards/${boardId(level)}?limit=${limit}`,
    );
    return parseEntries(body);
  }

  /** Saves a game's score under an alias; returns the name it was saved under (a taken alias gets a suffix). */
  async submit(level: number, points: number, ms: number, alias: string): Promise<string> {
    const renaming = alias !== this.alias;
    const token = await (this.session ?? Promise.resolve(null));
    this.session = null; // a token is accepted once per board
    await this.call("/scores", {
      method: "POST",
      body: {
        playerId: this.playerId,
        gameId: this.gameId,
        score: fameScore(points, ms),
        streak: 0,
        scoreboardId: boardId(level),
        // the first score creates the player; a new alias is set here, and confirmed below
        ...(renaming ? { nickname: alias } : {}),
        ...(token ? { playSessionToken: token } : {}),
      },
    });
    if (!renaming) return alias;
    // a taken alias is ignored by the score call; renaming returns the name actually given ("alias_1")
    const renamed = (await this.call(`/players/${encodeURIComponent(this.playerId)}/nickname`, {
      method: "PUT",
      body: { nickname: alias },
    }).catch(() => null)) as { data?: { nickname?: string } } | null;
    const name = renamed?.data?.nickname ?? alias;
    store(ALIAS_KEY, name);
    return name;
  }
}

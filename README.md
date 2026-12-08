# Metal Atlas

An interactive map of the ~200,000 bands in [Encyclopaedia Metallum (Metal Archives)](https://www.metal-archives.com), with a game mode where you guess bands from their music.

**Live site:** https://miguelsr.js.org/metal-atlas/

It is a static site: `index.html`, a TypeScript front end compiled into `app.js`, and precomputed JSON files. No server and no database. It is published on **GitHub Pages**, and **a GitHub Actions job updates the data from Metal Archives every day** (see [Automatic daily update](#automatic-daily-update)).

**Use of Metal Archives' data** (agreed with its webmaster, 2026-11-28): fine as long as the project stays **non-commercial**; **no review text** (reviews belong to their authors, so none is shown or stored: only review counts and ratings); **no AI** on its data (the Oracle runs on rules only); and **few requests** (the daily job only downloads what changed, with a pause between requests).

---

## Contents

1. [What the site does](#what-the-site-does)
2. [Project layout](#project-layout)
3. [How the data is built (pipeline)](#how-the-data-is-built-pipeline)
4. [Commands](#commands)
5. [Common tasks](#common-tasks)
6. [Development](#development)
7. [Data formats](#data-formats)
8. [How it works](#how-it-works)
9. [Limits and known issues](#limits-and-known-issues)

---

## What the site does

The page has **three modes**, switched with the small buttons next to the title (**Game**, **Oracle**; the active one turns into **← Map**). Map mode is the default.

### Map mode

- **World map colored by leading genre**: each country takes the color of the genre with the most bands. The legend lists the genres and how many countries each one leads.
- **Formation-year filter** (from / to, with quick ranges). With a year filter on, bands without a known formation year are left out.
- **Genre filter** (search box in the legend): type "doom" and pick **every genre containing it** (65 genres: Doom Metal, Funeral Doom, Doom Rock…) or one of them; **"Only this genre"** leaves out bands that also play other genres ("Gothic/Doom Metal" is not pure doom metal). The map then shows **bands of that genre per country** on a single color scale (logarithmic, lighter = more bands) instead of the leading genre; the cards, regions, band search and Metal Archives links keep to that genre, and it combines with the year and name filters. It counts each band once (a band with two doom genres is one doom band), so it needs the band index (`bands.json`, ~2.8 MB compressed, loaded on first use, as the band search does).
- **Region view**: clicking a country or zooming in splits the map into regions (states, provinces…). Bands whose location could not be placed only appear in the country card.
- **Country or region card** (on click):
  - number of bands and active bands. Both numbers link to **Metal Archives' advanced search with the same filters** (country, region, genre, years, band name, active);
  - top 10 genres;
  - **predictive genre search**, to find any subgenre even outside the top 10. Results are sorted by band count.
- **Bands of one genre**, sorted by relevance (see [Relevance](#relevance)), with year, status, reviews and a link to each band on Metal Archives.
- **Band search by name** (top bar), across all 200,000 bands.
- **Unobtrusive player**: the ▶ icon next to each band plays a 30-second Apple Music preview on the page itself. Nothing plays until you press it.
- **Country finder** and zoom controls.

### Game mode ("Name that band")

- **10 rounds.** Each one starts with a 30-second clip of a song; type the band's name (suggestions appear as you type).
- **Points:** a correct guess with no clues is worth 6 points. Each clue you reveal costs one, and a wrong guess reveals the next clue automatically. You can also switch to another song by the same band up to twice a round (three songs heard), for one point each; a round never goes below 0. The final screen shares the result Wordle style (a square per round: green 5–6, yellow 3–4, orange 1–2, black 0) on WhatsApp or by copying it. A **wall of fame** per level (CheddaBoards, a hosted leaderboard) lists the top 10 (points, ties broken by the faster game: time is counted inside rounds only); after a game with points, the player can save the score under an alias (3–16 letters, digits or `_`). Players are anonymous: a random id kept in the browser, no account or e-mail. The clues:
  - Origin (city/area and country)
  - Year formed
  - Lineup
  - An album title
  - A band photo
- **Clues come in random order**, one at a time: the current one gets a large spotlight card ("Clue 3 of 5"), the earlier ones move to a compact list below. Only the clues a band actually has are used.
- **Forgiving answers:** case, accents, punctuation and small typos are ignored.
- **When the round ends** you see the logo, the band photo, the cover of the album that was playing, and every clue.
- **5 difficulty levels**, by the band's position in the relevance ranking:

  | Level | Bands (rank) |
  |---|---|
  | 1 · Household names | 1 – 250 |
  | 2 · Well known | 251 – 800 |
  | 3 · Fan territory | 801 – 2,000 |
  | 4 · Deep cuts | 2,001 – 3,800 |
  | 5 · Underground | 3,801 – 6,000 |

- **Sound check** before starting, with a "Test sound" button (a synthesized guitar chord), because many players did not realize music was supposed to play.

### The Oracle (questions in plain words)

Ask about the bands in English or Spanish: *"Which country has the most black metal bands?"*, *"Thrash bands from Murcia formed in the 80s"*, *"Who plays drums in Slayer?"*, *"Bathory's first album"*, *"Bands that sing about Tolkien"*.

- **Everything runs in the browser, without AI.** Rules turn the question into a structured query and the page runs it on `oracle.json`. No server, no API key, and questions don't leave the computer. **No language model:** there used to be an optional one (Gemini Nano or WebLLM) to translate the question, but Metal Archives doesn't allow its data to be used with AI (its webmaster, 2026-11-28), and it added nothing measurable over the rules, so it was removed.
- **The rules:** `refine` (web/src/oracle/refine.ts) reads the explicit cues (years and decades, status, "how many", "which country… most", lineups, albums, "the second album", the oldest/best rated…) and the names the data knows (bands, even misspelt; labels; places; genres). A question it reads nothing from is answered with "I can't answer that" rather than a list of every band. Words are matched to the data through a vocabulary (`web/src/oracle/vocab.ts`): ~300 lyrical theme concepts (Spanish and English words -> the English stems Metal Archives uses, e.g. "cristianismo", "Christianity" -> christian, christ, church, god…) and Spanish place names ("Gotemburgo" -> Gothenburg).
- **An intro panel** explains this the first time (what it downloads, what it knows and what it doesn't); "How does it work?" shows it again. **Eight example questions** are one click away, picked at random when the Oracle first opens (🎲 for others; they stay put otherwise) from 1,104 per language generated from the data by `npm run examples` (`web/eval/make-examples.ts`): templates filled with real genres, countries, cities, themes, bands and labels, each kept only if the rules alone read it as intended and the answer is satisfying (at least 3 bands, a lineup with that member, albums…).
- **Every answer shows how the question was understood** (chips) and how long it took.
- **What it can answer:** lists of bands (by genre words — optionally **pure**: "pure doom", "doom sin mezclar", "only thrash" keep bands whose every genre is that one, so "Doom/Grindcore" or "Blackened Doom" are left out, while heavy and rock count as part of doom ("Heavy/Doom", "Doom Rock") —, country, place, formation years, status — including "changed name" —, lyrical themes, label or **unsigned**, member, **band name** (named exactly, starting with, containing or ending with a word), **number of reviews** ("between 5 and 10", "more than 20", "no reviews") and **average rating** ("above 90%")), counts, rankings (by country, genre, label, place, year, decade, status, or **lyrical theme**: "the most common theme among 80s doom bands"), sorted by relevance, reviews, rating or age, from either end ("lowest rated", "fewest reviews" among bands that have some); **one band's facts** ("Where's Elessvr from?", "¿Qué estilo toca Gojira?", "When was Sepultura formed?", or just a band's name: its card, with every namesake); the discography of every band and the current lineup of the ~6,000 game bands. **What it can't (yet):** lyrics, songs, former members, similar bands, covers: it says so instead of guessing.
- **Quality**, measured with `npm run eval --prefix web` (the rules on the questions in `web/eval/`, many of them from the owner's reports): 128/128, and every generated example still reads as when it was generated. When the model existed it was measured too: on questions written after the rules, Gemini Nano + rules 17/20, the rules alone 17/20, Gemini Nano alone 9/20.

### Language

The interface is in **English and Spanish**. It follows the browser's language and can be switched with the **EN · ES** button (the choice is remembered). Country names are translated with the browser's `Intl` API.

---

## Project layout

```
~/metal_archives_bands.json      <- master dataset: every band (outside the repository, ~100 MB)

~/metal-archives/
├── README.md
├── pyproject.toml               <- project metadata, black and pytest settings
├── requirements-dev.txt         <- development tools (black, flake8, pytest, pre-commit)
├── .pre-commit-config.yaml      <- checks run before every commit
├── .flake8
├── .github/workflows/
│   ├── ci.yml                     checks (black, flake8, tests) on every push
│   ├── daily.yml                  daily update from Metal Archives (scheduled)
│   └── pages.yml                  publishes the site on GitHub Pages
├── metal_atlas/                 <- the code: one module per step, run as `python -m metal_atlas <command>`
│   ├── __main__.py                command line
│   ├── paths.py                   where every file lives
│   ├── net.py                     HTTP: Metal Archives (polite, retries) and the iTunes API (paced)
│   ├── metal_archives.py          Metal Archives URLs and page/list parsers
│   ├── text.py, jsonio.py         shared helpers
│   ├── genres.py, countries.py    genre splitting, country aliases and "International" bands
│   ├── scrape.py, merge.py        initial scrape -> master dataset
│   ├── reviews.py                 full review list -> review counts
│   ├── regions.py                 band -> region, and region geometry
│   ├── build.py                   map data (map/site/*.json), relevance score
│   ├── members.py                 game clues: lineup, photo, logo
│   ├── verify.py                  iTunes matching
│   ├── game.py                    game.json and previews.json
│   ├── oracle.py                  oracle.json, the data the Oracle answers from
│   ├── bundle.py                  map/site -> map/public (ready to publish)
│   ├── update.py                  incremental update (what the daily job runs)
│   ├── data.py                    pull / push the data from / to the `data` release
│   └── probe.py                   try advanced-search queries
├── tests/                       <- pytest suite (no network: fixtures with the structure of real pages)
├── web/                         <- the front end (TypeScript), compiled into map/site/app.js
│   ├── package.json               dependencies (d3 modules, topojson) and scripts (build, check…)
│   ├── tsconfig.json, eslint.config.js, .prettierrc.json, vitest.config.ts
│   ├── src/
│   │   ├── main.ts                  entry point: loads the data and wires everything
│   │   ├── data.ts                  types of the JSON files, loaders
│   │   ├── i18n.ts                  English / Spanish texts
│   │   ├── state.ts, stats.ts       shared state: countries, regions, filters and the counts they give
│   │   ├── countries.ts, format.ts, search-links.ts, icons.ts
│   │   ├── itunes.ts, player.ts     previews (verified or live search) and the map's ▶ player
│   │   ├── map/                     world map (d3), legend, country/region card, band search, header controls
│   │   ├── game/                    rules (pure), clues, sound check, the game view
│   │   └── oracle/                  query language, refine rules, vocabulary, engine, view
│   ├── test/                      Vitest suite
│   ├── eval/                      Oracle evaluation questions (questions.ts, holdout.ts), scoring, example generator
│   └── scripts/eval-oracle.mjs    runs the evaluation (node)
├── map/                         <- site and map data
│   ├── site/                      the website: index.html (in git) + generated JSON (in the data release)
│   │   ├── index.html               the page: HTML + CSS (loads app.js)
│   │   ├── app.js                   the front end, compiled from web/ (not in git)
│   │   ├── index.json               per-country summary: genres × years
│   │   ├── bands.json               index of every band, sorted by relevance
│   │   ├── c/<n>.json               bands of each country
│   │   ├── r/<n>.json               regions of each country (geometry + summaries)
│   │   ├── game.json                game bands, with their clues and previews
│   │   ├── previews.json            verified previews for the map's ▶ buttons
│   │   ├── oracle.json              every band, columnar, plus game-band lineups and discographies (the Oracle)
│   │   └── countries-50m.json       world map (TopoJSON)
│   ├── public/                    what gets published (generated by `bundle`)
│   ├── update_state.json          date of the last update (in git: the daily job commits it)
│   ├── ma_countries.json          Metal Archives country codes (for search links)
│   ├── review_keys.json, reviews_by_band.json   reviews counted (ids and rating only) and counts per band
│   ├── geo_dl/                    Natural Earth (regions) and GeoNames (cities) downloads
│   └── regions_out/               band -> region, and region geometry per country
└── scraper/                     <- scraper caches
    ├── pages/                     raw advanced-search responses
    ├── members/<id>.json          game clues of each band
    ├── disco/<id>.json            Metal Archives discography
    └── itunes/<id>.json           iTunes verification result
```

> **`site/` vs `public/`:** `site/index.html` has no `<html>`, `<head>` or `<body>`, because it was first written for claude.ai artifacts, which add them. `bundle` wraps it in a full HTML document and hard-links the JSON files (no extra disk space). **Edit `site/`; what gets published is `public/`**, which GitHub builds on every push.

**Git holds the code** (plus `index.html`, the world map and `update_state.json`). **The data is not in git**: it is large and changes daily, so it lives as two files attached to a GitHub release tagged `data`, replaced on every update (see [Where the data lives](#where-the-data-lives)). `.gitignore` lists what stays out.

---

## How the data is built (pipeline)

```
Metal Archives ──scrape──► pages/ ──merge──► ~/metal_archives_bands.json ─┬─ regions ─► regions_out/ ─┐
               ──reviews─► reviews_by_band.json ──────────────────────────┴──────── build ◄──────────┘
                                                                                      │
                                                                        site/ (map: index, c/, r/, bands.json)
                                                                                      │
Metal Archives ──members─► scraper/members/ ─┐                                        │
iTunes ─────────verify───► scraper/itunes/, disco/ ─┴──── game ──► site/game.json, previews.json
                                                     └─── oracle ──► site/oracle.json
                                                                                      │
                                                                     bundle ──► map/public/
```

| Step | Command | What it does | Approx. time |
|---|---|---|---|
| 1 | `scrape` | Downloads the Metal Archives advanced search in 10 passes (by status, location, themes, notes and year), because each pass only returns some columns. Resumable. | hours (once) |
| 2 | `merge` | Merges the 10 passes into one record per band. | seconds |
| 3 | `reviews` | Downloads the alphabetical list of all reviews (~700 pages) and counts reviews and average rating per band (each review once). | once |
| 4 | `regions` | Places each band in a region from its "Location" field, using GeoNames and Natural Earth. | ~15 s |
| 5 | `build` | Splits genres, resolves "International" bands, computes relevance and writes the site's JSON. | ~15 s |
| 6 | `members` | For the 6,000 most relevant bands: lineup, photo and logo. | ~1 h the first time |
| 7 | `verify` | Looks up each game band on iTunes and confirms which artist is the right one by comparing albums (see [iTunes verification](#itunes-verification)). | ~20 h the first time (one call every 6 s) |
| 8 | `game` | Puts everything together in `game.json` and `previews.json`. | seconds |
| – | `discographies backfill` | Downloads the discography of every band (one page per band, ~5–6 days, resumable) into `scraper/discographies.jsonl`. | days (once) |
| 9 | `oracle` | Writes `oracle.json`: every band in columns (dictionary-encoded texts) plus the lineups of the game bands; and `albums/<k>.json`, every band's discography. | ~10 s |
| 10 | `bundle` | Builds `map/public`. | seconds |

Steps 1–3, 6 and 7 are only needed once. After that, `update` keeps the data current incrementally, every day on GitHub.

---

## Commands

Everything runs as `python -m metal_atlas <command>` from the repository root. It needs **Python 3.15** and `curl`, nothing else (standard library only); `data` also needs the GitHub CLI (`gh`). Run it without a command for the list.

The front end needs **Node 26**: `npm run build --prefix web` (compile `map/site/app.js`; with `CHEDDABOARDS_KEY` in the environment it includes the wall of fame, without it the game has none), `npm run watch --prefix web` (recompile on every change), `npm run check --prefix web` (format, types, lint, tests).

### Everyday use

| Command | Purpose |
|---|---|
| (nothing) | The data updates itself every day on GitHub (see [Automatic daily update](#automatic-daily-update)). |
| `python -m metal_atlas data pull` | Download the current data from the `data` release (do this before working locally). |
| `python -m metal_atlas data push` | Upload the local data to the release (only after updating it locally). |
| `python -m metal_atlas update` | Update the data **locally** with Metal Archives' changes since last time and rebuild. |
| `python -m metal_atlas update --dry-run` | See how many bands and reviews changed, without touching anything. |
| `python -m metal_atlas update --since 2026-11-01` | Update from a given date. |
| `python -m metal_atlas game` then `bundle` | Rebuild the game data and the publish folder (e.g. after verifying more bands). |
| `python -m metal_atlas bundle` | Rebuild only `map/public` (e.g. after editing `site/index.html`). |
| `git pull` then `git add -A && git commit -m "…" && git push` | Publish code changes (see [Publishing](#publishing-a-new-version)). |

### Full reference

| Command | Arguments | Notes |
|---|---|---|
| `scrape [job…]` | jobs: `status1`…`status6`, `location`, `themes`, `notes`, `year` (default: all) | `DELAY` env var (default 0.8 s between requests). Resumable. |
| `merge [output.json]` | dataset path (default: `~/metal_archives_bands.json`) | |
| `probe "<query>" …` | advanced-search parameters, e.g. `"status=1"` | Prints how many results a query returns and which columns. |
| `reviews` | | Resumable. Afterwards, `update` keeps the counts current. |
| `regions` | | Needs `map/geo_dl/` (see below). |
| `build` | | |
| `members [N=6000] [threads=3]` | | Skips bands already downloaded, so re-running only fetches the missing ones. |
| `verify [N=6000] [threads=2]` | `ITUNES_GAP` env var (seconds between iTunes calls, default 6) | Skips bands already verified. On a 403 from iTunes it pauses 15–30 min. |
| `game [--mixed]` | | Default: **verified bands only**. `--mixed`: unverified bands too, with live iTunes search. |
| `bundle` | | Needs `map/site/app.js` (`npm run build --prefix web`); fails with a hint otherwise. |
| `update [--dry-run] [--since YYYY-MM-DD]` | | See [Updating the data](#updating-the-data). |
| `data pull [--site] \| push \| pack` | `--site`: only the site data | See [Where the data lives](#where-the-data-lives). |

`METAL_ATLAS_DATASET` overrides the path of the master dataset. **`map/geo_dl/`** holds `admin1.geojson` (Natural Earth 10m, first-level administrative divisions), `cities1000.txt` and `admin1Codes.txt` (GeoNames); they come with `data pull`.

---

## Common tasks

### Automatic daily update

`.github/workflows/daily.yml` runs **every day at 05:17 UTC** on GitHub's servers (free for public repositories):

1. `python -m metal_atlas data pull`: downloads the data from the `data` release.
2. `python -m metal_atlas update`: new and changed bands, new reviews, iTunes verification of bands new to the game, and the rebuild (see [Updating the data](#updating-the-data)).
3. `python -m metal_atlas data push`: uploads the updated data back to the release.
4. Commits `map/update_state.json` with a message like *"Data update: changes up to 2026-11-24 05:52"*, so the repo history shows every update.
5. Publishes the site (it calls `pages.yml`).

A typical day takes 20–40 minutes: a few hundred changed bands, each a band page and a discography (~2 s each), plus the bands with upcoming releases not checked for a month. That is roughly 1,000–1,500 requests a day. If nothing changed, it stops after step 2.

- **Run it by hand:** the repo's **Actions** tab → *Daily update* → *Run workflow*, or `gh workflow run daily.yml`.
- **Follow it:** `gh run list --workflow daily.yml`, or `gh run watch`.
- **Failures:** GitHub e-mails the repo owner when a scheduled run fails. A run that fails uploads nothing, so the next one simply starts again from the last good state.
- **Change the time:** the `cron` line in `daily.yml` (UTC).
- **Pause it:** Actions tab → *Daily update* → *Disable workflow*.
- GitHub disables scheduled workflows in public repos after **60 days without activity**. The daily commit of `update_state.json` counts as activity, so this should only happen if Metal Archives goes 60 days without a single change. If it happens, re-enable it from the Actions tab.

### Where the data lives

The data is attached to the release tagged [`data`](https://github.com/MiguelSR/metal-atlas/releases/tag/data) as two files, replaced on every update (no history piles up):

| File | Contents | Size |
|---|---|---|
| `state.tar.gz` | what the steps need to update: the master dataset (unpacked to `~/metal_archives_bands.json`), review lists and counts, geography downloads, the scraper caches (lineups, discographies, iTunes verification) and every band's discography (`scraper/discographies.jsonl`) | ~68 MB |
| `site-data.tar.gz` | the site's generated JSON (`map/site/*.json`, `c/`, `r/`), which `pages.yml` deploys | ~17 MB |

```bash
python -m metal_atlas data pull          # download both and unpack them over the local files
python -m metal_atlas data pull --site   # only the site data (enough to preview the site locally)
python -m metal_atlas data push          # pack the local files and upload them
```

**The published master dataset leaves out band notes and contact e-mails** (the site uses neither; only whether a band has notes is kept, which the relevance score needs). A full local copy from 2026-11-23 is kept at `~/metal_archives_bands.full-2026-11-23.json`.

**GitHub is the source of truth for the data.** The daily job always starts from the release, so local data goes stale. To work locally: `data pull` first; if you update the data locally, `data push` afterwards, and don't do it while the daily job is running.

### Publishing a new version

Changes to the code or to `index.html`: commit and push. The daily job also commits, so pull first:

```bash
cd ~/metal-archives
git pull
git add -A && git commit -m "…" && git push
```

The pre-commit hook checks the code before the commit is made (see [Development](#development)). Then `pages.yml` downloads the site data from the release, runs `bundle` and publishes the result at https://miguelsr.js.org/metal-atlas/ in about a minute. Progress and errors: the repo's **Actions** tab, or `gh run list`.

### Updating the data

The daily job does this on its own. To do it locally (for example to test a change to the code):

```bash
cd ~/metal-archives
python -m metal_atlas data pull               # start from the latest data
python -m metal_atlas update --dry-run        # optional: see how much changed
nohup caffeinate -ims .venv/bin/python -m metal_atlas update > update.log 2>&1 &
tail -f update.log                            # follow progress; it ends with "done…"
python -m metal_atlas data push               # share the result (the site updates on the next push or daily run)
```

What `update` does:

1. **Finds what changed** by reading two Metal Archives lists, month by month and page by page (200 per page, newest first), until it reaches the date of the last update:
   - *What's new* (`archives/ajax-band-list/selection/YYYY-MM/by/created`)
   - *What's updated* (`…/by/modified`)
2. **Finds new reviews** in the monthly "latest reviews" list (`review/ajax-list-browse/by/date/selection/YYYY-MM`). A review is identified by its album id and the reviewer's user id (a user reviews an album only once), so the ones already counted (`review_keys.json`) are skipped. Only those ids, the band and the rating are kept: no review text or title. This updates the review count of **every** band, not just the changed ones.
3. **Downloads the band page** of each new or changed band (1 request), plus:
   - **new bands:** an exact-name search, the only place that lists their aliases (a.k.a.);
   - **game bands:** lineup, photo and logo (from the same page).
   - Bands changed only in the overlap day (see below) were downloaded by the previous run and are skipped.
   - Bands that return 404 (deleted from Metal Archives) are removed.
4. **Refreshes discographies** (`discographies.refresh`, at most 2 hours): the changed bands, the bands never downloaded, and the bands with upcoming releases not checked for 30 days. There is no rotation over every band (Metal Archives asked for fewer requests), so an album added to a band that doesn't otherwise change and was never announced as upcoming is missed.
5. **Saves** the master dataset (keeping the previous one as `~/metal_archives_bands.json.bak`) and `reviews_by_band.json`.
6. **Rebuilds:** `regions` → `build` → `members` and `verify` (only for bands new to the top 6,000) → `game` → `bundle`.
7. **Records** the date of the newest change in `update_state.json`.

**How it knows where to start:** `map/update_state.json` (`{"since": "YYYY-MM-DD HH:MM"}`, in Metal Archives server time, about 6 h behind Central European time).
- It **always** reads the lists from one day earlier, to be safe, but only downloads bands changed at or after the last update's newest change.
- **If the file does not exist**, it starts from 2026-11-20 (the full scrape was on 2026-11-21).
- **To force a date**, use `--since`.

Time: a little over 1 s per changed band (request + 0.8 s courtesy pause), plus a minute of rebuilding.

### Verifying more game bands on iTunes

The daily job already verifies bands that enter the top 6,000. To verify many at once (e.g. after raising the 6,000 limit in `game.LEVELS`), run it locally and push the data:

```bash
nohup caffeinate -ims .venv/bin/python -m metal_atlas verify > verify.log 2>&1 &
tail verify.log                                     # progress, and iTunes block warnings (403)
python -m metal_atlas game && python -m metal_atlas data push
```

### Changing texts, colors or behavior

The page structure and styles are in `map/site/index.html`; the behavior is in `web/src/` (TypeScript). To preview locally:

```bash
python -m metal_atlas data pull --site    # once: the site data
npm run build --prefix web                # or `npm run watch --prefix web` to rebuild on every change
python -m metal_atlas bundle
python -m http.server -d map/public       # http://localhost:8000
```

- **Texts:** `web/src/i18n.ts`, one function per language (`english`, `spanish`); the Spanish one must have every key (the type checker enforces it). Used through `t("key", …)`.
- **Colors:** CSS variables at the top of `index.html` (`--g-black`…); the genres that get one are in `web/src/map/colors.ts`.
- **Game levels:** `LEVELS` in `metal_atlas/game.py`; their names in `levels` in `i18n.ts`.

---

## Development

### Setup

```bash
cd ~/metal-archives
python3.15 -m venv .venv                       # Python 3.15 (brew install python@3.15)
.venv/bin/pip install -r requirements-dev.txt  # black, flake8, pytest, pre-commit
npm ci --prefix web                            # Node 26 (brew install node): TypeScript, esbuild, ESLint, Vitest…
.venv/bin/pre-commit install                   # run the checks before every commit
```

Activate the environment (`source .venv/bin/activate`) to use `python`, `pytest`… directly.

npm only runs the install scripts listed in `allowScripts` (`web/package.json`): esbuild's, which downloads its binary, is approved for its exact version. After upgrading esbuild: `npm install-scripts approve esbuild --prefix web`.

### Checks

| Tool | What | Settings |
|---|---|---|
| **black** | formatting | `pyproject.toml` (line length 120) |
| **flake8** | lint | `.flake8` (same line length; ignores the rules black contradicts) |
| **pytest** | tests in `tests/` | `pyproject.toml` |
| **Prettier** | front-end formatting | `web/.prettierrc.json` (line length 120) |
| **tsc** | type check (strict, `noUncheckedIndexedAccess`) | `web/tsconfig.json` |
| **ESLint** | front-end lint (typescript-eslint, strict + stylistic, type-aware) | `web/eslint.config.js` |
| **Vitest** | tests in `web/test/` | `web/vitest.config.ts` |
| pre-commit-hooks | trailing spaces, final newlines, YAML, files over 1 MB | `.pre-commit-config.yaml` |

They run **before every commit** (the pre-commit hook: a failing check stops the commit; black and Prettier fix formatting by themselves, so re-`git add` and commit again) and **on GitHub on every push** (`ci.yml`, the "Checks" workflow, which also builds the front end). By hand:

```bash
pre-commit run --all-files     # every check
pytest                         # Python tests
black metal_atlas tests        # format Python
npm run check --prefix web     # front end: prettier --check, tsc, eslint, vitest
npm run eval --prefix web -- [--set holdout|examples] [--verbose]   # score the Oracle's rules
npm run examples --prefix web  # regenerate the Oracle's example questions from map/site/oracle.json
npm run format --prefix web    # format the front end
```

**The compiled front end (`map/site/app.js`) is not committed**: generated code in git means huge diffs and a risk of publishing a stale build. It is compiled where it is needed: on every deploy (`pages.yml`), in CI, and locally with `npm run build --prefix web`.

### Tests

The tests never touch the network: Metal Archives pages are reproduced as trimmed fragments with the same structure (`tests/fixtures.py`), and HTTP calls are replaced by fakes. They cover the parsers (band pages, lineups, discographies, review and change lists), genre and location parsing, the relevance score, region placement, iTunes matching (namesakes, self-titled albums), track selection for the game, the update's date logic and the data release packing.

The front-end tests (`web/test/`, Vitest) cover the logic without the DOM: answer checking (typos, "the", accents), name masking, clue order, album clue and verdicts; counts under year and name filters; genre search; verified previews vs live iTunes search (namesakes, artists taken by verified bands) with a fake `fetch`; Metal Archives search links; clue HTML; the legend; translations (both languages complete); the Oracle's engine (filters, sorts, rankings, lineups, albums, album blocks) and `refine` rules, which `npm run eval` also scores on the evaluation questions. The views themselves (map, card, game screens) are checked in a headless browser (see `CLAUDE.md`).

### Code conventions

(`CLAUDE.md` adds the decisions behind the code, the owner's preferences and known pitfalls; keep it current.)

- **One module per step**, each with a `main(argv)`; `__main__.py` maps command names to modules.
- **Pure functions for the logic** (parsing, matching, scoring) and thin `main()` functions for input/output, so the logic is testable without files or network.
- **Paths only in `paths.py`**, Metal Archives specifics only in `metal_archives.py`, HTTP only in `net.py`.
- Output files are written atomically (`jsonio.write_json`), so an interrupted run never leaves half a file.
- **Front end:** pure logic in its own modules (`stats.ts`, `game/rules.ts`, `itunes.ts`, `search-links.ts`…) and views as classes that own one part of the page (`WorldMap`, `Card`, `Legend`, `BandSearch`, `PreviewPlayer`, `GameView`), wired in `main.ts`. Shared state lives in `AppState`. HTML is built with template strings and every value goes through `esc()`.

---

## Data formats

### `~/metal_archives_bands.json` (master dataset)

A list with one record per band:

```json
{"id": 84, "name": "Yngwie Malmsteen", "aka": "Rising Force, …", "aka_list": ["Rising Force", …],
 "url": "https://www.metal-archives.com/bands/Yngwie_Malmsteen/84",
 "genre": "Neoclassical Power Metal/Shred", "country": "Sweden",
 "location": "Stockholm (early); Miami, Florida, United States (later)",
 "status": "Active", "formed_in": 1978, "themes": "Society, War, …",
 "label": "Rising Force Records",            // "000INDIE000" = no label
 "notes": "…", "notes_truncated": true, "contact_emails": null}
```

### Site files (`site/`)

Compact (arrays instead of objects) to keep them small.

| File | Contents |
|---|---|
| `index.json` | `updated`: day of the newest change the data includes (`YYYY-MM-DD`, from `update_state.json`), shown in the credits line. `genres`: list of genres (by band count). `countries[]`: `{name, file, r (has regions), cc (Metal Archives country code), y: {year: [bands, active]}, g: {genre: {year: count}}}`. Enough for the map to compute colors and filters without loading any band. |
| `c/<n>.json` | Bands of one country: `labels` and `rows` = `[id, name, slug\|0, year, status, label idx, genre text, [genre idx], reviews, avg rating, [regions]]`, sorted by relevance. |
| `r/<n>.json` | Regions of one country: names, geometry (fills and borders) and the same genre × year summary per region. |
| `bands.json` | Global index for the band search and the game: parallel columns `n` (names), `y` (years), `a` (active), `g` (genres), `l` (country + regions), `id`, `s` (non-standard slugs). Sorted by relevance. |
| `oracle.json` | Parallel columns over every band, by relevance: `id`, `name`, `year`, `status`, `genre` / `location` / `themes` / `label` (indices into `dicts`), `g` (normalized genres), `country`, `reviews`, `rating`; `lineups` and `albums` keyed by row for the game bands. ~22 MB (~7 MB compressed), loaded only when the Oracle opens. See `metal_atlas/oracle.py`. |
| `albums/<k>.json` | Discographies in blocks of `albumBlock` (1,000) rows of `oracle.json`: `from` (first row) and `a`, one item per row: `[[album id, title, type, year], …]`, or 0 when the discography isn't known. ~32 MB in all (~12 MB compressed), so the page loads only the blocks of the bands a question is about (one band: one block, 35–520 KB compressed); a question over every band ("albums from 1990") loads them all. |
| `game.json` | `levels`: 5 lists of indices. `b`: rows `[id, name, slug, year, countries, members, lineup header, photo, logo, iTunes artist id, [albums], [[preview url, song, album, cover], …], location]`. Up to 5 songs per band, from different albums, with shortened URLs (`game` strips the common prefix, `index.html` puts it back). |

### Scraper caches

| File | Contents |
|---|---|
| `members/<id>.json` | `{h: lineup header, m: [[name, instrument]…], p: photo, lg: logo}` |
| `disco/<id>.json` | `[[album id, title, type, year], …]` |
| `itunes/<id>.json` | `{a: artist id, c: [matching album ids], n: [matching titles], t: [[preview, song, album, cover]…], v: 3}`. An empty `t` means the band was not found on iTunes. |

---

## How it works

### Genres

The Metal Archives genre is free text ("Crust Punk (early); Progressive Sludge/Groove Metal (later)"). `metal_atlas/genres.py` splits it into atomic genres:

- **splits** by era (`;`), commas and slashes;
- **removes** "(early)", "with … influences", etc.;
- **completes** loose fragments: "Sludge/Groove Metal" → "Sludge Metal" + "Groove Metal".

A band counts once for each of its genres, so per-genre totals overlap.

### Countries and regions

- **"International" bands** are assigned to the countries recognized in their location field.
- **Regions:** `metal_atlas/regions.py` looks up each band's location in the GeoNames city list and places the city's coordinates inside a Natural Earth regional polygon.
- **Grouped countries:** for some countries (United Kingdom, Spain, Italy, France…) Natural Earth has very small units, so they are grouped by region.

### Links to Metal Archives' search

The band counts in each card link to `metal-archives.com/search/advanced/searching/bands` with the card's filters: country code (`country[]`), years (`yearCreationFrom/To`), genre, band name, `status[]=1` for active bands and, in region cards, the region name as `location`.
- **Counts are close but not identical** (e.g. Spain from 1990: 4,494 on Metal Archives vs 4,606 here). Metal Archives matches genre and location as text, and the map also counts "International" bands under their countries.
- **Region names:** for grouped regions the page translates local names to the English ones Metal Archives uses ("Cataluña" → "Catalonia").
- **No region link** for the United Kingdom and Slovenia, whose regions are statistical areas that never appear in band locations.

### Relevance

Used to sort the lists and to build the game levels. Computed in `metal_atlas/build.py` (`Relevance`):

| Weight | Signal | Why |
|---|---|---|
| 55 % | number of Metal Archives reviews (log) | the best popularity signal available |
| 30 % | age in Metal Archives (low id = added early) | the first bands added (2002–2005) are mostly the classics |
| 10 % | label size (label's bands in the dataset) | bigger labels, better-known bands |
| 5 % | long notes | important bands are better documented |

### Audio previews

They come from the **iTunes Search API**: free, no key, and callable from the browser. Every song has a 30-second m4a at `audio-ssl.itunes.apple.com`. There are two ways to get one:

- **Stored preview** (verified bands): the audio URL is already in `game.json`, so the browser never calls the iTunes API. It is always the right band. The Network tab only shows an opaque URL, and the file carries no artist or title.
- **Map ▶ buttons** use `previews.json` (built by `game`, loaded on the first click), by band id:
  - **verified bands** (~5,100): their stored songs;
  - **no preview** for bands verified as not on iTunes, and for unverified bands whose name is shared with another Metal Archives band (about a quarter of all bands, e.g. the other two "Nevermore"): a search by name cannot tell them apart;
  - **live search** for the remaining unverified bands (unique names outside the top 6,000): the browser looks the artist up by name on iTunes, skipping the iTunes artists already linked to verified bands. A non-metal namesake on iTunes can still slip through.

**The game only uses verified bands** (5,099 of 6,000 as of 2026-11-23), so the right band always plays and the browser never calls the iTunes API during a game. The remaining ~900 are not on iTunes with a matching discography, almost always because they are not on Apple Music. `game --mixed` would add them with live search; it was dropped because it led to "No music" and namesakes.

### iTunes verification

`metal_atlas/verify.py` (`match_artist`) decides which of the iTunes artists with the same name is the Metal Archives band:

1. Downloads the Metal Archives discography.
2. Searches iTunes for every artist with exactly that name, metal/rock genres first, up to 12.
3. With one more call, fetches the songs of all those candidates.
4. The winner is the candidate with the most albums whose title matches the discography. Titles are normalized without "Remastered", "Deluxe", parentheses, etc. A self-titled album only counts if the year matches too (±1).
5. Keeps up to 12 songs, **only from the matching albums**. So when iTunes mixes two namesake bands on one artist page (it happened with Graveyard from Spain and from Sweden), only the right one plays.

---

## Limits and known issues

- **iTunes rate limiting is strict.** The documented limit is about 20 calls per minute per IP, but with sustained traffic it blocks earlier (HTTP 403) and the block lasts a while.
  - **It also affects your browser**, which shares the IP: while verifying, the map's ▶ may fail at home. Site visitors are not affected.
  - `verify` makes one call every 6 s and pauses 15–30 min on a 403.
  - If more speed were ever needed, the official route is the Apple Music API, which requires an Apple Developer account.
- **Live search (map ▶, unverified bands with a unique name):** an iTunes artist with the same name that is not the band may still play.
- **`game.json` is readable:** a curious player could look up the URL of the song that is playing. It was obfuscated once and the obfuscation was removed on purpose.
- **Duplicate reviews in the initial scrape:** the full review list has 137,809 rows but 135,553 distinct reviews (rows probably repeated while paginating). Some bands' review counts are inflated by about 1.6 %; the effect on relevance is minimal.
- **`update` does not detect:**
  - new aliases of bands that already existed (it only fetches them for new bands);
  - deleted reviews (it only adds new ones).
- **Metal Archives dates** use the Metal Archives server's time zone, which is why each update goes back one extra day.
- **The daily job depends on Metal Archives accepting requests from GitHub's servers.** It does today (checked on 2026-11-23), but Metal Archives sits behind Cloudflare, which could start challenging data-center IPs. The job would then fail (with an e-mail); the fallback is to update locally (`data pull`, `update`, `data push`).
- **Be polite:** every script that queries Metal Archives waits ~0.8 s between requests and retries with growing waits. Do not lower those delays.

---

**Data credits:** [Encyclopaedia Metallum](https://www.metal-archives.com) · [Natural Earth](https://www.naturalearthdata.com) · [GeoNames](https://www.geonames.org) (CC BY 4.0) · audio previews via Apple Music / iTunes Search API.

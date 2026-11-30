import { describe, expect, it } from "vitest";

import { translator } from "../src/i18n";
import { type OracleFile, OracleIndex, editDistance } from "../src/oracle/data";
import { describeQuery } from "../src/oracle/describe";
import { OracleEngine, needsAlbums, roleNeedle } from "../src/oracle/engine";
import { EXAMPLES } from "../src/oracle/examples";
import { pickRandom } from "../src/oracle/oracle-view";
import type { Query } from "../src/oracle/query";
import { type Vocabulary, countriesIn, ratingIn, refine, reviewsIn, yearsIn } from "../src/oracle/refine";
import { conceptsIn, themeOf } from "../src/oracle/themes";

/** Five bands, most relevant first. */
function oracleFile(): OracleFile {
  return {
    v: 1,
    genres: ["Black Metal", "Death Metal", "Thrash Metal"],
    countries: ["Norway", "Spain", "United States"],
    dicts: {
      genre: ["Black Metal", "Thrash Metal", "Death/Thrash Metal", "Melodic Death Metal"],
      location: ["Bergen, Vestland", "Murcia", "Bay Area, California", "Seville, Andalusia"],
      themes: ["Satanism, Darkness", "War, Death", "Tolkien, Fantasy, Christianity", "Anti-Christianity"],
      label: ["Nuclear Blast", "Century Media"],
    },
    id: [10, 20, 30, 40, 50],
    name: ["Darkthrone", "Slayer", "Muerte", "Slayer", "Ángeles"],
    slug: {},
    year: [1986, 1981, 1984, 1995, 0],
    status: [1, 3, 1, 1, 0],
    genre: [0, 1, 2, 3, 1],
    g: [[0], [2], [1, 2], [1], [2]],
    country: [[0], [2], [1], [1], [1]],
    location: [0, 2, 1, 3, -1],
    themes: [0, 1, 1, 2, 3],
    label: [1, 0, -1, 0, -1],
    reviews: [120, 300, 2, 4, 0],
    rating: [85, 80, 60, 95, 0],
    lineups: {
      "0": [
        "Current",
        [
          ["Fenriz", "Drums, Vocals"],
          ["Nocturno Culto", "Guitars, Bass, Vocals"],
        ],
      ],
      "1": [
        "Last known",
        [
          ["Tom Araya", "Bass, Vocals"],
          ["Kerry King", "Guitars"],
          ["Paul Bostaph", "Drums"],
        ],
      ],
    },
  };
}

const index = new OracleIndex(oracleFile());
index.setAlbums({
  v: 1,
  a: [
    0,
    [
      [1, "Show No Mercy", "Full-length", 1983],
      [2, "Haunting the Chapel", "EP", 1984],
      [3, "Reign in Blood", "Full-length", 1986],
    ],
    0,
    0,
    0,
  ],
});
const engine = new OracleEngine(index);
const run = (query: Query) => engine.run(query).answer;

describe("misspelt band names", () => {
  it("counts edits, swaps included, up to a maximum", () => {
    expect(editDistance("misty gray", "misty grey", 2)).toBe(1);
    expect(editDistance("slayre", "slayer", 2)).toBe(1);
    expect(editDistance("opth", "opeth", 1)).toBe(1);
    expect(editDistance("darkthrone", "slayer", 2)).toBe(3);
  });

  it("finds the closest band, the most relevant one on a tie", () => {
    const index = new OracleIndex(oracleFile());
    expect(index.closestBand("slayr")).toBe("Slayer");
    expect(index.closestBand("darktrone")).toBe("Darkthrone");
    expect(index.closestBand("dark")).toBeNull();
    expect(index.closestBand("sly")).toBeNull();
  });

  it("notes a band that doesn't exist instead of answering about every band", () => {
    const engine = new OracleEngine(new OracleIndex(oracleFile()));
    expect(engine.run({ intent: "bands", band: "Zzqxwv" })).toEqual({
      answer: { kind: "bands", total: 0, rows: [] },
      notes: [{ kind: "unknownBand", value: "Zzqxwv" }],
    });
  });
});

describe("engine", () => {
  it("filters by genre words, country (in Spanish too), years and status", () => {
    expect(run({ intent: "bands", genre: ["thrash"], country: "España" })).toEqual({
      kind: "bands",
      total: 2,
      rows: [2, 4],
    });
    expect(
      run({ intent: "count", genre: ["thrash"], formedFrom: 1980, formedTo: 1989, status: "Active" }),
    ).toMatchObject({
      total: 1,
    });
  });

  it("sorts by reviews, rating (enough reviews only) and age", () => {
    expect(run({ intent: "bands", sort: "reviews" })).toMatchObject({ rows: [1, 0, 3, 2, 4] });
    expect(run({ intent: "bands", sort: "rating" })).toMatchObject({ rows: [3, 0, 1] });
    expect(run({ intent: "bands", sort: "oldest", limit: 2 })).toMatchObject({ rows: [1, 2] });
  });

  it("ranks groups", () => {
    expect(run({ intent: "top", groupBy: "country" })).toEqual({
      kind: "top",
      total: 5,
      groups: [
        { key: "Spain", count: 3 },
        { key: "Norway", count: 1 },
        { key: "United States", count: 1 },
      ],
    });
    expect(run({ intent: "top", groupBy: "decade", genre: ["thrash"] })).toMatchObject({
      groups: [{ key: "1980s", count: 2 }],
    }); // without a year: no decade
  });

  it("answers lineups by role, and members' bands", () => {
    expect(roleNeedle("batería")).toBe("drum");
    expect(run({ intent: "lineup", band: "Slayer", role: "guitars" })).toEqual({
      kind: "lineup",
      lineups: [
        { row: 1, header: "Last known", members: [["Kerry King", "Guitars"]], all: oracleFile().lineups["1"]![1] },
      ],
      bandsWithoutData: 1, // the Spanish Slayer
    });
    expect(run({ intent: "bands", member: "fenriz" })).toMatchObject({ rows: [0] });
  });

  it("answers discographies and album titles", () => {
    expect(run({ intent: "albums", band: "Slayer", albumType: "Full-length", sort: "newest", limit: 1 })).toMatchObject(
      {
        albums: [{ row: 1, album: [3, "Reign in Blood", "Full-length", 1986] }],
      },
    );
    expect(run({ intent: "albums", album: "reign in blood" })).toMatchObject({ total: 1, bandsWithoutData: 4 });
    // "the second album": oldest first, skipping one
    expect(run({ intent: "albums", band: "Slayer", sort: "oldest", limit: 1, offset: 1 })).toMatchObject({
      total: 3,
      albums: [{ album: [2, "Haunting the Chapel", "EP", 1984] }],
    });
  });

  it("reads which album of a band is asked for", () => {
    const read = (q: string) => refine(q, vocab);
    expect(read("¿Cuál es el segundo disco de Slayer?")).toMatchObject({ sort: "oldest", limit: 1, offset: 1 });
    expect(read("Slayer's third album")).toMatchObject({ sort: "oldest", offset: 2 });
    expect(read("4º disco de Slayer")).toMatchObject({ offset: 3 });
    expect(read("disco número 2 de Slayer")).toMatchObject({ offset: 1 });
    expect(read("penúltimo disco de Slayer")).toMatchObject({ sort: "newest", limit: 1, offset: 1 });
    expect(read("primer disco de Slayer").offset).toBeUndefined();
    expect(read("último disco de Slayer")).toMatchObject({ sort: "newest", limit: 1 });
  });

  it("counts heavy and rock as kindred to doom", () => {
    const file = oracleFile();
    file.genres = ["Heavy Metal", "Doom Metal", "Doom Rock", "Death Metal", "Stoner Rock"];
    file.dicts.genre = ["Heavy/Doom Metal", "Doom Rock", "Doom/Death Metal", "Doom Metal/Stoner Rock", "Heavy Metal"];
    file.genre = [0, 1, 2, 3, 4];
    file.g = [[0, 1], [2], [1, 3], [1, 4], [0]];
    const doom = new OracleEngine(new OracleIndex(file)).run({ intent: "bands", genre: ["doom"], pureGenre: true });
    expect(doom.answer).toMatchObject({ rows: [0, 1] });
  });

  it("finds unsigned bands and band names", () => {
    expect(run({ intent: "bands", unsigned: true })).toMatchObject({ rows: [2, 4] });
    expect(run({ intent: "count", name: "slayer", nameMatch: "exact" })).toMatchObject({ total: 2 });
    expect(run({ intent: "count", name: "Sla", nameMatch: "prefix" })).toMatchObject({ total: 2 });
    expect(run({ intent: "bands", name: "ngel", nameMatch: "contains" })).toMatchObject({ rows: [4] });
    expect(run({ intent: "bands", name: "throne", nameMatch: "suffix" })).toMatchObject({ rows: [0] });
  });

  it("filters by review counts and ratings, and sorts from the low end", () => {
    expect(run({ intent: "bands", reviewsMin: 3, reviewsMax: 200 })).toMatchObject({ rows: [0, 3] });
    expect(run({ intent: "bands", reviewsMax: 0 })).toMatchObject({ rows: [4] });
    expect(run({ intent: "bands", ratingMin: 82 })).toMatchObject({ rows: [0, 3] });
    expect(run({ intent: "bands", sort: "lowestRating" })).toMatchObject({ rows: [1, 0, 3] });
    expect(run({ intent: "bands", sort: "fewestReviews" })).toMatchObject({ rows: [2, 3, 0, 1] });
  });

  it("ranks lyrical themes term by term", () => {
    expect(run({ intent: "top", groupBy: "theme", limit: 3 })).toMatchObject({
      groups: [
        { key: "War", count: 2 },
        { key: "Death", count: 2 },
        { key: "Satanism", count: 1 },
      ],
    });
  });

  it("keeps only bands of a pure genre when asked", () => {
    expect(run({ intent: "bands", genre: ["death"] })).toMatchObject({ rows: [2, 3] });
    expect(run({ intent: "bands", genre: ["death"], pureGenre: true })).toMatchObject({ rows: [3] });
  });

  it("tells themes from their anti- versions", () => {
    expect(run({ intent: "bands", themes: ["christian"] })).toMatchObject({ rows: [3] });
    expect(run({ intent: "bands", themes: ["anti-christian"] })).toMatchObject({ rows: [4] });
  });

  it("knows which queries need the discographies", () => {
    expect(needsAlbums({ intent: "albums", band: "Slayer" })).toBe(true);
    expect(needsAlbums({ intent: "bands", albumType: "EP" })).toBe(true);
    expect(needsAlbums({ intent: "bands", genre: ["doom"] })).toBe(false);
  });

  it("searches an unknown country as a place", () => {
    const result = engine.run({ intent: "bands", country: "Andalusia" });
    expect(result.answer).toMatchObject({ rows: [3] });
    expect(result.notes).toEqual([{ kind: "countryAsLocation", value: "Andalusia" }]);
  });
});

/** A vocabulary like the real one, for a few names. */
const COUNTRIES: Record<string, string> = {
  spain: "Spain",
  espana: "Spain",
  japan: "Japan",
  japon: "Japan",
  "estados unidos": "United States",
  grecia: "Greece",
  alemania: "Germany",
  "reino unido": "United Kingdom",
};
const vocab: Vocabulary = {
  isBand: (n) => ["judas priest", "iron maiden", "ghost", "opeth", "bathory", "master", "death", "slayer"].includes(n),
  isLabel: (n) => n === "nuclear blast",
  country: (n) => COUNTRIES[n] ?? null,
};
const fuzzy: Vocabulary = {
  ...vocab,
  closestBand: (n) => ({ "misty gray": "Misty Grey", "black sabath": "Black Sabbath" })[n] ?? null,
  isBand: (n) => vocab.isBand(n) || ["misty grey", "black sabbath", "black"].includes(n),
};
const rules = (question: string): Query => refine(question, vocab);

describe("refine: the question's own cues", () => {
  it("reads a misspelt band name as the closest band, or keeps it when none is close (owner's report)", () => {
    expect(refine("¿Cuál es el primer disco de Misty Gray?", fuzzy)).toMatchObject({
      intent: "albums",
      band: "Misty Grey",
      sort: "oldest",
    });
    // the misspelt full name beats "Black", a band inside it, and "black" isn't a genre there
    const sabbath = refine("Primer disco de Black Sabath", fuzzy);
    expect(sabbath.band).toBe("Black Sabbath");
    expect(sabbath.genre).toBeUndefined();
    expect(refine("Discos de Zzqxwv Blorp", fuzzy).band).toBe("Zzqxwv Blorp");
    expect(refine("Primer disco de doom de España", fuzzy).band).toBeUndefined();
  });

  it("reads names containing a word, film noir and lowercase places (owner's reports)", () => {
    expect(rules("Bandas que tengan la palabra witch en el nombre")).toMatchObject({
      name: "witch",
      nameMatch: "contains",
    });
    expect(rules("bands with Witch in their name")).toMatchObject({ name: "Witch", nameMatch: "contains" });
    expect(rules("Bandas que hablen de cine negro").themes).toEqual(["film noir"]);
    const places: Vocabulary = { ...vocab, place: (n) => ({ motril: "Motril", murcia: "Murcia" })[n] ?? null };
    expect(refine("bandas de motril", places).location).toBe("Motril");
    // album questions: "bandas de X" is where the bands are from, and only known places count
    const albums = refine("discos de bandas de Motril", places);
    expect(albums).toMatchObject({ intent: "albums", location: "Motril" });
    expect(albums.band).toBeUndefined();
    expect(refine("Primer disco de Zzqxwv Blorp", places)).toMatchObject({ band: "Zzqxwv Blorp" });
    expect(refine("bandas de culto", places).location).toBeUndefined();
  });

  it("reads band names in lowercase, and an unknown one as a band rather than every band", () => {
    expect(rules("primer disco de bathory")).toMatchObject({ intent: "albums", band: "bathory", sort: "oldest" });
    expect(rules("quién canta en iron maiden").band).toBe("iron maiden");
    expect(refine("primer disco de misty gray", fuzzy).band).toBe("Misty Grey");
    expect(rules("primer disco de zzqxwv blorp").band).toBe("zzqxwv blorp");
    expect(rules("primer disco de doom")).toMatchObject({ genre: ["doom"] });
    expect(rules("primer disco de doom").band).toBeUndefined();
    expect(rules("discos de thrash de 1986").band).toBeUndefined();
    expect(rules("primer disco").band).toBeUndefined();
  });

  it("reads years, decades and ranges", () => {
    expect(yearsIn("formadas en los 80")).toEqual({ from: 1980, to: 1989 });
    expect(yearsIn("formed in the 2000s")).toEqual({ from: 2000, to: 2009 });
    expect(yearsIn("despues de 2010")).toEqual({ from: 2011 });
    expect(yearsIn("antes de 1990")).toEqual({ to: 1989 });
    expect(yearsIn("entre 1985 y 1990")).toEqual({ from: 1985, to: 1990 });
    expect(yearsIn("las 20 bandas mas antiguas")).toBeNull();
  });

  it("finds countries by name or nationality", () => {
    expect(countriesIn("bandas finlandesas de japon", vocab)).toEqual(["Japan", "Finland"]);
    expect(countriesIn("tell us about it", vocab)).toEqual([]);
  });

  it("finds theme concepts in any language", () => {
    expect(themeOf("satánica")).toBe("satan");
    expect(themeOf("guerra")).toBe("war");
    expect(themeOf("Lovecraft")).toBe("lovecraft");
    expect(themeOf("cristianismo")).toBe("christian");
    expect(themeOf("Christianity")).toBe("christian");
    expect(themeOf("anticristianismo")).toBe("anti-christian");
    expect(themeOf("mar")).toBe("sea");
    expect(themeOf("marte")).toBe("marte");
    expect(conceptsIn("que hablen de mitología eslava")).toEqual(["myth", "slav"]);
    expect(conceptsIn("sobre la ciencia ficción y el espacio exterior")).toEqual(["science fiction", "space"]);
    expect(conceptsIn("about serial killers")).toEqual(["serial kill"]);
  });

  it("reads lists, counts and rankings", () => {
    expect(rules("Bandas de thrash de Murcia formadas en los 80 que sigan activas")).toEqual({
      intent: "bands",
      location: "Murcia",
      genre: ["thrash"],
      formedFrom: 1980,
      formedTo: 1989,
      status: "Active",
    });
    expect(rules("¿Cuántas bandas de metal hay en España?")).toEqual({ intent: "count", country: "Spain" });
    expect(rules("¿Qué ciudades de Estados Unidos tienen más bandas de death metal?")).toEqual({
      intent: "top",
      groupBy: "location",
      country: "United States",
      genre: ["death"],
    });
    expect(rules("Las 20 bandas más antiguas de Japón")).toEqual({
      intent: "bands",
      country: "Japan",
      sort: "oldest",
      limit: 20,
    });
  });

  it("reads lineups, members and albums", () => {
    expect(rules("¿Quién toca el bajo en Judas Priest?")).toEqual({
      intent: "lineup",
      band: "Judas Priest",
      role: "bass",
    });
    expect(rules("who's the bassist of Judas Priest")).toEqual({
      intent: "lineup",
      band: "Judas Priest",
      role: "bass",
    });
    expect(rules("el guitarrista de Slayer")).toEqual({ intent: "lineup", band: "Slayer", role: "guitars" });
    expect(rules("¿En qué grupos está Dave Lombardo?")).toEqual({ intent: "bands", member: "Dave Lombardo" });
    expect(rules("Último disco de Opeth")).toEqual({
      intent: "albums",
      band: "Opeth",
      sort: "newest",
      limit: 1,
      albumType: "Full-length",
    });
    expect(rules("¿De quién es el disco Master of Puppets?")).toEqual({ intent: "albums", album: "Master of Puppets" });
    expect(rules("Discos de Iron Maiden de los 80")).toMatchObject({
      band: "Iron Maiden",
      releasedFrom: 1980,
      releasedTo: 1989,
    });
  });

  it("reads 'pure' genres", () => {
    expect(rules("primer grupo de puro doom")).toEqual({
      intent: "bands",
      genre: ["doom"],
      pureGenre: true,
      sort: "oldest",
    });
    expect(rules("Primer grupo de doom metal sin mezclar con otros géneros en España")).toEqual({
      intent: "bands",
      country: "Spain",
      genre: ["doom"],
      pureGenre: true,
      sort: "oldest",
    });
    expect(rules("bands that play only thrash")).toEqual({ intent: "bands", genre: ["thrash"], pureGenre: true });
    expect(rules("Primer grupo de doom metal en España")).not.toHaveProperty("pureGenre");
    expect(rules("Las bandas de gothic metal puro más antiguas de Países Bajos").intent).toBe("bands");
  });

  it("reads unsigned bands and band names (owner's reports)", () => {
    expect(rules("¿Banda sin sello con más reseñas?")).toEqual({ intent: "bands", unsigned: true, sort: "reviews" });
    expect(rules("Banda que no tenga sello con más reseñas")).toEqual({
      intent: "bands",
      unsigned: true,
      sort: "reviews",
    });
    expect(rules("unsigned thrash bands from Japan")).toEqual({
      intent: "bands",
      unsigned: true,
      country: "Japan",
      genre: ["thrash"],
    });
    expect(rules("¿Hay algún grupo que se llame Slayer?")).toEqual({
      intent: "bands",
      name: "Slayer",
      nameMatch: "exact",
    });
    expect(rules("¿Cuántas bandas hay que se llamen exactamente Killer?")).toEqual({
      intent: "count",
      name: "Killer",
      nameMatch: "exact",
    });
    expect(rules("¿Cuántas bandas hay cuyo nombre empiece por Killer?")).toEqual({
      intent: "count",
      name: "Killer",
      nameMatch: "prefix",
    });
    expect(rules("Bandas cuyo nombre contenga Death de España")).toEqual({
      intent: "bands",
      name: "Death",
      nameMatch: "contains",
      country: "Spain",
    });
    expect(rules("bands whose name ends with 'Hate'")).toEqual({ intent: "bands", name: "Hate", nameMatch: "suffix" });
    expect(rules("¿Qué país tiene más bandas que se llamen Death?")).toEqual({
      intent: "top",
      groupBy: "country",
      name: "Death",
      nameMatch: "exact",
    });
  });

  it("reads review counts, ratings and low-end sorts (owner's reports)", () => {
    expect(rules("Bandas de heavy metal de Reino Unido que tengan entre 5 y 10 reseñas?")).toEqual({
      intent: "bands",
      country: "United Kingdom",
      genre: ["heavy"],
      reviewsMin: 5,
      reviewsMax: 10,
    });
    expect(rules("Bandas de heavy metal de reino unido con valoración media más baja?")).toEqual({
      intent: "bands",
      country: "United Kingdom",
      genre: ["heavy"],
      sort: "lowestRating",
    });
    expect(rules("Banda de doom metal con menos reseñas?")).toEqual({
      intent: "bands",
      genre: ["doom"],
      sort: "fewestReviews",
    });
    expect(reviewsIn("con mas de 20 resenas")).toEqual({ min: 21 });
    expect(reviewsIn("que no tienen resenas")).toEqual({ max: 0 });
    expect(reviewsIn("with at least 3 reviews")).toEqual({ min: 3 });
    expect(reviewsIn("con una resena")).toEqual({ min: 1, max: 1 });
    expect(ratingIn("con una valoracion media superior al 90%")).toEqual({ min: 90 });
    expect(ratingIn("rated below 40%")).toEqual({ max: 40 });
    expect(ratingIn("las 20 bandas mas antiguas")).toBeNull();
    expect(rules("Bandas de thrash con más de 2000 reseñas")).toEqual({
      intent: "bands",
      genre: ["thrash"],
      reviewsMin: 2001,
    });
  });

  it("ranks lyrical themes, spots lyric lines, reads 'después del 2000' (owner's reports)", () => {
    expect(rules("¿Cuál era la temática más habitual en las bandas de doom metal formadas en los años 80?")).toEqual({
      intent: "top",
      groupBy: "theme",
      genre: ["doom"],
      formedFrom: 1980,
      formedTo: 1989,
    });
    expect(rules("What are the most common themes in Japanese black metal?")).toEqual({
      intent: "top",
      groupBy: "theme",
      country: "Japan",
      genre: ["black"],
    });
    expect(rules('De quién es la letra "power and dominion are taken by the will"?')).toEqual({
      intent: "unsupported",
      missing: "lyrics",
    });
    expect(rules("Which band sings 'we are the children of the night'?").missing).toBe("lyrics");
    expect(rules("¿Bandas de power metal formadas después del 2000 que hablen de dragoneS?¿")).toEqual({
      intent: "bands",
      themes: ["dragon"],
      genre: ["power"],
      formedFrom: 2001,
    });
    expect(yearsIn("a partir del ano 1995")).toEqual({ from: 1995 });
    expect(yearsIn("antes del 1990")).toEqual({ to: 1989 });
    expect(rules("Bandas de doom con temática satánica más reseñadas")).toMatchObject({
      themes: ["satan"],
      sort: "reviews",
    });
  });

  it("knows what the data can't answer", () => {
    expect(rules("¿Cuál fue el tercer guitarrista de Manowar?").missing).toBe("past_members");
    expect(rules("¿Qué grupo dice más veces 'apple' en sus letras?").missing).toBe("lyrics");
    expect(rules("Bandas parecidas a Emperor").missing).toBe("similar");
    expect(rules("¿Qué canción de Slayer es la más larga?").missing).toBe("tracks");
    expect(rules("Bandas cuyas letras traten sobre Lovecraft")).toEqual({ intent: "bands", themes: ["lovecraft"] });
    expect(rules("Bandas que hablen de Tolkien")).toEqual({ intent: "bands", themes: ["tolkien"] });
    expect(rules("¿Cuál fue el grupo que habló de cristianismo que se formó antes?")).toEqual({
      intent: "bands",
      themes: ["christian"],
      sort: "oldest",
    });
    expect(rules("¿Cuál fue el primer grupo de doom metal que habló de cristianismo?")).toEqual({
      intent: "bands",
      themes: ["christian"],
      genre: ["doom"],
      sort: "oldest",
    });
    expect(rules("¿Quién es el cantante de Iron Maiden?")).toEqual({
      intent: "lineup",
      band: "Iron Maiden",
      role: "vocals",
    });
  });
});

describe("refine: one band's facts", () => {
  // owner's report, 2026-11-30: "Where's the band Elessvr from?" was unsupported; the band card answers it
  const facts: Vocabulary = {
    ...fuzzy,
    isBand: (n) => fuzzy.isBand(n) || ["elessvr", "metal church", "children of bodom"].includes(n),
    closestBand: (n) => (n === "elesvr" ? "Elessvr" : (fuzzy.closestBand?.(n) ?? null)),
  };
  const read = (question: string): Query => refine(question, facts);

  it("reads where a band is from, its genre, when it was formed", () => {
    expect(read("Where's the band Elessvr from?")).toEqual({ intent: "bands", band: "Elessvr" });
    expect(read("¿De dónde es la banda Iron Maiden?")).toEqual({ intent: "bands", band: "Iron Maiden" });
    expect(read("What genre is Opeth?")).toEqual({ intent: "bands", band: "Opeth" });
    expect(read("¿Cuándo se formó Bathory?")).toEqual({ intent: "bands", band: "Bathory" });
    expect(read("where is children of bodom from")).toEqual({ intent: "bands", band: "children of bodom" });
  });

  it("keeps stripped words that belong to the name, and reads misspelt or unknown names", () => {
    expect(read("Where is Metal Church from?")).toEqual({ intent: "bands", band: "Metal Church" });
    expect(read("Where's Elesvr from?")).toEqual({ intent: "bands", band: "Elessvr" });
    expect(read("¿De dónde es Zzqxwv?")).toEqual({ intent: "bands", band: "Zzqxwv" });
  });

  it("reads a question that is only a capitalized band name, but not a genre, a country or many bands", () => {
    expect(read("Elessvr")).toEqual({ intent: "bands", band: "Elessvr" });
    expect(read("Death")).toEqual({ intent: "bands", genre: ["death"] });
    expect(read("¿De dónde son las bandas de Nuclear Blast?")).not.toHaveProperty("band");
    expect(read("who is the drummer of Slayer")).toMatchObject({ intent: "lineup", band: "Slayer" });
  });
});

describe("refine: places, rankings and limits", () => {
  it("reads only what the question says", () => {
    expect(rules("Bandas de thrash de Murcia")).toEqual({
      intent: "bands",
      location: "Murcia",
      genre: ["thrash"],
    });
    expect(rules("Las 5 bandas mejor valoradas de Grecia")).toEqual({
      intent: "bands",
      country: "Greece",
      sort: "rating",
      limit: 5,
    });
  });

  it("answers 'can't' when it reads nothing", () => {
    expect(rules("¿Cuál es el sentido de la vida?")).toEqual({ intent: "unsupported", missing: "other" });
  });

  it("translates places and themes, and finds labels", () => {
    expect(rules("Bandas que cantan sobre la guerra")).toEqual({ intent: "bands", themes: ["war"] });
    expect(rules("Bandas de Sevilla")).toMatchObject({ location: "Seville" });
    expect(rules("Bandas de Nuclear Blast de Alemania")).toEqual({
      intent: "bands",
      label: "Nuclear Blast",
      country: "Germany",
    });
  });
});

describe("describeQuery", () => {
  it("lists what was understood in the viewer's language", () => {
    const t = translator("es", String);
    const chips = describeQuery(
      {
        intent: "top",
        groupBy: "label",
        genre: ["death"],
        country: "Sweden",
        status: "Active",
        formedFrom: 1990,
        formedTo: 1999,
        limit: 5,
      },
      t,
      (c) => (c === "Sweden" ? "Suecia" : c),
    );
    expect(chips).toEqual([
      "ranking",
      "por sello",
      "género: death",
      "país: Suecia",
      "Activa",
      "formadas 1990–1999",
      "top 5",
    ]);
  });
});

describe("example questions", () => {
  it("has hundreds per language, all different", () => {
    for (const list of Object.values(EXAMPLES)) {
      expect(list.length).toBeGreaterThanOrEqual(300);
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it("picks different ones at random", () => {
    const picked = pickRandom(["a", "b", "c", "d"], 3, () => 0.5);
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
    expect(pickRandom(["a"], 8)).toEqual(["a"]);
  });
});

describe("album blocks", () => {
  it("loads only the blocks of the bands a question is about", () => {
    const blocked = new OracleIndex({ ...oracleFile(), albumBlock: 2 });
    const blockedEngine = new OracleEngine(blocked);
    const rows = blockedEngine.albumCandidates({ intent: "albums", band: "Slayer", albumType: "EP" });
    expect(rows.length).toBeLessThan(blocked.size); // only the Slayers, whatever their albums
    expect(blocked.missingAlbumBlocks(rows)).toEqual([...new Set(rows.map((row) => Math.floor(row / 2)))]);
    expect(blocked.missingAlbumBlocks([0, 1, 4])).toEqual([0, 2]);
    blocked.setAlbums({ v: 1, from: 0, a: [0, [[2, "Haunting the Chapel", "EP", 1984]]] });
    expect(blocked.missingAlbumBlocks([0, 1, 4])).toEqual([2]);
    expect(blocked.albums(1)).toHaveLength(1);
    expect(blocked.albums(0)).toBeUndefined();
  });
});

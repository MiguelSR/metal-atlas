/**
 * Reads a question into a query with rules: explicit cues (years, status, sort, counts, rankings, lineups, albums,
 * what the data can't answer) and names the data knows (bands, labels, places, genres, theme concepts).
 *
 * No language model: Metal Archives doesn't allow its data to be used with AI (its webmaster, 2026-11-28), and the
 * in-browser models added nothing measurable over these rules anyway.
 */

import { fold } from "../format";
import type { AlbumType, Group, Missing, NameMatch, Query, Sort, Status } from "./query";
import { conceptsIn, themeOf } from "./themes";
import { PLACE_NAMES } from "./vocab";

const PLACES: Record<string, string> = { ...PLACE_NAMES, "bay area": "Bay Area" };

/** What the rules need to know about the data. Names are folded (see `fold`). */
export interface Vocabulary {
  isBand(name: string): boolean;
  /** A town or region of the bands' locations, as Metal Archives writes it, from a folded name; or null. */
  place?(name: string): string | null;
  /** The band whose name is closest to a misspelt one, or null. */
  closestBand?(name: string): string | null;
  isLabel(name: string): boolean;
  /** The Metal Archives name of a country named in English, Spanish or a common alias; null if it isn't one. */
  country(name: string): string | null;
}

/** Genre words worth filtering on, with Spanish spellings mapped to the English Metal Archives uses. */
const GENRE_WORDS = new Set(
  (
    "death black thrash doom heavy power speed folk melodic progressive gothic sludge stoner grindcore grind groove " +
    "symphonic industrial metalcore deathcore hardcore crust punk crossover technical atmospheric experimental brutal " +
    "blackened ambient drone funeral viking pagan epic depressive neoclassical djent goregrind avant-garde nu-metal " +
    "post-metal post-black shoegaze powerviolence mathcore slam noise dungeon synth medieval southern raw"
  ).split(" "),
);
const GENRE_SYNONYMS: Record<string, string> = {
  melodico: "melodic",
  progresivo: "progressive",
  gotico: "gothic",
  sinfonico: "symphonic",
  tecnico: "technical",
  atmosferico: "atmospheric",
  experimental: "experimental",
  epico: "epic",
  vikingo: "viking",
  pagano: "pagan",
  depresivo: "depressive",
  neoclasico: "neoclassical",
  progressive: "progressive",
  prog: "progressive",
  grind: "grind",
};

/** Adjectives of nationality (folded stems, matched at the start of a word) -> Metal Archives country. */
const DEMONYMS: [stem: string, country: string][] = [
  ["espanol", "Spain"],
  ["spanish", "Spain"],
  ["suec", "Sweden"],
  ["swedish", "Sweden"],
  ["finland", "Finland"],
  ["finnish", "Finland"],
  ["norueg", "Norway"],
  ["norwegian", "Norway"],
  ["aleman", "Germany"],
  ["german", "Germany"],
  ["estadounidense", "United States"],
  ["american", "United States"],
  ["norteamerican", "United States"],
  ["britanic", "United Kingdom"],
  ["british", "United Kingdom"],
  ["ingles", "United Kingdom"],
  ["english", "United Kingdom"],
  ["escoces", "United Kingdom"],
  ["scottish", "United Kingdom"],
  ["japones", "Japan"],
  ["japanese", "Japan"],
  ["brasilen", "Brazil"],
  ["brazilian", "Brazil"],
  ["frances", "France"],
  ["french", "France"],
  ["italian", "Italy"],
  ["grieg", "Greece"],
  ["greek", "Greece"],
  ["polac", "Poland"],
  ["polish", "Poland"],
  ["mexican", "Mexico"],
  ["argentin", "Argentina"],
  ["chilen", "Chile"],
  ["chilean", "Chile"],
  ["colombian", "Colombia"],
  ["canadiense", "Canada"],
  ["canadian", "Canada"],
  ["australian", "Australia"],
  ["holandes", "Netherlands"],
  ["neerlandes", "Netherlands"],
  ["dutch", "Netherlands"],
  ["belga", "Belgium"],
  ["belgian", "Belgium"],
  ["suiz", "Switzerland"],
  ["swiss", "Switzerland"],
  ["austriac", "Austria"],
  ["austrian", "Austria"],
  ["portugues", "Portugal"],
  ["portuguese", "Portugal"],
  ["checo", "Czechia"],
  ["checa", "Czechia"],
  ["czech", "Czechia"],
  ["danes", "Denmark"],
  ["danish", "Denmark"],
  ["islandes", "Iceland"],
  ["icelandic", "Iceland"],
  ["peruan", "Peru"],
  ["peruvian", "Peru"],
  ["ucranian", "Ukraine"],
  ["ukrainian", "Ukraine"],
  ["irlandes", "Ireland"],
  ["irish", "Ireland"],
  ["hungar", "Hungary"],
  ["turco", "Türkiye"],
  ["turca", "Türkiye"],
  ["turkish", "Türkiye"],
  ["indonesi", "Indonesia"],
  ["russian", "Russia"],
];
const RUSSIAN = new Set(["ruso", "rusa", "rusos", "rusas"]);

const ROLES: [RegExp, string][] = [
  [/\b(canta|cantan|cantante|vocalista|voz|sings?|singer|vocals?|vocalist)\b/, "vocals"],
  [/\b(guitarra|guitarrista|guitarras|guitars?|guitarist)\b/, "guitars"],
  [/\b(bajo|bajista|bass|bassist)\b/, "bass"],
  [/\b(bateria|baterista|bateras?|drums?|drummer)\b/, "drums"],
  [/\b(teclados?|teclista|keyboards?|keyboardist)\b/, "keyboards"],
];

/** Words that start questions or name things generically: never the start of a band, label or album name. */
const NOT_A_NAME = new Set(
  (
    "bandas grupos banda grupo discos disco discografia miembros integrantes eps ep demos album albumes que quien " +
    "cual cuales cuantas cuantos como donde los las el la de del en y bands band albums album members who what " +
    "which how of in and lineup ultimo primer mejores mejor"
  ).split(" "),
);
const CONNECTORS = new Set(["of", "the", "in", "and", "de", "del", "la", "el", "los", "las", "y", "a", "to", "n'"]);

const UNSUPPORTED: [RegExp, Missing][] = [
  [
    /(dice|dicen|says?|palabra|words?)\b.*\b(letras?|lyrics)|\b(letras?|lyrics)\b.*\b(dice|dicen|says?|palabra|words?|mas veces|most times)/,
    "lyrics",
  ],
  [
    /parecid|similar|suenan? como|sounds? like|\bfans de\b|\bfans of\b|escuchan|listen to|recomiend|recommend/,
    "similar",
  ],
  [/portada|caratula|cover art|artwork|album cover/, "covers"],
  [/\bcancion|\bsongs?\b|\btracks?\b|\bduracion\b/, "tracks"],
  [
    /\b(primer|primera|segundo|segunda|tercer|tercera|cuarto|first|second|third|fourth|former|antiguos?|ex|previous|anterior(es)?|original(es)?)\b.{0,12}\b(guitarr\w*|bajista|bateria|batera|baterista|cantante|vocalista|teclista|miembros?|integrantes?|guitarists?|bassists?|drummers?|singers?|vocalists?|members?|lineup|formacion)/,
    "past_members",
  ],
];

const GROUP_WORDS: [RegExp, Group][] = [
  [/^(pais|paises|countr\w*|nacion\w*)$/, "country"],
  [/^(ciudad\w*|cit(y|ies)|region\w*|estados?|states?|provincias?|zonas?)$/, "location"],
  [/^(sellos?|labels?|discograficas?)$/, "label"],
  [/^(generos?|genres?|estilos?|styles?)$/, "genre"],
  [/^(anos?|years?)$/, "year"],
  [/^(decadas?|decades?)$/, "decade"],
];

const SORTS: [RegExp, Sort][] = [
  // the low ends first: "valoración más baja" must not be read as "best rated"
  [
    /\bpeor|\bworst\b|lowest[- ]rated|lowest (?:average )?(?:rating|score)|(?:valoracion|nota|puntuacion)(?: media)? mas baja|menor (?:valoracion|nota|puntuacion)|peor valorad|mas baja valoracion/,
    "lowestRating",
  ],
  [/menos rese|fewest reviews|least reviewed|less reviews|fewer reviews|menor numero de rese/, "fewestReviews"],
  [
    /mas antigu|oldest|earliest|veteran|pioner|pioneer|se form\w* (antes|primero)|formad[oa]s? (antes|primero)|\bprimer[oa]? (grupo|banda)|\bfirst band|formed first/,
    "oldest",
  ],
  [/mas (nuev|recient|joven)|newest|youngest|latest|\bultim|most recent|\blast\b/, "newest"],
  [
    /\bmejor|\bbest\b|top rated|highest[- ]rated|highest (?:average )?(?:rating|score)|valorad|puntuad|(?:valoracion|nota|puntuacion)(?: media)? mas alta/,
    "rating",
  ],
  [/mas rese|most review|mas popular|most popular|mas conocid|best known|famos|famous/, "reviews"],
];

const STATUS_CUES: [RegExp, Status][] = [
  [/cambi\w* (?:de|el|su) nombre|changed (?:their |its )?names?|renamed/, "Changed name"],
  [/en disputa|disputed/, "Disputed"],
  [/estado desconocido|unknown status|status unknown/, "Unknown"],
  [/separad|split-up|disuelt|ya no existen|desaparecid|inactiv|defunct|broke up|disbanded|no longer/, "Split-up"],
  [/en pausa|on hold|paron/, "On hold"],
  [/\bactiv|\bactive\b|siguen|still/, "Active"],
];

const ALBUM_TYPES: [RegExp, AlbumType][] = [
  [/\beps?\b/, "EP"],
  [/\bdemos?\b/, "Demo"],
  [/\bsingles?\b|\bsencillos?\b/, "Single"],
  [/en directo|en vivo|\blive\b/, "Live album"],
  [/recopilatori|compilation/, "Compilation"],
  [/\bsplits?\b/, "Split"],
  [/de estudio|full-length|larga duracion|\blps?\b/, "Full-length"],
];

const words = (folded: string): string[] => folded.split(/[^\p{L}\p{N}'-]+/u).filter(Boolean);

/** Two-digit decade -> its first year: "80" -> 1980, "10" -> 2010. */
const century = (digits: string): number => {
  const n = Number(digits);
  return digits.length === 4 ? n : n >= 50 ? 1900 + n : 2000 + n;
};

const REVIEW = "(?:resenas?|reviews?|criticas?)";

/** Review-count ranges: "entre 5 y 10 reseñas", "more than 20 reviews", "sin reseñas". */
export function reviewsIn(q: string): { min?: number; max?: number } | null {
  const text = q.replace(/\b(?:una|one|a single)\s+(resena|review)/g, "1 $1");
  const n = (pattern: string): RegExpExecArray | null => new RegExp(pattern).exec(text);
  let m: RegExpExecArray | null;
  if (n(`\\b(?:sin|no tienen?|no tengan|without|no|ninguna|zero|0)\\s+${REVIEW}`)) return { max: 0 };
  if ((m = n(`(?:entre|between|de)\\s+(\\d+)\\s+(?:y|and|a|to)\\s+(\\d+)\\s+${REVIEW}`))) {
    return { min: Number(m[1]), max: Number(m[2]) };
  }
  if ((m = n(`(?:mas de|more than|over)\\s+(\\d+)\\s+${REVIEW}`))) return { min: Number(m[1]) + 1 };
  if ((m = n(`(?:al menos|como minimo|minimo|at least)\\s+(\\d+)\\s+${REVIEW}`))) return { min: Number(m[1]) };
  if ((m = n(`(?:menos de|fewer than|less than|under)\\s+(\\d+)\\s+${REVIEW}`))) return { max: Number(m[1]) - 1 };
  if ((m = n(`(?:como mucho|como maximo|at most|hasta|up to)\\s+(\\d+)\\s+${REVIEW}`))) return { max: Number(m[1]) };
  if ((m = n(`(?:con|with|tengan|tienen|have|has)\\s+(?:exactamente\\s+|exactly\\s+)?(\\d+)\\s+${REVIEW}`))) {
    return { min: Number(m[1]), max: Number(m[1]) };
  }
  return null;
}

/** Average-rating ranges: "valoración media superior al 90%", "rated below 50%", "entre el 60 y el 70%". */
export function ratingIn(q: string): { min?: number; max?: number } | null {
  if (!/valorac|nota|puntuac|rating|rated|score|%/.test(q)) return null;
  let m = /entre (?:el )?(\d{1,3})\s*%?\s*y (?:el )?(\d{1,3})\s*%|between (\d{1,3})\s*%?\s*and (\d{1,3})\s*%/.exec(q);
  if (m) return { min: Number(m[1] ?? m[3]), max: Number(m[2] ?? m[4]) };
  m =
    /(?:superior|mayor|mas|por encima|encima|above|over|higher than|more than|at least|al menos|minimo)\s+(?:a |al |de |del |que |the |of )?(?:un |una |el )?(\d{1,3})\s*%?/.exec(
      q,
    );
  if (m) return { min: Number(m[1]) };
  m =
    /(?:inferior|menor|menos|por debajo|debajo|below|under|lower than|less than)\s+(?:a |al |de |del |que |the |of )?(?:un |una |el )?(\d{1,3})\s*%?/.exec(
      q,
    );
  if (m) return { max: Number(m[1]) };
  return null;
}

/** Years named in the question: a decade, a single year, a range, "after"/"before". */
export function yearsIn(q: string): { from?: number; to?: number } | null {
  let m =
    /(?:entre|between)\s+(?:el\s+)?(\d{4})\s+(?:y|and)\s+(?:el\s+)?(\d{4})/.exec(q) ??
    /\b(\d{4})\s*[-–]\s*(\d{4})\b/.exec(q);
  if (m) return { from: Number(m[1]), to: Number(m[2]) };
  m =
    /(?:los|las|anos|decada de los|the)\s+'?(\d0)s?\b(?!\s*(?:bandas|grupos|bands|sellos|paises|discos|ciudades|mejores|primeros|mas))/.exec(
      q,
    ) ?? /\b(\d0|\d{3}0)'?s\b/.exec(q);
  if (m) {
    const from = century(m[1]!);
    return { from, to: from + 9 };
  }
  // "después de 2000", "después del 2000", "posterior al año 2000", "after the year 2000"
  const the = String.raw`(?:el\s+|ano\s+|el ano\s+|the year\s+|the\s+)?`;
  m = new RegExp(String.raw`(?:despues\s+(?:de|del)|after|later than|posteriores?\s+(?:a|al))\s+${the}(\d{4})`).exec(q);
  if (m) return { from: Number(m[1]) + 1 };
  m = new RegExp(String.raw`(?:desde|a partir\s+(?:de|del)|since|from)\s+${the}(\d{4})`).exec(q);
  if (m) return { from: Number(m[1]) };
  m = new RegExp(String.raw`(?:antes\s+(?:de|del)|before|earlier than|anteriores?\s+(?:a|al))\s+${the}(\d{4})`).exec(q);
  if (m) return { to: Number(m[1]) - 1 };
  m = new RegExp(String.raw`(?:hasta|until|up to)\s+${the}(\d{4})`).exec(q);
  if (m) return { to: Number(m[1]) };
  m = /\b(19\d\d|20\d\d)\b/.exec(q);
  if (m) return { from: Number(m[1]), to: Number(m[1]) };
  return null;
}

/** Country names and nationality adjectives in the question, as Metal Archives names them. */
export function countriesIn(q: string, vocab: Vocabulary): string[] {
  const found: string[] = [];
  const tokens = words(q);
  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i + n <= tokens.length; i++) {
      const phrase = tokens.slice(i, i + n).join(" ");
      const country = phrase.length > 2 ? vocab.country(phrase) : null; // "us" is a pronoun more often
      if (country) found.push(country);
    }
  }
  for (const token of tokens) {
    for (const [stem, country] of DEMONYMS) if (token.startsWith(stem)) found.push(country);
    if (RUSSIAN.has(token)) found.push("Russia");
  }
  return [...new Set(found)];
}

/** The longest run of the original words (each capitalized, or a connector inside) that `accept` takes. */
function namedIn(question: string, accept: (folded: string) => boolean): string | null {
  // possessives belong to the name before them: "Cannibal Corpse's first album"
  const tokens = question
    .split(/[\s¿?¡!,;:"“”()]+/)
    .filter(Boolean)
    .map((token) => token.replace(/['’]s?$/, ""));
  let best: string | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const first = tokens[i]!;
    if (!/^[\p{Lu}\p{N}]/u.test(first) || NOT_A_NAME.has(fold(first))) continue;
    for (let j = i; j < tokens.length && j < i + 6; j++) {
      const token = tokens[j]!;
      // lowercase words may sit inside a name ("Darker than Black Records"); the data decides
      if (j > i && !/^[\p{Lu}\p{N}]/u.test(token) && !CONNECTORS.has(token.toLowerCase()) && j === i + 5) break;
      const candidate = tokens.slice(i, j + 1).join(" ");
      if (accept(fold(candidate)) && (!best || candidate.length > best.length)) best = candidate;
    }
  }
  return best;
}

/**
 * A band asked for by a name that isn't in the data ("el primer disco de Misty Gray"): the closest band name, or
 * the name as written so the answer is empty instead of about every band.
 */
function misspeltBand(question: string, vocab: Vocabulary): { band: string; written: string } | undefined {
  const after =
    /\b(?:de|del|of|by|en|in)\s+["“'«]?([\p{Lu}\p{N}][^\s?¿!,"”»]*(?:\s+(?:(?:and|of|the|&)\s+)?[\p{Lu}\p{N}][^\s?¿!,"”»]*)*)/gu;
  for (const [, name] of question.matchAll(after)) {
    const folded = fold(name!);
    if (NOT_A_NAME.has(folded) || vocab.country(folded) || genreOnly(folded) || YEAR.test(folded)) continue;
    if (vocab.isBand(folded)) return { band: name!, written: name! };
    return { band: vocab.closestBand?.(folded) ?? name!, written: name! };
  }
  return undefined;
}

const PREPOSITION = /^(?:de|del|of|by|en|in)$/;
/** "bandas de Motril", "bands from Texas": the words after it name where the bands are from, not a band (no `i`
 * flag: it would make \p{Lu} match lowercase too) */
const OF_BANDS =
  /(?:^|[\s¿¡])(?:[Bb]andas?|[Gg]rupos?|[Bb]ands?|[Gg]roups?)\s+(?:de|del|from|of|en|in)\s+[^\s?¿!,]+(?:\s+(?:(?:de|del|of|the|y|and)\s+)?[\p{Lu}][^\s?¿!,]*)*/gu;
/** a year, never a band name here ("discos de thrash de 1986"; there is a band called 1986) */
const YEAR = /^(?:19|20)\d\d$/;
/** words that start what follows "de" without being a band: "discos de bandas de…" */
const NOT_A_BAND_START = new Set(
  "bandas banda grupos grupo discos disco albums album la las los el the a an un una su sus mi mis my their los años".split(
    " ",
  ),
);

/** Whether a folded phrase only names a genre ("black metal"), so it isn't read as a band. */
const genreOnly = (folded: string): boolean =>
  folded.split(" ").every((w) => GENRE_WORDS.has(w) || w === "metal" || w === "rock");

/** A known band named after a preposition, whatever its case ("primer disco de black sabbath"): the longest one. */
function bandAfterPreposition(q: string, vocab: Vocabulary): string | null {
  const tokens = words(q);
  let best: string | null = null;
  for (let i = 1; i < tokens.length; i++) {
    if (!PREPOSITION.test(tokens[i - 1]!) || NOT_A_BAND_START.has(tokens[i]!)) continue;
    for (let j = Math.min(tokens.length, i + 6); j > i; j--) {
      const phrase = tokens.slice(i, j).join(" ");
      if (genreOnly(phrase) || vocab.country(phrase) || NOT_A_NAME.has(phrase) || YEAR.test(phrase)) continue;
      if (vocab.isBand(phrase) && (!best || phrase.length > best.length)) best = phrase;
    }
  }
  return best && (vocab.closestBand?.(best) ?? best);
}

/**
 * The words after the last preposition, when they are all a band question can be about ("primer disco de zzqxwv
 * blorp"): the closest band, or the words as written. Only used when nothing else was read from the question.
 */
function trailingBand(question: string, vocab: Vocabulary): { band: string; written: string } | undefined {
  const tokens = question.split(/[\s¿?¡!,;:"“”«»()]+/).filter(Boolean);
  let last = -1;
  tokens.forEach((token, i) => {
    if (PREPOSITION.test(fold(token))) last = i;
  });
  const rest = tokens.slice(last + 1);
  if (last < 0 || !rest.length || rest.length > 6 || NOT_A_BAND_START.has(fold(rest[0]!))) return undefined;
  const written = rest.join(" ");
  const folded = fold(written);
  if (genreOnly(folded) || vocab.country(folded) || NOT_A_NAME.has(folded) || YEAR.test(folded)) return undefined;
  return { band: vocab.closestBand?.(folded) ?? written, written };
}

/** A question about one band's facts: where it is from, its genre, when it was formed ("Where's Elessvr from?"). */
const FACTS =
  /\bwhere(?:'s|s)?\b.*\b(?:from|based)\b|\bwhat (?:genre|style|kind of (?:music|metal))\b|\bwhen (?:was|were|did)\b.*\b(?:formed|founded|form|start|started|created)\b|\b(?:tell me|info(?:rmation)?|facts) about\b|\bwhat country\b|\bwho (?:is|are|was|were)\b|\bde donde (?:es|son|era|eran|viene|vienen|proviene|provienen|procede|proceden|sale|salen)\b|\bque (?:genero|estilo|tipo de (?:musica|metal)) (?:toca|tocan|hace|hacen|es|son|practica|practican)\b|\bcuando se (?:formo|formaron|fundo|fundaron|creo|crearon)\b|\ben que ano se form|\b(?:hablame|cuentame|informacion|info|datos) (?:de|del|sobre)\b|\bde que pais (?:es|son|era|eran)\b/;
/** Words around the band's name in such a question, stripped from both ends of it ("Where's | Elessvr | from?"). */
const FACT_WORDS = new Set(
  (
    "where wheres when what tell me info information facts about country from based originally come comes came " +
    "is are was were does do did genre style kind type of music metal play plays formed founded form start started " +
    "created who the band group a an de donde es son era eran viene vienen proviene provienen procede proceden sale " +
    "salen que genero estilo tipo musica toca tocan hace hacen practica practican cuando se formo formaron fundo " +
    "fundaron creo crearon en ano hablame cuentame informacion datos sobre del la el los banda grupo pais"
  ).split(" "),
);

/**
 * The band a facts question is about ("¿De dónde es la banda Barón Rojo?"), or a question that is only a band's name:
 * the band as known, the closest one if misspelt, or the name as written (the answer then says no band is called so).
 */
function factsBand(question: string, q: string, vocab: Vocabulary): string | undefined {
  // "bands", "bandas": about many bands ("¿De dónde son las bandas de Nuclear Blast?"), not one
  if (/\b(?:bandas|grupos|bands|groups)\b/.test(q)) return undefined;
  const tokens = question
    .split(/[\s¿?¡!,;:"“”«»()]+/)
    .filter(Boolean)
    .map((token) => token.replace(/['’]s$/, ""));
  const whole = tokens.join(" ");
  if (!FACTS.test(q)) {
    // only a capitalized band name ("Emperor"); not a genre or a country ("Death", "black metal", "Spain")
    const folded = fold(whole);
    const plain = genreOnly(folded) || !!vocab.country(folded) || !/^[\p{Lu}\p{N}]/u.test(whole);
    return !plain && vocab.isBand(folded) ? whole : undefined;
  }
  let first = 0;
  let last = tokens.length;
  while (first < last && FACT_WORDS.has(fold(tokens[first]!))) first++;
  while (last > first && FACT_WORDS.has(fold(tokens[last - 1]!))) last--;
  if (first === last || last - first > 6) return undefined;
  // the longest band made of what is left plus stripped words next to it ("Metal Church": "metal" was stripped)
  let best: string | undefined;
  for (let i = first; i >= 0; i--) {
    for (let j = last; j <= tokens.length; j++) {
      const candidate = tokens.slice(i, j).join(" ");
      if (vocab.isBand(fold(candidate)) && (!best || candidate.length > best.length)) best = candidate;
    }
  }
  if (best) return best;
  const written = tokens.slice(first, last).join(" ");
  const folded = fold(written);
  if (genreOnly(folded) || vocab.country(folded) || NOT_A_NAME.has(folded) || YEAR.test(folded)) return undefined;
  return vocab.closestBand?.(folded) ?? written;
}

const ORDINALS: [RegExp, number][] = [
  [/^(?:segund[oa]|second|2nd|2o|2a)$/, 2],
  [/^(?:tercer[oa]?|third|3rd|3o|3a)$/, 3],
  [/^(?:cuart[oa]|fourth|4th|4o|4a)$/, 4],
  [/^(?:quint[oa]|fifth|5th|5o|5a)$/, 5],
  [/^(?:sext[oa]|sixth|6th|6o|6a)$/, 6],
  [/^(?:septim[oa]|seventh|7th|7o|7a)$/, 7],
  [/^(?:octav[oa]|eighth|8th|8o|8a)$/, 8],
  [/^(?:noven[oa]|ninth|9th|9o|9a)$/, 9],
  [/^(?:decim[oa]|tenth|10th|10o|10a)$/, 10],
];
const RELEASE_WORD = /^(?:disco|discos|album|albums|lp|trabajo|full|full-length|ep|demo|single|release|record)$/;

/** "el segundo disco", "Iron Maiden's third album", "disco número 4": which album (1-based), or 0. */
function albumOrdinal(q: string): number {
  const tokens = words(q.replace(/(\d+)\s*[ºª°]/g, "$1o"));
  for (let i = 0; i < tokens.length; i++) {
    const ordinal = ORDINALS.find(([pattern]) => pattern.test(tokens[i]!));
    // the ordinal next to a release word, maybe with one word between ("segundo gran disco", "second studio album")
    if (ordinal && tokens.slice(i + 1, i + 3).some((w) => RELEASE_WORD.test(w))) return ordinal[1];
    if (RELEASE_WORD.test(tokens[i]!) && /^(?:numero|number|no)$/.test(tokens[i + 1] ?? "")) {
      const n = Number(tokens[i + 2]);
      if (n >= 1 && n <= 50) return n;
    }
  }
  return 0;
}

const UNSIGNED =
  /\bsin (?:sello|discografica)|\bno tengan? (?:sello|discografica)|\bunsigned\b|\bindependientes?\b|\bwithout (?:a )?(?:record )?label|\bno (?:record )?label|self-released|autoeditad/;

/** A band name in quotes, a capitalized run (stopping at prepositions) or one word. */
const NAME = String.raw`(?:["“'«]([^"”'»]+)["”'»]|([\p{Lu}\p{N}][^\s?¿!,]*(?:\s+(?:(?:and|of|the|&|n')\s+)?(?!(?:en|de|del|from|in|que|y|and|con|with|formad\w*|activ\w*)\b)[\p{Lu}\p{N}][^\s?¿!,]*)*)|([\p{L}\p{N}][^\s?¿!,]*))`;
/** A quoted name or one word: "with witch in their name" (the case-insensitive NAME would take "with witch"). */
const ONE_NAME = String.raw`(?:["“'«]([^"”'»]+)["”'»]|([\p{L}\p{N}][^\s?¿!,"”»]*))`;
const NAME_PATTERNS: [RegExp, NameMatch][] = [
  [
    new RegExp(
      String.raw`(?:nombres?|names?)\s+(?:que\s+)?(?:empiecen?|empiezan?|comiencen?|comienzan?|starts?|starting|begins?|beginning)\s+(?:por|con|with|by)\s+` +
        NAME,
      "iu",
    ),
    "prefix",
  ],
  [
    new RegExp(
      String.raw`(?:nombres?|names?)\s+(?:que\s+)?(?:contengan?|contienen?|incluyan?|incluyen?|lleven?|llevan?|contains?|containing|includes?|including)\s+(?:la palabra\s+|the word\s+)?` +
        NAME,
      "iu",
    ),
    "contains",
  ],
  [
    new RegExp(
      String.raw`(?:nombres?|names?)\s+(?:que\s+)?(?:terminen?|terminan?|acaben?|acaban?|ends?|ending)\s+(?:en|por|con|with|in)\s+` +
        NAME,
      "iu",
    ),
    "suffix",
  ],
  [new RegExp(String.raw`(?:empiecen?|comiencen?|start|begin)\s+(?:por|con|with)\s+` + NAME, "iu"), "prefix"],
  // "con la palabra witch en el nombre", "with witch in their name", "bandas con la palabra Witch"
  [new RegExp(String.raw`(?:la palabra|the word)\s+` + ONE_NAME, "iu"), "contains"],
  [
    new RegExp(ONE_NAME + String.raw`\s+(?:en|in)\s+(?:el|su|sus|the|their|its)\s+(?:nombres?|names?)\b`, "iu"),
    "contains",
  ],
  [
    new RegExp(
      String.raw`(?:se\s+llam(?:e|en|a|an)|llamad[oa]s?|named|called)\s+(?:exactamente\s+|exactly\s+|igual que\s+)?` +
        NAME,
      "iu",
    ),
    "exact",
  ],
];

/** A band name the question searches for ("que se llame Slayer", "names starting with Killer"), and how. */
export function nameIn(question: string): { name: string; match: NameMatch } | null {
  for (const [pattern, match] of NAME_PATTERNS) {
    const m = pattern.exec(question);
    const name = m && (m[1] ?? m[2] ?? m[3]);
    if (name) return { name: name.trim(), match };
  }
  return null;
}

export function refine(question: string, vocab: Vocabulary): Query {
  const q = fold(question).replace(/[¿?¡!]/g, " ");
  const tokens = words(q);

  // a line of lyrics: "¿de quién es la letra 'power and dominion…'?" (themes are "letras que hablen de…")
  const quoted = /["“'«][^"”'»]{8,}["”'»]/.test(question);
  if (
    /\bla letra\b|\bletra de\b|whose lyrics|the lyrics? (?:that|which|of)|\bthe line\b|\bverso\b|\bestrofa\b/.test(q) ||
    (quoted && /\bletras?\b|\blyrics?\b|\bline\b|\bverse\b|\bcanta\b|\bsings?\b|\bdice\b|\bsays?\b/.test(q))
  ) {
    return { intent: "unsupported", missing: "lyrics" };
  }
  for (const [pattern, missing] of UNSUPPORTED) if (pattern.test(q)) return { intent: "unsupported", missing };

  const query: Query = { intent: "bands" };
  // ---------- intent ----------
  const memberBands =
    /en (que|cuales) (bandas|grupos)|(which|what) bands|bandas (de|en) las que|ha tocado|has played/.test(q);
  const whose = /de quien es|whose|who (released|recorded|made)/.test(q);
  const lineup =
    !whose &&
    /quien(es)? (toca|tocan|canta|cantan|es el|es la|son|esta|estan)|who(?: is|'s| are|s)? (?:plays?|sings?|the)|\b(?:bajista|baterista|bateria|guitarrista|cantante|vocalista|teclista|bassist|drummer|guitarist|singer|vocalist|keyboardist) (?:de|of|in|en)\b|\bmiembros|\bintegrantes|formacion|members|line-?up/.test(
      q,
    );
  const albums = /\bdiscos?\b|\balbum|discografia\b|discography|\beps?\b|\bdemos?\b|\blps?\b/.test(q);
  const count = /cuant[oa]s|how many|number of|numero de/.test(q);
  // "la temática más habitual", "what themes are most common": a ranking of lyrical themes
  let group: Group | undefined =
    /\b(?:que|cual(?:es)?|which|what)\s+(?:(?:es|era|son|eran|is|was|are|were)\s+)?(?:(?:la|el|las|los|the)\s+)?(?:tematicas?|temas?|themes?|topics?)\b|\b(?:tematicas?|temas?|themes?|topics?)\s+(?:mas|most)\s+\w+|\b(?:most|mas)\s+(?:common|frequent|habitual(?:es)?|comun(?:es)?|frecuentes?|popular(?:es)?|repetid\w*|usad\w*)\s+(?:lyrical\s+)?(?:tematicas?|temas?|themes?|topics?)/.test(
      q,
    )
      ? "theme"
      : undefined;
  // "more" in lowercase only: "More Hate Productions" is a label, not a ranking
  if (!group && (/\bmas\b|\bmost\b|predomin|mayor|top\b|ranking|clasificacion/.test(q) || /\bmore\b/.test(question))) {
    for (const [i, token] of tokens.entries()) {
      const hit = GROUP_WORDS.find(([pattern]) => pattern.test(token));
      // part of a country's name, not a grouping: "Estados Unidos", "Países Bajos", "United States"
      const unitedStates =
        ["unidos", "bajos", "arabes"].includes(tokens[i + 1] ?? "") ||
        tokens[i - 1] === "united" ||
        // "sin sello", "without a label": a filter, not a grouping
        ["sin", "without", "no", "tenga", "tengan", "a"].includes(tokens[i - 1] ?? "");
      if (hit && !unitedStates && !(hit[1] === "year" && /anos? \d/.test(q))) {
        group = hit[1];
        break;
      }
    }
  }
  if (memberBands) query.intent = "bands";
  else if (lineup) query.intent = "lineup";
  else if (albums) query.intent = "albums";
  else if (group) query.intent = "top";
  else if (count) query.intent = "count";
  if (query.intent === "top") query.groupBy = group ?? "country";
  // one band's facts: its card says where it is from, its genre, year and status
  if (query.intent === "bands" && !memberBands) {
    const band = factsBand(question, q, vocab);
    if (band) return { intent: "bands", band };
  }

  // ---------- band names: "que se llame Slayer", "cuyo nombre empiece por Killer" ----------
  const byName = query.intent === "albums" || query.intent === "lineup" ? null : nameIn(question);
  if (byName) {
    if (query.intent !== "count" && query.intent !== "top") query.intent = "bands";
    query.name = byName.name;
    query.nameMatch = byName.match;
  }
  const unsigned = UNSIGNED.test(q);
  if (unsigned) query.unsigned = true;

  // ---------- names: band, member, album, label ----------
  const bandIsAsked = query.intent === "lineup" || query.intent === "albums";
  const titled = /(?:disco|album|álbum|llamado|titulado|called|titled)\s+["“']?([\p{Lu}\p{N}][^?"”']*)/u.exec(question);
  if (query.intent === "albums" && titled && !/\b(de|of|by)\s*$/.test(titled[1]!)) {
    const title = titled[1]!.trim();
    if (!vocab.isBand(fold(title)) || /llamado|titulado|called|titled|de quien|whose|who released/.test(q)) {
      query.album = title;
    }
  }
  /** the band name as the question writes it, when it differs (misspelt) */
  let written: string | undefined;
  // "discos de bandas de Motril": what follows "bandas de" is a place (or a genre), never the band asked about
  const bandText = question.replace(OF_BANDS, " ");
  if (bandIsAsked && !query.album) {
    const exact =
      namedIn(bandText, (name) => vocab.isBand(name) && !YEAR.test(name)) ??
      bandAfterPreposition(fold(bandText), vocab);
    const misspelt = misspeltBand(bandText, vocab);
    // "Black Sabath": the misspelt full name beats "Black", the band found inside it
    if (exact && !(misspelt && misspelt.written.length > exact.length && vocab.isBand(fold(misspelt.band)))) {
      query.band = exact;
    } else if (misspelt) {
      query.band = misspelt.band;
      written = misspelt.written;
    }
  }
  if (memberBands) {
    const named =
      /(?:est[aá]n?|toca|tocan|tocado|plays?|played|member of|miembro de)\s+([\p{Lu}][\p{L}'.-]+(?:\s+[\p{Lu}][\p{L}'.-]+)+)/u.exec(
        question,
      );
    if (named) query.member = named[1]!;
  }
  if (!bandIsAsked && !query.member && !unsigned) {
    const labelAsked = /\bsellos?\b|\blabels?\b|discografica|\brecords\b/.test(q);
    // a capitalized run that is a label: only with two words or more, or if the question talks about labels
    const mentioned = countriesIn(q, vocab).map(fold);
    const named = namedIn(
      question,
      (n) =>
        vocab.isLabel(n) &&
        (labelAsked || n.includes(" ")) &&
        !vocab.country(n) &&
        !mentioned.some((c) => c.includes(n)) &&
        !words(n).every((w) => GENRE_WORDS.has(w) || w === "metal" || w === "rock") &&
        !(query.name && fold(query.name).includes(n)),
    );
    if (named) query.label = named;
  }

  // ---------- role ----------
  if (query.intent === "lineup" || query.member) {
    const role = ROLES.find(([pattern]) => pattern.test(q));
    if (role) query.role = role[1];
  }

  // ---------- themes ----------
  // the themes are the concepts (vocab.ts) named after a cue ("que hablen de…", "about…")
  const cue =
    /\b(?:tematicas?|temas?|letras|lyrics|themes?|about|sobre|acerca de|(?:habl|trat|cant)(?:a|an|en|e|o|ar|aron|aba|aban|ado|ando)|sings?|sang|writes?|wrote)\b/.exec(
      q,
    );
  // not in lineup or album questions ("¿Quién canta en Severe Torture?"), and never inside a name
  const themed = cue !== null && query.intent !== "lineup" && query.intent !== "albums" && query.groupBy !== "theme";
  let themeText = themed ? q.slice(cue.index) : "";
  for (const name of [query.band, written, query.album, query.label, query.member]) {
    if (name) themeText = themeText.replace(fold(name), " ");
  }
  let themes = conceptsIn(themeText);
  if (!themes.length && themed) {
    const word = /^\S+\s+(?:(?:de|del|sobre|about|of)\s+)?(?:(?:la|el|los|las|the|a)\s+)?([\p{L}-]{3,})/u.exec(
      themeText,
    );
    if (word) themes = [themeOf(word[1]!)];
  }
  if (themes.length) query.themes = themes;
  const isTheme = (value: string): boolean => themed && themeText.includes(fold(value));

  // ---------- places ----------
  const named = [query.band, written, query.album, query.label, query.member, query.name]
    .filter(Boolean)
    .map((n) => fold(n!));
  const outside = (value: string): boolean => !named.some((name) => name.includes(fold(value))) && !isTheme(value);
  // never inside a name: "American Line Productions" is not about the United States
  let unnamed = q;
  for (const name of named) unnamed = unnamed.replace(name, " ");
  const countries = countriesIn(unnamed, vocab).filter(outside);
  if (countries.length) query.country = countries[0]!;
  const place = Object.keys(PLACES).find((name) => new RegExp(`\\b${name}\\b`).test(q));
  if (place && outside(place)) query.location = PLACES[place];
  // album and lineup questions about no band: "discos de bandas de Motril" (only places the data knows, so an unknown
  // band's name isn't read as one)
  const placeAsked = query.intent === "bands" || query.intent === "count" || query.intent === "top";
  const knownPlaceAsked = bandIsAsked && !query.band;
  if (!query.location && (placeAsked || knownPlaceAsked)) {
    // "… de Murcia", "… from Tampa": a capitalized place after a preposition that is nothing else we know
    for (const m of question.matchAll(/\b(?:de|del|from|in|en)\s+([\p{Lu}][\p{L}'.-]+(?:\s+[\p{Lu}][\p{L}'.-]+)*)/gu)) {
      const candidate = m[1]!;
      const folded = fold(candidate);
      const genreWord = words(folded).some((w) => GENRE_WORDS.has(GENRE_SYNONYMS[w] ?? w));
      if (NOT_A_NAME.has(folded) || vocab.country(folded) || genreWord || !outside(candidate)) continue;
      if (countriesIn(folded, vocab).length) continue;
      const known = PLACES[folded] ?? vocab.place?.(folded);
      if (!placeAsked && !known) continue;
      query.location = known ?? candidate;
      break;
    }
  }
  if (!query.location && (placeAsked || knownPlaceAsked)) {
    // "bandas de motril": a lowercase place the data knows, after a preposition, that is nothing else we know
    const tokens = words(unnamed);
    search: for (let i = 1; i < tokens.length; i++) {
      if (!/^(?:de|del|from|in|en)$/.test(tokens[i - 1]!)) continue;
      for (let j = Math.min(tokens.length, i + 3); j > i; j--) {
        const phrase = tokens.slice(i, j).join(" ");
        const genreWord = tokens.slice(i, j).some((w) => GENRE_WORDS.has(GENRE_SYNONYMS[w] ?? w) || w === "metal");
        if (phrase.length < 4 || NOT_A_NAME.has(phrase) || vocab.country(phrase) || genreWord || !outside(phrase)) {
          continue;
        }
        if (YEAR.test(phrase) || conceptsIn(phrase).length) continue;
        const place = vocab.place?.(phrase);
        if (place) {
          query.location = place;
          break search;
        }
      }
    }
  }
  if (query.location && query.country && fold(query.location) === fold(query.country)) delete query.location;

  // ---------- genre ----------
  const genre: string[] = [];
  // genre words before the theme cue only: "pagan metal bands that sing about paganism"
  // and not inside a name ("death técnico cuyo nombre contenga Death": the first "death" is the genre)
  let genreText = themed ? q.slice(0, cue.index) : q;
  for (const name of named) {
    const at = genreText.lastIndexOf(name);
    if (at >= 0) genreText = genreText.slice(0, at) + " " + genreText.slice(at + name.length);
  }
  for (const token of words(genreText)) {
    const word = GENRE_SYNONYMS[token] ?? token;
    if (!GENRE_WORDS.has(word)) continue;
    if (!genre.includes(word)) genre.push(word);
  }
  if (genre.length) {
    query.genre = genre;
    // "pure doom", "doom sin mezclar", "only doom": every genre of the band is that one
    const only = new RegExp(`\\b(?:solo|solamente|only|just)\\s+(?:de\\s+)?(?:${genre.join("|")})`);
    if (
      /\bpur[oa]s?\b|\bpurist|sin mezcla|sin mezclar|sin otros generos|unicamente|exclusivamente|\bpurely\b|\bpure\b|unmixed|strictly|nothing but|no other genres?/.test(
        q,
      ) ||
      only.test(q)
    ) {
      query.pureGenre = true;
    }
  }

  // ---------- status, years, sort, limit ----------
  if (query.intent !== "lineup" && query.intent !== "albums") {
    // lowercase "split" only: "Split" is also a city (Croatia)
    const status =
      STATUS_CUES.find(([pattern]) => pattern.test(q)) ??
      (/\bsplit\b/.test(question) ? [/./, "Split-up" as const] : undefined);
    if (status) query.status = status[1];
  }
  // review counts and ratings ("entre 5 y 10 reseñas", "superior al 90%"); their numbers are not years
  const reviewRange = reviewsIn(q);
  if (reviewRange?.min !== undefined) query.reviewsMin = reviewRange.min;
  if (reviewRange?.max !== undefined) query.reviewsMax = reviewRange.max;
  const reviewless = q.replace(new RegExp(`[^\\s]*\\s*\\d+\\s+${REVIEW}`, "g"), " ");
  const ratingRange = reviewRange ? null : ratingIn(reviewless);
  if (ratingRange?.min !== undefined) query.ratingMin = ratingRange.min;
  if (ratingRange?.max !== undefined) query.ratingMax = ratingRange.max;
  const years = yearsIn(ratingRange ? reviewless.replace(/\d{1,3}\s*%/g, " ") : reviewless);
  if (years) {
    if (query.intent === "albums") {
      if (years.from) query.releasedFrom = years.from;
      if (years.to) query.releasedTo = years.to;
    } else {
      if (years.from) query.formedFrom = years.from;
      if (years.to) query.formedTo = years.to;
    }
  }
  if (query.intent === "albums") {
    const type = ALBUM_TYPES.find(([pattern]) => pattern.test(q));
    if (type) query.albumType = type[1];
    const nth = albumOrdinal(q);
    if (/\bpenultim|second to last|second-to-last|next to last|penultimate/.test(q)) {
      Object.assign(query, { sort: "newest", limit: 1, offset: 1 });
    } else if (nth > 1) Object.assign(query, { sort: "oldest", limit: 1, offset: nth - 1 });
    else if (/\bprimer|\bfirst\b|debut/.test(q)) Object.assign(query, { sort: "oldest", limit: 1 });
    else if (/\bultim|\blatest\b|\blast\b|mas reciente|most recent|newest/.test(q)) {
      Object.assign(query, { sort: "newest", limit: 1 });
    }
    if (query.limit === 1 && !query.albumType) query.albumType = "Full-length";
  } else {
    const sort = SORTS.find(([pattern]) => pattern.test(q));
    if (sort) query.sort = sort[1];
  }
  const limit =
    /\b(?:top|primeros|primeras|first)\s+(\d{1,2})\b/.exec(q) ??
    /\b(\d{1,2})\s+(?:bandas|grupos|bands|sellos|labels|paises|countries|discos|albums|ciudades|cities)/.exec(q);
  if (limit) query.limit = Number(limit[1]);
  // a band question that names nothing the data knows ("primer disco de zzqxwv blorp") is about that band, not every one
  const ASPECTS = new Set(["intent", "sort", "limit", "albumType", "role"]);
  if (bandIsAsked && Object.keys(query).every((key) => ASPECTS.has(key))) {
    const trailing = trailingBand(bandText, vocab);
    if (trailing) query.band = trailing.band;
  }
  // nothing read at all ("hola", "¿cuál es el sentido de la vida?"): not a question the data answers, rather than
  // a list of every band
  if (query.intent === "bands" && Object.keys(query).length === 1) return { intent: "unsupported", missing: "other" };
  return query;
}

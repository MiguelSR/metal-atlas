/** Interface texts in English and Spanish. The viewer's saved choice wins; otherwise the browser's language. */

export const LANGS = ["en", "es"] as const;
export type Lang = (typeof LANGS)[number];
const STORAGE_KEY = "ma-lang";

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

function english(nf: (n: number) => string) {
  return {
    loading: "Loading…",
    searchPh: "Search bands… e.g. machete",
    searchAl: "Search bands by name",
    formed: "Formed",
    from: "from",
    to: "to",
    formedFromAl: "Formed from year",
    formedToAl: "Formed up to year",
    yearsAl: "Formation year",
    clearYears: "Clear years",
    presetsAl: "Quick ranges",
    countryPh: "Find country…",
    countryAl: "Find country",
    mapAl: "World map colored by the metal genre with the most bands in each country",
    loadingBands: "Loading 202,692 bands…",
    credData: "Data",
    credUpdated: (day: string) => `updated ${day}`,
    credGeo: "Geography",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    resetView: "Reset view",
    playerAl: "Preview player",
    modeTitle: "Switch between the map and the guessing game",
    modeGame: "🎮 Game",
    modeMap: "🗺️ Map",
    langTitle: "Idioma: ver en español",
    intl: "International (no single country)",
    status: ["", "Active", "On hold", "Split-up", "Unknown status", "Changed name", "Disputed"],
    plNone: "No preview found",
    plPause: "Pause",
    plPlay: "Play a 30 s preview",
    npClose: "Close player",
    npNext: "Next track",
    npStop: "Stop and close",
    npPlay: "Play",
    npPause: "Pause",
    npBlocked: "Playback was blocked by the browser",
    npUnavail: "Previews unavailable here (network blocked)",
    npVia: "preview via Apple Music",
    maSearch: "See these bands on Metal Archives (same filters)",
    otherGenre: "Other genre",
    yrRange: (a: number, b: number) => `formed ${a}–${b}`,
    yrFrom: (a: number) => `formed ${a} or later`,
    yrTo: (b: number) => `formed ${b} or earlier`,
    nameContains: (q: string) => `name contains “${q}”`,
    matching: (q: string) => `matching “${q}”`,
    allEras: "all eras",
    bands: (n: number) => `${nf(n)} ${plural(n, "band", "bands")}`,
    subRegion: "region view · zoom out to go back to countries",
    subHint: "click a country, or zoom in to see regions",
    legendT: "Leading genre · by band count",
    legendBands: (n: number) => `${nf(n)} bands · `,
    countries: (n: number) => `${n} ${plural(n, "country", "countries")}`,
    legendNone: "No bands in this selection",
    genreFilterPh: "Filter by genre… e.g. doom",
    genreFilterAl: "Filter the map by genre",
    genreAll: (q: string, n: number) => `All ${n} genres with “${q}”`,
    genreNoMatch: (q: string) => `No genre contains “${q}”`,
    genreAny: (q: string) => `of any “${q}” genre`,
    genreOne: (g: string) => `genre: ${g}`,
    genreClear: "Remove the genre filter",
    genreOnly: (g: string) => `only ${g}`,
    genreAnyOnly: (q: string) => `only “${q}” genres`,
    genrePureOne: "Only this genre",
    genrePureAny: "Only these genres",
    genrePureTip: "Leave out bands that also play other genres (e.g. Gothic/Doom Metal)",
    heatT: "Bands per country",
    heatCountries: (n: number) => `in ${n} ${plural(n, "country", "countries")} · lighter = more bands`,
    tipNone: "no bands",
    tipNoneSel: "no bands in this selection",
    filterNote: " With a year filter, bands without a known formation year are left out.",
    active: (n: number) => `${nf(n)} active`,
    topGenres: "Genres by band count",
    pageRange: (from: string, to: string, total: string) => `${from}–${to} of ${total}`,
    pagePrev: "Previous page",
    pageNext: "Next page",
    noBandsIn: (u: string) => `No bands in ${u} for this selection.`,
    footOverlap: "A band counts once for every genre it plays, so the totals overlap.",
    unassigned: (n: number, c: string) =>
      ` ${nf(n)} bands from ${c} have no identifiable region and only appear in the country card.`,
    close: "Close",
    loadingList: "Loading bands…",
    genreSearchPh: (n: string) => `Search all ${n} genres here… e.g. sludge`,
    genreSearchAl: "Search genres in this area",
    genreMatches: (n: number) => `${n} matching ${plural(n, "genre", "genres")} · # = rank here`,
    genreNone: (q: string) => `No genre here matches “${q}”.`,
    topRel: (n: number) => `${nf(n)} ${plural(n, "band", "bands")} · most relevant first`,
    reviews: (n: number, avg: number) => `${nf(n)} ${plural(n, "review", "reviews")} · ${avg}%`,
    formedY: (y: number) => `formed ${y}`,
    noGenreBands: "No bands of this genre for this selection.",
    relFoot:
      "Relevance: number of Metal Archives reviews (55%), how early the band was added to the archive (30%), label size (10%) and how well documented it is (5%).",
    matchingHead: (n: number, q: string) => `${nf(n)} ${plural(n, "band", "bands")} matching “${q}”`,
    clearSearch: "Clear search",
    sorted: "sorted by relevance",
    showingMax: (n: number) => `Showing the ${n} most relevant. Narrow the search or the years to see the rest.`,
    noNames: (filtered: string) => `No band names contain that text${filtered ? " with these filters" : ""}.`,
    loadingIndex: "Loading the band index…",
    levels: [
      ["Household names", "The most reviewed bands in the archive"],
      ["Well known", "Big names of every scene"],
      ["Fan territory", "You'll need to know your genres"],
      ["Deep cuts", "Respected, but far from the mainstream"],
      ["Underground", "Tape-trader knowledge"],
    ] as [string, string][],
    clues: ["Origin", "Formed", "Lineup", "Album", "Photo"],
    clueOf: (i: number, n: number) => `Clue ${i} of ${n}`,
    listenT: "Who's playing?",
    listenS: "Listen to the clip. Stuck? Reveal a clue or hear another song: each costs a point.",
    noMore: "No clues left",
    pastT: "Clues so far",
    allT: "The clues",
    gEyebrow: "Game mode",
    gTitle: "Name that band",
    gRules: (r: number, m: number) =>
      `${r} rounds. Each one starts with a 30-second clip. Name the band for ${m} points; every clue you reveal (city and country, year formed, the lineup, an album, a photo) costs one, and so does each change of song (up to two a round). Clues come in random order, and a wrong guess reveals the next one.`,
    soundT: "Turn your sound on",
    soundS: "Every round starts with a song. Listen, then guess the band.",
    soundTest: "Test sound",
    difficulty: "Difficulty",
    backMap: "Back to map",
    start: "Start game",
    round: (r: number, total: number, score: number) => `Round <b>${r}</b>/${total} · Score <b>${score}</b>`,
    picking: "Picking a band…",
    noMusicT: "No music",
    noMusic: "Couldn't load a song for this level. Try again in a moment.",
    back: "Back",
    retry: "Try again",
    clipPlay: "Play the clip",
    clipPause: "Pause the clip",
    nowPlaying: "Now playing: who is it?",
    paused: "Paused. Press play to keep listening",
    tapPlay: "Press play to hear the song",
    reveal: "Reveal a clue · −1 point",
    changeSong: (left: number) => `Another song · −1 point <small>(${left} left)</small>`,
    noSongs: "No more songs",
    songTip: (n: number) => `Hear another song by the same band, up to ${n} times a round`,
    songOf: (i: number, n: number) => `Song ${i} of ${n}.`,
    worth: (n: number) => `This band is worth <b>${n}</b> ${plural(n, "point", "points")} now.`,
    guessPh: "Band name…",
    guessAl: "Your guess",
    guess: "Guess",
    giveUp: "Give up",
    notIt: (v: string) => `Not “${v}”. Here's another clue.`,
    pts: (n: number) => (n ? `+${n} ${plural(n, "point", "points")}` : "No points this time"),
    quit: "Quit",
    finalBtn: "See final score",
    next: "Next round →",
    final: "Final score",
    verdicts: [
      "Encyclopaedia Metallum in human form.",
      "True. Kvlt. Fan.",
      "Solid. Go dig some more crates.",
      "Poser alert, but there's hope.",
      "Back to the record store.",
    ],
    changeLevel: "Change level",
    again: "Play again",
    shareHead: "🤘 Metal Atlas · Name that band",
    shareLevel: (level: string, score: number, max: number, time: string) => `${level} · ${score}/${max} · ⏱ ${time}`,
    gameTime: (time: string) => `in ${time} of play`,
    decimalMark: ".",
    shareCta: "Can you beat it?",
    shareWa: "Share on WhatsApp",
    shareCopy: "Copy result",
    shareCopied: "Copied!",
    shareNoCopy: "Couldn't copy",
    fameT: "Wall of fame",
    famePts: (n: number) => `${n} ${plural(n, "point", "points")}`,
    famePh: "Your alias",
    fameSave: "Save score",
    fameHint:
      "3–16 letters, digits or _. Ties go to the faster game. Your alias, score and time are stored by CheddaBoards.",
    fameBadAlias: "Use 3–16 letters (no accents), digits or _.",
    fameSaving: "Saving…",
    fameSaved: (name: string) => `Saved as ${name}.`,
    fameSaveError: "Couldn't save the score. Try again in a moment.",
    fameLoading: "Loading…",
    fameEmpty: "No scores yet at this level. Be the first!",
    fameError: "Couldn't load the wall of fame.",
    photoNa: "Photo unavailable",
    bandPhoto: "Band photo",
    coverOf: (a: string) => `Cover of ${a}`,
    logoOf: (n: string) => `${n} logo`,
    bandPhotoOf: (n: string) => `${n} band photo`,
    selfTitled: "(self-titled)",
    lineupHdr: (h: string) => `(${h.toLowerCase()})`,
    // ---------- Oracle ----------
    modeOracle: "👁️ Oracle",
    oracleTitle: "Ask the data questions in plain words",
    oTitle: "The Oracle",
    oLead: "Ask about the 200,000 bands in Metal Archives, in English or Spanish.",
    oHow: "How does it work?",
    oIntroTitle: "Before you start",
    oIntro: [
      "<b>It runs in your browser, without AI.</b> Rules turn your question into a search over the Metal Archives data. It understands questions like the examples: genres, countries, cities, years, themes, labels, reviews, lineups and albums. Your questions don't leave your computer.",
      "<b>It downloads about 6 MB</b> of band data when you open it (mind your data plan on a phone), plus the discographies an album question needs; after that, answers are instant.",
      "<b>What it knows:</b> genre, country, city, formation year, status, lyrical themes, label, reviews and discography of every band; the current lineup of the 6,000 best known.",
      "<b>What it doesn't know (yet):</b> lyrics, songs, former members, similar bands or album covers.",
      "<b>It can misread a question.</b> Each answer shows how it was understood, so you can rephrase it.",
    ],
    oGotIt: "Got it",
    oPh: "e.g. Which country has the most black metal bands?",
    oAsk: "Ask",
    oTry: "Try",
    oShuffle: "Other questions",
    oDataLoading: "Loading the band data (about 6 MB)…",
    oDataError: "Couldn't load the band data. Check the connection and open the Oracle again.",
    oThinking: "Thinking…",
    oLoadingAlbums: "Loading the discographies…",
    oTook: (s: string) => `${s} s`,
    oUnderstood: "Understood as",
    oIntents: {
      bands: "bands",
      count: "count",
      top: "ranking",
      albums: "albums",
      lineup: "lineup",
      unsupported: "can't answer",
    },
    oGroupBy: {
      country: "by country",
      genre: "by genre",
      label: "by label",
      year: "by formation year",
      decade: "by decade",
      location: "by place",
      status: "by status",
      theme: "by lyrical theme",
    },
    oSorts: {
      relevance: "most relevant",
      reviews: "most reviewed",
      rating: "best rated",
      oldest: "oldest",
      newest: "newest",
      fewestReviews: "fewest reviews (with some)",
      lowestRating: "lowest rated",
    },
    oReviewsRange: (a: number | null, b: number | null) =>
      b === 0
        ? "no reviews"
        : a !== null && b !== null
          ? a === b
            ? `${a} ${plural(a, "review", "reviews")}`
            : `${a}–${b} reviews`
          : a !== null
            ? `${a} or more reviews`
            : `${b} reviews or fewer`,
    oRatingRange: (a: number | null, b: number | null) =>
      a !== null && b !== null ? `rated ${a}–${b}%` : a !== null ? `rated ${a}% or more` : `rated ${b}% or less`,
    oField: {
      band: "band",
      genre: "genre",
      country: "country",
      location: "place",
      themes: "themes",
      label: "label",
      member: "member",
      role: "role",
      album: "album",
      albumType: "type",
    },
    oReleased: (a: number | null, b: number | null) =>
      a && b
        ? a === b
          ? `released ${a}`
          : `released ${a}–${b}`
        : a
          ? `released ${a} or later`
          : `released ${b} or earlier`,
    oLimit: (n: number) => `top ${n}`,
    oNth: (n: number) => `no. ${n}`,
    oPure: "that genre only, unmixed",
    oUnsigned: "unsigned",
    oName: {
      exact: (v: string) => `named “${v}”`,
      prefix: (v: string) => `name starts with “${v}”`,
      contains: (v: string) => `name contains “${v}”`,
      suffix: (v: string) => `name ends with “${v}”`,
    },
    oBands: (n: number) => `${nf(n)} ${plural(n, "band", "bands")}`,
    oAlbums: (n: number) => `${nf(n)} ${plural(n, "album", "albums")}`,
    oShowing: (n: number) => `showing the first ${nf(n)}`,
    oNoBands: "No band matches.",
    oNoAlbums: "No album matches.",
    oNoMembers:
      "Nobody in this lineup plays that (Metal Archives lists live and session musicians apart). The whole lineup:",
    oNoLineupData: (n: number) =>
      `Lineups are only known for the 6,000 best known bands; ${nf(n)} ${plural(n, "band", "bands")} found ${plural(n, "has", "have")} none.`,
    oNoAlbumData: (n: number) =>
      `${nf(n)} ${plural(n, "band", "bands")} found ${plural(n, "has", "have")} no discography downloaded yet (new bands get theirs within a day).`,
    oUnsupported: {
      lyrics: "The Oracle doesn't have the lyrics (yet), only each band's lyrical themes.",
      similar: "The Oracle doesn't know which bands are similar or what fans listen to (yet).",
      covers: "The Oracle doesn't have the album covers (yet).",
      past_members:
        "The Oracle only knows each band's current (or last known) lineup, not former members or the order they joined.",
      tracks: "The Oracle doesn't have the songs of each album (yet).",
      other: "The Oracle can't answer that with the data it has.",
    },
    oCountryAsLocation: (v: string) => `“${v}” isn't a country in Metal Archives: searched as a place.`,
    oUnknownBand: (v: string) => `No band called “${v}” in Metal Archives (nor one with a close name).`,
    oFormedRow: (y: number) => `formed ${y}`,
  };
}

export type Messages = ReturnType<typeof english>;

function spanish(nf: (n: number) => string): Messages {
  return {
    loading: "Cargando…",
    searchPh: "Buscar bandas… p. ej. machete",
    searchAl: "Buscar bandas por nombre",
    formed: "Formadas",
    from: "desde",
    to: "hasta",
    formedFromAl: "Formadas desde el año",
    formedToAl: "Formadas hasta el año",
    yearsAl: "Año de formación",
    clearYears: "Quitar años",
    presetsAl: "Rangos rápidos",
    countryPh: "Buscar país…",
    countryAl: "Buscar país",
    mapAl: "Mapa del mundo coloreado según el género de metal con más bandas en cada país",
    loadingBands: "Cargando 202.692 bandas…",
    credData: "Datos",
    credUpdated: (day) => `actualizados el ${day}`,
    credGeo: "Geografía",
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    resetView: "Restablecer vista",
    playerAl: "Reproductor de fragmentos",
    modeTitle: "Cambiar entre el mapa y el juego de adivinar bandas",
    modeGame: "🎮 Juego",
    modeMap: "🗺️ Mapa",
    langTitle: "Language: view in English",
    intl: "Internacional (sin un único país)",
    status: ["", "Activa", "En pausa", "Separada", "Estado desconocido", "Cambió de nombre", "En disputa"],
    plNone: "Sin fragmento disponible",
    plPause: "Pausa",
    plPlay: "Escuchar 30 s",
    npClose: "Cerrar reproductor",
    npNext: "Siguiente canción",
    npStop: "Parar y cerrar",
    npPlay: "Reproducir",
    npPause: "Pausa",
    npBlocked: "El navegador ha bloqueado la reproducción",
    npUnavail: "Fragmentos no disponibles aquí (red bloqueada)",
    npVia: "fragmento vía Apple Music",
    maSearch: "Ver estas bandas en Metal Archives (con los mismos filtros)",
    otherGenre: "Otro género",
    yrRange: (a, b) => `formadas ${a}–${b}`,
    yrFrom: (a) => `formadas en ${a} o después`,
    yrTo: (b) => `formadas en ${b} o antes`,
    nameContains: (q) => `nombre contiene “${q}”`,
    matching: (q) => `que contienen “${q}”`,
    allEras: "todas las épocas",
    bands: (n) => `${nf(n)} ${plural(n, "banda", "bandas")}`,
    subRegion: "vista por regiones · aleja el zoom para volver a los países",
    subHint: "pulsa un país o acerca el zoom para ver regiones",
    legendT: "Género principal · por nº de bandas",
    legendBands: (n) => `${nf(n)} bandas · `,
    countries: (n) => `${n} ${plural(n, "país", "países")}`,
    legendNone: "No hay bandas en esta selección",
    genreFilterPh: "Filtrar por género… p. ej. doom",
    genreFilterAl: "Filtrar el mapa por género",
    genreAll: (q, n) => `Los ${n} géneros con “${q}”`,
    genreNoMatch: (q) => `Ningún género contiene “${q}”`,
    genreAny: (q) => `de cualquier género con “${q}”`,
    genreOne: (g) => `género: ${g}`,
    genreClear: "Quitar el filtro de género",
    genreOnly: (g) => `solo ${g}`,
    genreAnyOnly: (q) => `solo géneros con “${q}”`,
    genrePureOne: "Solo este género",
    genrePureAny: "Solo estos géneros",
    genrePureTip: "Deja fuera las bandas que también tocan otros géneros (p. ej. Gothic/Doom Metal)",
    heatT: "Bandas por país",
    heatCountries: (n) => `en ${n} ${plural(n, "país", "países")} · más claro = más bandas`,
    tipNone: "sin bandas",
    tipNoneSel: "sin bandas en esta selección",
    filterNote: " Con un filtro de años se excluyen las bandas sin año de formación conocido.",
    active: (n) => `${nf(n)} ${plural(n, "activa", "activas")}`,
    topGenres: "Géneros por número de bandas",
    pageRange: (from, to, total) => `${from}–${to} de ${total}`,
    pagePrev: "Página anterior",
    pageNext: "Página siguiente",
    noBandsIn: (u) => `No hay bandas en ${u} para esta selección.`,
    footOverlap: "Una banda cuenta una vez por cada género que toca, así que los totales se solapan.",
    unassigned: (n, c) =>
      ` ${nf(n)} bandas de ${c} no tienen una región identificable y solo aparecen en la ficha del país.`,
    close: "Cerrar",
    loadingList: "Cargando bandas…",
    genreSearchPh: (n) => `Busca entre sus ${n} géneros… p. ej. sludge`,
    genreSearchAl: "Buscar géneros en esta zona",
    genreMatches: (n) => `${n} ${plural(n, "género coincide", "géneros coinciden")} · # = puesto aquí`,
    genreNone: (q) => `Ningún género de aquí coincide con “${q}”.`,
    topRel: (n) => `${nf(n)} ${plural(n, "banda", "bandas")} · las más relevantes primero`,
    reviews: (n, avg) => `${nf(n)} ${plural(n, "reseña", "reseñas")} · ${avg}%`,
    formedY: (y) => `formada en ${y}`,
    noGenreBands: "No hay bandas de este género para esta selección.",
    relFoot:
      "Relevancia: número de reseñas en Metal Archives (55%), lo pronto que se añadió la banda al archivo (30%), tamaño del sello (10%) y lo documentada que está (5%).",
    matchingHead: (n, q) => `${nf(n)} ${plural(n, "banda contiene", "bandas contienen")} “${q}”`,
    clearSearch: "Borrar búsqueda",
    sorted: "por relevancia",
    showingMax: (n) => `Se muestran las ${n} más relevantes. Afina la búsqueda o los años para ver el resto.`,
    noNames: (filtered) => `Ningún nombre de banda contiene ese texto${filtered ? " con estos filtros" : ""}.`,
    loadingIndex: "Cargando el índice de bandas…",
    levels: [
      ["Clásicos absolutos", "Las bandas con más reseñas del archivo"],
      ["Muy conocidas", "Grandes nombres de cada escena"],
      ["Terreno de fans", "Tendrás que dominar los géneros"],
      ["Para entendidos", "Respetadas, pero lejos del mainstream"],
      ["Underground", "Sabiduría de tape-trader"],
    ],
    clues: ["Origen", "Formada", "Formación", "Disco", "Foto"],
    clueOf: (i, n) => `Pista ${i} de ${n}`,
    listenT: "¿Quién suena?",
    listenS: "Escucha el fragmento. ¿Atascado? Destapa una pista o escucha otra canción: cada cosa cuesta un punto.",
    noMore: "No quedan pistas",
    pastT: "Pistas hasta ahora",
    allT: "Las pistas",
    gEyebrow: "Modo juego",
    gTitle: "Adivina la banda",
    gRules: (r, m) =>
      `${r} rondas. Cada una empieza con un fragmento de 30 segundos. Si aciertas la banda ganas ${m} puntos; cada pista que destapes (ciudad y país, año de formación, la formación, un disco, una foto) resta uno, y también cada cambio de canción (hasta dos por ronda). Las pistas salen en orden aleatorio y un fallo destapa la siguiente.`,
    soundT: "Sube el volumen",
    soundS: "Cada ronda empieza con una canción. Escucha y adivina la banda.",
    soundTest: "Probar sonido",
    difficulty: "Dificultad",
    backMap: "Volver al mapa",
    start: "Empezar",
    round: (r, total, score) => `Ronda <b>${r}</b>/${total} · Puntos <b>${score}</b>`,
    picking: "Eligiendo banda…",
    noMusicT: "Sin música",
    noMusic: "No se ha podido cargar una canción para este nivel. Prueba de nuevo en un momento.",
    back: "Volver",
    retry: "Reintentar",
    clipPlay: "Reproducir el fragmento",
    clipPause: "Pausar el fragmento",
    nowPlaying: "Sonando: ¿quién es?",
    paused: "En pausa. Pulsa play para seguir escuchando",
    tapPlay: "Pulsa play para escuchar la canción",
    reveal: "Destapar pista · −1 punto",
    changeSong: (left) => `Otra canción · −1 punto <small>(${plural(left, "queda", "quedan")} ${left})</small>`,
    noSongs: "No hay más canciones",
    songTip: (n) => `Escucha otra canción de la misma banda, hasta ${n} veces por ronda`,
    songOf: (i, n) => `Canción ${i} de ${n}.`,
    worth: (n) => `Esta banda vale <b>${n}</b> ${plural(n, "punto", "puntos")} ahora.`,
    guessPh: "Nombre de la banda…",
    guessAl: "Tu respuesta",
    guess: "Probar",
    giveUp: "Me rindo",
    notIt: (v) => `No es “${v}”. Ahí va otra pista.`,
    pts: (n) => (n ? `+${n} ${plural(n, "punto", "puntos")}` : "Esta vez sin puntos"),
    quit: "Salir",
    finalBtn: "Ver puntuación final",
    next: "Siguiente ronda →",
    final: "Puntuación final",
    verdicts: [
      "La Encyclopaedia Metallum hecha persona.",
      "True. Kvlt. Fan.",
      "Nada mal. Sigue rebuscando en las cubetas.",
      "Alerta poser, pero hay esperanza.",
      "De vuelta a la tienda de discos.",
    ],
    changeLevel: "Cambiar nivel",
    again: "Jugar otra vez",
    shareHead: "🤘 Metal Atlas · Adivina la banda",
    shareLevel: (level, score, max, time) => `${level} · ${score}/${max} · ⏱ ${time}`,
    gameTime: (time) => `en ${time} de juego`,
    decimalMark: ",",
    shareCta: "¿Me superas?",
    shareWa: "Compartir en WhatsApp",
    shareCopy: "Copiar resultado",
    shareCopied: "¡Copiado!",
    shareNoCopy: "No se pudo copiar",
    fameT: "Muro de la fama",
    famePts: (n) => `${n} ${plural(n, "punto", "puntos")}`,
    famePh: "Tu alias",
    fameSave: "Guardar puntuación",
    fameHint:
      "De 3 a 16 letras, números o _. A igual puntuación gana la partida más rápida. Tu alias, puntuación y tiempo se guardan en CheddaBoards.",
    fameBadAlias: "Usa de 3 a 16 letras (sin tildes ni ñ), números o _.",
    fameSaving: "Guardando…",
    fameSaved: (name) => `Guardada como ${name}.`,
    fameSaveError: "No se pudo guardar la puntuación. Prueba de nuevo en un momento.",
    fameLoading: "Cargando…",
    fameEmpty: "Aún no hay puntuaciones en este nivel. ¡Sé el primero!",
    fameError: "No se pudo cargar el muro de la fama.",
    photoNa: "Foto no disponible",
    bandPhoto: "Foto de la banda",
    coverOf: (a) => `Portada de ${a}`,
    logoOf: (n) => `Logo de ${n}`,
    bandPhotoOf: (n) => `Foto de ${n}`,
    selfTitled: "(homónimo)",
    lineupHdr: (h) =>
      /last known/i.test(h)
        ? "(última formación conocida)"
        : /current/i.test(h)
          ? "(formación actual)"
          : /past/i.test(h)
            ? "(antiguos miembros)"
            : `(${h.toLowerCase()})`,
    // ---------- Oracle ----------
    modeOracle: "👁️ Oráculo",
    oracleTitle: "Hazle preguntas a los datos con tus palabras",
    oTitle: "El Oráculo",
    oLead: "Pregunta lo que quieras sobre las 200.000 bandas de Metal Archives, en español o en inglés.",
    oHow: "¿Cómo funciona?",
    oIntroTitle: "Antes de empezar",
    oIntro: [
      "<b>Funciona en tu navegador, sin IA.</b> Unas reglas convierten tu pregunta en una búsqueda sobre los datos de Metal Archives. Entiende preguntas como las de los ejemplos: géneros, países, ciudades, años, temáticas, sellos, reseñas, formaciones y discos. Tus preguntas no salen de tu ordenador.",
      "<b>Descarga unos 6 MB</b> de datos de las bandas al abrirlo (ojo si vas con datos móviles), más las discografías que necesite una pregunta sobre discos; después, las respuestas son instantáneas.",
      "<b>Qué sabe:</b> género, país, ciudad, año de formación, estado, temática de las letras, sello, reseñas y discografía de todas las bandas; la formación actual de las 6.000 más conocidas.",
      "<b>Qué no sabe (todavía):</b> letras, canciones, antiguos miembros, bandas parecidas ni portadas.",
      "<b>Puede entender mal la pregunta.</b> Cada respuesta muestra cómo la ha entendido, para que puedas reformularla.",
    ],
    oGotIt: "Entendido",
    oPh: "p. ej. ¿Qué país tiene más bandas de black metal?",
    oAsk: "Preguntar",
    oTry: "Prueba",
    oShuffle: "Otras preguntas",
    oDataLoading: "Cargando los datos de las bandas (unos 6 MB)…",
    oDataError: "No se han podido cargar los datos. Revisa la conexión y vuelve a abrir el Oráculo.",
    oThinking: "Pensando…",
    oLoadingAlbums: "Cargando las discografías…",
    oTook: (s) => `${s} s`,
    oUnderstood: "Entendido como",
    oIntents: {
      bands: "bandas",
      count: "recuento",
      top: "ranking",
      albums: "discos",
      lineup: "formación",
      unsupported: "sin respuesta",
    },
    oGroupBy: {
      country: "por país",
      genre: "por género",
      label: "por sello",
      year: "por año de formación",
      decade: "por década",
      location: "por lugar",
      status: "por estado",
      theme: "por temática",
    },
    oSorts: {
      relevance: "más relevantes",
      reviews: "más reseñadas",
      rating: "mejor valoradas",
      oldest: "más antiguas",
      newest: "más recientes",
      fewestReviews: "menos reseñadas (con alguna)",
      lowestRating: "peor valoradas",
    },
    oReviewsRange: (a, b) =>
      b === 0
        ? "sin reseñas"
        : a !== null && b !== null
          ? a === b
            ? `${a} ${plural(a, "reseña", "reseñas")}`
            : `${a}–${b} reseñas`
          : a !== null
            ? `${a} reseñas o más`
            : `${b} reseñas o menos`,
    oRatingRange: (a, b) =>
      a !== null && b !== null
        ? `valoración ${a}–${b} %`
        : a !== null
          ? `valoración ${a} % o más`
          : `valoración ${b} % o menos`,
    oField: {
      band: "banda",
      genre: "género",
      country: "país",
      location: "lugar",
      themes: "temática",
      label: "sello",
      member: "miembro",
      role: "instrumento",
      album: "disco",
      albumType: "tipo",
    },
    oReleased: (a, b) =>
      a && b
        ? a === b
          ? `publicado en ${a}`
          : `publicado ${a}–${b}`
        : a
          ? `publicado en ${a} o después`
          : `publicado en ${b} o antes`,
    oLimit: (n) => `top ${n}`,
    oNth: (n) => `n.º ${n}`,
    oPure: "solo ese género, sin mezclas",
    oUnsigned: "sin sello",
    oName: {
      exact: (v) => `se llama «${v}»`,
      prefix: (v) => `nombre empieza por «${v}»`,
      contains: (v) => `nombre contiene «${v}»`,
      suffix: (v) => `nombre termina en «${v}»`,
    },
    oBands: (n) => `${nf(n)} ${plural(n, "banda", "bandas")}`,
    oAlbums: (n) => `${nf(n)} ${plural(n, "disco", "discos")}`,
    oShowing: (n) => `se muestran las ${nf(n)} primeras`,
    oNoBands: "Ninguna banda cumple eso.",
    oNoAlbums: "Ningún disco cumple eso.",
    oNoMembers:
      "Nadie de esta formación toca eso (Metal Archives pone aparte a los músicos de directo y de sesión). La formación completa:",
    oNoLineupData: (n) =>
      `Solo se conoce la formación de las 6.000 bandas más conocidas; ${nf(n)} de las encontradas no la ${plural(n, "tiene", "tienen")}.`,
    oNoAlbumData: (n) =>
      `${nf(n)} de las bandas encontradas no ${plural(n, "tiene", "tienen")} aún la discografía descargada (las nuevas la reciben en un día).`,
    oUnsupported: {
      lyrics: "El Oráculo no tiene las letras (todavía), solo la temática de cada banda.",
      similar: "El Oráculo no sabe qué bandas se parecen ni qué escuchan sus fans (todavía).",
      covers: "El Oráculo no tiene las portadas de los discos (todavía).",
      past_members:
        "El Oráculo solo conoce la formación actual (o la última conocida) de cada banda, no los antiguos miembros ni el orden en que entraron.",
      tracks: "El Oráculo no tiene las canciones de cada disco (todavía).",
      other: "El Oráculo no puede responder a eso con los datos que tiene.",
    },
    oCountryAsLocation: (v) => `“${v}” no es un país en Metal Archives: lo he buscado como lugar.`,
    oUnknownBand: (v) => `No encuentro ninguna banda llamada “${v}” en Metal Archives (ni con un nombre parecido).`,
    oFormedRow: (y) => `formada en ${y}`,
  };
}

type MessageArgs<K extends keyof Messages> = Messages[K] extends (...args: infer A) => string ? A : [];
type MessageValue<K extends keyof Messages> = Messages[K] extends (...args: never[]) => infer R ? R : Messages[K];
export type Translate = <K extends keyof Messages>(key: K, ...args: MessageArgs<K>) => MessageValue<K>;

export function messages(lang: Lang, nf: (n: number) => string): Messages {
  return lang === "es" ? spanish(nf) : english(nf);
}

export function translator(lang: Lang, nf: (n: number) => string): Translate {
  const table = messages(lang, nf);
  return ((key: keyof Messages, ...args: unknown[]) => {
    const value = table[key];
    return typeof value === "function" ? (value as (...a: unknown[]) => string)(...args) : value;
  }) as Translate;
}

const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);

/** The saved choice, else the first supported browser language, else English. */
export function detectLang(saved: string | null, browserLanguages: readonly string[]): Lang {
  if (isLang(saved)) return saved;
  return browserLanguages.map((l) => l.slice(0, 2).toLowerCase()).find(isLang) ?? "en";
}

export function savedLang(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked (private mode, sandboxed frames)
  }
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // storage blocked: the choice lasts until the reload only
  }
}

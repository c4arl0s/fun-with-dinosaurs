(() => {
  "use strict";

  const DB = window.DINO_DB;
  if (!DB) {
    document.getElementById("main").textContent =
      "Could not load data/dinosaurs.js. Run: python3 scripts/build_data.py";
    return;
  }

  const DINOS = DB.dinosaurs;
  const BY_ID = Object.fromEntries(DINOS.map((d) => [d.id, d]));
  const CONTINENTS = DB.continents;
  const COUNTRIES = DB.countries; // English name -> { continent, flag }
  const COUNTRY_NAMES = Object.keys(COUNTRIES);

  const CHOICES_BY_DIFFICULTY = { easy: 3, normal: 4, hard: 6 };
  const CONTINENT_ICON = {
    "North America": "🌎", "South America": "🌎", Europe: "🌍", Africa: "🌍",
    Asia: "🌏", Australia: "🦘", Antarctica: "🐧",
  };
  const MODE_ICON = { name: "❓", continent: "🌍", dino: "🦕", country: "⛏️" };
  const DIET_ICON = { Carnivore: "🥩", Herbivore: "🌿", Omnivore: "🍓", Piscivore: "🐟" };
  const RANKS = [
    { min: 1, key: "rankChampion", icon: "👑" },
    { min: 0.7, key: "rankRanger", icon: "🏅" },
    { min: 0.4, key: "rankRaptor", icon: "🦖" },
    { min: 0, key: "rankEgg", icon: "🥚" },
  ];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  // ---------- words (English and Spanish) ----------
  // Plain strings fill the page (elements with data-i18n="key"); functions
  // build sentences with names and numbers in them.
  const half = (n) => {
    const r = Math.round(n * 2) / 2;
    const whole = Math.floor(r);
    return r % 1 ? `${whole || ""}½` : String(whole);
  };
  const STRINGS = {
    en: {
      skip: "Skip to main content",
      brand: "Dino Explorer",
      navLabel: "Primary",
      navPlay: "Play",
      navBook: "Dino Book",
      sound: "Sound",
      setupTitle: "Where did the dinosaurs live?",
      setupLead: "Become a dino explorer! Dinosaur fossils have been dug up all over the world. Can you guess where each one lived?",
      nameLabel: "What's your name, explorer?",
      step1: "Pick a game",
      step2: "How many questions?",
      step3: "How hard?",
      step4: "Where do you want to explore?",
      modeNameTitle: "Guess the dino!",
      modeNameDesc: "See a picture. Pick its name.",
      modeContinentTitle: "Where did it live?",
      modeContinentDesc: "See a dinosaur. Pick its continent.",
      modeDinoTitle: "Who lived here?",
      modeDinoDesc: "See a country. Pick the dinosaur.",
      modeCountryTitle: "Fossil hunter",
      modeCountryDesc: "Pick the country where it was dug up.",
      modeMixedTitle: "Surprise me!",
      modeMixedDesc: "A mix of all four games.",
      easy: "Easy",
      medium: "Medium",
      hard: "T. rex hard",
      go: "Let's go!",
      errContinents: "Pick at least one place to explore!",
      score: "Score",
      inARow: "In a row",
      quit: "Quit",
      kbdHint: "Tip: you can press the number keys to answer.",
      next: "Next dino",
      seeScore: "See my score",
      yourRank: "You are a",
      mostInARow: "Most in a row:",
      yourBest: "Your best:",
      playAgain: "Play again",
      newGame: "Pick a new game",
      openBook: "Open the Dino Book",
      found: "Dinos you found",
      learn: "Let's learn these ones",
      bookTitle: "The Dino Book",
      bookLead: "Every dinosaur in the game and where its fossils were found. The continents were in different places back then, but these are the places you'd go to dig them up today!",
      continentLabel: "Continent",
      allContinents: "All continents",
      findLabel: "Find a dino",
      footer1: "Fossil places use today's continents and countries. Sizes and dates are approximate.",
      footer2a: "Dinosaur pictures come from",
      footer2b: "Many are by TotalDino, and every artist and license is listed in the Dino Book.",
      titles: {
        setup: "Dino Explorer | Fun with Dinosaurs",
        game: "Playing | Dino Explorer",
        results: "Your score | Dino Explorer",
        explore: "Dino Book | Dino Explorer",
      },
      modeTag: { name: "Guess the dino!", continent: "Where did it live?", dino: "Who lived here?", country: "Fossil hunter" },
      promptName: () => "What is this dinosaur's name?",
      promptContinent: (dino) => `Where did ${dino} live?`,
      promptDino: (country) => `Which dinosaur's fossils were found in ${country}?`,
      promptCountry: (dino) => `In which country were ${dino} fossils dug up?`,
      mystery: "Mystery dinosaur",
      clueMeaning: "Name means",
      clueHint: "Hint: its name means",
      clueLived: "Lived",
      clueLivedIn: "Lived in",
      clueAte: "Ate",
      and: "and",
      diet: { Carnivore: "Meat-eater", Herbivore: "Plant-eater", Omnivore: "Ate plants and meat", Piscivore: "Fish-eater" },
      cheers: ["ROAR! You got it!", "Dino-mite!", "Roar-some!", "You dug it up!", "Awesome!", "Fossil-tastic!"],
      greatJob: (name) => ` Great job, ${name}!`,
      streak: (n) => ` That's ${n} in a row! 🔥`,
      oops: (answer) => `Oops! The answer is ${answer}.`,
      factLivedIn: "Lived in",
      factSite: "Dig site",
      factWhen: "When",
      factAte: "Ate",
      factSize: "Size",
      mya: (a, b) => `${a === b ? a : `${a}–${b}`} million years ago`,
      size: (m) => {
        if (m >= 10) { const n = m / 12; return `🚌 About ${half(n)} school bus${n >= 1.25 ? "es" : ""} long`; }
        if (m >= 3) { const n = m / 4.5; return `🚗 About ${half(n)} car${n >= 1.25 ? "s" : ""} long`; }
        if (m >= 1.2) return `🧒 About as long as ${half(m / 1.3)} kids lying head to toe`;
        return "🐔 Smaller than you! About the size of a big chicken";
      },
      picture: "Picture:",
      questionOf: (i, n) => `Question ${i} of ${n}`,
      reviewName: (dino) => `This one is ${dino}`,
      reviewDino: (dino, country) => `${dino} was found in ${country}`,
      answerIs: "Answer:",
      explorer: "explorer",
      resultsTitle: (pct, name) =>
        pct === 1 ? `PERFECT, ${name}!` : pct >= 0.7 ? `Amazing, ${name}!` : pct >= 0.4 ? `Nice digging, ${name}!` : `Good try, ${name}!`,
      resultsMsg: (pct) =>
        pct === 1 ? "You found every single fossil. You're a real paleontologist!"
        : pct >= 0.7 ? "You really know your dinosaurs!"
        : pct >= 0.4 ? "A few more digs and you'll be a dino expert!"
        : "Every paleontologist starts somewhere. Look in the Dino Book and try again!",
      rankChampion: "T. rex Champion",
      rankRanger: "Dino Ranger",
      rankRaptor: "Baby Raptor",
      rankEgg: "Dino Egg",
      stars: (n) => `${n} out of 3 stars`,
      dinosCount: (n) => `${n} dinos`,
      bookCount: (n, continent, term) =>
        `${n} dinosaur${n === 1 ? "" : "s"}${continent ? ` from ${continent}` : ""}${term ? ` matching “${term}”` : ""}`,
    },

    es: {
      skip: "Saltar al contenido principal",
      brand: "Dino Explorador",
      navLabel: "Principal",
      navPlay: "Jugar",
      navBook: "Libro de Dinos",
      sound: "Sonido",
      setupTitle: "¿Dónde vivían los dinosaurios?",
      setupLead: "¡Conviértete en un explorador de dinosaurios! Se han desenterrado fósiles de dinosaurios por todo el mundo. ¿Puedes adivinar dónde vivía cada uno?",
      nameLabel: "¿Cómo te llamas, explorador?",
      step1: "Elige un juego",
      step2: "¿Cuántas preguntas?",
      step3: "¿Qué tan difícil?",
      step4: "¿Dónde quieres explorar?",
      modeNameTitle: "¡Adivina el dino!",
      modeNameDesc: "Mira la imagen. Elige su nombre.",
      modeContinentTitle: "¿Dónde vivía?",
      modeContinentDesc: "Mira un dinosaurio. Elige su continente.",
      modeDinoTitle: "¿Quién vivía aquí?",
      modeDinoDesc: "Mira un país. Elige el dinosaurio.",
      modeCountryTitle: "Cazador de fósiles",
      modeCountryDesc: "Elige el país donde lo desenterraron.",
      modeMixedTitle: "¡Sorpréndeme!",
      modeMixedDesc: "Una mezcla de los cuatro juegos.",
      easy: "Fácil",
      medium: "Medio",
      hard: "Difícil T. rex",
      go: "¡Vamos!",
      errContinents: "¡Elige al menos un lugar para explorar!",
      score: "Puntos",
      inARow: "Seguidas",
      quit: "Salir",
      kbdHint: "Truco: puedes usar las teclas de números para responder.",
      next: "Siguiente dino",
      seeScore: "Ver mis puntos",
      yourRank: "Tu rango:",
      mostInARow: "Más seguidas:",
      yourBest: "Tu mejor marca:",
      playAgain: "Jugar otra vez",
      newGame: "Elegir otro juego",
      openBook: "Abrir el Libro de Dinos",
      found: "Dinos que encontraste",
      learn: "Aprendamos estos",
      bookTitle: "El Libro de Dinos",
      bookLead: "Todos los dinosaurios del juego y dónde se encontraron sus fósiles. En esa época los continentes estaban en otros lugares, ¡pero aquí es donde irías hoy a desenterrarlos!",
      continentLabel: "Continente",
      allContinents: "Todos los continentes",
      findLabel: "Busca un dino",
      footer1: "Los lugares de los fósiles usan los continentes y países de hoy. Los tamaños y las fechas son aproximados.",
      footer2a: "Las imágenes de dinosaurios vienen de",
      footer2b: "Muchas son de TotalDino, y cada artista y licencia aparece en el Libro de Dinos.",
      titles: {
        setup: "Dino Explorador | Diversión con dinosaurios",
        game: "Jugando | Dino Explorador",
        results: "Tus puntos | Dino Explorador",
        explore: "Libro de Dinos | Dino Explorador",
      },
      modeTag: { name: "¡Adivina el dino!", continent: "¿Dónde vivía?", dino: "¿Quién vivía aquí?", country: "Cazador de fósiles" },
      promptName: () => "¿Cómo se llama este dinosaurio?",
      promptContinent: (dino) => `¿Dónde vivía el ${dino}?`,
      promptDino: (country) => `¿De qué dinosaurio se encontraron fósiles en ${country}?`,
      promptCountry: (dino) => `¿En qué país se desenterraron fósiles de ${dino}?`,
      mystery: "Dinosaurio misterioso",
      clueMeaning: "Su nombre significa",
      clueHint: "Pista: su nombre significa",
      clueLived: "Época",
      clueLivedIn: "Vivió en",
      clueAte: "Comía",
      and: "y",
      diet: { Carnivore: "Carnívoro", Herbivore: "Herbívoro", Omnivore: "Comía plantas y carne", Piscivore: "Comía peces" },
      cheers: ["¡ROAR! ¡Lo lograste!", "¡Dino-genial!", "¡Rugi-increíble!", "¡Lo desenterraste!", "¡Increíble!", "¡Fósil-tástico!"],
      greatJob: (name) => ` ¡Buen trabajo, ${name}!`,
      streak: (n) => ` ¡Llevas ${n} seguidas! 🔥`,
      oops: (answer) => `¡Ups! La respuesta es ${answer}.`,
      factLivedIn: "Vivió en",
      factSite: "Excavación",
      factWhen: "Cuándo",
      factAte: "Comía",
      factSize: "Tamaño",
      mya: (a, b) => `hace ${a === b ? a : `${a}–${b}`} millones de años`,
      size: (m) => {
        if (m >= 10) { const n = m / 12; return `🚌 Como ${half(n)} autobús${n >= 1.25 ? "es" : ""} escolar${n >= 1.25 ? "es" : ""} de largo`; }
        if (m >= 3) { const n = m / 4.5; return `🚗 Como ${half(n)} auto${n >= 1.25 ? "s" : ""} de largo`; }
        if (m >= 1.2) return `🧒 Tan largo como ${half(m / 1.3)} niños acostados en fila`;
        return "🐔 ¡Más pequeño que tú! Como una gallina grande";
      },
      picture: "Imagen:",
      questionOf: (i, n) => `Pregunta ${i} de ${n}`,
      reviewName: (dino) => `Este es el ${dino}`,
      reviewDino: (dino, country) => `El ${dino} se encontró en ${country}`,
      answerIs: "Respuesta:",
      explorer: "explorador",
      resultsTitle: (pct, name) =>
        pct === 1 ? `¡PERFECTO, ${name}!` : pct >= 0.7 ? `¡Increíble, ${name}!` : pct >= 0.4 ? `¡Buena excavación, ${name}!` : `¡Buen intento, ${name}!`,
      resultsMsg: (pct) =>
        pct === 1 ? "Encontraste todos los fósiles. ¡Eres un verdadero paleontólogo!"
        : pct >= 0.7 ? "¡De verdad conoces a los dinosaurios!"
        : pct >= 0.4 ? "¡Unas cuantas excavaciones más y serás experto en dinos!"
        : "Todo paleontólogo empieza en algún lugar. ¡Mira el Libro de Dinos e inténtalo otra vez!",
      rankChampion: "Campeón T. rex",
      rankRanger: "Guardián Dino",
      rankRaptor: "Bebé Raptor",
      rankEgg: "Huevo de Dino",
      stars: (n) => `${n} de 3 estrellas`,
      dinosCount: (n) => `${n} dinos`,
      bookCount: (n, continent, term) =>
        `${n} dinosaurio${n === 1 ? "" : "s"}${continent ? ` de ${continent}` : ""}${term ? ` que ${n === 1 ? "coincide" : "coinciden"} con “${term}”` : ""}`,
    },
  };

  let lang = "en";
  try { if (localStorage.getItem("dino-lang") === "es") lang = "es"; } catch { /* ignore */ }
  const S = () => STRINGS[lang];

  // Names of things in the current language.
  const tr = (d) => (lang === "en" ? d : d[lang] ?? d);
  const dName = (d) => tr(d).name;
  const dMeaning = (d) => tr(d).meaning;
  const dSite = (d) => tr(d).site;
  const dFact = (d) => tr(d).fact;
  const table = (kind, key) => (lang === "en" ? key : DB.i18n?.[lang]?.[kind]?.[key] ?? key);
  const cName = (c) => table("continents", c);
  const kName = (c) => table("countries", c);
  const pName = (p) => table("periods", p);
  const dietLabel = (diet) => `${DIET_ICON[diet]} ${S().diet[diet]}`;
  const joinAnd = (items) => items.join(` ${S().and} `);

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const el = (tag, props = {}, children = []) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "dataset") Object.assign(node.dataset, v);
      else node.setAttribute(k, v === true ? "" : v);
    }
    for (const c of [].concat(children)) {
      if (c != null && c !== false) node.append(c);
    }
    return node;
  };
  const dinoEmoji = (d) => (d.diet === "Herbivore" ? "🦕" : "🦖");
  const flagOf = (country) => COUNTRIES[country]?.flag ?? "";
  const chip = (continent) => el("span", { class: "chip", dataset: { continent }, text: cName(continent) });
  const countryList = (d) => d.countries.map((c) => `${flagOf(c)} ${kName(c)}`).join(", ");

  // Picture of a dinosaur. Pictures with see-through backgrounds sit right
  // on the scenery; the rest get a white photo frame.
  function dinoImg(d, { alt = dName(d), cls = "", lazy = false, priority = false } = {}) {
    if (!d.image) {
      return el("span", { class: `dino-emoji-fallback ${cls}`, role: alt ? "img" : null, "aria-label": alt || null, "aria-hidden": alt ? null : "true", text: dinoEmoji(d) });
    }
    return el("img", {
      src: d.image.file,
      alt,
      width: d.image.width,
      height: d.image.height,
      class: `dino-img ${d.image.clear ? "is-clear" : "is-framed"} ${cls}`,
      loading: lazy ? "lazy" : null,
      fetchpriority: priority ? "high" : null,
      decoding: "async",
    });
  }

  function credit(d) {
    if (!d.image) return null;
    const artist = d.image.artist.length > 50 ? d.image.artist.slice(0, 47) + "…" : d.image.artist;
    return el("p", { class: "credit" }, [
      `${S().picture} `,
      el("a", { href: d.image.source, target: "_blank", rel: "noopener", text: artist }),
      ` · ${d.image.license}`,
    ]);
  }

  // Take items from the preferred list first, then fill from the rest.
  function takeDistractors(preferred, rest, count) {
    const out = shuffle(preferred).slice(0, count);
    if (out.length < count) {
      const extra = shuffle(rest.filter((x) => !out.includes(x)));
      out.push(...extra.slice(0, count - out.length));
    }
    return out;
  }

  // ---------- sound (made with Web Audio, no files needed) ----------
  const Sound = {
    ctx: null,
    on: localStorage.getItem("dino-sound") !== "off",
    play(kind) {
      if (!this.on) return;
      try {
        this.ctx ??= new AudioContext();
        const tunes = {
          correct: [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.18]],
          wrong: [[311, 0.16], [233, 0.28]],
          finish: [[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.2], [784, 0.12], [1047, 0.35]],
        }[kind];
        let t = this.ctx.currentTime + 0.02;
        for (const [freq, dur] of tunes) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = kind === "wrong" ? "sawtooth" : "triangle";
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(kind === "wrong" ? 0.08 : 0.2, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          osc.connect(gain).connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + dur + 0.05);
          t += dur * 0.9;
        }
      } catch { /* audio not available */ }
    },
  };

  function celebrate() {
    if (reducedMotion.matches) return;
    const layer = $("confetti");
    const bits = ["⭐", "🦴", "🌿", "🎉", "🦕", "🦖", "✨", "🥚"];
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 120 + Math.random() * 220;
      layer.append(el("span", {
        class: "confetti-bit",
        text: pick(bits),
        style: `--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist - 80}px;--r:${Math.random() * 720 - 360}deg;--d:${0.7 + Math.random() * 0.5}s`,
      }));
    }
    setTimeout(() => layer.replaceChildren(), 1400);
  }

  // ---------- questions ----------
  // A question only stores *what* is asked, using language-neutral values
  // (dinosaur ids, English continent and country keys). All the words are
  // made when it is shown, so switching language mid-game just works.
  const BODY_TYPE = {
    Theropod: "hunter", "Early saurischian": "hunter",
    Sauropod: "long-neck", Sauropodomorph: "long-neck",
    Hadrosaur: "beaked", Ornithopod: "beaked", "Early ornithischian": "beaked",
    Stegosaur: "armored", Ankylosaur: "armored",
    Ceratopsian: "horned", Pachycephalosaur: "horned",
  };
  const bodyOf = (d) => BODY_TYPE[d.group] ?? d.group;

  function buildNameQuestion(dino, difficulty) {
    const n = CHOICES_BY_DIFFICULTY[difficulty] - 1;
    const others = DINOS.filter((d) => d !== dino);
    let distractors;
    if (difficulty === "easy") {
      // Dinosaurs with a very different body shape.
      distractors = takeDistractors(others.filter((d) => bodyOf(d) !== bodyOf(dino)), others, n);
    } else if (difficulty === "hard") {
      // Look-alikes with the same body shape are the trickiest.
      distractors = takeDistractors(others.filter((d) => bodyOf(d) === bodyOf(dino)), others, n);
    } else {
      distractors = takeDistractors(others, [], n);
    }
    return { mode: "name", dino, hint: difficulty === "easy", kind: "dino", answer: dino.id, values: shuffle([dino, ...distractors]).map((d) => d.id) };
  }

  function buildContinentQuestion(dino, difficulty) {
    const answer = pick(dino.continents);
    const others = CONTINENTS.filter((c) => !dino.continents.includes(c));
    const distractors = shuffle(others).slice(0, CHOICES_BY_DIFFICULTY[difficulty] - 1);
    return { mode: "continent", dino, kind: "continent", answer, values: shuffle([answer, ...distractors]) };
  }

  function buildDinoQuestion(dino, difficulty) {
    const country = pick(dino.countries);
    const continent = COUNTRIES[country].continent;
    const n = CHOICES_BY_DIFFICULTY[difficulty] - 1;
    const notHere = DINOS.filter((d) => !d.countries.includes(country));
    let distractors;
    if (difficulty === "easy") {
      distractors = takeDistractors(notHere.filter((d) => !d.continents.includes(continent)), notHere, n);
    } else if (difficulty === "hard") {
      // Neighbors from the same continent (but not this country) are trickier.
      distractors = takeDistractors(notHere.filter((d) => d.continents.includes(continent)), notHere, n);
    } else {
      distractors = takeDistractors(notHere, [], n);
    }
    return { mode: "dino", dino, country, kind: "dino", answer: dino.id, values: shuffle([dino, ...distractors]).map((d) => d.id) };
  }

  function buildCountryQuestion(dino, difficulty) {
    const answer = pick(dino.countries);
    const n = CHOICES_BY_DIFFICULTY[difficulty] - 1;
    const others = COUNTRY_NAMES.filter((c) => !dino.countries.includes(c));
    const sameContinent = others.filter((c) => dino.continents.includes(COUNTRIES[c].continent));
    const elsewhere = others.filter((c) => !sameContinent.includes(c));
    let distractors;
    if (difficulty === "easy") distractors = takeDistractors(elsewhere, others, n);
    else if (difficulty === "hard") distractors = takeDistractors(sameContinent, others, n);
    else distractors = takeDistractors(others, [], n);
    return { mode: "country", dino, kind: "country", answer, values: shuffle([answer, ...distractors]) };
  }

  const BUILDERS = {
    name: buildNameQuestion,
    continent: buildContinentQuestion,
    dino: buildDinoQuestion,
    country: buildCountryQuestion,
  };

  // Words for a question, in the current language.
  const optionLabel = (q, value) =>
    q.kind === "dino" ? dName(BY_ID[value]) : q.kind === "continent" ? cName(value) : kName(value);

  function promptFor(q) {
    const s = S();
    if (q.mode === "name") return s.promptName();
    if (q.mode === "continent") return s.promptContinent(dName(q.dino));
    if (q.mode === "dino") return s.promptDino(kName(q.country));
    return s.promptCountry(dName(q.dino));
  }

  function cluesFor(q) {
    const s = S();
    const d = q.dino;
    if (q.mode === "name") {
      const clues = [[s.clueLivedIn, joinAnd(d.continents.map(cName))], [s.clueAte, dietLabel(d.diet)]];
      if (q.hint) clues.unshift([s.clueHint, `“${dMeaning(d)}”`]);
      return clues;
    }
    if (q.mode === "dino") return [[s.clueLived, pName(d.period)]];
    return [[s.clueMeaning, `“${dMeaning(d)}”`], [s.clueLived, pName(d.period)], [s.clueAte, dietLabel(d.diet)]];
  }

  function reviewFor(q) {
    const s = S();
    const d = q.dino;
    if (q.mode === "name") return s.reviewName(dName(d));
    if (q.mode === "continent") return joinAnd(d.continents.map(cName));
    if (q.mode === "dino") return s.reviewDino(dName(d), kName(q.country));
    return d.countries.map(kName).join(", ");
  }

  // ---------- state ----------
  const state = {
    view: "setup",
    settings: null,
    questions: [],
    results: [], // true / false per question
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    answered: false,
    picked: null,
    cheer: 0,
    best: 0,
  };

  // ---------- views ----------
  const VIEWS = ["setup", "game", "results", "explore"];
  function showView(name) {
    state.view = name;
    for (const v of VIEWS) $(`view-${v}`).hidden = v !== name;
    const navTarget = name === "explore" ? "explore" : "setup";
    for (const btn of document.querySelectorAll(".nav-btn[data-nav]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.nav === navTarget));
    }
    document.title = S().titles[name];
    window.scrollTo({ top: 0 });
  }
  const focusHeading = (id) => $(id).focus();

  // ---------- language ----------
  function applyLanguage() {
    const s = S();
    document.documentElement.lang = lang;
    for (const node of document.querySelectorAll("[data-i18n]")) {
      node.textContent = s[node.dataset.i18n];
    }
    for (const node of document.querySelectorAll("[data-i18n-aria-label]")) {
      node.setAttribute("aria-label", s[node.dataset.i18nAriaLabel]);
    }
    document.title = s.titles[state.view];
    $("lang-switch").checked = lang === "es";

    renderContinentOptions();
    renderContinentFilter();
    buildExplore();
    filterExplore();

    if (state.view === "game" && state.questions.length) {
      renderQuestion({ focus: false });
      if (state.answered) renderAnswerState();
    }
    if (state.view === "results") renderResults();
    if ($("setup-error").textContent) $("setup-error").textContent = s.errContinents;
  }

  function setLanguage(next) {
    lang = next;
    try { localStorage.setItem("dino-lang", lang); } catch { /* ignore */ }
    applyLanguage();
  }

  // ---------- setup ----------
  function renderContinentOptions() {
    const wrap = $("continent-options");
    const checked = new Set(
      wrap.children.length
        ? [...wrap.querySelectorAll("input:checked")].map((i) => i.value)
        : CONTINENTS
    );
    const focused = document.activeElement?.closest?.("#continent-options input")?.value;
    wrap.replaceChildren(
      ...CONTINENTS.map((c) => {
        const count = DINOS.filter((d) => d.continents.includes(c)).length;
        return el("label", { class: "continent-tile", dataset: { continent: c } }, [
          el("input", { type: "checkbox", name: "continents", value: c, checked: checked.has(c) }),
          el("span", { class: "tile-body" }, [
            el("span", { class: "tile-icon", "aria-hidden": "true", text: CONTINENT_ICON[c] }),
            el("span", { class: "tile-name", text: cName(c) }),
            el("span", { class: "tile-count", text: S().dinosCount(count) }),
          ]),
        ]);
      })
    );
    if (focused) wrap.querySelector(`input[value="${focused}"]`)?.focus();
  }

  const playerName = () => $("player-name").value.trim();

  function readSettings() {
    const data = new FormData($("setup-form"));
    return {
      mode: data.get("mode"),
      rounds: Number(data.get("rounds")),
      difficulty: data.get("difficulty"),
      continents: data.getAll("continents"),
    };
  }

  function startGame(settings) {
    const pool = DINOS.filter((d) => d.continents.some((c) => settings.continents.includes(c)));
    const chosen = shuffle(pool).slice(0, Math.min(settings.rounds, pool.length));
    const modes = Object.keys(BUILDERS);
    Object.assign(state, {
      settings,
      questions: chosen.map((d) => BUILDERS[settings.mode === "mixed" ? pick(modes) : settings.mode](d, settings.difficulty)),
      results: [],
      index: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
    });
    $("egg-trail").replaceChildren(...state.questions.map(() => el("li", { class: "egg" })));
    showView("game");
    renderQuestion();
  }

  // ---------- game ----------
  function renderTrail() {
    [...$("egg-trail").children].forEach((li, i) => {
      const r = state.results[i];
      li.className = `egg ${r === true ? "good" : r === false ? "bad" : i === state.index ? "current" : "pending"}`;
      li.textContent = r === true ? "🐣" : r === false ? "🦴" : "🥚";
    });
    $("q-count").textContent = S().questionOf(state.index + 1, state.questions.length);
    $("score").textContent = state.score;
    $("streak").textContent = state.streak;
  }

  function renderHero(q) {
    const hero = $("hero");
    if (q.mode === "dino") {
      const continent = COUNTRIES[q.country].continent;
      hero.dataset.continent = continent;
      hero.className = "hero hero-place";
      hero.replaceChildren(
        el("span", { class: "place-flag", "aria-hidden": "true", text: flagOf(q.country) }),
        el("span", { class: "place-name", text: kName(q.country) }),
        ...(q.country !== continent ? [chip(continent)] : [])
      );
    } else {
      hero.dataset.continent = "";
      hero.className = "hero hero-dino";
      const alt = q.mode === "name" ? S().mystery : dName(q.dino);
      hero.replaceChildren(dinoImg(q.dino, { alt, priority: true, cls: "hero-img" }));
    }
  }

  function renderQuestion({ focus = true } = {}) {
    const q = state.questions[state.index];
    if (focus) {
      state.answered = false;
      state.picked = null;
    }
    renderTrail();
    $("mode-tag").textContent = `${MODE_ICON[q.mode]} ${S().modeTag[q.mode]}`;
    renderHero(q);
    $("question-title").textContent = promptFor(q);
    $("clues").replaceChildren(
      ...cluesFor(q).map(([k, v]) => el("div", {}, [el("dt", { text: k }), el("dd", { text: v })]))
    );

    const choices = $("choices");
    const pictures = q.mode === "dino";
    choices.className = `choices ${pictures ? "picture-choices" : ""} count-${q.values.length}`;
    choices.replaceChildren(
      ...q.values.map((value, i) => {
        const label = optionLabel(q, value);
        const icon = q.kind === "continent" ? CONTINENT_ICON[value] : q.kind === "country" ? flagOf(value) : null;
        return el("button", { type: "button", class: "choice", dataset: { value } }, [
          el("span", { class: "num", "aria-hidden": "true", text: String(i + 1) }),
          pictures
            ? dinoImg(BY_ID[value], { alt: "", cls: "choice-img" })
            : icon ? el("span", { class: "choice-icon", "aria-hidden": "true", text: icon }) : null,
          el("span", { class: `label ${label.length > 14 ? "long" : ""}`, text: label }),
        ]);
      })
    );

    $("feedback").replaceChildren();
    $("feedback").className = "feedback";
    $("fact-card").hidden = true;
    $("next-btn").hidden = true;

    if (focus) {
      const card = $("question-card");
      card.classList.remove("pop");
      void card.offsetWidth; // restart the entry animation
      card.classList.add("pop");

      // Warm up the next picture so it shows instantly.
      const next = state.questions[state.index + 1];
      if (next?.dino.image) new Image().src = next.dino.image.file;

      focusHeading("question-title");
    }
  }

  // Marks, feedback, fact card and Next button for an answered question.
  function renderAnswerState() {
    const q = state.questions[state.index];
    const correct = state.picked === q.answer;
    const s = S();

    for (const btn of $("choices").querySelectorAll(".choice")) {
      const isAnswer = btn.dataset.value === q.answer;
      const isPicked = btn.dataset.value === state.picked;
      btn.classList.toggle("is-correct", isAnswer);
      btn.classList.toggle("is-wrong", isPicked && !correct);
      btn.querySelector(".mark")?.remove();
      if (isAnswer || (isPicked && !correct)) {
        btn.append(el("span", { class: "mark", "aria-hidden": "true", text: isAnswer ? "✅" : "❌" }));
      }
      btn.disabled = true;
    }

    const name = playerName();
    const feedback = $("feedback");
    feedback.className = `feedback ${correct ? "good" : "bad"}`;
    feedback.replaceChildren(
      el("span", { class: "feedback-icon", "aria-hidden": "true", text: correct ? "🎉" : "🙈" }),
      el("span", {
        text: correct
          ? `${s.cheers[state.cheer % s.cheers.length]}${name ? s.greatJob(name) : ""}${state.streak >= 3 ? s.streak(state.streak) : ""}`
          : s.oops(optionLabel(q, q.answer)),
      })
    );

    renderFact(q.dino);

    const isLast = state.index === state.questions.length - 1;
    $("next-label").textContent = isLast ? s.seeScore : s.next;
    $("next-btn").hidden = false;
  }

  function answer(value) {
    if (state.answered) return;
    state.answered = true;
    state.picked = value;
    state.cheer = Math.floor(Math.random() * 100);
    const q = state.questions[state.index];
    const correct = value === q.answer;

    state.results[state.index] = correct;
    if (correct) {
      state.score++;
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
    } else {
      state.streak = 0;
    }
    renderTrail();
    renderAnswerState();

    if (correct) {
      Sound.play("correct");
      celebrate();
    } else {
      Sound.play("wrong");
      const card = $("question-card");
      card.classList.remove("shake");
      void card.offsetWidth;
      card.classList.add("shake");
    }
    $("next-btn").focus();
  }

  function renderFact(d) {
    const s = S();
    const rows = [
      [s.factLivedIn, [...d.continents.map(chip), " ", countryList(d)]],
      [s.factSite, dSite(d)],
      [s.factWhen, `${pName(d.period)}, ${s.mya(...d.mya)}`],
      [s.factAte, dietLabel(d.diet)],
      [s.factSize, `${s.size(d.lengthM)} (${d.lengthM} m)`],
    ];
    const card = $("fact-card");
    card.dataset.id = d.id;
    card.replaceChildren(
      el("div", { class: "fact-pic" }, [dinoImg(d, { alt: "" })]),
      el("div", { class: "fact-body" }, [
        el("h2", {}, [dName(d), el("span", { class: "fact-meaning", text: `“${dMeaning(d)}”` })]),
        el("p", { class: "fact-text" }, [el("span", { "aria-hidden": "true", text: "💡 " }), dFact(d)]),
        el("dl", { class: "fact-list" }, rows.flatMap(([k, v]) => [el("dt", { text: k }), el("dd", {}, v)])),
        credit(d),
      ]),
    );
    card.hidden = false;
  }

  function nextQuestion() {
    if (state.index < state.questions.length - 1) {
      state.index++;
      renderQuestion();
    } else {
      showResults();
    }
  }

  // ---------- results ----------
  function bestKey(s) {
    return `dino-atlas-best:${s.mode}:${s.difficulty}:${s.rounds}:${[...s.continents].sort().join(",")}`;
  }

  function renderResults() {
    const s = S();
    const total = state.questions.length;
    const pct = total ? state.score / total : 0;
    const stars = pct === 1 ? 3 : pct >= 0.7 ? 2 : pct >= 0.4 ? 1 : 0;
    const rank = RANKS.find((r) => pct >= r.min);

    $("results-title").textContent = s.resultsTitle(pct, playerName() || s.explorer);
    $("rank-icon").textContent = rank.icon;
    $("rank-title").textContent = s[rank.key];
    $("stars").replaceChildren(
      ...[0, 1, 2].map((i) => el("span", { class: i < stars ? "star on" : "star", text: "⭐" }))
    );
    $("stars").setAttribute("aria-label", s.stars(stars));
    $("final-score").textContent = state.score;
    $("final-total").textContent = total;
    $("best-streak").textContent = state.bestStreak;
    $("results-msg").textContent = s.resultsMsg(pct);
    $("best-score").textContent = `${state.best} / ${total}`;

    const found = state.questions.filter((_, i) => state.results[i]);
    const missed = state.questions.filter((_, i) => !state.results[i]);

    $("collection").hidden = found.length === 0;
    $("collection-list").replaceChildren(
      ...found.map((q) =>
        el("li", { class: "collect-card" }, [dinoImg(q.dino, { alt: "", lazy: true }), el("span", { text: dName(q.dino) })])
      )
    );

    $("review").hidden = missed.length === 0;
    $("review-list").replaceChildren(
      ...missed.map((q) =>
        el("li", { class: "review-card" }, [
          dinoImg(q.dino, { alt: "", lazy: true }),
          el("div", {}, [
            el("p", { class: "q", text: dName(q.dino) }),
            el("p", { class: "a", text: `${s.answerIs} ${reviewFor(q)}.` }),
            el("p", { class: "f", text: dFact(q.dino) }),
          ]),
        ])
      )
    );
  }

  function showResults() {
    const total = state.questions.length;
    state.best = state.score;
    try {
      const key = bestKey(state.settings);
      state.best = Math.max(Number(localStorage.getItem(key) ?? -1), state.score);
      localStorage.setItem(key, String(state.best));
    } catch { /* storage unavailable */ }

    renderResults();
    showView("results");
    Sound.play("finish");
    if (total && state.score / total >= 0.7) celebrate();
    focusHeading("results-title");
  }

  // ---------- explore (Dino Book) ----------
  function renderContinentFilter() {
    const select = $("filter-continent");
    const value = select.value;
    select.replaceChildren(
      el("option", { value: "", text: `🌍 ${S().allContinents}` }),
      ...CONTINENTS.map((c) => el("option", { value: c, text: `${CONTINENT_ICON[c]} ${cName(c)}` }))
    );
    select.value = value;
  }

  function buildExplore() {
    const s = S();
    const order = (d) => CONTINENTS.indexOf(d.continents[0]);
    const sorted = DINOS.slice().sort((a, b) => order(a) - order(b) || dName(a).localeCompare(dName(b), lang));
    $("book-grid").replaceChildren(
      ...sorted.map((d) =>
        el("li", { class: "book-card", dataset: { id: d.id, continent: d.continents[0] } }, [
          el("div", { class: "book-pic" }, [dinoImg(d, { alt: "", lazy: true })]),
          el("div", { class: "book-body" }, [
            el("h2", {}, [dName(d), el("span", { class: "fact-meaning", text: `“${dMeaning(d)}”` })]),
            el("p", { class: "book-where" }, [...d.continents.map(chip), " ", countryList(d)]),
            el("ul", { class: "book-facts", role: "list" }, [
              el("li", { text: `🕰️ ${pName(d.period)}, ${s.mya(...d.mya)}` }),
              el("li", { text: dietLabel(d.diet) }),
              el("li", { text: s.size(d.lengthM) }),
              el("li", { text: `📍 ${dSite(d)}` }),
            ]),
            el("p", { class: "fact-text", text: `💡 ${dFact(d)}` }),
            credit(d),
          ]),
        ])
      )
    );
  }

  // Search matches English and Spanish words, so either works.
  const searchText = Object.fromEntries(DINOS.map((d) => [d.id, [
    d.name, d.meaning, d.site, ...d.countries, ...d.continents,
    ...Object.keys(DB.i18n ?? {}).flatMap((l) => [
      d[l]?.name, d[l]?.meaning, d[l]?.site,
      ...d.countries.map((c) => DB.i18n[l].countries[c]),
      ...d.continents.map((c) => DB.i18n[l].continents[c]),
    ]),
  ].join(" ").toLowerCase()]));

  function filterExplore() {
    const continent = $("filter-continent").value;
    const term = $("filter-search").value.trim().toLowerCase();
    let shown = 0;
    for (const card of $("book-grid").children) {
      const d = BY_ID[card.dataset.id];
      const ok = (!continent || d.continents.includes(continent)) && (!term || searchText[d.id].includes(term));
      card.hidden = !ok;
      if (ok) shown++;
    }
    $("book-count").textContent = S().bookCount(shown, continent && cName(continent), term);
  }

  // ---------- wiring ----------
  const langSwitch = $("lang-switch");
  // Browsers without the native `switch` checkbox still get switch semantics.
  if (!("switch" in HTMLInputElement.prototype)) langSwitch.setAttribute("role", "switch");
  langSwitch.addEventListener("change", () => setLanguage(langSwitch.checked ? "es" : "en"));

  applyLanguage();
  showView("setup");

  try { $("player-name").value = localStorage.getItem("dino-player") ?? ""; } catch { /* ignore */ }

  const soundBtn = $("sound-btn");
  const syncSound = () => {
    soundBtn.setAttribute("aria-pressed", String(Sound.on));
    $("sound-icon").textContent = Sound.on ? "🔊" : "🔇";
  };
  syncSound();
  soundBtn.addEventListener("click", () => {
    Sound.on = !Sound.on;
    try { localStorage.setItem("dino-sound", Sound.on ? "on" : "off"); } catch { /* ignore */ }
    syncSound();
    if (Sound.on) Sound.play("correct");
  });

  $("setup-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const settings = readSettings();
    const error = $("setup-error");
    if (settings.continents.length === 0) {
      error.textContent = S().errContinents;
      $("continent-options").querySelector("input").focus();
      return;
    }
    error.textContent = "";
    try { localStorage.setItem("dino-player", playerName()); } catch { /* ignore */ }
    startGame(settings);
  });

  $("choices").addEventListener("click", (e) => {
    const btn = e.target.closest(".choice");
    if (btn && !btn.disabled) answer(btn.dataset.value);
  });
  $("next-btn").addEventListener("click", nextQuestion);
  const goHome = () => {
    showView("setup");
    focusHeading("setup-title");
  };
  $("quit-btn").addEventListener("click", goHome);
  $("settings-btn").addEventListener("click", goHome);
  $("again-btn").addEventListener("click", () => startGame(state.settings));
  $("book-btn").addEventListener("click", () => {
    showView("explore");
    focusHeading("explore-title");
  });

  for (const btn of document.querySelectorAll(".nav-btn[data-nav]")) {
    btn.addEventListener("click", () => {
      const target = btn.dataset.nav;
      showView(target);
      focusHeading(target === "explore" ? "explore-title" : "setup-title");
    });
  }

  $("filter-continent").addEventListener("change", filterExplore);
  $("filter-search").addEventListener("input", filterExplore);

  // Number keys 1–6 pick an answer while a question is open.
  document.addEventListener("keydown", (e) => {
    if ($("view-game").hidden || state.answered) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest("input, select, textarea")) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1) return;
    const btn = $("choices").querySelectorAll(".choice")[n - 1];
    if (btn) {
      e.preventDefault();
      answer(btn.dataset.value);
    }
  });
})();

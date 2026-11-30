(() => {
  "use strict";

  const DB = window.DINO_DB;
  if (!DB) {
    document.getElementById("main").textContent =
      "Could not load data/dinosaurs.js. Run: python3 scripts/build_data.py";
    return;
  }

  const DINOS = DB.dinosaurs;
  const CONTINENTS = DB.continents;
  const COUNTRIES = DB.countries; // name -> { continent, flag }
  const COUNTRY_NAMES = Object.keys(COUNTRIES);
  const BY_NAME = Object.fromEntries(DINOS.map((d) => [d.name, d]));

  const CHOICES_BY_DIFFICULTY = { easy: 3, normal: 4, hard: 6 };
  const CONTINENT_ICON = {
    "North America": "🌎", "South America": "🌎", Europe: "🌍", Africa: "🌍",
    Asia: "🌏", Australia: "🦘", Antarctica: "🐧",
  };
  const MODE_LABEL = {
    name: "❓ Guess the dino!",
    continent: "🌍 Where did it live?",
    dino: "🦕 Who lived here?",
    country: "⛏️ Fossil hunter",
  };
  const RANKS = [
    { min: 1, title: "T. rex Champion", icon: "👑" },
    { min: 0.7, title: "Dino Ranger", icon: "🏅" },
    { min: 0.4, title: "Baby Raptor", icon: "🦖" },
    { min: 0, title: "Dino Egg", icon: "🥚" },
  ];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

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
  const chip = (continent) => el("span", { class: "chip", dataset: { continent }, text: continent });
  const formatMya = ([a, b]) => `${a === b ? a : `${a}–${b}`} million years ago`;
  const DIET_LABEL = {
    Carnivore: "🥩 Meat-eater", Herbivore: "🌿 Plant-eater",
    Omnivore: "🍓 Ate plants and meat", Piscivore: "🐟 Fish-eater",
  };

  // A size a kid can picture: school buses, cars, or kids lying head to toe.
  function sizeCompare(m) {
    const half = (n) => {
      const r = Math.round(n * 2) / 2;
      const whole = Math.floor(r);
      return r % 1 ? `${whole ? whole : ""}½` : String(whole);
    };
    if (m >= 10) {
      const n = m / 12;
      return `🚌 About ${half(n)} school bus${n >= 1.25 ? "es" : ""} long`;
    }
    if (m >= 3) return `🚗 About ${half(m / 4.5)} car${m / 4.5 >= 1.25 ? "s" : ""} long`;
    if (m >= 1.2) return `🧒 About as long as ${half(m / 1.3)} kids lying head to toe`;
    return "🐔 Smaller than you! About the size of a big chicken";
  }

  // Picture of a dinosaur. Pictures with see-through backgrounds sit right
  // on the scenery; the rest get a white photo frame.
  function dinoImg(d, { alt = d.name, cls = "", lazy = false, priority = false } = {}) {
    if (!d.image) {
      return el("span", { class: `dino-emoji-fallback ${cls}`, role: "img", "aria-label": alt || null, "aria-hidden": alt ? null : "true", text: dinoEmoji(d) });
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
      "Picture: ",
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

  // ---------- question builders ----------
  // Broad body shapes, used to pick look-alike (or very different) dinosaurs.
  const BODY_TYPE = {
    Theropod: "two-legged hunter", "Early saurischian": "two-legged hunter",
    Sauropod: "long neck", Sauropodomorph: "long neck",
    Hadrosaur: "beaked plant-eater", Ornithopod: "beaked plant-eater", "Early ornithischian": "beaked plant-eater",
    Stegosaur: "armored", Ankylosaur: "armored",
    Ceratopsian: "horned or domed", Pachycephalosaur: "horned or domed",
  };
  const bodyOf = (d) => BODY_TYPE[d.group] ?? d.group;

  // Look at the picture and pick the right name.
  function buildNameQuestion(dino, difficulty) {
    const n = CHOICES_BY_DIFFICULTY[difficulty] - 1;
    const others = DINOS.filter((d) => d !== dino);
    const lookAlikes = others.filter((d) => bodyOf(d) === bodyOf(dino));
    let distractors;
    if (difficulty === "easy") {
      // Dinosaurs with a very different body shape.
      distractors = takeDistractors(others.filter((d) => bodyOf(d) !== bodyOf(dino)), others, n);
    } else if (difficulty === "hard") {
      // Look-alikes with the same body shape are the trickiest.
      distractors = takeDistractors(lookAlikes, others, n);
    } else {
      distractors = takeDistractors(others, [], n);
    }
    const clues = [
      ["Lived in", dino.continents.join(" and ")],
      ["Ate", DIET_LABEL[dino.diet]],
    ];
    if (difficulty === "easy") clues.unshift(["Hint: its name means", `“${dino.meaning}”`]);
    return {
      mode: "name",
      dino,
      prompt: "What is this dinosaur's name?",
      imageAlt: "Mystery dinosaur",
      clues,
      answer: dino.name,
      options: shuffle([dino, ...distractors]).map((d) => ({ value: d.name, label: d.name })),
      reviewAnswer: `This one is ${dino.name}`,
    };
  }

  function buildContinentQuestion(dino, difficulty) {
    const answer = pick(dino.continents);
    const others = CONTINENTS.filter((c) => !dino.continents.includes(c));
    const distractors = shuffle(others).slice(0, CHOICES_BY_DIFFICULTY[difficulty] - 1);
    return {
      mode: "continent",
      dino,
      prompt: `Where did ${dino.name} live?`,
      clues: [
        ["Name means", `“${dino.meaning}”`],
        ["Lived", dino.period],
        ["Ate", DIET_LABEL[dino.diet]],
      ],
      answer,
      options: shuffle([answer, ...distractors]).map((c) => ({ value: c, label: c, icon: CONTINENT_ICON[c] })),
      reviewAnswer: dino.continents.join(" and "),
    };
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
    return {
      mode: "dino",
      dino,
      country,
      prompt: `Which dinosaur's fossils were found in ${country}?`,
      clues: [["Lived", dino.period]],
      answer: dino.name,
      options: shuffle([dino, ...distractors]).map((d) => ({ value: d.name, label: d.name, dino: d })),
      reviewAnswer: `${dino.name} was found in ${country}`,
    };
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
    return {
      mode: "country",
      dino,
      prompt: `In which country were ${dino.name} fossils dug up?`,
      clues: [
        ["Name means", `“${dino.meaning}”`],
        ["Lived", dino.period],
        ["Ate", DIET_LABEL[dino.diet]],
      ],
      answer,
      options: shuffle([answer, ...distractors]).map((c) => ({ value: c, label: c, icon: flagOf(c) })),
      reviewAnswer: dino.countries.join(", "),
    };
  }

  const BUILDERS = {
    name: buildNameQuestion,
    continent: buildContinentQuestion,
    dino: buildDinoQuestion,
    country: buildCountryQuestion,
  };

  // ---------- state ----------
  const state = {
    settings: null,
    questions: [],
    results: [], // true / false per question
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    answered: false,
  };

  // ---------- views ----------
  const VIEWS = ["setup", "game", "results", "explore"];
  const TITLES = {
    setup: "Dino Explorer | Fun with Dinosaurs",
    game: "Playing | Dino Explorer",
    results: "Your score | Dino Explorer",
    explore: "Dino Book | Dino Explorer",
  };
  function showView(name) {
    for (const v of VIEWS) $(`view-${v}`).hidden = v !== name;
    const navTarget = name === "explore" ? "explore" : "setup";
    for (const btn of document.querySelectorAll(".nav-btn")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.nav === navTarget));
    }
    document.title = TITLES[name];
    window.scrollTo({ top: 0 });
  }
  const focusHeading = (id) => $(id).focus();

  // ---------- setup ----------
  function renderContinentOptions() {
    const wrap = $("continent-options");
    for (const c of CONTINENTS) {
      const count = DINOS.filter((d) => d.continents.includes(c)).length;
      wrap.append(
        el("label", { class: "continent-tile", dataset: { continent: c } }, [
          el("input", { type: "checkbox", name: "continents", value: c, checked: true }),
          el("span", { class: "tile-body" }, [
            el("span", { class: "tile-icon", "aria-hidden": "true", text: CONTINENT_ICON[c] }),
            el("span", { class: "tile-name", text: c }),
            el("span", { class: "tile-count", text: `${count} dinos` }),
          ]),
        ])
      );
    }
  }

  function playerName() {
    return $("player-name").value.trim();
  }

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
    $("q-count").textContent = `Question ${state.index + 1} of ${state.questions.length}`;
    $("score").textContent = state.score;
    $("streak").textContent = state.streak;
  }

  function renderHero(q) {
    const hero = $("hero");
    hero.dataset.continent = q.mode === "dino" ? COUNTRIES[q.country].continent : "";
    if (q.mode === "dino") {
      const continent = COUNTRIES[q.country].continent;
      hero.className = "hero hero-place";
      hero.replaceChildren(
        el("span", { class: "place-flag", "aria-hidden": "true", text: flagOf(q.country) }),
        el("span", { class: "place-name", text: q.country }),
        ...(q.country !== continent ? [chip(continent)] : [])
      );
    } else {
      hero.className = "hero hero-dino";
      hero.replaceChildren(dinoImg(q.dino, { alt: q.imageAlt ?? q.dino.name, priority: true, cls: "hero-img" }));
    }
  }

  function renderQuestion() {
    const q = state.questions[state.index];
    state.answered = false;
    renderTrail();
    $("mode-tag").textContent = MODE_LABEL[q.mode];
    renderHero(q);
    $("question-title").textContent = q.prompt;
    $("clues").replaceChildren(
      ...q.clues.map(([k, v]) => el("div", {}, [el("dt", { text: k }), el("dd", { text: v })]))
    );

    const choices = $("choices");
    choices.className = `choices ${q.mode === "dino" ? "picture-choices" : ""} count-${q.options.length}`;
    choices.replaceChildren(
      ...q.options.map((opt, i) =>
        el("button", { type: "button", class: "choice", dataset: { value: opt.value } }, [
          el("span", { class: "num", "aria-hidden": "true", text: String(i + 1) }),
          opt.dino
            ? dinoImg(opt.dino, { alt: "", cls: "choice-img" })
            : opt.icon
              ? el("span", { class: "choice-icon", "aria-hidden": "true", text: opt.icon })
              : null,
          el("span", { class: `label ${opt.label.length > 14 ? "long" : ""}`, text: opt.label }),
        ])
      )
    );

    $("feedback").replaceChildren();
    $("feedback").className = "feedback";
    $("fact-card").hidden = true;
    $("next-btn").hidden = true;

    const card = $("question-card");
    card.classList.remove("pop");
    void card.offsetWidth; // restart the entry animation
    card.classList.add("pop");

    // Warm up the next picture so it shows instantly.
    const next = state.questions[state.index + 1];
    if (next?.dino.image) new Image().src = next.dino.image.file;

    focusHeading("question-title");
  }

  function answer(value) {
    if (state.answered) return;
    state.answered = true;
    const q = state.questions[state.index];
    const correct = value === q.answer;

    for (const btn of $("choices").querySelectorAll(".choice")) {
      const isAnswer = btn.dataset.value === q.answer;
      const isPicked = btn.dataset.value === value;
      if (isAnswer) btn.classList.add("is-correct");
      if (isPicked && !correct) btn.classList.add("is-wrong");
      if (isAnswer || (isPicked && !correct)) {
        btn.append(el("span", { class: "mark", "aria-hidden": "true", text: isAnswer ? "✅" : "❌" }));
      }
      btn.disabled = true;
    }

    state.results[state.index] = correct;
    if (correct) {
      state.score++;
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
    } else {
      state.streak = 0;
    }
    renderTrail();

    const name = playerName();
    const cheers = ["ROAR! You got it!", "Dino-mite!", "Roar-some!", "You dug it up!", "Awesome!", "Fossil-tastic!"];
    const streakMsg = state.streak >= 3 ? ` That's ${state.streak} in a row! 🔥` : "";
    const feedback = $("feedback");
    feedback.className = `feedback ${correct ? "good" : "bad"}`;
    feedback.replaceChildren(
      el("span", { class: "feedback-icon", "aria-hidden": "true", text: correct ? "🎉" : "🙈" }),
      el("span", {
        text: correct
          ? `${pick(cheers)}${name ? ` Great job, ${name}!` : ""}${streakMsg}`
          : `Oops! The answer is ${q.answer}.`,
      })
    );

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

    renderFact(q.dino);

    const next = $("next-btn");
    const isLast = state.index === state.questions.length - 1;
    next.firstChild.textContent = isLast ? "See my score " : "Next dino ";
    next.hidden = false;
    next.focus();
  }

  function renderFact(d) {
    const rows = [
      ["Lived in", [...d.continents.map(chip), " ", d.countries.map((c) => `${flagOf(c)} ${c}`).join(", ")]],
      ["Dig site", d.site],
      ["When", `${d.period}, ${formatMya(d.mya)}`],
      ["Ate", DIET_LABEL[d.diet]],
      ["Size", `${sizeCompare(d.lengthM)} (${d.lengthM} m)`],
    ];
    $("fact-card").replaceChildren(
      el("div", { class: "fact-pic" }, [dinoImg(d, { alt: "" })]),
      el("div", { class: "fact-body" }, [
        el("h2", {}, [d.name, el("span", { class: "fact-meaning", text: `“${d.meaning}”` })]),
        el("p", { class: "fact-text" }, [el("span", { "aria-hidden": "true", text: "💡 " }), d.fact]),
        el("dl", { class: "fact-list" }, rows.flatMap(([k, v]) => [el("dt", { text: k }), el("dd", {}, v)])),
        credit(d),
      ]),
    );
    $("fact-card").hidden = false;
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

  function showResults() {
    const total = state.questions.length;
    const pct = total ? state.score / total : 0;
    const stars = pct === 1 ? 3 : pct >= 0.7 ? 2 : pct >= 0.4 ? 1 : 0;
    const rank = RANKS.find((r) => pct >= r.min);
    const name = playerName() || "explorer";

    $("results-title").textContent =
      pct === 1 ? `PERFECT, ${name}!` : pct >= 0.7 ? `Amazing, ${name}!` : pct >= 0.4 ? `Nice digging, ${name}!` : `Good try, ${name}!`;
    $("rank-icon").textContent = rank.icon;
    $("rank-title").textContent = rank.title;
    $("stars").replaceChildren(
      ...[0, 1, 2].map((i) => el("span", { class: i < stars ? "star on" : "star", text: "⭐" }))
    );
    $("stars").setAttribute("aria-label", `${stars} out of 3 stars`);
    $("final-score").textContent = state.score;
    $("final-total").textContent = total;
    $("best-streak").textContent = state.bestStreak;
    $("results-msg").textContent =
      pct === 1 ? "You found every single fossil. You're a real paleontologist!"
      : pct >= 0.7 ? "You really know where the dinosaurs lived!"
      : pct >= 0.4 ? "A few more digs and you'll be a dino expert!"
      : "Every paleontologist starts somewhere. Look in the Dino Book and try again!";

    let best = state.score;
    try {
      const key = bestKey(state.settings);
      best = Math.max(Number(localStorage.getItem(key) ?? -1), state.score);
      localStorage.setItem(key, String(best));
    } catch { /* storage unavailable */ }
    $("best-score").textContent = `${best} / ${total}`;

    const found = state.questions.filter((_, i) => state.results[i]);
    const missed = state.questions.filter((_, i) => !state.results[i]);

    $("collection").hidden = found.length === 0;
    $("collection-list").replaceChildren(
      ...found.map((q) =>
        el("li", { class: "collect-card" }, [dinoImg(q.dino, { alt: "", lazy: true }), el("span", { text: q.dino.name })])
      )
    );

    $("review").hidden = missed.length === 0;
    $("review-list").replaceChildren(
      ...missed.map((q) =>
        el("li", { class: "review-card" }, [
          dinoImg(q.dino, { alt: "", lazy: true }),
          el("div", {}, [
            el("p", { class: "q", text: q.dino.name }),
            el("p", { class: "a", text: `Answer: ${q.reviewAnswer}.` }),
            el("p", { class: "f", text: q.dino.fact }),
          ]),
        ])
      )
    );

    showView("results");
    Sound.play("finish");
    if (pct >= 0.7) celebrate();
    focusHeading("results-title");
  }

  // ---------- explore (Dino Book) ----------
  function buildExplore() {
    const order = (d) => CONTINENTS.indexOf(d.continents[0]);
    const sorted = DINOS.slice().sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
    $("book-grid").replaceChildren(
      ...sorted.map((d) =>
        el("li", { class: "book-card", dataset: { id: d.id, continent: d.continents[0] } }, [
          el("div", { class: "book-pic" }, [dinoImg(d, { alt: "", lazy: true })]),
          el("div", { class: "book-body" }, [
            el("h2", {}, [d.name, el("span", { class: "fact-meaning", text: `“${d.meaning}”` })]),
            el("p", { class: "book-where" }, [
              ...d.continents.map(chip), " ",
              d.countries.map((c) => `${flagOf(c)} ${c}`).join(", "),
            ]),
            el("ul", { class: "book-facts", role: "list" }, [
              el("li", { text: `🕰️ ${d.period}, ${formatMya(d.mya)}` }),
              el("li", { text: DIET_LABEL[d.diet] }),
              el("li", { text: sizeCompare(d.lengthM) }),
              el("li", { text: `📍 ${d.site}` }),
            ]),
            el("p", { class: "fact-text", text: `💡 ${d.fact}` }),
            credit(d),
          ]),
        ])
      )
    );
  }

  function filterExplore() {
    const continent = $("filter-continent").value;
    const term = $("filter-search").value.trim().toLowerCase();
    let shown = 0;
    for (const card of $("book-grid").children) {
      const d = DINOS.find((x) => x.id === card.dataset.id);
      const ok = (!continent || d.continents.includes(continent)) &&
        (!term || [d.name, d.meaning, d.site, ...d.countries, ...d.continents].join(" ").toLowerCase().includes(term));
      card.hidden = !ok;
      if (ok) shown++;
    }
    $("book-count").textContent =
      `${shown} dinosaur${shown === 1 ? "" : "s"}${continent ? ` from ${continent}` : ""}${term ? ` matching “${term}”` : ""}`;
  }

  // ---------- wiring ----------
  renderContinentOptions();
  for (const c of CONTINENTS) $("filter-continent").append(el("option", { value: c, text: `${CONTINENT_ICON[c]} ${c}` }));
  buildExplore();
  filterExplore();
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
      error.textContent = "Pick at least one place to explore!";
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

  for (const btn of document.querySelectorAll(".nav-btn")) {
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

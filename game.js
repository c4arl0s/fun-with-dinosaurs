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

  const CHOICES_BY_DIFFICULTY = { easy: 3, normal: 4, hard: 6 };
  const CONTINENT_ICON = {
    "North America": "🌎", "South America": "🌎", Europe: "🌍", Africa: "🌍",
    Asia: "🌏", Australia: "🌏", Antarctica: "❄️",
  };
  const MODE_LABEL = {
    continent: "Where did it roam?",
    dino: "Who roamed here?",
    country: "Fossil hunter",
  };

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
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "dataset") Object.assign(node.dataset, v);
      else node.setAttribute(k, v);
    }
    for (const c of [].concat(children)) {
      if (c != null) node.append(c);
    }
    return node;
  };
  const dinoEmoji = (d) => (d.diet === "Herbivore" ? "🦕" : "🦖");
  const flagOf = (country) => COUNTRIES[country]?.flag ?? "";
  const chip = (continent) => el("span", { class: "chip", dataset: { continent }, text: continent });
  const formatMya = ([a, b]) => (a === b ? `${a}` : `${a}–${b}`) + " million years ago";

  // Take items from the preferred list first, then fill from the rest.
  function takeDistractors(preferred, rest, count) {
    const out = shuffle(preferred).slice(0, count);
    if (out.length < count) {
      const extra = shuffle(rest.filter((x) => !out.includes(x)));
      out.push(...extra.slice(0, count - out.length));
    }
    return out;
  }

  // ---------- question builders ----------
  function buildContinentQuestion(dino, difficulty) {
    const answer = pick(dino.continents);
    const others = CONTINENTS.filter((c) => !dino.continents.includes(c));
    const distractors = shuffle(others).slice(0, CHOICES_BY_DIFFICULTY[difficulty] - 1);
    return {
      mode: "continent",
      dino,
      prompt: `Where did ${dino.name} roam?`,
      showEmoji: true,
      clues: [
        ["Name means", `“${dino.meaning}”`],
        ["Lived", `${dino.period} · ${formatMya(dino.mya)}`],
        ["Diet", dino.diet],
        ["Type", dino.group],
      ],
      answer,
      options: shuffle([answer, ...distractors]).map((c) => ({
        value: c, label: c, icon: CONTINENT_ICON[c],
      })),
      reviewAnswer: dino.continents.join(" & "),
    };
  }

  function buildDinoQuestion(dino, difficulty) {
    const country = pick(dino.countries);
    const continent = COUNTRIES[country].continent;
    const n = CHOICES_BY_DIFFICULTY[difficulty] - 1;
    const notHere = DINOS.filter((d) => !d.countries.includes(country));
    let distractors;
    if (difficulty === "easy") {
      // Look-alikes from other continents only.
      distractors = takeDistractors(notHere.filter((d) => !d.continents.includes(continent)), notHere, n);
    } else if (difficulty === "hard") {
      // Neighbors from the same continent (but not this country) are trickier.
      distractors = takeDistractors(notHere.filter((d) => d.continents.includes(continent)), notHere, n);
    } else {
      distractors = takeDistractors(notHere, [], n);
    }
    const place = country === continent ? country : `${country}, ${continent}`;
    return {
      mode: "dino",
      dino,
      prompt: "Which dinosaur's fossils were found here?",
      clues: [
        ["Found in", `${flagOf(country)} ${place}`],
        ["Lived", dino.period],
      ],
      answer: dino.name,
      options: shuffle([dino, ...distractors]).map((d) => ({
        value: d.name, label: d.name, icon: dinoEmoji(d),
      })),
      reviewAnswer: `${dino.name} (${country})`,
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
      showEmoji: true,
      clues: [
        ["Name means", `“${dino.meaning}”`],
        ["Lived", `${dino.period} · ${formatMya(dino.mya)}`],
        ["Diet", dino.diet],
      ],
      answer,
      options: shuffle([answer, ...distractors]).map((c) => ({
        value: c, label: c, icon: flagOf(c),
      })),
      reviewAnswer: dino.countries.join(", "),
    };
  }

  const BUILDERS = { continent: buildContinentQuestion, dino: buildDinoQuestion, country: buildCountryQuestion };

  // ---------- state ----------
  const state = {
    settings: null,
    questions: [],
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    missed: [],
    answered: false,
  };

  // ---------- views ----------
  const VIEWS = ["setup", "game", "results", "explore"];
  function showView(name) {
    for (const v of VIEWS) $(`view-${v}`).hidden = v !== name;
    const navTarget = name === "explore" ? "explore" : "setup";
    for (const btn of document.querySelectorAll(".nav-btn")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.nav === navTarget));
    }
    const titles = {
      setup: "Dino Atlas Quiz | Fun with Dinosaurs",
      game: "Playing | Dino Atlas Quiz",
      results: "Results | Dino Atlas Quiz",
      explore: "Dinosaur database | Dino Atlas Quiz",
    };
    document.title = titles[name];
  }
  const focusHeading = (id) => $(id).focus({ preventScroll: false });

  // ---------- setup ----------
  function renderContinentOptions() {
    const wrap = $("continent-options");
    for (const c of CONTINENTS) {
      const count = DINOS.filter((d) => d.continents.includes(c)).length;
      wrap.append(
        el("label", { class: "pill" }, [
          el("input", { type: "checkbox", name: "continents", value: c, checked: "" }),
          el("span", {}, [`${CONTINENT_ICON[c]} ${c} `, el("small", { text: `(${count})` })]),
        ])
      );
    }
  }

  function readSettings() {
    const form = $("setup-form");
    const data = new FormData(form);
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
    const modes = ["continent", "dino", "country"];
    Object.assign(state, {
      settings,
      questions: chosen.map((d) => {
        const mode = settings.mode === "mixed" ? pick(modes) : settings.mode;
        return BUILDERS[mode](d, settings.difficulty);
      }),
      index: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
      missed: [],
    });
    $("q-total").textContent = state.questions.length;
    $("progress").max = state.questions.length;
    showView("game");
    renderQuestion();
  }

  // ---------- game ----------
  function renderQuestion() {
    const q = state.questions[state.index];
    state.answered = false;

    $("q-index").textContent = state.index + 1;
    $("score").textContent = state.score;
    $("streak").textContent = state.streak;
    $("progress").value = state.index;
    $("mode-tag").textContent = MODE_LABEL[q.mode];

    const title = $("question-title");
    title.replaceChildren(
      ...(q.showEmoji ? [el("span", { class: "dino-emoji", "aria-hidden": "true", text: dinoEmoji(q.dino) })] : []),
      q.prompt
    );

    $("clues").replaceChildren(
      ...q.clues.map(([k, v]) => el("div", {}, [el("dt", { text: k }), el("dd", { text: v })]))
    );

    $("choices").replaceChildren(
      ...q.options.map((opt, i) =>
        el("button", { type: "button", class: "choice", dataset: { value: opt.value } }, [
          el("span", { class: "num", "aria-hidden": "true", text: String(i + 1) }),
          el("span", { class: "flag", "aria-hidden": "true", text: opt.icon }),
          el("span", { class: "label", text: opt.label }),
        ])
      )
    );

    const feedback = $("feedback");
    feedback.textContent = "";
    feedback.className = "feedback";
    $("fact-card").hidden = true;
    $("next-btn").hidden = true;

    const card = document.querySelector(".question-card");
    card.style.animation = "none";
    void card.offsetWidth; // restart the entry animation
    card.style.animation = "";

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
        btn.append(el("span", { class: "mark", "aria-hidden": "true", text: isAnswer ? "✔" : "✘" }));
      }
      btn.disabled = true;
    }

    if (correct) {
      state.score++;
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
    } else {
      state.streak = 0;
      state.missed.push(q);
    }
    $("score").textContent = state.score;
    $("streak").textContent = state.streak;
    $("progress").value = state.index + 1;

    const cheers = ["Correct!", "Roar-some!", "Dino-mite!", "You dug it up!", "Spot on!"];
    const feedback = $("feedback");
    feedback.className = `feedback ${correct ? "good" : "bad"}`;
    feedback.textContent = correct
      ? `${pick(cheers)} ${q.answer} is right.`
      : `Not quite. The answer is ${q.answer}.`;

    renderFact(q.dino);

    const next = $("next-btn");
    const isLast = state.index === state.questions.length - 1;
    next.firstChild.textContent = isLast ? "See results " : "Next question ";
    next.hidden = false;
    next.focus();
  }

  function renderFact(d) {
    $("fact-name").replaceChildren(
      el("span", { "aria-hidden": "true", text: `${dinoEmoji(d)} ` }), d.name
    );
    const rows = [
      ["Means", `“${d.meaning}”`],
      ["Continent", d.continents.map(chip)],
      ["Fossils found in", d.countries.map((c) => `${flagOf(c)} ${c}`).join(", ")],
      ["Famous site", d.site],
      ["Lived", `${d.period}, ${formatMya(d.mya)}`],
      ["Size", `About ${d.lengthM} m (${Math.round(d.lengthM * 3.281)} ft) long · ${d.diet}`],
    ];
    $("fact-list").replaceChildren(
      ...rows.flatMap(([k, v]) => [el("dt", { text: k }), el("dd", {}, v)])
    );
    $("fact-text").textContent = `🦴 ${d.fact}`;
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

    $("final-score").textContent = state.score;
    $("final-total").textContent = total;
    $("stars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    $("best-streak").textContent = state.bestStreak;
    $("results-msg").textContent =
      pct === 1 ? "Perfect! You're a real paleontologist."
      : pct >= 0.7 ? "Great digging! You know your fossil sites."
      : pct >= 0.4 ? "Nice try! A few more expeditions and you'll be an expert."
      : "Every paleontologist starts somewhere. Check the database and try again!";

    let best = state.score;
    try {
      const key = bestKey(state.settings);
      const prev = Number(localStorage.getItem(key) ?? -1);
      best = Math.max(prev, state.score);
      localStorage.setItem(key, String(best));
    } catch { /* storage unavailable */ }
    $("best-score").textContent = `${best} / ${total}`;

    const review = $("review");
    review.hidden = state.missed.length === 0;
    $("review-list").replaceChildren(
      ...state.missed.map((q) =>
        el("li", {}, [
          el("p", { class: "q", text: q.mode === "dino" ? `${q.clues[0][1]}: which dinosaur?` : q.prompt }),
          el("p", { class: "a", text: `Answer: ${q.reviewAnswer}. ${q.dino.fact}` }),
        ])
      )
    );

    showView("results");
    focusHeading("results-title");
  }

  // ---------- explore ----------
  function renderExplore() {
    const continent = $("filter-continent").value;
    const term = $("filter-search").value.trim().toLowerCase();
    const order = (d) => CONTINENTS.indexOf(d.continents[0]);
    const rows = DINOS
      .filter((d) => !continent || d.continents.includes(continent))
      .filter((d) => !term || [d.name, d.meaning, d.site, ...d.countries].join(" ").toLowerCase().includes(term))
      .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));

    $("db-caption").textContent =
      `${rows.length} dinosaur${rows.length === 1 ? "" : "s"}` +
      (continent ? ` from ${continent}` : " from around the world") +
      (term ? ` matching “${term}”` : "");

    $("db-body").replaceChildren(
      ...rows.map((d) =>
        el("tr", {}, [
          el("th", { scope: "row" }, [d.name, el("span", { class: "meaning", text: d.meaning })]),
          el("td", {}, d.continents.map(chip)),
          el("td", { text: d.countries.map((c) => `${flagOf(c)} ${c}`).join(", ") }),
          el("td", { text: d.site }),
          el("td", { text: `${d.period} (${d.mya[0]}–${d.mya[1]} Ma)` }),
          el("td", { text: d.diet }),
          el("td", { text: `${d.lengthM} m` }),
        ])
      )
    );
  }

  // ---------- wiring ----------
  renderContinentOptions();
  for (const c of CONTINENTS) $("filter-continent").append(el("option", { value: c, text: c }));
  renderExplore();
  showView("setup");

  $("setup-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const settings = readSettings();
    const error = $("setup-error");
    if (settings.continents.length === 0) {
      error.textContent = "Pick at least one continent to explore.";
      $("continent-options").querySelector("input").focus();
      return;
    }
    error.textContent = "";
    startGame(settings);
  });

  $("choices").addEventListener("click", (e) => {
    const btn = e.target.closest(".choice");
    if (btn && !btn.disabled) answer(btn.dataset.value);
  });
  $("next-btn").addEventListener("click", nextQuestion);
  $("quit-btn").addEventListener("click", () => {
    showView("setup");
    focusHeading("setup-title");
  });
  $("again-btn").addEventListener("click", () => startGame(state.settings));
  $("settings-btn").addEventListener("click", () => {
    showView("setup");
    focusHeading("setup-title");
  });

  for (const btn of document.querySelectorAll(".nav-btn")) {
    btn.addEventListener("click", () => {
      const target = btn.dataset.nav;
      showView(target);
      focusHeading(target === "explore" ? "explore-title" : "setup-title");
    });
  }

  $("filter-continent").addEventListener("change", renderExplore);
  $("filter-search").addEventListener("input", renderExplore);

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

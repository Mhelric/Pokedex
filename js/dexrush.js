// ==========================================
// DEX RUSH: name every Pokémon you can remember
// Pixel-sprite grid, per-generation sections, timer, best scores.
// ==========================================

import { escapeHtml } from "./utils.js";
import { playGenPlaylist, playMusic, stopMusic, musicToggleHtml, playSfx } from "./chiptune.js";
import { mountBattle, stopBattle } from "./battle-sim.js";
import { mountCatch, stopCatch } from "./catch-sim.js";

const GENS = [
  { gen: 1, region: "Kanto", start: 1, end: 151 },
  { gen: 2, region: "Johto", start: 152, end: 251 },
  { gen: 3, region: "Hoenn", start: 252, end: 386 },
  { gen: 4, region: "Sinnoh", start: 387, end: 493 },
  { gen: 5, region: "Unova", start: 494, end: 649 },
  { gen: 6, region: "Kalos", start: 650, end: 721 },
  { gen: 7, region: "Alola", start: 722, end: 809 },
  { gen: 8, region: "Galar", start: 810, end: 905 },
  { gen: 9, region: "Paldea", start: 906, end: 1025 },
];

const TIMER_OPTIONS = [
  { value: 0, label: "No timer" },
  { value: 5, label: "5 min" },
  { value: 15, label: "15 min" },
  { value: 30, label: "30 min" },
];

const DISPLAY_OVERRIDES = {
  "nidoran-f": "Nidoran (F)",
  "nidoran-m": "Nidoran (M)",
  "mr-mime": "Mr. Mime",
  "mime-jr": "Mime Jr.",
  "mr-rime": "Mr. Rime",
  "type-null": "Type: Null",
  "ho-oh": "Ho-Oh",
  "porygon-z": "Porygon-Z",
  "jangmo-o": "Jangmo-o",
  "hakamo-o": "Hakamo-o",
  "kommo-o": "Kommo-o",
  farfetchd: "Farfetch'd",
  sirfetchd: "Sirfetch'd",
  flabebe: "Flabébé",
  "wo-chien": "Wo-Chien",
  "chien-pao": "Chien-Pao",
  "ting-lu": "Ting-Lu",
  "chi-yu": "Chi-Yu",
};

const EXTRA_ALIASES = {
  "nidoran-f": ["nidoran", "nidoranfemale"],
  "nidoran-m": ["nidoran", "nidoranmale"],
};

const SPRITE_BASE = "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/";

const normalize = (str) =>
  String(str)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");

const titleCase = (slug) =>
  slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

let speciesCache = null;
async function loadSpecies() {
  if (speciesCache) return speciesCache;
  const res = await fetch("./data/species_names.json");
  const names = await res.json();
  speciesCache = names.map((slug, i) => {
    const id = i + 1;
    const answers = new Set([normalize(slug), ...(EXTRA_ALIASES[slug] || []).map(normalize)]);
    return { id, slug, display: DISPLAY_OVERRIDES[slug] || titleCase(slug), answers: [...answers] };
  });
  return speciesCache;
}

// ---------- state ----------
const state = {
  gens: new Set(GENS.map((g) => g.gen)),
  timerMin: 0,
  shadows: false,
  pool: [],
  found: new Set(),
  startedAt: 0,
  timerHandle: null,
  pendingMatch: null,
  finished: false,
  lastFound: [],
};

const SAVE_KEY = "dexrush_saved_run";

function saveRun() {
  if (!state.pool.length || state.finished) return;
  const data = {
    gens: [...state.gens],
    timerMin: state.timerMin,
    shadows: state.shadows,
    found: [...state.found],
    elapsed: Date.now() - state.startedAt,
    savedAt: Date.now(),
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch {}
}

function clearSavedRun() {
  localStorage.removeItem(SAVE_KEY);
}

function getSavedRun() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!data || !Array.isArray(data.gens) || !data.gens.length) return null;
    return data;
  } catch {
    return null;
  }
}

window.addEventListener("pagehide", () => { if (state.timerHandle) saveRun(); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && state.timerHandle) saveRun();
});

let root = null;
let onPickWhosThat = null;
let onRequestClose = null;

function bestKey() {
  return `dexrush_best_${[...state.gens].sort((a, b) => a - b).join("-")}_${state.timerMin}`;
}

// ---------- DOM scaffolding ----------
function ensureRoot() {
  if (root) return root;
  root = document.createElement("div");
  root.id = "quiz-hub";
  root.className = "modal-overlay app-screen hidden quiz-hub-overlay";
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Games");
  root.innerHTML = `<div class="modal-card quiz-hub-card">${musicToggleHtml("quiz-music-toggle")}${closeBtnHtml()}<div class="quiz-hub-body"></div></div>`;
  // A full screen inside the app area (between header and nav wheel)
  (document.getElementById("app") || document.body).appendChild(root);
  return root;
}

function body() {
  return ensureRoot().querySelector(".quiz-hub-body");
}

function closeBtnHtml() {
  return `<button type="button" class="modal-close quiz-close" data-action="close" aria-label="Close quiz">&times;</button>`;
}

function sprite(id, cls = "") {
  return `<img class="px-sprite ${cls}" src="${SPRITE_BASE}${id}.png" alt="" loading="lazy" decoding="async" draggable="false" onerror="this.style.visibility='hidden'" />`;
}

// ---------- screens ----------
// The bottom nav hides while a game is open (anything past the game chooser)
const setPlaying = (on) => document.body.classList.toggle("game-playing", on);

function renderChooser() {
  pauseRun();
  stopBattle();
  stopCatch();
  setPlaying(false);
  body().innerHTML = `
    <header class="qh-head">
      <span class="qh-kicker">Games</span>
      <h2 class="qh-title">Pick a game</h2>
    </header>
    ${resumeBannerHtml()}
    <div class="qh-choices">
      <button type="button" class="qh-choice qh-choice-wtp" data-action="whos-that">
        <span class="qh-choice-art">${sprite(25, "qh-silhouette")}</span>
        <span class="qh-choice-text">
          <strong>Who's That Pokémon?</strong>
          <small>Guess the silhouette from four choices. Build a streak.</small>
        </span>
        <span class="qh-choice-go" aria-hidden="true"><i class="fa-solid fa-chevron-right"></i></span>
      </button>
      <button type="button" class="qh-choice qh-choice-rush" data-action="rush-setup">
        <span class="qh-choice-art qh-art-grid">
          ${[1, 4, 7, 25, 133, 151].map((id) => sprite(id)).join("")}
        </span>
        <span class="qh-choice-text">
          <strong>Dex Rush</strong>
          <small>Type every Pokémon you can name. Fill the Pokédex before time runs out.</small>
        </span>
        <span class="qh-choice-go" aria-hidden="true"><i class="fa-solid fa-chevron-right"></i></span>
      </button>
      <button type="button" class="qh-choice qh-choice-battle" data-action="battle">
        <span class="qh-choice-art qh-art-battle">${sprite(6)}<span class="qh-vs">VS</span>${sprite(9)}</span>
        <span class="qh-choice-text">
          <strong>Battle Sim</strong>
          <small>Quick battles, Gym Leaders, Elite Four and Champions from every game.</small>
        </span>
        <span class="qh-choice-go" aria-hidden="true"><i class="fa-solid fa-chevron-right"></i></span>
      </button>
      <button type="button" class="qh-choice qh-choice-catch" data-action="catch">
        <span class="qh-choice-art qh-art-catch">${sprite(150)}<img class="qh-catch-ball" src="https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/items/ultra-ball.png" alt="" loading="lazy" decoding="async" /></span>
        <span class="qh-choice-text">
          <strong>Catching Sim</strong>
          <small>Practise catching any wild Pokémon with every ball, status and setting.</small>
        </span>
        <span class="qh-choice-go" aria-hidden="true"><i class="fa-solid fa-chevron-right"></i></span>
      </button>
    </div>
  `;
}

function resumeBannerHtml() {
  const saved = getSavedRun();
  if (!saved) return "";
  const total = GENS.filter((g) => saved.gens.includes(g.gen)).reduce((n, g) => n + g.end - g.start + 1, 0);
  const gensLabel = saved.gens.length === GENS.length ? "All generations" : `Gen ${saved.gens.sort((a, b) => a - b).join(", ")}`;
  const timeLabel = saved.timerMin ? `${formatTime(saved.timerMin * 60000 - saved.elapsed)} left` : `${formatTime(saved.elapsed)} played`;
  return `
    <div class="qh-resume">
      <div class="qh-resume-text">
        <strong>Unfinished Dex Rush</strong>
        <span>${saved.found.length}/${total} named &middot; ${gensLabel} &middot; ${timeLabel}</span>
      </div>
      <div class="qh-resume-actions">
        <button type="button" class="qh-ghost" data-action="discard-run">Discard</button>
        <button type="button" class="qh-primary" data-action="resume-run">Resume <i class="fa-solid fa-play" aria-hidden="true"></i></button>
      </div>
    </div>`;
}

function renderSetup() {
  pauseRun();
  setPlaying(true);
  const genChips = GENS.map(
    (g) => `
      <button type="button" class="qh-chip ${state.gens.has(g.gen) ? "on" : ""}" data-gen="${g.gen}" aria-pressed="${state.gens.has(g.gen)}">
        <span class="qh-chip-gen">Gen ${g.gen}</span><span class="qh-chip-sub">${g.region}</span>
      </button>`
  ).join("");
  const timerChips = TIMER_OPTIONS.map(
    (t) => `<button type="button" class="qh-chip qh-chip-sm ${state.timerMin === t.value ? "on" : ""}" data-timer="${t.value}" aria-pressed="${state.timerMin === t.value}">${t.label}</button>`
  ).join("");
  const total = GENS.filter((g) => state.gens.has(g.gen)).reduce((n, g) => n + g.end - g.start + 1, 0);
  const best = JSON.parse(localStorage.getItem(bestKey()) || "null");

  body().innerHTML = `
    <header class="qh-head">
      <button type="button" class="qh-back" data-action="chooser" aria-label="Back"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <div>
        <span class="qh-kicker">Dex Rush</span>
        <h2 class="qh-title">Set up your run</h2>
      </div>
    </header>

    <section class="qh-block">
      <div class="qh-block-head">
        <h3>Generations</h3>
        <div class="qh-inline-actions">
          <button type="button" class="qh-link" data-action="all-gens">All</button>
          <button type="button" class="qh-link" data-action="no-gens">None</button>
        </div>
      </div>
      <div class="qh-chip-grid">${genChips}</div>
    </section>

    <section class="qh-block">
      <h3>Timer</h3>
      <div class="qh-chip-row">${timerChips}</div>
    </section>

    <section class="qh-block">
      <label class="qh-toggle">
        <input type="checkbox" data-action="shadows" ${state.shadows ? "checked" : ""} />
        <span class="qh-toggle-track" aria-hidden="true"><span></span></span>
        <span><strong>Shadow hints</strong><small>Show silhouettes for the ones you haven't named</small></span>
      </label>
    </section>

    <footer class="qh-setup-foot">
      <div class="qh-setup-meta">
        <strong>${total.toLocaleString()}</strong> Pokémon to name
        ${best ? `<span class="qh-best">Best: ${best.found}/${best.total}${best.time ? ` in ${formatTime(best.time)}` : ""}</span>` : ""}
      </div>
      <button type="button" class="qh-primary" data-action="start" ${total === 0 ? "disabled" : ""}>
        Start <i class="fa-solid fa-play" aria-hidden="true"></i>
      </button>
    </footer>
  `;
}

async function startRun(resume = null) {
  setPlaying(true);
  const species = await loadSpecies();
  if (resume) {
    state.gens = new Set(resume.gens);
    state.timerMin = resume.timerMin;
    state.shadows = Boolean(resume.shadows);
  } else {
    clearSavedRun();
  }
  const ranges = GENS.filter((g) => state.gens.has(g.gen));
  state.pool = species.filter((s) => ranges.some((g) => s.id >= g.start && s.id <= g.end));
  state.found = new Set();
  state.finished = false;
  state.lastFound = [];
  state.pendingMatch = null;
  state.startedAt = Date.now() - (resume ? resume.elapsed : 0);
  renderGame();
  if (resume) {
    const byId = new Map(state.pool.map((s) => [s.id, s]));
    resume.found.forEach((id) => {
      const mon = byId.get(id);
      if (mon) revealFound(mon, false);
    });
    updateCounts();
  }
  startTimer();
  saveRun();
  playGenPlaylist(state.gens);
}

function renderGame() {
  const ranges = GENS.filter((g) => state.gens.has(g.gen));
  const sections = ranges
    .map((g) => {
      const mons = state.pool.filter((s) => s.id >= g.start && s.id <= g.end);
      const cells = mons
        .map(
          (s) => `
          <li class="rush-cell ${state.shadows ? "shadow" : ""}" data-id="${s.id}" title="#${s.id}">
            ${state.shadows ? sprite(s.id, "rush-shadow-img") : ""}
            <span class="rush-num">${s.id}</span>
          </li>`
        )
        .join("");
      return `
        <section class="rush-gen" data-gen="${g.gen}">
          <header class="rush-gen-head">
            <span>Gen ${g.gen} <em>${g.region}</em></span>
            <span class="rush-gen-count" data-gen-count="${g.gen}">0/${mons.length}</span>
          </header>
          <ol class="rush-grid">${cells}</ol>
        </section>`;
    })
    .join("");

  body().innerHTML = `
    <div class="rush-top">
      <div class="rush-top-row">
        <button type="button" class="qh-back" data-action="rush-setup" aria-label="Back to setup"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
        <div class="rush-stats">
          <span class="rush-found"><strong id="rush-found">0</strong> / ${state.pool.length}</span>
          <span class="rush-timer" id="rush-timer">${state.timerMin ? formatTime(state.timerMin * 60000) : "0:00"}</span>
        </div>
      </div>
      <div class="rush-progress" aria-hidden="true"><span id="rush-progress-bar"></span></div>
      <div class="rush-input-wrap">
        <i class="fa-solid fa-keyboard" aria-hidden="true"></i>
        <input id="rush-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type a Pokémon name..." aria-label="Type a Pokémon name" />
      </div>
      <div class="rush-ticker" id="rush-ticker" aria-live="polite"></div>
      <div class="rush-actions">
        <button type="button" class="qh-ghost" data-action="give-up">Give up</button>
        <button type="button" class="qh-ghost" data-action="restart">Restart</button>
      </div>
    </div>
    <div class="rush-board">${sections}</div>
  `;
  const input = body().querySelector("#rush-input");
  input.addEventListener("input", onType);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitPending(true);
    }
  });
  setTimeout(() => input.focus(), 60);
}

function renderSummary(gaveUp) {
  const elapsed = Date.now() - state.startedAt;
  const total = state.pool.length;
  const found = state.found.size;
  const key = bestKey();
  const prev = JSON.parse(localStorage.getItem(key) || "null");
  const isBest = !prev || found > prev.found || (found === prev.found && found === total && elapsed < prev.time);
  if (isBest) localStorage.setItem(key, JSON.stringify({ found, total, time: elapsed }));

  const top = body().querySelector(".rush-top");
  if (!top) return;
  top.querySelector(".rush-input-wrap")?.remove();
  top.querySelector(".rush-actions").innerHTML = `
    <div class="rush-summary">
      <strong>${found === total ? "Pokédex complete!" : gaveUp ? "Run ended" : "Time's up!"}</strong>
      <span>${found}/${total} named in ${formatTime(elapsed)}${isBest ? " &middot; New best" : ""}</span>
    </div>
    <button type="button" class="qh-primary" data-action="restart">Play again</button>
  `;
}

// ---------- gameplay ----------
function onType(e) {
  if (state.finished) return;
  clearTimeout(state.pendingMatch?.timer);
  state.pendingMatch = null;
  const value = normalize(e.target.value);
  if (!value) return;

  const matches = state.pool.filter((s) => !state.found.has(s.id) && s.answers.includes(value));
  if (!matches.length) return;

  // If another unnamed Pokémon starts with what's typed (Porygon -> Porygon2), wait a beat
  const longer = state.pool.some(
    (s) => !state.found.has(s.id) && s.answers.some((a) => a !== value && a.startsWith(value))
  );
  if (longer) {
    state.pendingMatch = { mon: matches[0], timer: setTimeout(() => commitPending(false), 750) };
  } else {
    acceptMon(matches[0]);
  }
}

function commitPending() {
  const pending = state.pendingMatch;
  if (!pending) return;
  clearTimeout(pending.timer);
  state.pendingMatch = null;
  const input = body().querySelector("#rush-input");
  if (input && pending.mon.answers.includes(normalize(input.value))) acceptMon(pending.mon);
}

function revealFound(mon, animate = true) {
  state.found.add(mon.id);
  const cell = body().querySelector(`.rush-cell[data-id="${mon.id}"]`);
  if (cell) {
    cell.classList.remove("shadow");
    cell.classList.add("found");
    if (!animate) cell.classList.add("no-anim");
    cell.innerHTML = `${sprite(mon.id)}<span class="rush-name">${escapeHtml(mon.display)}</span>`;
    cell.title = `#${mon.id} ${mon.display}`;
  }
}

function acceptMon(mon) {
  state.found.add(mon.id);
  const input = body().querySelector("#rush-input");
  if (input) input.value = "";
  saveRun();

  const cell = body().querySelector(`.rush-cell[data-id="${mon.id}"]`);
  if (cell) {
    cell.classList.remove("shadow");
    cell.classList.add("found");
    cell.innerHTML = `${sprite(mon.id)}<span class="rush-name">${escapeHtml(mon.display)}</span>`;
    cell.title = `#${mon.id} ${mon.display}`;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    cell.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center", inline: "nearest" });
  }

  updateCounts();
  const ticker = body().querySelector("#rush-ticker");
  if (ticker) {
    ticker.innerHTML = `<span class="rush-tick">${sprite(mon.id)}<span>${escapeHtml(mon.display)}</span><em>#${mon.id}</em></span>`;
  }
  if (state.found.size === state.pool.length) {
    finishRun(false);
    return;
  }
  const gen = GENS.find((g) => mon.id >= g.start && mon.id <= g.end);
  const genDone = gen && state.pool.filter((s) => s.id >= gen.start && s.id <= gen.end).every((s) => state.found.has(s.id));
  playSfx(genDone ? "genDone" : "correct");
}

function updateCounts() {
  const found = state.found.size;
  const foundEl = body().querySelector("#rush-found");
  if (foundEl) foundEl.textContent = found;
  const bar = body().querySelector("#rush-progress-bar");
  if (bar) bar.style.width = `${(found / Math.max(1, state.pool.length)) * 100}%`;
  GENS.forEach((g) => {
    const el = body().querySelector(`[data-gen-count="${g.gen}"]`);
    if (!el) return;
    const mons = state.pool.filter((s) => s.id >= g.start && s.id <= g.end);
    const n = mons.filter((s) => state.found.has(s.id)).length;
    el.textContent = `${n}/${mons.length}`;
    el.classList.toggle("done", n === mons.length);
  });
}

function finishRun(gaveUp) {
  if (state.finished) return;
  state.finished = true;
  stopTimer();
  clearSavedRun();
  playMusic(state.found.size === state.pool.length ? "victory" : "defeat");
  // Reveal what was missed
  state.pool.forEach((s) => {
    if (state.found.has(s.id)) return;
    const cell = body().querySelector(`.rush-cell[data-id="${s.id}"]`);
    if (!cell) return;
    cell.classList.remove("shadow");
    cell.classList.add("missed");
    cell.innerHTML = `${sprite(s.id)}<span class="rush-name">${escapeHtml(s.display)}</span>`;
  });
  renderSummary(gaveUp);
}

// ---------- timer ----------
function formatTime(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function startTimer() {
  stopTimer();
  const tick = () => {
    const el = body().querySelector("#rush-timer");
    if (!el) return;
    const elapsed = Date.now() - state.startedAt;
    if (state.timerMin) {
      const left = state.timerMin * 60000 - elapsed;
      el.textContent = formatTime(left);
      el.classList.toggle("low", left <= 30000);
      const secLeft = Math.ceil(left / 1000);
      if (left > 0 && secLeft <= 10 && secLeft !== state.lastTickSec) {
        state.lastTickSec = secLeft;
        playSfx("tick");
      }
      if (left <= 0) finishRun(false);
    } else {
      el.textContent = formatTime(elapsed);
    }
  };
  tick();
  let ticks = 0;
  state.timerHandle = setInterval(() => {
    tick();
    if (++ticks % 20 === 0) saveRun();
  }, 250);
}

function pauseRun() {
  stopMusic();
  if (state.timerHandle && !state.finished) saveRun();
  stopTimer();
}

function stopTimer() {
  clearInterval(state.timerHandle);
  state.timerHandle = null;
}

// ---------- events ----------
function onHubClick(e) {
  if (e.target.closest(".qh-chip, .qh-link, .qh-back, .qh-choice")) playSfx("blip");
  const genChip = e.target.closest("[data-gen]");
  if (genChip && genChip.classList.contains("qh-chip")) {
    const g = Number(genChip.dataset.gen);
    state.gens.has(g) ? state.gens.delete(g) : state.gens.add(g);
    renderSetup();
    return;
  }
  const timerChip = e.target.closest("[data-timer]");
  if (timerChip) {
    state.timerMin = Number(timerChip.dataset.timer);
    renderSetup();
    return;
  }
  const actionEl = e.target.closest("[data-action]");
  if (!actionEl) return;
  const action = actionEl.dataset.action;
  switch (action) {
    case "close":
      if (onRequestClose) onRequestClose();
      else closeQuizHub();
      break;
    case "chooser":
      renderChooser();
      break;
    case "whos-that":
      onPickWhosThat?.();
      break;
    case "rush-setup":
      renderSetup();
      break;
    case "battle":
      setPlaying(true);
      mountBattle(body());
      break;
    case "catch":
      setPlaying(true);
      mountCatch(body());
      break;
    case "all-gens":
      state.gens = new Set(GENS.map((g) => g.gen));
      renderSetup();
      break;
    case "no-gens":
      state.gens = new Set();
      renderSetup();
      break;
    case "shadows":
      state.shadows = actionEl.checked;
      break;
    case "start":
      startRun();
      break;
    case "resume-run": {
      const saved = getSavedRun();
      if (saved) startRun(saved);
      break;
    }
    case "discard-run":
      clearSavedRun();
      renderChooser();
      break;
    case "give-up":
      finishRun(true);
      break;
    case "restart":
      startRun();
      break;
  }
}

export function initQuizHub({ onWhosThat, onClose }) {
  onPickWhosThat = onWhosThat;
  onRequestClose = onClose || null;
  ensureRoot().addEventListener("click", onHubClick);
  ensureRoot().addEventListener("change", (e) => {
    if (e.target.matches('[data-action="shadows"]')) state.shadows = e.target.checked;
  });
}

export function openQuizHub() {
  ensureRoot();
  renderChooser();
  root.classList.remove("hidden");
  document.body.classList.add("quiz-hub-open");
}

export function closeQuizHub() {
  if (!root) return;
  pauseRun();
  stopBattle();
  stopCatch();
  clearTimeout(state.pendingMatch?.timer);
  root.classList.add("hidden");
  document.body.classList.remove("quiz-hub-open");
  setPlaying(false);
}

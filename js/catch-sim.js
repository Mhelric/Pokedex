// ==========================================
// CATCHING SIM
// Practise catching any wild Pokémon. Pick the species, then set up the
// encounter: level, starting HP, status, place, time of day, catch formula
// generation, Pokédex count (critical captures), whether it is already
// registered (Repeat Ball), your level (Level Ball) and how often it flees.
// In the encounter you weaken it (False Swipe, a strong hit, status moves)
// and throw any of 21 Poké Balls, each showing its live catch chance.
// Uses the real capture formulas (Gen 3-4 shake checks, Gen 5+ with
// critical captures, Gen 8+ low-level bonus). Capture rates and weights are
// prebuilt in data/catch-rates.json (scripts/build-catch-rates.py).
// ==========================================

import { backMirror } from "./battle-sim.js";
import { attachBattleKeys } from "./battle-keys.js";
import { fetchPokemonSummary, fetchFullPokedexDirectory, normalizeSearchString, MAX_POKEMON_ID } from "./api.js";
import { getTeamIds } from "./team.js";
import { getCaughtCount, isPokemonCaught, setPokemonCaught } from "./storage.js";
import { escapeHtml } from "./utils.js";
import { typeIcon } from "./icons.js";
import { playSfx, playMusic, playGenPlaylist, stopMusic } from "./chiptune.js";
import { cropSprite } from "./battle-sim.js";

const SPRITES = "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon";
const ITEMS = "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/items";
const CRIES = "https://cdn.jsdelivr.net/gh/PokeAPI/cries@main/cries/pokemon/latest";
const QUICK = [150, 25, 384, 129, 133, 143];
const UB_IDS = new Set([793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806]);
const HISTORY_KEY = "pokedex_catch_history";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pct = (p) => (p >= 1 ? "100%" : p >= 0.995 ? ">99%" : p < 0.001 ? (p > 0 ? "<0.1%" : "0%") : `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`);

// ---------- options ----------
const STATUSES = [
  { id: "none", label: "None" },
  { id: "slp", label: "Sleep", short: "SLP" },
  { id: "frz", label: "Freeze", short: "FRZ" },
  { id: "par", label: "Paralysis", short: "PAR" },
  { id: "brn", label: "Burn", short: "BRN" },
  { id: "psn", label: "Poison", short: "PSN" },
];
const PLACES = [
  { id: "grass", label: "Grass" },
  { id: "cave", label: "Cave" },
  { id: "water", label: "Surfing" },
  { id: "fishing", label: "Fishing" },
];
const TIMES = [
  { id: "day", label: "Day" },
  { id: "night", label: "Night" },
];
const GENS = [
  { id: 3, label: "Gen 3–4" },
  { id: 5, label: "Gen 5" },
  { id: 6, label: "Gen 6–7" },
  { id: 8, label: "Gen 8–9" },
];
const FLEE = [
  { id: 0, label: "Never" },
  { id: 0.1, label: "Sometimes" },
  { id: 0.25, label: "Often" },
];

// Poké Balls: mod(ctx) is the ball multiplier; rateAdd changes the catch
// rate itself (Heavy Ball); note explains when it is strong.
const BALLS = [
  { id: "poke-ball", name: "Poké Ball", mod: () => 1, note: "Standard ball" },
  { id: "great-ball", name: "Great Ball", mod: () => 1.5, note: "1.5×" },
  { id: "ultra-ball", name: "Ultra Ball", mod: () => 2, note: "2×" },
  { id: "master-ball", name: "Master Ball", mod: () => 255, master: true, note: "Never fails" },
  { id: "quick-ball", name: "Quick Ball", mod: (c) => (c.turn === 1 ? (c.gen >= 5 ? 5 : 4) : 1), note: "Strong on the first turn" },
  { id: "dusk-ball", name: "Dusk Ball", mod: (c) => (c.place === "cave" || c.time === "night" ? (c.gen >= 7 ? 3 : 3.5) : 1), note: "Caves and at night" },
  { id: "timer-ball", name: "Timer Ball", mod: (c) => (c.gen >= 5 ? Math.min(4, 1 + ((c.turn - 1) * 1229) / 4096) : Math.min(4, (c.turn + 9) / 10)), note: "Better each turn, up to 4×" },
  { id: "net-ball", name: "Net Ball", mod: (c) => (c.types.includes("water") || c.types.includes("bug") ? (c.gen >= 7 ? 3.5 : 3) : 1), note: "Water and Bug types" },
  { id: "dive-ball", name: "Dive Ball", mod: (c) => (c.place === "water" || c.place === "fishing" ? 3.5 : 1), note: "Surfing or fishing" },
  { id: "nest-ball", name: "Nest Ball", mod: (c) => (c.gen >= 5 ? Math.max(1, (41 - c.level) / 10) : Math.max(1, (40 - c.level) / 10)), note: "Low-level Pokémon" },
  { id: "repeat-ball", name: "Repeat Ball", mod: (c) => (c.already ? 3.5 : 1), note: "Already registered as caught" },
  { id: "level-ball", name: "Level Ball", mod: (c) => (c.myLevel >= c.level * 4 ? 8 : c.myLevel >= c.level * 2 ? 4 : c.myLevel > c.level ? 2 : 1), note: "Your level above theirs" },
  { id: "heavy-ball", name: "Heavy Ball", mod: () => 1, rateAdd: (c) => heavyAdd(c), note: "Heavy Pokémon" },
  { id: "fast-ball", name: "Fast Ball", mod: (c) => (c.speed >= 100 ? 4 : 1), note: "Base Speed 100+" },
  { id: "beast-ball", name: "Beast Ball", mod: (c) => (c.ub ? 5 : 0.1), note: "Ultra Beasts only" },
  { id: "safari-ball", name: "Safari Ball", mod: () => 1.5, note: "1.5×" },
  { id: "premier-ball", name: "Premier Ball", mod: () => 1, note: "Same as a Poké Ball" },
  { id: "luxury-ball", name: "Luxury Ball", mod: () => 1, note: "Same as a Poké Ball" },
  { id: "heal-ball", name: "Heal Ball", mod: () => 1, note: "Same as a Poké Ball" },
  { id: "dream-ball", name: "Dream Ball", mod: (c) => (c.gen >= 8 && c.status === "slp" ? 4 : 1), note: "Sleeping Pokémon (Gen 8+)" },
  { id: "cherish-ball", name: "Cherish Ball", mod: () => 1, note: "Same as a Poké Ball" },
];
function heavyAdd(c) {
  const kg = c.weight / 10;
  if (c.gen >= 7) return kg >= 300 ? 30 : kg >= 200 ? 20 : kg >= 100 ? 0 : -20;
  return kg >= 409.6 ? 40 : kg >= 307.2 ? 30 : kg >= 204.8 ? 20 : -20;
}

// ---------- capture formula ----------
function statusMod(status, gen) {
  if (status === "slp" || status === "frz") return gen >= 5 ? 2.5 : 2;
  if (status === "par" || status === "brn" || status === "psn") return 1.5;
  return 1;
}
function critMult(caught) {
  if (caught > 600) return 2.5;
  if (caught > 450) return 2;
  if (caught > 300) return 1.5;
  if (caught > 150) return 1;
  if (caught > 30) return 0.5;
  return 0;
}
// Returns the full odds for one ball in the current state
function odds(ball, c) {
  if (ball.master) return { p: 1, a: 255, q: 1, n: 1, pc: 0, mod: 255 };
  const rate = clamp(c.rate + (ball.rateAdd ? ball.rateAdd(c) : 0), 1, 255);
  const mod = ball.mod(c);
  let a = ((3 * c.maxHp - 2 * c.hp) * rate * mod) / (3 * c.maxHp);
  a *= statusMod(c.status, c.gen);
  if (c.gen >= 8 && c.level <= 20) a *= (30 - c.level) / 10;
  a = Math.max(1, Math.floor(a));
  if (a >= 255) return { p: 1, a, q: 1, n: 1, pc: 0, mod };
  let q, n;
  if (c.gen <= 4) {
    const b = Math.floor(1048560 / Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / a))))));
    q = Math.min(1, b / 65536);
    n = 4;
  } else {
    const b = Math.floor(65536 / Math.pow(255 / a, 0.1875));
    q = Math.min(1, b / 65536);
    n = c.gen === 5 ? 3 : 4;
  }
  const pc = c.gen >= 5 ? Math.min(1, Math.floor((a * critMult(c.dex)) / 6) / 256) : 0;
  const p = pc * q + (1 - pc) * Math.pow(q, n);
  return { p, a, q, n, pc, mod };
}
// Rolls one throw: how many shakes, caught or not, critical or not
function roll(o) {
  if (o.p >= 1) return { caught: true, shakes: 3, crit: false };
  if (Math.random() < o.pc) {
    const ok = Math.random() < o.q;
    return { caught: ok, shakes: ok ? 1 : 0, crit: true };
  }
  let passed = 0;
  while (passed < o.n && Math.random() < o.q) passed++;
  return { caught: passed === o.n, shakes: Math.min(3, passed), crit: false };
}

// ---------- state ----------
let root = null;
let detachKeys = null;
let token = 0;
let directory = null;
let pickQuery = "";
let busy = false;
let enc = null; // live encounter
const setup = {
  id: null,
  p: null, // summary
  rate: 45,
  weight: 100,
  flags: 0,
  level: 25,
  hpPct: 100,
  status: "none",
  place: "grass",
  time: "day",
  gen: 8,
  dex: 0,
  already: false,
  myLevel: 50,
  flee: 0,
  shiny: false,
  showOdds: true,
};
let rates = null;

async function loadRates() {
  if (rates) return rates;
  try {
    const res = await fetch("data/catch-rates.json");
    rates = await res.json();
  } catch {
    rates = {};
  }
  return rates;
}
async function loadDirectory() {
  if (directory?.length) return directory;
  try {
    const list = await fetchFullPokedexDirectory();
    directory = list
      .filter((d) => d.id >= 1 && d.id <= MAX_POKEMON_ID)
      .map((d) => ({ id: d.id, name: d.displayName || d.name, key: normalizeSearchString(d.displayName || d.name) }));
  } catch {
    directory = [];
  }
  return directory;
}
const nameOf = (id) => directory?.find((d) => d.id === id)?.name || `#${id}`;
const statAt = (base, level) => Math.floor(((2 * base + 31) * level) / 100) + level + 10;

function readHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}
function pushHistory(entry) {
  const list = [entry, ...readHistory()].slice(0, 12);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch {}
}

// Context the ball and formula functions read
function ctx(src = enc) {
  const s = src || setup;
  const p = setup.p;
  const level = s.level ?? setup.level;
  const maxHp = s.maxHp ?? statAt(p?.stats?.hp || 50, level);
  const hp = s.hp ?? Math.max(1, Math.round((maxHp * setup.hpPct) / 100));
  return {
    rate: setup.rate,
    weight: setup.weight,
    ub: UB_IDS.has(setup.id),
    types: p?.types || [],
    speed: p?.stats?.speed || 0,
    level,
    maxHp,
    hp,
    status: s.status ?? setup.status,
    turn: s.turn ?? 1,
    place: setup.place,
    time: setup.time,
    gen: setup.gen,
    dex: setup.dex,
    already: setup.already,
    myLevel: setup.myLevel,
  };
}

// ---------- screens ----------
function head(kicker, title, back) {
  return `<header class="qh-head">
      <button type="button" class="qh-back" ${back} aria-label="Back"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <div><span class="qh-kicker">${escapeHtml(kicker)}</span><h2 class="qh-title">${escapeHtml(title)}</h2></div>
    </header>`;
}
const ballImg = (id, cls = "cs-ball-img") => `<img class="${cls}" src="${ITEMS}/${id}.png" alt="" decoding="async" draggable="false" />`;

function pickCard(id) {
  return `<button type="button" class="bs-pick" data-cs-pick="${id}" aria-label="${escapeHtml(nameOf(id))}">
    <img src="${SPRITES}/${id}.png" alt="" loading="lazy" decoding="async" />
    <span class="bs-pick-name">${escapeHtml(nameOf(id))}</span>
    <span class="bs-pick-num">#${String(id).padStart(4, "0")}</span>
  </button>`;
}

function renderPickList() {
  const box = root?.querySelector(".bs-pick-list");
  if (!box) return;
  const q = normalizeSearchString(pickQuery);
  if (q) {
    const num = /^\d+$/.test(q) ? Number(q) : null;
    const hits = (directory || [])
      .filter((d) => (num ? String(d.id).startsWith(String(num)) : d.key.includes(q)))
      .sort((x, y) => (num ? (x.id === num ? -1 : y.id === num ? 1 : x.id - y.id) : y.key.startsWith(q) - x.key.startsWith(q) || x.id - y.id))
      .slice(0, 36);
    box.innerHTML = hits.length
      ? `<div class="bs-pick-grid">${hits.map((d) => pickCard(d.id)).join("")}</div>`
      : `<p class="bs-hint bs-empty">No Pokémon called “${escapeHtml(pickQuery.trim())}”.</p>`;
    return;
  }
  box.innerHTML = `
    <h3 class="bs-sec">Popular practice</h3>
    <div class="bs-pick-grid">${QUICK.map(pickCard).join("")}</div>`;
}

async function renderPick() {
  token++;
  enc = null;
  root.innerHTML = `
    ${head("Games", "Catching Sim", 'data-action="chooser"')}
    <p class="bs-hint cs-intro">Pick a wild Pokémon, then set up the encounter.</p>
    <div class="bs-search-row">
      <label class="bs-search">
        <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        <input type="search" data-cs-search placeholder="Search any Pokémon or #" autocomplete="off" spellcheck="false" aria-label="Search any Pokémon" value="${escapeHtml(pickQuery)}" />
      </label>
      <button type="button" class="qh-ghost bs-random" data-cs-random aria-label="Random Pokémon"><i class="fa-solid fa-shuffle" aria-hidden="true"></i><span>Random</span></button>
    </div>
    <div class="bs-pick-list"><p class="bs-hint">Loading Pokémon…</p></div>
    ${historyHtml()}`;
  await loadDirectory();
  renderPickList();
}

function historyHtml() {
  const list = readHistory();
  if (!list.length) return "";
  return `<h3 class="bs-sec cs-hist-title">Recent practice</h3>
    <ul class="cs-hist">${list
      .map(
        (h) => `<li class="${h.caught ? "ok" : "no"}">
          <img src="${SPRITES}/${h.id}.png" alt="" loading="lazy" />
          <span class="cs-hist-name">${escapeHtml(h.name)} <small>Lv${h.level}</small></span>
          <span class="cs-hist-res">${h.caught ? `${ballImg(h.ball, "cs-hist-ball")} Caught` : escapeHtml(h.end || "Got away")}</span>
          <span class="cs-hist-meta">${h.throws} ball${h.throws === 1 ? "" : "s"} · ${h.turns} turn${h.turns === 1 ? "" : "s"}</span>
        </li>`
      )
      .join("")}</ul>`;
}

async function choose(id) {
  const my = ++token;
  root.innerHTML = `${head("Catching Sim", "Loading…", 'data-cs-nav="pick"')}<p class="bs-hint">Getting ${escapeHtml(nameOf(id))} ready…</p>`;
  const [p, r] = await Promise.all([fetchPokemonSummary(id).catch(() => null), loadRates()]);
  if (my !== token || !root) return;
  if (!p) {
    root.innerHTML = `${head("Catching Sim", "Couldn't load", 'data-cs-nav="pick"')}<p class="bs-hint">That Pokémon couldn't be loaded. Check your connection and try again.</p>`;
    return;
  }
  const [rate, weight, flags] = r[String(id)] || [45, 100, 0];
  const changed = setup.id !== id;
  Object.assign(setup, { id, p, rate, weight, flags });
  if (changed) {
    setup.already = isPokemonCaught(id);
    setup.level = flags & 3 ? 70 : 25;
    setup.hpPct = 100;
    setup.status = "none";
  }
  setup.dex = getCaughtCount();
  renderSetup();
}

function seg(name, list, value) {
  return `<div class="cs-seg" role="radiogroup">${list
    .map((o) => `<button type="button" role="radio" class="cs-seg-btn${o.id === value ? " on" : ""}" aria-checked="${o.id === value}" data-cs-set="${name}" data-cs-val="${o.id}">${escapeHtml(o.label)}</button>`)
    .join("")}</div>`;
}
function slider(name, label, min, max, value, suffix = "") {
  return `<label class="cs-slider">
      <span class="cs-opt-label">${escapeHtml(label)} <b data-cs-out="${name}">${value}${suffix}</b></span>
      <input type="range" min="${min}" max="${max}" value="${value}" data-cs-range="${name}" data-cs-suffix="${suffix}" />
    </label>`;
}
function toggle(name, label, on, sub = "") {
  return `<label class="cs-toggle">
      <input type="checkbox" data-cs-check="${name}"${on ? " checked" : ""} />
      <span class="cs-toggle-track" aria-hidden="true"><i></i></span>
      <span class="cs-toggle-text">${escapeHtml(label)}${sub ? `<small>${escapeHtml(sub)}</small>` : ""}</span>
    </label>`;
}

function rarityTag() {
  if (setup.flags & 2) return `<span class="cs-tag myth">Mythical</span>`;
  if (setup.flags & 1) return `<span class="cs-tag legend">Legendary</span>`;
  if (UB_IDS.has(setup.id)) return `<span class="cs-tag ub">Ultra Beast</span>`;
  return "";
}

function renderSetup() {
  token++;
  enc = null;
  const p = setup.p;
  const name = nameOf(setup.id);
  root.innerHTML = `
    ${head("Catching Sim", "Set up the encounter", 'data-cs-nav="pick"')}
    <div class="cs-setup">
      <section class="cs-card cs-target">
        <img class="cs-target-img" src="${SPRITES}/${setup.shiny ? "shiny/" : ""}${setup.id}.png" alt="" />
        <div class="cs-target-text">
          <strong>${escapeHtml(name)} ${rarityTag()}</strong>
          <span class="cs-target-types">${(p.types || []).map((t) => `<span class="bs-t type-${t}" title="${cap(t)}">${typeIcon(t)}</span>`).join("")}</span>
          <span class="cs-target-meta">Catch rate <b>${setup.rate}</b> · ${(setup.weight / 10).toFixed(1)} kg · Speed ${p.stats?.speed ?? "?"}</span>
        </div>
        <button type="button" class="qh-ghost cs-change" data-cs-nav="pick">Change</button>
      </section>

      <section class="cs-card">
        <h3 class="bs-sec">Wild Pokémon</h3>
        ${slider("level", "Level", 1, 100, setup.level)}
        ${slider("hpPct", "Starting HP", 1, 100, setup.hpPct, "%")}
        <span class="cs-opt-label">Status</span>
        ${seg("status", STATUSES, setup.status)}
        <span class="cs-opt-label">Wild Pokémon flees</span>
        ${seg("flee", FLEE, setup.flee)}
        ${toggle("shiny", "Shiny", setup.shiny)}
      </section>

      <section class="cs-card">
        <h3 class="bs-sec">Where and when</h3>
        <span class="cs-opt-label">Place</span>
        ${seg("place", PLACES, setup.place)}
        <span class="cs-opt-label">Time of day</span>
        ${seg("time", TIMES, setup.time)}
      </section>

      <section class="cs-card">
        <h3 class="bs-sec">Rules</h3>
        <span class="cs-opt-label">Catch formula</span>
        ${seg("gen", GENS, setup.gen)}
        ${slider("dex", "Pokémon caught in your Pokédex", 0, MAX_POKEMON_ID, setup.dex)}
        <p class="cs-note" data-cs-crit></p>
        ${slider("myLevel", "Your Pokémon's level", 1, 100, setup.myLevel)}
        ${toggle("already", "Already registered as caught", setup.already, "Makes the Repeat Ball 3.5×")}
        ${toggle("showOdds", "Show catch chances", setup.showOdds, "Turn off to practise blind")}
      </section>

      <section class="cs-card cs-best" data-cs-best></section>
    </div>
    <div class="cs-go-bar">
      <button type="button" class="qh-primary cs-go" data-cs-start>Start encounter <i class="fa-solid fa-play" aria-hidden="true"></i></button>
    </div>`;
  updateSetupPreview();
}

// Best balls for the starting conditions, plus the critical capture note
function updateSetupPreview() {
  const box = root?.querySelector("[data-cs-best]");
  if (!box) return;
  const c = ctx(null);
  const ranked = BALLS.filter((b) => !b.master)
    .map((b) => ({ b, o: odds(b, c) }))
    .sort((x, y) => y.o.p - x.o.p);
  const poke = ranked.find((r) => r.b.id === "poke-ball");
  const top = ranked.slice(0, 3);
  box.innerHTML = `<h3 class="bs-sec">Starting odds</h3>
    <div class="cs-best-row">
      ${[poke, ...top.filter((r) => r.b.id !== "poke-ball")].slice(0, 4)
        .map((r) => `<div class="cs-best-item">${ballImg(r.b.id)}<span>${escapeHtml(r.b.name)}</span><b>${pct(r.o.p)}</b></div>`)
        .join("")}
    </div>
    <p class="cs-note">At ${c.hp}/${c.maxHp} HP on turn 1. Lower its HP and give it a status to raise every ball.</p>`;
  const crit = root.querySelector("[data-cs-crit]");
  if (crit) {
    const m = critMult(setup.dex);
    crit.textContent = setup.gen < 5 ? "Critical captures start in Gen 5." : m ? `Critical capture chance ×${m}. A critical capture shakes once.` : "Catch 31+ Pokémon to unlock critical captures.";
  }
}

// ---------- encounter ----------
function spriteHtml(id, kind) {
  const url = kind === "back" ? `${SPRITES}/back/${id}.png` : `${SPRITES}/${setup.shiny ? "shiny/" : ""}${id}.png`;
  const fallback = kind === "back" ? `${backMirror(id)}|${SPRITES}/${id}.png` : `${SPRITES}/${id}.png`;
  return `<span class="bs-body"><img class="bs-mon bs-mon-${kind === "back" ? "me" : "foe"}" src="${url}" data-fallbacks="${fallback}" alt="" decoding="async" draggable="false" crossorigin="anonymous" /></span>`;
}

const SPRITE_BOX = { foe: [0.4, 0.54], me: [0.48, 0.82] };
function sizeSprite(img) {
  const field = root?.querySelector(".bs-field");
  const cw = Number(img.dataset.cw);
  const ch = Number(img.dataset.ch);
  if (!field || !cw || !ch) return;
  const [bw, bh] = SPRITE_BOX[img.classList.contains("bs-mon-me") ? "me" : "foe"];
  const fw = field.clientWidth * bw;
  const fh = field.clientHeight * bh;
  const canvas = Number(img.dataset.nw) || 96;
  const scale = Math.max(1, Math.min(Math.min(fw, fh) / canvas, fw / cw, fh / ch));
  img.style.width = `${Math.round(cw * scale)}px`;
  img.style.height = `${Math.round(ch * scale)}px`;
}
function fitSprite(img) {
  if (img.dataset.cw) return sizeSprite(img);
  img.dataset.nw = Math.max(img.naturalWidth, img.naturalHeight);
  try {
    const crop = cropSprite(img);
    if (crop) {
      img.dataset.cw = crop.cw;
      img.dataset.ch = crop.ch;
      img.src = crop.url;
      return;
    }
  } catch {}
  img.dataset.cw = img.naturalWidth;
  img.dataset.ch = img.naturalHeight;
  sizeSprite(img);
}
let observer = null;
function watchSprites() {
  const field = root?.querySelector(".bs-field");
  if (field && "ResizeObserver" in window) {
    observer ??= new ResizeObserver(() => root?.querySelectorAll(".bs-mon[data-cw]").forEach(sizeSprite));
    observer.disconnect();
    observer.observe(field);
  }
  root?.querySelectorAll(".bs-mon").forEach((img) => {
    img.addEventListener("load", () => fitSprite(img));
    if (img.complete && img.naturalWidth) fitSprite(img);
  });
}

function playCry(id) {
  try {
    const a = new Audio(`${CRIES}/${id}.ogg`);
    a.volume = 0.3;
    a.play().catch(() => {});
  } catch {}
}

const hpClass = (r) => (r > 0.5 ? "hp-high" : r > 0.2 ? "hp-mid" : "hp-low");
function foeHud() {
  const r = enc.hp / enc.maxHp;
  const st = STATUSES.find((s) => s.id === enc.status);
  return `<div class="bs-hud bs-hud-foe">
    <div class="bs-hud-top">
      <strong>${escapeHtml(enc.name)}</strong>
      ${st?.short ? `<span class="cs-st cs-st-${st.id}">${st.short}</span>` : ""}
      <span class="bs-lv">Lv${enc.level}</span>
    </div>
    <div class="bs-hp"><span class="bs-hp-label">HP</span><div class="bs-hp-track"><i class="bs-hp-fill ${hpClass(r)}" style="width:${r * 100}%"></i></div></div>
  </div>`;
}
function meHud() {
  return `<div class="bs-hud bs-hud-me cs-hud-me">
    <div class="bs-hud-top"><strong>${escapeHtml(enc.myName)}</strong><span class="bs-lv">Lv${setup.myLevel}</span></div>
    <div class="cs-count"><span>Turn <b data-cs-turn>${enc.turn}</b></span><span>Balls <b data-cs-throws>${enc.throws}</b></span></div>
  </div>`;
}
function refreshHuds() {
  const f = root?.querySelector(".bs-hud-foe");
  if (f) f.outerHTML = foeHud();
  const t = root?.querySelector("[data-cs-turn]");
  if (t) t.textContent = enc.turn;
  const b = root?.querySelector("[data-cs-throws]");
  if (b) b.textContent = enc.throws;
}

async function startEncounter() {
  const my = ++token;
  busy = false;
  const region = setup.p?.generation || setup.gen;
  if (region) playGenPlaylist(new Set([region]));
  const level = setup.level;
  const maxHp = statAt(setup.p.stats?.hp || 50, level);
  const team = getTeamIds();
  const myId = team[0] || 25;
  if (!directory?.length) await loadDirectory();
  enc = {
    id: setup.id,
    name: nameOf(setup.id),
    myId,
    myName: nameOf(myId),
    level,
    maxHp,
    hp: Math.max(1, Math.round((maxHp * setup.hpPct) / 100)),
    status: setup.status,
    sleep: setup.status === "slp" ? 3 + Math.floor(Math.random() * 3) : 0,
    turn: 1,
    throws: 0,
    used: {},
    over: false,
  };
  root.innerHTML = `
    <header class="qh-head bs-head">
      <button type="button" class="qh-back" data-cs-leave aria-label="Leave encounter"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <div><span class="qh-kicker">Catching Sim</span><h2 class="qh-title">Wild ${escapeHtml(enc.name)}</h2></div>
    </header>
    <div class="bs-field cs-field cs-${setup.place} cs-${setup.time}">
      <div class="bs-side bs-side-foe">
        ${foeHud()}
        <div class="bs-mon-wrap"><span class="bs-pad"></span>${spriteHtml(enc.id, "front")}</div>
      </div>
      <div class="bs-side bs-side-me">
        <div class="bs-mon-wrap"><span class="bs-pad"></span>${spriteHtml(myId, "back")}</div>
        ${meHud()}
      </div>
      <div class="bs-fx" aria-hidden="true"></div>
      <div class="bs-flash" aria-hidden="true"></div>
    </div>
    <div class="bs-panel bs-p-text">
      <div class="bs-msg" aria-live="polite"></div>
      <div class="bs-moves"></div>
    </div>`;
  watchSprites();
  root.querySelector(".bs-side-foe .bs-body")?.classList.add("bs-sendout");
  playCry(enc.id);
  await say(`A wild ${enc.name} appeared!${setup.shiny ? " It's shiny!" : ""}`, my, 700);
  if (my !== token) return;
  showActions();
}

async function say(text, my, hold = 620) {
  if (my !== token || !root) return;
  const msg = root.querySelector(".bs-msg");
  if (!msg) return;
  msg.classList.remove("bs-msg-done");
  msg.textContent = "";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) msg.textContent = text;
  else {
    for (let i = 1; i <= text.length; i++) {
      if (my !== token) return;
      msg.textContent = text.slice(0, i);
      await wait(16);
    }
  }
  msg.classList.add("bs-msg-done");
  await wait(hold);
}
function setMsg(text) {
  const msg = root?.querySelector(".bs-msg");
  if (!msg) return;
  msg.classList.remove("bs-msg-done");
  msg.textContent = text;
}

function panelMode(mode) {
  const panel = root?.querySelector(".bs-panel");
  if (!panel) return;
  panel.classList.remove("bs-p-text", "bs-p-cmd", "bs-p-fight", "bs-p-list", "bs-p-confirm");
  panel.classList.add(`bs-p-${mode}`);
}

function showActions() {
  if (!enc || enc.over) return;
  panelMode("cmd");
  setMsg(`What will you do?`);
  root.querySelector(".bs-moves").innerHTML = `<div class="bs-menu bs-cmd" role="menu">
      <button type="button" class="bs-opt" role="menuitem" data-cs-menu="balls">Ball</button>
      <button type="button" class="bs-opt" role="menuitem" data-cs-menu="moves">Weaken</button>
      <span></span>
      <button type="button" class="bs-opt" role="menuitem" data-cs-run>Run</button>
    </div>`;
  root.querySelector("[data-cs-menu=balls]")?.focus({ preventScroll: true });
}

// Leaving the encounter asks first
function showRunConfirm() {
  if (!enc || enc.over || busy) return;
  panelMode("confirm");
  setMsg("Run away from the encounter?");
  root.querySelector(".bs-moves").innerHTML = `<div class="bs-menu bs-yesno" role="menu">
      <button type="button" class="bs-opt" role="menuitem" data-cs-nav="setup">Yes</button>
      <button type="button" class="bs-opt" role="menuitem" data-cs-menu="main">No</button>
    </div>`;
  root.querySelector("[data-cs-menu=main]")?.focus({ preventScroll: true });
}

function showBalls() {
  const c = ctx();
  const items = BALLS.map((b) => {
    const o = odds(b, c);
    const strong = !b.master && o.mod > 1;
    return `<button type="button" class="cs-ball${strong ? " strong" : ""}" data-cs-throw="${b.id}" title="${escapeHtml(b.note)}">
      ${ballImg(b.id)}
      <span class="cs-ball-name">${escapeHtml(b.name)}</span>
      ${setup.showOdds ? `<b class="cs-ball-pct">${pct(o.p)}</b>` : `<small class="cs-ball-note">${escapeHtml(b.note)}</small>`}
    </button>`;
  }).join("");
  panelMode("list");
  root.querySelector(".bs-moves").innerHTML = `<div class="bs-menu cs-ball-menu"><div class="cs-balls">${items}</div></div>
    <div class="bs-menu bs-move-side"><div class="bs-move-info">${setup.showOdds ? "Catch chance right now" : "Pick a ball"}</div><button type="button" class="bs-opt bs-back-opt" data-cs-menu="main">Back</button></div>`;
}

// Your moves: no Pokémon is ever knocked out by False Swipe; the strong hit
// can make it faint (that ends the practice, like the games)
const MOVES = [
  { id: "false-swipe", name: "False Swipe", type: "normal", note: "Never knocks it out" },
  { id: "hit", name: "Strong hit", type: "fighting", note: "Big damage, can faint it" },
  { id: "spore", name: "Spore", type: "grass", note: "Puts it to sleep", status: "slp" },
  { id: "thunder-wave", name: "Thunder Wave", type: "electric", note: "Paralyses it", status: "par" },
  { id: "will-o-wisp", name: "Will-O-Wisp", type: "fire", note: "Burns it", status: "brn" },
  { id: "toxic", name: "Toxic", type: "poison", note: "Poisons it", status: "psn" },
];
function immune(move) {
  const t = setup.p?.types || [];
  if (move.status === "slp" && setup.gen >= 6 && t.includes("grass")) return true;
  if (move.status === "par" && (t.includes("ground") || (setup.gen >= 6 && t.includes("electric")))) return true;
  if (move.status === "brn" && t.includes("fire")) return true;
  if (move.status === "psn" && (t.includes("poison") || t.includes("steel"))) return true;
  if (move.id === "false-swipe" && t.includes("ghost")) return true;
  return false;
}
function showMoves() {
  panelMode("fight");
  root.querySelector(".bs-moves").innerHTML = `<div class="bs-menu bs-fight-list cs-move-list" role="menu">${MOVES.map((m, i) => {
      const blocked = m.status && enc.status !== "none";
      return `<button type="button" class="bs-opt bs-move-opt" role="menuitem" data-cs-move="${m.id}" data-cs-mi="${i}"${blocked ? " disabled" : ""}>${escapeHtml(m.name)}</button>`;
    }).join("")}</div>
    <div class="bs-menu bs-move-side"><div class="bs-move-info"></div><button type="button" class="bs-opt bs-back-opt" data-cs-menu="main">Back</button></div>`;
  moveNote(0);
}
function moveNote(i) {
  const m = MOVES[i];
  const info = root?.querySelector(".bs-move-info");
  if (!m || !info || !enc) return;
  const blocked = m.status && enc.status !== "none";
  info.innerHTML = `<span class="bs-mi-row"><span>Type/</span><b class="bs-mi-type"><span class="bs-t type-${m.type}">${typeIcon(m.type)}</span>${cap(m.type)}</b></span>
    <span class="cs-mi-note">${escapeHtml(blocked ? "Already has a status" : immune(m) ? "It won't work on this Pokémon" : m.note)}</span>`;
}

function setHp(from) {
  const fill = root?.querySelector(".bs-hud-foe .bs-hp-fill");
  const to = enc.hp;
  const dur = Math.min(900, 250 + Math.abs(from - to) * 6);
  const t0 = performance.now();
  return new Promise((resolve) => {
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const r = (from + (to - from) * k) / enc.maxHp;
      if (fill) {
        fill.style.width = `${r * 100}%`;
        fill.className = `bs-hp-fill ${hpClass(r)}`;
      }
      if (k < 1 && root) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}
function anim(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
function flash(color = "#fff") {
  const f = root?.querySelector(".bs-flash");
  if (!f) return;
  f.style.setProperty("--flash", color);
  anim(f, "on");
}

async function useMove(id) {
  if (busy || !enc || enc.over) return;
  busy = true;
  const my = token;
  const m = MOVES.find((x) => x.id === id);
  root.querySelector(".bs-moves").innerHTML = "";
  panelMode("text");
  await say(`${enc.myName} used ${m.name}!`, my, 260);
  if (my !== token) return;
  anim(root.querySelector(".bs-side-me .bs-body"), "bs-lunge-me");
  await wait(200);
  if (immune(m)) {
    await say(`It doesn't affect wild ${enc.name}…`, my);
  } else if (m.status) {
    enc.status = m.status;
    if (m.status === "slp") enc.sleep = 2 + Math.floor(Math.random() * 3);
    flash(m.status === "slp" ? "#c4b5fd" : m.status === "par" ? "#fde047" : m.status === "brn" ? "#fb923c" : "#c084fc");
    playSfx("fxSparkle");
    refreshHuds();
    const word = { slp: "fell asleep", par: "is paralysed! It may be unable to move", brn: "was burned", psn: "was badly poisoned" }[m.status];
    await say(`Wild ${enc.name} ${word}!`, my);
  } else {
    const from = enc.hp;
    const frac = m.id === "false-swipe" ? 0.2 + Math.random() * 0.25 : 0.35 + Math.random() * 0.45;
    const dmg = Math.max(1, Math.round(enc.maxHp * frac));
    enc.hp = m.id === "false-swipe" ? Math.max(1, enc.hp - dmg) : Math.max(0, enc.hp - dmg);
    anim(root.querySelector(".bs-side-foe .bs-body"), "bs-hit");
    playSfx(m.id === "hit" ? "hitSuper" : "hit");
    await setHp(from);
    if (my !== token) return;
    if (enc.hp <= 0) {
      playSfx("faint");
      root.querySelector(".bs-side-foe .bs-body")?.classList.add("cs-faint");
      await say(`Wild ${enc.name} fainted! It can't be caught now.`, my, 800);
      return finish(false, "Fainted");
    }
    if (from === enc.hp) await say(`Wild ${enc.name} is hanging on with 1 HP!`, my);
  }
  if (my !== token) return;
  await wildTurn(my);
}

// The wild Pokémon's turn: wake up, take burn/poison damage, maybe flee
async function wildTurn(my) {
  if (!enc || enc.over || my !== token) return;
  if (enc.status === "slp") {
    enc.sleep--;
    if (enc.sleep <= 0) {
      enc.status = "none";
      refreshHuds();
      await say(`Wild ${enc.name} woke up!`, my);
    } else await say(`Wild ${enc.name} is fast asleep.`, my, 420);
  } else if (enc.status === "brn" || enc.status === "psn") {
    const from = enc.hp;
    enc.hp = Math.max(1, enc.hp - Math.max(1, Math.floor(enc.maxHp / (enc.status === "brn" ? 16 : 8))));
    if (enc.hp !== from) {
      anim(root.querySelector(".bs-side-foe .bs-body"), "bs-hit");
      await setHp(from);
      await say(`Wild ${enc.name} is hurt by its ${enc.status === "brn" ? "burn" : "poison"}!`, my, 420);
    }
  }
  if (my !== token) return;
  const asleep = enc.status === "slp" || enc.status === "frz";
  const stuck = enc.status === "par" && Math.random() < 0.25;
  if (setup.flee && !asleep && !stuck && Math.random() < setup.flee) {
    root.querySelector(".bs-side-foe .bs-body")?.classList.add("cs-flee");
    playSfx("blip");
    await say(`Wild ${enc.name} fled!`, my, 800);
    return finish(false, "Fled");
  }
  if (!asleep && Math.random() < 0.3) await say(stuck ? `Wild ${enc.name} is paralysed! It can't move!` : `Wild ${enc.name} is watching you closely…`, my, 420);
  enc.turn++;
  refreshHuds();
  busy = false;
  showActions();
}

const BREAK_LINES = ["Oh no! The Pokémon broke free!", "Aww! It appeared to be caught!", "Aargh! Almost had it!", "Gah! It was so close, too!"];

async function throwBall(id) {
  if (busy || !enc || enc.over) return;
  busy = true;
  const my = token;
  const ball = BALLS.find((b) => b.id === id);
  const o = odds(ball, ctx());
  const result = roll(o);
  enc.throws++;
  enc.used[id] = (enc.used[id] || 0) + 1;
  refreshHuds();
  root.querySelector(".bs-moves").innerHTML = "";
  panelMode("text");
  await say(`You threw a ${ball.name}!`, my, 120);
  if (my !== token) return;

  const field = root.querySelector(".bs-field");
  const fx = root.querySelector(".bs-fx");
  const body = root.querySelector(".bs-side-foe .bs-body");
  const img = body?.querySelector("img");
  const fr = field.getBoundingClientRect();
  const r = img.getBoundingClientRect();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Where the ball opens: just above the Pokémon's middle; where it lands:
  // on the platform under its feet
  const x1 = r.left - fr.left + r.width / 2;
  const y1 = r.top - fr.top + r.height * 0.35;
  const wrap = root.querySelector(".bs-side-foe .bs-mon-wrap").getBoundingClientRect();
  const yFloor = wrap.top - fr.top - 4;
  const x0 = fr.width * 0.12;
  const y0 = fr.height * 0.95;
  const el = document.createElement("img");
  el.className = "cs-ball-fx";
  el.src = `${ITEMS}/${id}.png`;
  el.alt = "";
  fx.appendChild(el);
  const at = (x, y, rot = 0, sx = 1, sy = 1) => `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${sx}, ${sy})`;

  // 1. A true arc: x moves evenly, y follows a parabola, the ball spins
  const arcH = Math.max(90, (y0 - y1) * 0.55 + 60);
  const frames = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t - arcH * 4 * t * (1 - t);
    frames.push({ transform: at(x, y, -720 * t, 1 - 0.25 * t, 1 - 0.25 * t) });
  }
  playSfx("ballThrow");
  await el.animate(frames, { duration: reduce ? 1 : 620, easing: "linear", fill: "forwards" }).finished.catch(() => {});
  if (my !== token) return;

  // 2. It bounces off the Pokémon, pops open and pulls it in
  await el.animate(
    [{ transform: at(x1, y1, 0, 0.75, 0.75) }, { transform: at(x1, y1 - 26, 0, 0.75, 0.75) }],
    { duration: reduce ? 1 : 180, easing: "cubic-bezier(0.2, 0.8, 0.4, 1)", fill: "forwards" }
  ).finished.catch(() => {});
  if (my !== token) return;
  playSfx("ballPop");
  flash("#fff");
  const ir = img.getBoundingClientRect();
  body.style.transformOrigin = `${x1 - (ir.left - fr.left)}px ${y1 - 26 - (ir.top - fr.top)}px`;
  body.classList.add("cs-absorb");
  el.classList.add("cs-open");
  await wait(reduce ? 0 : 420);
  el.classList.remove("cs-open");
  if (my !== token) return;

  // 3. It falls to the ground and settles with two small bounces
  const fall = [
    { transform: at(x1, y1 - 26, 0, 0.75, 0.75), easing: "cubic-bezier(0.55, 0, 1, 0.45)" },
    { transform: at(x1, yFloor, 0, 0.82, 0.68), offset: 0.5, easing: "cubic-bezier(0, 0.55, 0.45, 1)" },
    { transform: at(x1, yFloor - 18, 0, 0.75, 0.75), offset: 0.68, easing: "cubic-bezier(0.55, 0, 1, 0.45)" },
    { transform: at(x1, yFloor, 0, 0.8, 0.7), offset: 0.84, easing: "cubic-bezier(0, 0.55, 0.45, 1)" },
    { transform: at(x1, yFloor - 5, 0, 0.75, 0.75), offset: 0.92 },
    { transform: at(x1, yFloor, 0, 0.75, 0.75) },
  ];
  await el.animate(fall, { duration: reduce ? 1 : 620, fill: "forwards" }).finished.catch(() => {});
  if (my !== token) return;
  el.getAnimations().forEach((a) => a.commitStyles?.() ?? null);
  el.getAnimations().forEach((a) => a.cancel());
  el.style.transform = at(x1, yFloor, 0, 0.75, 0.75);
  const shake = (dir) =>
    el.animate(
      [
        { transform: at(x1, yFloor, 0, 0.75, 0.75) },
        { transform: at(x1 - 4 * dir, yFloor, -24 * dir, 0.75, 0.75), offset: 0.25 },
        { transform: at(x1 + 3 * dir, yFloor, 18 * dir, 0.75, 0.75), offset: 0.55 },
        { transform: at(x1 - 1 * dir, yFloor, -6 * dir, 0.75, 0.75), offset: 0.8 },
        { transform: at(x1, yFloor, 0, 0.75, 0.75) },
      ],
      { duration: reduce ? 1 : 480, easing: "ease-in-out" }
    ).finished.catch(() => {});
  if (result.crit) {
    flash("#fde68a");
    await say("Critical capture!", my, 300);
  }
  // Shakes
  for (let i = 0; i < result.shakes; i++) {
    if (my !== token) return;
    await wait(i === 0 ? 420 : 560);
    if (my !== token) return;
    playSfx("tick");
    await shake(i % 2 ? -1 : 1);
  }
  if (my !== token) return;
  if (result.caught) {
    await wait(260);
    el.classList.add("cs-locked");
    playSfx("ballPop");
    for (let i = 0; i < 6; i++) {
      const s = document.createElement("i");
      s.className = "cs-star";
      s.style.cssText = `left:${x1}px;top:${yFloor - 6}px;--dx:${Math.cos((i / 6) * Math.PI * 2) * 46}px;--dy:${Math.sin((i / 6) * Math.PI * 2) * 30 - 18}px`;
      fx.appendChild(s);
    }
    playMusic("victory");
    await say(`Gotcha! ${enc.name} was caught!`, my, 900);
    return finish(true, null, id);
  }
  await wait(200);
  el.remove();
  playSfx("ballPop");
  flash("#fff");
  body.classList.remove("cs-absorb");
  body.style.transformOrigin = "";
  anim(body, "bs-sendout");
  await say(BREAK_LINES[result.shakes], my);
  if (my !== token) return;
  await wildTurn(my);
}

function finish(caught, end, ballId) {
  if (!enc) return;
  if (!caught) playMusic("defeat");
  enc.over = true;
  busy = false;
  pushHistory({ id: enc.id, name: enc.name, level: enc.level, caught, end, ball: ballId, throws: enc.throws, turns: enc.turn });
  const used = Object.entries(enc.used)
    .map(([b, n]) => `${ballImg(b, "cs-used-ball")}×${n}`)
    .join(" ");
  const inDex = isPokemonCaught(enc.id);
  panelMode("text");
  root.querySelector(".bs-moves").innerHTML = "";
  root.querySelector(".cs-result-pop")?.remove();
  root.querySelector(".bs-field").insertAdjacentHTML("beforeend", `
    <div class="cs-result-pop" role="dialog" aria-modal="false" aria-label="Encounter result">
    <div class="bs-result ${caught ? "win" : "lose"}">
      <strong>${caught ? `Caught ${escapeHtml(enc.name)}!` : end === "Fled" ? "It got away" : "It fainted"}</strong>
      <span>${enc.throws} ball${enc.throws === 1 ? "" : "s"} thrown over ${enc.turn} turn${enc.turn === 1 ? "" : "s"}</span>
      ${used ? `<span class="cs-used">${used}</span>` : ""}
      <div class="bs-result-actions">
        <button type="button" class="qh-ghost" data-cs-nav="setup"><i class="fa-solid fa-sliders" aria-hidden="true"></i> Change setup</button>
        <button type="button" class="qh-primary" data-cs-start>Try again <i class="fa-solid fa-rotate-right" aria-hidden="true"></i></button>
      </div>
      ${caught && !inDex ? `<button type="button" class="cs-mark" data-cs-mark>Mark ${escapeHtml(enc.name)} as caught in your Pokédex</button>` : ""}
    </div></div>`);
  root.querySelector(".cs-result-pop [data-cs-start]")?.focus({ preventScroll: true });
}

function nav(where) {
  token++;
  busy = false;
  enc = null;
  stopMusic();
  if (where === "pick") return renderPick();
  if (where === "setup") return setup.p ? renderSetup() : renderPick();
}

function onClick(e) {
  const t = e.target;
  if (t.closest("[data-cs-leave]")) return enc && !enc.over ? (busy ? undefined : showRunConfirm()) : nav("setup");
  const n = t.closest("[data-cs-nav]");
  if (n) return nav(n.dataset.csNav);
  const pick = t.closest("[data-cs-pick]");
  if (pick) return choose(Number(pick.dataset.csPick));
  if (t.closest("[data-cs-random]")) return choose(1 + Math.floor(Math.random() * MAX_POKEMON_ID));
  const set = t.closest("[data-cs-set]");
  if (set) {
    const key = set.dataset.csSet;
    const raw = set.dataset.csVal;
    setup[key] = key === "gen" || key === "flee" ? Number(raw) : raw;
    set.parentElement.querySelectorAll(".cs-seg-btn").forEach((b) => {
      const on = b === set;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", on);
    });
    return updateSetupPreview();
  }
  if (t.closest("[data-cs-start]")) return setup.p && startEncounter();
  if (busy) return;
  if (t.closest("[data-cs-run]")) return showRunConfirm();
  const menu = t.closest("[data-cs-menu]");
  if (menu) {
    const m = menu.dataset.csMenu;
    return m === "balls" ? showBalls() : m === "moves" ? showMoves() : showActions();
  }
  const th = t.closest("[data-cs-throw]");
  if (th) return throwBall(th.dataset.csThrow);
  const mv = t.closest("[data-cs-move]");
  if (mv && !mv.disabled) return useMove(mv.dataset.csMove);
  const mark = t.closest("[data-cs-mark]");
  if (mark && setup.id) {
    setPokemonCaught(setup.id, true);
    mark.outerHTML = `<span class="cs-marked"><i class="fa-solid fa-check" aria-hidden="true"></i> Added to your Pokédex</span>`;
  }
}

function onInput(e) {
  const t = e.target;
  if (t.matches("[data-cs-search]")) {
    pickQuery = t.value;
    return renderPickList();
  }
  if (t.matches("[data-cs-range]")) {
    const key = t.dataset.csRange;
    setup[key] = Number(t.value);
    const out = root.querySelector(`[data-cs-out="${key}"]`);
    if (out) out.textContent = `${t.value}${t.dataset.csSuffix || ""}`;
    return updateSetupPreview();
  }
}
function onChange(e) {
  const t = e.target;
  if (!t.matches("[data-cs-check]")) return;
  setup[t.dataset.csCheck] = t.checked;
  if (t.dataset.csCheck === "shiny") {
    const img = root.querySelector(".cs-target-img");
    if (img) img.src = `${SPRITES}/${setup.shiny ? "shiny/" : ""}${setup.id}.png`;
  }
  updateSetupPreview();
}

export function stopCatch() {

  detachKeys?.();
  detachKeys = null;  if (root) stopMusic();
  token++;
  busy = false;
  enc = null;
  observer?.disconnect();
  if (root) root.remove();
  root = null;
}

export function mountCatch(container) {
  stopCatch();
  root = document.createElement("div");
  root.className = "bs-root cs-root";
  detachKeys = attachBattleKeys(root, { back: () => root?.querySelector('.bs-panel [data-cs-menu="main"]') });
  root.addEventListener("click", onClick);
  const onMoveHover = (e) => {
    const mi = e.target.closest?.("[data-cs-mi]");
    if (mi) moveNote(Number(mi.dataset.csMi));
  };
  root.addEventListener("mouseover", onMoveHover);
  root.addEventListener("focusin", onMoveHover);
  root.addEventListener("input", onInput);
  root.addEventListener("change", onChange);
  container.innerHTML = "";
  container.appendChild(root);
  renderPick();
}

// Exposed for tests / debugging
export const _catchMath = { odds, roll, BALLS, statusMod, critMult };

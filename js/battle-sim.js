// ==========================================
// BATTLE SIM
// Quick battles (one-on-one with any Pokémon) and trainer battles: Gym
// Leaders, Elite Four, Champions and rivals from every main game, six-on-six
// with switching. Real base stats and the real type chart; moves are a small
// hand-made set per type so no move data has to be downloaded. Simplified
// damage formula with levels, speed order, priority and crits.
// Trainer rosters live in data/trainers.json (scripts/build-trainers.py),
// fetched only when the trainer screens open.
// ==========================================

import { attachBattleKeys } from "./battle-keys.js";
import { fetchPokemonSummary, typeEffectiveness, fetchFullPokedexDirectory, normalizeSearchString, MAX_POKEMON_ID } from "./api.js";
import { getTeamIds } from "./team.js";
import { SUGGESTION_POOL } from "./team-plan.js";
import { escapeHtml } from "./utils.js";
import { typeIcon } from "./icons.js";
import { playSfx, playGenPlaylist, playMusic, stopMusic, sfxLevel } from "./chiptune.js";
import { getBuild, loadMoveTable, moveFromTable, itemById, DEFAULT_LEVEL } from "./team-builds.js";

const SPRITES = "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon";
const still = (id) => `${SPRITES}/${id}.png`;
const stillBack = (id) => `${SPRITES}/back/${id}.png`;
// Second source for back sprites (the CDN sometimes refuses single files)
export const backMirror = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/${id}.png`;
// Your Pokémon must face the foe: if no back sprite loads and the front one
// is used, mirror it so it still faces right
document.addEventListener(
  "load",
  (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains("bs-mon-me")) return;
    const src = img.currentSrc || img.src;
    if (src.startsWith("data:") || src.startsWith("blob:")) return; // the cropped copy keeps the first decision
    img.classList.toggle("bs-flip", !/\/back\//.test(src));
  },
  true
);
const CRIES = "https://cdn.jsdelivr.net/gh/PokeAPI/cries@main/cries/pokemon/latest";
const TRAINER_SPRITES = "https://play.pokemonshowdown.com/sprites/trainers";
// Warm the two Battle Sim menu sprites so both cards show at once
for (const slug of ["youngster-gen4", "cynthia"]) new Image().src = `${TRAINER_SPRITES}/${slug}.png`;

// [physical, special] per type: [name, power, accuracy]
const MOVES = {
  normal: [["Body Slam", 85, 100], ["Hyper Voice", 90, 100]],
  fire: [["Fire Punch", 75, 100], ["Flamethrower", 90, 100]],
  water: [["Waterfall", 80, 100], ["Surf", 90, 100]],
  grass: [["Leaf Blade", 90, 100], ["Energy Ball", 90, 100]],
  electric: [["Thunder Punch", 75, 100], ["Thunderbolt", 90, 100]],
  ice: [["Ice Punch", 75, 100], ["Ice Beam", 90, 100]],
  fighting: [["Brick Break", 75, 100], ["Aura Sphere", 80, 100]],
  poison: [["Poison Jab", 80, 100], ["Sludge Bomb", 90, 100]],
  ground: [["Earthquake", 100, 100], ["Earth Power", 90, 100]],
  flying: [["Drill Peck", 80, 100], ["Air Slash", 75, 95]],
  psychic: [["Zen Headbutt", 80, 90], ["Psychic", 90, 100]],
  bug: [["X-Scissor", 80, 100], ["Bug Buzz", 90, 100]],
  rock: [["Stone Edge", 100, 80], ["Power Gem", 80, 100]],
  ghost: [["Shadow Claw", 70, 100], ["Shadow Ball", 80, 100]],
  dragon: [["Dragon Claw", 80, 100], ["Dragon Pulse", 85, 100]],
  dark: [["Crunch", 80, 100], ["Dark Pulse", 80, 100]],
  steel: [["Iron Head", 80, 100], ["Flash Cannon", 80, 100]],
  fairy: [["Play Rough", 90, 90], ["Moonblast", 95, 100]],
};
// Damage multipliers that stretch fights to a few turns per Pokémon
const PACE = { quick: 0.6, trainer: 0.8 };
const COVERAGE_ORDER = ["ground", "ice", "fighting", "dark", "rock", "fairy", "electric", "psychic"];
const STARTERS = [25, 6, 9, 3, 448, 94, 445, 282];
const GEN_MAX_ID = [0, 151, 251, 386, 493, 649, 721, 809, 905, 1025];
const PARTY_MAX = 6;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];

function statAt(base, level, isHp) {
  const core = Math.floor(((2 * base + 31) * level) / 100);
  return isHp ? core + level + 10 : core + 5;
}

const abilityName = (raw) => String(raw || "").split("-").map(cap).join(" ");

// build: optional Team build { ability, item, moves: [showdown ids] }
function buildFighter(p, level = 50, build = null) {
  const s = p.stats || {};
  const physical = (s.attack || 0) >= (s.spAtk || 0);
  const cat = physical ? 0 : 1;
  const pick = (type, c = cat) => {
    const [name, power, acc] = MOVES[type][c];
    return { name, type, power, acc, physical: c === 0, priority: 0 };
  };
  const types = (p.types || ["normal"]).filter((t) => MOVES[t]);
  if (!types.length) types.push("normal");
  const moves = [pick(types[0])];
  if (types[1]) moves.push(pick(types[1]));
  else moves.push(pick(types[0], 1 - cat));
  const cov = COVERAGE_ORDER.find((t) => !types.includes(t) && !moves.some((m) => m.type === t));
  moves.push(pick(cov));
  moves.push(
    physical
      ? { name: "Quick Attack", type: "normal", power: 40, acc: 100, physical: true, priority: 1 }
      : { name: "Swift", type: "normal", power: 60, acc: 101, physical: false, priority: 0 }
  );
  const custom = (build?.moves || []).map((id) => moveFromTable(id)).filter((m) => m && MOVES[m.type]);
  const maxHp = statAt(s.hp || 50, level, true);
  return {
    p,
    name: p.name,
    level,
    types,
    moves: custom.length ? custom : moves,
    ability: build?.ability || p.abilities?.[0]?.rawName || null,
    item: build?.item || null,
    atkMul: 1,
    speMul: 1,
    maxHp,
    hp: maxHp,
    atk: statAt(s.attack || 50, level),
    def: statAt(s.defense || 50, level),
    spa: statAt(s.spAtk || 50, level),
    spd: statAt(s.spDef || 50, level),
    spe: statAt(s.speed || 50, level),
  };
}

// Abilities that block a move type outright (heal: absorbs it for 25% HP)
const IMMUNE = {
  levitate: { type: "ground" },
  "flash-fire": { type: "fire" },
  "water-absorb": { type: "water", heal: true },
  "storm-drain": { type: "water", heal: true },
  "dry-skin": { type: "water", heal: true },
  "volt-absorb": { type: "electric", heal: true },
  "lightning-rod": { type: "electric" },
  "motor-drive": { type: "electric" },
  "sap-sipper": { type: "grass" },
};
const PINCH = { blaze: "fire", torrent: "water", overgrow: "grass", swarm: "bug" };

function damage(att, def, move, { roll = Math.random(), critRoll = Math.random() } = {}) {
  const block = IMMUNE[def.ability];
  if (block && block.type === move.type) return { dmg: 0, eff: 0, crit: false, immune: block };
  const eff = typeEffectiveness(move.type, def.types);
  if (eff === 0) return { dmg: 0, eff, crit: false };
  let A = move.physical ? att.atk * att.atkMul : att.spa;
  let D = move.physical ? def.def : def.spd;
  if (move.physical && (att.ability === "huge-power" || att.ability === "pure-power")) A *= 2;
  if (move.physical && att.ability === "hustle") A *= 1.5;
  if (!move.physical && def.item === "assault-vest") D *= 1.5;
  let power = move.power;
  if (att.ability === "technician" && power <= 60) power *= 1.5;
  const crit = critRoll < 1 / 16;
  const stab = att.types.includes(move.type) ? (att.ability === "adaptability" ? 2 : 1.5) : 1;
  let mod = 1;
  if (PINCH[att.ability] === move.type && att.hp <= att.maxHp / 3) mod *= 1.5;
  if (att.ability === "tough-claws" && move.physical) mod *= 1.3;
  if (att.ability === "sheer-force") mod *= 1.3;
  if (att.ability === "iron-fist" && /punch/i.test(move.name)) mod *= 1.2;
  const item = itemById(att.item);
  if (att.item === "life-orb") mod *= 1.3;
  if (att.item === "choice-band" && move.physical) mod *= 1.5;
  if (att.item === "choice-specs" && !move.physical) mod *= 1.5;
  if (att.item === "muscle-band" && move.physical) mod *= 1.1;
  if (att.item === "wise-glasses" && !move.physical) mod *= 1.1;
  if (att.item === "expert-belt" && eff > 1) mod *= 1.2;
  if (item?.boost === move.type) mod *= 1.2;
  if (def.ability === "thick-fat" && (move.type === "fire" || move.type === "ice")) mod *= 0.5;
  if (def.ability === "multiscale" && def.hp === def.maxHp) mod *= 0.5;
  const lv = Math.floor((2 * att.level) / 5) + 2;
  const base = Math.floor(Math.floor((lv * power * A) / D) / 50) + 2;
  const pace = PACE[battle?.mode] || PACE.quick;
  const dmg = Math.max(1, Math.floor(base * stab * eff * mod * (crit ? 1.5 : 1) * (0.85 + roll * 0.15) * pace));
  return { dmg, eff, crit };
}
const speedOf = (f) => f.spe * f.speMul * (f.item === "choice-scarf" ? 1.5 : 1);
function expected(att, def, m) {
  return damage(att, def, m, { roll: 0.5, critRoll: 1 }).dmg * (Math.min(100, m.acc) / 100);
}

// ---------- module state ----------
let root = null;
let detachKeys = null;
let token = 0; // bumps on every new battle/exit: stale async steps stop
let battle = null;
let busy = false;
let opts = {};

export function stopBattle() {
  token++;
  detachKeys?.();
  detachKeys = null;
  busy = false;
  battle = null;
  if (root) stopMusic();
  root = null;
}

// Still pixel sprites for every generation, Gen 3 style: no idle motion
// (back view for yours, falling back to the front one). The site-wide image
// error handler walks data-fallbacks. `hidden` keeps it invisible until it is
// sent out of its Poké Ball.
function spriteImg(p, kind, cls, hidden = false) {
  const back = kind === "back";
  const id = p.id;
  const [first, ...rest] = [back ? stillBack(id) : null, back ? backMirror(id) : null, still(id)].filter(Boolean);
  return `<span class="bs-body${hidden ? " bs-out" : ""}"><img class="${cls}" src="${first}" data-fallbacks="${escapeHtml(rest.join("|"))}" alt="" decoding="async" draggable="false" crossorigin="anonymous" /></span>`;
}

// Crop each sprite to its visible pixels, then scale it (pixelated) so it
// fills its own box on the field without spilling past the field edges or
// over the HUDs. The feet then sit right on the platform.
const SPRITE_BOX = { foe: [0.4, 0.54], me: [0.48, 0.82] }; // share of field [w, h]
export function cropSprite(img) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  out.getContext("2d").drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
  return { url: out.toDataURL(), cw, ch };
}
function sizeSprite(img) {
  const field = root?.querySelector(".bs-field");
  const cw = Number(img.dataset.cw);
  const ch = Number(img.dataset.ch);
  if (!field || !cw || !ch) return;
  const [bw, bh] = SPRITE_BOX[img.classList.contains("bs-mon-me") ? "me" : "foe"];
  const fw = field.clientWidth * bw;
  const fh = field.clientHeight * bh;
  // One scale per side, taken from the full (uncropped) sprite canvas, so the
  // art keeps its true relative size: a Pikachu stays small, a Wailord fills
  // the box. Big ones are still capped to the box so nothing spills out.
  const canvas = Number(img.dataset.nw) || 96;
  const base = Math.min(fw, fh) / canvas;
  const scale = Math.max(1, Math.min(base, fw / cw, fh / ch));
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
      img.src = crop.url; // fires load again; the dataset check above then only sizes it
      return;
    }
  } catch {}
  img.dataset.cw = img.naturalWidth;
  img.dataset.ch = img.naturalHeight;
  sizeSprite(img);
}
// The field grows to fill the screen, so re-fit sprites whenever its size
// changes (window resize, panel growing or shrinking, rotation)
let fieldObserver = null;
let observedField = null;
function watchSprites() {
  const field = root?.querySelector(".bs-field");
  if (field && field !== observedField && "ResizeObserver" in window) {
    fieldObserver ??= new ResizeObserver(() => root?.querySelectorAll(".bs-mon[data-cw]").forEach(sizeSprite));
    fieldObserver.disconnect();
    fieldObserver.observe(field);
    observedField = field;
  }
  root?.querySelectorAll(".bs-mon").forEach((img) => {
    img.addEventListener("load", () => fitSprite(img));
    if (img.complete && img.naturalWidth) fitSprite(img);
  });
}

function playCry(id, rate = 1) {
  const level = sfxLevel();
  if (!level || !id) return;
  try {
    const a = new Audio(`${CRIES}/${id}.ogg`);
    a.volume = Math.min(1, 0.45 * level);
    a.preservesPitch = false;
    a.playbackRate = rate;
    a.play().catch(() => {});
  } catch {}
}

function hpClass(f) {
  const r = f.hp / f.maxHp;
  return r > 0.5 ? "hp-high" : r > 0.2 ? "hp-mid" : "hp-low";
}

// ---------- trainer data + progress ----------
let trainerData = null;
async function loadTrainers() {
  if (!trainerData) {
    const res = await fetch(new URL("../data/trainers.json", import.meta.url));
    if (!res.ok) throw new Error("trainers");
    trainerData = await res.json();
    // Start fetching every trainer sprite in the background
    warmTrainers(trainerData.games.flatMap(gameTrainerList), 0);
  }
  return trainerData;
}
const gameById = (id) => trainerData?.games.find((g) => g.id === id);

const PROGRESS_KEY = "pokedex_battle_progress";
function readProgress() {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
  } catch {
    return {};
  }
}
function isBeaten(gameId, key) {
  return (readProgress()[gameId] || []).includes(key);
}
function markBeaten(gameId, key) {
  const all = readProgress();
  const set = new Set(all[gameId] || []);
  set.add(key);
  all[gameId] = [...set];
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  } catch {}
}
const gameTotal = (g) => g.groups.reduce((n, gr) => n + gr.trainers.length, 0);
const gameBeaten = (g) => (readProgress()[g.id] || []).length;

function trainerSpriteChain(slug, gen) {
  return [gen <= 5 && !/-gen\d+$/.test(slug) ? `${TRAINER_SPRITES}/${slug}-gen${gen}.png` : null, `${TRAINER_SPRITES}/${slug}.png`].filter(Boolean);
}
// Resolved trainer sprite URL per slug+gen, so screens can wait until every
// sprite is ready and then show them all at once (no 404 → fallback stagger)
const trainerResolved = new Map();
function resolveTrainer(slug, gen) {
  const key = `${slug}|${gen}`;
  if (trainerResolved.has(key)) return trainerResolved.get(key);
  const chain = trainerSpriteChain(slug, gen);
  const p = new Promise((done) => {
    let i = 0;
    const next = () => {
      if (i >= chain.length) return done(null);
      const url = chain[i++];
      const img = new Image();
      img.onload = () => {
        trainerResolved.set(key, url);
        (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => done(url));
      };
      img.onerror = next;
      img.src = url;
    };
    next();
  });
  trainerResolved.set(key, p);
  return p;
}
function warmTrainers(list, ms = 4000) {
  const all = Promise.all(list.map(([slug, gen]) => resolveTrainer(slug, gen)));
  return Promise.race([all, new Promise((r) => setTimeout(r, ms))]);
}
const gameTrainerList = (g) => g.groups.flatMap((gr) => gr.trainers.map((t) => [t.sprite, g.gen]));
function trainerImg(slug, gen, cls) {
  const known = trainerResolved.get(`${slug}|${gen}`);
  if (typeof known === "string") return `<img class="${cls}" src="${known}" alt="" decoding="async" draggable="false" />`;
  const [first, ...rest] = trainerSpriteChain(slug, gen);
  return `<img class="${cls}" src="${first}" data-fallbacks="${escapeHtml(rest.join("|"))}" alt="" decoding="async" draggable="false" />`;
}
const trainerLabel = (t) => (t.title ? `${t.title} ${t.name}` : t.name);
const aceLevel = (team) => Math.max(...team.map(([, lv]) => lv));

// Route trainers: a trainer class plus a few Pokémon of its types from that
// game's generation, at a level picked from the game's gym range
const TRAINER_CLASSES = [
  { title: "Youngster", sprite: "youngster-gen4", types: ["normal", "bug", "poison", "flying"] },
  { title: "Lass", sprite: "lass-gen4", types: ["normal", "fairy", "grass"] },
  { title: "Bug Catcher", sprite: "bugcatcher", types: ["bug"] },
  { title: "Hiker", sprite: "hiker-gen4", types: ["rock", "ground"] },
  { title: "Swimmer", sprite: "swimmer-gen4", types: ["water"] },
  { title: "Fisherman", sprite: "fisherman-gen4", types: ["water"] },
  { title: "Psychic", sprite: "psychic-gen4", types: ["psychic"] },
  { title: "Black Belt", sprite: "blackbelt-gen4", types: ["fighting"] },
  { title: "Bird Keeper", sprite: "birdkeeper-gen3", types: ["flying"] },
  { title: "Ace Trainer", sprite: "acetrainer-gen4", types: null },
];
const FIRST_NAMES = ["Joey", "Ben", "Calvin", "Dana", "Robin", "Gina", "Leo", "Mira", "Kai", "Tess", "Owen", "Ivy", "Nico", "Rex", "Lana", "Abe", "Jun", "Rosa"];

async function makeRouteTrainer(game) {
  const cls = pickOne(TRAINER_CLASSES);
  const gymLevels = (game.groups.find((g) => g.kind === "gym")?.trainers || []).map((t) => aceLevel(t.team));
  const level = Math.max(5, pickOne(gymLevels.length ? gymLevels : [30]) + Math.floor(Math.random() * 5) - 3);
  const size = cls.types ? 2 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 3);
  const maxId = GEN_MAX_ID[game.gen] || MAX_POKEMON_ID;
  const team = [];
  for (let tries = 0; tries < 80 && team.length < size; tries++) {
    const id = 1 + Math.floor(Math.random() * maxId);
    if (team.some(([x]) => x === id)) continue;
    let p;
    try {
      p = await fetchPokemonSummary(id);
    } catch {
      continue;
    }
    if (cls.types && !p.types?.some((t) => cls.types.includes(t))) continue;
    team.push([id, Math.max(2, level - Math.floor(Math.random() * 3))]);
  }
  if (!team.length) team.push([pickOne(SUGGESTION_POOL).id, level]);
  return { name: pickOne(FIRST_NAMES), title: cls.title, sprite: cls.sprite, team, key: null, route: true };
}

// ---------- screens ----------
// Home → Quick battle (pick any Pokémon) or Trainer battles (game → trainer →
// choose up to six Pokémon → battle)
let directory = null; // [{ id, name, key }] for every species
let pickQuery = "";
let pickMode = "quick"; // "quick": a tap starts a battle; "party": a tap adds to the party
let party = []; // ids picked for a trainer battle
let pending = null; // { game, trainer } chosen on the game screen
let ownLevels = false; // trainer battles: use Team build levels instead of matching the trainer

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

function head(kicker, title, back) {
  return `<header class="qh-head">
      <button type="button" class="qh-back" ${back} aria-label="Back"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <div><span class="qh-kicker">${escapeHtml(kicker)}</span><h2 class="qh-title">${escapeHtml(title)}</h2></div>
    </header>`;
}

function renderHome() {
  token++;
  battle = null;
  busy = false;
  root.innerHTML = `
    ${head("Games", "Battle Sim", 'data-action="chooser"')}
    <div class="bs-modes">
      <button type="button" class="bs-mode" data-bs-nav="quick">
        <span class="bs-mode-art">${trainerImg("youngster-gen4", 6, "bs-mode-img")}</span>
        <span class="bs-mode-text"><strong>Quick battle</strong><span>One on one with any Pokémon against a random wild Pokémon.</span></span>
        <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
      </button>
      <button type="button" class="bs-mode" data-bs-nav="games">
        <span class="bs-mode-art">${trainerImg("cynthia", 6, "bs-mode-img")}</span>
        <span class="bs-mode-text"><strong>Trainer battles</strong><span>Gym Leaders, Elite Four, Champions and rivals from every main game.</span></span>
        <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
      </button>
    </div>`;
}

function pickCard(id, isTeam = false) {
  const picked = pickMode === "party" && party.includes(id);
  return `<button type="button" class="bs-pick${isTeam ? " bs-pick-team" : ""}${picked ? " bs-picked" : ""}" data-bs-pick="${id}" aria-label="${escapeHtml(nameOf(id))}"${pickMode === "party" ? ` aria-pressed="${picked}"` : ""}>
    <img src="${still(id)}" alt="" loading="lazy" decoding="async" />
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
      .sort((x, y) => (num ? (x.id === num ? -1 : y.id === num ? 1 : x.id - y.id) : (y.key.startsWith(q) - x.key.startsWith(q)) || x.id - y.id))
      .slice(0, 36);
    box.innerHTML = hits.length
      ? `<div class="bs-pick-grid">${hits.map((d) => pickCard(d.id)).join("")}</div>`
      : `<p class="bs-hint bs-empty">No Pokémon called “${escapeHtml(pickQuery.trim())}”.</p>`;
    return;
  }
  const teamIds = getTeamIds();
  const quick = STARTERS.filter((id) => !teamIds.includes(id));
  box.innerHTML = `
    ${teamIds.length ? `<h3 class="bs-sec">Your team</h3><div class="bs-pick-grid">${teamIds.map((id) => pickCard(id, true)).join("")}</div>` : ""}
    <h3 class="bs-sec">Quick picks</h3>
    <div class="bs-pick-grid">${quick.map((id) => pickCard(id)).join("")}</div>`;
}

function searchRow() {
  return `<div class="bs-search-row">
      <label class="bs-search">
        <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        <input type="search" data-bs-search placeholder="Search any Pokémon or #" autocomplete="off" spellcheck="false" aria-label="Search any Pokémon" value="${escapeHtml(pickQuery)}" />
      </label>
      <button type="button" class="qh-ghost bs-random" data-bs-random aria-label="Random Pokémon"><i class="fa-solid fa-shuffle" aria-hidden="true"></i><span>Random</span></button>
    </div>`;
}

async function renderPick() {
  token++;
  battle = null;
  pickMode = "quick";
  root.innerHTML = `
    ${head("Quick battle", "Choose your Pokémon", 'data-bs-nav="home"')}
    ${searchRow()}
    <div class="bs-pick-list"><p class="bs-hint">Loading Pokémon…</p></div>
    <p class="bs-hint">A random wild Pokémon appears when the battle starts. Level 50, four moves each.</p>`;
  await loadDirectory();
  renderPickList();
}

async function renderGames() {
  token++;
  battle = null;
  root.innerHTML = `${head("Battle Sim", "Trainer battles", 'data-bs-nav="home"')}<div class="bs-loading"><span class="bs-ball"></span><p>Loading trainers…</p></div>`;
  try {
    await loadTrainers();
  } catch {
    root.innerHTML = `${head("Battle Sim", "Trainer battles", 'data-bs-nav="home"')}<div class="bs-loading"><p>Couldn't load the trainers. Check your connection.</p><button type="button" class="qh-primary" data-bs-nav="games">Try again</button></div>`;
    return;
  }
  const my = token;
  await warmTrainers(
    trainerData.games
      .map((g) => [g.groups.find((gr) => gr.kind === "champion")?.trainers[0]?.sprite, g.gen])
      .filter(([s]) => s)
  );
  if (my !== token || !root) return;
  const cards = trainerData.games
    .map((g) => {
      const done = gameBeaten(g);
      const total = gameTotal(g);
      const champ = g.groups.find((gr) => gr.kind === "champion")?.trainers[0];
      return `<button type="button" class="bs-game" data-bs-nav="game:${g.id}" style="--game:${g.color}">
        <span class="bs-game-art">${champ ? trainerImg(champ.sprite, g.gen, "bs-game-img") : ""}</span>
        <span class="bs-game-text">
          <strong>${escapeHtml(g.name)}</strong>
          <span>${escapeHtml(g.region)} · Gen ${g.gen}</span>
          <span class="bs-game-bar" aria-label="${done} of ${total} trainers beaten"><i style="width:${(done / total) * 100}%"></i></span>
        </span>
        <span class="bs-game-count">${done}/${total}</span>
      </button>`;
    })
    .join("");
  root.innerHTML = `${head("Battle Sim", "Trainer battles", 'data-bs-nav="home"')}
    <p class="bs-hint">Pick a game, then a trainer. Your Pokémon match the level of the trainer's strongest Pokémon.</p>
    <div class="bs-games">${cards}</div>`;
}

async function renderGame(gameId) {
  const my = ++token;
  battle = null;
  const g = gameById(gameId);
  if (!g) return renderGames();
  if (!gameTrainerList(g).every(([sl, gen]) => typeof trainerResolved.get(`${sl}|${gen}`) === "string")) {
    root.innerHTML = `${head(`${g.region} · Gen ${g.gen}`, g.name, 'data-bs-nav="games"')}<div class="bs-loading"><span class="bs-ball"></span><p>Loading trainers…</p></div>`;
    await warmTrainers(gameTrainerList(g));
    if (my !== token || !root) return;
  }
  const groups = g.groups
    .map((gr, gi) => {
      const cards = gr.trainers
        .map((t, ti) => {
          const key = `${gi}-${ti}`;
          const beaten = isBeaten(g.id, key);
          return `<button type="button" class="bs-trainer-card${beaten ? " beaten" : ""}" data-bs-trainer="${g.id}|${gi}|${ti}">
            <span class="bs-tc-art">${trainerImg(t.sprite, g.gen, "bs-tc-img")}</span>
            <span class="bs-tc-name">${escapeHtml(t.name)}</span>
            <span class="bs-tc-meta">${t.type ? `<span class="bs-t type-${t.type}" title="${cap(t.type)}">${typeIcon(t.type)}</span>` : ""}Lv ${aceLevel(t.team)} · ${t.team.length}</span>
            ${beaten ? `<span class="bs-tc-done" title="${escapeHtml(t.badge || "Beaten")}"><i class="fa-solid fa-${t.badge ? "medal" : "check"}" aria-hidden="true"></i></span>` : ""}
          </button>`;
        })
        .join("");
      return `<h3 class="bs-sec">${escapeHtml(gr.label)}</h3><div class="bs-tc-grid">${cards}</div>`;
    })
    .join("");
  root.innerHTML = `${head(`${g.region} · Gen ${g.gen}`, g.name, 'data-bs-nav="games"')}
    <button type="button" class="bs-route" data-bs-route="${g.id}">
      <i class="fa-solid fa-shuffle" aria-hidden="true"></i>
      <span><strong>Route trainer</strong><span>A random trainer with Pokémon from this generation.</span></span>
    </button>
    ${groups}`;
}

async function renderParty() {
  token++;
  battle = null;
  pickMode = "party";
  const { game, trainer } = pending;
  const lv = aceLevel(trainer.team);
  root.innerHTML = `
    ${head(game.name, "Choose your team", `data-bs-nav="game:${game.id}"`)}
    <div class="bs-vs" style="--game:${game.color}">
      ${trainerImg(trainer.sprite, game.gen, "bs-vs-img")}
      <div><strong>${escapeHtml(trainerLabel(trainer))}</strong><span>${trainer.team.length} Pokémon · up to Lv ${lv}</span></div>
    </div>
    <div class="bs-slots"></div>
    <div class="bs-go-bar">
      <label class="bs-own-lv"><input type="checkbox" data-bs-ownlv ${ownLevels ? "checked" : ""} /> <span>Use my Team's levels <small>(otherwise Lv ${lv})</small></span></label>
      <button type="button" class="qh-primary" data-bs-go>Battle!</button>
    </div>
    <div class="bs-party-tools">
      ${getTeamIds().length ? `<button type="button" class="qh-ghost" data-bs-useteam>Use my Team</button>` : ""}
      <button type="button" class="qh-ghost" data-bs-random6>Random 6</button>
      <button type="button" class="qh-ghost" data-bs-clear>Clear</button>
    </div>
    ${searchRow().replace(/<button type="button" class="qh-ghost bs-random"[\s\S]*?<\/button>/, "")}
    <div class="bs-pick-list"><p class="bs-hint">Loading Pokémon…</p></div>
`;
  await loadDirectory();
  renderSlots();
  renderPickList();
}

function renderSlots() {
  const box = root?.querySelector(".bs-slots");
  if (!box) return;
  const cells = [];
  for (let i = 0; i < PARTY_MAX; i++) {
    const id = party[i];
    cells.push(
      id
        ? `<button type="button" class="bs-slot" data-bs-unslot="${i}" aria-label="Remove ${escapeHtml(nameOf(id))}"><img src="${still(id)}" alt="" /><span>${escapeHtml(nameOf(id))}</span>${getBuild(id) ? `<em class="bs-slot-build" title="Uses its Team build">Lv ${getBuild(id).level || DEFAULT_LEVEL}</em>` : ""}<i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`
        : `<span class="bs-slot empty" aria-hidden="true"></span>`
    );
  }
  box.innerHTML = cells.join("");
  const go = root.querySelector("[data-bs-go]");
  if (go) go.disabled = party.length === 0;
}

function togglePartyMember(id) {
  if (party.includes(id)) party = party.filter((x) => x !== id);
  else if (party.length < PARTY_MAX) party.push(id);
  else return;
  renderSlots();
  renderPickList();
}

async function chooseTrainer(gameId, gi, ti) {
  const g = gameById(gameId);
  const t = g?.groups[gi]?.trainers[ti];
  if (!t) return;
  pending = { game: g, trainer: { ...t, key: `${gi}-${ti}`, kind: g.groups[gi].kind } };
  if (!party.length) party = getTeamIds().slice(0, PARTY_MAX);
  renderParty();
}

async function chooseRouteTrainer(gameId) {
  const g = gameById(gameId);
  if (!g) return;
  const my = ++token;
  root.innerHTML = `<div class="bs-loading"><span class="bs-ball"></span><p>Finding a trainer…</p></div>`;
  const t = await makeRouteTrainer(g);
  if (my !== token) return;
  pending = { game: g, trainer: t };
  if (!party.length) party = getTeamIds().slice(0, PARTY_MAX);
  renderParty();
}

// ---------- battle setup ----------
// setup: { mode: "quick", playerId, foeId? } or
//        { mode: "trainer", game, trainer, partyIds }
async function startBattle(setup) {
  const my = ++token;
  busy = true;
  root.innerHTML = `<div class="bs-loading"><span class="bs-ball"></span><p>Getting ready…</p></div>`;
  const trainerMode = setup.mode === "trainer";
  let foeTeam;
  let level = 50;
  if (trainerMode) {
    foeTeam = setup.trainer.team;
    level = aceLevel(foeTeam);
  } else {
    if (!setup.foeId) {
      const pool = SUGGESTION_POOL.filter((c) => c.id !== setup.playerId);
      setup.foeId = pickOne(pool).id;
    }
    foeTeam = [[setup.foeId, 50]];
  }
  const myIds = trainerMode ? setup.partyIds : [setup.playerId];
  const builds = myIds.map((id) => getBuild(id));
  let mine, foes;
  try {
    if (builds.some((b) => b?.moves?.length)) await loadMoveTable();
    const [a, b] = await Promise.all([
      Promise.all(myIds.map((id) => fetchPokemonSummary(id))),
      Promise.all(foeTeam.map(([id]) => fetchPokemonSummary(id))),
    ]);
    mine = a.map((p, i) => {
      const b = builds[i];
      const lv = trainerMode ? (setup.ownLevels && b?.level ? b.level : level) : b?.level || DEFAULT_LEVEL;
      return buildFighter(p, lv, b);
    });
    foes = b.map((p, i) => buildFighter(p, foeTeam[i][1]));
  } catch {
    if (my !== token) return;
    root.innerHTML = `<div class="bs-loading"><p>Couldn't load the Pokémon. Check your connection.</p><button type="button" class="qh-primary" data-bs-nav="home">Back</button></div>`;
    busy = false;
    return;
  }
  if (my !== token || !root) return;
  battle = {
    mode: setup.mode,
    setup,
    trainer: trainerMode ? setup.trainer : null,
    game: trainerMode ? setup.game : null,
    mine,
    foes,
    mi: 0,
    fi: 0,
    me: mine[0],
    foe: foes[0],
    over: false,
    lowWarned: false,
    pendingSwitch: null,
    reviving: false,
    bag: Object.fromEntries(BAG.map((b) => [b.id, b.count])),
  };
  renderField();
  const gen = trainerMode ? setup.game.gen : foes[0].p.generation;
  // Gym Leaders / Elite Four get the gym theme, Champions their own;
  // everything else plays the region theme of the game or wild Pokémon
  const kind = battle.trainer?.kind || setup.trainer?.kind;
  if (kind === "champion") playMusic("champion");
  else if (kind === "gym" || kind === "e4") playMusic("gym");
  else if (gen) playGenPlaylist(new Set([gen]));
  await intro(my);
  if (my !== token) return;
  busy = false;
  showMoves();
}

// Game-style opening. Wild: bars open and the Pokémon slides in. Trainer:
// the trainer walks in, then throws out the first Pokémon. Then yours comes
// out of a thrown Poké Ball.
async function intro(my) {
  const field = root.querySelector(".bs-field");
  field.classList.add("bs-intro", battle.trainer ? "bs-vs-trainer" : "bs-wild");
  await wait(950);
  if (my !== token) return;
  if (battle.trainer) {
    await say(`${trainerLabel(battle.trainer)} would like to battle!`, my);
    if (my !== token) return;
    root.querySelector(".bs-trainer")?.classList.add("leave");
    await wait(320);
    await say(`${trainerLabel(battle.trainer)} sent out ${battle.foe.name}!`, my, 120);
    if (my !== token) return;
    await sendOut("foe", my);
  } else {
    playCry(battle.foe.p.id);
    await say(`A wild ${battle.foe.name} appeared!`, my);
  }
  if (my !== token) return;
  await say(`Go, ${battle.me.name}!`, my, 0);
  if (my !== token) return;
  await sendOut("me", my);
  field.classList.remove("bs-intro");
  await onEntry("foe", my);
  await onEntry("me", my);
}

// Abilities that trigger when a Pokémon comes in
async function onEntry(side, my) {
  if (my !== token || !battle) return;
  const f = side === "me" ? battle.me : battle.foe;
  const other = side === "me" ? battle.foe : battle.me;
  if (f.ability === "intimidate" && other.hp > 0) {
    other.atkMul *= 2 / 3;
    await say(`${f.name}'s Intimidate cuts ${other.name}'s Attack!`, my);
  }
}

function spriteReady(img) {
  return new Promise((resolve) => {
    if (!img || (img.dataset.cw && img.complete)) return resolve();
    const done = () => setTimeout(resolve, 40);
    img.addEventListener("load", done, { once: true });
    setTimeout(resolve, 1500);
  });
}

// Poké Ball arcs in, pops with a flash, the Pokémon appears with its cry
async function sendOut(side, my) {
  const img = root?.querySelector(`.bs-mon-${side}`);
  await spriteReady(img);
  if (my !== token || !root) return;
  const field = root.querySelector(".bs-field");
  const pos = center(side);
  if (pos && field) {
    await throwBall(side, pos, field);
    if (my !== token) return;
    playSfx("ballPop");
    burst("spark", "#fde047", pos, 10, 12, 60);
    rings("#ffffff", pos, 2);
  }
  const body = root.querySelector(`.bs-side-${side} .bs-body`);
  body?.classList.remove("bs-out");
  body?.classList.add("bs-sendout");
  root.querySelector(`.bs-hud-${side}`)?.classList.remove("bs-pre");
  playCry((side === "me" ? battle.me : battle.foe).p.id);
  await wait(650);
  body?.classList.remove("bs-sendout");
}

// A real throw: the ball leaves the thrower's hand off-screen, flies a smooth
// parabola (constant sideways speed, gravity on the height) while spinning,
// then opens just above where the Pokémon will stand.
async function throwBall(side, pos, field) {
  const layer = fxLayer();
  if (!layer) return;
  const W = field.clientWidth;
  const H = field.clientHeight;
  const ball = document.createElement("i");
  ball.className = "fx-ball fx-ball-js";
  // Foe trainer stands to the right of their Pokémon and throws back-hand
  // toward the left; the player throws from behind the bottom-left corner.
  const x0 = side === "me" ? -20 : Math.min(W + 20, pos.x + W * 0.45);
  const y0 = side === "me" ? H * 0.78 : pos.y - pos.h * 0.1;
  const x1 = pos.x;
  const y1 = pos.y - pos.h * 0.05;
  const peak = Math.min(y0, y1) - Math.max(50, H * (side === "me" ? 0.32 : 0.22));
  // Parabola through (0,y0), (0.5,peak-ish), (1,y1) using a quadratic Bézier
  const cy = 2 * peak - (y0 + y1) / 2;
  const steps = 24;
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const s = side === "me" ? 1.25 - 0.35 * t : 0.85 + 0.15 * t;
    frames.push({ transform: `translate(${x}px, ${y}px) rotate(${(side === "me" ? 1 : -1) * 900 * t}deg) scale(${s})` });
  }
  layer.appendChild(ball);
  playSfx("ballThrow");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = reduce ? 1 : 620;
  await ball.animate(frames, { duration: dur, easing: "linear", fill: "forwards" }).finished.catch(() => {});
  // brief hang + wobble before it pops open
  if (!reduce) {
    const end = frames[frames.length - 1].transform;
    await ball.animate(
      [{ transform: end }, { transform: `${end} translateY(-6px)` }, { transform: end }],
      { duration: 160, easing: "ease-out", fill: "forwards" }
    ).finished.catch(() => {});
  }
  ball.remove();
}

function ballsHtml(side) {
  if (!battle || battle.mode !== "trainer") return "";
  const list = side === "me" ? battle.mine : battle.foes;
  return `<div class="bs-balls" aria-label="${list.filter((f) => f.hp > 0).length} of ${list.length} Pokémon left">${list
    .map((f) => `<i class="bs-ball-ico${f.hp <= 0 ? " out" : ""}"></i>`)
    .join("")}</div>`;
}

function hudHtml(f, side, pre = false) {
  return `<div class="bs-hud bs-hud-${side}${pre ? " bs-pre" : ""}">
    <div class="bs-hud-top">
      <strong>${escapeHtml(f.name)}</strong>
      <span class="bs-hud-types">${f.types.map((t) => `<span class="bs-t type-${t}" title="${cap(t)}">${typeIcon(t)}</span>`).join("")}</span>
      <span class="bs-lv">Lv${f.level}</span>
    </div>
    <div class="bs-hp"><span class="bs-hp-label">HP</span><div class="bs-hp-track"><i class="bs-hp-fill ${hpClass(f)}" style="width:${(f.hp / f.maxHp) * 100}%"></i></div></div>
    ${side === "me" ? `<div class="bs-hp-num"><b data-bs-hpnum>${f.hp}</b> / ${f.maxHp}</div>` : ""}
    ${ballsHtml(side)}
  </div>`;
}

function renderField() {
  const { me, foe, trainer, game } = battle;
  const title = trainer ? `vs ${trainerLabel(trainer)}` : `${me.name} vs ${foe.name}`;
  root.innerHTML = `
    <header class="qh-head bs-head">
      <button type="button" class="qh-back" data-bs-leave aria-label="Leave battle"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <div><span class="qh-kicker">${escapeHtml(game ? game.name : "Battle Sim")}</span><h2 class="qh-title">${escapeHtml(title)}</h2></div>
    </header>
    <div class="bs-field">
      <div class="bs-side bs-side-foe">
        ${hudHtml(foe, "foe", !!trainer)}
        <div class="bs-mon-wrap"><span class="bs-pad"></span>${spriteImg(foe.p, "front", "bs-mon bs-mon-foe", !!trainer)}</div>
      </div>
      <div class="bs-side bs-side-me">
        <div class="bs-mon-wrap"><span class="bs-pad"></span>${spriteImg(me.p, "back", "bs-mon bs-mon-me", true)}</div>
        ${hudHtml(me, "me", true)}
      </div>
      ${trainer ? trainerImg(trainer.sprite, game.gen, "bs-trainer") : ""}
      <div class="bs-fx" aria-hidden="true"></div>
      <div class="bs-flash" aria-hidden="true"></div>
      <div class="bs-wipe" aria-hidden="true"></div>
    </div>
    <div class="bs-panel bs-p-text">
      <div class="bs-msg" aria-live="polite"></div>
      <div class="bs-moves"></div>
    </div>`;
  watchSprites();
}

// Swap the HUD and sprite of one side to its current active Pokémon
function renderSide(side, hidden) {
  const f = side === "me" ? battle.me : battle.foe;
  const el = root?.querySelector(`.bs-side-${side}`);
  if (!el) return;
  el.querySelector(".bs-hud").outerHTML = hudHtml(f, side, hidden);
  el.querySelector(".bs-mon-wrap").innerHTML = `<span class="bs-pad"></span>${spriteImg(f.p, side === "me" ? "back" : "front", `bs-mon bs-mon-${side}`, hidden)}`;
  watchSprites();
}

function setMsg(text) {
  const msg = root.querySelector(".bs-msg");
  msg.classList.remove("bs-msg-done");
  msg.textContent = text;
}

// Bottom panel layouts: "text" (message only), "cmd" (message + command
// menu), "fight" (moves + move info), "party" and "confirm"
function panelMode(mode) {
  const panel = root?.querySelector(".bs-panel");
  if (!panel) return;
  panel.classList.remove("bs-p-text", "bs-p-cmd", "bs-p-fight", "bs-p-party", "bs-p-confirm", "bs-p-list", "bs-p-forced");
  panel.classList.add(`bs-p-${mode}`);
  if (mode !== "party") closePartyScreen();
}

// Bag: a few items per battle. Using one takes your turn.
const ITEM_SPRITES = "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/items";
const BAG = [
  { id: "potion", name: "Potion", count: 3, heal: 20, note: "Restores 20 HP." },
  { id: "super-potion", name: "Super Potion", count: 2, heal: 60, note: "Restores 60 HP." },
  { id: "hyper-potion", name: "Hyper Potion", count: 1, heal: 120, note: "Restores 120 HP." },
  { id: "max-potion", name: "Max Potion", count: 1, heal: Infinity, note: "Fully restores HP." },
  { id: "revive", name: "Revive", count: 1, revive: true, note: "Revives a fainted Pokémon with half its HP." },
  { id: "x-attack", name: "X Attack", count: 1, atk: true, note: "Sharply raises Attack for this battle." },
  { id: "x-speed", name: "X Speed", count: 1, spe: true, note: "Raises Speed for this battle." },
];
for (const it of BAG) new Image().src = `${ITEM_SPRITES}/${it.id}.png`;
function itemUsable(it) {
  if (!battle || (battle.bag[it.id] || 0) <= 0) return false;
  const me = battle.me;
  if (it.heal) return me.hp > 0 && me.hp < me.maxHp;
  if (it.revive) return battle.mode === "trainer" && battle.mine.some((f) => f.hp <= 0);
  if (it.atk) return me.atkMul < 4;
  if (it.spe) return me.speMul < 4;
  return false;
}
function itemInfo(i) {
  const it = BAG[i];
  const info = root?.querySelector(".bs-move-info");
  if (!it || !info) return;
  info.innerHTML = `<span class="bs-mi-row"><span>Left</span><b>×${battle.bag[it.id] || 0}</b></span><span class="cs-mi-note">${escapeHtml(it.note)}</span>`;
}
function showBag() {
  if (!battle || battle.over || busy) return;
  panelMode("list");
  root.querySelector(".bs-moves").innerHTML = `<div class="bs-menu bs-bag-list" role="menu">${BAG.map(
    (it, i) => `<button type="button" class="bs-opt bs-bag-opt" role="menuitem" data-bs-item="${it.id}" data-bs-ii="${i}" ${itemUsable(it) ? "" : "disabled"}>
        <img src="${ITEM_SPRITES}/${it.id}.png" alt="" /><span>${escapeHtml(it.name)}</span><b>×${battle.bag[it.id] || 0}</b>
      </button>`
  ).join("")}</div>
    <div class="bs-menu bs-move-side"><div class="bs-move-info"></div><button type="button" class="bs-opt bs-back-opt" data-bs-cancel>Back</button></div>`;
  itemInfo(0);
}
function useBagItem(id) {
  const it = BAG.find((b) => b.id === id);
  if (!it || !itemUsable(it)) return;
  if (it.revive) return showParty(false, "revive");
  takeTurn({ item: id });
}
async function applyItem(id, target, my) {
  const it = BAG.find((b) => b.id === id);
  battle.bag[id] -= 1;
  playSfx?.("heal");
  await say(`You used ${it.name}!`, my, 300);
  const me = battle.me;
  if (it.heal) {
    const from = me.hp;
    me.hp = Math.min(me.maxHp, me.hp + it.heal);
    await setHp(me, "me", from);
    await say(`${me.name}'s HP was restored by ${me.hp - from} points.`, my, 500);
  } else if (it.revive) {
    const f = battle.mine[target];
    f.hp = Math.max(1, Math.floor(f.maxHp / 2));
    root.querySelector(".bs-hud-me .bs-balls")?.replaceWith(Object.assign(document.createElement("div"), { innerHTML: ballsHtml("me") }).firstElementChild || "");
    await say(`${f.name} was revived!`, my, 500);
  } else if (it.atk) {
    me.atkMul = Math.min(4, me.atkMul * 1.5);
    await say(`${me.name}'s Attack sharply rose!`, my, 500);
  } else if (it.spe) {
    me.speMul = Math.min(4, me.speMul + 0.5);
    await say(`${me.name}'s Speed rose!`, my, 500);
  }
}

// Command menu: FIGHT / BAG / POKéMON / RUN
function showMoves() {
  if (!battle || battle.over) return;
  const box = root.querySelector(".bs-moves");
  panelMode("cmd");
  setMsg(`What will ${battle.me.name} do?`);
  const canSwitch = battle.mode === "trainer" && battle.mine.some((f, i) => i !== battle.mi && f.hp > 0);
  box.innerHTML = `<div class="bs-menu bs-cmd" role="menu">
      <button type="button" class="bs-opt" role="menuitem" data-bs-fight>Fight</button>
      <button type="button" class="bs-opt" role="menuitem" data-bs-bag>Bag</button>
      <button type="button" class="bs-opt" role="menuitem" data-bs-party ${canSwitch ? "" : "disabled"}>Pokémon</button>
      <button type="button" class="bs-opt" role="menuitem" data-bs-run>Run</button>
    </div>`;
  box.querySelector("[data-bs-fight]")?.focus({ preventScroll: true });
}

function moveInfo(i) {
  const m = battle?.me.moves[i];
  const info = root?.querySelector(".bs-move-info");
  if (!m || !info) return;
  const eff = typeEffectiveness(m.type, battle.foe.types);
  const hint = eff === 0 ? "No effect" : eff > 1 ? "Super effective" : eff < 1 ? "Not very effective" : "Normal damage";
  info.innerHTML = `
    <span class="bs-mi-row"><span>Power</span><b>${m.power}</b></span>
    <span class="bs-mi-row"><span>Type/</span><b class="bs-mi-type"><span class="bs-t type-${m.type}">${typeIcon(m.type)}</span>${cap(m.type)}</b></span>
    <span class="bs-mi-row"><span>${m.physical ? "Physical" : "Special"}</span></span>
    <span class="bs-mi-eff eff-${eff === 0 ? "none" : eff > 1 ? "super" : eff < 1 ? "weak" : "norm"}">${hint}</span>`;
}

// Move menu: four moves on the left, the selected move's details on the right
function showFight() {
  if (!battle || battle.over || busy) return;
  const box = root.querySelector(".bs-moves");
  panelMode("fight");
  box.innerHTML = `<div class="bs-menu bs-fight-list" role="menu">${battle.me.moves
    .map(
      (m, i) => `<button type="button" class="bs-opt bs-move-opt" role="menuitem" data-bs-move="${i}" data-bs-mi="${i}">${escapeHtml(m.name)}</button>`
    )
    .join("")}</div>
    <div class="bs-menu bs-move-side">
      <div class="bs-move-info"></div>
      <button type="button" class="bs-opt bs-back-opt" data-bs-cancel>Back</button>
    </div>`;
  moveInfo(0);
  box.querySelector("[data-bs-move]")?.focus({ preventScroll: true });
}

// Running away (or forfeiting a trainer battle) asks first
function showRunConfirm() {
  if (!battle || busy) return;
  const box = root.querySelector(".bs-moves");
  panelMode("confirm");
  setMsg(battle.mode === "trainer" ? "Forfeit the battle and leave?" : "Run away from the battle?");
  box.innerHTML = `<div class="bs-menu bs-yesno" role="menu">
      <button type="button" class="bs-opt" role="menuitem" data-bs-run-yes>Yes</button>
      <button type="button" class="bs-opt" role="menuitem" data-bs-cancel>No</button>
    </div>`;
  box.querySelector("[data-bs-cancel]")?.focus({ preventScroll: true });
}

// Party screen: covers the field like the handheld games. Lead Pokémon in
// the big box on the left, the rest in rows on the right.
function partySlot(f, i, lead) {
  const off = battle.reviving ? f.hp > 0 : f.hp <= 0 || i === battle.mi;
  const r = Math.max(0, f.hp / f.maxHp);
  return `<button type="button" class="bs-ps-slot${lead ? " lead" : ""}${f.hp <= 0 ? " fainted" : ""}${i === battle.mi ? " active" : ""}" data-bs-switch="${i}" ${off ? "disabled" : ""} aria-label="${escapeHtml(f.name)}, ${f.hp <= 0 ? "fainted" : `${f.hp} of ${f.maxHp} HP`}">
      <span class="bs-ps-icon"><img src="${still(f.p.id)}" alt="" /></span>
      <span class="bs-ps-name">${escapeHtml(f.name)}</span>
      <span class="bs-ps-lv">Lv${f.level}</span>
      <span class="bs-ps-hp"><span class="bs-ps-hptag">HP</span><span class="bs-ps-track"><i class="bs-hp-fill ${hpClass(f)}" style="width:${r * 100}%"></i></span></span>
      <span class="bs-ps-num">${f.hp}/${f.maxHp}</span>
    </button>`;
}
function closePartyScreen() {
  root?.querySelector(".bs-party-screen")?.remove();
}
function showParty(forced, purpose) {
  battle.reviving = purpose === "revive";
  const box = root.querySelector(".bs-moves");
  const field = root.querySelector(".bs-field");
  closePartyScreen();
  const lead = battle.mi;
  const rest = battle.mine.map((f, i) => i).filter((i) => i !== lead);
  const screen = document.createElement("div");
  screen.className = "bs-party-screen";
  screen.innerHTML = `<div class="bs-ps-lead">${partySlot(battle.mine[lead], lead, true)}</div>
    <div class="bs-ps-list">${rest.map((i) => partySlot(battle.mine[i], i, false)).join("")}${Array.from({ length: Math.max(0, 5 - rest.length) }, () => `<span class="bs-ps-slot empty"></span>`).join("")}</div>`;
  field.appendChild(screen);
  panelMode("party");
  root.querySelector(".bs-panel")?.classList.toggle("bs-p-forced", !!forced);
  setMsg(forced ? "Choose your next Pokémon." : battle.reviving ? "Use Revive on which Pokémon?" : "Choose a Pokémon to switch in.");
  box.innerHTML = forced ? "" : `<div class="bs-menu bs-yesno" role="menu"><button type="button" class="bs-opt" role="menuitem" data-bs-cancel>Cancel</button></div>`;
  screen.querySelector(".bs-ps-slot:not(:disabled):not(.empty)")?.focus({ preventScroll: true });
}

// Text box that types itself out like the games, with a ▼ when finished
async function say(text, my, hold = 620) {
  if (my !== token || !root) return;
  const msg = root.querySelector(".bs-msg");
  if (!msg) return;
  msg.classList.remove("bs-msg-done");
  msg.textContent = "";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) msg.textContent = text;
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

// HP drains over time and the number counts down, like the games
function setHp(f, side, from) {
  const fill = root?.querySelector(`.bs-hud-${side} .bs-hp-fill`);
  const num = side === "me" ? root?.querySelector("[data-bs-hpnum]") : null;
  const to = f.hp;
  const dur = Math.min(900, 250 + Math.abs(from - to) * 6);
  const t0 = performance.now();
  return new Promise((resolve) => {
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const v = Math.round(from + (to - from) * k);
      const r = v / f.maxHp;
      if (fill) {
        fill.style.width = `${r * 100}%`;
        fill.className = `bs-hp-fill ${r > 0.5 ? "hp-high" : r > 0.2 ? "hp-mid" : "hp-low"}`;
      }
      if (num) num.textContent = v;
      if (k < 1 && root) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

function anim(selector, cls) {
  const el = root?.querySelector(selector);
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// ---------- move effects ----------
const fxLayer = () => root?.querySelector(".bs-fx");

function center(side) {
  const field = root?.querySelector(".bs-field");
  const img = root?.querySelector(`.bs-mon-${side}`);
  if (!field || !img) return null;
  const fr = field.getBoundingClientRect();
  const r = img.getBoundingClientRect();
  return { x: r.left - fr.left + r.width / 2, y: r.top - fr.top + r.height * 0.55, w: r.width, h: r.height };
}

function particle(shape, o) {
  const layer = fxLayer();
  if (!layer) return;
  const el = document.createElement("i");
  el.className = `fx fx-${shape}`;
  const { x, y, x1 = x, y1 = y, size = 14, color = "#fff", dur = 480, delay = 0, rot = 0, k = 1 } = o;
  el.style.cssText = `--x0:${x}px;--y0:${y}px;--x1:${x1}px;--y1:${y1}px;--s:${size}px;--c:${color};--d:${dur}ms;--dl:${delay}ms;--r:${rot}deg;--k:${k}`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), dur + delay + 60);
}
const rnd = (a, b) => a + Math.random() * (b - a);

function stream(shape, color, A, D, count = 7, size = 16) {
  for (let i = 0; i < count; i++) {
    particle(shape, { x: A.x + rnd(-8, 8), y: A.y + rnd(-8, 8), x1: D.x + rnd(-14, 14), y1: D.y + rnd(-14, 14), size: size * rnd(0.75, 1.15), color, dur: 430, delay: i * 55, rot: rnd(-360, 360) });
  }
  return 430 + count * 55;
}
function burst(shape, color, D, count = 10, size = 12, radius = 70) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd(-0.3, 0.3);
    const d = radius * rnd(0.6, 1.1);
    particle(shape, { x: D.x, y: D.y, x1: D.x + Math.cos(a) * d, y1: D.y + Math.sin(a) * d, size: size * rnd(0.7, 1.2), color, dur: 520, delay: rnd(0, 80), rot: rnd(-200, 200), k: 0.6 });
  }
  return 600;
}
function rain(shape, color, D, count = 8, size = 16) {
  for (let i = 0; i < count; i++) {
    const x = D.x + rnd(-50, 50);
    particle(shape, { x, y: D.y - 150, x1: x + rnd(-6, 6), y1: D.y + rnd(-10, 20), size: size * rnd(0.8, 1.2), color, dur: 380, delay: i * 60, rot: rnd(-40, 40) });
  }
  return 380 + count * 60;
}
function rise(shape, color, D, count = 9, size = 16) {
  for (let i = 0; i < count; i++) {
    const x = D.x + rnd(-55, 55);
    particle(shape, { x, y: D.y + D.h * 0.45, x1: x + rnd(-10, 10), y1: D.y - rnd(30, 80), size: size * rnd(0.8, 1.3), color, dur: 520, delay: i * 45, rot: rnd(-180, 180) });
  }
  return 520 + count * 45;
}
function rings(color, D, count = 3) {
  for (let i = 0; i < count; i++) particle("ring", { x: D.x, y: D.y, size: 34, color, dur: 520, delay: i * 140, k: 3.2 });
  return 520 + count * 140;
}
function slash(color, D, count = 3) {
  for (let i = 0; i < count; i++) particle("slash", { x: D.x + (i - 1) * 16, y: D.y + (i - 1) * 10, size: 90, color, dur: 360, delay: i * 90, rot: -35 + i * 8 });
  return 360 + count * 90;
}
function impact(color, D) {
  particle("star", { x: D.x + rnd(-10, 10), y: D.y + rnd(-10, 10), size: 46, color, dur: 380, k: 1.6 });
  burst("spark", "#fff", D, 6, 10, 50);
  return 420;
}
function beam(color, A, D, width = 14) {
  const layer = fxLayer();
  if (!layer) return 0;
  const el = document.createElement("i");
  el.className = "fx-beam";
  const len = Math.hypot(D.x - A.x, D.y - A.y);
  const ang = (Math.atan2(D.y - A.y, D.x - A.x) * 180) / Math.PI;
  el.style.cssText = `--x0:${A.x}px;--y0:${A.y}px;--len:${len}px;--a:${ang}deg;--s:${width}px;--c:${color}`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 700);
  return 560;
}

function fieldFx(cls, ms) {
  const field = root?.querySelector(".bs-field");
  if (!field) return;
  field.classList.remove(cls);
  void field.offsetWidth;
  field.classList.add(cls);
  setTimeout(() => field.classList.remove(cls), ms);
}
function flash(color, ms = 260) {
  const el = root?.querySelector(".bs-flash");
  if (!el) return;
  el.style.setProperty("--flash", color);
  el.classList.remove("on");
  void el.offsetWidth;
  el.classList.add("on");
  setTimeout(() => el.classList.remove("on"), ms);
}

// One animation per type, a contact version (physical) and a ranged one (special)
function moveFx(move, A, D) {
  const t = move.type;
  const phys = move.physical;
  if (move.name === "Quick Attack") {
    for (let i = 0; i < 5; i++) particle("slash", { x: (A.x + D.x) / 2 + rnd(-30, 30), y: (A.y + D.y) / 2 + rnd(-30, 30), size: 70, color: "#e2e8f0", dur: 260, delay: i * 30, rot: Math.atan2(D.y - A.y, D.x - A.x) * 57.3 });
    playSfx("fxWind");
    return 220 + impact("#ffffff", D);
  }
  if (move.name === "Swift") {
    playSfx("fxSparkle");
    return stream("star", "#fde047", A, D, 8, 18);
  }
  switch (t) {
    case "fire":
      playSfx("fxFire");
      flash("rgba(249,115,22,.35)");
      return phys ? Math.max(impact("#fb923c", D), burst("orb", "#f97316", D, 10, 14)) : Math.max(stream("orb", "#fb923c", A, D, 9, 18), burst("orb", "#f97316", D, 8, 12));
    case "water":
      playSfx("fxWater");
      return phys ? rain("bubble", "#38bdf8", D, 10, 18) : Math.max(stream("bubble", "#38bdf8", A, D, 10, 18), burst("bubble", "#7dd3fc", D, 8, 12));
    case "electric":
      playSfx("fxZap");
      flash("rgba(250,204,21,.5)", 320);
      return phys ? Math.max(impact("#facc15", D), burst("bolt", "#fde047", D, 6, 16)) : rain("bolt", "#facc15", D, 6, 22);
    case "grass":
      playSfx("fxWind");
      return phys ? slash("#4ade80", D) : stream("leaf", "#22c55e", A, D, 9, 16);
    case "ice":
      playSfx("fxIce");
      flash("rgba(186,230,253,.45)");
      if (phys) return Math.max(impact("#bae6fd", D), burst("shard", "#67e8f9", D, 9, 14));
      beam("#67e8f9", A, D, 12);
      burst("shard", "#a5f3fc", D, 8, 12);
      return 600;
    case "fighting":
      playSfx(phys ? "hit" : "fxBeam");
      return phys ? impact("#fb923c", D) : stream("orb", "#60a5fa", A, D, 3, 34);
    case "poison":
      playSfx("fxWater");
      return phys ? slash("#c084fc", D) : Math.max(stream("bubble", "#a855f7", A, D, 8, 18), burst("bubble", "#c084fc", D, 6, 12));
    case "ground":
      playSfx("fxRumble");
      fieldFx("bs-quake", 650);
      return rise("rock", "#a16207", D, 10, 18);
    case "flying":
      playSfx("fxWind");
      return phys ? impact("#f8fafc", D) : slash("#e0f2fe", D, 4);
    case "psychic":
      playSfx("fxPsy");
      fieldFx("bs-psywave", 700);
      return rings("#f472b6", D, 3);
    case "bug":
      playSfx(phys ? "fxSlash" : "fxPsy");
      return phys ? slash("#a3e635", D) : rings("#84cc16", D, 3);
    case "rock":
      playSfx("fxRumble");
      fieldFx("bs-shake", 400);
      return phys ? rise("shard", "#a8a29e", D, 8, 22) : stream("shard", "#fbbf24", A, D, 7, 16);
    case "ghost":
      playSfx("fxDark");
      fieldFx("bs-dim", 900);
      return phys ? slash("#a78bfa", D) : stream("orb", "#7c3aed", A, D, 2, 40);
    case "dragon":
      playSfx(phys ? "fxSlash" : "fxBeam");
      if (phys) return slash("#818cf8", D);
      beam("#8b5cf6", A, D, 18);
      return 560;
    case "dark":
      playSfx(phys ? "fxSlash" : "fxDark");
      fieldFx("bs-dim", 900);
      return phys ? slash("#1e293b", D) : rings("#334155", D, 3);
    case "steel":
      playSfx(phys ? "hit" : "fxBeam");
      flash("rgba(226,232,240,.55)");
      if (phys) return impact("#cbd5e1", D);
      beam("#e2e8f0", A, D, 14);
      return 560;
    case "fairy":
      playSfx("fxSparkle");
      return phys ? Math.max(impact("#f9a8d4", D), burst("spark", "#f472b6", D, 8, 12)) : stream("spark", "#f9a8d4", A, D, 10, 16);
    default:
      playSfx(phys ? "hit" : "fxPsy");
      return phys ? impact("#ffffff", D) : rings("#ffffff", D, 3);
  }
}

async function useMove(att, def, move, attSide, my) {
  await say(`${att.name} used ${move.name}!`, my, 250);
  if (my !== token) return;
  const defSide = attSide === "me" ? "foe" : "me";
  if (move.physical) {
    anim(`.bs-mon-${attSide}`, attSide === "me" ? "bs-lunge-me" : "bs-lunge-foe");
    await wait(180);
  } else {
    anim(`.bs-mon-${attSide}`, "bs-charge");
    await wait(220);
  }
  if (my !== token) return;
  const acc = move.physical && att.ability === "hustle" ? move.acc * 0.8 : move.acc;
  if (Math.random() * 100 >= acc) {
    await say(`${att.name}'s attack missed!`, my);
    return;
  }
  const A = center(attSide);
  const D = center(defSide);
  if (A && D && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const ms = moveFx(move, A, D);
    await wait(Math.min(900, Math.max(300, ms)));
  }
  if (my !== token) return;
  let { dmg, eff, crit, immune } = damage(att, def, move);
  if (immune) {
    if (immune.heal && def.hp < def.maxHp) {
      const from = def.hp;
      def.hp = Math.min(def.maxHp, def.hp + Math.floor(def.maxHp / 4));
      await setHp(def, defSide, from);
      await say(`${def.name}'s ${abilityName(def.ability)} restored its HP!`, my);
    } else await say(`${def.name}'s ${abilityName(def.ability)} made it immune!`, my);
    return;
  }
  if (eff === 0) {
    await say(`It doesn't affect ${def.name}…`, my);
    return;
  }
  const from = def.hp;
  let endure = null;
  if (dmg >= def.hp && def.hp === def.maxHp) {
    if (def.ability === "sturdy") endure = "sturdy";
    else if (def.item === "focus-sash") endure = "sash";
    if (endure) dmg = def.hp - 1;
  }
  def.hp = Math.max(0, def.hp - dmg);
  anim(`.bs-mon-${defSide}`, eff > 1 || crit ? "bs-hit-hard" : "bs-hit");
  if (eff > 1) {
    playSfx("hitSuper");
    fieldFx("bs-shake", 420);
  } else playSfx(eff < 1 ? "hitWeak" : "hit");
  if (crit) flash("rgba(255,255,255,.7)", 200);
  await setHp(def, defSide, from);
  if (my !== token) return;
  if (defSide === "me" && !battle.lowWarned && def.hp > 0 && def.hp / def.maxHp <= 0.2) {
    battle.lowWarned = true;
    playSfx("lowHp");
  }
  if (crit) await say("A critical hit!", my);
  if (eff > 1) await say("It's super effective!", my);
  else if (eff < 1) await say("It's not very effective…", my);
  if (endure === "sturdy") await say(`${def.name} endured the hit with Sturdy!`, my);
  if (endure === "sash") {
    def.item = null;
    await say(`${def.name} hung on using its Focus Sash!`, my);
  }
  if (my !== token) return;
  if (def.item === "sitrus-berry" && def.hp > 0 && def.hp <= def.maxHp / 2) {
    def.item = null;
    const h0 = def.hp;
    def.hp = Math.min(def.maxHp, def.hp + Math.floor(def.maxHp / 4));
    await setHp(def, defSide, h0);
    await say(`${def.name} restored HP with its Sitrus Berry!`, my);
  }
  if (att.item === "life-orb" && att.hp > 0) {
    const a0 = att.hp;
    att.hp = Math.max(0, att.hp - Math.max(1, Math.floor(att.maxHp / 10)));
    await setHp(att, attSide, a0);
    await say(`${att.name} lost some of its HP!`, my);
  }
}

function pickFoeMove() {
  const { foe, me } = battle;
  // Usually its strongest move, sometimes a random one
  const scored = foe.moves.map((m) => [m, expected(foe, me, m)]).sort((a, b) => b[1] - a[1]);
  return Math.random() < 0.75 ? scored[0][0] : pickOne(foe.moves);
}

// action: { move: index } or { switchTo: index }
async function takeTurn(action) {
  if (busy || !battle || battle.over) return;
  busy = true;
  const my = token;
  root.querySelector(".bs-moves").innerHTML = "";
  panelMode("text");
  const foeMove = pickFoeMove();

  if (action.item) {
    await applyItem(action.item, action.target, my);
    if (my !== token) return;
    await useMove(battle.foe, battle.me, foeMove, "foe", my);
    if (my !== token) return;
    if (battle.me.hp <= 0 && (await handleFaint("me", my))) return;
    if (battle.foe.hp <= 0 && (await handleFaint("foe", my))) return;
    return endTurn(my);
  }

  if (action.switchTo != null) {
    await switchMine(action.switchTo, my);
    if (my !== token) return;
    await useMove(battle.foe, battle.me, foeMove, "foe", my);
    if (my !== token) return;
    if (battle.me.hp <= 0 && (await handleFaint("me", my))) return;
    if (battle.foe.hp <= 0 && (await handleFaint("foe", my))) return;
    return endTurn(my);
  }

  const { me, foe } = battle;
  const myMove = me.moves[action.move];
  const meFirst =
    myMove.priority !== foeMove.priority
      ? myMove.priority > foeMove.priority
      : speedOf(me) !== speedOf(foe)
        ? speedOf(me) > speedOf(foe)
        : Math.random() < 0.5;
  const order = meFirst
    ? [[me, foe, myMove, "me"], [foe, me, foeMove, "foe"]]
    : [[foe, me, foeMove, "foe"], [me, foe, myMove, "me"]];

  for (const [att, def, move, side] of order) {
    if (my !== token) return;
    await useMove(att, def, move, side, my);
    if (my !== token) return;
    const other = side === "me" ? "foe" : "me";
    const down = [def.hp <= 0 ? other : null, att.hp <= 0 ? side : null].filter(Boolean);
    for (const s of down) if (await handleFaint(s, my)) return;
    if (down.length) break; // a fainted Pokémon doesn't get its move this turn
  }
  endTurn(my);
}

// End of turn: Leftovers and Speed Boost, then back to the move menu
async function endTurn(my) {
  if (my !== token || !battle || battle.over) return;
  for (const side of ["me", "foe"]) {
    const f = side === "me" ? battle.me : battle.foe;
    if (f.hp <= 0) continue;
    if (f.item === "leftovers" && f.hp < f.maxHp) {
      const from = f.hp;
      f.hp = Math.min(f.maxHp, f.hp + Math.max(1, Math.floor(f.maxHp / 16)));
      await setHp(f, side, from);
      await say(`${f.name} restored a little HP using its Leftovers!`, my, 400);
    }
    if (f.ability === "speed-boost" && f.speMul < 4) {
      f.speMul += 0.5;
      await say(`${f.name}'s Speed Boost raised its Speed!`, my, 400);
    }
    if (my !== token) return;
  }
  busy = false;
  showMoves();
}

async function switchMine(i, my) {
  await say(`${battle.me.name}, come back!`, my, 120);
  if (my !== token) return;
  anim(".bs-side-me .bs-body", "bs-recall");
  playSfx("blip");
  await wait(420);
  if (my !== token) return;
  battle.mi = i;
  battle.me = battle.mine[i];
  battle.lowWarned = false;
  renderSide("me", true);
  await say(`Go, ${battle.me.name}!`, my, 0);
  if (my !== token) return;
  await sendOut("me", my);
  await onEntry("me", my);
}

function chooseNext() {
  return new Promise((resolve) => {
    battle.pendingSwitch = (i) => {
      battle.pendingSwitch = null;
      root.querySelector(".bs-moves").innerHTML = "";
      panelMode("text");
      resolve(i);
    };
    showParty(true);
  });
}

// Returns true when the battle is over (or was left)
async function handleFaint(side, my) {
  const f = side === "me" ? battle.me : battle.foe;
  playCry(f.p.id, 0.75);
  await wait(350);
  if (my !== token) return true;
  anim(`.bs-side-${side} .bs-body`, "bs-faint");
  playSfx("faint");
  root.querySelector(`.bs-hud-${side}`)?.classList.add("bs-hud-out");
  const balls = root.querySelector(`.bs-hud-${side} .bs-balls`);
  if (balls) balls.outerHTML = ballsHtml(side);
  await wait(500);
  await say(side === "foe" && battle.trainer ? `The foe's ${f.name} fainted!` : `${f.name} fainted!`, my);
  if (my !== token) return true;
  const list = side === "me" ? battle.mine : battle.foes;
  const next = list.findIndex((x) => x.hp > 0);
  if (next < 0) {
    await endBattle(side === "foe", my);
    return true;
  }
  if (side === "foe") {
    battle.fi = next;
    battle.foe = battle.foes[next];
    renderSide("foe", true);
    await say(`${trainerLabel(battle.trainer)} sent out ${battle.foe.name}!`, my, 120);
    if (my !== token) return true;
    await sendOut("foe", my);
    await onEntry("foe", my);
  } else {
    const i = await chooseNext();
    if (my !== token || i == null) return true;
    root.querySelector(".bs-moves").innerHTML = "";
  panelMode("text");
    battle.mi = i;
    battle.me = battle.mine[i];
    battle.lowWarned = false;
    renderSide("me", true);
    await say(`Go, ${battle.me.name}!`, my, 0);
    if (my !== token) return true;
    await sendOut("me", my);
    await onEntry("me", my);
  }
  return my !== token;
}

async function endBattle(won, my) {
  if (my !== token || !battle) return;
  battle.over = true;
  playMusic(won ? "victory" : "defeat");
  const panel = root.querySelector(".bs-panel");
  const t = battle.trainer;
  let title;
  let line;
  if (t) {
    if (won && t.key && battle.game) markBeaten(battle.game.id, t.key);
    title = won ? "You won!" : "You lost…";
    line = won
      ? `You defeated ${escapeHtml(trainerLabel(t))}!${t.badge && t.kind === "gym" ? ` <b class="bs-badge"><i class="fa-solid fa-medal" aria-hidden="true"></i> ${escapeHtml(t.badge)}</b>` : ""}`
      : `${escapeHtml(trainerLabel(t))} was too strong this time.`;
  } else {
    title = won ? "You won!" : "You lost…";
    line = won ? `${escapeHtml(battle.me.name)} beat ${escapeHtml(battle.foe.name)} with ${battle.me.hp} HP left.` : `${escapeHtml(battle.foe.name)} was too strong this time.`;
  }
  const back = t ? `game:${battle.game.id}` : "quick";
  panelMode("text");
  panel.innerHTML = `
    <div class="bs-result ${won ? "win" : "lose"}">
      <strong>${title}</strong>
      <span>${line}</span>
      <div class="bs-result-actions">
        <button type="button" class="qh-ghost" data-bs-nav="${back}">${t ? "Trainers" : "New battle"}</button>
        <button type="button" class="qh-primary" data-bs-rematch>Rematch</button>
      </div>
    </div>`;
  busy = false;
}

function leaveBattle() {
  const back = battle?.trainer ? `game:${battle.game.id}` : "quick";
  token++;
  busy = false;
  battle = null;
  stopMusic();
  nav(back);
}

function nav(where) {
  if (where === "home") return renderHome();
  if (where === "quick") return renderPick();
  if (where === "games") return renderGames();
  if (where.startsWith("game:")) {
    const id = where.slice(5);
    return trainerData ? renderGame(id) : loadTrainers().then(() => renderGame(id)).catch(() => renderGames());
  }
}

function onClick(e) {
  const t = e.target;
  const navEl = t.closest("[data-bs-nav]");
  if (navEl) {
    if (battle) {
      token++;
      battle = null;
      busy = false;
      stopMusic();
    }
    return nav(navEl.dataset.bsNav);
  }
  const pick = t.closest("[data-bs-pick]");
  if (pick) {
    const id = Number(pick.dataset.bsPick);
    return pickMode === "party" ? togglePartyMember(id) : startBattle({ mode: "quick", playerId: id });
  }
  const sw = t.closest("[data-bs-switch]");
  if (sw && battle && !sw.disabled) {
    const i = Number(sw.dataset.bsSwitch);
    if (battle.pendingSwitch) return battle.pendingSwitch(i);
    if (battle.reviving) {
      battle.reviving = false;
      return takeTurn({ item: "revive", target: i });
    }
    return takeTurn({ switchTo: i });
  }
  const move = t.closest("[data-bs-move]");
  if (move) return takeTurn({ move: Number(move.dataset.bsMove) });
  if (t.closest("[data-bs-party]") && battle && !busy) return showParty(false);
  if (t.closest("[data-bs-cancel]") && battle && !busy) {
    battle.reviving = false;
    return showMoves();
  }
  if (t.closest("[data-bs-bag]") && battle && !busy) return showBag();
  const itemBtn = t.closest("[data-bs-item]");
  if (itemBtn && battle && !busy && !itemBtn.disabled) return useBagItem(itemBtn.dataset.bsItem);
  if (t.closest("[data-bs-rematch]") && battle) return startBattle(battle.setup);
  if (t.closest("[data-bs-fight]") && battle && !busy) return showFight();
  if (t.closest("[data-bs-run]") && battle && !busy) return showRunConfirm();
  if (t.closest("[data-bs-run-yes]")) return leaveBattle();
  if (t.closest("[data-bs-leave]")) return battle && !battle.over && !busy ? showRunConfirm() : battle && !battle.over ? undefined : leaveBattle();
  const tr = t.closest("[data-bs-trainer]");
  if (tr) {
    const [g, gi, ti] = tr.dataset.bsTrainer.split("|");
    return chooseTrainer(g, Number(gi), Number(ti));
  }
  const route = t.closest("[data-bs-route]");
  if (route) return chooseRouteTrainer(route.dataset.bsRoute);
  const un = t.closest("[data-bs-unslot]");
  if (un) {
    party.splice(Number(un.dataset.bsUnslot), 1);
    renderSlots();
    return renderPickList();
  }
  if (t.closest("[data-bs-useteam]")) {
    party = getTeamIds().slice(0, PARTY_MAX);
    renderSlots();
    return renderPickList();
  }
  if (t.closest("[data-bs-clear]")) {
    party = [];
    renderSlots();
    return renderPickList();
  }
  if (t.closest("[data-bs-random6]")) {
    const ids = new Set();
    while (ids.size < PARTY_MAX) ids.add(1 + Math.floor(Math.random() * MAX_POKEMON_ID));
    party = [...ids];
    renderSlots();
    return renderPickList();
  }
  if (t.closest("[data-bs-go]") && pending && party.length) {
    return startBattle({ mode: "trainer", game: pending.game, trainer: pending.trainer, partyIds: [...party], ownLevels });
  }
  if (t.closest("[data-bs-random]")) return startBattle({ mode: "quick", playerId: 1 + Math.floor(Math.random() * MAX_POKEMON_ID) });
}

export function mountBattle(container, options = {}) {
  stopBattle();
  opts = options;
  root = document.createElement("div");
  root.className = "bs-root";
  detachKeys = attachBattleKeys(root, { back: () => root?.querySelector(".bs-panel [data-bs-cancel]") });
  root.addEventListener("click", onClick);
  const onMoveHover = (e) => {
    const mi = e.target.closest?.("[data-bs-mi]");
    if (mi) moveInfo(Number(mi.dataset.bsMi));
    const ii = e.target.closest?.("[data-bs-ii]");
    if (ii) itemInfo(Number(ii.dataset.bsIi));
  };
  root.addEventListener("mouseover", onMoveHover);
  root.addEventListener("focusin", onMoveHover);
  root.addEventListener("change", (e) => {
    if (e.target.matches("[data-bs-ownlv]")) ownLevels = e.target.checked;
  });
  root.addEventListener("input", (e) => {
    if (!e.target.matches("[data-bs-search]")) return;
    pickQuery = e.target.value;
    renderPickList();
  });
  container.innerHTML = "";
  container.appendChild(root);
  renderHome();
}

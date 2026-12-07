// ==========================================
// BATTLE SIM (demo)
// One-on-one, level 50, four moves each. Real base stats and the real type
// chart; moves are a small hand-made set per type so no move data has to
// be downloaded. Simplified damage formula, speed order, priority, crits.
// ==========================================

import { fetchPokemonSummary, typeEffectiveness, toShowdownSpriteSlug } from "./api.js";
import { getTeamIds } from "./team.js";
import { SUGGESTION_POOL } from "./team-plan.js";
import { escapeHtml } from "./utils.js";
import { typeIcon } from "./icons.js";
import { playSfx, playGenPlaylist, stopMusic, sfxLevel } from "./chiptune.js";

const SPRITES = "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon";
const still = (id) => `${SPRITES}/${id}.png`;
const stillBack = (id) => `${SPRITES}/back/${id}.png`;
// Black/White animated pixel sprites exist for #1-649
const BW_ANIM = `${SPRITES}/versions/generation-v/black-white/animated`;
const animated = (id, back) => (id >= 1 && id <= 649 ? `${BW_ANIM}${back ? "/back" : ""}/${id}.gif` : null);
const CRIES = "https://cdn.jsdelivr.net/gh/PokeAPI/cries@main/cries/pokemon/latest";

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
const DEMO_PACE = 0.6;
const COVERAGE_ORDER = ["ground", "ice", "fighting", "dark", "rock", "fairy", "electric", "psychic"];
const STARTERS = [25, 6, 9, 3, 448, 94, 445, 282];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

function statAt50(base, isHp) {
  const core = Math.floor(((2 * base + 31) * 50) / 100);
  return isHp ? core + 60 : core + 5;
}

function buildFighter(p) {
  const s = p.stats || {};
  const physical = (s.attack || 0) >= (s.spAtk || 0);
  const cat = physical ? 0 : 1;
  const pick = (type, c = cat) => {
    const [name, power, acc] = MOVES[type][c];
    return { name, type, power, acc, physical: c === 0, priority: 0 };
  };
  const types = p.types || ["normal"];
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
  const maxHp = statAt50(s.hp || 50, true);
  return {
    p,
    name: p.name,
    types,
    moves,
    maxHp,
    hp: maxHp,
    atk: statAt50(s.attack || 50),
    def: statAt50(s.defense || 50),
    spa: statAt50(s.spAtk || 50),
    spd: statAt50(s.spDef || 50),
    spe: statAt50(s.speed || 50),
  };
}

function damage(att, def, move, { roll = Math.random(), critRoll = Math.random() } = {}) {
  const eff = typeEffectiveness(move.type, def.types);
  if (eff === 0) return { dmg: 0, eff, crit: false };
  const A = move.physical ? att.atk : att.spa;
  const D = move.physical ? def.def : def.spd;
  const crit = critRoll < 1 / 16;
  const stab = att.types.includes(move.type) ? 1.5 : 1;
  const base = Math.floor((Math.floor((22 * move.power * A) / D) / 50) + 2);
  // DEMO_PACE stretches fights to a few turns instead of frequent one-hit KOs
  const dmg = Math.max(1, Math.floor(base * stab * eff * (crit ? 1.5 : 1) * (0.85 + roll * 0.15) * DEMO_PACE));
  return { dmg, eff, crit };
}
function expected(att, def, m) {
  return damage(att, def, m, { roll: 0.5, critRoll: 1 }).dmg * (Math.min(100, m.acc) / 100);
}

// ---------- module state ----------
let root = null;
let token = 0; // bumps on every new battle/exit: stale async steps stop
let battle = null;
let busy = false;
let opts = {};

export function stopBattle() {
  token++;
  busy = false;
  battle = null;
  if (root) stopMusic();
  root = null;
}

// One sprite style per battle, never mixed:
//  - "3d": Showdown's animated 3D model renders, used when BOTH Pokémon have
//    one (Gen 1-8; Showdown's Gen 9 entries are 2D art, so those battles use 2D)
//  - "2d": animated pixel sprites (Black/White for #1-649, Showdown's BW-style
//    for later ones), falling back to the still pixel sprite
// Sprites are drawn at a fixed multiple of their natural size so proportions
// stay real. The site-wide image error handler walks data-fallbacks.
const SHOWDOWN = "https://play.pokemonshowdown.com/sprites";
const LAST_3D_SPECIES = 905;
const slugOf = (p) => toShowdownSpriteSlug(p.rawName || p.name);
const url3d = (p, back) => `${SHOWDOWN}/ani${back ? "-back" : ""}/${slugOf(p)}.gif`;

function chain2d(p, back) {
  const id = p.id;
  return [
    animated(id, back),
    `${SPRITES}/other/showdown/${back ? "back/" : ""}${id}.gif`,
    back ? stillBack(id) : null,
    still(id),
  ].filter(Boolean);
}

function preload(src, ms = 5000) {
  return new Promise((resolve) => {
    const img = new Image();
    const t = setTimeout(() => resolve(false), ms);
    img.dataset.fallbackDone = "1"; // keep the site-wide fallback handler out of this probe
    img.onload = () => { clearTimeout(t); resolve(true); };
    img.onerror = () => { clearTimeout(t); resolve(false); };
    img.src = src;
  });
}

async function chooseSpriteStyle(me, foe) {
  const has3d = (p) => (p.speciesId || p.id) <= LAST_3D_SPECIES && slugOf(p);
  if (!has3d(me) || !has3d(foe)) return "2d";
  const [a, b] = await Promise.all([preload(url3d(me, true)), preload(url3d(foe, false))]);
  return a && b ? "3d" : "2d";
}

function spriteImg(p, kind, cls, style) {
  const back = kind === "back";
  const chain = style === "3d" ? [url3d(p, back), back ? stillBack(p.id) : null, still(p.id)].filter(Boolean) : chain2d(p, back);
  const [first, ...rest] = chain;
  return `<span class="bs-body"><img class="${cls}" src="${first}" data-fallbacks="${escapeHtml(rest.join("|"))}" alt="" decoding="async" draggable="false"
    onload="this.style.setProperty('--nw',this.naturalWidth);this.parentNode.classList.toggle('bs-still',!this.src.endsWith('.gif'))" /></span>`;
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

// ---------- screens ----------
function renderPick() {
  const teamIds = getTeamIds();
  const ids = [...new Set([...teamIds, ...STARTERS])].slice(0, 14);
  root.innerHTML = `
    <header class="qh-head">
      <button type="button" class="qh-back" data-action="chooser" aria-label="Back"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <div>
        <span class="qh-kicker">Battle Sim</span>
        <h2 class="qh-title">Choose your Pokémon</h2>
      </div>
    </header>
    ${teamIds.length ? `<p class="bs-hint">Your team is first in the list.</p>` : ""}
    <div class="bs-pick-grid">
      ${ids
        .map((id) => `<button type="button" class="bs-pick ${teamIds.includes(id) ? "bs-pick-team" : ""}" data-bs-pick="${id}" aria-label="Pokémon #${id}">
          <img src="${still(id)}" alt="" loading="lazy" decoding="async" />
          <span class="bs-pick-name" data-bs-name="${id}">#${id}</span>
        </button>`)
        .join("")}
    </div>
    <p class="bs-hint">A random opponent is drawn when the battle starts. Level 50, four moves each.</p>`;
  // Fill names in lazily (they come from the summary cache / API)
  ids.forEach(async (id) => {
    try {
      const p = await fetchPokemonSummary(id);
      const el = root?.querySelector(`[data-bs-name="${id}"]`);
      if (el) {
        el.textContent = p.name;
        el.closest(".bs-pick")?.setAttribute("aria-label", p.name);
      }
    } catch {}
  });
}

async function startBattle(playerId, foeId = null) {
  const my = ++token;
  busy = true;
  root.innerHTML = `<div class="bs-loading"><span class="bs-ball"></span><p>Getting ready…</p></div>`;
  const pool = SUGGESTION_POOL.filter((c) => c.id !== playerId);
  const foePick = foeId || pool[Math.floor(Math.random() * pool.length)].id;
  let pp, fp;
  try {
    [pp, fp] = await Promise.all([fetchPokemonSummary(playerId), fetchPokemonSummary(foePick)]);
  } catch {
    if (my !== token) return;
    root.innerHTML = `<div class="bs-loading"><p>Couldn't load the Pokémon. Check your connection.</p><button type="button" class="qh-primary" data-bs-again>Try again</button></div>`;
    busy = false;
    return;
  }
  if (my !== token || !root) return;
  const style = await chooseSpriteStyle(pp, fp);
  if (my !== token || !root) return;
  battle = { me: buildFighter(pp), foe: buildFighter(fp), playerId, foeId: foePick, over: false, lowWarned: false, style };
  renderField();
  if (fp.generation) playGenPlaylist(new Set([fp.generation]));
  await intro(my);
  if (my !== token) return;
  busy = false;
  showMoves();
}

// Game-style opening: black bars open, the wild Pokémon slides in, then yours
// comes out of a thrown Poké Ball
async function intro(my) {
  const field = root.querySelector(".bs-field");
  field.classList.add("bs-intro");
  await wait(950);
  if (my !== token) return;
  playCry(battle.foe.p.id);
  await say(`A wild ${battle.foe.name} appeared!`, my);
  if (my !== token) return;
  await say(`Go, ${battle.me.name}!`, my, 0);
  if (my !== token) return;
  const pos = center("me");
  if (pos) {
    const ball = document.createElement("i");
    ball.className = "fx-ball";
    ball.style.cssText = `--x0:-30px;--y0:${pos.y + 40}px;--x1:${pos.x}px;--y1:${pos.y + pos.h * 0.25}px`;
    fxLayer()?.appendChild(ball);
    playSfx("ballThrow");
    await wait(520);
    ball.remove();
    if (my !== token) return;
    playSfx("ballPop");
    burst("spark", "#fde047", pos, 10, 12, 60);
    rings("#ffffff", pos, 2);
  }
  const body = root.querySelector(".bs-side-me .bs-body");
  body?.classList.add("bs-sendout");
  root.querySelector(".bs-hud-me")?.classList.remove("bs-pre");
  playCry(battle.me.p.id);
  await wait(700);
  field.classList.remove("bs-intro");
  body?.classList.remove("bs-sendout");
}

function hudHtml(f, side) {
  return `<div class="bs-hud bs-hud-${side}${side === "me" ? " bs-pre" : ""}">
    <div class="bs-hud-top"><strong>${escapeHtml(f.name)}</strong><span>Lv50</span></div>
    <div class="bs-hud-types">${f.types.map((t) => `<span class="bs-t type-${t}">${typeIcon(t)}</span>`).join("")}</div>
    <div class="bs-hp"><span>HP</span><div class="bs-hp-track"><i class="bs-hp-fill ${hpClass(f)}" style="width:${(f.hp / f.maxHp) * 100}%"></i></div></div>
    ${side === "me" ? `<div class="bs-hp-num"><b data-bs-hpnum>${f.hp}</b> / ${f.maxHp}</div>` : ""}
  </div>`;
}

function renderField() {
  const { me, foe } = battle;
  root.innerHTML = `
    <header class="qh-head bs-head">
      <button type="button" class="qh-back" data-bs-leave aria-label="Leave battle"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <div><span class="qh-kicker">Battle Sim</span><h2 class="qh-title">${escapeHtml(me.name)} vs ${escapeHtml(foe.name)}</h2></div>
    </header>
    <div class="bs-field bs-style-${battle.style}">
      <div class="bs-side bs-side-foe">
        ${hudHtml(foe, "foe")}
        <div class="bs-mon-wrap"><span class="bs-pad"></span>${spriteImg(foe.p, "front", "bs-mon bs-mon-foe", battle.style)}</div>
      </div>
      <div class="bs-side bs-side-me">
        <div class="bs-mon-wrap"><span class="bs-pad"></span>${spriteImg(me.p, "back", "bs-mon bs-mon-me", battle.style)}</div>
        ${hudHtml(me, "me")}
      </div>
      <div class="bs-fx" aria-hidden="true"></div>
      <div class="bs-flash" aria-hidden="true"></div>
      <div class="bs-wipe" aria-hidden="true"></div>
    </div>
    <div class="bs-panel">
      <div class="bs-msg" aria-live="polite"></div>
      <div class="bs-moves"></div>
    </div>`;
}

function showMoves() {
  if (!battle || battle.over) return;
  const box = root.querySelector(".bs-moves");
  const msg = root.querySelector(".bs-msg");
  msg.classList.remove("bs-msg-done");
  msg.textContent = `What will ${battle.me.name} do?`;
  box.innerHTML = battle.me.moves
    .map((m, i) => {
      const eff = typeEffectiveness(m.type, battle.foe.types);
      const hint = eff === 0 ? "No effect" : eff > 1 ? "Super effective" : eff < 1 ? "Not very effective" : "";
      return `<button type="button" class="bs-move type-${m.type}" data-bs-move="${i}">
        <span class="bs-move-name">${escapeHtml(m.name)}</span>
        <span class="bs-move-meta">${typeIcon(m.type)} ${m.physical ? "Physical" : "Special"} · ${m.power}</span>
        ${hint ? `<span class="bs-move-hint">${hint}</span>` : ""}
      </button>`;
    })
    .join("");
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
  if (Math.random() * 100 >= move.acc) {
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
  const { dmg, eff, crit } = damage(att, def, move);
  if (eff === 0) {
    await say(`It doesn't affect ${def.name}…`, my);
    return;
  }
  const from = def.hp;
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
}

async function takeTurn(moveIndex) {
  if (busy || !battle || battle.over) return;
  busy = true;
  const my = token;
  root.querySelector(".bs-moves").innerHTML = "";
  const { me, foe } = battle;
  const myMove = me.moves[moveIndex];
  // Opponent: usually its strongest move, sometimes a random one
  const scored = foe.moves.map((m) => [m, expected(foe, me, m)]).sort((a, b) => b[1] - a[1]);
  const foeMove = Math.random() < 0.75 ? scored[0][0] : foe.moves[Math.floor(Math.random() * foe.moves.length)];

  const meFirst =
    myMove.priority !== foeMove.priority
      ? myMove.priority > foeMove.priority
      : me.spe !== foe.spe
        ? me.spe > foe.spe
        : Math.random() < 0.5;
  const order = meFirst
    ? [[me, foe, myMove, "me"], [foe, me, foeMove, "foe"]]
    : [[foe, me, foeMove, "foe"], [me, foe, myMove, "me"]];

  for (const [att, def, move, side] of order) {
    if (my !== token) return;
    await useMove(att, def, move, side, my);
    if (my !== token) return;
    if (def.hp <= 0) {
      const defSide = side === "me" ? "foe" : "me";
      playCry(def.p.id, 0.75);
      await wait(350);
      if (my !== token) return;
      anim(`.bs-side-${defSide} .bs-body`, "bs-faint");
      playSfx("faint");
      root.querySelector(`.bs-hud-${defSide}`)?.classList.add("bs-hud-out");
      await wait(500);
      await say(`${def.name} fainted!`, my);
      return endBattle(defSide === "foe", my);
    }
  }
  if (my !== token) return;
  busy = false;
  showMoves();
}

async function endBattle(won, my) {
  if (my !== token || !battle) return;
  battle.over = true;
  playSfx(won ? "fanfare" : "end");
  const panel = root.querySelector(".bs-panel");
  panel.innerHTML = `
    <div class="bs-result ${won ? "win" : "lose"}">
      <strong>${won ? "You won!" : "You lost…"}</strong>
      <span>${won ? `${escapeHtml(battle.me.name)} beat ${escapeHtml(battle.foe.name)} with ${battle.me.hp} HP left.` : `${escapeHtml(battle.foe.name)} was too strong this time.`}</span>
      <div class="bs-result-actions">
        <button type="button" class="qh-ghost" data-bs-new>New battle</button>
        <button type="button" class="qh-primary" data-bs-rematch>Rematch</button>
      </div>
    </div>`;
  busy = false;
}

function onClick(e) {
  const pick = e.target.closest("[data-bs-pick]");
  if (pick) return startBattle(Number(pick.dataset.bsPick));
  const move = e.target.closest("[data-bs-move]");
  if (move) return takeTurn(Number(move.dataset.bsMove));
  if (e.target.closest("[data-bs-rematch]") && battle) return startBattle(battle.playerId, battle.foeId);
  if (e.target.closest("[data-bs-again]")) return renderPick();
  if (e.target.closest("[data-bs-new]") || e.target.closest("[data-bs-leave]")) {
    token++;
    busy = false;
    battle = null;
    stopMusic();
    return renderPick();
  }
}

export function mountBattle(container, options = {}) {
  stopBattle();
  opts = options;
  root = document.createElement("div");
  root.className = "bs-root";
  root.addEventListener("click", onClick);
  container.innerHTML = "";
  container.appendChild(root);
  renderPick();
}

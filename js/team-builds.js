// ==========================================
// TEAM BUILDS
// Per-Pokémon battle setup for team members: level, ability, held item and
// up to four moves. Stored by Pokémon id; the Battle Sim reads them.
// Moves come from data/moves.json (damaging moves only, built from Showdown's
// move data by scripts/build-moves.py) matched against the Pokémon's PokeAPI
// learnset, so the move list only needs the Pokémon's own detail request.
// ==========================================

import { fetchPokemonSummary, fetchPokemonDetail } from "./api.js";
import { escapeHtml } from "./utils.js";
import { typeIcon } from "./icons.js";

const KEY = "pokedex_team_builds";
const ITEM_SPRITES = "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/items";
export const DEFAULT_LEVEL = 50;

// Held items the Battle Sim understands. boost: [type, x] for type boosters.
export const ITEMS = [
  { id: "leftovers", name: "Leftovers", text: "Restores 1/16 HP every turn." },
  { id: "life-orb", name: "Life Orb", text: "Moves hit 30% harder; costs 10% HP per hit." },
  { id: "choice-band", name: "Choice Band", text: "Physical moves ×1.5." },
  { id: "choice-specs", name: "Choice Specs", text: "Special moves ×1.5." },
  { id: "choice-scarf", name: "Choice Scarf", text: "Speed ×1.5." },
  { id: "expert-belt", name: "Expert Belt", text: "Super-effective hits ×1.2." },
  { id: "focus-sash", name: "Focus Sash", text: "Survives one knockout hit from full HP." },
  { id: "sitrus-berry", name: "Sitrus Berry", text: "Restores 25% HP once below half." },
  { id: "assault-vest", name: "Assault Vest", text: "Special Defense ×1.5." },
  { id: "muscle-band", name: "Muscle Band", text: "Physical moves ×1.1." },
  { id: "wise-glasses", name: "Wise Glasses", text: "Special moves ×1.1." },
  { id: "charcoal", name: "Charcoal", boost: "fire" },
  { id: "mystic-water", name: "Mystic Water", boost: "water" },
  { id: "miracle-seed", name: "Miracle Seed", boost: "grass" },
  { id: "magnet", name: "Magnet", boost: "electric" },
  { id: "never-melt-ice", name: "Never-Melt Ice", boost: "ice" },
  { id: "black-belt", name: "Black Belt", boost: "fighting" },
  { id: "poison-barb", name: "Poison Barb", boost: "poison" },
  { id: "soft-sand", name: "Soft Sand", boost: "ground" },
  { id: "sharp-beak", name: "Sharp Beak", boost: "flying" },
  { id: "twisted-spoon", name: "Twisted Spoon", boost: "psychic" },
  { id: "silver-powder", name: "Silver Powder", boost: "bug" },
  { id: "hard-stone", name: "Hard Stone", boost: "rock" },
  { id: "spell-tag", name: "Spell Tag", boost: "ghost" },
  { id: "dragon-fang", name: "Dragon Fang", boost: "dragon" },
  { id: "black-glasses", name: "Black Glasses", boost: "dark" },
  { id: "metal-coat", name: "Metal Coat", boost: "steel" },
  { id: "silk-scarf", name: "Silk Scarf", boost: "normal" },
  { id: "fairy-feather", name: "Fairy Feather", boost: "fairy" },
];
ITEMS.forEach((it) => {
  if (it.boost && !it.text) it.text = `${it.boost[0].toUpperCase()}${it.boost.slice(1)} moves ×1.2.`;
});
export const itemById = (id) => ITEMS.find((i) => i.id === id) || null;
export const itemSprite = (id) => `${ITEM_SPRITES}/${id}.png`;

// Abilities with an effect in the Battle Sim (others are shown but do nothing)
export const BATTLE_ABILITIES = {
  levitate: "Immune to Ground moves.",
  "flash-fire": "Immune to Fire moves.",
  "water-absorb": "Water moves heal it instead.",
  "storm-drain": "Water moves heal it instead.",
  "dry-skin": "Water moves heal it instead.",
  "volt-absorb": "Electric moves heal it instead.",
  "lightning-rod": "Immune to Electric moves.",
  "motor-drive": "Immune to Electric moves.",
  "sap-sipper": "Immune to Grass moves.",
  "thick-fat": "Takes half damage from Fire and Ice.",
  blaze: "Fire moves ×1.5 at low HP.",
  torrent: "Water moves ×1.5 at low HP.",
  overgrow: "Grass moves ×1.5 at low HP.",
  swarm: "Bug moves ×1.5 at low HP.",
  "huge-power": "Attack ×2.",
  "pure-power": "Attack ×2.",
  adaptability: "Same-type moves ×2 instead of ×1.5.",
  technician: "Moves of 60 power or less ×1.5.",
  sturdy: "Survives one knockout hit from full HP.",
  intimidate: "Lowers the foe's Attack when it comes in.",
  multiscale: "Takes half damage at full HP.",
  "tough-claws": "Physical moves ×1.3.",
  "sheer-force": "Moves ×1.3.",
  "iron-fist": "Punching moves ×1.2.",
  hustle: "Physical moves ×1.5, 80% accuracy.",
  "speed-boost": "Speed rises every turn.",
};

// ---------- storage ----------
function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
export function getBuild(id) {
  return readAll()[id] || null;
}
export function setBuild(id, build) {
  const all = readAll();
  if (build) all[id] = build;
  else delete all[id];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}

// ---------- move data ----------
let moveTable = null;
export async function loadMoveTable() {
  if (!moveTable) {
    const res = await fetch(new URL("../data/moves.json", import.meta.url));
    moveTable = res.ok ? await res.json() : {};
  }
  return moveTable;
}
export function moveFromTable(id) {
  const m = moveTable?.[id];
  if (!m) return null;
  const [name, type, power, acc, cat, priority] = m;
  return { id, name, type, power, acc, physical: cat === "P", priority };
}
const toShowdownId = (raw) => String(raw).toLowerCase().replace(/[^a-z0-9]/g, "");

const learnCache = new Map();
export async function learnableMoves(pokemonId) {
  if (learnCache.has(pokemonId)) return learnCache.get(pokemonId);
  await loadMoveTable();
  const detail = await fetchPokemonDetail(pokemonId);
  const seen = new Set();
  const list = [];
  for (const m of detail.moves || []) {
    const id = toShowdownId(m.rawName);
    if (seen.has(id)) continue;
    seen.add(id);
    const mv = moveFromTable(id);
    if (mv) list.push(mv);
  }
  list.sort((a, b) => b.power - a.power || a.name.localeCompare(b.name));
  learnCache.set(pokemonId, list);
  return list;
}

// Short label for a team card: "Lv 50 · Leftovers"
export function buildSummary(id) {
  const b = getBuild(id);
  if (!b) return "";
  const parts = [`Lv ${b.level || DEFAULT_LEVEL}`];
  if (b.item) parts.push(itemById(b.item)?.name || "");
  if (b.moves?.length) parts.push(`${b.moves.length} move${b.moves.length > 1 ? "s" : ""}`);
  return parts.filter(Boolean).join(" · ");
}

// ---------- editor sheet ----------
let sheet = null;
let state = null; // { id, p, build, learn, slot, query }

function ensureSheet() {
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.className = "tb-wrap hidden";
  sheet.innerHTML = `<div class="tb-backdrop" data-tb-close></div><section class="tb-sheet" role="dialog" aria-modal="true" aria-labelledby="tb-title"></section>`;
  document.body.appendChild(sheet);
  sheet.addEventListener("click", onClick);
  sheet.addEventListener("input", onInput);
  sheet.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeBuildEditor();
  });
  return sheet;
}

export function isBuildEditorOpen() {
  return !!sheet && !sheet.classList.contains("hidden");
}
export function closeBuildEditor() {
  if (!sheet) return;
  sheet.classList.add("hidden");
  state = null;
}

let onSavedCb = null;
export async function openBuildEditor(id, { onSaved } = {}) {
  ensureSheet();
  onSavedCb = onSaved || null;
  const saved = getBuild(id);
  state = {
    id,
    p: null,
    build: { level: DEFAULT_LEVEL, ability: null, item: null, moves: [], ...(saved || {}) },
    learn: null,
    slot: null,
    query: "",
  };
  sheet.classList.remove("hidden");
  sheet.querySelector(".tb-sheet").innerHTML = `<div class="tb-loading">Loading…</div>`;
  try {
    state.p = await fetchPokemonSummary(id);
  } catch {
    sheet.querySelector(".tb-sheet").innerHTML = `<div class="tb-loading">Couldn't load this Pokémon.</div>`;
    return;
  }
  if (!state || state.id !== id) return;
  if (!state.build.ability) state.build.ability = state.p.abilities?.[0]?.rawName || null;
  render();
  sheet.querySelector(".tb-close")?.focus();
  learnableMoves(id)
    .then((list) => {
      if (!state || state.id !== id) return;
      state.learn = list;
      renderMoves();
    })
    .catch(() => {
      if (!state || state.id !== id) return;
      state.learn = [];
      renderMoves();
    });
}

function render() {
  const { p, build } = state;
  const abil = (p.abilities || [])
    .map((a) => {
      const on = build.ability === a.rawName;
      const fx = BATTLE_ABILITIES[a.rawName];
      return `<button type="button" class="tb-chip${on ? " on" : ""}" data-tb-ability="${escapeHtml(a.rawName)}" aria-pressed="${on}" title="${escapeHtml(fx || "No effect in the Battle Sim")}">
        ${escapeHtml(a.name)}${a.isHidden ? ` <small>Hidden</small>` : ""}${fx ? ` <i class="fa-solid fa-bolt" aria-hidden="true"></i>` : ""}
      </button>`;
    })
    .join("");
  const items = ITEMS.map((it) => {
    const on = build.item === it.id;
    return `<button type="button" class="tb-item${on ? " on" : ""}" data-tb-item="${it.id}" aria-pressed="${on}" title="${escapeHtml(`${it.name}: ${it.text}`)}">
      <img src="${itemSprite(it.id)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" />
      <span>${escapeHtml(it.name)}</span>
    </button>`;
  }).join("");
  const abilityText = BATTLE_ABILITIES[build.ability] || "No effect in the Battle Sim.";
  const item = itemById(build.item);
  sheet.querySelector(".tb-sheet").innerHTML = `
    <header class="tb-head">
      <img src="https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${p.id}.png" alt="" class="tb-sprite" />
      <div><span class="tb-kicker">Battle build</span><h3 id="tb-title">${escapeHtml(p.name)}</h3>
        <span class="tb-types">${(p.types || []).map((t) => `<span class="bs-t type-${t}">${typeIcon(t)}</span>`).join("")}</span></div>
      <button type="button" class="tb-close" data-tb-close aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
    </header>
    <div class="tb-body">
      <section class="tb-sec">
        <div class="tb-row"><h4>Level</h4><output class="tb-lv" data-tb-lvout>${build.level}</output></div>
        <input type="range" min="1" max="100" value="${build.level}" data-tb-level aria-label="Level" />
      </section>
      <section class="tb-sec">
        <h4>Ability</h4>
        <div class="tb-chips">${abil || `<span class="tb-muted">No ability data.</span>`}</div>
        <p class="tb-note" data-tb-abnote>${escapeHtml(abilityText)}</p>
      </section>
      <section class="tb-sec">
        <div class="tb-row"><h4>Held item</h4>${build.item ? `<button type="button" class="tb-link" data-tb-item="">Remove</button>` : ""}</div>
        <p class="tb-note">${item ? escapeHtml(`${item.name}: ${item.text}`) : "None."}</p>
        <div class="tb-items">${items}</div>
      </section>
      <section class="tb-sec">
        <div class="tb-row"><h4>Moves</h4><button type="button" class="tb-link" data-tb-automoves>Auto</button></div>
        <div class="tb-moves" data-tb-moves></div>
        <div class="tb-picker" data-tb-picker hidden></div>
      </section>
    </div>
    <footer class="tb-foot">
      <button type="button" class="tb-btn" data-tb-reset>Reset</button>
      <button type="button" class="tb-btn tb-btn-primary" data-tb-save>Save</button>
    </footer>`;
  renderMoves();
}

function moveRow(m) {
  return `<span class="tb-mv-name">${escapeHtml(m.name)}</span>
    <span class="tb-mv-meta">${typeIcon(m.type)} ${m.physical ? "Phys" : "Spec"} · ${m.power}${m.priority > 0 ? " · +" + m.priority : ""}</span>`;
}

function renderMoves() {
  const box = sheet?.querySelector("[data-tb-moves]");
  if (!box || !state) return;
  const chosen = state.build.moves.map((id) => moveFromTable(id)).filter(Boolean);
  const cells = [];
  for (let i = 0; i < 4; i++) {
    const m = chosen[i];
    cells.push(
      m
        ? `<button type="button" class="tb-move type-${m.type}${state.slot === i ? " picking" : ""}" data-tb-slot="${i}">${moveRow(m)}<i class="fa-solid fa-xmark tb-mv-x" data-tb-unmove="${i}" aria-label="Remove ${escapeHtml(m.name)}"></i></button>`
        : `<button type="button" class="tb-move empty${state.slot === i ? " picking" : ""}" data-tb-slot="${i}"><i class="fa-solid fa-plus" aria-hidden="true"></i> ${state.learn ? "Add move" : "Loading moves…"}</button>`
    );
  }
  box.innerHTML = cells.join("");
  const note = chosen.length ? "" : `<p class="tb-note">No moves picked: the Battle Sim chooses four for you.</p>`;
  const old = sheet.querySelector(".tb-moves-note");
  if (old) old.remove();
  if (note) box.insertAdjacentHTML("afterend", `<div class="tb-moves-note">${note}</div>`);
  renderPicker();
}

function renderPicker() {
  const box = sheet?.querySelector("[data-tb-picker]");
  if (!box || !state) return;
  if (state.slot == null || !state.learn) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const q = state.query.trim().toLowerCase();
  const taken = new Set(state.build.moves);
  const list = state.learn.filter((m) => !taken.has(m.id) && (!q || m.name.toLowerCase().includes(q) || m.type.includes(q))).slice(0, 60);
  const listEl = box.querySelector(".tb-pick-list");
  const html = list.length
    ? list.map((m) => `<button type="button" class="tb-pick type-${m.type}" data-tb-pick="${m.id}">${moveRow(m)}</button>`).join("")
    : `<p class="tb-note">${state.learn.length ? "No moves match." : "No damaging moves found for this Pokémon."}</p>`;
  if (listEl) {
    listEl.innerHTML = html;
    return;
  }
  box.innerHTML = `<input type="search" class="tb-search" data-tb-query placeholder="Search ${state.learn.length} moves by name or type" value="${escapeHtml(state.query)}" aria-label="Search moves" />
    <div class="tb-pick-list">${html}</div>`;
  box.querySelector(".tb-search")?.focus({ preventScroll: true });
}

function onInput(e) {
  if (!state) return;
  if (e.target.matches("[data-tb-level]")) {
    state.build.level = Number(e.target.value);
    const out = sheet.querySelector("[data-tb-lvout]");
    if (out) out.textContent = state.build.level;
  } else if (e.target.matches("[data-tb-query]")) {
    state.query = e.target.value;
    renderPicker();
  }
}

function onClick(e) {
  if (!state && !e.target.closest("[data-tb-close]")) return;
  const t = e.target;
  if (t.closest("[data-tb-close]")) return closeBuildEditor();
  const ab = t.closest("[data-tb-ability]");
  if (ab) {
    state.build.ability = ab.dataset.tbAbility;
    return render();
  }
  const it = t.closest("[data-tb-item]");
  if (it) {
    const id = it.dataset.tbItem || null;
    state.build.item = state.build.item === id ? null : id;
    return render();
  }
  const un = t.closest("[data-tb-unmove]");
  if (un) {
    e.stopPropagation();
    state.build.moves.splice(Number(un.dataset.tbUnmove), 1);
    state.slot = null;
    const picker = sheet.querySelector("[data-tb-picker]");
    if (picker) picker.innerHTML = "";
    return renderMoves();
  }
  const slot = t.closest("[data-tb-slot]");
  if (slot) {
    const i = Number(slot.dataset.tbSlot);
    state.slot = state.slot === i ? null : Math.min(i, state.build.moves.length);
    state.query = "";
    const picker = sheet.querySelector("[data-tb-picker]");
    if (picker) picker.innerHTML = "";
    return renderMoves();
  }
  const pick = t.closest("[data-tb-pick]");
  if (pick && state.slot != null) {
    const moves = state.build.moves;
    if (state.slot < moves.length) moves[state.slot] = pick.dataset.tbPick;
    else if (moves.length < 4) moves.push(pick.dataset.tbPick);
    state.slot = moves.length < 4 ? moves.length : null;
    state.query = "";
    const picker = sheet.querySelector("[data-tb-picker]");
    if (picker) picker.innerHTML = "";
    return renderMoves();
  }
  if (t.closest("[data-tb-automoves]")) {
    state.build.moves = [];
    state.slot = null;
    return renderMoves();
  }
  if (t.closest("[data-tb-reset]")) {
    state.build = { level: DEFAULT_LEVEL, ability: state.p.abilities?.[0]?.rawName || null, item: null, moves: [] };
    state.slot = null;
    return render();
  }
  if (t.closest("[data-tb-save]")) {
    setBuild(state.id, { ...state.build, moves: [...state.build.moves] });
    const id = state.id;
    closeBuildEditor();
    onSavedCb?.(id);
  }
}

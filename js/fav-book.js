// ==========================================
// FAVORITES SCRAPBOOK
// Tags (your own groups), a short note per Pokémon, side-by-side compare,
// a big-art gallery with a shiny switch and a daily "favorite of the day".
// Everything lives in localStorage under one key.
// ==========================================

import { fixSpriteUrl, buildSpriteFallbacks, typeEffectiveness, ALL_TYPES } from "./api.js";
import { escapeHtml, thumbImage } from "./utils.js";
import { typeBadge, typeIcon } from "./icons.js";

const META_KEY = "pokedex_fav_meta";
const TAG_COLORS = ["#ef5350", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b"];
const MAX_COMPARE = 3;
const STAT_ROWS = [["hp", "HP"], ["attack", "Attack"], ["defense", "Defense"], ["spAtk", "Sp. Atk"], ["spDef", "Sp. Def"], ["speed", "Speed"]];

function loadMeta() {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) || "null");
    if (m && Array.isArray(m.tags) && m.items) return { view: "cards", shiny: false, ...m };
  } catch {}
  return {
    tags: [
      { id: "t1", name: "Shiny hunt", color: TAG_COLORS[1] },
      { id: "t2", name: "Cutest", color: TAG_COLORS[5] },
      { id: "t3", name: "Next run", color: TAG_COLORS[3] },
    ],
    items: {},
    view: "cards",
    shiny: false,
  };
}
const meta = loadMeta();
const saveMeta = () => {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {}
};
const itemOf = (id) => meta.items[id] || { tags: [], note: "" };
function setItem(id, item) {
  if (!item.tags.length && !item.note) delete meta.items[id];
  else meta.items[id] = item;
  saveMeta();
}

const state = {
  list: [],
  activeTag: null,
  compareMode: false,
  selected: new Set(),
  editingId: null,
};

let els = {};
let opts = {};

function artFor(p, size = 220) {
  const raw = meta.shiny ? p.shinyArtwork || p.officialArtwork : p.officialArtwork || p.image;
  return thumbImage(fixSpriteUrl(raw), size, buildSpriteFallbacks(p, "artwork", p.rawName));
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function favoriteOfTheDay() {
  if (!state.list.length) return null;
  const sorted = [...state.list].sort((a, b) => a.id - b.id);
  return sorted[hashStr(todayKey()) % sorted.length];
}

function tagById(id) {
  return meta.tags.find((t) => t.id === id);
}

// ---------- render ----------
function renderToolbar() {
  const chips = [
    `<button type="button" class="fb-chip ${state.activeTag ? "" : "on"}" data-fb-tag="">All <small>${state.list.length}</small></button>`,
    ...meta.tags.map((t) => {
      const n = state.list.filter((p) => itemOf(p.id).tags.includes(t.id)).length;
      const on = state.activeTag === t.id;
      return `<span class="fb-chip-wrap ${on ? "on" : ""}" style="--tag:${t.color}">
        <button type="button" class="fb-chip ${on ? "on" : ""}" data-fb-tag="${t.id}"><i class="fb-dot"></i>${escapeHtml(t.name)} <small>${n}</small></button>
        ${on ? `<button type="button" class="fb-chip-del" data-fb-del-tag="${t.id}" aria-label="Delete tag ${escapeHtml(t.name)}" title="Delete tag">&times;</button>` : ""}
      </span>`;
    }),
    `<button type="button" class="fb-chip fb-chip-add" data-fb-new-tag aria-label="New tag"><i class="fa-solid fa-plus" aria-hidden="true"></i> Tag</button>`,
  ].join("");

  els.toolbar.innerHTML = `
    <div class="fb-chips">${chips}</div>
    <div class="fb-tools">
      <div class="fb-seg" role="group" aria-label="View">
        <button type="button" class="${meta.view === "cards" ? "on" : ""}" data-fb-view="cards" aria-pressed="${meta.view === "cards"}" title="Cards"><i class="fa-solid fa-table-cells-large" aria-hidden="true"></i><span class="sr-only">Cards</span></button>
        <button type="button" class="${meta.view === "gallery" ? "on" : ""}" data-fb-view="gallery" aria-pressed="${meta.view === "gallery"}" title="Gallery"><i class="fa-solid fa-image" aria-hidden="true"></i><span class="sr-only">Gallery</span></button>
      </div>
      <button type="button" class="fb-tool ${meta.shiny ? "on" : ""}" data-fb-shiny aria-pressed="${meta.shiny}" title="Shiny colors"><i class="fa-solid fa-star" aria-hidden="true"></i> Shiny</button>
      <button type="button" class="fb-tool ${state.compareMode ? "on" : ""}" data-fb-compare-mode aria-pressed="${state.compareMode}" title="Compare"><i class="fa-solid fa-code-compare" aria-hidden="true"></i> Compare</button>
    </div>`;
}

function renderFotd() {
  const p = favoriteOfTheDay();
  if (!p || state.compareMode) {
    els.fotd.innerHTML = "";
    return;
  }
  const { src, fallbacks } = artFor(p, 300);
  const note = itemOf(p.id).note;
  els.fotd.innerHTML = `
    <article class="fb-fotd">
      <div class="fb-fotd-art"><img src="${src}" data-fallbacks="${escapeHtml(fallbacks)}" alt="${escapeHtml(p.name)}" decoding="async" /></div>
      <div class="fb-fotd-body">
        <span class="fb-kicker"><i class="fa-solid fa-sun" aria-hidden="true"></i> Favorite of the day</span>
        <h3>${escapeHtml(p.name)} <small>#${String(p.id).padStart(4, "0")}</small></h3>
        <div class="fb-fotd-types">${(p.types || []).map((t) => typeBadge(t)).join("")}</div>
        <p class="fb-fotd-text">${escapeHtml(note || p.description || "")}</p>
        <div class="fb-fotd-actions">
          <button type="button" class="tp-btn tp-btn-primary" data-fb-speak="${p.id}"><i class="fa-solid fa-volume-high" aria-hidden="true"></i> Hear entry</button>
          <button type="button" class="tp-btn" data-fb-open="${p.id}">Open</button>
        </div>
      </div>
    </article>`;
}

function cardHtml(p) {
  const it = itemOf(p.id);
  const { src, fallbacks } = artFor(p, meta.view === "gallery" ? 320 : 200);
  const sel = state.selected.has(p.id);
  const dots = it.tags
    .map(tagById)
    .filter(Boolean)
    .map((t) => `<i class="fb-dot" style="--tag:${t.color}" title="${escapeHtml(t.name)}"></i>`)
    .join("");
  const label = state.compareMode ? `Select ${p.name} to compare` : `Inspect ${p.name}`;

  if (meta.view === "gallery") {
    return `<div class="fb-g-card ${sel ? "selected" : ""}" data-id="${p.id}" tabindex="0" role="button" aria-label="${escapeHtml(label)}" ${state.compareMode ? `aria-pressed="${sel}"` : ""}>
      ${state.compareMode ? `<span class="fb-check" aria-hidden="true"><i class="fa-solid fa-check"></i></span>` : ""}
      <img src="${src}" data-fallbacks="${escapeHtml(fallbacks)}" alt="" loading="lazy" decoding="async" />
      <span class="fb-g-name">${escapeHtml(p.name)}</span>
      ${dots ? `<span class="fb-dots">${dots}</span>` : ""}
    </div>`;
  }
  return `<div class="fav-compact-card fb-card ${sel ? "selected" : ""}" data-id="${p.id}" tabindex="0" role="button" aria-label="${escapeHtml(label)}" ${state.compareMode ? `aria-pressed="${sel}"` : ""}>
    ${state.compareMode
      ? `<span class="fb-check" aria-hidden="true"><i class="fa-solid fa-check"></i></span>`
      : `<button type="button" class="fav-unfavorite-btn" data-fb-unfav="${p.id}" title="Unfavorite" aria-label="Remove ${escapeHtml(p.name)} from favorites"><i class="fa-solid fa-xmark"></i></button>
         <button type="button" class="fb-edit-btn" data-fb-edit="${p.id}" title="Tags and note" aria-label="Tags and note for ${escapeHtml(p.name)}"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>`}
    <img src="${src}" data-fallbacks="${escapeHtml(fallbacks)}" alt="${escapeHtml(p.name)}" class="fav-compact-img" loading="lazy" decoding="async" />
    <span class="fav-compact-id">#${String(p.id).padStart(3, "0")}</span>
    <h4 class="fav-compact-name">${escapeHtml(p.name)}</h4>
    <div class="fav-compact-types">${(p.types || []).map((t) => typeBadge(t)).join("")}</div>
    ${dots ? `<span class="fb-dots">${dots}</span>` : ""}
    ${it.note ? `<p class="fb-note-line">${escapeHtml(it.note)}</p>` : ""}
  </div>`;
}

function renderGrid() {
  const list = state.activeTag ? state.list.filter((p) => itemOf(p.id).tags.includes(state.activeTag)) : state.list;
  els.grid.classList.toggle("fb-gallery", meta.view === "gallery");
  els.grid.classList.toggle("fb-comparing", state.compareMode);
  if (!state.list.length) {
    els.grid.innerHTML = `<div class="modal-empty-state">No favorite Pokémon recorded yet.</div>`;
  } else if (!list.length) {
    els.grid.innerHTML = `<div class="modal-empty-state">Nothing tagged here yet. Tap the pen on a card to tag it.</div>`;
  } else {
    els.grid.innerHTML = list.map(cardHtml).join("");
  }
  renderCompareBar();
}

function renderCompareBar() {
  const n = state.selected.size;
  els.compareBar.classList.toggle("hidden", !state.compareMode);
  els.compareBar.innerHTML = `
    <span>${n ? `${n} of ${MAX_COMPARE} picked` : `Pick 2–${MAX_COMPARE} Pokémon`}</span>
    <button type="button" class="tp-btn" data-fb-compare-cancel>Cancel</button>
    <button type="button" class="tp-btn tp-btn-primary" data-fb-compare-go ${n < 2 ? "disabled" : ""}>Compare</button>`;
}

function renderAll() {
  renderToolbar();
  renderFotd();
  renderGrid();
}

// ---------- editor ----------
function openEditor(id) {
  const p = state.list.find((x) => x.id === id);
  if (!p) return;
  state.editingId = id;
  const it = itemOf(id);
  els.editor.querySelector(".fb-ed-title").innerHTML = `<img src="https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${p.id}.png" alt="" /> ${escapeHtml(p.name)}`;
  els.editor.querySelector(".fb-ed-tags").innerHTML = meta.tags
    .map((t) => `<button type="button" class="fb-chip ${it.tags.includes(t.id) ? "on" : ""}" style="--tag:${t.color}" data-fb-ed-tag="${t.id}" aria-pressed="${it.tags.includes(t.id)}"><i class="fb-dot"></i>${escapeHtml(t.name)}</button>`)
    .join("");
  els.editor.querySelector("#fav-note-input").value = it.note || "";
  els.editor.classList.remove("hidden");
}
function closeEditor() {
  els.editor.classList.add("hidden");
  state.editingId = null;
}
function saveEditor() {
  const id = state.editingId;
  if (id == null) return;
  const tags = [...els.editor.querySelectorAll("[data-fb-ed-tag].on")].map((b) => b.dataset.fbEdTag);
  const note = els.editor.querySelector("#fav-note-input").value.trim().slice(0, 140);
  setItem(id, { tags, note });
  closeEditor();
  renderAll();
}

function addTag(name) {
  const clean = String(name || "").trim().slice(0, 18);
  if (!clean) return null;
  const existing = meta.tags.find((t) => t.name.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  const tag = { id: `t${Date.now().toString(36)}`, name: clean, color: TAG_COLORS[meta.tags.length % TAG_COLORS.length] };
  meta.tags.push(tag);
  saveMeta();
  return tag;
}

// ---------- compare ----------
function openCompare() {
  const mons = [...state.selected].map((id) => state.list.find((p) => p.id === id)).filter(Boolean);
  if (mons.length < 2) return;
  const best = Object.fromEntries(STAT_ROWS.map(([k]) => [k, Math.max(...mons.map((p) => p.stats?.[k] || 0))]));
  const bst = (p) => Object.values(p.stats || {}).reduce((a, b) => a + b, 0);
  const bestBst = Math.max(...mons.map(bst));
  const cols = mons
    .map((p) => {
      const { src, fallbacks } = artFor(p, 200);
      const weak = ALL_TYPES.map((t) => [t, typeEffectiveness(t, p.types || [])]).filter(([, m]) => m > 1);
      const stats = STAT_ROWS.map(([k, label]) => {
        const v = p.stats?.[k] || 0;
        return `<div class="fb-cmp-stat ${v === best[k] ? "best" : ""}"><span>${label}</span><div class="tp-bar"><i style="width:${Math.min(100, (v / 180) * 100)}%"></i></div><b>${v}</b></div>`;
      }).join("");
      return `<div class="fb-cmp-col">
        <img class="fb-cmp-art" src="${src}" data-fallbacks="${escapeHtml(fallbacks)}" alt="" decoding="async" />
        <h4>${escapeHtml(p.name)}</h4>
        <div class="fb-cmp-types">${(p.types || []).map((t) => typeBadge(t)).join("")}</div>
        ${stats}
        <div class="fb-cmp-stat fb-cmp-bst ${bst(p) === bestBst ? "best" : ""}"><span>Total</span><b>${bst(p)}</b></div>
        <div class="fb-cmp-weak"><span>Weak to</span><div>${weak.map(([t, m]) => `<span class="tp-off type-${t}" title="${t} ${m}×">${typeIcon(t)}${m >= 4 ? "<em>4×</em>" : ""}</span>`).join("") || "<small>Nothing</small>"}</div></div>
      </div>`;
    })
    .join("");
  els.compare.querySelector(".fb-cmp-grid").innerHTML = cols;
  els.compare.querySelector(".fb-cmp-grid").style.setProperty("--cols", mons.length);
  els.compare.classList.remove("hidden");
}
function closeCompare() {
  els.compare.classList.add("hidden");
}

// ---------- events ----------
function onScreenClick(e) {
  const t = e.target;
  const tagChip = t.closest("[data-fb-tag]");
  if (tagChip) {
    state.activeTag = tagChip.dataset.fbTag || null;
    renderToolbar();
    renderGrid();
    return;
  }
  const delTag = t.closest("[data-fb-del-tag]");
  if (delTag) {
    const tag = tagById(delTag.dataset.fbDelTag);
    if (tag && window.confirm(`Delete the "${tag.name}" tag? Your favorites stay.`)) {
      meta.tags = meta.tags.filter((x) => x.id !== tag.id);
      Object.keys(meta.items).forEach((id) => {
        const it = meta.items[id];
        setItem(id, { ...it, tags: it.tags.filter((x) => x !== tag.id) });
      });
      saveMeta();
      state.activeTag = null;
      renderAll();
    }
    return;
  }
  if (t.closest("[data-fb-new-tag]")) {
    const name = window.prompt("Name your new tag");
    if (addTag(name)) renderToolbar();
    return;
  }
  const view = t.closest("[data-fb-view]");
  if (view) {
    meta.view = view.dataset.fbView;
    saveMeta();
    renderToolbar();
    renderGrid();
    return;
  }
  if (t.closest("[data-fb-shiny]")) {
    meta.shiny = !meta.shiny;
    saveMeta();
    renderAll();
    return;
  }
  if (t.closest("[data-fb-compare-mode]")) {
    state.compareMode = !state.compareMode;
    state.selected.clear();
    renderAll();
    return;
  }
  if (t.closest("[data-fb-compare-cancel]")) {
    state.compareMode = false;
    state.selected.clear();
    renderAll();
    return;
  }
  if (t.closest("[data-fb-compare-go]")) {
    openCompare();
    return;
  }
  const speak = t.closest("[data-fb-speak]");
  if (speak) {
    const p = state.list.find((x) => x.id === Number(speak.dataset.fbSpeak));
    if (p) opts.speak?.(p, speak);
    return;
  }
  const open = t.closest("[data-fb-open]");
  if (open) {
    opts.openPokemon?.(Number(open.dataset.fbOpen));
    return;
  }
  const unfav = t.closest("[data-fb-unfav]");
  if (unfav) {
    e.stopPropagation();
    const id = Number(unfav.dataset.fbUnfav);
    opts.unfavorite?.(id);
    return;
  }
  const edit = t.closest("[data-fb-edit]");
  if (edit) {
    e.stopPropagation();
    openEditor(Number(edit.dataset.fbEdit));
    return;
  }
  const card = t.closest(".fb-card[data-id], .fb-g-card[data-id]");
  if (card) {
    const id = Number(card.dataset.id);
    if (state.compareMode) {
      if (state.selected.has(id)) state.selected.delete(id);
      else if (state.selected.size < MAX_COMPARE) state.selected.add(id);
      else opts.toast?.(`Pick up to ${MAX_COMPARE}`);
      renderGrid();
    } else {
      opts.openPokemon?.(id);
    }
  }
}

function onEditorClick(e) {
  if (e.target === els.editor || e.target.closest("[data-fb-ed-close]")) return closeEditor();
  const chip = e.target.closest("[data-fb-ed-tag]");
  if (chip) {
    chip.classList.toggle("on");
    chip.setAttribute("aria-pressed", chip.classList.contains("on"));
    return;
  }
  if (e.target.closest("[data-fb-ed-add]")) {
    const input = els.editor.querySelector("#fav-new-tag-input");
    const tag = addTag(input.value);
    if (!tag) return;
    input.value = "";
    const on = new Set([...els.editor.querySelectorAll("[data-fb-ed-tag].on")].map((b) => b.dataset.fbEdTag));
    on.add(tag.id);
    const note = els.editor.querySelector("#fav-note-input").value;
    setItem(state.editingId, { tags: [...on], note: itemOf(state.editingId).note });
    openEditor(state.editingId);
    els.editor.querySelector("#fav-note-input").value = note;
    renderToolbar();
    return;
  }
  if (e.target.closest("[data-fb-ed-save]")) saveEditor();
}

export function initFavBook({ toolbar, fotd, grid, compareBar, editor, compare, openPokemon, unfavorite, speak, toast }) {
  els = { toolbar, fotd, grid, compareBar, editor, compare };
  opts = { openPokemon, unfavorite, speak, toast };
  const screen = grid.closest(".modal-card") || grid.parentElement;
  screen.addEventListener("click", onScreenClick);
  screen.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".fb-card[data-id], .fb-g-card[data-id]")) {
      e.preventDefault();
      e.target.click();
    }
  });
  editor.addEventListener("click", onEditorClick);
  editor.querySelector("#fav-new-tag-input")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      editor.querySelector("[data-fb-ed-add]")?.click();
    }
  });
  compare.addEventListener("click", (e) => {
    if (e.target === compare || e.target.closest("[data-fb-cmp-close]")) closeCompare();
  });
  return {
    render(list) {
      state.list = list;
      const ids = new Set(list.map((p) => p.id));
      state.selected.forEach((id) => !ids.has(id) && state.selected.delete(id));
      renderAll();
    },
    empty() {
      state.list = [];
      state.compareMode = false;
      state.selected.clear();
      renderAll();
    },
    // Escape / back: close the topmost sheet first. Returns true if it did.
    dismiss() {
      if (!compare.classList.contains("hidden")) { closeCompare(); return true; }
      if (!editor.classList.contains("hidden")) { closeEditor(); return true; }
      if (state.compareMode) { state.compareMode = false; state.selected.clear(); renderAll(); return true; }
      return false;
    },
    reset() {
      closeCompare();
      closeEditor();
      state.compareMode = false;
      state.selected.clear();
    },
  };
}

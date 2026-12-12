// ==========================================
// TEAM: ADD POKÉMON PICKER
// Search any Pokémon and add it to the team without leaving the Team tab.
// ==========================================

import { fetchFullPokedexDirectory, normalizeSearchString, MAX_POKEMON_ID } from "./api.js";
import { getTeamIds } from "./team.js";
import { escapeHtml } from "./utils.js";

const SPRITES = "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon";
const SUGGESTED = [25, 6, 448, 445, 149, 248, 94, 130, 282, 658, 887, 1000];

let directory = null;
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

export function initTeamAdd({ host, addToTeam, onAdded, toast }) {
  if (!host) return { open() {} };
  const sheet = document.createElement("div");
  sheet.className = "ta-sheet hidden";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-label", "Add Pokémon to team");
  sheet.innerHTML = `
    <div class="ta-panel">
      <div class="ta-head">
        <strong>Add Pokémon <span class="ta-count"></span></strong>
        <button type="button" class="ta-close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
      <label class="ta-search">
        <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        <input type="search" placeholder="Search any Pokémon or #" autocomplete="off" spellcheck="false" aria-label="Search any Pokémon" />
      </label>
      <div class="ta-list"><p class="ta-hint">Loading Pokémon…</p></div>
    </div>`;
  host.appendChild(sheet);

  const input = sheet.querySelector("input");
  const list = sheet.querySelector(".ta-list");
  const count = sheet.querySelector(".ta-count");

  const card = (id) => {
    const inTeam = getTeamIds().includes(id);
    return `<button type="button" class="ta-pick${inTeam ? " in-team" : ""}" data-ta-id="${id}" ${inTeam ? "disabled" : ""} aria-label="Add ${escapeHtml(nameOf(id))}">
      <img src="${SPRITES}/${id}.png" alt="" loading="lazy" decoding="async" />
      <span class="ta-name">${escapeHtml(nameOf(id))}</span>
      <span class="ta-num">${inTeam ? "In team" : `#${String(id).padStart(4, "0")}`}</span>
    </button>`;
  };

  function render() {
    const size = getTeamIds().length;
    count.textContent = `(${size}/6)`;
    const q = normalizeSearchString(input.value);
    if (!q) {
      list.innerHTML = `<p class="ta-sec">Suggestions</p><div class="ta-grid">${SUGGESTED.map(card).join("")}</div>`;
      return;
    }
    const num = /^\d+$/.test(q) ? Number(q) : null;
    const hits = (directory || [])
      .filter((d) => (num ? String(d.id).startsWith(String(num)) : d.key.includes(q)))
      .sort((x, y) => (num ? (x.id === num ? -1 : y.id === num ? 1 : x.id - y.id) : y.key.startsWith(q) - x.key.startsWith(q) || x.id - y.id))
      .slice(0, 36);
    list.innerHTML = hits.length
      ? `<div class="ta-grid">${hits.map((d) => card(d.id)).join("")}</div>`
      : `<p class="ta-hint">No Pokémon called “${escapeHtml(input.value.trim())}”.</p>`;
  }

  const close = () => sheet.classList.add("hidden");
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet || e.target.closest(".ta-close")) return close();
    const pick = e.target.closest("[data-ta-id]");
    if (!pick || pick.disabled) return;
    const id = Number(pick.dataset.taId);
    const res = addToTeam({ id, name: nameOf(id) });
    toast?.(res.message);
    if (!res.success) return;
    onAdded?.();
    if (getTeamIds().length >= 6) close();
    else render();
  });
  input.addEventListener("input", render);
  sheet.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); close(); }
  });

  return {
    async open() {
      if (getTeamIds().length >= 6) {
        toast?.("Your team is full! (Max 6 Pokémon)");
        return;
      }
      input.value = "";
      sheet.classList.remove("hidden");
      input.focus();
      await loadDirectory();
      render();
    },
    close,
  };
}

// ==========================================
// TEAM PLANNER
// Type chart, coverage gaps with suggested fixes, team stats and roles,
// saved teams and a shareable team card / code.
// Pure DOM + data already in the summaries: no extra API calls except the
// suggestion sprites.
// ==========================================

import { ALL_TYPES, typeEffectiveness } from "./api.js";
import { getTeamIds, setTeamIds } from "./team.js";
import { escapeHtml } from "./utils.js";
import { typeIcon } from "./icons.js";

export const TYPE_COLORS = {
  normal: "#aaaa99", fire: "#ff4422", water: "#3399ff", electric: "#ffcc33", grass: "#77cc55",
  ice: "#66ccff", fighting: "#bb5544", poison: "#aa5599", ground: "#ddbb55", flying: "#8899ff",
  psychic: "#ff5599", bug: "#aabb22", rock: "#bbaa66", ghost: "#6666bb", dragon: "#7766ee",
  dark: "#775544", steel: "#aaaabb", fairy: "#ee99ee",
};
const DARK_TEXT_TYPES = new Set(["electric", "ice", "ground", "bug", "steel", "fairy", "normal"]);

const SPRITE = (id) => `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${id}.png`;
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

// Well-known fully evolved Pokémon the planner can suggest to fill gaps
export const SUGGESTION_POOL = [
  [6, "Charizard", ["fire", "flying"]], [9, "Blastoise", ["water"]], [3, "Venusaur", ["grass", "poison"]],
  [36, "Clefable", ["fairy"]], [62, "Poliwrath", ["water", "fighting"]], [65, "Alakazam", ["psychic"]],
  [68, "Machamp", ["fighting"]], [76, "Golem", ["rock", "ground"]], [94, "Gengar", ["ghost", "poison"]],
  [130, "Gyarados", ["water", "flying"]], [131, "Lapras", ["water", "ice"]], [134, "Vaporeon", ["water"]],
  [135, "Jolteon", ["electric"]], [143, "Snorlax", ["normal"]], [145, "Zapdos", ["electric", "flying"]],
  [149, "Dragonite", ["dragon", "flying"]], [196, "Espeon", ["psychic"]], [197, "Umbreon", ["dark"]],
  [205, "Forretress", ["bug", "steel"]], [208, "Steelix", ["steel", "ground"]], [212, "Scizor", ["bug", "steel"]],
  [214, "Heracross", ["bug", "fighting"]], [227, "Skarmory", ["steel", "flying"]], [242, "Blissey", ["normal"]],
  [248, "Tyranitar", ["rock", "dark"]], [254, "Sceptile", ["grass"]], [257, "Blaziken", ["fire", "fighting"]],
  [260, "Swampert", ["water", "ground"]], [282, "Gardevoir", ["psychic", "fairy"]], [306, "Aggron", ["steel", "rock"]],
  [330, "Flygon", ["ground", "dragon"]], [373, "Salamence", ["dragon", "flying"]], [376, "Metagross", ["steel", "psychic"]],
  [392, "Infernape", ["fire", "fighting"]], [407, "Roserade", ["grass", "poison"]], [423, "Gastrodon", ["water", "ground"]],
  [445, "Garchomp", ["dragon", "ground"]], [448, "Lucario", ["fighting", "steel"]], [450, "Hippowdon", ["ground"]],
  [461, "Weavile", ["dark", "ice"]], [462, "Magnezone", ["electric", "steel"]], [464, "Rhyperior", ["ground", "rock"]],
  [466, "Electivire", ["electric"]], [467, "Magmortar", ["fire"]], [468, "Togekiss", ["fairy", "flying"]],
  [473, "Mamoswine", ["ice", "ground"]], [478, "Froslass", ["ice", "ghost"]], [479, "Rotom", ["electric", "ghost"]],
  [530, "Excadrill", ["ground", "steel"]], [571, "Zoroark", ["dark"]], [596, "Galvantula", ["bug", "electric"]],
  [609, "Chandelure", ["ghost", "fire"]], [635, "Hydreigon", ["dark", "dragon"]], [637, "Volcarona", ["bug", "fire"]],
  [700, "Sylveon", ["fairy"]], [706, "Goodra", ["dragon"]], [715, "Noivern", ["flying", "dragon"]],
  [724, "Decidueye", ["grass", "ghost"]], [727, "Incineroar", ["fire", "dark"]], [730, "Primarina", ["water", "fairy"]],
  [745, "Lycanroc", ["rock"]], [748, "Toxapex", ["poison", "water"]], [763, "Tsareena", ["grass"]],
  [784, "Kommo-o", ["dragon", "fighting"]], [812, "Rillaboom", ["grass"]], [823, "Corviknight", ["flying", "steel"]],
  [858, "Hatterene", ["psychic", "fairy"]], [887, "Dragapult", ["dragon", "ghost"]], [908, "Meowscarada", ["grass", "dark"]],
  [911, "Skeledirge", ["fire", "ghost"]], [914, "Quaquaval", ["water", "fighting"]], [959, "Tinkaton", ["fairy", "steel"]],
  [970, "Glimmora", ["rock", "poison"]], [981, "Farigiraf", ["normal", "psychic"]], [983, "Kingambit", ["dark", "steel"]],
  [1000, "Gholdengo", ["steel", "ghost"]],
].map(([id, name, types]) => ({ id, name, types }));

// ---------- analysis ----------
export function analyzeTeam(team) {
  const rows = ALL_TYPES.map((type) => {
    const mults = team.map((p) => typeEffectiveness(type, p.types || []));
    const weak = mults.filter((m) => m > 1).length;
    const resist = mults.filter((m) => m < 1).length;
    const immune = mults.filter((m) => m === 0).length;
    return { type, mults, weak, resist, immune };
  });
  // Offense: does any member's own type hit this type super-effectively?
  const stab = [...new Set(team.flatMap((p) => p.types || []))];
  const offense = ALL_TYPES.map((type) => ({
    type,
    hitBy: stab.filter((s) => typeEffectiveness(s, [type]) > 1),
  }));
  const threats = rows
    .filter((r) => r.weak >= 3 || (r.weak >= 2 && r.resist === 0))
    .sort((a, b) => b.weak - b.resist - (a.weak - a.resist));
  const holes = offense.filter((o) => o.hitBy.length === 0).map((o) => o.type);
  return { rows, offense, threats, holes };
}

export function roleOf(p) {
  const s = p.stats || {};
  const hp = s.hp || 0, atk = s.attack || 0, def = s.defense || 0;
  const spa = s.spAtk || 0, spd = s.spDef || 0, spe = s.speed || 0;
  const offense = Math.max(atk, spa);
  const bulk = hp + def + spd;
  if (spe >= 95 && offense >= 95) return { label: "Fast sweeper", tone: "fast" };
  if (bulk >= 300 && offense < 100) return { label: "Wall", tone: "wall" };
  if (hp >= 95 && offense >= 95) return { label: "Tank", tone: "tank" };
  if (offense < 80) return { label: "Support", tone: "support" };
  if (Math.abs(atk - spa) <= 15) return { label: "Mixed attacker", tone: "mixed" };
  return atk > spa ? { label: "Physical attacker", tone: "phys" } : { label: "Special attacker", tone: "spec" };
}

function suggestFixes(team, analysis) {
  const threatTypes = analysis.threats.slice(0, 4).map((t) => t.type);
  const holes = analysis.holes;
  if (!threatTypes.length && !holes.length) return [];
  const have = new Set(team.map((p) => p.speciesId || p.id));
  return SUGGESTION_POOL.filter((c) => !have.has(c.id))
    .map((c) => {
      let score = 0;
      const reasons = [];
      threatTypes.forEach((t) => {
        const m = typeEffectiveness(t, c.types);
        if (m === 0) { score += 3; reasons.push(`Immune to ${cap(t)}`); }
        else if (m < 1) { score += 2; reasons.push(`Resists ${cap(t)}`); }
        else if (m > 1) score -= 2;
      });
      holes.forEach((h) => {
        if (c.types.some((s) => typeEffectiveness(s, [h]) > 1)) { score += 1; reasons.push(`Hits ${cap(h)}`); }
      });
      return { ...c, score, reasons };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .slice(0, 3);
}

// ---------- rendering ----------
const MULT_LABEL = { 4: "4×", 2: "2×", 1: "", 0.5: "½", 0.25: "¼", 0: "0" };
function multClass(m) {
  if (m === 0) return "m-immune";
  if (m >= 4) return "m-4";
  if (m > 1) return "m-2";
  if (m <= 0.25) return "m-quarter";
  if (m < 1) return "m-half";
  return "m-1";
}

function typeChip(type, extra = "") {
  return `<span class="tp-type type-${type} ${extra}">${typeIcon(type)}<span>${type}</span></span>`;
}

export function renderTeamInsights(team, container, { teamFull = false } = {}) {
  if (!container) return;
  if (!team.length) {
    container.innerHTML = "";
    return;
  }
  const a = analyzeTeam(team);
  const picks = suggestFixes(team, a);

  const head = team
    .map((p) => `<th scope="col"><img src="${SPRITE(p.id)}" alt="${escapeHtml(p.name)}" title="${escapeHtml(p.name)}" loading="lazy" decoding="async" /></th>`)
    .join("");
  const body = a.rows
    .map((r) => {
      const danger = r.weak >= 3 || (r.weak >= 2 && r.resist === 0);
      const cells = r.mults.map((m) => `<td class="${multClass(m)}">${MULT_LABEL[m] ?? (m > 1 ? `${m}×` : m)}</td>`).join("");
      return `<tr class="${danger ? "tp-danger" : ""}">
        <th scope="row">${typeChip(r.type, "tp-type-sm")}</th>${cells}
        <td class="tp-sum"><span class="tp-weak" title="Weak">${r.weak || ""}</span><span class="tp-res" title="Resist or immune">${r.resist || ""}</span></td>
      </tr>`;
    })
    .join("");

  const threatNote = a.threats.length
    ? `<p class="tp-alert">${a.threats
        .slice(0, 3)
        .map((t) => `<strong>${t.weak} members</strong> weak to ${cap(t.type)}`)
        .join(" · ")}</p>`
    : `<p class="tp-ok">No big shared weakness. Nice balance.</p>`;

  const offenseChips = a.offense
    .map((o) => `<span class="tp-off ${o.hitBy.length ? "on" : "off"} type-${o.type}" title="${o.hitBy.length ? `Hit hard by your ${o.hitBy.map(cap).join(", ")} attacks` : "Nothing on your team hits this super-effectively"}">${typeIcon(o.type)}</span>`)
    .join("");

  const pickCards = picks.length
    ? picks
        .map(
          (c) => `<div class="tp-pick">
            <img src="${SPRITE(c.id)}" alt="" loading="lazy" decoding="async" />
            <div class="tp-pick-body">
              <strong>${escapeHtml(c.name)}</strong>
              <span class="tp-pick-types">${c.types.map((t) => typeChip(t, "tp-type-sm")).join("")}</span>
              <span class="tp-pick-why">${c.reasons.slice(0, 3).map(escapeHtml).join(" · ")}</span>
            </div>
            <button type="button" class="tp-pick-add" data-tp-add="${c.id}" ${teamFull ? "disabled title=\"Team is full\"" : ""} aria-label="Add ${escapeHtml(c.name)} to team">${teamFull ? "Full" : "+ Add"}</button>
          </div>`
        )
        .join("")
    : `<p class="tp-ok">Your team already covers its weak spots.</p>`;

  // Stats
  const keys = [["hp", "HP"], ["attack", "Atk"], ["defense", "Def"], ["spAtk", "SpA"], ["spDef", "SpD"], ["speed", "Spe"]];
  const avg = (k) => Math.round(team.reduce((n, p) => n + (p.stats?.[k] || 0), 0) / team.length);
  const statBars = keys
    .map(([k, label]) => {
      const v = avg(k);
      return `<div class="tp-stat"><span>${label}</span><div class="tp-bar"><i style="width:${Math.min(100, (v / 150) * 100)}%"></i></div><b>${v}</b></div>`;
    })
    .join("");
  const bst = Math.round(team.reduce((n, p) => n + Object.values(p.stats || {}).reduce((x, y) => x + y, 0), 0) / team.length);
  const bySpeed = [...team].sort((x, y) => (y.stats?.speed || 0) - (x.stats?.speed || 0));
  const roles = bySpeed
    .map((p) => {
      const r = roleOf(p);
      return `<li><img src="${SPRITE(p.id)}" alt="" loading="lazy" decoding="async" /><span class="tp-role-name">${escapeHtml(p.name)}</span><span class="tp-role tp-role-${r.tone}">${r.label}</span><span class="tp-spe" title="Base speed">${p.stats?.speed || 0}</span></li>`;
    })
    .join("");

  container.innerHTML = `
    <section class="tp-card">
      <header class="tp-head"><h3>Type chart</h3><span class="tp-legend"><i class="m-2"></i>weak <i class="m-half"></i>resist <i class="m-immune"></i>immune</span></header>
      ${threatNote}
      <div class="tp-chart-wrap">
        <table class="tp-chart">
          <thead><tr><th></th>${head}<th class="tp-sum-h"><span class="tp-weak">W</span><span class="tp-res">R</span></th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      <h4 class="tp-sub">Attack coverage</h4>
      <div class="tp-offense">${offenseChips}</div>
      ${a.holes.length ? `<p class="tp-note">No super-effective hits on ${a.holes.map(cap).join(", ")}.</p>` : `<p class="tp-ok">Your types hit every type super-effectively.</p>`}
    </section>
    <section class="tp-card">
      <header class="tp-head"><h3>Fill the gaps</h3></header>
      <div class="tp-picks">${pickCards}</div>
    </section>
    <section class="tp-card">
      <header class="tp-head"><h3>Team stats</h3><span class="tp-bst">Avg BST <strong>${bst}</strong></span></header>
      <div class="tp-stats">${statBars}</div>
      <h4 class="tp-sub">Roles · fastest first</h4>
      <ul class="tp-roles">${roles}</ul>
    </section>
  `;
}

// ---------- saved teams ----------
const SLOTS_KEY = "pokedex_team_slots";
const MAX_SLOTS = 6;

function loadSlots() {
  try {
    const data = JSON.parse(localStorage.getItem(SLOTS_KEY) || "null");
    if (data && Array.isArray(data.slots) && data.slots.length) {
      data.active = Math.min(Math.max(0, data.active | 0), data.slots.length - 1);
      return data;
    }
  } catch {}
  return { active: 0, slots: [{ name: "Team 1", ids: getTeamIds() }] };
}
function saveSlots(data) {
  try { localStorage.setItem(SLOTS_KEY, JSON.stringify(data)); } catch {}
}

let slots = loadSlots();

export function syncActiveSlot() {
  slots.slots[slots.active].ids = getTeamIds();
  saveSlots(slots);
}
export function activeTeamName() {
  return slots.slots[slots.active]?.name || "My Team";
}

export function renderTeamSlots(container) {
  if (!container) return;
  syncActiveSlot();
  container.innerHTML = `
    <div class="tp-slots" role="tablist" aria-label="Saved teams">
      ${slots.slots
        .map((s, i) => {
          const on = i === slots.active;
          return `<div class="tp-slot ${on ? "on" : ""}">
            <button type="button" role="tab" aria-selected="${on}" class="tp-slot-btn" data-tp-slot="${i}">${escapeHtml(s.name)}<small>${s.ids.length}/6</small></button>
            ${on ? `<button type="button" class="tp-slot-icon" data-tp-rename aria-label="Rename team" title="Rename"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>${slots.slots.length > 1 ? `<button type="button" class="tp-slot-icon" data-tp-delete aria-label="Delete team" title="Delete"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>` : ""}` : ""}
          </div>`;
        })
        .join("")}
      ${slots.slots.length < MAX_SLOTS ? `<button type="button" class="tp-slot-new" data-tp-new aria-label="New team" title="New team"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>` : ""}
    </div>`;
}

function newSlot(name, ids = []) {
  syncActiveSlot();
  if (slots.slots.length >= MAX_SLOTS) return false;
  slots.slots.push({ name, ids });
  slots.active = slots.slots.length - 1;
  setTeamIds(ids);
  saveSlots(slots);
  return true;
}

// ---------- share code ----------
function teamCode(name, ids) {
  return `PKT1:${encodeURIComponent(name)}:${ids.map((id) => id.toString(36)).join("-")}`;
}
function parseTeamCode(code) {
  const m = String(code).trim().match(/^PKT1:([^:]*):([0-9a-z-]+)$/i);
  if (!m) return null;
  const ids = m[2].split("-").map((x) => parseInt(x, 36)).filter((n) => n > 0 && n <= 20000).slice(0, 6);
  if (!ids.length) return null;
  let name = "Imported team";
  try { name = decodeURIComponent(m[1]) || name; } catch {}
  return { name: name.slice(0, 24), ids };
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function drawTeamCard(team, name) {
  const W = 1200, H = 675;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#ef5350");
  g.addColorStop(1, "#b71c1c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Poké Ball watermark
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(W - 120, 110, 220, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 54px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(name, 60, 96);
  ctx.font = "600 24px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.globalAlpha = 0.85;
  ctx.fillText("Pokédex team", 62, 132);
  ctx.globalAlpha = 1;

  const imgs = await Promise.all(team.map((p) => loadImage(SPRITE(p.id))));
  const cw = 340, ch = 220, gx = 30, gy = 26, x0 = 60, y0 = 170;
  team.forEach((p, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = x0 + col * (cw + gx), y = y0 + row * (ch + gy);
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    roundRect(ctx, x, y, cw, ch, 22);
    ctx.fill();
    if (imgs[i]) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(imgs[i], x + 10, y + 10, 160, 160);
    }
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
    const label = p.name.length > 13 ? `${p.name.slice(0, 12)}…` : p.name;
    ctx.fillText(label, x + 176, y + 70);
    ctx.font = "800 17px 'Plus Jakarta Sans', system-ui, sans-serif";
    let tx = x + 176;
    (p.types || []).forEach((t) => {
      const tw = ctx.measureText(t.toUpperCase()).width + 22;
      ctx.fillStyle = TYPE_COLORS[t] || "#999";
      roundRect(ctx, tx, y + 88, tw, 30, 10);
      ctx.fill();
      ctx.fillStyle = DARK_TEXT_TYPES.has(t) ? "#111" : "#fff";
      ctx.fillText(t.toUpperCase(), tx + 11, y + 109);
      tx += tw + 8;
    });
    ctx.fillStyle = "#64748b";
    ctx.font = "700 18px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`#${String(p.id).padStart(4, "0")} · ${roleOf(p).label}`, x + 176, y + 152);
  });
  return c;
}

// ---------- events (wired once from app.js) ----------
export function initTeamPlanner({ slotsEl, insightsEl, shareBtn, getTeamList, onTeamChanged, addToTeam, toast }) {
  slotsEl?.addEventListener("click", (e) => {
    const slotBtn = e.target.closest("[data-tp-slot]");
    if (slotBtn) {
      const i = Number(slotBtn.dataset.tpSlot);
      if (i === slots.active) return;
      syncActiveSlot();
      slots.active = i;
      setTeamIds(slots.slots[i].ids);
      saveSlots(slots);
      onTeamChanged();
      return;
    }
    if (e.target.closest("[data-tp-new]")) {
      if (newSlot(`Team ${slots.slots.length + 1}`)) onTeamChanged();
      return;
    }
    if (e.target.closest("[data-tp-delete]")) {
      const s = slots.slots[slots.active];
      if (!window.confirm(`Delete "${s.name}"? Its Pokémon stay in the Pokédex.`)) return;
      slots.slots.splice(slots.active, 1);
      slots.active = Math.max(0, slots.active - 1);
      setTeamIds(slots.slots[slots.active].ids);
      saveSlots(slots);
      onTeamChanged();
      return;
    }
    if (e.target.closest("[data-tp-rename]")) {
      const wrap = e.target.closest(".tp-slot");
      const s = slots.slots[slots.active];
      wrap.innerHTML = `<input class="tp-slot-input" type="text" maxlength="24" value="${escapeHtml(s.name)}" aria-label="Team name" />`;
      const input = wrap.querySelector("input");
      input.focus();
      input.select();
      let done = false;
      const commit = (save) => {
        if (done) return;
        done = true;
        if (save) s.name = input.value.trim().slice(0, 24) || s.name;
        saveSlots(slots);
        renderTeamSlots(slotsEl);
      };
      input.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") commit(true);
        if (ev.key === "Escape") { ev.stopPropagation(); commit(false); }
      });
      input.addEventListener("blur", () => commit(true));
    }
  });

  insightsEl?.addEventListener("click", (e) => {
    const add = e.target.closest("[data-tp-add]");
    if (!add || add.disabled) return;
    const res = addToTeam(Number(add.dataset.tpAdd));
    toast?.(res.message);
    if (res.success) onTeamChanged();
  });

  // Share sheet
  const sheet = document.getElementById("team-share-sheet");
  const preview = document.getElementById("team-share-preview");
  const codeInput = document.getElementById("team-share-code");
  const importInput = document.getElementById("team-import-code");
  let lastCanvas = null;

  const closeSheet = () => sheet?.classList.add("hidden");
  shareBtn?.addEventListener("click", async () => {
    const team = getTeamList();
    if (!team.length) {
      toast?.("Add Pokémon to your team first");
      return;
    }
    sheet.classList.remove("hidden");
    const name = activeTeamName();
    codeInput.value = teamCode(name, team.map((p) => p.id));
    preview.innerHTML = `<div class="tp-share-loading">Drawing card…</div>`;
    lastCanvas = await drawTeamCard(team, name);
    preview.innerHTML = "";
    lastCanvas.className = "tp-share-canvas";
    preview.appendChild(lastCanvas);
  });
  sheet?.addEventListener("click", async (e) => {
    if (e.target === sheet || e.target.closest("[data-share-close]")) return closeSheet();
    const action = e.target.closest("[data-share]")?.dataset.share;
    if (!action) return;
    if (action === "copy") {
      try {
        await navigator.clipboard.writeText(codeInput.value);
        toast?.("Team code copied");
      } catch {
        codeInput.select();
        toast?.("Select and copy the code");
      }
    } else if (action === "image" && lastCanvas) {
      const blob = await new Promise((r) => lastCanvas.toBlob(r, "image/png"));
      const fileName = `${activeTeamName().replace(/[^\w-]+/g, "_") || "team"}.png`;
      const file = blob && new File([blob], fileName, { type: "image/png" });
      if (file && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: activeTeamName() }); } catch {}
      } else if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
    } else if (action === "import") {
      const parsed = parseTeamCode(importInput.value);
      if (!parsed) return toast?.("That code doesn't look right");
      if (!newSlot(parsed.name, parsed.ids)) return toast?.("You have the most saved teams. Delete one first.");
      importInput.value = "";
      closeSheet();
      toast?.(`Loaded ${parsed.name}`);
      onTeamChanged();
    }
  });

  return { isShareOpen: () => sheet && !sheet.classList.contains("hidden"), closeShare: closeSheet };
}

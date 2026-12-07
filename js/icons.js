/**
 * Central inline SVG icon registry and safe fallback sprite placeholder.
 * Replaces all raw Unicode emojis with crisp vector icons across all themes.
 */

export const SVG_ICONS = {
  warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  error: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>`,
  sparkles: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 2l1.8 4.9L17 8.8l-5.2 1.8L10 15.5l-1.8-4.9L3 8.8l5.2-1.9L10 2zm8.5 11.5l1 2.7 2.8 1-2.8 1-1 2.8-1-2.8-2.7-1 2.7-1 1-2.7zM5 16l.8 2 2 .8-2 .8L5 21.5l-.8-1.9-2-.8 2-.8L5 16z"/></svg>`,
  sparkle4: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4l2.92 6.08 6.71.93-4.88 4.68 1.19 6.67L12 17.56l-5.94 3.2 1.19-6.67-4.88-4.68 6.71-.93L12 2.4z"/></svg>`,
  pokeball: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h6.2m6.6 0h6.2"/><circle cx="12" cy="12" r="3.2" fill="currentColor" fill-opacity="0.22"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7.5"/><path d="m20.5 20.5-4.35-4.35"/></svg>`,
  question: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.2 2L4.5 13.5h6.1l-1.4 8.5L19.5 10.5h-6.1L13.2 2z"/></svg>`,
  arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`,
  male: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="14" r="5.5"/><path d="M19 5l-5.1 5.1"/><path d="M14 5h5v5"/></svg>`,
  female: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9.5" r="5.5"/><path d="M12 15v6.5"/><path d="M9 18.5h6"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  logout: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  // Cry: Poké Ball speaker sending out sound waves
  cry: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="8.5" cy="12" r="6"/><path d="M2.5 12h3.7m4.6 0h3.7"/><circle cx="8.5" cy="12" r="1.7" fill="currentColor"/><path d="M17 8.6a5 5 0 0 1 0 6.8"/><path d="M19.6 6a8.6 8.6 0 0 1 0 12"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
};

/**
 * Returns an inline SVG string with normalized sizing class.
 */
export function svgIcon(name, extraClass = "") {
  const raw = SVG_ICONS[name];
  if (!raw) return "";
  const cls = extraClass ? `inline-svg-icon ${extraClass}` : "inline-svg-icon";
  return raw.replace("<svg ", `<svg class="${cls}" aria-hidden="true" `);
}

/**
 * Subtle self-contained Pokeball SVG placeholder for sprites when all remote mirrors fail.
 */
export const POKEMON_SPRITE_PLACEHOLDER =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">` +
      `<circle cx="60" cy="60" r="46" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="4"/>` +
      `<path d="M14 60a46 46 0 0 1 92 0Z" fill="#ef4444" fill-opacity="0.22"/>` +
      `<line x1="14" y1="60" x2="106" y2="60" stroke="#94a3b8" stroke-width="5"/>` +
      `<circle cx="60" cy="60" r="13" fill="#ffffff" stroke="#94a3b8" stroke-width="5"/>` +
      `<circle cx="60" cy="60" r="5" fill="#cbd5e1"/>` +
    `</svg>`
  );

/**
 * Custom per-type glyphs (24x24, filled with currentColor).
 */
export const TYPE_ICONS = {
  normal: `<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="12" cy="12" r="3"/>`,
  fire: `<path d="M12 2c1 3.6-1.6 5.3-1.6 8 0 1.2.8 2 1.8 2 1.6 0 2.2-1.6 1.6-3.6C16.6 10 18.5 12.7 18.5 15.5 18.5 19.1 15.6 22 12 22s-6.5-2.9-6.5-6.5C5.5 10 11 7.4 12 2z"/>`,
  water: `<path d="M12 2.5C9 7 5.5 10.8 5.5 15A6.5 6.5 0 0 0 18.5 15C18.5 10.8 15 7 12 2.5zm-3 12.6a.9.9 0 0 1 .9.9 2.2 2.2 0 0 0 2.2 2.2.9.9 0 1 1 0 1.8 4 4 0 0 1-4-4 .9.9 0 0 1 .9-.9z"/>`,
  grass: `<path d="M20.5 3.5C11 3.5 4.5 8 4.5 15c0 1.6.4 3 1.1 4.2L3.3 21.5l1.2 1.2 2.4-2.4A8 8 0 0 0 11 21.5c7 0 9.5-7.5 9.5-18zM8 18.5l7.5-8.5-1-1L7 17.4z"/>`,
  electric: `<path d="M13.6 1.8 4.5 13.6h6.2l-1.5 8.6 10.3-12.4h-6.3z"/>`,
  ice: `<path d="M11 2h2v4.3l2.6-2.6 1.4 1.4-4 4v1.8l1.6-.9 1.5-5.4 1.9.5-.9 3.5 3.7-2.2 1 1.8-3.7 2.1 3.5 1-.5 1.9-5.4-1.5-1.6.9 1.6.9 5.4-1.5.5 1.9-3.5 1 3.7 2.1-1 1.8-3.7-2.2.9 3.5-1.9.5-1.5-5.4-1.6-.9v1.8l4 4-1.4 1.4-2.6-2.6V22h-2v-4.3l-2.6 2.6-1.4-1.4 4-4v-1.8l-1.6.9-1.5 5.4-1.9-.5.9-3.5-3.7 2.2-1-1.8 3.7-2.1-3.5-1 .5-1.9 5.4 1.5 1.6-.9-1.6-.9-5.4 1.5-.5-1.9 3.5-1L2.5 7l1-1.8 3.7 2.2-.9-3.5 1.9-.5 1.5 5.4 1.6.9V7.9l-4-4 1.4-1.4L11 6.3z"/>`,
  fighting: `<path d="M7 4.5a2 2 0 0 1 4 0V9h.5V3.5a2 2 0 0 1 4 0V9h.5V5a2 2 0 0 1 4 0v7.5c0 5-3 9-8 9-3.8 0-7-2.5-7-6.5v-2.3c0-1.5 1-2.7 2.5-2.7H7z"/>`,
  poison: `<path d="M12 2.5c-4.4 0-8 3.2-8 7.2 0 2.4 1.3 4.5 3.3 5.8V18a1 1 0 0 0 1 1h7.4a1 1 0 0 0 1-1v-2.5c2-1.3 3.3-3.4 3.3-5.8 0-4-3.6-7.2-8-7.2zM9 8.2a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zm6 0a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zM9.5 20h5v1.5h-5z"/>`,
  ground: `<path d="M2 20.5 8.5 8l3.6 6.6 2.4-3.9L22 20.5zM15.5 3.5a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z"/>`,
  flying: `<path d="M2 9.5c3.2 0 6 .6 8.4 2-1.9-3.4-1.4-6.6.6-9 .9 4 3.4 6.8 7.2 8.3l3.8-1.3-1.5 3.6c-1.4 5.5-5.4 8.6-10.6 8.6 1.4-1.3 2.2-2.8 2.4-4.6C8.6 17 5 14 2 9.5z"/>`,
  psychic: `<path d="M12 5C6.5 5 2.6 9.3 1.5 12c1.1 2.7 5 7 10.5 7s9.4-4.3 10.5-7C21.4 9.3 17.5 5 12 5zm0 11.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-6.6a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2z"/>`,
  bug: `<path d="M9 4.2 7.4 2.6l1.1-1.1 2 2a4 4 0 0 1 3 0l2-2 1.1 1.1L15 4.2A3.9 3.9 0 0 1 16 6.5H8a3.9 3.9 0 0 1 1-2.3zM7 8h10v1.5h3.5v2H17V13h3.5v2H17v.5c0 .8-.2 1.6-.5 2.3l3 2.4-1.2 1.6-2.9-2.3A5.7 5.7 0 0 1 12.8 21V10.5h-1.6V21a5.7 5.7 0 0 1-2.6-1.5l-2.9 2.3-1.2-1.6 3-2.4A5.7 5.7 0 0 1 7 15.5V15H3.5v-2H7v-1.5H3.5v-2H7z"/>`,
  rock: `<path d="M7.5 3.5h9l5 6.5-3 10.5h-13l-3-10.5zm1.3 2.2L5.6 10h4.2l2.2-4.3zm6.4 0L13.7 10h4.7z"/>`,
  ghost: `<path d="M12 2.5a7.5 7.5 0 0 0-7.5 7.5v11.5l2.5-2 2.5 2 2.5-2 2.5 2 2.5-2 2.5 2V10A7.5 7.5 0 0 0 12 2.5zM9.2 8.5a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zm5.6 0a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2z"/>`,
  dragon: `<path d="M3 4.5c4 .3 7 1.8 9 4.4 1.6-2.4 4.4-3.7 8.5-3.4-1.6 1.2-2.5 2.6-2.6 4.2l3.6 2-3.8.8c-.8 4.5-3.5 7.8-8.2 9.5 1-1.6 1.4-3.1 1.2-4.6-3.2-.6-5.4-2.6-6.4-6l3 .6C6.7 9.4 5.1 7 3 4.5z"/>`,
  dark: `<path d="M14.5 2.5a9.5 9.5 0 1 0 7 15.8A8 8 0 0 1 14.5 2.5z"/>`,
  steel: `<path d="M12 1.5 21 6.7v10.6L12 22.5 3 17.3V6.7zm0 6.6a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8z"/>`,
  fairy: `<path d="M12 1.5l2.4 6.2 6.6.4-5.1 4.2 1.7 6.4L12 15.1l-5.6 3.6 1.7-6.4L3 8.1l6.6-.4zM19 17.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9zM5 1.5l.7 1.6 1.6.7-1.6.7L5 6.1l-.7-1.6-1.6-.7 1.6-.7z"/>`,
};

export function typeIcon(type, extraClass = "") {
  const inner = TYPE_ICONS[String(type).toLowerCase()];
  if (!inner) return "";
  const cls = extraClass ? `type-icon ${extraClass}` : "type-icon";
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${inner}</svg>`;
}

export function typeBadge(type) {
  return `<span class="type-badge type-${type}">${typeIcon(type)}<span>${type}</span></span>`;
}

const ITEM_SPRITE_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/";

function slugifyItem(name) {
  return String(name)
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/é/g, "e")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Resolves the PokeAPI item sprite for an evolution requirement.
 * Item-based evolutions show the item; level-based ones show a Rare Candy.
 */
export function evolutionItemSlug(requirement, explicitItem) {
  if (explicitItem) return slugifyItem(explicitItem);
  const req = String(requirement || "Level up");
  const itemMatch = req.match(/(?:Use|Hold|holding)\s+([A-Z][A-Za-z.'’é\- ]+?)(?=\s*(?:\(|\/|$|\bwith\b|\bat\b|\bin\b))/);
  if (itemMatch) return slugifyItem(itemMatch[1]);
  if (/level|friendship|affection|knows/i.test(req)) return "rare-candy";
  const leadingItem = req.match(/^((?:Razor|Oval|Black|Peat|Sweet|Linking|Auspicious|Malicious|Metal|Upgrade|Dubious|Whipped|Sachet|Prism|Reaper|Electirizer|Magmarizer|Protector|King's|Deep|Dragon)[A-Za-z'’ ]*?)(?=\s*\(|$)/);
  if (leadingItem) return slugifyItem(leadingItem[1]);
  return "";
}

export function evolutionItemImg(requirement, explicitItem) {
  const slug = evolutionItemSlug(requirement, explicitItem);
  if (!slug) return "";
  return `<img class="evo-item-sprite" src="${ITEM_SPRITE_BASE}${slug}.png" alt="" loading="lazy" decoding="async" onerror="this.remove()" />`;
}

/**
 * Small glyphs for special evolution conditions (time, weather, trade, etc).
 */
const EVO_CONDITION_ICONS = [
  { key: "night", test: /night|dusk|midnight/i, label: "At night", svg: `<path d="M14.5 2.5a9.5 9.5 0 1 0 7 15.8A8 8 0 0 1 14.5 2.5z"/>` },
  { key: "day", test: /\bday\b|daytime/i, label: "During the day", svg: `<circle cx="12" cy="12" r="4.5"/><path d="M11 1.5h2v3.5h-2zM11 19h2v3.5h-2zM1.5 11h3.5v2H1.5zM19 11h3.5v2H19zM4.2 5.6l1.4-1.4 2.5 2.5-1.4 1.4zM15.9 17.3l1.4-1.4 2.5 2.5-1.4 1.4zM4.2 18.4l2.5-2.5 1.4 1.4-2.5 2.5zM15.9 6.7l2.5-2.5 1.4 1.4-2.5 2.5z"/>` },
  { key: "upside", test: /upside down/i, label: "Hold device upside down", svg: `<path d="M7 1.5h10a2 2 0 0 1 2 2v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-17a2 2 0 0 1 2-2zm0 3v13h10v-13zm4 15.5v1.5h2V20z" transform="rotate(180 12 12)"/><path d="M12 8.2 15 11.5h-2v4h-2v-4H9z" transform="rotate(180 12 12)"/>` },
  { key: "rain", test: /rain/i, label: "While raining", svg: `<path d="M7 14.5a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 7a3.8 3.8 0 0 1-.5 7.5zM8 16.5h2l-1.5 4.5h-2zM12.5 16.5h2L13 21h-2zM17 16.5h2L17.5 21h-2z"/>` },
  { key: "trade", test: /trade/i, label: "Trade", svg: `<path d="M16.5 2.5 21.5 7l-5 4.5V8.5H4v-3h12.5zM7.5 12.5v3H20v3H7.5v3L2.5 17z"/>` },
  { key: "friendship", test: /friendship|affection/i, label: "Friendship", svg: `<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>` },
  { key: "move", test: /knows/i, label: "Knows a move", svg: `<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="3.2"/>` },
  { key: "party", test: /in party/i, label: "Party member needed", svg: `<circle cx="9" cy="7.5" r="3.5"/><path d="M2 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5z"/><circle cx="17" cy="8.5" r="2.8"/><path d="M17.5 13.5c2.8.3 4.5 2.4 4.5 5.5h-4.3c0-2-.6-3.9-1.8-5.3z"/>` },
  { key: "location", test: /\bat\s+[A-Z]|\bin\s+(Hisui|Alola|Galar|Paldea)/, label: "Specific location", svg: `<path d="M12 1.5A7.5 7.5 0 0 0 4.5 9c0 5.6 7.5 13.5 7.5 13.5S19.5 14.6 19.5 9A7.5 7.5 0 0 0 12 1.5zm0 10.2a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4z"/>` },
  { key: "female", test: /female/i, label: "Female only", svg: `<circle cx="12" cy="9.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M11 15h2v7h-2zM8.5 17.5h7v2h-7z"/>` },
  { key: "male", test: /\(male\)/i, label: "Male only", svg: `<circle cx="10" cy="14" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M14 3.5h6.5V10h-2V6.9l-4.3 4.3-1.4-1.4 4.3-4.3H14z"/>` },
  { key: "stats", test: /Atk\s*[<>=]\s*Def/i, label: "Attack vs Defense", svg: `<path d="M3 21 13.5 10.5l-1.6-1.6L14 6.8l5.2 5.2-2.1 2.1-1.6-1.6L5 23zM14.5 2l7.5 7.5-1.4 1.4L13.1 3.4z"/>` },
  { key: "shed", test: /open slot|pok[eé] ball/i, label: "Empty party slot and Poke Ball", svg: `<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M2.5 11h19v2h-19z"/><circle cx="12" cy="12" r="3.2"/>` },
  { key: "special", test: /recoil|steps|spin|critical|damage|gimmighoul|coins/i, label: "Special condition", svg: `<path d="M12 2.4l2.92 6.08 6.71.93-4.88 4.68 1.19 6.67L12 17.56l-5.94 3.2 1.19-6.67-4.88-4.68 6.71-.93L12 2.4z"/>` },
];

export function evolutionConditionIcons(requirement) {
  const req = String(requirement || "");
  if (!req) return "";
  return EVO_CONDITION_ICONS.filter((c) => c.test.test(req))
    .map(
      (c) =>
        `<svg class="evo-cond-icon evo-cond-${c.key}" viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="${c.label}"><title>${c.label}</title>${c.svg}</svg>`
    )
    .join("");
}

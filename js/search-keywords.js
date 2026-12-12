// ==========================================
// SEARCH KEYWORDS
// Words like "legendary", "starter", "fire" or "kanto" in the dex search
// return a whole group of Pokémon instead of matching names.
// ==========================================

import { GEN_RANGES } from "./api.js";

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const lines = (...firsts) => firsts.flatMap((f) => [f, f + 1, f + 2]);

const GROUPS = {
  legendary: [
    144, 145, 146, 150, 243, 244, 245, 249, 250, 377, 378, 379, 380, 381, 382, 383, 384,
    480, 481, 482, 483, 484, 485, 486, 487, 488, 638, 639, 640, 641, 642, 643, 644, 645, 646,
    716, 717, 718, 772, 773, 785, 786, 787, 788, 789, 790, 791, 792, 800,
    888, 889, 890, 891, 892, 894, 895, 896, 897, 898, 905,
    1001, 1002, 1003, 1004, 1007, 1008, 1014, 1015, 1016, 1017, 1024,
  ],
  mythical: [151, 251, 385, 386, 489, 490, 491, 492, 493, 494, 647, 648, 649, 719, 720, 721, 801, 802, 807, 808, 809, 893, 1025],
  ultrabeast: [...range(793, 799), ...range(803, 806)],
  paradox: [...range(984, 995), 1005, 1006, 1009, 1010, ...range(1020, 1023)],
  pseudolegendary: [149, 248, 373, 376, 445, 635, 706, 784, 887, 998],
  starter: [
    ...lines(1, 4, 7, 152, 155, 158, 252, 255, 258, 387, 390, 393, 495, 498, 501, 650, 653, 656, 722, 725, 728, 810, 813, 816, 906, 909, 912),
    25, 133,
  ],
  fossil: [...range(138, 142), ...range(345, 348), ...range(408, 411), ...range(564, 567), ...range(696, 699), ...range(880, 883)],
  baby: [172, 173, 174, 175, 236, 238, 239, 240, 298, 360, 406, 433, 438, 439, 440, 446, 447, 458, 848],
  eeveelution: [133, 134, 135, 136, 196, 197, 470, 471, 700],
};
GROUPS.legend = GROUPS.legendary;
GROUPS.mythic = GROUPS.mythical;
GROUPS.ub = GROUPS.ultrabeast;
GROUPS.pseudo = GROUPS.pseudolegendary;
GROUPS.eevee = GROUPS.eeveelution;
GROUPS.restricted = [...GROUPS.legendary, ...GROUPS.mythical];

const REGIONS = { kanto: 1, johto: 2, hoenn: 3, sinnoh: 4, unova: 5, kalos: 6, alola: 7, galar: 8, paldea: 9 };

export const TYPES = [
  "normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison", "ground",
  "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy",
];

/** Words shown as suggestions under the search bar. */
export const KEYWORD_HINTS = ["Legendary", "Mythical", "Starter", "Pseudo-legendary", "Ultra Beast", "Paradox", "Fossil", "Baby", "Eeveelution", "Kanto", "Fire"];

/**
 * Reads a search query as a keyword. Returns { label, ids } for a group,
 * { label, type } for a type name, or null when it is an ordinary search.
 */
export function matchKeyword(rawQuery) {
  const q = String(rawQuery || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!q) return null;
  const stem = q.replace(/(es|s)$/, "");
  for (const key of [q, stem, q.replace(/s$/, "")]) {
    if (GROUPS[key]) return { label: rawQuery.trim(), ids: new Set(GROUPS[key]) };
  }
  const region = REGIONS[q];
  const genMatch = q.match(/^(?:gen|generation)([1-9])$/);
  const gen = region || (genMatch && Number(genMatch[1]));
  if (gen) {
    const r = GEN_RANGES[gen];
    return { label: rawQuery.trim(), ids: new Set(range(r.start, r.end)) };
  }
  const type = TYPES.find((t) => t === q || `${t}type` === q);
  if (type) return { label: rawQuery.trim(), type };
  return null;
}

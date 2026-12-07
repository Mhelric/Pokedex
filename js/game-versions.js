// ==========================================
// GAME VERSIONS
// Every mainline game with its own Pokédex entries, in release order.
// Paired games (Ruby / Sapphire…) collapse into one option only when their
// entries for a Pokémon are identical. No DOM access: also used by
// scripts/build-narration-texts.mjs.
// ==========================================

// version = PokeAPI version name, group = PokeAPI version group (for moves)
const GAMES = [
  { gen: 1, version: "red", color: "#e53935", name: "Red", group: "red-blue" },
  { gen: 1, version: "blue", color: "#1e6fd9", name: "Blue", group: "red-blue" },
  { gen: 1, version: "yellow", color: "#f5c518", name: "Yellow", group: "yellow" },
  { gen: 2, version: "gold", color: "#c99a1e", name: "Gold", group: "gold-silver" },
  { gen: 2, version: "silver", color: "#9aa5b1", name: "Silver", group: "gold-silver" },
  { gen: 2, version: "crystal", color: "#38bdf8", name: "Crystal", group: "crystal" },
  { gen: 3, version: "ruby", color: "#b3123b", name: "Ruby", group: "ruby-sapphire" },
  { gen: 3, version: "sapphire", color: "#1e40af", name: "Sapphire", group: "ruby-sapphire" },
  { gen: 3, version: "emerald", color: "#10a35a", name: "Emerald", group: "emerald" },
  { gen: 3, version: "firered", color: "#f4511e", name: "FireRed", group: "firered-leafgreen" },
  { gen: 3, version: "leafgreen", color: "#7cb342", name: "LeafGreen", group: "firered-leafgreen" },
  { gen: 4, version: "diamond", color: "#5b8def", name: "Diamond", group: "diamond-pearl" },
  { gen: 4, version: "pearl", color: "#e48ab6", name: "Pearl", group: "diamond-pearl" },
  { gen: 4, version: "platinum", color: "#7d8a99", name: "Platinum", group: "platinum" },
  { gen: 4, version: "heartgold", color: "#d9a21b", name: "HeartGold", group: "heartgold-soulsilver" },
  { gen: 4, version: "soulsilver", color: "#a8b4c4", name: "SoulSilver", group: "heartgold-soulsilver" },
  { gen: 5, version: "black", color: "#2b2f36", name: "Black", group: "black-white" },
  { gen: 5, version: "white", color: "#e8ecf1", name: "White", group: "black-white" },
  { gen: 5, version: "black-2", color: "#3b4a5a", name: "Black 2", group: "black-2-white-2" },
  { gen: 5, version: "white-2", color: "#f1e4e4", name: "White 2", group: "black-2-white-2" },
  { gen: 6, version: "x", color: "#1565c0", name: "X", group: "x-y" },
  { gen: 6, version: "y", color: "#d32f2f", name: "Y", group: "x-y" },
  { gen: 6, version: "omega-ruby", color: "#9b111e", name: "Omega Ruby", group: "omega-ruby-alpha-sapphire" },
  { gen: 6, version: "alpha-sapphire", color: "#0b3d91", name: "Alpha Sapphire", group: "omega-ruby-alpha-sapphire" },
  { gen: 7, version: "sun", color: "#f59e0b", name: "Sun", group: "sun-moon" },
  { gen: 7, version: "moon", color: "#6d4bd1", name: "Moon", group: "sun-moon" },
  { gen: 7, version: "ultra-sun", color: "#ef6c00", name: "Ultra Sun", group: "ultra-sun-ultra-moon" },
  { gen: 7, version: "ultra-moon", color: "#4527a0", name: "Ultra Moon", group: "ultra-sun-ultra-moon" },
  { gen: 7, version: "lets-go-pikachu", color: "#f4c430", name: "Let's Go Pikachu", group: "lets-go-pikachu-lets-go-eevee" },
  { gen: 7, version: "lets-go-eevee", color: "#b07a4f", name: "Let's Go Eevee", group: "lets-go-pikachu-lets-go-eevee" },
  { gen: 8, version: "sword", color: "#00a3e0", name: "Sword", group: "sword-shield" },
  { gen: 8, version: "shield", color: "#d6006f", name: "Shield", group: "sword-shield" },
  { gen: 8, version: "brilliant-diamond", color: "#4f6fe0", name: "Brilliant Diamond", group: "brilliant-diamond-shining-pearl" },
  { gen: 8, version: "shining-pearl", color: "#e0609a", name: "Shining Pearl", group: "brilliant-diamond-shining-pearl" },
  { gen: 8, version: "legends-arceus", color: "#b8975a", name: "Legends: Arceus", group: "legends-arceus" },
  { gen: 9, version: "scarlet", color: "#e8452c", name: "Scarlet", group: "scarlet-violet" },
  { gen: 9, version: "violet", color: "#8b3fd1", name: "Violet", group: "scarlet-violet" },
  { gen: 9, version: "legends-za", color: "#22b07d", name: "Legends: Z-A", group: "legends-za" },
];

// Label for a pair whose entries match; short form for the floating button
const PAIR_LABELS = {
  "red-blue": ["Red / Blue", "Red / Blue"],
  "gold-silver": ["Gold / Silver", "Gold / Silver"],
  "ruby-sapphire": ["Ruby / Sapphire", "Ruby / Sapphire"],
  "firered-leafgreen": ["FireRed / LeafGreen", "FRLG"],
  "diamond-pearl": ["Diamond / Pearl", "Diamond / Pearl"],
  "heartgold-soulsilver": ["HeartGold / SoulSilver", "HGSS"],
  "black-white": ["Black / White", "Black / White"],
  "black-2-white-2": ["Black 2 / White 2", "B2 / W2"],
  "x-y": ["X / Y", "X / Y"],
  "omega-ruby-alpha-sapphire": ["Omega Ruby / Alpha Sapphire", "ORAS"],
  "sun-moon": ["Sun / Moon", "Sun / Moon"],
  "ultra-sun-ultra-moon": ["Ultra Sun / Ultra Moon", "USUM"],
  "lets-go-pikachu-lets-go-eevee": ["Let's Go Pikachu / Eevee", "Let's Go"],
  "sword-shield": ["Sword / Shield", "Sword / Shield"],
  "brilliant-diamond-shining-pearl": ["Brilliant Diamond / Shining Pearl", "BDSP"],
  "scarlet-violet": ["Scarlet / Violet", "Scarlet / Violet"],
};

const SINGLE_SHORT = {
  "lets-go-pikachu": "LG Pikachu",
  "lets-go-eevee": "LG Eevee",
  "brilliant-diamond": "B. Diamond",
  "shining-pearl": "S. Pearl",
  "legends-arceus": "Legends Arceus",
  "legends-za": "Legends Z-A",
};

// Move data: the game's own groups first, then the rest of its generation
const GROUP_EXTRAS = {
  "sword-shield": ["the-isle-of-armor", "the-crown-tundra"],
  "scarlet-violet": ["the-teal-mask", "the-indigo-disk"],
};
const GEN_EXTRA_GROUPS = {
  3: ["colosseum", "xd"],
  8: ["the-isle-of-armor", "the-crown-tundra"],
  9: ["the-teal-mask", "the-indigo-disk"],
};

function genMoveGroups(gen) {
  const groups = GAMES.filter((g) => g.gen === gen).map((g) => g.group);
  return [...new Set([...groups, ...(GEN_EXTRA_GROUPS[gen] || [])])];
}

function makeOption(games, flavorText) {
  const first = games[0];
  const paired = games.length > 1;
  const [label, short] = paired ? PAIR_LABELS[first.group] : [first.name, SINGLE_SHORT[first.version] || first.name];
  const own = [first.group, ...(GROUP_EXTRAS[first.group] || [])];
  return {
    value: games.map((g) => g.version).join("+"),
    gen: first.gen,
    label,
    short,
    versions: games.map((g) => g.version),
    // Game colours: two for a pair, so the pill shows both halves
    colors: [first.color, games[games.length - 1].color],
    flavorText,
    moveGroups: [...new Set([...own, ...genMoveGroups(first.gen)])],
  };
}

/**
 * Game options for one Pokémon: every mainline game from its debut generation
 * on that has an English entry for it, plus games it appears in (has moves)
 * whose entry PokeAPI lacks. entries = [{ version, flavorText }],
 * debutGen = species generation (1-9), moveGroups = version groups it has moves in.
 */
export function buildGameOptions(entries = [], debutGen = 1, moveGroups = []) {
  const startGen = Number(debutGen) || 1;
  const byVersion = new Map();
  for (const e of entries) {
    if (e?.version && e.flavorText && !byVersion.has(e.version)) byVersion.set(e.version, e.flavorText);
  }
  const hasMoves = new Set(moveGroups);

  const options = [];
  const groups = [...new Set(GAMES.filter((g) => g.gen >= startGen).map((g) => g.group))];
  for (const group of groups) {
    const games = GAMES.filter((g) => g.group === group);
    const withText = games.filter((g) => byVersion.has(g.version));
    if (withText.length === 0) {
      const inGame = [group, ...(GROUP_EXTRAS[group] || [])].some((vg) => hasMoves.has(vg));
      if (inGame || byVersion.size === 0) options.push(makeOption(PAIR_LABELS[group] ? games : [games[0]], null));
      continue;
    }
    const sameText = withText.length === 2 && byVersion.get(withText[0].version) === byVersion.get(withText[1].version);
    if (sameText && PAIR_LABELS[group]) options.push(makeOption(withText, byVersion.get(withText[0].version)));
    else withText.forEach((g) => options.push(makeOption([g], byVersion.get(g.version))));
  }
  return options;
}

const optionCache = new WeakMap();

// Cached per Pokémon object (detail objects from the API layer)
export function getGameOptions(pokemon) {
  if (!pokemon || typeof pokemon !== "object") return [];
  let options = optionCache.get(pokemon);
  if (!options) {
    const moveGroups = new Set((pokemon.moves || []).flatMap((m) => (m.versions || []).map((v) => v.versionGroup)));
    options = buildGameOptions(pokemon.flavorTextEntries || [], pokemon.generation || 1, moveGroups);
    optionCache.set(pokemon, options);
  }
  return options;
}

// The earliest game with an entry, i.e. the Pokédex of the generation it debuted in
export function pickDefaultOption(options) {
  return options.find((o) => o.flavorText) || options[0] || null;
}

export function getDefaultGameValue(pokemon) {
  return pickDefaultOption(getGameOptions(pokemon))?.value || null;
}

export function findGameOption(pokemon, value) {
  const options = getGameOptions(pokemon);
  return options.find((o) => o.value === value) || pickDefaultOption(options);
}

// Readable text colour on top of a game's colour(s)
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

// Inline CSS custom properties for a game option: --g1/--g2 colours + --g-ink text
export function gameColorStyle(option) {
  if (!option?.colors) return "";
  const [c1, c2] = option.colors;
  // Pick whichever text colour contrasts more with the (average) background
  const L = (luminance(c1) + luminance(c2)) / 2;
  const light = (L + 0.05) / (0.0175 + 0.05) > 1.05 / (L + 0.05);
  return `--g1:${c1};--g2:${c2};--g-ink:${light ? "#1f2937" : "#ffffff"};--g-shadow:${light ? "0 1px 1px rgba(255,255,255,0.45)" : "0 1px 2px rgba(0,0,0,0.4)"}`;
}

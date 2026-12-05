// Builds the exact narrator line for every Pokémon (default game: Scarlet/Violet,
// same fallback rules as getPokemonFlavorText) and writes narration/texts.json
// as { hash: text }. scripts/narration_tts.py then turns each into audio.
// Species data is fetched once from PokeAPI and cached outside the repo.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = process.env.NARRATION_CACHE || path.join(process.env.USERPROFILE || process.env.HOME, "kokoro-tts", "species-cache");
const OUT = path.join(ROOT, "narration", "texts.json");
const SV = ["scarlet", "violet"];

export function narrationHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const clean = (t) => (t || "").replace(/[\f\n\r]/g, " ").replace(/\s+/g, " ").trim();

async function species(id) {
  const file = path.join(CACHE, `${id}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  for (let tries = 0; ; tries++) {
    try {
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`);
      if (!res.ok) throw new Error(res.status);
      const json = await res.json();
      const slim = { flavor: json.flavor_text_entries.filter((e) => e.language.name === "en").map((e) => ({ version: e.version.name, text: clean(e.flavor_text) })) };
      fs.writeFileSync(file, JSON.stringify(slim));
      return slim;
    } catch (err) {
      if (tries >= 3) { console.warn("species", id, "failed:", err.message); return { flavor: [] }; }
      await new Promise((r) => setTimeout(r, 1000 * (tries + 1)));
    }
  }
}

fs.mkdirSync(CACHE, { recursive: true });
const summaries = Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, "data", "summaries.json"), "utf8")));
const ids = [...new Set(summaries.map((p) => p.speciesId || p.id))];
const speciesMap = new Map();
let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < ids.length) { const id = ids[next++]; speciesMap.set(id, await species(id)); }
}));

const texts = {};
for (const p of summaries) {
  const flavor = speciesMap.get(p.speciesId || p.id)?.flavor || [];
  const desc = flavor.length ? (flavor.find((e) => SV.includes(e.version)) || flavor[flavor.length - 1]).text : p.description || "No Pokédex description available.";
  const d = desc.replace(/["\n\r\f]/g, " ").replace(/\s+/g, " ").trim();
  const text = `${p.name}. ${p.genus}. ${p.types.join(" and ")} type. ${d}`;
  texts[narrationHash(text)] = text;
}
// Settings preview lines
for (const name of ["Heart", "Puck"]) {
  const text = `Hi, I'm ${name}. Pikachu. The Mouse Pokémon. Electric type.`;
  texts[narrationHash(text)] = text;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(texts, null, 0));
fs.writeFileSync(path.join(path.dirname(OUT), "index.json"), JSON.stringify(Object.keys(texts)));
console.log(`${Object.keys(texts).length} lines -> ${path.relative(ROOT, OUT)}`);

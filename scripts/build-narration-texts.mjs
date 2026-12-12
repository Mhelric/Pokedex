// Builds the exact narrator line for every Pokémon and writes narration/texts.json
// as { hash: text }: the default entry (the game it debuted in, same rules as the
// app's game filter) plus the Scarlet/Violet entry older clips were made from.
// scripts/narration_tts.py then turns each into audio. index.json lists only
// lines that already have a clip in every voice folder.
// Species data is fetched once from PokeAPI and cached outside the repo.
import fs from "node:fs";
import path from "node:path";
import { buildGameOptions, pickDefaultOption } from "../js/game-versions.js";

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
function addLine(p, desc) {
  const d = (desc || p.description || "No Pokédex description available.").replace(/["\n\r\f]/g, " ").replace(/\s+/g, " ").trim();
  const text = `${p.name}. ${p.genus}. ${p.types.join(" and ")} type. ${d}`;
  texts[narrationHash(text)] = text;
}
for (const p of summaries) {
  const flavor = speciesMap.get(p.speciesId || p.id)?.flavor || [];
  const entries = flavor.map((e) => ({ version: e.version, flavorText: e.text }));
  const options = buildGameOptions(entries, p.generation);
  addLine(p, pickDefaultOption(options)?.flavorText); // default: debut game
  for (const o of options) if (o.gen <= 2 && o.flavorText) addLine(p, o.flavorText); // every Gen 1-2 game
  if (flavor.length) addLine(p, (flavor.find((e) => SV.includes(e.version)) || flavor[flavor.length - 1]).text);
}
// Settings preview lines
for (const name of ["Heart", "Puck"]) {
  const text = `Hi, I'm ${name}. Pikachu. The Mouse Pokémon. Electric type.`;
  texts[narrationHash(text)] = text;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(texts, null, 0));
const voiced = Object.keys(texts).filter((h) => ["female", "male"].every((v) => fs.existsSync(path.join(path.dirname(OUT), v, `${h}.webm`))));
fs.writeFileSync(path.join(path.dirname(OUT), "index.json"), JSON.stringify(voiced));
console.log(`${Object.keys(texts).length} lines (${voiced.length} with clips) -> ${path.relative(ROOT, OUT)}`);

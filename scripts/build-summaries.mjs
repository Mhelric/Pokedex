// Builds data/summaries.json: the compact per-Pokémon data the grid cards need,
// so the site no longer downloads each full PokeAPI record (~400 KB with every
// move) just to draw a card. Re-run when PokeAPI adds Pokémon:
//   node scripts/build-summaries.mjs
import fs from "node:fs";
import { normalizePokemonSummary } from "../js/api.js";

const API = "https://pokeapi.co/api/v2";
const getJson = async (url, tries = 4) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((res) => setTimeout(res, 800 * (i + 1)));
    }
  }
};

const list = (await getJson(`${API}/pokemon?limit=100000`)).results.map((r) => r.name);
const speciesCache = new Map();
const out = {};
let done = 0;
let cursor = 0;
async function worker() {
  while (cursor < list.length) {
    const name = list[cursor++];
    try {
      const raw = await getJson(`${API}/pokemon/${name}`);
      const speciesUrl = raw.species?.url;
      if (speciesUrl && !speciesCache.has(speciesUrl)) speciesCache.set(speciesUrl, getJson(speciesUrl));
      const species = speciesUrl ? await speciesCache.get(speciesUrl) : null;
      out[name] = normalizePokemonSummary(raw, species);
    } catch (e) {
      console.warn("skip", name, e.message);
    }
    if (++done % 100 === 0) console.log(done, "/", list.length);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
const ordered = Object.fromEntries(Object.entries(out).sort((a, b) => a[1].id - b[1].id));
const file = new URL("../data/summaries.json", import.meta.url);
fs.writeFileSync(file, JSON.stringify(ordered));
console.log(Object.keys(ordered).length, "summaries,", Math.round(fs.statSync(file).size / 1024), "KB");

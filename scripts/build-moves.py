# Builds data/moves.json (damaging moves only) from Pokémon Showdown's move data:
#   curl -o sd_moves.json https://play.pokemonshowdown.com/data/moves.json
#   python scripts/build-moves.py sd_moves.json data/moves.json
# Output: { showdownId: [name, type, power, accuracy (101 = never misses), "P"|"S", priority] }
import json, sys
src = json.load(open(sys.argv[1], encoding="utf-8"))
out = {}
for mid, m in src.items():
    if m.get("isZ") or m.get("isMax") or m.get("category") == "Status":
        continue
    if m.get("isNonstandard") in ("CAP", "Gigantamax", "Custom", "LGPE", "Future"):
        continue
    if not m.get("num") or m["num"] <= 0:
        continue
    power = m.get("basePower") or 0
    if power <= 0:
        continue
    acc = m.get("accuracy")
    out[mid] = [m["name"], m["type"].lower(), power, 101 if acc is True else int(acc), "P" if m["category"] == "Physical" else "S", m.get("priority", 0)]
json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out))

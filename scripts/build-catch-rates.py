"""Build data/catch-rates.json: [captureRate, weightHg, flags] per species id.
flags: 1 legendary, 2 mythical, 4 ultra beast-ish (beast ball 5x)."""
import json, urllib.request, concurrent.futures as cf

UB = {793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806}

def get(url):
    for _ in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "pokedex-build"}), timeout=30) as r:
                return json.load(r)
        except Exception:
            pass
    return None

def one(i):
    s = get(f"https://pokeapi.co/api/v2/pokemon-species/{i}") or {}
    p = get(f"https://pokeapi.co/api/v2/pokemon/{i}") or {}
    flags = (1 if s.get("is_legendary") else 0) | (2 if s.get("is_mythical") else 0) | (4 if i in UB else 0)
    return i, [s.get("capture_rate", 45), p.get("weight", 100), flags]

with cf.ThreadPoolExecutor(24) as ex:
    rows = dict(ex.map(one, range(1, 1026)))
out = {str(i): rows[i] for i in range(1, 1026)}
json.dump(out, open("data/catch-rates.json", "w"), separators=(",", ":"))
print(len(out), out["1"], out["150"], out["25"])

"""Generate narrator clips with Kokoro from narration/texts.json.

Run with the Kokoro venv:  ~/kokoro-tts/Scripts/python scripts/narration_tts.py
Only missing clips are generated. Runs below-normal priority on 2 threads so the
laptop stays usable. Output: narration/<voice>/<hash>.webm (Opus 32 kbps mono).
"""
import json, os, subprocess, sys, ctypes
from pathlib import Path

if os.name == "nt":
    ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)  # BELOW_NORMAL
import torch
torch.set_num_threads(int(os.environ.get("NARRATION_THREADS", "2")))
import numpy as np
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parent.parent
VOICES = {"female": "af_heart", "male": "am_puck"}
texts = json.loads((ROOT / "narration" / "texts.json").read_text(encoding="utf8"))

# Correct pronunciations for "Pokémon" and names Kokoro gets wrong, fed to the
# model as inline phonemes: [Pikachu](/pˈikəʧˌu/). The on-screen text and the
# clip hash stay the same; only what the voice reads changes.
import re
PRON = json.loads((ROOT / "scripts" / "narration-pronunciations.json").read_text(encoding="utf8"))
PRON_RE = re.compile(r"(?<![\w’'-])(" + "|".join(re.escape(k) for k in sorted(PRON, key=len, reverse=True))
                     + r")([’']s(?!\w))?(?!\w|-[A-Z0-9]|[’'](?!s))")

# Older games print names in capitals ("ABSOL"), which Kokoro spells out letter
# by letter. Real initialisms stay as they are. Also drops soft-hyphen line breaks.
CAPS_RE = re.compile(r"(?<![^\W\d_])[A-Z][A-Zé]+(?![a-z])")
INITIALISMS = {"DNA", "UFO", "UB", "KO", "TM", "HM", "TV", "PC"}
TYPOS = {"Mawhile": "Mawile"}

def decap(m):
    w = m.group(0)
    if w in INITIALISMS:
        return w
    w = w.capitalize()
    return TYPOS.get(w, w)

def phonemes(m):
    word, owns = m.group(1), m.group(2) or ""
    ph = PRON[word]
    if owns:  # possessive: say the name and its "s" as one word
        ph += "ᵻz" if ph[-1] in "szʃʒʧʤ" else "s" if ph[-1] in "ptkfθ" else "z"
    return f"[{word}{owns}](/{ph}/)"

def spoken(text):
    text = CAPS_RE.sub(decap, re.sub("\u00ad\\s*", "", text))
    return PRON_RE.sub(phonemes, text)
pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")

ONLY = os.environ.get("NARRATION_VOICE")  # run one voice per process to use more cores
for folder, voice in VOICES.items():
    if ONLY and ONLY != folder:
        continue
    out = ROOT / "narration" / folder
    out.mkdir(parents=True, exist_ok=True)
    todo = [(h, t) for h, t in texts.items() if not (out / f"{h}.webm").exists()]
    for i, (h, text) in enumerate(todo, 1):
        audio = np.concatenate([a.numpy() if hasattr(a, "numpy") else a for _, _, a in pipe(spoken(text), voice=voice, speed=0.95)])
        pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
        tmp = out / f"{h}.tmp.webm"
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "-",
                        "-c:a", "libopus", "-b:a", "32k", "-f", "webm", str(tmp)], input=pcm, check=True)
        tmp.replace(out / f"{h}.webm")
        if i % 25 == 0 or i == len(todo):
            print(f"{folder}: {i}/{len(todo)}", flush=True)

# Publish only lines that now have a clip in every voice folder
voiced = [h for h in texts if all((ROOT / "narration" / f / f"{h}.webm").exists() for f in VOICES)]
(ROOT / "narration" / "index.json").write_text(json.dumps(voiced, separators=(",", ":")), encoding="utf8")
print(f"index.json: {len(voiced)}/{len(texts)} lines voiced", flush=True)

// ==========================================
// CHIPTUNE: original 8-bit background loops, synthesized live with Web Audio
// (square lead, pulse harmony, triangle bass, noise drums). No audio files.
// ==========================================

const MUTE_KEY = "quiz_music_muted";

// Note helper: "C4" -> frequency. "-" = rest, "." = hold previous note.
const NOTE_INDEX = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
function freq(note) {
  const m = /^([A-G]#?)(\d)$/.exec(note);
  if (!m) return 0;
  const semis = NOTE_INDEX[m[1]] + (Number(m[2]) + 1) * 12;
  return 440 * Math.pow(2, (semis - 69) / 12);
}
const seq = (str) => str.trim().split(/\s+/);

// Builders for the region/battle themes: one root per bar becomes an
// octave-bouncing bass, one note per half bar a held pulse harmony.
const octBass = (roots) =>
  seq(roots).flatMap((r) => {
    const up = r.slice(0, -1) + (Number(r.slice(-1)) + 1);
    return [r, "-", up, "-", r, "-", up, "-", r, "-", up, "-", r, "-", up, "-"];
  });
const gallopBass = (roots) =>
  seq(roots).flatMap((r) => [r, r, "-", r, r, "-", r, r, "-", r, r, "-", r, "-", r, "-"]);
const pads = (notes) => seq(notes).flatMap((n) => [n, "-", "-", "-", "-", "-", "-", "-"]);
const DRUMS = {
  march: seq("K - H - S - H - K - H K S - H -"),
  shuffle: seq("K - - H S - H - K - K H S - H -"),
  rock: seq("K - H K S - H K K - H K S - S H"),
  island: seq("K - - H - - S - K - - H S - H -"),
  half: seq("K - - - - - H - S - - - - - H -"),
  drive: seq("K H H K S H H H K H K H S H S S"),
};
const theme = (bpm, lead, harmony, bass, drums, extra = {}) => ({
  bpm, lead: seq(lead), harmony: pads(harmony), bass, drums: DRUMS[drums], ...extra,
});

// Each track: 16th-note steps. All melodies are original compositions.
const TRACKS = {
  // Dex Rush: bright, driving "route" feel in C major
  rush: {
    bpm: 148,
    lead: seq(`
      E5 . G5 . C6 . G5 .  A5 . G5 E5 D5 . C5 .
      D5 . E5 . F5 . A5 .  G5 . . . E5 . - -
      E5 . G5 . C6 . D6 .  E6 . D6 C6 A5 . G5 .
      F5 . A5 . G5 . D5 .  C5 . . . - - - -
    `),
    harmony: seq(`
      C5 - - - E5 - - -  F5 - - - E5 - - -
      B4 - - - D5 - - -  C5 - - - B4 - - -
      C5 - - - E5 - - -  A4 - - - F5 - - -
      D5 - - - B4 - - -  C5 - - - - - - -
    `),
    bass: seq(`
      C3 - C4 - C3 - C4 -  F2 - F3 - F2 - F3 -
      G2 - G3 - G2 - G3 -  C3 - C4 - C3 - C4 -
      A2 - A3 - A2 - A3 -  F2 - F3 - F2 - F3 -
      G2 - G3 - G2 - B2 -  C3 - G2 - C3 - - -
    `),
    drums: seq(`
      K - H - S - H -  K - H K S - H -
      K - H - S - H -  K - H K S - H H
      K - H - S - H -  K - H K S - H -
      K - H - S - H -  K K S - S S S S
    `),
  },
  // ---- Region themes (Dex Rush, Battle Sim, Catching Sim), all original ----
  gen1: theme(140, `
    G4 . B4 . D5 . G5 .  F#5 . E5 . D5 . B4 .
    C5 . E5 . G5 . E5 .  D5 . . . - - - -
    G4 . B4 . D5 . B5 .  A5 . G5 . F#5 . A5 .
    G5 . D5 . B4 . A4 .  G4 . . . - - - -`,
    "B4 D5 C5 B4 B4 D5 C5 B4", octBass("G2 C3 G2 D3"), "march"),
  gen2: theme(132, `
    D5 . E5 . F#5 . A5 .  B5 . A5 . F#5 . E5 .
    D5 . . . B4 . A4 .  B4 . D5 . E5 . . .
    F#5 . A5 . B5 . D6 .  B5 . A5 . F#5 . A5 .
    E5 . D5 . B4 . E5 .  D5 . . . - - - -`,
    "F#4 A4 G4 B4 A4 D5 G4 F#4", octBass("D3 G2 B2 A2"), "shuffle"),
  gen3: theme(150, `
    A4 . C#5 E5 . . A5 .  G#5 . E5 . F#5 . . .
    E5 . C#5 . D5 . F#5 .  E5 . . . - - C#5 D5
    E5 . A5 . B5 . C#6 .  B5 . A5 . F#5 . E5 .
    D5 . F#5 . E5 . B4 .  A4 . . . - - - -`,
    "C#5 E5 D5 F#4 C#5 E5 B4 C#5", octBass("A2 D3 A2 E2"), "island"),
  gen4: theme(116, `
    D5 . . . F5 . A5 .  G5 . F5 . E5 . . .
    F5 . E5 . D5 . C5 .  A4 . . . - - - -
    D5 . F5 . A5 . C6 .  A#5 . A5 . G5 . A5 .
    F5 . E5 . C#5 . E5 .  D5 . . . - - - -`,
    "F4 A4 A#4 D5 F4 A4 E4 F4", octBass("D3 A#2 F2 A2"), "half"),
  gen5: theme(156, `
    E5 . G5 . B5 . E5 .  D5 . E5 . G5 . A5 .
    B5 . . . A5 . G5 .  F#5 . . . D5 . . .
    E5 . G5 . B5 . E6 .  D6 . B5 . A5 . G5 .
    F#5 . G5 . A5 . F#5 .  E5 . . . - - - -`,
    "G4 B4 C5 E5 D5 F#5 B4 G4", octBass("E2 C3 D3 B2"), "drive"),
  gen6: theme(128, `
    F5 . A5 . C6 . A5 .  A#5 . . . G5 . . .
    A5 . G5 . F5 . E5 .  F5 . . . - - - -
    C5 . F5 . A5 . C6 .  D6 . C6 . A#5 . A5 .
    G5 . A#5 . A5 . E5 .  F5 . . . - - - -`,
    "A4 C5 A#4 D5 A4 C5 E4 F4", octBass("F2 A#2 F2 C3"), "march"),
  gen7: theme(112, `
    E5 . - G5 . - A5 .  G5 . E5 . D5 . C5 .
    D5 . - E5 . - G5 .  E5 . . . - - - -
    C6 . - A5 . - G5 .  E5 . G5 . A5 . G5 .
    E5 . D5 . C5 . D5 .  C5 . . . - - - -`,
    "E4 G4 F4 A4 E4 G4 G4 E4", octBass("C3 F2 A2 G2"), "island"),
  gen8: theme(160, `
    G5 . . G5 A#5 . G5 .  F5 . D5 . F5 . G5 .
    A#5 . C6 . A#5 . A5 .  G5 . . . - - - -
    D6 . . D6 C6 . A#5 .  A5 . F5 . A5 . A#5 .
    C6 . A#5 . A5 . F#5 .  G5 . . . - - - -`,
    "D5 A#4 D#5 C5 D5 A#4 C5 D5", gallopBass("G2 D#3 F2 D3"), "rock"),
  gen9: theme(136, `
    A4 . C#5 . E5 . A5 .  G5 . E5 . F#5 . . .
    E5 . D5 . C#5 . B4 .  C#5 . . . - - - -
    A5 . . . G5 . E5 .  D5 . E5 . F#5 . G5 .
    A5 . E5 . C#5 . B4 .  A4 . . . - - - -`,
    "C#5 E5 B4 G4 E4 G4 E4 C#5", octBass("A2 E2 G2 E2"), "shuffle"),

  // ---- Battle Sim: Gym Leaders / Elite Four, and Champions ----
  gym: theme(168, `
    E5 F#5 G5 . E5 F#5 G5 .  B5 . A5 . G5 . F#5 .
    E5 F#5 G5 . E5 F#5 G5 .  C6 . B5 . A5 . . .
    A5 B5 C6 . A5 B5 C6 .  E6 . D6 . C6 . B5 .
    A5 . G5 . F#5 . D#5 .  E5 . . . - - - -`,
    "B4 G4 C5 A4 E5 C5 F#4 G4", gallopBass("E2 E2 A2 B2"), "rock"),
  champion: theme(176, `
    D5 . A5 . D6 . C6 .  A#5 . A5 . G5 . A5 .
    F5 . G5 . A5 . A#5 .  C6 . . . A5 . . .
    D6 . C6 . A#5 . A5 .  G5 . A#5 . D6 . F6 .
    E6 . D6 . C#6 . A5 .  D6 . . . - - - -`,
    "F4 A4 G4 C5 A#4 G4 E4 F4", gallopBass("D2 A#2 G2 A2"), "drive"),

  // ---- One-shot jingles (play once, then stop) ----
  victory: theme(150, `
    C5 E5 G5 C6 . . G5 .  A5 . . . B5 . . .
    C6 . . . . . . .  - - - - - - - -`,
    "E5 F5 G5 -", octBass("C3 G2"), "march", { once: true }),
  defeat: theme(96, `
    E5 . . . D#5 . . .  D5 . . . C#5 . . .
    C5 . . . . . . .  - - - - - - - -`,
    "C5 B4 A4 -", seq("A2 - - - G#2 - - - G2 - - - F#2 - - - F2 - - - - - - - - - - - - - - -"), "half", { once: true }),
  // Who's That: playful, mysterious minor groove in A minor
  whos: {
    bpm: 126,
    lead: seq(`
      A4 . C5 . E5 . D5 .  C5 . B4 . A4 . - -
      F4 . A4 . C5 . B4 .  A4 . G#4 . E4 . - -
      A4 . C5 . E5 . A5 .  G5 . E5 . D5 . C5 .
      D5 . B4 . G#4 . B4 .  A4 . . . - - - -
    `),
    harmony: seq(`
      E4 - - - - - - -  E4 - - - - - - -
      C4 - - - - - - -  B3 - - - - - - -
      E4 - - - - - - -  C4 - - - - - - -
      F4 - - - - - - -  E4 - - - - - - -
    `),
    bass: seq(`
      A2 - - A2 E3 - A2 -  A2 - - A2 E3 - A2 -
      F2 - - F2 C3 - F2 -  E2 - - E2 B2 - E2 -
      A2 - - A2 E3 - A2 -  C3 - - C3 G3 - C3 -
      D3 - - D3 A3 - D3 -  E2 - - E2 G#2 - E2 -
    `),
    drums: seq(`
      K - - H S - H -  K - K H S - H -
      K - - H S - H -  K - K H S - H H
      K - - H S - H -  K - K H S - H -
      K - - H S - H -  K - K - S S - S
    `),
  },
};

let ctx = null;
let master = null;
let noiseBuffer = null;
let current = null; // { name, step, nextTime, timer }
let muted = localStorage.getItem(MUTE_KEY) === "1";

// Per-channel volume (0-1) and mute, set from the sliders in Settings
const readVol = (k) => {
  const v = parseFloat(localStorage.getItem(k));
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
};
let musicVol = readVol("music_volume");
let sfxVol = readVol("sfx_volume");
let musicOff = localStorage.getItem("music_off") === "1";
let sfxOff = localStorage.getItem("sfx_off") === "1";
const MUSIC_LEVEL = 0.55;
const musicLevel = () => (muted || musicOff ? 0 : MUSIC_LEVEL * musicVol);
const sfxSilent = () => muted || sfxOff || sfxVol === 0;
const listeners = new Set();

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return ctx;
}

function playTone(type, f, time, dur, vol, duty) {
  if (!f) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  if (duty && type === "square") {
    // Pulse wave via periodic wave for a classic handheld timbre
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
  } else {
    osc.type = type;
  }
  osc.frequency.setValueAtTime(f, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(vol, time + 0.008);
  gain.gain.setValueAtTime(vol, time + dur * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(gain).connect(master);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}

function playDrum(kind, time) {
  if (kind === "K") {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);
    gain.gain.setValueAtTime(0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(gain).connect(master);
    osc.start(time);
    osc.stop(time + 0.16);
    return;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const isSnare = kind === "S";
  filter.type = isSnare ? "bandpass" : "highpass";
  filter.frequency.value = isSnare ? 1800 : 7000;
  const len = isSnare ? 0.12 : 0.04;
  gain.gain.setValueAtTime(isSnare ? 0.22 : 0.08, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + len);
  src.connect(filter).connect(gain).connect(master);
  src.start(time);
  src.stop(time + len + 0.02);
}

// Length (in steps) a note is held, counting following "." markers
function holdLength(line, i) {
  let n = 1;
  while (line[(i + n) % line.length] === "." && n < line.length) n++;
  return n;
}

function scheduleStep(track, step, time) {
  const stepDur = 60 / track.bpm / 4;
  const i = step % track.lead.length;
  const lead = track.lead[i];
  if (lead !== "-" && lead !== ".") playTone("square", freq(lead), time, stepDur * holdLength(track.lead, i) * 0.95, 0.07, 0.25);
  const h = track.harmony[i % track.harmony.length];
  if (h !== "-" && h !== ".") playTone("square", freq(h), time, stepDur * 3.5, 0.035, 0.125);
  const b = track.bass[i % track.bass.length];
  if (b !== "-" && b !== ".") playTone("triangle", freq(b), time, stepDur * 1.6, 0.16);
  const d = track.drums[i % track.drums.length];
  if (d !== "-") playDrum(d, time);
}

function scheduler() {
  if (!current) return;
  const track = TRACKS[current.name];
  const stepDur = 60 / track.bpm / 4;
  while (current && current.nextTime < ctx.currentTime + 0.12) {
    const t = TRACKS[current.name];
    const len = t.lead.length;
    if (current.step > 0 && current.step % len === 0) {
      if (t.once) {
        stopMusic();
        return;
      }
      // Region playlist: after two passes, move to the next picked gen on
      // the same beat grid, so the change is gapless
      if (current.playlist && current.playlist.length > 1 && current.step / len >= 2) {
        current.pi = (current.pi + 1) % current.playlist.length;
        current.name = current.playlist[current.pi];
        current.step = 0;
        continue;
      }
    }
    scheduleStep(t, current.step, current.nextTime);
    current.step++;
    current.nextTime += 60 / t.bpm / 4;
  }
}

function fadeTo(value, seconds = 0.4) {
  if (!ctx) return;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(value, now + seconds);
}

export function playMusic(name) {
  if (!TRACKS[name] || !ensureContext()) return;
  if (ctx.state === "suspended") ctx.resume();
  if (current?.name === name) {
    fadeTo(musicLevel());
    return;
  }
  stopMusic(true);
  duckBg(true);
  current = { name, step: 0, nextTime: ctx.currentTime + 0.05, timer: null };
  current.timer = setInterval(scheduler, 25);
  scheduler();
  fadeTo(musicLevel(), 0.6);
}

export function stopMusic(immediate = false) {
  stopPlaylist(immediate);
  if (!current) return;
  const old = current;
  current = null;
  duckBg(false);
  if (immediate || !ctx) {
    clearInterval(old.timer);
    if (master) master.gain.value = 0;
    scheduleIdleSuspend();
    return;
  }
  fadeTo(0, 0.35);
  setTimeout(() => clearInterval(old.timer), 400);
  scheduleIdleSuspend();
}

export function isMusicMuted() {
  return muted;
}

export function setMusicMuted(value) {
  muted = Boolean(value);
  localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  if (current) fadeTo(musicLevel(), 0.25);
  updateBgVolume();
  updateGenVolume();
  listeners.forEach((fn) => fn(muted));
}

export function onMusicMuteChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Small speaker toggle button markup shared by both games */
export function musicToggleHtml(extraClass = "") {
  return `<button type="button" class="music-toggle ${extraClass} ${muted ? "muted" : ""}" data-music-toggle aria-pressed="${!muted}" aria-label="${muted ? "Turn sound on" : "Turn sound off"}" title="${muted ? "Sound off" : "Sound on"}">
    <i class="fa-solid ${muted ? "fa-volume-xmark" : "fa-music"}" aria-hidden="true"></i>
  </button>`;
}

export function syncMusicToggles() {
  document.querySelectorAll("[data-music-toggle]").forEach((btn) => {
    btn.classList.toggle("muted", muted);
    btn.setAttribute("aria-pressed", String(!muted));
    btn.setAttribute("aria-label", muted ? "Turn sound on" : "Turn sound off");
    btn.title = muted ? "Sound off" : "Sound on";
    const icon = btn.querySelector("i");
    if (icon) icon.className = `fa-solid ${muted ? "fa-volume-xmark" : "fa-music"}`;
    const label = btn.querySelector("[data-music-toggle-label]");
    if (label) label.textContent = muted ? "Music & sounds off" : "Music & sounds on";
  });
  syncVolumeControls();
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-music-toggle]");
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  setMusicMuted(!muted);
  syncMusicToggles();
}, true);

// ---- Settings: volume sliders + instant mute buttons ----
export function setChannelVolume(kind, value) {
  const v = Math.min(1, Math.max(0, value));
  if (kind === "music") {
    musicVol = v;
    localStorage.setItem("music_volume", String(v));
    if (current) fadeTo(musicLevel(), 0.08);
    updateGenVolume();
    updateBgVolume();
  } else {
    sfxVol = v;
    localStorage.setItem("sfx_volume", String(v));
    if (sfxGain) sfxGain.gain.value = 0.9 * v;
  }
}

export function setChannelOff(kind, off) {
  if (kind === "music") {
    musicOff = off;
    localStorage.setItem("music_off", off ? "1" : "0");
  } else {
    sfxOff = off;
    localStorage.setItem("sfx_off", off ? "1" : "0");
  }
  // Turning a channel back on also lifts the in-game "all sound off" switch
  if (!off && muted) setMusicMuted(false);
  if (current) fadeTo(musicLevel(), 0.2);
  updateGenVolume();
  updateBgVolume();
  syncMusicToggles();
}

function syncVolumeControls() {
  [["music", musicVol, musicOff], ["sfx", sfxVol, sfxOff]].forEach(([kind, vol, off]) => {
    const slider = document.getElementById(`${kind}-volume`);
    if (slider && document.activeElement !== slider) slider.value = String(Math.round(vol * 100));
    const silent = muted || off || vol === 0;
    if (slider) slider.closest(".volume-row")?.classList.toggle("is-muted", silent);
    const btn = document.querySelector(`[data-vol-mute="${kind}"]`);
    if (!btn) return;
    const name = kind === "music" ? "music" : "sound effects";
    btn.setAttribute("aria-pressed", String(silent));
    btn.setAttribute("aria-label", silent ? `Unmute ${name}` : `Mute ${name}`);
    btn.title = btn.getAttribute("aria-label");
    const icon = btn.querySelector("i");
    if (icon) icon.className = `fa-solid ${silent ? "fa-volume-xmark" : vol < 0.5 ? "fa-volume-low" : "fa-volume-high"}`;
  });
}

document.addEventListener("input", (e) => {
  const m = e.target.id?.match(/^(music|sfx)-volume$/);
  if (!m) return;
  const kind = m[1];
  const v = Number(e.target.value) / 100;
  setChannelVolume(kind, v);
  // Dragging the slider up un-mutes that channel
  if (v > 0 && (kind === "music" ? musicOff : sfxOff)) setChannelOff(kind, false);
  else if (v > 0 && muted) setMusicMuted(false);
  syncMusicToggles();
});
document.addEventListener("change", (e) => {
  if (e.target.id === "sfx-volume") playSfx("click");
});
document.addEventListener("click", (e) => {
  const btn = e.target.closest?.("[data-vol-mute]");
  if (!btn) return;
  const kind = btn.dataset.volMute;
  const vol = kind === "music" ? musicVol : sfxVol;
  const silent = muted || (kind === "music" ? musicOff : sfxOff) || vol === 0;
  if (silent && vol === 0) setChannelVolume(kind, 0.5);
  setChannelOff(kind, !silent);
});
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", syncVolumeControls, { once: true });
else syncVolumeControls();

// Pause when the app goes to the background
document.addEventListener("visibilitychange", () => {
  const hidden = document.visibilityState === "hidden";
  if (hidden) {
    bgAudio?.pause();
    playlist?.audio.pause();
  } else {
    if (bgAudio && !bgDucked && !muted) bgAudio.play().catch(() => {});
    playlist?.audio.play().catch(() => {});
  }
  if (!ctx) return;
  if (hidden) ctx.suspend();
  else if (current) ctx.resume();
});

// ==========================================
// SOUND EFFECTS (share the same on/off button as the music)
// ==========================================
let sfxGain = null;

function ensureSfx() {
  if (!ensureContext()) return false;
  if (ctx.state === "suspended") ctx.resume();
  if (!sfxGain) {
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.9 * sfxVol;
    sfxGain.connect(ctx.destination);
  }
  return true;
}

function sfxTone(f, start, dur, { type = "square", vol = 0.12, duty = 0.5, slideTo = 0 } = {}) {
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  if (type === "square" && duty !== 0.5) {
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
  } else {
    osc.type = type;
  }
  osc.frequency.setValueAtTime(f, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(sfxGain);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Filtered slice of the drum kit's white-noise buffer, for key clicks
function sfxNoise(start, dur, { vol = 0.1, freq = 3000, q = 0.9, type = "bandpass" } = {}) {
  if (!noiseBuffer) return;
  const t = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(sfxGain);
  src.start(t, Math.random() * 0.4);
  src.stop(t + dur + 0.01);
}

const SFX = {
  // Mechanical keyboard: sharp switch click, then the low "thock" of the keycap
  key() {
    const pitch = 0.92 + Math.random() * 0.16;
    sfxNoise(0, 0.018, { vol: 0.16, freq: 4200 * pitch, q: 1.4 });
    sfxNoise(0.008, 0.045, { vol: 0.12, freq: 420 * pitch, q: 1.1, type: "lowpass" });
    sfxTone(150 * pitch, 0.006, 0.04, { type: "sine", vol: 0.08 });
  },
  // Quick rising two-note chirp
  correct() {
    sfxTone(freq("E6"), 0, 0.07, { duty: 0.25 });
    sfxTone(freq("B6"), 0.06, 0.14, { duty: 0.25 });
  },
  // Bright three-note jingle for a correct Who's That guess
  win() {
    ["C6", "E6", "G6"].forEach((n, i) => sfxTone(freq(n), i * 0.08, 0.1, { duty: 0.25 }));
    sfxTone(freq("C7"), 0.24, 0.3, { duty: 0.25, vol: 0.1 });
  },
  // Low descending buzz
  wrong() {
    sfxTone(freq("D4"), 0, 0.14, { duty: 0.5, vol: 0.1 });
    sfxTone(freq("A3"), 0.12, 0.26, { duty: 0.5, vol: 0.1, slideTo: freq("F3") });
  },
  // Soft blip for buttons / generation complete
  blip() {
    sfxTone(freq("A5"), 0, 0.05, { duty: 0.125, vol: 0.07 });
  },
  genDone() {
    ["G5", "C6", "E6", "G6", "C7"].forEach((n, i) => sfxTone(freq(n), i * 0.06, 0.12, { duty: 0.25, vol: 0.09 }));
  },
  // Very soft UI click for every button on the site
  click() {
    sfxTone(freq("E6"), 0, 0.035, { duty: 0.125, vol: 0.035, slideTo: freq("A6") });
  },
  // Clock tick for the last seconds
  tick() {
    sfxTone(1800, 0, 0.03, { type: "square", duty: 0.125, vol: 0.05 });
  },
  // Victory fanfare
  fanfare() {
    const notes = [["C5", 0, 0.12], ["C5", 0.13, 0.12], ["C5", 0.26, 0.12], ["C5", 0.39, 0.3], ["G#4", 0.72, 0.3], ["A#4", 1.05, 0.3], ["C5", 1.38, 0.15], ["A#4", 1.55, 0.1], ["C5", 1.68, 0.6]];
    notes.forEach(([n, s, d]) => sfxTone(freq(n) * 2, s, d, { duty: 0.25, vol: 0.11 }));
    [["C3", 0], ["G#2", 0.72], ["A#2", 1.05], ["C3", 1.38]].forEach(([n, s]) => sfxTone(freq(n), s, 0.32, { type: "triangle", vol: 0.25 }));
  },
  // Run over (time up / gave up)
  end() {
    ["G5", "E5", "C5", "G4"].forEach((n, i) => sfxTone(freq(n), i * 0.12, 0.16, { duty: 0.5, vol: 0.09 }));
  },
  // ---- Battle sim ----
  // Poké Ball thrown (rising whistle) and popping open
  ballThrow() {
    sfxTone(600, 0, 0.32, { type: "triangle", vol: 0.12, slideTo: 1500 });
  },
  ballPop() {
    sfxNoise(0, 0.12, { vol: 0.22, freq: 2400, q: 0.7 });
    sfxTone(freq("C6"), 0.02, 0.08, { duty: 0.25, vol: 0.08 });
    sfxTone(freq("G6"), 0.08, 0.14, { duty: 0.25, vol: 0.08 });
  },
  // Damage thuds: normal, super effective (double hit), not very effective
  hit() {
    sfxNoise(0, 0.14, { vol: 0.3, freq: 900, q: 0.6, type: "lowpass" });
    sfxTone(180, 0, 0.12, { type: "square", vol: 0.08, slideTo: 70 });
  },
  hitSuper() {
    sfxNoise(0, 0.12, { vol: 0.34, freq: 1200, q: 0.6, type: "lowpass" });
    sfxTone(220, 0, 0.1, { type: "square", vol: 0.1, slideTo: 80 });
    sfxNoise(0.13, 0.18, { vol: 0.34, freq: 800, q: 0.6, type: "lowpass" });
    sfxTone(160, 0.13, 0.16, { type: "square", vol: 0.1, slideTo: 50 });
  },
  hitWeak() {
    sfxNoise(0, 0.08, { vol: 0.16, freq: 1800, q: 0.9 });
  },
  // Falling slide when a Pokémon faints
  faint() {
    sfxTone(freq("E5"), 0, 0.7, { duty: 0.25, vol: 0.09, slideTo: freq("C3") });
  },
  // Low-HP warning beeps
  lowHp() {
    [0, 0.22, 0.44].forEach((s) => sfxTone(freq("B5"), s, 0.12, { duty: 0.5, vol: 0.06 }));
  },
  // Move sounds by element
  fxFire() {
    for (let i = 0; i < 5; i++) sfxNoise(i * 0.07, 0.12, { vol: 0.16, freq: 600 + Math.random() * 900, q: 0.8 });
  },
  fxWater() {
    [0, 0.08, 0.16, 0.24].forEach((s, i) => sfxTone(500 + i * 140, s, 0.07, { type: "sine", vol: 0.12, slideTo: 1100 + i * 160 }));
  },
  fxZap() {
    for (let i = 0; i < 4; i++) sfxTone(1800 - i * 200, i * 0.06, 0.06, { duty: 0.125, vol: 0.07, slideTo: 300 });
    sfxNoise(0, 0.3, { vol: 0.12, freq: 5000, q: 0.5, type: "highpass" });
  },
  fxIce() {
    ["E7", "B6", "G7", "D7"].forEach((n, i) => sfxTone(freq(n), i * 0.05, 0.16, { type: "triangle", vol: 0.07 }));
  },
  fxWind() {
    sfxNoise(0, 0.42, { vol: 0.2, freq: 1400, q: 2.2 });
  },
  fxRumble() {
    sfxNoise(0, 0.6, { vol: 0.34, freq: 260, q: 0.7, type: "lowpass" });
    sfxTone(70, 0, 0.5, { type: "triangle", vol: 0.25, slideTo: 40 });
  },
  fxPsy() {
    sfxTone(300, 0, 0.5, { type: "sine", vol: 0.12, slideTo: 1200 });
    sfxTone(310, 0, 0.5, { type: "sine", vol: 0.1, slideTo: 900 });
  },
  fxDark() {
    sfxTone(220, 0, 0.4, { type: "sawtooth", vol: 0.06, slideTo: 90 });
  },
  fxSparkle() {
    ["C7", "E7", "G7", "C8"].forEach((n, i) => sfxTone(freq(n), i * 0.06, 0.1, { duty: 0.25, vol: 0.05 }));
  },
  fxSlash() {
    sfxNoise(0, 0.1, { vol: 0.24, freq: 3500, q: 1.2 });
    sfxNoise(0.09, 0.1, { vol: 0.2, freq: 2800, q: 1.2 });
  },
  fxBeam() {
    sfxTone(900, 0, 0.4, { duty: 0.25, vol: 0.06, slideTo: 1400 });
    sfxTone(450, 0, 0.4, { type: "triangle", vol: 0.1 });
  },
};

// Put the audio engine to sleep once nothing has played for a while, so an
// idle page doesn't keep Chrome's audio pipeline busy. Not after every click:
// waking the audio device back up on the next click can stutter on laptops.
let idleTimer = null;
function scheduleIdleSuspend() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!current && ctx && ctx.state === "running") ctx.suspend();
  }, 30000);
}

// Creating the audio engine blocks the page for ~0.5 s on Windows. Do it while
// the page is idle after loading, not inside the first button click.
function warmUpAudio() {
  if (ctx) return;
  if (ensureContext()) scheduleIdleSuspend();
}
function scheduleAudioWarmUp() {
  setTimeout(() => {
    if ("requestIdleCallback" in window) requestIdleCallback(warmUpAudio, { timeout: 5000 });
    else warmUpAudio();
  }, 2500);
}
if (document.readyState === "complete") scheduleAudioWarmUp();
else window.addEventListener("load", scheduleAudioWarmUp, { once: true });

// 0..1 loudness for one-off clips (battle cries) that use plain <audio>
export function sfxLevel() {
  return sfxSilent() ? 0 : sfxVol;
}

export function playSfx(name) {
  if (sfxSilent() || !SFX[name] || !ensureSfx()) return;
  SFX[name]();
  scheduleIdleSuspend();
}

// Subtle chiptune click on every button across the site
const CLICKABLE = 'button, [role="button"], a[href], .pokemon-card, .qh-chip, .evo-node, summary';
document.addEventListener("click", (e) => {
  const el = e.target.closest?.(CLICKABLE);
  if (!el || el.disabled || el.matches("[data-music-toggle]") || el.closest("[data-no-click-sfx]")) return;
  playSfx("click");
}, true);

// ==========================================
// MAIN BACKGROUND SONG + GENERATION PLAYLIST
// Both stream through plain <audio> elements: the browser decodes a few
// seconds at a time instead of holding the whole song as raw samples
// (a decoded buffer of the main loop alone was ~12-27 MB of RAM).
// ==========================================
const BG_URL = "./audio/main-bg.webm";
// The file is 0.25 s of silence, one 70.63 s loop of the song, then a 1 s copy
// of the loop's start, so jumping back exactly one loop length is seamless.
const BG_LOOP_START = 0.25;
const BG_LOOP_SECONDS = 70.63;
const BG_VOLUME = 0.22;
let bgAudio = null;
let bgDucked = false;
let voiceDucked = false;
let bgLoopTimer = null;
let bgFadeTimer = null;

function bgTarget() {
  return muted || bgDucked || musicOff ? 0 : BG_VOLUME * musicVol * (voiceDucked ? 0.35 : 1);
}

// Wake up just before the loop end and jump back; one timer per loop, no polling
function scheduleBgLoop() {
  clearTimeout(bgLoopTimer);
  if (!bgAudio || bgAudio.paused) return;
  const end = BG_LOOP_START + BG_LOOP_SECONDS;
  const wait = (end - bgAudio.currentTime) * 1000 - 30;
  bgLoopTimer = setTimeout(() => {
    if (!bgAudio) return;
    if (bgAudio.currentTime >= end - 0.06) bgAudio.currentTime -= BG_LOOP_SECONDS;
    scheduleBgLoop();
  }, Math.max(0, wait));
}

function updateBgVolume() {
  if (!bgAudio) return;
  clearInterval(bgFadeTimer);
  const target = bgTarget();
  if (target > 0 && bgAudio.paused && document.visibilityState === "visible") bgAudio.play().catch(() => {});
  const start = bgAudio.volume;
  let step = 0;
  bgFadeTimer = setInterval(() => {
    step++;
    bgAudio.volume = Math.max(0, Math.min(1, start + (target - start) * (step / 10)));
    if (step >= 10) {
      clearInterval(bgFadeTimer);
      // Fully faded out: pause so the decoder and audio output go idle
      if (target === 0) bgAudio.pause();
    }
  }, 40);
}

// Narrator clips: dip the main song while the voice talks
export function duckForVoice(on) {
  voiceDucked = on;
  updateBgVolume();
}

function duckBg(on) {
  bgDucked = on;
  updateBgVolume();
}

function startBgMusic() {
  if (bgAudio) return;
  bgAudio = new Audio(BG_URL);
  bgAudio.preload = "auto";
  bgAudio.volume = 0;
  bgAudio.addEventListener("playing", scheduleBgLoop);
  bgAudio.addEventListener("seeked", scheduleBgLoop);
  bgAudio.addEventListener("pause", () => clearTimeout(bgLoopTimer));
  bgAudio.addEventListener("ended", () => {
    bgAudio.currentTime = BG_LOOP_START;
    bgAudio.play().catch(() => {});
  });
  bgAudio.addEventListener("loadedmetadata", () => {
    if (bgAudio.currentTime < BG_LOOP_START) bgAudio.currentTime = BG_LOOP_START;
  }, { once: true });
  if (bgTarget() === 0) return;
  bgAudio.play().then(updateBgVolume).catch(() => {
    // Autoplay blocked until the user interacts: start on the first gesture
    const retry = () => {
      ["pointerdown", "keydown", "touchstart"].forEach((t) => document.removeEventListener(t, retry));
      if (bgTarget() > 0) bgAudio.play().then(updateBgVolume).catch(() => {});
    };
    ["pointerdown", "keydown", "touchstart"].forEach((t) => document.addEventListener(t, retry, { passive: true }));
  });
}

// The main background song was removed: music now comes from the games and
// the upcoming PokéRadio. bgAudio stays null, so the bg helpers are no-ops.

// Region themes: each picked gen is an original chiptune loop, synthesized
// live (no audio files). Several gens play in turn, two passes each.
let playlist = null; // kept for the visibility/volume hooks; always null now
function updateGenVolume() {}

export function playGenPlaylist(gens) {
  const list = [...gens].map(Number).filter((g) => g >= 1 && g <= 9).sort((a, b) => a - b);
  if (!list.length) return;
  const names = list.map((g) => `gen${g}`);
  if (current?.playlist && current.playlist.join() === names.join()) return;
  playMusic(names[0]);
  if (current) {
    current.playlist = names;
    current.pi = 0;
  }
}

function stopPlaylist() {}

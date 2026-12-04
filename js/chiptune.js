// ==========================================
// CHIPTUNE: original 8-bit background loops, synthesized live with Web Audio
// (square lead, pulse harmony, triangle bass, noise drums), plus the app-wide
// background song (audio/main-bg.mp3) at the bottom of this file.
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
  while (current.nextTime < ctx.currentTime + 0.12) {
    scheduleStep(track, current.step, current.nextTime);
    current.step++;
    current.nextTime += stepDur;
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
    fadeTo(muted ? 0 : 0.55);
    return;
  }
  stopMusic(true);
  duckBg(true);
  current = { name, step: 0, nextTime: ctx.currentTime + 0.05, timer: null };
  current.timer = setInterval(scheduler, 25);
  scheduler();
  fadeTo(muted ? 0 : 0.55, 0.6);
}

export function stopMusic(immediate = false) {
  if (!current) {
    stopPlaylist(immediate);
    return;
  }
  stopPlaylist(immediate);
  const old = current;
  current = null;
  duckBg(false);
  if (immediate || !ctx) {
    clearInterval(old.timer);
    if (master) master.gain.value = 0;
    return;
  }
  fadeTo(0, 0.35);
  setTimeout(() => clearInterval(old.timer), 400);
}

export function isMusicMuted() {
  return muted;
}

export function setMusicMuted(value) {
  muted = Boolean(value);
  localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  if (current) fadeTo(muted ? 0 : 0.55, 0.25);
  updateBgGain(0.25);
  if (playlist) playlist.audio.muted = muted;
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
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-music-toggle]");
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  setMusicMuted(!muted);
  syncMusicToggles();
}, true);

// Pause when the app goes to the background
document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (document.visibilityState === "hidden") {
    ctx.suspend();
    playlist?.audio.pause();
  } else {
    if (current || bgSource) ctx.resume();
    playlist?.audio.play().catch(() => {});
  }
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
    sfxGain.gain.value = 0.9;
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

const SFX = {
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
};

export function playSfx(name) {
  if (muted || !SFX[name] || !ensureSfx()) return;
  SFX[name]();
}

// ==========================================
// MAIN BACKGROUND SONG: looped mp3 played quietly behind the whole app.
// The file is 0.25s of silence, one 70.63s loop of the song (crossfaded into
// itself), then a 1s copy of the loop's start. Any loop window of exactly
// BG_LOOP_SECONDS inside that copy is seamless, so starting the window at
// 0.5s keeps mp3 encoder delay and padding out of it.
// ==========================================
const BG_URL = "./audio/main-bg.webm";
const BG_LOOP_SECONDS = 70.63;
const BG_VOLUME = 0.22;
let bgGain = null;
let bgSource = null;
let bgDucked = false;
let bgLoading = false;

function bgTarget() {
  return muted || bgDucked ? 0 : BG_VOLUME;
}

function updateBgGain(seconds = 0.6) {
  if (!bgGain) return;
  const now = ctx.currentTime;
  bgGain.gain.cancelScheduledValues(now);
  bgGain.gain.setValueAtTime(bgGain.gain.value, now);
  bgGain.gain.linearRampToValueAtTime(bgTarget(), now + seconds);
}

function duckBg(on) {
  bgDucked = on;
  updateBgGain(on ? 0.3 : 1.2);
}

async function startBgMusic() {
  if (bgSource || bgLoading || !ensureContext()) return;
  bgLoading = true;
  try {
    if (ctx.state === "suspended") await ctx.resume();
    const res = await fetch(BG_URL);
    const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
    // Keep one mono channel only: a decoded stereo float buffer of the loop is
    // ~27 MB of RAM; quiet background music doesn't need the stereo image.
    const buffer = ctx.createBuffer(1, decoded.length, decoded.sampleRate);
    const mono = buffer.getChannelData(0);
    const left = decoded.getChannelData(0);
    const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : left;
    for (let i = 0; i < mono.length; i++) mono[i] = (left[i] + right[i]) * 0.5;
    const loopStart = 0.5;
    bgGain = ctx.createGain();
    bgGain.gain.value = 0;
    bgGain.connect(ctx.destination);
    bgSource = ctx.createBufferSource();
    bgSource.buffer = buffer;
    bgSource.loop = true;
    bgSource.loopStart = loopStart;
    bgSource.loopEnd = loopStart + BG_LOOP_SECONDS;
    bgSource.connect(bgGain);
    bgSource.start(0, 0.25);
    updateBgGain(2);
  } catch (err) {
    console.warn("Background music unavailable", err);
  } finally {
    bgLoading = false;
  }
}

// Browsers only allow audio after a user gesture: start on the first one
["pointerdown", "keydown", "touchstart"].forEach((type) =>
  document.addEventListener(type, startBgMusic, { once: true, passive: true })
);

// ==========================================
// GENERATION PLAYLIST: one Opus track per generation (audio/gen/gen-N.webm),
// all loudness-matched to -18 LUFS. Plays the picked gens in order, one after
// another, and loops back to the first; a single gen just repeats.
// ==========================================
const GEN_VOLUME = 0.5;
let playlist = null; // { gens, index, audio }

function playGenTrack() {
  const { gens, index, audio } = playlist;
  audio.src = `./audio/gen/gen-${gens[index]}.webm`;
  audio.play().catch(() => {});
}

export function playGenPlaylist(gens) {
  const list = [...gens].map(Number).filter((g) => g >= 1 && g <= 9).sort((a, b) => a - b);
  if (!list.length) return;
  if (playlist && playlist.gens.join() === list.join()) {
    playlist.audio.play().catch(() => {});
    return;
  }
  stopMusic(true);
  duckBg(true);
  const audio = new Audio();
  audio.preload = "auto";
  audio.volume = GEN_VOLUME;
  audio.muted = muted;
  audio.loop = list.length === 1;
  playlist = { gens: list, index: 0, audio };
  audio.addEventListener("ended", () => {
    if (!playlist || playlist.audio !== audio) return;
    playlist.index = (playlist.index + 1) % playlist.gens.length;
    playGenTrack();
  });
  playGenTrack();
}

function stopPlaylist(immediate = false) {
  if (!playlist) return;
  const { audio } = playlist;
  playlist = null;
  duckBg(false);
  if (immediate) {
    audio.pause();
    audio.removeAttribute("src");
    return;
  }
  const start = audio.volume;
  let step = 0;
  const fade = setInterval(() => {
    step++;
    audio.volume = Math.max(0, start * (1 - step / 8));
    if (step >= 8) {
      clearInterval(fade);
      audio.pause();
      audio.removeAttribute("src");
    }
  }, 45);
}

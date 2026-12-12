// ==========================================
// APPLICATION ENTRY POINT
// ==========================================

import {
  fetchedCache,
  fetchPokemonDetail,
  getPokemonListByType,
  fetchPokemonBatch,
  fetchFullPokedexDirectory,
  GEN_RANGES,
  isItemInGenRange,
  getAllSecondaryTypeIds,
  normalizeSearchString,
  buildSpriteFallbacks,
  fixSpriteUrl,
} from "./api.js";
import { svgIcon, typeBadge, typeIcon, POKEMON_SPRITE_PLACEHOLDER } from "./icons.js";
import {
  startCameraStream,
  stopCameraStream,
  stopScanner,
  captureAndScanFrame,
  scanUploadedFile,
} from "./scanner.js";
import {
  createPokemonCard,
  renderPokemonGrid,
  renderSkeletonGrid,
  renderTeamGrid,
  renderPokemonModal,
  getFilteredMoves,
  getPokemonFlavorText,
  getGameFabLabel,
  getDefaultGameValue,
  renderError,
  renderMoveTableRows,
} from "./ui.js";
import { initTeamAdd } from "./team-add.js";
import { matchKeyword } from "./search-keywords.js";
import { getTeam, getTeamIds, addToTeam, removeFromTeam, clearTeam, hydrateTeam } from "./team.js";
import { startNewRound, handleGuess, stopMinigame } from "./minigame.js";
import { initQuizHub, openQuizHub, closeQuizHub } from "./dexrush.js";
import { renderTeamInsights, renderTeamSlots, initTeamPlanner } from "./team-plan.js";
import { openBuildEditor, isBuildEditorOpen, closeBuildEditor } from "./team-builds.js";
import { initFavBook } from "./fav-book.js";
import { findGameOption, gameColorStyle } from "./game-versions.js";
import { playMusic, stopMusic, syncMusicToggles, duckForVoice, playSfx } from "./chiptune.js";
import { escapeHtml } from "./utils.js";
import { initNativeApkFeatures } from "./native-apk.js";
import {
  isPokemonCaught,
  setPokemonCaught,
  togglePokemonCaught,
  getCaughtIds,
  getCaughtCount,
  clearAllCaught,
  isPokemonFavorite,
  setPokemonFavorite,
  togglePokemonFavorite,
  getFavoriteIds,
  getFavoriteCount,
  clearAllFavorites,
} from "./storage.js";


// ==========================================
// DOM REFERENCES
// ==========================================

// --- Search, Filter & Main Grid ---
const searchInput = document.getElementById("search-input");
const searchClearBtn = document.getElementById("search-clear-btn");
const searchKbdHint = document.getElementById("search-kbd-hint");
const filterExpandBtn = document.getElementById("filter-expand-btn");
const filterDrawer = document.getElementById("filter-drawer");
const activeFilterIndicator = document.getElementById("active-filter-indicator");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const resultsCountBadge = document.getElementById("results-count-badge");
const activeFilterChips = document.getElementById("active-filter-chips");
const gridContainer = document.getElementById("pokemon-grid");
const backToTopBtn = document.getElementById("back-to-top-btn");
const searchStatusLive = document.getElementById("search-status-live");

// --- Header & Settings Modal ---
const headerDexPill = document.getElementById("header-dex-pill");
const headerCaughtCount = document.getElementById("header-caught-count");
const settingsOpenBtn = document.getElementById("settings-open-btn");
const settingsModal = document.getElementById("settings-modal");
const settingsCloseBtn = document.getElementById("settings-close-btn");

// --- Pokémon Detail Modal ---
const modalOverlay = document.getElementById("pokemon-modal");
const modalContent = document.getElementById("modal-content");
const modalFloatingGame = document.getElementById("modal-floating-game");
const modalCloseBtn = document.getElementById("modal-close-btn");

// --- Team Builder Modal ---
const teamModal = document.getElementById("team-modal");
const teamCloseBtn = document.getElementById("team-close-btn");
const teamGrid = document.getElementById("team-grid");
const teamCount = document.getElementById("team-count");
const clearTeamBtn = document.getElementById("clear-team-btn");

// --- Scanner / Camera Modal ---
const scannerModal = document.getElementById("scanner-modal");
const scannerCloseBtn = document.getElementById("scanner-close-btn");
const scannerVideo = document.getElementById("scanner-video");
const scannerCanvas = document.getElementById("scanner-canvas");
const scannerStatus = document.getElementById("scanner-status");
const captureScanBtn = document.getElementById("capture-scan-btn");
const imageUploadInput = document.getElementById("image-upload-input");

// --- Minigame Modal ---
const gameModal = document.getElementById("game-modal");
const gameCloseBtn = document.getElementById("game-close-btn");
const gameImg = document.getElementById("game-pokemon-img");
const gameOptions = document.getElementById("game-options");
const gameFeedback = document.getElementById("game-feedback");
const nextPokemonBtn = document.getElementById("next-pokemon-btn");
const streakCount = document.getElementById("streak-count");
const highscoreCount = document.getElementById("highscore-count");

// --- Favorites Modal ---
const navFavoritesBtn = document.getElementById("nav-favorites-btn");
const favoritesModal = document.getElementById("favorites-modal");
const favoritesCloseBtn = document.getElementById("favorites-close-btn");
const favoritesGrid = document.getElementById("favorites-grid");
const favoritesCount = document.getElementById("favorites-count");

// --- Caught & PC Storage Modal ---
const navCaughtBtn = document.getElementById("nav-caught-btn");
const caughtModal = document.getElementById("caught-modal");
const caughtCloseBtn = document.getElementById("caught-close-btn");
const caughtGrid = document.getElementById("caught-grid");
const caughtBoxGrid = document.getElementById("caught-box-grid");
const caughtCount = document.getElementById("caught-count");
const caughtProgressFill = document.getElementById("caught-progress-fill");
const caughtProgressPercent = document.getElementById("caught-progress-percent");
const clearCaughtBtn = document.getElementById("clear-caught-btn");

// Floating Generation Filter & Sort Controls
const pcGenBtn = document.getElementById("pc-gen-btn");
const pcGenMenu = document.getElementById("pc-gen-menu");
const pcFilterBtn = document.getElementById("pc-filter-btn");
const pcFilterMenu = document.getElementById("pc-filter-menu");

// Styled Release Confirmation Dialog
const releaseConfirmDialog = document.getElementById("release-confirm-dialog");
const confirmCancelRelease = document.getElementById("confirm-cancel-release");
const confirmAcceptRelease = document.getElementById("confirm-accept-release");

// PC Summary / Slide Drawer Elements
const pcSlideDrawer = document.getElementById("pc-slide-drawer");
const pcDrawerBackdrop = document.getElementById("pc-drawer-backdrop");
const pcDrawerCloseBtn = document.getElementById("pc-drawer-close-btn");
const pcSummaryEmpty = document.getElementById("pc-summary-empty");
const pcSummaryContent = document.getElementById("pc-summary-content");
const pcMonId = document.getElementById("pc-mon-id");
const pcMonSprite = document.getElementById("pc-mon-sprite");
const pcMonArtwork = document.getElementById("pc-mon-artwork");
const pcMonName = document.getElementById("pc-mon-name");
const pcMonGenus = document.getElementById("pc-mon-genus");
const pcMonTypes = document.getElementById("pc-mon-types");
const pcMonHp = document.getElementById("pc-mon-hp");
const pcMonAtk = document.getElementById("pc-mon-atk");
const pcMonDef = document.getElementById("pc-mon-def");
const pcOpenDetailsBtn = document.getElementById("pc-open-details-btn");
const pcUnmarkBtn = document.getElementById("pc-unmark-btn");

// --- Bottom Navigation ---
const navTeamBtn = document.getElementById("nav-team-btn");
const navScanBtn = document.getElementById("nav-scan-btn");
const navGameBtn = document.getElementById("nav-game-btn");
const navTeamBadge = document.getElementById("nav-team-badge");
const navFavBadge = document.getElementById("nav-fav-badge");
const navCaughtBadge = document.getElementById("nav-caught-badge");

// Unified Filter & Search State
const filterState = {
  query: "",
  type1: "all",
  type2: "all",
  gen: "all",
};

// ==========================================
// GLOBAL STATE
// ==========================================

let currentActivePokemon = null;
let activeSelectedBoxPokemon = null;

let currentModalGame = null; // set per Pokémon to its debut game on open
let currentMoveCategory = "level-up";
let spriteDisplayMode = localStorage.getItem("sprite_display_mode") || "artwork";

// Caught Storage Filter & Sort State
let pcSortCriteria = "id"; // 'id' | 'name' | 'type'
let pcSortDirection = "asc"; // 'asc' | 'desc'
let pcSelectedGen = "all";

let currentDisplayedPokemon = [];
let pokedexDirectory = [];
let searchDebounceTimer = null;
let backgroundAbortController = null;


let scrollState = {
  active: false,
  fullList: [],
  currentIndex: 0,
  loading: false,
  hasMore: false,
};

let currentActiveCry = null;
let activePokemonForVoice = null;

let modalRequestToken = 0;
let toastHideTimer = null;

// ==========================================
// CORE UTILITIES & BACKGROUND CONTROLLERS
// ==========================================

function abortBackgroundOperations() {
  if (backgroundAbortController) {
    backgroundAbortController.abort();
    backgroundAbortController = null;
  }
  scrollState.loading = false;
  setSearchLoading(false);
}

function createBackgroundSignal() {
  abortBackgroundOperations();
  backgroundAbortController = new AbortController();
  return backgroundAbortController.signal;
}

function setSearchLoading(isLoading) {
  const searchWrapper = document.querySelector(".search-box-wrapper");
  if (!searchWrapper) return;

  let spinner = document.getElementById("search-input-spinner");
  if (isLoading) {
    if (!spinner) {
      spinner = document.createElement("div");
      spinner.id = "search-input-spinner";
      spinner.className = "input-spinner";
      searchWrapper.appendChild(spinner);
    }
  } else {
    if (spinner) spinner.remove();
  }
}

function debounce(func, delay = 350) {
  return (...args) => {
    setSearchLoading(true);
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => func(...args), delay);
  };
}

function showTeamToast(message, iconName = null) {
  let toast = document.getElementById("team-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "team-toast";
    toast.className = "team-toast";
    document.body.appendChild(toast);
  }
  if (iconName) {
    toast.innerHTML = `<span class="toast-icon">${svgIcon(iconName)}</span><span>${escapeHtml(message)}</span>`;
  } else {
    toast.textContent = message;
  }
  toast.classList.add("show");
  clearTimeout(toastHideTimer);
  toastHideTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 1800);
}

// Global multi-tier sprite fallback handler so no image breaks across Gen 1-9 or forms
document.addEventListener(
  "error",
  (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.fallbackDone === "1") return;

    const fallbacks = (img.dataset.fallbacks || "")
      .split("|")
      .map((u) => u.trim())
      .filter(Boolean);

    let idx = Number(img.dataset.fallbackIdx || 0);
    while (idx < fallbacks.length && fallbacks[idx] === img.src) {
      idx++;
    }

    if (idx < fallbacks.length) {
      img.dataset.fallbackIdx = String(idx + 1);
      img.src = fallbacks[idx];
      return;
    }

    img.dataset.fallbackDone = "1";
    img.classList.add("sprite-fallback-applied");
    img.src = POKEMON_SPRITE_PLACEHOLDER;
  },
  true
);

function triggerPokeballOpening() {
  const overlay = document.getElementById("pokeball-overlay");
  if (!overlay) return;

  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    overlay.remove();
    return;
  }
  // pop-in (CSS, 420ms) -> wobble -> flash -> spring open
  setTimeout(() => overlay.classList.add("wobble"), 380);
  setTimeout(() => overlay.classList.add("flash"), 820);
  setTimeout(() => {
    overlay.classList.remove("wobble");
    overlay.classList.add("open");
  }, 960);
  // Drop the finished overlay so its layers and animations stop costing memory
  setTimeout(() => overlay.remove(), 1640);
}

// Sparkle Burst Trigger (No Glow)
function triggerShinySparkleBurst(targetContainer) {
  if (!targetContainer) return;

  const icons = ["sparkle4", "star", "sparkle4", "star", "sparkle4", "star"];
  const burstWrap = document.createElement("div");
  burstWrap.className = "sparkle-burst-container";

  icons.forEach((iconKey, index) => {
    const star = document.createElement("span");
    star.className = "floating-sparkle";
    star.innerHTML = svgIcon(iconKey, "sparkle-svg");

    const angle = (index / icons.length) * 2 * Math.PI;
    const distance = 42 + (index % 2) * 16;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;

    star.style.setProperty("--tx", `${x}px`);
    star.style.setProperty("--ty", `${y}px`);
    star.style.animationDelay = `${index * 45}ms`;

    burstWrap.appendChild(star);
  });

  targetContainer.appendChild(burstWrap);
  setTimeout(() => {
    burstWrap.remove();
  }, 850);
}

// ==========================================
// AUDIO & SPEECH SYNTHESIS
// ==========================================

function stopPokedexAudio() {
  if (currentActiveCry) {
    currentActiveCry.onended = null; // Unhook listener so it cannot trigger speech
    currentActiveCry.pause();
    currentActiveCry.currentTime = 0;
    currentActiveCry = null;
  }
  stopNarration();
  updateVoiceWaveUI(false);
}

function updateVoiceWaveUI(isSpeaking) {
  const bar = document.getElementById("modal-voice-indicator");
  const label = document.getElementById("modal-voice-status");
  if (!bar || !label) return;

  if (isSpeaking) {
    bar.classList.add("speaking");
    label.textContent = "Speaking... (Click to mute)";
  } else {
    bar.classList.remove("speaking");
    label.textContent = "Play Pokédex Voice";
  }
}

// ==========================================
// NARRATOR VOICES (2 female, 2 male presets over the device's voices)
// ==========================================
const NARRATOR_PRESETS = {
  heart: { gender: "female", rank: 0, pitch: 1.05, rate: 0.97 },
  puck: { gender: "male", rank: 0, pitch: 1.0, rate: 1.0 },
};
const NARRATOR_NAMES = { heart: "Heart", puck: "Puck" };
// Old four-voice settings map onto the two recorded voices
const LEGACY_VOICES = { nova: "heart", aria: "heart", dex: "puck", rex: "puck" };
const FEMALE_VOICE_HINTS = /female|samantha|zira|aria|jenny|karen|moira|tessa|victoria|fiona|serena|libby|sonia|natasha|susan|hazel|heera|michelle|emma|ava|allison|joanna|salli|kendra|kimberly|ivy|clara|ana\b/i;
const MALE_VOICE_HINTS = /\bmale\b|david|mark|guy|ryan|daniel|alex\b|fred|christopher|eric|tom\b|oliver|thomas|aaron|arthur|george|james|matthew|joey|justin|brian|roger|steffan|william|liam/i;
let narratorVoice = (() => {
  const saved = localStorage.getItem("narrator_voice") || "heart";
  return NARRATOR_PRESETS[saved] ? saved : LEGACY_VOICES[saved] || "heart";
})();

// Pre-recorded Kokoro clips (scripts/build-narration-texts.mjs + narration_tts.py)
// keep the voice identical on every device. Each line is looked up by a hash of
// its exact text; lines without a clip (other games' entries) use device TTS.
const NARRATION_FOLDERS = { heart: "female", puck: "male" };
// The APK streams clips from the site instead of bundling ~80 MB of audio
const NARRATION_BASE = window.Capacitor?.isNativePlatform?.() ? "https://pokedexapp-v1.vercel.app/narration" : "./narration";
// The clips themselves live on a Cloudflare Worker (narration-worker/) to keep the repo small
const CLIP_BASE = "https://pokedex-narration.lovey-chat-archives.workers.dev";
let narrationIndex = null;
let clipAudio = null;
let clipToken = 0;

function narrationHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function loadNarrationIndex() {
  narrationIndex ||= fetch(`${NARRATION_BASE}/index.json`)
    .then((r) => (r.ok ? r.json() : []))
    .then((list) => new Set(list))
    .catch(() => { narrationIndex = null; return new Set(); });
  return narrationIndex;
}

function stopClip() {
  clipToken++;
  if (clipAudio) {
    clipAudio.pause();
    clipAudio.removeAttribute("src");
    clipAudio.load(); // release the stream
    clipAudio = null;
    duckForVoice(false);
  }
}

// Plays the recorded clip; resolves false when there is none so callers fall back
async function playClip(text, presetKey, { onStart, onEnd } = {}) {
  const token = ++clipToken;
  const hash = narrationHash(text);
  const index = await loadNarrationIndex();
  if (token !== clipToken) return true; // superseded
  if (!index.has(hash)) return false;
  const audio = new Audio(`${CLIP_BASE}/${NARRATION_FOLDERS[presetKey] || "female"}/${hash}.webm?v=2`); // ?v bumps when clips are re-recorded
  clipAudio = audio;
  const finish = () => {
    if (clipAudio !== audio) return;
    clipAudio = null;
    duckForVoice(false);
    onEnd?.();
  };
  audio.addEventListener("ended", finish);
  try {
    await audio.play();
  } catch {
    if (clipAudio === audio) { clipAudio = null; duckForVoice(false); }
    return token !== clipToken; // superseded: don't fall back
  }
  if (clipAudio !== audio) return true;
  duckForVoice(true);
  onStart?.();
  audio.addEventListener("error", finish);
  return true;
}

// One entry point: recorded clip first, then the device voice
async function speakLine(text, presetKey, callbacks = {}) {
  stopNarration();
  if (await playClip(text, presetKey, callbacks)) return;
  if (NativeTTS) {
    nativeSpeak(text, presetKey, callbacks);
    return;
  }
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  applyNarratorVoice(u, presetKey);
  u.onstart = () => callbacks.onStart?.();
  u.onend = () => callbacks.onEnd?.();
  u.onerror = () => callbacks.onEnd?.();
  window.speechSynthesis.speak(u);
}

function pickVoicesFor(gender) {
  const voices = (window.speechSynthesis?.getVoices() || []).filter((v) => v.lang?.toLowerCase().startsWith("en"));
  const hint = gender === "female" ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
  const other = gender === "female" ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;
  const matched = voices.filter((v) => hint.test(v.name) && !(gender === "female" ? false : /female/i.test(v.name)));
  // Prefer natural/online voices first
  matched.sort((a, b) => Number(/natural|online|neural|google/i.test(b.name)) - Number(/natural|online|neural|google/i.test(a.name)));
  if (matched.length) return matched;
  const neutral = voices.filter((v) => !other.test(v.name));
  return neutral.length ? neutral : voices;
}

function applyNarratorVoice(utterance, presetKey) {
  const preset = NARRATOR_PRESETS[presetKey] || NARRATOR_PRESETS.nova;
  const candidates = pickVoicesFor(preset.gender);
  const voice = candidates[preset.rank] || candidates[0];
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  // When the device has only one voice of this gender, pitch keeps the presets distinct
  const sharedVoice = !candidates[preset.rank];
  let pitch = preset.pitch;
  if (sharedVoice && preset.rank === 1) pitch = preset.gender === "female" ? 0.95 : 0.6;
  // No matching male voice: lower the pitch so it still reads as male
  if (preset.gender === "male" && voice && !MALE_VOICE_HINTS.test(voice.name)) pitch = Math.min(pitch, 0.75);
  utterance.pitch = pitch;
  utterance.rate = preset.rate;
}

// Android WebView has no speechSynthesis, so the APK speaks through the
// native text-to-speech plugin instead (same presets, pitch/rate only).
// No bundler here, so @capacitor/core's registerPlugin() doesn't exist: native
// plugins are only reachable through the bridge's Capacitor.Plugins proxies.
const NativeTTS = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.TextToSpeech || null : null;
let nativeSpeaking = false;
let nativeSpeechId = 0;

function nativeSpeak(text, presetKey, { onStart, onEnd } = {}) {
  const preset = NARRATOR_PRESETS[presetKey] || NARRATOR_PRESETS.nova;
  let pitch = preset.pitch;
  if (preset.gender === "male") pitch = Math.min(pitch, 0.75);
  // Plain ASCII: some Android engines fail the whole utterance on "é" etc.
  const safeText = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, " ");
  const id = ++nativeSpeechId;
  nativeSpeaking = true;
  onStart?.();
  // speak() already flushes anything playing (QUEUE_FLUSH); no separate stop()
  const attempt = (tries) =>
    NativeTTS.speak({ text: safeText, lang: "en-US", rate: preset.rate, pitch, volume: 1.0, category: "playback", queueStrategy: 0 })
      .catch((err) => {
        if (id !== nativeSpeechId || tries <= 0) throw err;
        // Engine may still be binding (or was busy with a cry): retry shortly
        return new Promise((r) => setTimeout(r, 500)).then(() => attempt(tries - 1));
      });
  attempt(2)
    .catch((err) => {
      console.warn("Narrator failed", err);
      offerVoiceInstall();
    })
    .finally(() => {
      if (id !== nativeSpeechId) return; // a newer line already took over
      nativeSpeaking = false;
      onEnd?.();
    });
}

// Many phones (e.g. Xiaomi/HyperOS) ship without a usable text-to-speech
// voice, so speaking fails silently. Offer to open Android's voice installer.
let voiceInstallOffered = false;
function offerVoiceInstall() {
  if (!NativeTTS || voiceInstallOffered) return;
  voiceInstallOffered = true;
  const ok = window.confirm(
    "This phone has no text-to-speech voice set up, so the narrator can't talk.\n\n" +
      "Install one now? (Pick \"Speech Services by Google\" if asked, then set it as the preferred engine.)"
  );
  if (ok) NativeTTS.openInstall().catch(() => {});
}

function stopNarration() {
  stopClip();
  if (NativeTTS) {
    nativeSpeechId++;
    nativeSpeaking = false;
    NativeTTS.stop().catch(() => {});
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function isNarrating() {
  return Boolean(clipAudio) || nativeSpeaking || Boolean(window.speechSynthesis?.speaking);
}

function previewNarratorVoice(presetKey) {
  speakLine(`Hi, I'm ${NARRATOR_NAMES[presetKey] || "your narrator"}. Pikachu. The Mouse Pokémon. Electric type.`, presetKey);
}

function speakPokemonEntry(pokemon, explicitDescription = null) {
  // Guard: Never speak if the detail modal is closed
  if (!modalOverlay || modalOverlay.classList.contains("hidden")) return;

  const descriptionToRead = explicitDescription || getPokemonFlavorText(pokemon, currentModalGame);
  const cleanDescription = (descriptionToRead || "")
    .replace(/["\n\r\f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const typesText = pokemon.types.join(" and ");
  const textToRead = `${pokemon.name}. ${pokemon.genus}. ${typesText} type. ${cleanDescription}`;

  speakLine(textToRead, narratorVoice, {
    onStart: () => updateVoiceWaveUI(true),
    onEnd: () => updateVoiceWaveUI(false),
  });
}

function playPokemonCryAndSpeak(pokemon, explicitDescription = null) {
  stopPokedexAudio();
  activePokemonForVoice = pokemon;

  // Snapshot the current token to prevent stale calls
  const tokenAtTrigger = modalRequestToken;

  let spoke = false;
  const trySpeak = () => {
    if (spoke) return;
    spoke = true;
    // Verify the modal is still open and hasn't changed target
    if (
      tokenAtTrigger === modalRequestToken &&
      modalOverlay &&
      !modalOverlay.classList.contains("hidden")
    ) {
      speakPokemonEntry(pokemon, explicitDescription);
    }
  };

  if (pokemon.cry) {
    currentActiveCry = new Audio(pokemon.cry);
    currentActiveCry.volume = 0.6;

    const cry = currentActiveCry;
    cry.onended = () => {
      trySpeak();
    };
    // Some Android WebViews never fire "ended" for cries: speak anyway
    const fallback = setTimeout(() => {
      if (currentActiveCry === cry) trySpeak();
    }, 4000);
    cry.addEventListener("ended", () => clearTimeout(fallback), { once: true });

    cry.play().catch(() => {
      clearTimeout(fallback);
      trySpeak();
    });
  } else {
    trySpeak();
  }
}

// ==========================================
// GRID, TEAM & FILTER CONTROLLERS
// ==========================================

function syncCollectionBadges() {
  const caughtTotal = getCaughtCount();
  const favTotal = getFavoriteCount();
  const teamTotal = getTeamIds().length;

  if (headerCaughtCount) {
    headerCaughtCount.textContent = caughtTotal;
  }

  if (navTeamBadge) {
    navTeamBadge.textContent = teamTotal;
    navTeamBadge.classList.toggle("hidden", teamTotal === 0);
  }
  if (navFavBadge) {
    navFavBadge.textContent = favTotal;
    navFavBadge.classList.toggle("hidden", favTotal === 0);
  }
  if (navCaughtBadge) {
    navCaughtBadge.textContent = caughtTotal;
    navCaughtBadge.classList.toggle("hidden", caughtTotal === 0);
  }
}

function syncCardTeamButtons() {
  if (!gridContainer) return;
  const teamIdSet = new Set(getTeamIds());
  gridContainer.querySelectorAll(".add-team-btn").forEach((btn) => {
    const id = Number(btn.dataset.id);
    const inTeam = teamIdSet.has(id);
    btn.classList.toggle("in-team", inTeam);
    btn.setAttribute("aria-pressed", String(inTeam));
    const icon = btn.querySelector("i");
    const label = btn.querySelector("span");
    if (icon) icon.className = `fa-solid ${inTeam ? "fa-check" : "fa-plus"}`;
    if (label) label.textContent = inTeam ? "In Team" : "Add to Team";
  });
}

const teamSlotsEl = document.getElementById("team-slots");
const teamInsightsEl = document.getElementById("team-insights");
function renderTeamScreen(teamList) {
  renderTeamGrid(teamList, teamGrid, teamCount);
  renderTeamSlots(teamSlotsEl);
  renderTeamInsights(teamList, teamInsightsEl, { teamFull: teamList.length >= 6 });
}

async function updateTeamUI() {
  syncCollectionBadges();
  syncCardTeamButtons();
  try {
    renderTeamScreen(await hydrateTeam());
  } catch (err) {
    if (err.name !== "AbortError") {
      renderTeamScreen(getTeam());
    }
  }
}

const teamPlanner = initTeamPlanner({
  slotsEl: teamSlotsEl,
  insightsEl: teamInsightsEl,
  shareBtn: document.getElementById("team-share-btn"),
  getTeamList: () => getTeam(),
  onTeamChanged: () => updateTeamUI(),
  addToTeam,
  toast: (msg) => showTeamToast(msg),
});

const teamAdd = initTeamAdd({
  host: document.getElementById("team-modal"),
  addToTeam,
  onAdded: () => updateTeamUI(),
  toast: (msg) => showTeamToast(msg),
});
document.getElementById("team-add-btn")?.addEventListener("click", () => teamAdd.open());

function refreshFilterIndicator() {
  const hasActiveFilters =
    filterState.type1 !== "all" ||
    filterState.type2 !== "all" ||
    filterState.gen !== "all";

  if (activeFilterIndicator) {
    activeFilterIndicator.classList.toggle("hidden", !hasActiveFilters);
  }

  const hasAnyCriteria = hasActiveFilters || Boolean(filterState.query.trim());
  if (resetFiltersBtn) {
    resetFiltersBtn.disabled = !hasAnyCriteria;
  }
}

function resetDropdownUI(dropdownId, defaultValue, defaultLabel) {
  const dropdown = document.getElementById(dropdownId);
  if (!dropdown) return;
  const trigger = dropdown.querySelector(".dropdown-trigger");
  const label = dropdown.querySelector(".trigger-label");
  if (label) label.textContent = defaultLabel;
  if (trigger) trigger.className = "dropdown-trigger";
  dropdown.querySelectorAll(".dropdown-option").forEach((opt) => {
    opt.classList.toggle("active", opt.dataset.value === defaultValue);
  });
}

function renderActiveFilterChips() {
  refreshFilterIndicator();
  if (!activeFilterChips) return;

  const chips = [];
  const rawQuery = filterState.query.trim();
  if (rawQuery) {
    chips.push({ key: "query", label: `Search: "${rawQuery}"` });
  }
  if (filterState.type1 !== "all") {
    const type1Text = filterState.type1.charAt(0).toUpperCase() + filterState.type1.slice(1);
    chips.push({ key: "type1", label: `Type 1: ${type1Text}`, typeColor: filterState.type1 });
  }
  if (filterState.type2 !== "all") {
    const type2Text =
      filterState.type2 === "none"
        ? "Mono-type"
        : filterState.type2.charAt(0).toUpperCase() + filterState.type2.slice(1);
    chips.push({
      key: "type2",
      label: `Type 2: ${type2Text}`,
      typeColor: filterState.type2 !== "none" ? filterState.type2 : null,
    });
  }
  if (filterState.gen !== "all") {
    chips.push({ key: "gen", label: `Gen ${filterState.gen}` });
  }

  if (chips.length === 0) {
    activeFilterChips.innerHTML = "";
    return;
  }

  activeFilterChips.innerHTML =
    chips
      .map(
        (c) => `
      <button type="button" class="filter-chip ${c.typeColor ? `type-${c.typeColor}` : ""}" data-clear-filter="${c.key}" title="Remove ${escapeHtml(c.label)}">
        <span>${escapeHtml(c.label)}</span>
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    `
      )
      .join("") +
    (chips.length > 1
      ? `<button type="button" class="filter-chip filter-chip-clear-all" data-clear-filter="all">Clear all</button>`
      : "");
}

function resetAllFilters() {
  clearTimeout(searchDebounceTimer);
  setSearchLoading(false);
  filterState.query = "";
  filterState.type1 = "all";
  filterState.type2 = "all";
  filterState.gen = "all";

  if (searchInput) searchInput.value = "";
  syncSearchClearState();

  resetDropdownUI("type-dropdown", "all", "Type 1: All");
  resetDropdownUI("type2-dropdown", "all", "Type 2: All");
  resetDropdownUI("gen-dropdown", "all", "All Generations");

  applyCombinedFilters();
}

function syncCardToggleState(pokeId) {
  if (!gridContainer) return;
  const card = gridContainer.querySelector(`.pokemon-card[data-id="${pokeId}"]`);
  if (!card) return;

  const caught = isPokemonCaught(pokeId);
  const fav = isPokemonFavorite(pokeId);

  const caughtBtn = card.querySelector(".caught-btn");
  if (caughtBtn) {
    caughtBtn.classList.toggle("active", caught);
    caughtBtn.title = caught ? "Identified / Caught" : "Mark Caught";
  }

  const favBtn = card.querySelector(".fav-btn");
  if (favBtn) {
    favBtn.classList.toggle("active", fav);
    favBtn.title = fav ? "Favorited" : "Favorite";
    const icon = favBtn.querySelector("i");
    if (icon) icon.className = fav ? "fa-solid fa-heart" : "fa-regular fa-heart";
  }
}

function reRenderGrid() {
  if (!gridContainer) return;
  if (currentDisplayedPokemon.length === 0) {
    gridContainer.classList.toggle("pc-box-layout", spriteDisplayMode === "pixel");
    return;
  }

  // Remember which Pokémon is at the top of the screen so the switch keeps it
  // in view instead of jumping back to #001 (measured in the old layout)
  const gridTop = gridContainer.getBoundingClientRect().top;
  let anchorIndex = 0;
  for (const el of gridContainer.children) {
    if (!el.dataset?.id) continue;
    if (el.getBoundingClientRect().bottom > gridTop) {
      anchorIndex = Math.max(0, currentDisplayedPokemon.findIndex((p) => String(p.id) === el.dataset.id));
      break;
    }
  }

  // Only the cards around that spot are built now; the rest start as
  // placeholders and the grid window fills them in as they come into range
  const from = anchorIndex - GRID_REBUILD_BEFORE;
  const to = anchorIndex + GRID_REBUILD_AFTER;
  gridContainer.classList.toggle("pc-box-layout", spriteDisplayMode === "pixel");
  resetGridWindow();
  gridContainer.innerHTML = currentDisplayedPokemon
    .map((p, i) =>
      i >= from && i <= to
        ? createPokemonCard(p, spriteDisplayMode)
        : `<div class="card-placeholder" data-id="${p.id}"></div>`
    )
    .join("");

  const anchorId = currentDisplayedPokemon[anchorIndex]?.id;
  const anchorCard = gridContainer.querySelector(`.pokemon-card[data-id="${anchorId}"]`);
  if (anchorCard) {
    scrollGridTo(anchorCard);
    // Size placeholders like a real card in the new mode, then re-align
    if (anchorCard.offsetHeight > 0) {
      gridContainer.style.setProperty("--card-ph-h", `${anchorCard.offsetHeight}px`);
      scrollGridTo(anchorCard);
    }
    // Cards only reach their real height once they first render, which
    // pushes the anchor down; put it back unless the user has scrolled since
    const alignedTop = gridContainer.scrollTop;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!anchorCard.isConnected || Math.abs(gridContainer.scrollTop - alignedTop) > 1) return;
      gridContainer.style.setProperty("--card-ph-h", `${anchorCard.offsetHeight}px`);
      scrollGridTo(anchorCard);
    }));
  } else {
    gridContainer.scrollTop = 0;
  }

  ensureGridSentinel();
  syncGridWindow();
}

function scrollGridTo(el) {
  gridContainer.scrollTop += el.getBoundingClientRect().top - gridContainer.getBoundingClientRect().top;
}

function setupCustomDropdown(dropdownId, onSelectCallback) {
  const dropdown = document.getElementById(dropdownId);
  if (!dropdown) return;

  const trigger = dropdown.querySelector(".dropdown-trigger");
  const label = dropdown.querySelector(".trigger-label");
  const options = dropdown.querySelectorAll(".dropdown-option");
  options.forEach((opt) => {
    const icon = typeIcon(opt.dataset.value, "dropdown-type-icon type-tint-" + opt.dataset.value);
    if (icon && !opt.querySelector(".type-icon")) opt.insertAdjacentHTML("afterbegin", icon);
  });

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    document.querySelectorAll(".custom-dropdown").forEach((d) => {
      if (d !== dropdown) d.classList.remove("open");
    });
    dropdown.classList.toggle("open");
  });

  options.forEach((opt) => {
    opt.addEventListener("click", () => {
      options.forEach((o) => o.classList.remove("active"));
      opt.classList.add("active");

      const value = opt.dataset.value;
      label.textContent = opt.textContent;
      dropdown.classList.remove("open");

      trigger.className = "dropdown-trigger";

      if (value !== "all" && isNaN(value)) {
        trigger.classList.add(`type-${value.toLowerCase()}`);
      }

      onSelectCallback(value);
    });
  });
}

function renderBatchRetryBanner(failedItems) {
  const existing = document.getElementById("batch-retry-banner");
  if (existing) existing.remove();

  if (!failedItems || failedItems.length === 0 || !gridContainer) return;

  const banner = document.createElement("div");
  banner.id = "batch-retry-banner";
  banner.className = "status-message";
  banner.innerHTML = `
    <span class="batch-retry-msg">${svgIcon("warning", "icon-warn")} <span>${failedItems.length} Pokémon failed to load — </span></span>
    <button type="button" id="batch-retry-btn" class="btn-secondary" style="margin-left: 8px; cursor: pointer;">Retry</button>
  `;

  const sentinel = gridContainer.querySelector("#grid-sentinel");
  if (sentinel) {
    sentinel.insertAdjacentElement("beforebegin", banner);
  } else {
    gridContainer.appendChild(banner);
  }

  const retryBtn = banner.querySelector("#batch-retry-btn");
  if (retryBtn) {
    retryBtn.addEventListener("click", async () => {
      banner.textContent = "Retrying failed Pokémon...";
      const signal = createBackgroundSignal();
      try {
        const { pokemonList, failed } = await fetchPokemonBatch(
          failedItems,
          0,
          failedItems.length,
          signal
        );
        if (signal.aborted) return;
        banner.remove();
        if (pokemonList.length > 0) {
          currentDisplayedPokemon = [...currentDisplayedPokemon, ...pokemonList];
          renderPokemonGrid(pokemonList, gridContainer, spriteDisplayMode, true);
          ensureGridSentinel();
          syncGridWindow();
        }
        if (failed.length > 0) {
          renderBatchRetryBanner(failed);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          renderBatchRetryBanner(failedItems);
        }
      }
    });
  }
}

// Pixel cells are tiny, so fetch enough to fill several rows on wide screens
function getScrollBatchSize() {
  if (spriteDisplayMode !== "pixel") return 10;
  const cols = Math.max(4, Math.floor((gridContainer?.clientWidth || 360) / 82));
  return Math.min(48, Math.max(24, cols * 4));
}

// A game overlay is up: keep the page's own work (scroll batches, image
// loads, repaints) out of the way so the game doesn't hitch.
function isGameOpen() {
  return document.body.classList.contains("game-open") || document.body.classList.contains("quiz-hub-open");
}

new MutationObserver(() => {
  if (isGameOpen()) {
    abortBackgroundOperations();
  } else if (gridObserver && gridSentinel) {
    // Resume batches the game held back: re-observing makes the observer
    // report the sentinel again if it is already in view
    gridObserver.unobserve(gridSentinel);
    gridObserver.observe(gridSentinel);
  }
}).observe(document.body, { attributes: true, attributeFilter: ["class"] });

async function loadScrollBatch(isFirstBatch = false) {
  if (!isFirstBatch && (isGameOpen() || document.body.classList.contains("screen-open"))) return;
  if (!scrollState.active || scrollState.loading || !scrollState.hasMore) return;

  const signal = createBackgroundSignal();
  scrollState.loading = true;

  if (!isFirstBatch) {
    let scrollLoader = document.getElementById("scroll-loader");
    if (!scrollLoader) {
      scrollLoader = document.createElement("div");
      scrollLoader.id = "scroll-loader";
      scrollLoader.className = "scroll-skeleton-row";
      scrollLoader.setAttribute("aria-label", "Loading more Pokémon");
      renderSkeletonGrid(scrollLoader, spriteDisplayMode === "pixel" ? 12 : 2);
      const sentinel = gridContainer.querySelector("#grid-sentinel");
      gridContainer.insertBefore(scrollLoader, sentinel || null);
    }
  }

  try {
    const { pokemonList, failed, nextIndex, hasMore } = await fetchPokemonBatch(
      scrollState.fullList,
      scrollState.currentIndex,
      getScrollBatchSize(),
      signal
    );

    // If aborted while fetching, do not touch state or DOM
    if (signal.aborted) return;

    if (isFirstBatch) {
      currentDisplayedPokemon = [...pokemonList];
    } else {
      currentDisplayedPokemon = [...currentDisplayedPokemon, ...pokemonList];
    }

    await renderPokemonGrid(pokemonList, gridContainer, spriteDisplayMode, !isFirstBatch);
    if (signal.aborted) return;
    if (failed && failed.length > 0) {
      renderBatchRetryBanner(failed);
    }
    ensureGridSentinel();
    syncGridWindow();

    scrollState.currentIndex = nextIndex;
    scrollState.hasMore = hasMore;
  } catch (error) {
    if (error.name === "AbortError" || signal.aborted) return;
    const scrollLoader = document.getElementById("scroll-loader");
    if (scrollLoader) scrollLoader.remove();
    console.error("Scroll load error:", error);
  } finally {
    // CRITICAL: Only unlock and auto-fill if this operation was NOT aborted.
    if (!signal.aborted) {
      scrollState.loading = false;
      checkAndFillViewport();
    }
  }
}

function ensureGridSentinel() {
  if (!gridSentinel) {
    gridSentinel = document.createElement("div");
    gridSentinel.id = "grid-sentinel";
    gridSentinel.style.height = "1px";
    gridSentinel.style.gridColumn = "1 / -1";
    gridSentinel.style.pointerEvents = "none";
  }

  // Always keep sentinel at the very end of the grid container
  if (gridContainer && !gridContainer.contains(gridSentinel)) {
    gridContainer.appendChild(gridSentinel);
  }

  if (!gridObserver && gridSentinel) {
    setupGridObserver();
  }
}

// --- Grid window ---
// Infinite scroll used to keep every card it had ever shown (about 50
// elements each), so after a long scroll the page held 50,000+ elements and
// every scroll frame, theme change and panel had to work through all of them.
// Cards that scroll far out of view are now swapped for empty boxes of the
// same height, and swapped back well before they come near the screen again.
const GRID_WINDOW_MARGIN = "1600px 0px";
const GRID_REBUILD_BEFORE = 16;
const GRID_REBUILD_AFTER = 40;
let gridWindowObserver = null;
let gridWindowWatched = new WeakSet();
let gridCardData = new Map();

function getGridWindowObserver() {
  if (!gridWindowObserver && gridContainer && "IntersectionObserver" in window) {
    gridWindowObserver = new IntersectionObserver(onGridWindowChange, {
      root: gridContainer,
      rootMargin: GRID_WINDOW_MARGIN,
    });
  }
  return gridWindowObserver;
}

function onGridWindowChange(entries) {
  for (const entry of entries) {
    const el = entry.target;
    if (!el.isConnected) continue;
    const isPlaceholder = el.classList.contains("card-placeholder");
    if (entry.isIntersecting && isPlaceholder) {
      const pokemon = gridCardData.get(el.dataset.id);
      if (pokemon) swapGridElement(el, htmlToElement(createPokemonCard(pokemon, spriteDisplayMode)));
    } else if (!entry.isIntersecting && !isPlaceholder) {
      const placeholder = document.createElement("div");
      placeholder.className = "card-placeholder";
      placeholder.dataset.id = el.dataset.id;
      const height = Math.round(entry.boundingClientRect.height);
      if (height > 0) placeholder.style.height = `${height}px`;
      swapGridElement(el, placeholder);
    }
  }
}

function htmlToElement(html) {
  const template = document.createElement("template");
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

function swapGridElement(oldEl, newEl) {
  if (!newEl) return;
  gridWindowObserver.unobserve(oldEl);
  oldEl.replaceWith(newEl);
  gridWindowWatched.add(newEl);
  gridWindowObserver.observe(newEl);
}

// Start watching any cards added since the last call
function syncGridWindow() {
  const observer = getGridWindowObserver();
  if (!observer) return;
  gridCardData = new Map(currentDisplayedPokemon.map((p) => [String(p.id), p]));
  for (const el of gridContainer.children) {
    if (gridWindowWatched.has(el)) continue;
    if (el.classList.contains("pokemon-card") || el.classList.contains("card-placeholder")) {
      gridWindowWatched.add(el);
      observer.observe(el);
    }
  }
}

function resetGridWindow() {
  gridWindowObserver?.disconnect();
  gridWindowWatched = new WeakSet();
}

async function applyCombinedFilters() {
  abortBackgroundOperations();
  resetGridWindow();
  const signal = createBackgroundSignal();
  renderActiveFilterChips();
  scrollState.active = false;
  if (resultsCountBadge) {
    resultsCountBadge.textContent = "Scanning Pokédex...";
  }
  gridContainer.classList.toggle("pc-box-layout", spriteDisplayMode === "pixel");
  renderSkeletonGrid(gridContainer, spriteDisplayMode === "pixel" ? 36 : 8);

  try {
    let candidateList = [];
    const rawQuery = filterState.query.trim();
    const normQuery = normalizeSearchString(rawQuery);
    const hasQuery = Boolean(normQuery);

    if (hasQuery) {
      if (pokedexDirectory.length === 0) {
        pokedexDirectory = await fetchFullPokedexDirectory(signal);
      }

      const seenNames = new Set();
      candidateList = pokedexDirectory.filter((item) => {
        const idMatch = String(item.id) === rawQuery || String(item.id) === normQuery;
        const formMatch =
          item.forms &&
          item.forms.some((tag) => normalizeSearchString(tag).includes(normQuery));
        const nameMatch = normalizeSearchString(item.name).includes(normQuery);
        const displayMatch = normalizeSearchString(item.displayName).includes(normQuery);
        const baseMatch =
          item.baseSpecies &&
          normalizeSearchString(item.baseSpecies).includes(normQuery);
        const matches = idMatch || formMatch || nameMatch || displayMatch || baseMatch;

        if (matches && !seenNames.has(item.name.toLowerCase())) {
          seenNames.add(item.name.toLowerCase());
          return true;
        }
        return false;
      });

      // Keywords ("legendary", "starter", "fire", "kanto"…) add whole groups
      const keyword = matchKeyword(rawQuery);
      if (keyword) {
        let groupIds = keyword.ids;
        if (keyword.type) {
          const [slot1, slot2] = await Promise.all([
            getPokemonListByType(keyword.type, 1, false, signal),
            getPokemonListByType(keyword.type, 2, false, signal),
          ]);
          const names = new Set([...slot1, ...slot2].map((p) => p.name.toLowerCase()));
          groupIds = new Set(pokedexDirectory.filter((d) => names.has(d.name.toLowerCase())).map((d) => d.id));
        }
        const groupItems = pokedexDirectory.filter(
          (d) => groupIds.has(d.id) && !seenNames.has(d.name.toLowerCase()) && !candidateList.some((c) => c.id === d.id)
        );
        groupItems.forEach((d) => seenNames.add(d.name.toLowerCase()));
        candidateList = [...groupItems, ...candidateList].sort((a, b) => a.id - b.id);
      }

      if (filterState.gen !== "all") {
        candidateList = candidateList.filter((item) => isItemInGenRange(item, filterState.gen));
      }

      if (filterState.type1 !== "all") {
        const type1List = await getPokemonListByType(filterState.type1, 1, false, signal);
        const type1Names = new Set(type1List.map((p) => p.name.toLowerCase()));
        candidateList = candidateList.filter((item) => type1Names.has(item.name.toLowerCase()));
      }

      if (filterState.type2 === "none") {
        const secondaryIds = await getAllSecondaryTypeIds(signal);
        candidateList = candidateList.filter((item) => !secondaryIds.has(item.id));
      } else if (filterState.type2 !== "all") {
        const type2List = await getPokemonListByType(filterState.type2, 2, false, signal);
        const type2Names = new Set(type2List.map((p) => p.name.toLowerCase()));
        candidateList = candidateList.filter((item) => type2Names.has(item.name.toLowerCase()));
      }
    } else {
      if (filterState.type1 !== "all") {
        candidateList = await getPokemonListByType(filterState.type1, 1, true, signal);

        if (filterState.type2 === "none") {
          const secondaryIds = await getAllSecondaryTypeIds(signal);
          candidateList = candidateList.filter((p) => !secondaryIds.has(p.id));
        } else if (filterState.type2 !== "all") {
          const slot2List = await getPokemonListByType(filterState.type2, 2, true, signal);
          const slot2Ids = new Set(slot2List.map((p) => p.id));
          candidateList = candidateList.filter((p) => slot2Ids.has(p.id));
        }
      } else if (filterState.type2 === "none") {
        const secondaryIds = await getAllSecondaryTypeIds(signal);
        candidateList = [];
        for (let id = 1; id <= 1025; id++) {
          if (!secondaryIds.has(id)) candidateList.push({ id });
        }
      } else if (filterState.type2 !== "all") {
        candidateList = await getPokemonListByType(filterState.type2, 2, true, signal);
      } else {
        const range = GEN_RANGES[filterState.gen] || GEN_RANGES.all;
        candidateList = [];
        for (let id = range.start; id <= range.end; id++) {
          candidateList.push({ id });
        }
      }

      if (filterState.gen !== "all" && (filterState.type1 !== "all" || filterState.type2 !== "all")) {
        candidateList = candidateList.filter((item) => {
          const pokeItem = typeof item === "object" ? { ...item, id: Number(item.id) } : Number(item);
          return isItemInGenRange(pokeItem, filterState.gen);
        });
      }
    }

    if (signal.aborted) return;

    if (candidateList.length === 0) {
      const safeQuery = escapeHtml(filterState.query);
      gridContainer.innerHTML = filterState.query
        ? `<p class="status-message">No Pokémon found matching "${safeQuery}".</p>`
        : `<p class="status-message">No matching Pokémon found.</p>`;
      if (resultsCountBadge) {
        resultsCountBadge.textContent = "0 Pokémon";
      }
      if (searchStatusLive) {
        searchStatusLive.textContent = filterState.query
          ? `No Pokémon found matching "${filterState.query}".`
          : "No matching Pokémon found.";
      }
      return;
    }

    // Deduplicate candidate identifiers strictly by name/id
    const uniqueIdentifiers = [];
    const seenFinalNames = new Set();
    for (const item of candidateList) {
      const key = (typeof item === "object" ? item.name || item.id : item).toString().toLowerCase();
      if (!seenFinalNames.has(key)) {
        seenFinalNames.add(key);
        uniqueIdentifiers.push(typeof item === "object" ? item.name || item.id : item);
      }
    }

    scrollState = {
      active: true,
      fullList: uniqueIdentifiers,
      currentIndex: 0,
      loading: false,
      hasMore: true,
    };

    const isUnfilteredAll =
      !hasQuery &&
      filterState.type1 === "all" &&
      filterState.type2 === "all" &&
      filterState.gen === "all";
    if (resultsCountBadge) {
      resultsCountBadge.textContent = isUnfilteredAll
        ? `${uniqueIdentifiers.length.toLocaleString()} Entries`
        : `${uniqueIdentifiers.length.toLocaleString()} Pokémon`;
    }

    if (searchStatusLive) {
      searchStatusLive.textContent = `Showing ${uniqueIdentifiers.length} Pokémon`;
    }

    // Keep the skeleton visible until the first batch replaces it (no blank flash)
    await loadScrollBatch(true);
  } catch (error) {
    if (error.name === "AbortError" || signal.aborted) return;
    gridContainer.innerHTML = `<p class="error-msg">${svgIcon("error", "icon-error")} <span>${escapeHtml(error.message)}</span></p>`;
  } finally {
    setSearchLoading(false);
  }
}

// ==========================================
// MODAL CONTROLLERS & DATA DISPLAY
// ==========================================

function getModalNavNeighbors(pokemon) {
  if (!pokemon) return { prevId: null, nextId: null, hasPrev: false, hasNext: false };

  const list = scrollState.fullList || [];
  const targetId = Number(pokemon.id);
  const targetRaw = (pokemon.rawName || "").toLowerCase();

  if (list.length > 0) {
    const idx = list.findIndex((item) => {
      if (typeof item === "number" || !isNaN(Number(item))) {
        return Number(item) === targetId;
      }
      return String(item).toLowerCase() === targetRaw;
    });

    if (idx !== -1) {
      const prevId = idx > 0 ? list[idx - 1] : null;
      const nextId = idx < list.length - 1 ? list[idx + 1] : null;
      return {
        prevId,
        nextId,
        hasPrev: prevId !== null,
        hasNext: nextId !== null,
      };
    }
  }

  // Fallback to National Dex 1..1025
  if (!isNaN(targetId) && targetId >= 1 && targetId <= 1025) {
    return {
      prevId: targetId > 1 ? targetId - 1 : null,
      nextId: targetId < 1025 ? targetId + 1 : null,
      hasPrev: targetId > 1,
      hasNext: targetId < 1025,
    };
  }

  return { prevId: null, nextId: null, hasPrev: false, hasNext: false };
}

const shinyTapState = { count: 0, last: 0 };

function toggleModalShiny() {
  const primaryImg = document.getElementById("modal-primary-img");
  if (!primaryImg) return;

  const isCurrentlyShiny = primaryImg.dataset.isShiny === "1" || primaryImg.src === primaryImg.dataset.shiny;
  const nextIsShiny = !isCurrentlyShiny;
  const targetSrc = nextIsShiny ? primaryImg.dataset.shiny : primaryImg.dataset.normal;

  primaryImg.dataset.isShiny = nextIsShiny ? "1" : "0";
  primaryImg.dataset.fallbackIdx = "0";
  delete primaryImg.dataset.fallbackDone;
  primaryImg.classList.remove("sprite-fallback-applied");
  primaryImg.dataset.fallbacks = nextIsShiny
    ? primaryImg.dataset.shinyFallbacks || ""
    : primaryImg.dataset.normalFallbacks || "";
  primaryImg.src = targetSrc;


  // Pop animation
  primaryImg.classList.remove("anim-shiny-sparkle");
  void primaryImg.offsetWidth;
  primaryImg.classList.add("anim-shiny-sparkle");

  const wrapper = primaryImg.closest(".modal-image-wrapper");
  if (wrapper) {
    triggerShinySparkleBurst(wrapper);
  }

  showTeamToast(
    nextIsShiny ? "Shiny form revealed!" : "Standard form restored",
    nextIsShiny ? "sparkles" : null
  );
}

// ==========================================
// IMAGE SKELETONS IN THE DETAIL MODAL
// Every modal image stays hidden behind a shimmer until it has fully loaded,
// so big artwork fades in whole instead of painting in strips.
// ==========================================
function watchModalImage(img) {
  const holder = img.parentElement;
  if (!holder) return;
  const done = () => {
    img.classList.remove("img-pending");
    holder.classList.remove("img-skeleton");
  };
  if (img.complete && img.naturalWidth) return done();
  img.classList.add("img-pending");
  holder.classList.add("img-skeleton");
  img.addEventListener("load", done, { once: true });
  img.addEventListener("error", done, { once: true });
}

if (modalContent) {
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "attributes" && m.target.tagName === "IMG") watchModalImage(m.target);
      m.addedNodes?.forEach((node) => {
        if (node.nodeType !== 1) return;
        if (node.tagName === "IMG") watchModalImage(node);
        else node.querySelectorAll?.("img").forEach(watchModalImage);
      });
    }
  }).observe(modalContent, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
}

async function openPokemonModal(identifier) {
  abortBackgroundOperations();

  const thisRequestToken = ++modalRequestToken;
  currentMoveCategory = "level-up";

  if (modalFloatingGame) {
    modalFloatingGame.classList.add("hidden");
  }
  modalContent.innerHTML = `<div class="modal-loading-state"><p>Loading complete Pokédex data...</p></div>`;
  modalOverlay.classList.remove("hidden");

  try {
    const fullPokemon = await fetchPokemonDetail(identifier);

    // Discard stale responses or if modal was closed while fetching
    if (thisRequestToken !== modalRequestToken || modalOverlay.classList.contains("hidden")) {
      return;
    }

    // Default to the Pokédex of the game it debuted in; keep the pick when
    // only switching forms of the same species
    const sameSpecies = currentActivePokemon && currentActivePokemon.speciesId === fullPokemon.speciesId;
    const keepGame = sameSpecies && fullPokemon.flavorTextEntries?.some((e) => currentModalGame?.split("+").includes(e.version));
    if (!keepGame) currentModalGame = getDefaultGameValue(fullPokemon);

    currentActivePokemon = fullPokemon;
    const navContext = getModalNavNeighbors(fullPokemon);
    renderPokemonModal(fullPokemon, modalContent, currentModalGame, navContext);
    if (modalContent) modalContent.scrollTop = 0;
    playPokemonCryAndSpeak(fullPokemon);
  } catch (err) {
    if (err.name === "AbortError") return;
    if (thisRequestToken === modalRequestToken && !modalOverlay.classList.contains("hidden")) {
      if (modalFloatingGame) {
        modalFloatingGame.classList.add("hidden");
      }
      renderError(`Could not load Pokémon details: ${err.message}`, modalContent);
    }
  }
}

function updateMovepoolTabCounts() {
  if (!currentActivePokemon || !modalContent) return;
  ["level-up", "machine", "egg", "tutor"].forEach((cat) => {
    const badge = modalContent.querySelector(`[data-tab-count="${cat}"]`);
    if (badge) {
      badge.textContent = getFilteredMoves(currentActivePokemon, currentModalGame, cat).length;
    }
  });
}

function updateMovepoolTable() {
  if (!currentActivePokemon) return;
  const tbody = document.getElementById("modal-moves-body");
  if (!tbody) return;

  const filteredMoves = getFilteredMoves(
    currentActivePokemon,
    currentModalGame,
    currentMoveCategory
  );

  tbody.innerHTML = renderMoveTableRows(filteredMoves, currentMoveCategory);
  updateMovepoolTabCounts();
}

// --- Favorites Loader & Unfavorite Handler ---
async function renderFavoritesModal() {
  if (!favoritesGrid) return;
  abortBackgroundOperations();
  const signal = createBackgroundSignal();

  const favIds = getFavoriteIds();
  if (favoritesCount) favoritesCount.textContent = favIds.length;

  if (favIds.length === 0) {
    favBook?.empty();
    return;
  }

  favoritesGrid.innerHTML = `<p class="loading-msg">Loading favorites...</p>`;

  try {
    const { pokemonList } = await fetchPokemonBatch(favIds, 0, favIds.length, signal);
    pokemonList.forEach((p) => fetchedCache.set(p.id, p));
    favBook?.render(pokemonList);
  } catch (err) {
    if (err.name !== "AbortError") {
      favoritesGrid.innerHTML = `<p class="error-msg">Failed to load favorites.</p>`;
    }
  }
}

async function renderCollectionModal(prefix, container, countElem) {
  if (!container) return;
  abortBackgroundOperations();
  const signal = createBackgroundSignal();

  const targetIds = prefix === "caught" ? getCaughtIds() : (prefix === "fav" ? getFavoriteIds() : []);
  if (countElem) countElem.textContent = targetIds.length;

  if (targetIds.length === 0) {
    container.innerHTML = `<div class="modal-empty-state">No Pokémon recorded yet.</div>`;
    return;
  }

  container.innerHTML = `<p class="loading-msg">Loading entries...</p>`;

  try {
    const { pokemonList } = await fetchPokemonBatch(targetIds, 0, targetIds.length, signal);
    pokemonList.forEach((p) => fetchedCache.set(p.id, p));
    renderPokemonGrid(pokemonList, container, spriteDisplayMode, false);
  } catch (err) {
    if (err.name !== "AbortError") {
      container.innerHTML = `<p class="error-msg">Failed to load entries.</p>`;
    }
  }
}

function updateCaughtProgress(totalCaught) {
  const percent = ((totalCaught / 1025) * 100).toFixed(1);
  if (caughtProgressFill) {
    caughtProgressFill.style.width = `${Math.min(100, percent)}%`;
  }
  if (caughtProgressPercent) {
    caughtProgressPercent.textContent = `${percent}%`;
  }
}

// ==========================================
// PC STORAGE BOX & DRAWER SYSTEM
// ==========================================

function closePCDrawer() {
  if (pcSlideDrawer) pcSlideDrawer.classList.remove("open");
  if (pcDrawerBackdrop) pcDrawerBackdrop.classList.add("hidden");
  if (caughtBoxGrid) {
    caughtBoxGrid.querySelectorAll(".pc-box-slot").forEach((s) => s.classList.remove("active"));
  }
  activeSelectedBoxPokemon = null;
}

function openPCDrawer(pokemon) {
  if (!pokemon) return;
  activeSelectedBoxPokemon = pokemon;

  if (pcMonId) pcMonId.textContent = `#${String(pokemon.id).padStart(3, "0")}`;
  if (pcMonName) pcMonName.textContent = pokemon.name;
  if (pcMonGenus) pcMonGenus.textContent = pokemon.genus || "Pokémon";

  const artworkSrc = fixSpriteUrl(
    pokemon.officialArtwork ||
      pokemon.image ||
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${pokemon.id}.png`
  );
  if (pcMonArtwork) {
    delete pcMonArtwork.dataset.fallbackDone;
    pcMonArtwork.dataset.fallbackIdx = "0";
    pcMonArtwork.dataset.fallbacks = buildSpriteFallbacks(pokemon, "artwork", pokemon.rawName);
    pcMonArtwork.decoding = "async";
    pcMonArtwork.src = artworkSrc;
  }

  const spriteSrc = fixSpriteUrl(
    pokemon.sprite ||
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${pokemon.id}.png`
  );
  if (pcMonSprite) {
    delete pcMonSprite.dataset.fallbackDone;
    pcMonSprite.dataset.fallbackIdx = "0";
    pcMonSprite.dataset.fallbacks = buildSpriteFallbacks(pokemon, "pixel", pokemon.rawName);
    pcMonSprite.decoding = "async";
    pcMonSprite.src = spriteSrc;
  }

  if (pcMonTypes) {
    pcMonTypes.innerHTML = (pokemon.types || [])
      .map((t) => typeBadge(t))
      .join("");
  }

  if (pcMonHp) pcMonHp.textContent = pokemon.stats?.hp || "-";
  if (pcMonAtk) pcMonAtk.textContent = pokemon.stats?.attack || "-";
  if (pcMonDef) pcMonDef.textContent = pokemon.stats?.defense || "-";

  if (pcSlideDrawer) pcSlideDrawer.classList.add("open");
  if (pcDrawerBackdrop) pcDrawerBackdrop.classList.remove("hidden");

  if (pcSummaryEmpty) pcSummaryEmpty.classList.add("hidden");
  if (pcSummaryContent) pcSummaryContent.classList.remove("hidden");
}

function filterAndSortCaughtList(list) {
  let result = [...list];

  // 1. Generation filter
  if (pcSelectedGen !== "all") {
    result = result.filter((p) => isItemInGenRange(p, pcSelectedGen));
  }

  // 2. Sort by Criteria and Direction
  result.sort((a, b) => {
    let cmp = 0;
    if (pcSortCriteria === "name") {
      cmp = a.name.localeCompare(b.name);
    } else if (pcSortCriteria === "type") {
      const typeA = a.types?.[0] || "";
      const typeB = b.types?.[0] || "";
      cmp = typeA.localeCompare(typeB) || a.id - b.id;
    } else {
      cmp = a.id - b.id;
    }
    return pcSortDirection === "desc" ? -cmp : cmp;
  });

  return result;
}

async function renderPCStorageBox() {
  if (!caughtBoxGrid) return;
  closePCDrawer();
  abortBackgroundOperations();
  const signal = createBackgroundSignal();

  const caughtIds = getCaughtIds();

  if (caughtCount) caughtCount.textContent = caughtIds.length;
  updateCaughtProgress(caughtIds.length);

  if (caughtIds.length === 0) {
    caughtBoxGrid.innerHTML = `<p class="status-message" style="grid-column: 1 / -1;">No Pokémon caught yet.</p>`;
    if (pcSummaryContent) pcSummaryContent.classList.add("hidden");
    if (pcSummaryEmpty) pcSummaryEmpty.classList.remove("hidden");
    return;
  }

  caughtBoxGrid.innerHTML = `<p class="loading-msg" style="grid-column: 1 / -1;">Loading caught Pokémon...</p>`;

  try {
    const { pokemonList } = await fetchPokemonBatch(caughtIds, 0, caughtIds.length, signal);
    pokemonList.forEach((p) => fetchedCache.set(p.id, p));

    const sortedList = filterAndSortCaughtList(pokemonList);

    if (sortedList.length === 0) {
      caughtBoxGrid.innerHTML = `<p class="status-message" style="grid-column: 1 / -1;">No caught Pokémon in this generation.</p>`;
      return;
    }

    caughtBoxGrid.innerHTML = sortedList
      .map((p) => {
        const sprite = fixSpriteUrl(
          p.sprite ||
            `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${p.id}.png`
        );
        const fallbacks = buildSpriteFallbacks(p, "pixel", p.rawName);
        return `
          <div class="pc-box-slot" data-id="${p.id}" title="${escapeHtml(p.name)} (#${p.id})">
            <img src="${sprite}" data-fallbacks="${escapeHtml(fallbacks)}" alt="${escapeHtml(p.name)}" class="pc-pixel-sprite" loading="lazy" decoding="async" />
          </div>
        `;
      })
      .join("");
  } catch (err) {
    if (err.name !== "AbortError") {
      caughtBoxGrid.innerHTML = `<p class="error-msg" style="grid-column: 1 / -1;">Error loading Pokémon.</p>`;
    }
  }
}

// ==========================================
// SCANNER UTILITIES
// ==========================================

function closeScanner() {
  stopScanner();
  setScannerGuide(false);
  if (scannerModal) scannerModal.classList.add("hidden");
}

// Step-by-step scan guide: a side panel (bottom sheet on phones)
const scannerGuide = document.getElementById("scanner-guide");
const scannerHelpBtn = document.getElementById("scanner-help-btn");
function setScannerGuide(open) {
  if (!scannerGuide) return;
  scannerModal?.classList.toggle("guide-open", open);
  scannerGuide.setAttribute("aria-hidden", open ? "false" : "true");
  scannerHelpBtn?.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) document.getElementById("scanner-guide-close")?.focus({ preventScroll: true });
}
function isScannerGuideOpen() {
  return !!scannerModal?.classList.contains("guide-open");
}
scannerHelpBtn?.addEventListener("click", () => setScannerGuide(!isScannerGuideOpen()));
document.getElementById("scanner-guide-close")?.addEventListener("click", () => {
  setScannerGuide(false);
  scannerHelpBtn?.focus({ preventScroll: true });
});
document.getElementById("scanner-guide-backdrop")?.addEventListener("click", () => setScannerGuide(false));
// The upload button is a <label>: let Enter / Space open the file picker too
document.querySelector('label[for="image-upload-input"]')?.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    imageUploadInput?.click();
  }
});

function closeGameModal() {
  stopMinigame();
  if (gameModal) gameModal.classList.add("hidden");
}

// ==========================================
// INITIALIZATION & EVENT LISTENERS
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
  // Modals live at <body> level so a transformed/filtered ancestor can never
  // offset them. Screens stay inside #app, between the header and the wheel.
  document.querySelectorAll(".modal-overlay:not(.app-screen)").forEach((m) => {
    if (m.parentElement !== document.body) document.body.appendChild(m);
  });

  if ("speechSynthesis" in window) {
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
  }

  document.querySelectorAll('input[name="narrator-voice"]').forEach((radio) => {
    if (radio.value === narratorVoice) radio.checked = true;
    radio.addEventListener("change", (e) => {
      narratorVoice = e.target.value;
      localStorage.setItem("narrator_voice", narratorVoice);
      previewNarratorVoice(narratorVoice);
    });
  });
  document.querySelectorAll(".voice-preview-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      previewNarratorVoice(btn.dataset.voice);
    });
  });

  // Set active radio based on stored sprite display mode
  document.querySelectorAll('input[name="display-sprite-mode"]').forEach((radio) => {
    if (radio.value === spriteDisplayMode) radio.checked = true;
    radio.addEventListener("change", (e) => {
      spriteDisplayMode = e.target.value;
      localStorage.setItem("sprite_display_mode", spriteDisplayMode);
      reRenderGrid();
      checkAndFillViewport();
    });
  });

  if (gridContainer) {
    gridContainer.classList.toggle("pc-box-layout", spriteDisplayMode === "pixel");
  }

  updateTeamUI();
  syncCollectionBadges();
  renderActiveFilterChips();
  initNativeApkFeatures({
    dismissTopmostOverlay,
    showToast: showTeamToast,
  });

  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", () => {
      resetAllFilters();
    });
  }

  if (activeFilterChips) {
    activeFilterChips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-clear-filter]");
      if (!chip) return;
      const key = chip.dataset.clearFilter;
      if (key === "all") {
        resetAllFilters();
        return;
      }
      if (key === "query") {
        clearTimeout(searchDebounceTimer);
        setSearchLoading(false);
        filterState.query = "";
        if (searchInput) searchInput.value = "";
        syncSearchClearState();
      } else if (key === "type1") {
        filterState.type1 = "all";
        resetDropdownUI("type-dropdown", "all", "Type 1: All");
      } else if (key === "type2") {
        filterState.type2 = "all";
        resetDropdownUI("type2-dropdown", "all", "Type 2: All");
      } else if (key === "gen") {
        filterState.gen = "all";
        resetDropdownUI("gen-dropdown", "all", "All Generations");
      }
      applyCombinedFilters();
    });
  }

  if (headerDexPill) {
    headerDexPill.addEventListener("click", () => {
      navigateTo("pc");
    });
  }

  if (backToTopBtn && gridContainer) {
    backToTopBtn.addEventListener("click", () => {
      gridContainer.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  if (filterExpandBtn && filterDrawer) {
    filterExpandBtn.addEventListener("click", () => {
      filterDrawer.classList.toggle("collapsed");
      filterExpandBtn.classList.toggle("active");
    });
  }

  setupCustomDropdown("type-dropdown", (selectedType) => {
    filterState.type1 = selectedType;
    applyCombinedFilters();
  });

  setupCustomDropdown("type2-dropdown", (selectedType2) => {
    filterState.type2 = selectedType2;
    applyCombinedFilters();
  });

  setupCustomDropdown("gen-dropdown", (selectedGen) => {
    filterState.gen = selectedGen;
    applyCombinedFilters();
  });

  fetchFullPokedexDirectory().then((dir) => {
    pokedexDirectory = dir;
  });

  // Initialize Theme
  const savedTheme = localStorage.getItem("app_theme") || "default";
  applyTheme(savedTheme);

  document.querySelectorAll('input[name="app-ui-theme"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      applyTheme(e.target.value);
    });
  });

  await applyCombinedFilters();
  triggerPokeballOpening();
});

document.addEventListener("click", () => {
  document.querySelectorAll(".custom-dropdown").forEach((d) => d.classList.remove("open"));
  if (pcGenMenu) pcGenMenu.classList.add("collapsed");
  if (pcFilterMenu) pcFilterMenu.classList.add("collapsed");
});

// --- Settings Modal Listeners ---
if (settingsOpenBtn && settingsModal) {
  settingsOpenBtn.addEventListener("click", () => settingsModal.classList.remove("hidden"));
}
if (settingsCloseBtn && settingsModal) {
  settingsCloseBtn.addEventListener("click", () => settingsModal.classList.add("hidden"));
}
if (settingsModal) {
  settingsModal.addEventListener("click", (e) => {
    if (e.target === settingsModal) {
      settingsModal.classList.add("hidden");
      return;
    }

    const trigger = e.target.closest(".settings-accordion-trigger");
    if (trigger) {
      const section = trigger.closest(".settings-accordion");
      if (!section) return;
      const isOpen = section.classList.toggle("open");
      trigger.setAttribute("aria-expanded", String(isOpen));
    }
  });
}

// --- Main Grid Infinite Scroll & Back-to-Top (rAF-throttled passive scroll) ---
if (gridContainer) {
  let gridScrollRafPending = false;
  gridContainer.addEventListener(
    "scroll",
    () => {
      if (gridScrollRafPending) return;
      gridScrollRafPending = true;
      requestAnimationFrame(() => {
        gridScrollRafPending = false;
        if (backToTopBtn) {
          backToTopBtn.classList.toggle("hidden", gridContainer.scrollTop <= 500);
        }
        if (
          gridContainer.scrollTop + gridContainer.clientHeight >=
          gridContainer.scrollHeight - 350
        ) {
          loadScrollBatch(false);
        }
      });
    },
    { passive: true }
  );
}

// --- Live Search ---
function syncSearchClearState() {
  const hasValue = Boolean(searchInput && searchInput.value.length > 0);
  if (searchClearBtn) {
    searchClearBtn.classList.toggle("hidden", !hasValue);
  }
  if (searchKbdHint) {
    searchKbdHint.classList.toggle("hidden", hasValue);
  }
  const searchWrapper = searchInput?.closest(".search-box-wrapper");
  if (searchWrapper) {
    searchWrapper.classList.toggle("has-query", hasValue);
  }
}

if (searchInput) {
  const debouncedSearch = debounce((value) => {
    filterState.query = value;
    applyCombinedFilters();
  }, 350);

  syncSearchClearState();

  searchInput.addEventListener("input", (e) => {
    syncSearchClearState();
    debouncedSearch(e.target.value);
  });
}

// Typing feel: mechanical key click + a springy bounce of the field on every
// keystroke. Uses the input event so phone keyboards (which often report
// "Unidentified" keydowns) get it too. Two alternating classes restart the
// CSS animation without forcing a layout.
const TYPING_INPUT_TYPES = new Set(["text", "search", "email", "url", ""]);
let typingFlip = false;
document.addEventListener("input", (e) => {
  const el = e.target;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  if (el instanceof HTMLInputElement && !TYPING_INPUT_TYPES.has(el.type)) return;
  playSfx("key");
  const box = el.closest(".search-box-wrapper") || el;
  typingFlip = !typingFlip;
  box.classList.toggle("key-bounce-a", typingFlip);
  box.classList.toggle("key-bounce-b", !typingFlip);
});

if (searchClearBtn && searchInput) {
  searchClearBtn.addEventListener("click", () => {
    clearTimeout(searchDebounceTimer);
    setSearchLoading(false);
    searchInput.value = "";
    filterState.query = "";
    syncSearchClearState();
    applyCombinedFilters();
    searchInput.focus();
  });
}

// --- Main Grid Card Event Delegations ---
if (gridContainer) {
  gridContainer.addEventListener("click", (e) => {
    // 1. Caught / Identified Toggle
    const caughtBtn = e.target.closest(".caught-btn");
    if (caughtBtn) {
      e.stopPropagation();
      const pokeId = Number(caughtBtn.dataset.id);
      const isCaught = togglePokemonCaught(pokeId);
      caughtBtn.classList.toggle("active", isCaught);
      caughtBtn.title = isCaught ? "Identified / Caught" : "Mark Caught";
      syncCollectionBadges();
      showTeamToast(isCaught ? "Marked as Caught!" : "Removed from Caught list", isCaught ? "pokeball" : null);
      return;
    }

    // 2. Favorite / Love Toggle
    const favBtn = e.target.closest(".fav-btn");
    if (favBtn) {
      e.stopPropagation();
      const pokeId = Number(favBtn.dataset.id);
      const isFav = togglePokemonFavorite(pokeId);
      favBtn.classList.toggle("active", isFav);
      favBtn.title = isFav ? "Favorited" : "Favorite";
      const icon = favBtn.querySelector("i");
      if (icon) {
        icon.className = isFav ? "fa-solid fa-heart" : "fa-regular fa-heart";
      }
      syncCollectionBadges();
      showTeamToast(isFav ? "Added to Favorites!" : "Removed from Favorites", isFav ? "heart" : null);
      return;
    }

    // 3. Add / Remove from Team Toggle
    const addTeamBtn = e.target.closest(".add-team-btn");
    if (addTeamBtn) {
      e.stopPropagation();
      const pokemonId = Number(addTeamBtn.dataset.id);
      const pokemon = fetchedCache.get(pokemonId);
      const isCurrentlyInTeam = getTeamIds().includes(pokemonId);

      if (isCurrentlyInTeam) {
        removeFromTeam(pokemonId);
        const labelName = pokemon ? pokemon.name.toUpperCase() : `#${pokemonId}`;
        showTeamToast(`Removed ${labelName} from your team`);
        updateTeamUI();
        return;
      }

      if (pokemon) {
        const result = addToTeam(pokemon);
        if (result.success) {
          const card = addTeamBtn.closest(".pokemon-card");
          if (card) {
            card.classList.remove("anim-team-added");
            void card.offsetWidth;
            card.classList.add("anim-team-added");
          }
          showTeamToast(`Added ${pokemon.name.toUpperCase()} to your team!`);
          updateTeamUI();
        } else {
          showTeamToast(result.message);
        }
      }
      return;
    }

    // 4. Open Modal Card View
    const card = e.target.closest(".pokemon-card");
    if (card) {
      const pokemonId = Number(card.dataset.id);
      openPokemonModal(pokemonId);
    }
  });
}

function closeGameFabPopover() {
  const popover = modalFloatingGame?.querySelector("#game-fab-popover");
  const fabBtn = modalFloatingGame?.querySelector("#game-fab-btn");
  if (popover) popover.classList.add("collapsed");
  if (fabBtn) {
    fabBtn.classList.remove("active");
    fabBtn.setAttribute("aria-expanded", "false");
  }
}

function closePokemonModal(resumeScreen = true) {
  closeGameFabPopover();
  stopPokedexAudio();
  if (modalContent) modalContent.scrollTop = 0;
  if (modalFloatingGame) modalFloatingGame.classList.add("hidden");
  if (modalOverlay) modalOverlay.classList.add("hidden");
  currentModalGame = null; // next Pokémon opens on its debut game
  // Back on the scan screen after a scan result: turn the camera back on
  if (resumeScreen !== false && currentScreen === "scan" && scannerModal && !scannerModal.classList.contains("hidden")) {
    startCameraStream(scannerVideo, scannerStatus);
  }
}

if (modalFloatingGame) {
  modalFloatingGame.addEventListener("click", (e) => {
    // Toggle floating Game / Generation popover
    const fabBtn = e.target.closest("#game-fab-btn");
    if (fabBtn) {
      e.stopPropagation();
      const popover = modalFloatingGame.querySelector("#game-fab-popover");
      if (popover) {
        const willOpen = popover.classList.contains("collapsed");
        popover.classList.toggle("collapsed");
        if (willOpen) popover.querySelector(".game-pill-btn.active")?.scrollIntoView({ block: "nearest" });
        fabBtn.classList.toggle("active", willOpen);
        fabBtn.setAttribute("aria-expanded", willOpen.toString());
      }
      return;
    }

    // Select a Game Version pill
    const gamePill = e.target.closest(".game-pill-btn");
    if (gamePill) {
      e.stopPropagation();
      modalFloatingGame.querySelectorAll(".game-pill-btn").forEach((p) => {
        p.classList.remove("active");
        p.setAttribute("aria-checked", "false");
      });
      gamePill.classList.add("active");
      gamePill.setAttribute("aria-checked", "true");

      currentModalGame = gamePill.dataset.game;
      const fabLabel = modalFloatingGame.querySelector("#game-fab-label");
      if (fabLabel) {
        fabLabel.textContent = getGameFabLabel(currentActivePokemon, currentModalGame);
      }
      const fab = modalFloatingGame.querySelector("#game-fab-btn");
      if (fab) {
        fab.setAttribute("style", gameColorStyle(findGameOption(currentActivePokemon, currentModalGame)));
        fab.classList.remove("picked");
        requestAnimationFrame(() => fab.classList.add("picked"));
      }

      closeGameFabPopover();

      if (currentActivePokemon) {
        const newFlavorText = getPokemonFlavorText(currentActivePokemon, currentModalGame);
        const flavorElem = document.getElementById("modal-flavor-text");
        if (flavorElem) {
          flavorElem.textContent = `"${newFlavorText}"`;
        }

        updateMovepoolTable();
        speakPokemonEntry(currentActivePokemon, newFlavorText);
      }
    }
  });
}

// --- Detail Modal Interactive Delegations ---
if (modalContent) {
  modalContent.addEventListener("click", (e) => {
    closeGameFabPopover();

    // 0. Prev / Next Pokémon Navigation
    const prevBtn = e.target.closest("#modal-prev-btn");
    if (prevBtn && !prevBtn.disabled && currentActivePokemon) {
      const { prevId } = getModalNavNeighbors(currentActivePokemon);
      if (prevId !== null) openPokemonModal(prevId);
      return;
    }

    const nextBtn = e.target.closest("#modal-next-btn");
    if (nextBtn && !nextBtn.disabled && currentActivePokemon) {
      const { nextId } = getModalNavNeighbors(currentActivePokemon);
      if (nextId !== null) openPokemonModal(nextId);
      return;
    }

    // 1. Direct Artwork or Shiny Pill Click Shiny Toggle & Sparkle Burst
    // Secret: triple-tap the artwork to reveal the shiny form
    if (e.target.closest("#modal-primary-img")) {
      const now = Date.now();
      shinyTapState.count = now - shinyTapState.last < 450 ? shinyTapState.count + 1 : 1;
      shinyTapState.last = now;
      if (shinyTapState.count >= 3) {
        shinyTapState.count = 0;
        toggleModalShiny();
      }
      return;
    }

    // 2. Fixed Bottom Action Bar: Favorite Toggle
    const favBtn = e.target.closest("#modal-fav-action");
    if (favBtn) {
      const id = Number(favBtn.dataset.id);
      const isFav = togglePokemonFavorite(id);
      favBtn.classList.toggle("active", isFav);
      favBtn.setAttribute("aria-pressed", String(isFav));
      favBtn.title = isFav ? "Favorited" : "Favorite";
      const icon = favBtn.querySelector("i");
      if (icon) {
        icon.className = isFav ? "fa-solid fa-heart" : "fa-regular fa-heart";
      }
      const labelSpan = favBtn.querySelector("span");
      if (labelSpan) labelSpan.textContent = isFav ? "Saved" : "Favorite";

      const gridCardFavBtn = document.querySelector(`.pokemon-card[data-id="${id}"] .fav-btn`);
      if (gridCardFavBtn) {
        gridCardFavBtn.classList.toggle("active", isFav);
        gridCardFavBtn.title = isFav ? "Favorited" : "Favorite";
        const gridIcon = gridCardFavBtn.querySelector("i");
        if (gridIcon) gridIcon.className = isFav ? "fa-solid fa-heart" : "fa-regular fa-heart";
      }
      syncCollectionBadges();
      showTeamToast(isFav ? "Added to Favorites!" : "Removed from Favorites", isFav ? "heart" : null);
      return;
    }

    // 3. Fixed Bottom Action Bar: Caught Toggle
    const caughtBtn = e.target.closest("#modal-caught-action");
    if (caughtBtn) {
      const id = Number(caughtBtn.dataset.id);
      const isCaught = togglePokemonCaught(id);
      caughtBtn.classList.toggle("active", isCaught);
      caughtBtn.setAttribute("aria-pressed", String(isCaught));
      caughtBtn.title = isCaught ? "Identified / Caught" : "Mark Caught";
      const labelSpan = caughtBtn.querySelector("span");
      if (labelSpan) labelSpan.textContent = isCaught ? "Caught" : "Mark Caught";

      const gridCardCaughtBtn = document.querySelector(`.pokemon-card[data-id="${id}"] .caught-btn`);
      if (gridCardCaughtBtn) {
        gridCardCaughtBtn.classList.toggle("active", isCaught);
        gridCardCaughtBtn.title = isCaught ? "Identified / Caught" : "Mark Caught";
      }
      syncCollectionBadges();
      showTeamToast(isCaught ? "Marked as Caught!" : "Removed from Caught list", isCaught ? "pokeball" : null);
      return;
    }

    // 4. Fixed Bottom Action Bar: Add to Team / Remove from Team Toggle
    const teamBtn = e.target.closest("#modal-team-action");
    if (teamBtn && currentActivePokemon) {
      const inTeam = getTeamIds().includes(Number(currentActivePokemon.id));
      const icon = teamBtn.querySelector("i");
      const labelSpan = teamBtn.querySelector("span");

      if (inTeam) {
        removeFromTeam(currentActivePokemon.id);
        teamBtn.classList.remove("active");
        teamBtn.setAttribute("aria-pressed", "false");
        teamBtn.title = "Add to Team";
        if (icon) icon.className = "fa-solid fa-user-plus";
        if (labelSpan) labelSpan.textContent = "Add Team";
        showTeamToast(`Removed ${currentActivePokemon.name.toUpperCase()} from your team`);
      } else {
        const res = addToTeam(currentActivePokemon);
        if (res.success) {
          teamBtn.classList.add("active");
          teamBtn.setAttribute("aria-pressed", "true");
          teamBtn.title = "In Team (Click to remove)";
          if (icon) icon.className = "fa-solid fa-user-check";
          if (labelSpan) labelSpan.textContent = "In Team";
          showTeamToast(`Added ${currentActivePokemon.name.toUpperCase()} to your team!`);
        } else {
          showTeamToast(res.message);
        }
      }
      updateTeamUI();
      return;
    }

    // 7. Movepool Category Tabs
    const tabBtn = e.target.closest(".tab-btn");
    if (tabBtn) {
      modalContent.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      tabBtn.classList.add("active");
      currentMoveCategory = tabBtn.dataset.category;
      updateMovepoolTable();
      return;
    }

    // 8. Variety / Form Switcher
    const varietyCard = e.target.closest(".variety-card-item");
    if (varietyCard) {
      const targetName = varietyCard.dataset.name;
      if (targetName && (!currentActivePokemon || currentActivePokemon.rawName !== targetName)) {
        openPokemonModal(targetName);
      }
      return;
    }

    // 9. Evolution Tree Nodes
    const evoNode = e.target.closest(".evo-node");
    if (evoNode) {
      const evoTarget = evoNode.dataset.species;
      if (
        evoTarget &&
        (!currentActivePokemon ||
          (currentActivePokemon.rawName.toLowerCase() !== evoTarget.toLowerCase() &&
            currentActivePokemon.speciesName.toLowerCase() !== evoTarget.toLowerCase()))
      ) {
        openPokemonModal(evoTarget);
      }
      return;
    }

    // 10. Voice Wave Play / Stop
    const voiceBar = e.target.closest("#modal-voice-indicator");
    if (voiceBar && activePokemonForVoice) {
      if (isNarrating()) {
        stopPokedexAudio();
      } else {
        stopPokedexAudio();
        const text = getPokemonFlavorText(activePokemonForVoice, currentModalGame);
        speakPokemonEntry(activePokemonForVoice, text);
      }
    }
  });
}

// ==========================================
// SCREENS + NAV WHEEL
// Team / Favs / PC / Games / Scan are full screens docked in the app area
// (between header and wheel). The Pokémon detail stays a modal on top.
// ==========================================
const appRoot = document.getElementById("app");
let currentScreen = "dex";
let dexScrollTop = 0;

function screenElement(name) {
  switch (name) {
    case "team": return teamModal;
    case "favs": return favoritesModal;
    case "pc": return caughtModal;
    case "games": return document.getElementById("quiz-hub");
    case "whos": return gameModal;
    case "scan": return scannerModal;
    default: return null;
  }
}

function leaveScreen(name) {
  switch (name) {
    case "team":
      closeBuildEditor();
      teamModal?.classList.add("hidden");
      break;
    case "favs":
      favBook?.reset();
      stopNarration();
      favoritesModal?.classList.add("hidden");
      break;
    case "pc":
      closePCDrawer();
      pcGenMenu?.classList.add("collapsed");
      pcFilterMenu?.classList.add("collapsed");
      releaseConfirmDialog?.classList.add("hidden");
      caughtModal?.classList.add("hidden");
      break;
    case "games":
      closeQuizHub();
      break;
    case "whos":
      closeGameModal();
      break;
    case "scan":
      closeScanner();
      break;
  }
}

function enterScreen(name) {
  switch (name) {
    case "team":
      updateTeamUI();
      teamModal?.classList.remove("hidden");
      break;
    case "favs":
      favoritesModal?.classList.remove("hidden");
      renderFavoritesModal();
      break;
    case "pc":
      caughtModal?.classList.remove("hidden");
      if (caughtBoxGrid) {
        renderPCStorageBox();
      } else {
        renderCollectionModal("caught", caughtGrid, caughtCount).then(() => {
          updateCaughtProgress(Number(caughtCount?.textContent || 0));
        });
      }
      break;
    case "games":
      openQuizHub();
      break;
    case "whos":
      openWhosThatGame();
      break;
    case "scan":
      scannerModal?.classList.remove("hidden");
      startCameraStream(scannerVideo, scannerStatus);
      break;
  }
}

function navigateTo(name) {
  if (!name) return;
  if (modalOverlay && !modalOverlay.classList.contains("hidden")) closePokemonModal(false);
  if (filterDrawer && !filterDrawer.classList.contains("collapsed")) {
    filterDrawer.classList.add("collapsed");
    filterExpandBtn?.classList.remove("active");
  }
  if (name === currentScreen) {
    if (name === "dex" && gridContainer) gridContainer.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const prev = currentScreen;
  if (prev === "dex" && gridContainer) dexScrollTop = gridContainer.scrollTop;
  leaveScreen(prev);
  currentScreen = name;

  // Every screen (the dex included) fades in the same quiet way
  const el = screenElement(name) || appRoot;
  if (el) {
    el.classList.remove("screen-enter");
    void el.offsetWidth;
    el.classList.add("screen-enter");
  }
  // Leaving the dex: stop its batches/image work; the grid is skipped from
  // rendering entirely (content-visibility) until we come back
  if (name !== "dex") abortBackgroundOperations();
  document.body.classList.toggle("screen-open", name !== "dex");
  document.body.dataset.screen = name;
  // No bottom nav while playing Who's That (the Games hub handles its own games)
  if (name === "whos") document.body.classList.add("game-playing");
  else if (name !== "games") document.body.classList.remove("game-playing");
  // The skipped grid can lose its scroll offset; put the user back where they were
  if (name === "dex" && gridContainer) gridContainer.scrollTop = dexScrollTop;
  enterScreen(name);
  setActiveNav(name === "whos" ? "games" : name);
}

const navItems = [...document.querySelectorAll(".bottom-nav-item[data-screen]")];
function setActiveNav(key) {
  navItems.forEach((btn) => {
    const on = btn.dataset.screen === key;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-current", on ? "page" : "false");
  });
}
// Each bar button opens its screen; tapping it again closes back to the dex
navItems.forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.screen;
    const showing = currentScreen === "whos" ? "games" : currentScreen;
    navigateTo(showing === key ? "dex" : key);
  });
});

document.addEventListener("animationend", (e) => {
  if (e.target.classList?.contains("screen-enter")) e.target.classList.remove("screen-enter");
});

// Favorites scrapbook: tags, notes, compare, gallery, favorite of the day
const favBook = favoritesGrid
  ? initFavBook({
      toolbar: document.getElementById("fav-toolbar"),
      fotd: document.getElementById("fav-fotd"),
      grid: favoritesGrid,
      compareBar: document.getElementById("fav-compare-bar"),
      editor: document.getElementById("fav-editor"),
      compare: document.getElementById("fav-compare"),
      openPokemon: (id) => openPokemonModal(id),
      unfavorite: (id) => {
        setPokemonFavorite(id, false);
        renderFavoritesModal();
        syncCardToggleState(id);
        syncCollectionBadges();
        showTeamToast("Removed from Favorites");
      },
      speak: (p, btn) => {
        const text = `${p.name}. ${p.genus}. ${(p.types || []).join(" and ")} type. ${String(p.description || "").replace(/\s+/g, " ").trim()}`;
        btn.classList.add("speaking");
        speakLine(text, narratorVoice, { onEnd: () => btn.classList.remove("speaking") });
      },
      toast: (msg) => showTeamToast(msg),
    })
  : null;

function openWhosThatGame() {
  abortBackgroundOperations();
  if (nextPokemonBtn) nextPokemonBtn.style.display = "none";
  startNewRound(gameImg, gameOptions, gameFeedback, streakCount, highscoreCount);
  gameModal.classList.remove("hidden");
  document.body.classList.add("game-open");
  syncMusicToggles();
  playMusic("whos");
}

// Stop the Who's That music however the game modal gets closed
if (gameModal) {
  new MutationObserver(() => {
    if (gameModal.classList.contains("hidden")) {
      stopMusic();
      document.body.classList.remove("game-open");
    }
  }).observe(gameModal, { attributes: true, attributeFilter: ["class"] });
}

initQuizHub({ onWhosThat: () => navigateTo("whos"), onClose: () => navigateTo("dex") });

// --- Team Modal Listeners ---
if (teamGrid) {
  teamGrid.addEventListener("click", (e) => {
    const removeBtn = e.target.closest(".remove-btn");
    if (removeBtn) {
      e.stopPropagation();
      const pokemonId = Number(removeBtn.dataset.id);
      removeFromTeam(pokemonId);
      updateTeamUI();
      return;
    }

    if (e.target.closest("[data-team-add]")) {
      teamAdd.open();
      return;
    }

    const buildBtn = e.target.closest("[data-build]");
    if (buildBtn) {
      e.stopPropagation();
      openBuildEditor(Number(buildBtn.dataset.build), { onSaved: () => updateTeamUI() });
      return;
    }

    const teamCard = e.target.closest(".team-card[data-id]:not(.team-slot-empty)");
    if (teamCard) {
      const pokemonId = Number(teamCard.dataset.id);
      openPokemonModal(pokemonId);
    }
  });
}

if (clearTeamBtn) {
  clearTeamBtn.addEventListener("click", () => {
    clearTeam();
    updateTeamUI();
  });
}

// --- PC Storage Grid & Drawer Events ---
if (caughtBoxGrid) {
  caughtBoxGrid.addEventListener("click", (e) => {
    const slot = e.target.closest(".pc-box-slot");
    if (!slot) return;

    caughtBoxGrid.querySelectorAll(".pc-box-slot").forEach((s) => s.classList.remove("active"));
    slot.classList.add("active");

    const pokemonId = Number(slot.dataset.id);
    const pokemon = fetchedCache.get(pokemonId);
    if (pokemon) {
      openPCDrawer(pokemon);
    }
  });
}

if (pcDrawerCloseBtn) pcDrawerCloseBtn.addEventListener("click", closePCDrawer);
if (pcDrawerBackdrop) pcDrawerBackdrop.addEventListener("click", closePCDrawer);

if (pcUnmarkBtn) {
  pcUnmarkBtn.addEventListener("click", () => {
    if (!activeSelectedBoxPokemon) return;

    const id = activeSelectedBoxPokemon.id;
    const name = activeSelectedBoxPokemon.name;

    setPokemonCaught(id, false);
    showTeamToast(`Released ${name.toUpperCase()} from Caught list!`);

    closePCDrawer();
    renderPCStorageBox();
    syncCardToggleState(id);
    syncCollectionBadges();
  });
}

if (pcOpenDetailsBtn) {
  pcOpenDetailsBtn.addEventListener("click", () => {
    if (!activeSelectedBoxPokemon) return;
    openPokemonModal(activeSelectedBoxPokemon.id);
  });
}

// --- Floating Filter & Gen Button Listeners ---
if (pcGenBtn && pcGenMenu) {
  pcGenBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    pcGenMenu.classList.toggle("collapsed");
    if (pcFilterMenu) pcFilterMenu.classList.add("collapsed");
  });

  pcGenMenu.addEventListener("click", (e) => {
    const opt = e.target.closest(".pc-gen-option");
    if (!opt) return;
    pcGenMenu.querySelectorAll(".pc-gen-option").forEach((b) => b.classList.remove("active"));
    opt.classList.add("active");
    pcSelectedGen = opt.dataset.gen;
    pcGenMenu.classList.add("collapsed");
    renderPCStorageBox();
  });
}

if (pcFilterBtn && pcFilterMenu) {
  pcFilterBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    pcFilterMenu.classList.toggle("collapsed");
    if (pcGenMenu) pcGenMenu.classList.add("collapsed");
  });

  // Criteria buttons [ID, Name, Type]
  pcFilterMenu.querySelectorAll(".pc-criteria-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      pcFilterMenu.querySelectorAll(".pc-criteria-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      pcSortCriteria = btn.dataset.criteria;
      renderPCStorageBox();
    });
  });

  // Direction radio buttons (Ascending / Descending)
  pcFilterMenu.querySelectorAll('input[name="pc-sort-dir"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      pcSortDirection = e.target.value;
      renderPCStorageBox();
    });
  });
}

// --- Release All Confirmation Dialog Listeners ---
if (clearCaughtBtn && releaseConfirmDialog) {
  clearCaughtBtn.addEventListener("click", () => {
    releaseConfirmDialog.classList.remove("hidden");
  });
}

if (confirmCancelRelease && releaseConfirmDialog) {
  confirmCancelRelease.addEventListener("click", () => {
    releaseConfirmDialog.classList.add("hidden");
  });
}

if (confirmAcceptRelease && releaseConfirmDialog) {
  confirmAcceptRelease.addEventListener("click", () => {
    clearAllCaught();
    releaseConfirmDialog.classList.add("hidden");
    closePCDrawer();
    renderPCStorageBox();
    reRenderGrid();
    syncCollectionBadges();
    showTeamToast("All Pokémon have been released!");
  });
}

// --- Minigame Listeners ---
if (gameOptions) {
  gameOptions.addEventListener("click", (e) => {
    if (e.target.classList.contains("option-btn")) {
      handleGuess(
        e.target.dataset.name,
        gameImg,
        gameFeedback,
        gameOptions,
        nextPokemonBtn,
        streakCount,
        highscoreCount
      );
    }
  });
}

if (nextPokemonBtn) {
  nextPokemonBtn.addEventListener("click", () => {
    nextPokemonBtn.classList.remove("visible");
    startNewRound(gameImg, gameOptions, gameFeedback, streakCount, highscoreCount);
  });
}

// --- Scanner / Lens Listeners ---
if (captureScanBtn) {
  captureScanBtn.addEventListener("click", async () => {
    const scannedPokemon = await captureAndScanFrame(
      scannerVideo,
      scannerCanvas,
      scannerStatus
    );

    if (scannedPokemon) {
      setTimeout(() => {
        if (scannerModal && scannerModal.classList.contains("hidden")) return;
        stopScanner();
        openPokemonModal(scannedPokemon.id);
      }, 1000);
    }
  });
}

if (imageUploadInput) {
  imageUploadInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const scannedPokemon = await scanUploadedFile(file, scannerStatus);

    e.target.value = ""; // Reset so identical file can be selected again

    if (scannedPokemon) {
      setTimeout(() => {
        if (scannerModal && scannerModal.classList.contains("hidden")) return;
        stopScanner();
        openPokemonModal(scannedPokemon.id);
      }, 1000);
    }
  });
}

// --- General Modal Closure Handlers ---
if (modalCloseBtn) {
  modalCloseBtn.addEventListener("click", closePokemonModal);
}
if (modalOverlay) {
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) {
      closePokemonModal();
    }
  });
}

// Screens: their close buttons step back (Who's That -> Games, others -> Dex)
if (teamCloseBtn) teamCloseBtn.addEventListener("click", () => navigateTo("dex"));
if (gameCloseBtn) gameCloseBtn.addEventListener("click", () => navigateTo("games"));
if (favoritesCloseBtn) favoritesCloseBtn.addEventListener("click", () => navigateTo("dex"));
if (caughtCloseBtn) caughtCloseBtn.addEventListener("click", () => navigateTo("dex"));
if (scannerCloseBtn) scannerCloseBtn.addEventListener("click", () => navigateTo("dex"));

let gridObserver = null;
let gridSentinel = null;

function setupGridObserver() {
  if (gridObserver) gridObserver.disconnect();

  gridObserver = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting && scrollState.active && !scrollState.loading && scrollState.hasMore) {
        loadScrollBatch(false);
      }
    },
    { root: gridContainer, rootMargin: "250px" }
  );

  if (gridSentinel) {
    gridObserver.observe(gridSentinel);
  }
}

async function checkAndFillViewport() {
  ensureGridSentinel();

  if (
    scrollState.active &&
    scrollState.hasMore &&
    !scrollState.loading &&
    gridContainer.scrollHeight <= gridContainer.clientHeight + 100
  ) {
    await loadScrollBatch(false);
  }
}

let themeSwitchFrame = 0;

function applyTheme(themeName) {
  const activeTheme = themeName || "default";
  // Switch colours in one step: otherwise every card and button animates to
  // the new theme at once (thousands of transitions in the same frame)
  const root = document.documentElement;
  root.classList.add("theme-switching");
  cancelAnimationFrame(themeSwitchFrame);
  themeSwitchFrame = requestAnimationFrame(() => {
    themeSwitchFrame = requestAnimationFrame(() => root.classList.remove("theme-switching"));
  });
  if (activeTheme === "default") {
    document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("app_theme", "default");
  } else {
    document.documentElement.setAttribute("data-theme", activeTheme);
    localStorage.setItem("app_theme", activeTheme);
  }

  document.querySelectorAll('input[name="app-ui-theme"]').forEach((radio) => {
    radio.checked = radio.value === activeTheme;
  });
}

function dismissTopmostOverlay() {
  if (isBuildEditorOpen()) {
    closeBuildEditor();
    return true;
  }
  if (currentScreen === "favs" && favBook?.dismiss()) return true;
  if (teamPlanner?.isShareOpen()) {
    teamPlanner.closeShare();
    return true;
  }
  if (isScannerGuideOpen()) {
    setScannerGuide(false);
    return true;
  }
  // APK Update / Exit confirmation modals
  const apkUpdateModal = document.getElementById("apk-update-modal");
  if (apkUpdateModal && !apkUpdateModal.classList.contains("hidden")) {
    window.__pokedexNative?.closeUpdateModal?.();
    return true;
  }

  const apkExitModal = document.getElementById("apk-exit-modal");
  if (apkExitModal && !apkExitModal.classList.contains("hidden")) {
    window.__pokedexNative?.closeExitModal?.();
    return true;
  }

  // Release confirmation dialog
  if (releaseConfirmDialog && !releaseConfirmDialog.classList.contains("hidden")) {
    releaseConfirmDialog.classList.add("hidden");
    return true;
  }

  // PC Drawer
  if (pcDrawerBackdrop && !pcDrawerBackdrop.classList.contains("hidden")) {
    closePCDrawer();
    return true;
  }

  // PC Filter / Gen Menus
  if (pcGenMenu && !pcGenMenu.classList.contains("collapsed")) {
    pcGenMenu.classList.add("collapsed");
    return true;
  }
  if (pcFilterMenu && !pcFilterMenu.classList.contains("collapsed")) {
    pcFilterMenu.classList.add("collapsed");
    return true;
  }

  // Main Filter Drawer
  if (filterDrawer && !filterDrawer.classList.contains("collapsed")) {
    filterDrawer.classList.add("collapsed");
    return true;
  }

  // Pokémon Detail Modal (dismiss open Game/Gen popover first, then modal)
  if (modalOverlay && !modalOverlay.classList.contains("hidden")) {
    const popover = modalFloatingGame?.querySelector("#game-fab-popover");
    if (popover && !popover.classList.contains("collapsed")) {
      closeGameFabPopover();
      return true;
    }
    closePokemonModal();
    return true;
  }

  // Settings Modal
  if (settingsModal && !settingsModal.classList.contains("hidden")) {
    settingsModal.classList.add("hidden");
    return true;
  }

  // Screens step back: Who's That -> Games, any other screen -> Dex
  if (currentScreen === "whos") {
    navigateTo("games");
    return true;
  }
  if (currentScreen !== "dex") {
    navigateTo("dex");
    return true;
  }

  return false;
}

// ==========================================
// KEYBOARD SHORTCUTS & ACCESSIBILITY
// ==========================================
window.addEventListener("keydown", (e) => {
  // 1. "/" shortcut to focus search input (when not already typing)
  if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const activeEl = document.activeElement;
    const isTyping =
      activeEl &&
      (activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.isContentEditable);

    if (!isTyping && searchInput) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
    return;
  }

  // 1b. ArrowLeft / ArrowRight navigation inside open Pokémon Detail Modal
  if (
    (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    modalOverlay &&
    !modalOverlay.classList.contains("hidden") &&
    currentActivePokemon
  ) {
    const activeEl = document.activeElement;
    const isTyping =
      activeEl &&
      (activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.isContentEditable);
    if (!isTyping) {
      const { prevId, nextId } = getModalNavNeighbors(currentActivePokemon);
      if (e.key === "ArrowLeft" && prevId !== null) {
        e.preventDefault();
        openPokemonModal(prevId);
      } else if (e.key === "ArrowRight" && nextId !== null) {
        e.preventDefault();
        openPokemonModal(nextId);
      }
      return;
    }
  }

  // 1c. Enter / Space on keyboard-focused interactive cards or artwork
  if (e.key === "Enter" || e.key === " ") {
    const activeEl = document.activeElement;
    if (activeEl?.id === "modal-primary-img") {
      e.preventDefault();
      toggleModalShiny();
      return;
    }
    if (
      activeEl?.matches(".fav-compact-card[data-id], .team-card[data-id]:not(.team-slot-empty)")
    ) {
      e.preventDefault();
      activeEl.click();
      return;
    }
  }

  // 2. "Escape" shortcut to dismiss topmost modal, dialog, drawer, or dropdown
  if (e.key === "Escape") {
    dismissTopmostOverlay();
  }
});

// ==========================================
// NATIVE ANDROID APK UPDATER & HARDWARE UX
// Mirrors MiruSync's in-app update banner, popup modal,
// hardware back-button handler, and exit confirmation.
// ==========================================

import { FALLBACK_APP_VERSION } from "./app-version.js";
import { svgIcon } from "./icons.js";
import { escapeHtml } from "./utils.js";

const APP_VERSION_API = "https://pokedex-app-v1-0-4.vercel.app/api/app-version";
const GITHUB_LATEST_RELEASE_API = "https://api.github.com/repos/Mhelric/Pokedex/releases/latest";
const DEFAULT_APK_URL = "https://github.com/Mhelric/Pokedex/releases/latest/download/Pokedex.apk";
const UPDATE_POLL_INTERVAL_MS = 120_000;

export function isNativeAndroid() {
  return Boolean(typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.());
}

/**
 * Semver comparison mirroring MiruSync App.tsx (`isNewerVersion`).
 */
export function isNewerVersion(remote, local) {
  if (!remote || !local) return false;
  const clean = (v) =>
    String(v)
      .replace(/^v/i, "")
      .split("-")[0]
      .split(".")
      .map((n) => parseInt(n, 10) || 0);

  const r = clean(remote);
  const l = clean(local);
  const len = Math.max(r.length, l.length);
  for (let i = 0; i < len; i++) {
    const rv = r[i] ?? 0;
    const lv = l[i] ?? 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

function normalizeGitHubRelease(release) {
  const version = String(release?.tag_name ?? "").replace(/^v/i, "").trim();
  if (!version) return null;

  const apkAsset = release.assets?.find((a) =>
    a.name?.toLowerCase().endsWith(".apk")
  );
  const notes = String(release?.body ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 5);

  return {
    version,
    apkUrl: apkAsset?.browser_download_url ?? DEFAULT_APK_URL,
    publishedAt: release.published_at?.slice(0, 10) ?? "",
    notes,
  };
}

/**
 * Fetches latest APK release metadata from Vercel `/api/app-version` with
 * direct GitHub Releases fallback (handles Deployment Protection or cold API).
 */
export async function fetchLatestAppVersion() {
  try {
    const res = await fetch(`${APP_VERSION_API}?t=${Date.now()}`, {
      cache: "no-store",
    });
    const contentType = res.headers.get("content-type") || "";
    if (res.ok && contentType.includes("application/json")) {
      const data = await res.json();
      if (data?.version) {
        return {
          version: String(data.version).replace(/^v/i, "").trim(),
          apkUrl: data.apkUrl || DEFAULT_APK_URL,
          publishedAt: data.publishedAt || "",
          notes: Array.isArray(data.notes) ? data.notes : [],
        };
      }
    }
  } catch {
    // Fall through to GitHub API
  }

  try {
    const ghRes = await fetch(GITHUB_LATEST_RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (ghRes.ok) {
      const release = await ghRes.json();
      return normalizeGitHubRelease(release);
    }
  } catch {
    // Offline or unreachable
  }

  return null;
}

export async function getInstalledAppVersion() {
  try {
    const capApp = window.Capacitor?.Plugins?.App;
    if (capApp?.getInfo) {
      const info = await capApp.getInfo();
      if (info?.version) {
        return String(info.version).replace(/^v/i, "").trim();
      }
    }
  } catch {
    // Running on web without native Capacitor runtime
  }
  return String(FALLBACK_APP_VERSION).replace(/^v/i, "").trim() || "1.0.0";
}

export async function openApkDownload(apkUrl) {
  const url = apkUrl || DEFAULT_APK_URL;
  try {
    const capBrowser = window.Capacitor?.Plugins?.Browser;
    if (isNativeAndroid() && capBrowser?.open) {
      await capBrowser.open({ url, toolbarColor: "#DC2626" });
      return;
    }
  } catch {
    // Fallback to standard browser navigation
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/**
 * Initializes native APK update checker, top banner, popup modal,
 * Settings Android update trigger, and hardware back-button exit flow.
 */
export function initNativeApkFeatures({ dismissTopmostOverlay, showToast } = {}) {
  const apkSection = document.getElementById("apk-download-section");
  const webDownloadBtn = document.getElementById("download-apk-btn");
  const webVersionBadge = document.getElementById("apk-version-badge");
  const nativeUpdateBtn = document.getElementById("native-update-check-btn");
  const nativeVersionBadge = document.getElementById("native-apk-version-badge");
  const nativeUpdateSub = document.getElementById("native-apk-update-sub");

  const updateBanner = document.getElementById("apk-update-banner");
  const updateBannerText = document.getElementById("apk-update-banner-text");

  const updateModal = document.getElementById("apk-update-modal");
  const updateCloseBtn = document.getElementById("apk-update-close-btn");
  const updateVersionEl = document.getElementById("apk-update-version");
  const updateNotesWrap = document.getElementById("apk-update-notes-wrap");
  const updateNotesList = document.getElementById("apk-update-notes");
  const updateDownloadBtn = document.getElementById("apk-update-download-btn");
  const updateLaterBtn = document.getElementById("apk-update-later-btn");

  const exitModal = document.getElementById("apk-exit-modal");
  const exitStayBtn = document.getElementById("apk-exit-stay-btn");
  const exitConfirmBtn = document.getElementById("apk-exit-confirm-btn");

  const state = {
    updateInfo: null,
    modalOpen: false,
    exitConfirmOpen: false,
    lastShownVersion: null,
    checking: false,
  };

  function populateStaticIcons() {
    const iconSlots = document.querySelectorAll("[data-svg-icon]");
    iconSlots.forEach((slot) => {
      const name = slot.getAttribute("data-svg-icon");
      if (name) {
        slot.innerHTML = svgIcon(name);
      }
    });
  }
  populateStaticIcons();

  function renderUpdateUI(info) {
    if (!info) return;
    if (updateBanner && updateBannerText) {
      updateBannerText.textContent = `Update v${info.version} available`;
      updateBanner.classList.remove("hidden");
    }
    if (updateVersionEl) {
      updateVersionEl.textContent = `v${info.version}`;
    }
    if (updateNotesWrap && updateNotesList) {
      const notes = Array.isArray(info.notes) ? info.notes.filter(Boolean) : [];
      if (notes.length > 0) {
        updateNotesList.innerHTML = notes
          .map(
            (line) =>
              `<li><span class="apk-note-bullet"></span><span>${escapeHtml(line)}</span></li>`
          )
          .join("");
        updateNotesWrap.classList.remove("hidden");
      } else {
        updateNotesList.innerHTML = "";
        updateNotesWrap.classList.add("hidden");
      }
    }
    if (nativeUpdateSub) {
      nativeUpdateSub.textContent = `Update v${info.version} ready — tap to install`;
    }
  }

  function openUpdateModal() {
    if (!state.updateInfo || !updateModal) return;
    renderUpdateUI(state.updateInfo);
    state.modalOpen = true;
    updateModal.classList.remove("hidden");
  }

  function closeUpdateModal() {
    if (!updateModal) return;
    state.modalOpen = false;
    updateModal.classList.add("hidden");
  }

  function openExitModal() {
    if (!exitModal) return;
    state.exitConfirmOpen = true;
    exitModal.classList.remove("hidden");
  }

  function closeExitModal() {
    if (!exitModal) return;
    state.exitConfirmOpen = false;
    exitModal.classList.add("hidden");
  }

  function setUpdateAvailable(info, { openModal = true } = {}) {
    if (!info?.version) return;
    const isSameVersion = state.updateInfo?.version === info.version;
    state.updateInfo = info;
    renderUpdateUI(info);

    if (openModal && (!isSameVersion || state.lastShownVersion !== info.version)) {
      state.lastShownVersion = info.version;
      openUpdateModal();
    } else if (openModal && !state.modalOpen) {
      openUpdateModal();
    }
  }

  async function checkForUpdate({ manual = false } = {}) {
    if (state.checking) return null;
    state.checking = true;
    if (nativeUpdateBtn) nativeUpdateBtn.classList.add("is-checking");

    try {
      const installedVersion = await getInstalledAppVersion();
      if (nativeVersionBadge) {
        nativeVersionBadge.textContent = `v${installedVersion}`;
      }

      const remoteInfo = await fetchLatestAppVersion();
      if (!remoteInfo?.version) {
        if (manual && showToast) {
          showToast("Couldn't check for updates right now.", "warning");
        }
        return null;
      }

      if (isNewerVersion(remoteInfo.version, installedVersion)) {
        setUpdateAvailable(remoteInfo, {
          openModal: manual || state.lastShownVersion !== remoteInfo.version,
        });
        return remoteInfo;
      }

      if (manual && showToast) {
        showToast(`You're on the latest version (v${installedVersion})`, "check");
      }
      return null;
    } finally {
      state.checking = false;
      if (nativeUpdateBtn) nativeUpdateBtn.classList.remove("is-checking");
    }
  }

  // Event bindings
  if (updateBanner) {
    updateBanner.addEventListener("click", () => {
      openUpdateModal();
    });
  }
  if (updateCloseBtn) {
    updateCloseBtn.addEventListener("click", closeUpdateModal);
  }
  if (updateLaterBtn) {
    updateLaterBtn.addEventListener("click", closeUpdateModal);
  }
  if (updateModal) {
    updateModal.addEventListener("click", (e) => {
      if (e.target === updateModal) closeUpdateModal();
    });
  }
  if (updateDownloadBtn) {
    updateDownloadBtn.addEventListener("click", () => {
      void openApkDownload(state.updateInfo?.apkUrl);
    });
  }

  if (exitStayBtn) {
    exitStayBtn.addEventListener("click", closeExitModal);
  }
  if (exitConfirmBtn) {
    exitConfirmBtn.addEventListener("click", () => {
      const capApp = window.Capacitor?.Plugins?.App;
      if (capApp?.exitApp) {
        void capApp.exitApp();
      } else {
        closeExitModal();
      }
    });
  }
  if (exitModal) {
    exitModal.addEventListener("click", (e) => {
      if (e.target === exitModal) closeExitModal();
    });
  }

  // Configure Settings section for Native Android vs Web
  const nativeMode = isNativeAndroid();
  if (nativeMode) {
    if (apkSection) apkSection.style.display = "";
    if (webDownloadBtn) webDownloadBtn.classList.add("hidden");
    if (nativeUpdateBtn) {
      nativeUpdateBtn.classList.remove("hidden");
      nativeUpdateBtn.addEventListener("click", () => {
        if (state.updateInfo) {
          openUpdateModal();
        } else {
          void checkForUpdate({ manual: true });
        }
      });
    }

    getInstalledAppVersion().then((ver) => {
      if (nativeVersionBadge) nativeVersionBadge.textContent = `v${ver}`;
    });

    // Startup check, resume check, and 2-minute polling (matches MiruSync)
    setTimeout(() => {
      void checkForUpdate({ manual: false });
    }, 1200);

    const capApp = window.Capacitor?.Plugins?.App;
    if (capApp?.addListener) {
      capApp.addListener("appStateChange", ({ isActive }) => {
        if (isActive) {
          void checkForUpdate({ manual: false });
        }
      });

      capApp.addListener("backButton", () => {
        if (state.modalOpen && updateModal && !updateModal.classList.contains("hidden")) {
          closeUpdateModal();
          return;
        }
        if (state.exitConfirmOpen && exitModal && !exitModal.classList.contains("hidden")) {
          closeExitModal();
          return;
        }
        if (typeof dismissTopmostOverlay === "function" && dismissTopmostOverlay()) {
          return;
        }
        openExitModal();
      });
    }

    setInterval(() => {
      void checkForUpdate({ manual: false });
    }, UPDATE_POLL_INTERVAL_MS);
  } else {
    // Web mode: keep Download Android APK link and show latest release tag
    if (webDownloadBtn) webDownloadBtn.classList.remove("hidden");
    if (nativeUpdateBtn) nativeUpdateBtn.classList.add("hidden");

    fetchLatestAppVersion()
      .then((info) => {
        if (info?.version && webVersionBadge) {
          webVersionBadge.textContent = `v${info.version}`;
        }
      })
      .catch(() => {
        // Keep default "Latest" badge
      });
  }

  // Expose safe preview/diagnostic hooks + query-param preview for testing
  if (typeof window !== "undefined") {
    const previewSample = {
      version: "9.9.9",
      apkUrl: DEFAULT_APK_URL,
      publishedAt: "2026-12-04",
      notes: [
        "In-app APK update banner & release-notes popup modal",
        "Hardware back button navigation with Exit confirmation",
        "Native safe-area & notification bar inset enforcement",
      ],
    };

    window.__pokedexNative = {
      isNativeAndroid,
      isNewerVersion,
      getInstalledAppVersion,
      checkForUpdate,
      closeUpdateModal,
      closeExitModal,
      previewUpdateModal: (sampleInfo = null) => {
        setUpdateAvailable(sampleInfo || previewSample, { openModal: true });
      },
      dismissPreviewUpdate: () => {
        closeUpdateModal();
        state.updateInfo = null;
        if (updateBanner) updateBanner.classList.add("hidden");
      },
      previewExitModal: () => {
        openExitModal();
      },
    };

    const params = new URLSearchParams(window.location.search);
    if (params.get("previewUpdate") === "1") {
      setTimeout(() => setUpdateAvailable(previewSample, { openModal: true }), 150);
    } else if (params.get("previewExit") === "1") {
      setTimeout(() => openExitModal(), 150);
    }
  }
}

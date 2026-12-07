// ==========================================
// CAMERA POKÉDEX SCANNER MODULE (GOOGLE LENS VIA SERPAPI)
// ==========================================

import { fetchPokemonSummary } from "./api.js";
import { svgIcon } from "./icons.js";
import { escapeHtml } from "./utils.js";

// The scanner HUD shows one short readout. data-state drives its colour:
// idle, busy, ready, found, warn
function setScannerStatus(statusElement, iconName, message, state) {
  if (!statusElement) return;
  statusElement.dataset.state =
    state || { search: "busy", pokeball: "found", warning: "warn", error: "warn", question: "warn" }[iconName] || "idle";
  if (!iconName) {
    statusElement.textContent = message;
    return;
  }
  statusElement.innerHTML = `${svgIcon(iconName, "scanner-status-icon")}<span>${escapeHtml(message)}</span>`;
}

const SCAN_API_URL =
  typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.()
    ? "https://pokedexapp-v1.vercel.app/api/scan"
    : "/api/scan";

let mediaStream = null;
let activeScanController = null;

export function abortActiveScan() {
  if (activeScanController) {
    activeScanController.abort();
    activeScanController = null;
  }
}

export function stopScanner() {
  stopCameraStream();
  abortActiveScan();
}

export async function checkScannerAvailability() {
  const scanBtn = document.getElementById("nav-scan-btn");
  try {
    const res = await fetch(SCAN_API_URL, { method: "HEAD" });
    if (res.status === 404 && scanBtn) {
      scanBtn.style.display = "none";
    }
  } catch {
    // If running purely offline or without backend, fail gracefully
  }
}

export async function startCameraStream(videoElement, statusElement) {
  stopCameraStream();

  const scannerModal = document.getElementById("scanner-modal");
  if (!scannerModal || scannerModal.classList.contains("hidden")) {
    return;
  }

  try {
    setScannerStatus(statusElement, null, "Starting camera", "busy");
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });

    // Check if modal was closed while user prompt was active
    if (!scannerModal || scannerModal.classList.contains("hidden")) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    mediaStream = stream;
    videoElement.srcObject = mediaStream;
    await videoElement.play();
    setScannerStatus(statusElement, null, "Ready", "ready");
  } catch (error) {
    console.error("Camera access error:", error);
    setScannerStatus(statusElement, "warning", "No camera · upload a photo");
  }
}

export function stopCameraStream() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }
}

/**
 * Resizes an image or video frame to a max dimension of 800px at ~0.7 JPEG quality.
 */
function downscaleCanvasToDataUrl(source, naturalWidth, naturalHeight, maxDim = 800, quality = 0.7) {
  const canvas = document.createElement("canvas");
  let width = naturalWidth;
  let height = naturalHeight;

  if (width > maxDim || height > maxDim) {
    if (width > height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

async function classifyWithGoogleLens(base64Image, statusElement) {
  abortActiveScan();
  activeScanController = new AbortController();
  const signal = activeScanController.signal;

  const scanBtn = document.getElementById("capture-scan-btn");
  if (scanBtn) scanBtn.disabled = true;

  setScannerStatus(statusElement, "search", "Analyzing…");

  try {
    const response = await fetch(SCAN_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64Image }),
      signal,
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Server error ${response.status}`);
    }

    const data = await response.json();
    signal.throwIfAborted?.();
    const pokemonName = data.pokemon;

    if (!pokemonName || pokemonName === "none") {
      setScannerStatus(statusElement, "question", "No match · try again");
      return null;
    }

    setScannerStatus(statusElement, "pokeball", `${pokemonName.toUpperCase()}`);
    return await fetchPokemonSummary(pokemonName, signal);
  } catch (err) {
    if (signal.aborted || err.name === "AbortError") {
      return null;
    }
    console.error("Scanner Error:", err);
    setScannerStatus(statusElement, "error", "Scan failed · try again");
    return null;
  } finally {
    if (scanBtn) scanBtn.disabled = false;
    if (activeScanController?.signal === signal) {
      activeScanController = null;
    }
  }
}

export async function captureAndScanFrame(videoElement, canvasElement, statusElement) {
  if (!videoElement || !videoElement.videoWidth) {
    setScannerStatus(statusElement, "warning", "Camera not ready");
    return null;
  }

  const downscaledBase64 = downscaleCanvasToDataUrl(
    videoElement,
    videoElement.videoWidth,
    videoElement.videoHeight,
    800,
    0.7
  );

  return await classifyWithGoogleLens(downscaledBase64, statusElement);
}

export async function scanUploadedFile(fileObject, statusElement) {
  return new Promise((resolve) => {
    const scannerModal = document.getElementById("scanner-modal");
    if (!scannerModal || scannerModal.classList.contains("hidden")) {
      return resolve(null);
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (!scannerModal || scannerModal.classList.contains("hidden")) {
        return resolve(null);
      }
      const img = new Image();
      img.onload = async () => {
        if (!scannerModal || scannerModal.classList.contains("hidden")) {
          return resolve(null);
        }
        const downscaledBase64 = downscaleCanvasToDataUrl(img, img.naturalWidth, img.naturalHeight, 800, 0.7);
        const scannedPokemon = await classifyWithGoogleLens(downscaledBase64, statusElement);
        resolve(scannedPokemon);
      };
      img.onerror = () => {
        setScannerStatus(statusElement, "warning", "Can't read that image");
        resolve(null);
      };
      img.src = reader.result;
    };
    reader.onerror = () => {
      setScannerStatus(statusElement, "warning", "Can't read that image");
      resolve(null);
    };
    reader.readAsDataURL(fileObject);
  });
}

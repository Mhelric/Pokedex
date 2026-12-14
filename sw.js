// sw.js
const SHELL_CACHE = "pokedex-shell-v127";
const API_CACHE = "pokedex-api-v1";
const MAX_API_ENTRIES = 120;

const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./favicon.svg",
  "./favicon.png",
  "./favicon.ico",
  "./styles/main.css",
  "./styles/retro-ui.css",
  "./styles/themes.css",
  "./styles/animations.css",
  "./styles/quiz.css",
  "./styles/polish.css",
  "./styles/features.css",
  "./js/app.js",
  "./js/app-version.js",
  "./js/native-apk.js",
  "./js/api.js",
  "./js/icons.js",
  "./js/ui.js",
  "./js/game-versions.js",
  "./js/team-plan.js",
  "./js/team-add.js",
  "./js/battle-keys.js",
  "./js/search-keywords.js",
  "./js/fav-book.js",
  "./js/battle-sim.js",
  "./js/catch-sim.js",
  "./js/team-builds.js",
  "./js/team.js",
  "./js/storage.js",
  "./js/minigame.js",
  "./js/dexrush.js",
  "./js/chiptune.js",
  "./js/scanner.js",
  "./js/utils.js",
  "./data/pokedex_directory.json",
  "./data/species_names.json",
  "./data/summaries.json",
  "./data/trainers.json",
  "./data/moves.json",
  "./data/catch-rates.json",
  "./icons/pokedex-icon-192.png",
  "./icons/pokedex-icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      for (const asset of STATIC_ASSETS) {
        try {
          await cache.add(asset);
        } catch (err) {
          console.warn(`[SW] Precache skipped for: ${asset}`, err);
        }
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== SHELL_CACHE && key !== API_CACHE) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxItems) {
    await cache.delete(keys[0]);
    trimCache(cacheName, maxItems);
  }
}

// Only rewrite a cached file when it actually changed, so big files like
// data/summaries.json (1.9 MB) aren't re-saved on every page load
async function refreshShellCache(request, response) {
  const cache = await caches.open(SHELL_CACHE);
  const tag = response.headers.get("etag") || response.headers.get("last-modified");
  if (tag) {
    const cached = await cache.match(request);
    const cachedTag = cached && (cached.headers.get("etag") || cached.headers.get("last-modified"));
    if (cachedTag === tag) return;
  }
  await cache.put(request, response);
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // Audio streams with range requests; let the browser handle it directly
  if (event.request.headers.has("range") || new URL(event.request.url).pathname.match(/\/(audio|narration)\//)) return;

  const url = new URL(event.request.url);

  // Bypass service worker for external CDN image and asset domains so browser fetches directly
  if (
    url.origin.includes("jsdelivr.net") ||
    url.origin.includes("wsrv.nl") ||
    url.origin.includes("githubusercontent.com") ||
    url.origin.includes("pokemonshowdown.com") ||
    url.origin.includes("cloudflare.com") ||
    url.origin.includes("workers.dev") ||
    url.origin.includes("googleapis.com") ||
    url.origin.includes("gstatic.com")
  ) {
    return;
  }

  // 1. Cross-origin PokéAPI cache
  if (url.origin.includes("pokeapi.co")) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse.ok) {
            cache.put(event.request, networkResponse.clone());
            trimCache(API_CACHE, MAX_API_ENTRIES);
          }
          return networkResponse;
        } catch {
          const cached = await cache.match(event.request.url, { ignoreSearch: true });
          if (cached) return cached;
          return new Response(JSON.stringify({ error: "Offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
      })
    );
    return;
  }

  // 2. Navigation & Static Assets: Network-First with Cache Fallback
  const sameOrigin = url.origin === self.location.origin;
  event.respondWith(
    fetch(event.request, sameOrigin ? { cache: "no-cache" } : undefined)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok) {
          const clone = networkResponse.clone();
          event.waitUntil(refreshShellCache(event.request, clone));
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(event.request.url, { ignoreSearch: true });
        if (cached) return cached;

        if (event.request.mode === "navigate") {
          const shellFallback =
            (await caches.match("./index.html")) ||
            (await caches.match("/index.html")) ||
            (await caches.match("./")) ||
            (await caches.match("/"));
          if (shellFallback) return shellFallback;
        }

        return new Response("Resource unavailable offline", { status: 503 });
      })
  );
});
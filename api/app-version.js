const FALLBACK_VERSION = {
  version: "1.0.0",
  apkUrl: "https://github.com/Mhelric/Pokedex/releases/latest/download/Pokedex.apk",
  publishedAt: "2026-12-03",
  notes: [
    "Capacitor Android APK with safe-area and notification bar protection",
    "Silky bouncy UI animations, inline SVG icons, and resilient sprite loading",
    "Offline-ready app shell, PC Storage Box, Team Synergy, and Quiz Mini-Game",
  ],
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const ghRes = await fetch(
      "https://api.github.com/repos/Mhelric/Pokedex/releases/latest",
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Pokedex-AppVersion-Check",
        },
      }
    );

    if (ghRes.ok) {
      const release = await ghRes.json();
      const version = String(release.tag_name ?? "").replace(/^v/i, "").trim();
      if (version) {
        const apkAsset = release.assets?.find((a) =>
          a.name?.toLowerCase().endsWith(".apk")
        );
        const notes = String(release.body ?? "")
          .split(/\r?\n/)
          .map((line) => line.replace(/^[-*]\s*/, "").trim())
          .filter(Boolean)
          .slice(0, 5);

        res.setHeader("Cache-Control", "public, max-age=15, s-maxage=15");
        return res.status(200).json({
          version,
          apkUrl: apkAsset?.browser_download_url ?? FALLBACK_VERSION.apkUrl,
          publishedAt:
            release.published_at?.slice(0, 10) ?? FALLBACK_VERSION.publishedAt,
          notes: notes.length > 0 ? notes : FALLBACK_VERSION.notes,
        });
      }
    }
  } catch {
    // Fall back to static metadata if GitHub API is unreachable
  }

  res.setHeader("Cache-Control", "public, max-age=60");
  return res.status(200).json(FALLBACK_VERSION);
}

const FALLBACK_VERSION = {
  version: "1.0.0",
  apkUrl: "https://github.com/Mhelric/Pokedex/releases/latest/download/Pokedex.apk",
  publishedAt: "2026-12-08",
  notes: [
    "New Catching Sim: practise catching any wild Pokémon with 21 Poké Balls and live catch odds",
    "Set level, HP, status, place, time of day, catch formula (Gen 3 to 9) and more",
    "Weaken with False Swipe, Spore, Thunder Wave and more, then watch every shake",
    "Battle Sim now fills the screen with no scrolling, and battle text can't be selected",
    "Trainers stand on the field and Pokémon show at their true relative size",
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

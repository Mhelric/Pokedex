// ==========================================
// UTILITY HELPERS
// ==========================================

/**
 * Escapes unsafe characters in dynamic text before inserting into HTML templates.
 * @param {string|number} str
 * @returns {string}
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
/**
 * Small, compressed copy of a big Pokémon artwork PNG for thumbnails.
 * Official artwork is 475px / ~200 KB but cards show it at 90px, so a resized
 * WebP (~10 KB) cuts download size and, more importantly, decoded image RAM.
 * Returns { src, fallbacks } where the original full-size URL becomes the
 * first fallback in case the resize service is unreachable.
 */
const THUMB_SOURCE = /^https:\/\/(cdn\.jsdelivr\.net\/gh\/PokeAPI\/sprites@master|raw\.githubusercontent\.com\/PokeAPI\/sprites\/master)\/sprites\/pokemon\/other\/(official-artwork|home)\/.+\.png$/;
export function thumbImage(url, width, fallbacks = "") {
  if (!url || !THUMB_SOURCE.test(url)) return { src: url, fallbacks };
  const src = `https://wsrv.nl/?url=${encodeURIComponent(url.replace(/^https:\/\//, ""))}&w=${width}&output=webp&q=78`;
  return { src, fallbacks: fallbacks ? `${url}|${fallbacks}` : url };
}

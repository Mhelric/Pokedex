// ==========================================
// BATTLE KEYS
// Handheld-style keyboard control for the battle and catching menus:
// arrow keys move the cursor, Z / Enter / Space is A, X / Esc / Backspace is B.
// ==========================================

const TARGETS = ".bs-party-screen .bs-ps-slot:not(.empty):not(:disabled), .bs-panel .bs-opt:not(:disabled), .bs-panel .cs-ball:not(:disabled), .bs-panel .bs-result button";

function candidates(root) {
  const party = root.querySelector(".bs-party-screen");
  const scope = party ? `.bs-party-screen .bs-ps-slot:not(.empty):not(:disabled), .bs-panel .bs-opt:not(:disabled)` : TARGETS;
  return [...root.querySelectorAll(scope)].filter((el) => el.offsetParent !== null);
}

// Nearest option in the pressed direction, by on-screen position
function nextIn(list, from, dir) {
  const a = from.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const el of list) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    const dx = b.left + b.width / 2 - ax;
    const dy = b.top + b.height / 2 - ay;
    const main = dir === "left" ? -dx : dir === "right" ? dx : dir === "up" ? -dy : dy;
    const cross = dir === "left" || dir === "right" ? Math.abs(dy) : Math.abs(dx);
    if (main <= 2) continue;
    const score = main + cross * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

/**
 * Wires the keys to a sim's root. `back` returns the button B should press
 * (or null). Returns a function that removes the listener.
 */
export function attachBattleKeys(root, { back }) {
  const onKey = (e) => {
    if (!root.isConnected || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!root.querySelector(".bs-panel")) return;
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const key = e.key;
    const dirs = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
    const list = candidates(root);
    if (dirs[key]) {
      if (!list.length) return;
      e.preventDefault();
      const cur = list.includes(document.activeElement) ? document.activeElement : null;
      const next = cur ? nextIn(list, cur, dirs[key]) : list[0];
      next?.focus({ preventScroll: true });
      next?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (key === "z" || key === "Z" || key === "Enter" || key === " ") {
      const cur = list.includes(document.activeElement) ? document.activeElement : null;
      if (!cur) {
        if (list.length && key !== "Enter") {
          e.preventDefault();
          list[0].focus({ preventScroll: true });
        }
        return;
      }
      e.preventDefault();
      cur.click();
      return;
    }
    if (key === "x" || key === "X" || key === "Escape" || key === "Backspace") {
      const btn = back();
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      btn.click();
    }
  };
  document.addEventListener("keydown", onKey, true);
  return () => document.removeEventListener("keydown", onKey, true);
}

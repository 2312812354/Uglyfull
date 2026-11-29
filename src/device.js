function coarse() {
  try {
    return window.matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

function forceFlag() {
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get("touch") === "1" || q.get("mobile") === "1") return true;
    if (q.get("desktop") === "1") return false;
  } catch {
    /* ignore */
  }
  return null;
}

const forced = forceFlag();
export const isTouch =
  forced === true || (forced !== false && (coarse() || (navigator.maxTouchPoints > 0 && window.innerWidth <= 900)));

export function applyDeviceClass() {
  document.documentElement.classList.toggle("is-touch", isTouch);
}

export function unlockAudioContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = unlockAudioContext.ctx || new AC();
  unlockAudioContext.ctx = ctx;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
}

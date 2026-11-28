import { state } from "./gameState.js";
import { publicUrl } from "./publicUrl.js";

export const DANCE_TRACKS = [
  { id: "小跳蛙", name: "小跳蛙" },
  { id: "基米说", name: "基米说" },
  { id: "曼波的酒", name: "曼波的酒" },
];

let trackId = DANCE_TRACKS[0].id;
let bgm = null;
let danceOn = false;

const cache = new Map();
const missing = new Set();
let ctx = null;

function src(id) {
  return publicUrl(`sfx/${encodeURI(id)}.mp3`);
}

function beep(id) {
  try {
    ctx = ctx || new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.value = 180 + ((id?.length || 3) % 12) * 40;
    g.gain.value = 0.05;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    o.stop(ctx.currentTime + 0.13);
  } catch {
    /* ignore */
  }
}

export function playSfx(id) {
  if (!id || state.muted) return;
  if (missing.has(id)) {
    beep(id);
    return;
  }
  try {
    let a = cache.get(id);
    if (!a) {
      a = new Audio(src(id));
      a.addEventListener("error", () => missing.add(id));
      cache.set(id, a);
    }
    a.currentTime = 0;
    a.play().catch(() => {
      missing.add(id);
      beep(id);
    });
  } catch {
    beep(id);
  }
}

export function playFood(food) {
  playSfx(food.sfx);
}

export function currentDanceTrack() {
  return trackId;
}

export function setDanceTrack(id) {
  trackId = id || "";
  if (danceOn) playDanceBgm();
}

function playDanceBgm() {
  if (!danceOn || !trackId) {
    stopDanceBgm();
    return;
  }
  if (bgm && bgm.dataset.track === trackId && !bgm.paused) return;
  stopDanceBgm();
  bgm = new Audio(publicUrl(`music/${encodeURI(trackId)}.mp3`));
  bgm.loop = true;
  bgm.volume = 0.72;
  bgm.dataset.track = trackId;
  bgm.play().catch(() => {});
}

function stopDanceBgm() {
  if (!bgm) return;
  bgm.pause();
  bgm.src = "";
  bgm = null;
}

export function setDanceMusicActive(on) {
  danceOn = on;
  if (on) playDanceBgm();
  else stopDanceBgm();
}

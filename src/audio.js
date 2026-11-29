import { state } from "./gameState.js";
import { publicUrl } from "./publicUrl.js";

export const DANCE_TRACKS = [
  { id: "小跳蛙", name: "小跳蛙" },
  { id: "基米说", name: "基米说" },
  { id: "曼波的酒", name: "曼波的酒" },
];

let trackId = "曼波的酒";
let bgm = null;
let danceOn = false;

const buffers = new Map();
const missing = new Set();
let ctx = null;

function getCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

export function resumeAudio() {
  getCtx();
  if (danceOn && bgm?.paused) bgm.play().catch(() => {});
}

function src(id) {
  return publicUrl(`sfx/${encodeURI(id)}.mp3`);
}

function beep(id) {
  try {
    const ac = getCtx();
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = "square";
    o.frequency.value = 180 + ((id?.length || 3) % 12) * 40;
    g.gain.value = 0.05;
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.12);
    o.stop(ac.currentTime + 0.13);
  } catch {
    /* ignore */
  }
}

function loadBuffer(id) {
  if (buffers.has(id)) return buffers.get(id);
  const ac = getCtx();
  if (!ac) {
    const fail = Promise.resolve(null);
    buffers.set(id, fail);
    return fail;
  }
  const p = fetch(src(id))
    .then((r) => {
      if (!r.ok) throw new Error("sfx");
      return r.arrayBuffer();
    })
    .then((ab) => ac.decodeAudioData(ab.slice(0)))
    .catch(() => {
      missing.add(id);
      return null;
    });
  buffers.set(id, p);
  return p;
}

export function playSfx(id) {
  if (!id || state.muted) return;
  if (missing.has(id)) {
    beep(id);
    return;
  }
  const ac = getCtx();
  if (!ac) {
    beep(id);
    return;
  }
  loadBuffer(id).then((buf) => {
    if (!buf || state.muted) return;
    try {
      const node = ac.createBufferSource();
      node.buffer = buf;
      const g = ac.createGain();
      g.gain.value = 0.9;
      node.connect(g);
      g.connect(ac.destination);
      node.start();
    } catch {
      beep(id);
    }
  });
}

export function playFood(food) {
  playSfx(food.sfx);
}

export function currentDanceTrack() {
  return trackId;
}

export function setDanceTrack(id) {
  const next = id || "";
  if (next === trackId) {
    if (danceOn) playDanceBgm();
    return;
  }
  trackId = next;
  if (bgm) {
    bgm.pause();
    bgm.removeAttribute("src");
    bgm.load();
    bgm = null;
  }
  if (danceOn) playDanceBgm();
}

function playDanceBgm() {
  if (!danceOn || !trackId || state.muted) {
    if (bgm && !bgm.paused) bgm.pause();
    return;
  }
  if (bgm && bgm.dataset.track === trackId) {
    if (bgm.paused) bgm.play().catch(() => {});
    return;
  }
  bgm = new Audio(publicUrl(`music/${encodeURI(trackId)}.mp3`));
  bgm.loop = true;
  bgm.volume = 0.72;
  bgm.dataset.track = trackId;
  bgm.addEventListener("ended", () => {
    if (!danceOn || !bgm || bgm.dataset.track !== trackId) return;
    bgm.currentTime = 0;
    bgm.play().catch(() => {});
  });
  bgm.play().catch(() => {});
}

export function setDanceMusicActive(on) {
  danceOn = on;
  if (on) playDanceBgm();
  else if (bgm && !bgm.paused) bgm.pause();
}

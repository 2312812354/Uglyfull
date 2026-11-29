import { Actor, loadActorRoot } from "./creature.js";
import { FEED_LIMIT, canFeedUnit, emit, feedUnit, isEndless } from "./gameState.js";

export const TOUCH_SLOTS = [
  { x: -1.02, z: 1.62 },
  { x: 1.02, z: 1.62 },
  { x: -1.02, z: -1.95 },
  { x: 1.02, z: -1.95 },
];

const actors = [];
let selectedId = null;
const listeners = new Set();

export function onWorld(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  emit();
  for (const fn of listeners) fn();
}

export function listActors() {
  return actors;
}

export function selectedActor() {
  return actors.find((a) => a.id === selectedId) || null;
}

export function selectActor(actor) {
  selectedId = actor ? actor.id : null;
  actors.forEach((a) => a.setSelected(a.id === selectedId));
  notify();
}

export function actorInSlot(slotIndex) {
  return actors.find((a) => a.slotIndex === slotIndex && !a.gone) || null;
}

export async function addActor(preset, scene, indexHint = actors.length, slotIndex = null) {
  const root = await loadActorRoot(preset.url);
  let x;
  let z;
  if (slotIndex != null && TOUCH_SLOTS[slotIndex]) {
    x = TOUCH_SLOTS[slotIndex].x;
    z = TOUCH_SLOTS[slotIndex].z;
  } else {
    x = ((indexHint % 5) - 2) * 1.35;
    z = -0.4 - Math.floor(indexHint / 5) * 1.2;
  }
  root.position.set(x, 0, z);
  const actor = new Actor({
    preset,
    root,
    name: preset.name,
  });
  actor.slotIndex = slotIndex;
  actor.layoutHud();
  actor.setPlace(x, 0, z);
  scene.add(root);
  actors.push(actor);
  selectActor(actor);
  notify();
  return actor;
}

export function removeActor(actor) {
  const i = actors.indexOf(actor);
  if (i < 0) return;
  actors.splice(i, 1);
  actor.dispose();
  if (selectedId === actor.id) {
    selectActor(actors[0] || null);
  } else notify();
}

export function pullActorIn(actor) {
  if (!actor) return;
  actor.setPlace(0, 0, -0.3);
}

export function tickWorld(dt, time) {
  const gone = [];
  for (const a of actors) {
    a.tick(dt, time);
    if (a.gone) gone.push(a);
  }
  return gone;
}

export function pickActor(raycaster) {
  let best = null;
  let dist = Infinity;
  for (const a of actors) {
    if (a.unit.flying || a.firstPerson) continue;
    const hits = raycaster.intersectObject(a.root, true);
    if (hits[0] && hits[0].distance < dist) {
      dist = hits[0].distance;
      best = { actor: a, hit: hits[0] };
    }
  }
  return best;
}

export function feedActor(actor, foodId) {
  if (!actor || !canFeedUnit(actor.unit)) return null;
  const result = feedUnit(actor.unit, foodId);
  actor.paintWant();
  notify();
  return result;
}

export function selectedFeedText() {
  const a = selectedActor();
  if (!a) return "点角色再喂";
  if (isEndless()) return `${a.name} ${a.unit.feeds.length}口 · 大胃袋`;
  return `${a.name} ${a.unit.feeds.length}/${FEED_LIMIT} · 减脂`;
}

export { FEED_LIMIT };

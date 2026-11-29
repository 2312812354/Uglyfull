import {
  CHANNEL_MAX,
  FEED_LIMIT,
  FOODS,
  dislikedForDate,
  foodById,
} from "./config.js";

const listeners = new Set();

export const state = {
  muted: false,
  dislikedIds: dislikedForDate(),
  mode: "diet",
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit() {
  for (const fn of listeners) fn(state);
}

export function toggleMute() {
  state.muted = !state.muted;
  emit();
  return state.muted;
}

export function isEndless() {
  return state.mode === "endless";
}

export function toggleMode() {
  state.mode = isEndless() ? "diet" : "endless";
  emit();
  return state.mode;
}

export function modeLabel() {
  return isEndless() ? "大胃袋模式" : "减脂模式";
}

export function isDisliked(foodId) {
  if (isEndless()) return false;
  return state.dislikedIds.includes(foodId);
}

export function pickWant(exceptId) {
  const liked = FOODS.filter((f) => !isDisliked(f.id) && f.id !== exceptId);
  const rest = FOODS.filter((f) => f.id !== exceptId);
  const pool = liked.length ? liked : rest.length ? rest : FOODS;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function createUnitState() {
  return {
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    feeds: [],
    dislikedStreak: {},
    elbowUnlocked: false,
    flying: false,
    wantId: pickWant(),
  };
}

export function canFeedUnit(unit) {
  if (!unit || unit.flying) return false;
  if (isEndless()) return true;
  return unit.feeds.length < FEED_LIMIT;
}

export function feedUnit(unit, foodId) {
  if (!canFeedUnit(unit)) return null;
  const food = foodById(foodId);
  if (!food) return null;

  const wanted = foodId === unit.wantId;
  const disliked = !wanted && isDisliked(foodId);
  let streak = unit.dislikedStreak[foodId] || 0;

  if (disliked) {
    streak += 1;
    unit.dislikedStreak[foodId] = streak;
    unit.feeds.push({ id: foodId, liked: false });
    emit();
    return { food, liked: false, streak, repeat: streak >= 2 };
  }

  unit.dislikedStreak[foodId] = 0;
  unit[food.channel] = Math.min(CHANNEL_MAX, unit[food.channel] + food.delta);
  if (food.unlockElbow) unit.elbowUnlocked = true;
  unit.feeds.push({ id: foodId, liked: true });
  if (foodId === unit.wantId) unit.wantId = pickWant(foodId);
  emit();
  return { food, liked: true, streak: 0, repeat: false };
}

export function diagnosisOf(unit) {
  const names = unit.feeds
    .filter((f) => f.liked)
    .map((f) => foodById(f.id)?.name)
    .filter(Boolean);
  const traits = [];
  if (unit.A > 20) traits.push("体态肥硕");
  if (unit.B > 20) traits.push("通体发黄");
  if (unit.C > 20) traits.push("眼窝深邃发黑");
  if (unit.B > 40) traits.push("一边狂笑");
  if (unit.C > 40) traits.push("悬浮晃动");
  const eaten = names.length ? names.join("、") : "什么都没吃进去";
  const body = traits.length ? traits.join("，") : "还是原来那张脸";
  return `吃了${eaten}，${body}`;
}

export function nicknameOf(unit) {
  const tags = [];
  if (unit.B >= 28) tags.push("黄皮");
  if (unit.C >= 28) tags.push("飞行");
  if (unit.A >= 28) tags.push("味真族");
  if (unit.elbowUnlocked) tags.push("会肘击");
  if (unit.B >= 40 && unit.C >= 28) tags.push("肥凶奶蛙");
  if (!tags.length) return "还没干完这碗";
  return tags.slice(0, 4).join("") + "丑娃";
}

export function recipeOf(unit) {
  return unit.feeds.map((f) => {
    const food = foodById(f.id);
    return {
      name: food?.name || f.id,
      pic: food?.pic || food?.name,
      liked: f.liked,
    };
  });
}

export function allFoods() {
  return FOODS;
}

export { FEED_LIMIT };

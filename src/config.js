/** 食材、通道、台词、音效。策划只改这一份。 */

import { publicUrl } from "./publicUrl.js";

export const CHANNELS = ["A", "B", "C"];

export const DEFAULT_INFLATE = {
  bellyNy: 0.4,
  bellyW: 0.09,
  cheekNy: 0.81,
  faceK: 0.42,
};

export const CHARACTERS = [
  { id: "coby", name: "阿粉", url: publicUrl("models/character.glb"), inflate: { bellyNy: 0.4, cheekNy: 0.8 } },
  { id: "new1", name: "老麦", url: publicUrl("models/new1.glb"), inflate: { bellyNy: 0.42, cheekNy: 0.8 } },
  { id: "c3", name: "朵朵", url: publicUrl("models/3.glb"), inflate: { bellyNy: 0.46, cheekNy: 0.82 } },
  { id: "c4", name: "小硕", url: publicUrl("models/4.glb"), inflate: { bellyNy: 0.56, bellyW: 0.1, cheekNy: 0.84 } },
  { id: "c5", name: "阿远", url: publicUrl("models/5.glb"), inflate: { bellyNy: 0.56, bellyW: 0.1, cheekNy: 0.84 } },
];

export const FOODS = [
  {
    id: "banmian",
    name: "板面",
    channel: "A",
    delta: 28,
    likeLine: "板面！味真族！",
    sfx: "板面",
    pic: "板面",
    color: "#c45c26",
  },
  {
    id: "bing-roll",
    name: "大饼卷肉",
    channel: "A",
    delta: 28,
    likeLine: "大饼卷肉这一块，香！",
    sfx: "大饼卷肉",
    pic: "大饼卷肉",
    color: "#d4a017",
  },
  {
    id: "menzi",
    name: "焖子",
    channel: "A",
    delta: 28,
    likeLine: "焖子！筋道！",
    sfx: "味真足",
    pic: "焖子",
    color: "#c47a3a",
  },
  {
    id: "nai-dan",
    name: "奶蛋",
    channel: "B",
    delta: 28,
    likeLine: "齁齁齁齁——！",
    sfx: "奶龙大笑",
    pic: "奶蛋",
    color: "#f0c400",
  },
  {
    id: "yellow-bao",
    name: "豆包",
    channel: "B",
    delta: 40,
    likeLine: "豆姐来了！笑到停不下来！",
    sfx: "嘎嘎滴拉修",
    pic: "豆包",
    color: "#ffe566",
  },
  {
    id: "ice-tea",
    name: "冰红茶",
    channel: "C",
    delta: 28,
    likeLine: "冰红茶，起飞！",
    sfx: "what can i say",
    pic: "冰红茶",
    color: "#b42318",
  },
  {
    id: "pork-elbow",
    name: "肘子",
    channel: "C",
    delta: 28,
    likeLine: "肘！",
    sfx: "manba out",
    pic: "肘子",
    unlockElbow: true,
    color: "#8b3a2a",
  },
  {
    id: "mantou",
    name: "man头",
    channel: "C",
    delta: 40,
    likeLine: "Man！起飞！",
    sfx: "man",
    pic: "man头",
    color: "#f3e6c8",
  },
];

export const LINES = {
  dislike: "这个我吃不了一点",
  dislikeRepeat: "说了这个我吃不了一点，怎么还喂啊",
  full: "我已经吃完啦！",
};

export const FEED_LIMIT = 8;
export const CHANNEL_MAX = 100;
export const SUBTITLE_MS = 1200;

export function todayKey() {
  const d = new Date();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 每日 3 个忌口，8 样食物等概率，同日不变。 */
export function dislikedForDate(iso = todayKey()) {
  let h = 2166136261;
  for (let i = 0; i < iso.length; i++) {
    h = Math.imul(h ^ iso.charCodeAt(i), 16777619);
  }
  h = Math.imul(h ^ 8, 16777619);
  const rand = mulberry32(h);
  const ids = FOODS.map((f) => f.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, 3);
}

export function foodById(id) {
  return FOODS.find((f) => f.id === id);
}

export function pick(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

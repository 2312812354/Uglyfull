import {
  FEED_LIMIT,
  canFeedUnit,
  isEndless,
  modeLabel,
  state,
  subscribe,
  toggleMode,
  toggleMute,
} from "./gameState.js";
import { CHARACTERS, FOODS, LINES } from "./config.js";
import { DANCE_TRACKS, currentDanceTrack, playFood, setDanceTrack } from "./audio.js";
import { bindFoodBar } from "./foodBar.js";
import { flyFoodTo } from "./feedFx.js";
import { showSubtitle } from "./subtitle.js";
import { bindSettle } from "./settleCard.js";
import { createScene } from "./scene.js";
import { bindSticker } from "./sticker.js";
import {
  addActor,
  feedActor,
  listActors,
  onWorld,
  pullActorIn,
  removeActor,
  selectedActor,
  selectedFeedText,
} from "./world.js";

const canvas = document.getElementById("game");
const muteBtn = document.getElementById("btn-mute");
const modeBtn = document.getElementById("btn-mode");
const countEl = document.getElementById("feed-count");
const spawnBox = document.getElementById("spawn-list");
const settleUi = bindSettle();
bindSticker();

function refreshHud() {
  countEl.textContent = selectedFeedText();
  muteBtn.textContent = state.muted ? "声音" : "静音";
  modeBtn.textContent = modeLabel();
}

subscribe(refreshHud);
onWorld(refreshHud);
refreshHud();

muteBtn.addEventListener("click", () => toggleMute());
modeBtn.addEventListener("click", () => toggleMode());

const trackSel = document.getElementById("dance-track");
const offOpt = document.createElement("option");
offOpt.value = "";
offOpt.textContent = "关闭";
trackSel.appendChild(offOpt);
for (const track of DANCE_TRACKS) {
  const opt = document.createElement("option");
  opt.value = track.id;
  opt.textContent = track.name;
  if (track.id === currentDanceTrack()) opt.selected = true;
  trackSel.appendChild(opt);
}
trackSel.addEventListener("change", () => setDanceTrack(trackSel.value));

for (const preset of CHARACTERS) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = `添加 ${preset.name}`;
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      await addActor(preset, window.__ganfan.scene, listActors().length);
    } finally {
      btn.disabled = false;
    }
  });
  spawnBox.appendChild(btn);
}

document.getElementById("btn-remove").addEventListener("click", () => {
  const a = selectedActor();
  if (a) removeActor(a);
});

document.getElementById("btn-pull").addEventListener("click", () => {
  const a = selectedActor();
  if (!a) return;
  pullActorIn(a);
  window.__ganfan.frameActor(a);
});

createScene(canvas)
  .then(async (app) => {
    window.__ganfan = app;
    document.getElementById("btn-reset-view").addEventListener("click", () => app.resetView());
    await addActor(CHARACTERS[0], app.scene, 0);

    function applyFeed(actor, food) {
      if (!actor || !food) return;
      if (!canFeedUnit(actor.unit)) {
        showSubtitle(`${actor.name} 已经吃饱了`, 1400);
        return;
      }
      const result = feedActor(actor, food.id);
      if (!result) return;
      playFood(food);
      if (result.liked) {
        actor.reactLike();
        showSubtitle(`${actor.name}：${food.likeLine}`);
      } else {
        actor.reactDislike();
        showSubtitle(
          result.repeat ? `${actor.name}：${LINES.dislikeRepeat}` : `${actor.name}：${LINES.dislike}`
        );
      }
      if (actor.unit.feeds.length >= FEED_LIMIT && !actor.unit.dancing) {
        showSubtitle(`${actor.name} 吃饱喝足，开蹦！`, 1600);
        actor.startDance({ thenFly: !isEndless() });
      }
    }

    function tossTo(actor, food, from) {
      flyFoodTo(food, from, () => app.mouthScreen(actor), () => applyFeed(actor, food));
    }

    bindFoodBar({
      onDrop(food, { x, y, tap, from }) {
        const hit = tap ? null : app.pickAt(x, y);
        const actor = hit || selectedActor();
        if (!actor || actor.firstPerson) {
          showSubtitle("先点一个角色，或把食物拖到他身上", 1600);
          return;
        }
        if (!canFeedUnit(actor.unit)) {
          showSubtitle(`${actor.name} 已经吃饱了`, 1400);
          return;
        }
        tossTo(actor, food, from || { x, y });
      },
    });

    app.onFpsShoot = (index) => {
      const food = FOODS[index];
      if (!food) return;
      const target = app.pickCenter();
      if (!target) {
        showSubtitle("准心要对准别人才能喂", 1200);
        return;
      }
      if (!canFeedUnit(target.unit)) {
        showSubtitle(`${target.name} 已经吃饱了`, 1400);
        return;
      }
      tossTo(target, food, app.canvasCenter());
    };

    function watchGone() {
      const gone = app.takeGone();
      for (const actor of gone) {
        settleUi.open(actor);
        removeActor(actor);
      }
      requestAnimationFrame(watchGone);
    }
    watchGone();
  })
  .catch((err) => {
    console.error(err);
    showSubtitle("模型加载失败", 4000);
  });

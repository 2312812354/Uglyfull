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
import { DANCE_TRACKS, currentDanceTrack, playFood, resumeAudio, setDanceTrack } from "./audio.js";
import { bindFoodBar } from "./foodBar.js";
import { flyFoodTo } from "./feedFx.js";
import { showSubtitle } from "./subtitle.js";
import { bindSettle } from "./settleCard.js";
import { createScene } from "./scene.js";
import { bindSticker } from "./sticker.js";
import { applyDeviceClass, isTouch, unlockAudioContext } from "./device.js";
import { bindImagePreview } from "./shareImage.js";

applyDeviceClass();
bindImagePreview();
window.addEventListener(
  "pointerdown",
  () => {
    unlockAudioContext();
    resumeAudio();
  },
  { capture: true }
);
import {
  addActor,
  actorInSlot,
  feedActor,
  listActors,
  onWorld,
  pullActorIn,
  removeActor,
  selectActor,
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

const settingsBtn = document.getElementById("btn-settings");
const settingsMask = document.getElementById("settings-mask");
const closeSettings = document.getElementById("btn-close-settings");
function setSettingsOpen(on) {
  document.documentElement.classList.toggle("settings-open", on);
  if (settingsMask) settingsMask.hidden = !on;
}
settingsBtn?.addEventListener("click", () => setSettingsOpen(true));
closeSettings?.addEventListener("click", () => setSettingsOpen(false));
settingsMask?.addEventListener("click", () => setSettingsOpen(false));

const guide = document.getElementById("guide");
const GUIDE_KEY = "uglyfull-guide-v2";
if (guide && !localStorage.getItem(GUIDE_KEY)) {
  guide.hidden = false;
  document.getElementById("btn-guide-ok")?.addEventListener("click", () => {
    localStorage.setItem(GUIDE_KEY, "1");
    guide.hidden = true;
  });
}

const trackSel = document.getElementById("dance-track");
const offOpt = document.createElement("option");
offOpt.value = "";
offOpt.textContent = "关闭";
offOpt.selected = !currentDanceTrack();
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
    await addActor(CHARACTERS[0], app.scene, 0, isTouch ? 0 : null);
    const boot = document.getElementById("boot");
    if (boot) boot.hidden = true;

    let pickedFood = null;
    let pickedFrom = null;
    let pendingSlot = null;
    let pendingDelete = null;

    const charPick = document.getElementById("char-pick");
    const charPickList = document.getElementById("char-pick-list");
    const confirmDel = document.getElementById("confirm-del");
    const confirmDelText = document.getElementById("confirm-del-text");

    if (charPickList) {
      charPickList.innerHTML = "";
      for (const preset of CHARACTERS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = preset.name;
        btn.addEventListener("click", async () => {
          if (pendingSlot == null || actorInSlot(pendingSlot)) return;
          btn.disabled = true;
          try {
            await addActor(preset, app.scene, listActors().length, pendingSlot);
            if (charPick) charPick.hidden = true;
            pendingSlot = null;
          } finally {
            btn.disabled = false;
          }
        });
        charPickList.appendChild(btn);
      }
    }
    document.getElementById("btn-char-pick-cancel")?.addEventListener("click", () => {
      pendingSlot = null;
      if (charPick) charPick.hidden = true;
    });
    document.getElementById("btn-del-no")?.addEventListener("click", () => {
      pendingDelete = null;
      if (confirmDel) confirmDel.hidden = true;
    });
    document.getElementById("btn-del-ok")?.addEventListener("click", () => {
      if (pendingDelete) removeActor(pendingDelete);
      pendingDelete = null;
      if (confirmDel) confirmDel.hidden = true;
    });

    function liveActors() {
      return listActors().filter((a) => !a.unit.flying && !a.gone);
    }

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
      onPick(food, from) {
        if (isTouch) {
          const picked = selectedActor();
          const actor = picked && !picked.gone ? picked : liveActors()[0] || null;
          if (!actor) {
            showSubtitle("先点格子里的丑娃", 1400);
            return;
          }
          if (!canFeedUnit(actor.unit)) {
            showSubtitle(`${actor.name} 已经吃饱了`, 1400);
            return;
          }
          tossTo(actor, food, from);
          return;
        }
        const actor = selectedActor();
        if (!actor || actor.firstPerson) {
          showSubtitle("先点一个角色，或把食物拖到他身上", 1600);
          return;
        }
        if (!canFeedUnit(actor.unit)) {
          showSubtitle(`${actor.name} 已经吃饱了`, 1400);
          return;
        }
        tossTo(actor, food, from);
      },
      onDrop(food, { x, y, from }) {
        const actor = app.pickAt(x, y) || selectedActor();
        if (!actor || actor.firstPerson) {
          showSubtitle(
            isTouch ? "先点格子里的丑娃" : "先点一个角色，或把食物拖到他身上",
            1600
          );
          return;
        }
        if (!canFeedUnit(actor.unit)) {
          showSubtitle(`${actor.name} 已经吃饱了`, 1400);
          return;
        }
        tossTo(actor, food, from || { x, y });
      },
    });

    app.onPickActor = (actor) => {
      if (!actor) return;
      selectActor(actor);
    };

    app.onStageTap = ({ actor, slot }) => {
      if (!isTouch) return;
      if (actor) {
        selectActor(actor);
        showSubtitle(`正在喂 ${actor.name}`, 900);
        return;
      }
      if (slot == null || actorInSlot(slot)) return;
      pendingSlot = slot;
      if (charPick) charPick.hidden = false;
    };

    document.getElementById("btn-touch-remove")?.addEventListener("click", () => {
      const actor = selectedActor();
      if (!actor) {
        showSubtitle("先点一个格子里的丑娃", 1200);
        return;
      }
      pendingDelete = actor;
      if (confirmDelText) confirmDelText.textContent = `移除 ${actor.name}？`;
      if (confirmDel) confirmDel.hidden = false;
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
    const bootFail = document.getElementById("boot");
    if (bootFail) bootFail.innerHTML = "<p>模型加载失败，请刷新</p>";
    showSubtitle("模型加载失败", 4000);
  });

import { allFoods } from "./gameState.js";
import { publicUrl } from "./publicUrl.js";
import { isTouch } from "./device.js";

export function bindFoodBar({ onDrop, onPick }) {
  const bar = document.getElementById("food-bar");
  bar.innerHTML = "";

  allFoods().forEach((food, i) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "food-item";
    item.dataset.id = food.id;
    const picSrc = publicUrl(`food/${encodeURI(food.pic || food.name)}.png`);
    item.innerHTML = `<span class="food-hotkey">${i + 1}</span><img class="food-pic" alt="" src="${picSrc}" /><span class="food-swatch" style="background:${food.color}"></span><span class="food-name">${food.name}</span>`;
    const pic = item.querySelector(".food-pic");
    pic.addEventListener("load", () => item.classList.add("has-pic"));
    pic.addEventListener("error", () => pic.remove());
    bar.appendChild(item);
  });

  let dragging = null;
  let ghost = null;
  let startX = 0;
  let startY = 0;
  const slop = isTouch ? 24 : 12;

  function markPicked(id) {
    bar.querySelectorAll(".food-item").forEach((el) => {
      el.classList.toggle("picked", el.dataset.id === id);
    });
  }

  function makeGhost(food, x, y) {
    ghost = document.createElement("div");
    ghost.className = "food-ghost";
    const picSrc = publicUrl(`food/${encodeURI(food.pic || food.name)}.png`);
    ghost.innerHTML = `<img class="food-pic" alt="" src="${picSrc}" /><span>${food.name}</span>`;
    ghost.style.left = `${x}px`;
    ghost.style.top = `${y}px`;
    document.body.appendChild(ghost);
  }

  function end(x, y) {
    const food = dragging;
    const tap = Math.hypot(x - startX, y - startY) < slop;
    if (ghost) ghost.remove();
    ghost = null;
    dragging = null;
    const fromBtn = document.querySelector(`.food-item[data-id="${food?.id}"]`);
    const r = fromBtn?.getBoundingClientRect();
    const from = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x, y };
    if (!food) return;
    if (tap) {
      if (!isTouch) markPicked(food.id);
      onPick?.(food, from);
      return;
    }
    onDrop(food, { x, y, tap, from });
  }

  bar.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest(".food-item");
    if (!btn) return;
    const food = allFoods().find((f) => f.id === btn.dataset.id);
    if (!food) return;
    e.preventDefault();
    dragging = food;
    startX = e.clientX;
    startY = e.clientY;
    btn.setPointerCapture(e.pointerId);
  });

  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    if (!ghost && Math.hypot(e.clientX - startX, e.clientY - startY) >= slop) {
      makeGhost(dragging, e.clientX, e.clientY);
    }
    if (!ghost) return;
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
  });

  window.addEventListener("pointerup", (e) => {
    if (!dragging) return;
    end(e.clientX, e.clientY);
  });
}

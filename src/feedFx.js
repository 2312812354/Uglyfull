import { publicUrl } from "./publicUrl.js";

export function flyFoodTo(food, from, toFn, onDone) {
  const el = document.createElement("img");
  el.className = "food-fly";
  el.src = publicUrl(`food/${encodeURI(food.pic || food.name)}.png`);
  el.alt = food.name;
  document.body.appendChild(el);

  const x0 = from.x;
  const y0 = from.y;
  const start = performance.now();
  const dur = 480;

  function frame(now) {
    const t = Math.min(1, (now - start) / dur);
    const e = 1 - (1 - t) * (1 - t);
    const dest = typeof toFn === "function" ? toFn() : toFn;
    const x1 = dest?.x ?? x0;
    const y1 = dest?.y ?? y0;
    const x = x0 + (x1 - x0) * e;
    const y = y0 + (y1 - y0) * e - Math.sin(t * Math.PI) * 90;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.transform = `translate(-50%, -50%) scale(${1 - t * 0.25}) rotate(${t * 220}deg)`;
    if (t < 1) {
      requestAnimationFrame(frame);
      return;
    }
    el.remove();
    onDone?.();
  }
  requestAnimationFrame(frame);
}

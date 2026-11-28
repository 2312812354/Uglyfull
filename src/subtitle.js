import { SUBTITLE_MS } from "./config.js";

let timer = 0;
const el = () => document.getElementById("subtitle");

export function showSubtitle(text, ms = SUBTITLE_MS) {
  const node = el();
  if (!node) return;
  node.textContent = text;
  node.classList.add("show");
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    node.classList.remove("show");
  }, ms);
}

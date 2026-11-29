import { publicUrl } from "./publicUrl.js";
import { offerPng } from "./shareImage.js";

let handle = null;
let stickerShot = null;

export function setCaptureHandle(h) {
  handle = h;
}

export function setReportContext(actor) {
  const raw = handle?.grabSticker?.(actor) || null;
  stickerShot = raw ? composeShot(raw, actor.name || "") : null;
}

export function portraitUrl(preset) {
  return publicUrl(`portraits/${preset.id}.png`);
}

export function getStickerDataUrl() {
  return stickerShot ? stickerShot.toDataURL("image/png") : "";
}

export function composeShot(shot, name) {
  const sw = shot.width;
  const sh = shot.height;
  const src = shot.getContext("2d").getImageData(0, 0, sw, sh);
  const px = src.data;
  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (px[(y * sw + x) * 4 + 3] < 18) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const out = document.createElement("canvas");
  out.width = 1024;
  out.height = 1024;
  const ctx = out.getContext("2d");
  const topBand = name ? 168 : 48;
  const pad = 56;
  if (maxX > minX && maxY > minY) {
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const availH = 1024 - topBand - pad;
    const scale = Math.min((1024 - pad * 2) / bw, availH / bh) * 0.94;
    const dw = bw * scale;
    const dh = bh * scale;
    const dx = (1024 - dw) / 2;
    const dy = topBand + Math.max(0, (availH - dh) * 0.35);
    ctx.drawImage(shot, minX, minY, bw, bh, dx, dy, dw, dh);
  } else {
    ctx.drawImage(shot, 0, 0);
  }
  if (!name) return out;
  ctx.font = 'bold 72px "Songti SC", "Noto Serif SC", "Source Han Serif SC", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#f7f0e4";
  ctx.fillStyle = "#1a120c";
  ctx.strokeText(name, 512, topBand * 0.52, 900);
  ctx.fillText(name, 512, topBand * 0.52, 900);
  return out;
}

export function saveSticker() {
  const shot = stickerShot;
  if (!shot) return Promise.resolve("empty");
  return new Promise((resolve) => {
    shot.toBlob(async (blob) => {
      if (!blob) {
        resolve("empty");
        return;
      }
      resolve(await offerPng(blob, "喂饱丑娃-表情包.png"));
    }, "image/png");
  });
}

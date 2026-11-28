/** 右上角 HUD 表情贴纸，不进 3D 场景。 */

let canvas;
let ctx;

export function bindSticker() {
  canvas = document.getElementById("sticker");
  if (!canvas) return;
  ctx = canvas.getContext("2d");
  paint(0, 0, 0, 0, 0);
}

export function paint(a, b, c, d, t) {
  if (!ctx || !canvas) return;
  const W = canvas.width;
  ctx.clearRect(0, 0, W, W);

  ctx.fillStyle = "#fff8ee";
  ctx.strokeStyle = "#1a120c";
  ctx.lineWidth = 6;
  roundRect(ctx, 8, 8, W - 16, W - 16, 28);
  ctx.fill();
  ctx.stroke();

  const shake = Math.sin(t * 22) * b * 4;
  ctx.save();
  ctx.translate(W / 2 + shake, W / 2 + 6);

  const gap = 38 + b * 16 - d * 8;
  const eyeW = 16 + b * 14 - d * 5;
  const eyeH = Math.max(5, 16 + b * 10 - a * 9 - d * 8);

  if (a > 0.1) {
    ctx.fillStyle = `rgba(255, 130, 120, ${0.4 + a * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(-gap - 10, 42, 28 + a * 18, 22 + a * 14, 0, 0, Math.PI * 2);
    ctx.ellipse(gap + 10, 42, 28 + a * 18, 22 + a * 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (c > 0.1) {
    ctx.fillStyle = `rgba(0,0,0,${0.35 + c * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(-gap, 10, eyeW + 12, eyeH + 10, 0, 0, Math.PI * 2);
    ctx.ellipse(gap, 10, eyeW + 12, eyeH + 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(-gap, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
  ctx.ellipse(gap, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
  ctx.fill();

  const pupil = Math.max(3, 7 + b * 6 - a * 3);
  ctx.fillStyle = d > 0.2 ? "#140000" : "#111";
  ctx.beginPath();
  ctx.ellipse(-gap + d * 4, -d * 4 - a * 2, pupil, pupil + d * 2, 0, 0, Math.PI * 2);
  ctx.ellipse(gap - d * 4, -d * 4 - a * 2, pupil, pupil + d * 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#0a0504";
  ctx.lineWidth = 5 + d * 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-gap - eyeW, -eyeH - 8 + d * 16);
  ctx.lineTo(-gap + eyeW * 0.3, -eyeH - 14 - d * 10);
  ctx.moveTo(gap + eyeW, -eyeH - 8 + d * 16);
  ctx.lineTo(gap - eyeW * 0.3, -eyeH - 14 - d * 10);
  ctx.stroke();

  if (b > 0.15) {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 28, 14 + b * 10, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else if (a > 0.2) {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 34, 12, 1.05 * Math.PI, 1.95 * Math.PI);
    ctx.stroke();
  } else if (d > 0.2) {
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-12, 36);
    ctx.lineTo(12, 36);
    ctx.stroke();
  }

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

import { toBlob } from "html-to-image";
import { diagnosisOf, nicknameOf, recipeOf } from "./gameState.js";
import { getStickerDataUrl, portraitUrl, saveSticker, setReportContext } from "./capture.js";
import { publicUrl } from "./publicUrl.js";

const INVITE_URL = "https://2312812354.github.io/Uglyfull/";

export function bindSettle() {
  const overlay = document.getElementById("settle");
  const title = document.getElementById("settle-title");
  const diag = document.getElementById("settle-diag");
  const list = document.getElementById("settle-recipe");
  const who = document.getElementById("settle-who");
  const again = document.getElementById("btn-again");
  const invite = document.getElementById("invite-link");
  const copyBtn = document.getElementById("btn-copy-invite");
  const beforeImg = document.getElementById("settle-before");
  const afterImg = document.getElementById("settle-after");

  again.addEventListener("click", () => {
    overlay.hidden = true;
  });
  document.getElementById("btn-sticker").addEventListener("click", saveSticker);
  const saveCardBtn = document.getElementById("btn-save-card");
  saveCardBtn.addEventListener("click", async () => {
    saveCardBtn.disabled = true;
    const prev = saveCardBtn.textContent;
    saveCardBtn.textContent = "保存中…";
    try {
      const copied = await saveCardImage();
      saveCardBtn.textContent = copied ? "已保存，可粘贴" : "已下载";
    } catch {
      saveCardBtn.textContent = "保存失败";
    }
    window.setTimeout(() => {
      saveCardBtn.disabled = false;
      saveCardBtn.textContent = prev;
    }, 1600);
  });
  copyBtn.addEventListener("click", async () => {
    const url = invite.value;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      invite.select();
      document.execCommand("copy");
    }
    copyBtn.textContent = "已复制";
    window.setTimeout(() => {
      copyBtn.textContent = "复制链接";
    }, 1200);
  });

  return {
    open(actor) {
      setReportContext(actor);
      const unit = actor.unit;
      who.textContent = `${actor.name} 的投喂报告`;
      title.textContent = nicknameOf(unit);
      diag.textContent = diagnosisOf(unit);
      invite.value = INVITE_URL;
      list.innerHTML = "";
      const rows = recipeOf(unit).slice(0, 8);
      while (rows.length < 8) rows.push(null);
      for (const row of rows) {
        const li = document.createElement("li");
        li.className = "recipe-cell";
        if (!row) {
          li.innerHTML = `<span>—</span>`;
        } else {
          if (!row.liked) li.classList.add("skipped");
          const src = publicUrl(`food/${encodeURI(row.pic || row.name)}.png`);
          li.innerHTML = `<img alt="" src="${src}" /><span>${row.liked ? row.name : `${row.name}（扒）`}</span>`;
        }
        list.appendChild(li);
      }
      const preset = actor.preset;
      beforeImg.alt = `${actor.name} 原貌`;
      beforeImg.src = preset ? portraitUrl(preset) : "";
      const afterUrl = getStickerDataUrl();
      afterImg.alt = `${actor.name} 喂饱后`;
      afterImg.src = afterUrl;
      overlay.hidden = false;
    },
    isOpen() {
      return !overlay.hidden;
    },
  };
}

async function saveCardImage() {
  const card = document.querySelector("#settle .card");
  if (!card) return false;
  const hide = [card.querySelector(".card-actions"), document.getElementById("btn-copy-invite")];
  const restore = hide.filter(Boolean).map((el) => {
    const display = el.style.display;
    el.style.display = "none";
    return () => {
      el.style.display = display;
    };
  });
  const maxH = card.style.maxHeight;
  const overflow = card.style.overflow;
  card.style.maxHeight = "none";
  card.style.overflow = "visible";
  try {
    const blob = await toBlob(card, {
      pixelRatio: 2,
      backgroundColor: "#fff8ee",
      skipFonts: true,
    });
    if (!blob) throw new Error("empty card image");
    const who = document.getElementById("settle-who")?.textContent || "投喂报告";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${who}-卡片.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return true;
    } catch {
      return false;
    }
  } finally {
    card.style.maxHeight = maxH;
    card.style.overflow = overflow;
    restore.forEach((fn) => fn());
  }
}

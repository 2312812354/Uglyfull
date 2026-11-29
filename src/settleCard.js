import { toBlob } from "html-to-image";
import { diagnosisOf, nicknameOf, recipeOf } from "./gameState.js";
import { getStickerDataUrl, portraitUrl, saveSticker, setReportContext } from "./capture.js";
import { publicUrl } from "./publicUrl.js";
import { offerPng, shareFile } from "./shareImage.js";

const INVITE_URL = "xxx";
let sharePack = null;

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
  document.getElementById("btn-sticker")?.addEventListener("click", async () => {
    const stickerBtn = document.getElementById("btn-sticker");
    stickerBtn.disabled = true;
    try {
      await saveSticker();
    } finally {
      stickerBtn.disabled = false;
    }
  });
  const saveCardBtn = document.getElementById("btn-save-card");
  saveCardBtn?.addEventListener("click", async () => {
    saveCardBtn.disabled = true;
    const prev = saveCardBtn.textContent;
    saveCardBtn.textContent = "保存中…";
    try {
      const result = await saveCardImage();
      saveCardBtn.textContent =
        result === "shared" || result === "copied"
          ? "已保存，可粘贴"
          : result === "preview"
            ? "长按保存"
            : result === "abort"
              ? prev
              : "已下载";
    } catch {
      saveCardBtn.textContent = "保存失败";
    }
    window.setTimeout(() => {
      saveCardBtn.disabled = false;
      saveCardBtn.textContent = prev;
    }, 1600);
  });
  const shareBtn = document.getElementById("btn-share-card");
  shareBtn?.addEventListener("click", async () => {
    if (!sharePack?.file) {
      shareBtn.textContent = "还在出图";
      return;
    }
    shareBtn.disabled = true;
    const prev = "分享";
    try {
      await shareFile(sharePack.file, sharePack.blob);
      shareBtn.textContent = "长按保存";
    } catch {
      shareBtn.textContent = "分享失败";
    }
    window.setTimeout(() => {
      shareBtn.disabled = !sharePack?.file;
      shareBtn.textContent = prev;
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
      prepareShare(shareBtn);
    },
    isOpen() {
      return !overlay.hidden;
    },
  };
}

async function captureCardBlob() {
  const card = document.querySelector("#settle .card");
  if (!card) return null;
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
    return blob;
  } finally {
    card.style.maxHeight = maxH;
    card.style.overflow = overflow;
    restore.forEach((fn) => fn());
  }
}

async function waitCardImages(card) {
  const imgs = [...card.querySelectorAll("img")];
  await Promise.all(
    imgs.map(
      (img) =>
        img.complete && img.naturalWidth
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            })
    )
  );
}

async function prepareShare(shareBtn) {
  sharePack = null;
  if (shareBtn) {
    shareBtn.disabled = true;
    shareBtn.textContent = "出图中";
  }
  const card = document.querySelector("#settle .card");
  if (card) await waitCardImages(card);
  try {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const blob = await captureCardBlob();
    const png = blob.type === "image/png" ? blob : new Blob([blob], { type: "image/png" });
    const who = document.getElementById("settle-who")?.textContent || "投喂报告";
    sharePack = {
      blob: png,
      file: new File([png], "uglyfull-card.png", { type: "image/png" }),
      text: `${who} · 喂饱丑娃`,
    };
    if (shareBtn) {
      shareBtn.disabled = false;
      shareBtn.textContent = "分享";
    }
  } catch {
    if (shareBtn) {
      shareBtn.disabled = true;
      shareBtn.textContent = "出图失败";
    }
  }
}

async function saveCardImage() {
  const blob = sharePack?.blob || (await captureCardBlob());
  const who = document.getElementById("settle-who")?.textContent || "投喂报告";
  return offerPng(blob, `${who}-卡片.png`);
}

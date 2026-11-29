export function showImagePreview(blob) {
  const layer = document.getElementById("img-preview");
  const img = document.getElementById("img-preview-pic");
  if (!layer || !img || !blob) return;
  if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
  const url = URL.createObjectURL(blob);
  img.dataset.url = url;
  img.src = url;
  layer.hidden = false;
}

export function bindImagePreview() {
  const layer = document.getElementById("img-preview");
  const close = document.getElementById("btn-preview-close");
  if (!layer || !close) return;
  close.addEventListener("click", () => {
    layer.hidden = true;
  });
  layer.addEventListener("click", (e) => {
    if (e.target === layer) layer.hidden = true;
  });
}

export function canShareFiles(file) {
  if (!navigator.share || !file || typeof navigator.canShare !== "function") return false;
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function offerPng(blob, filename) {
  if (!blob) return "empty";
  const file = new File([blob], filename, { type: "image/png" });
  try {
    if (canShareFiles(file)) {
      await navigator.share({ files: [file], title: "喂饱丑娃" });
      return "shared";
    }
  } catch (err) {
    if (err?.name === "AbortError") return "abort";
  }
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch {
    /* ignore */
  }
  showImagePreview(blob);
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    return "preview";
  }
}

export async function shareFile(file, blob) {
  if (!blob) return "empty";
  showImagePreview(blob);
  return "preview";
}

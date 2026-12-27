function isEditableTarget(target) {
  if (!target) return false;
  const tag = String(target.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (target.isContentEditable) return true;
  return false;
}

function clickById(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.click();
  return true;
}

function toggleTransport() {
  const status = document.getElementById("statusPlay");
  const txt = String(status?.textContent || "").toLowerCase();
  const isPlaying = txt.includes("reprodu") || txt.includes("playing");
  return isPlaying ? clickById("stopBtn") : clickById("playBtn");
}

export function initDesktopShortcuts() {
  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (isEditableTarget(event.target)) return;

    const key = String(event.key || "").toLowerCase();
    const hasMod = event.ctrlKey || event.metaKey;

    // Space: Play/Stop rápido en escritorio.
    if (!hasMod && key === " ") {
      event.preventDefault();
      toggleTransport();
      return;
    }

    // Ctrl/Cmd + Enter: Play.
    if (hasMod && key === "enter") {
      event.preventDefault();
      clickById("playBtn");
      return;
    }

    // Ctrl/Cmd + Backspace: Stop.
    if (hasMod && key === "backspace") {
      event.preventDefault();
      clickById("stopBtn");
    }
  });
}

function clickById(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.click();
  return true;
}

export function initDesktopResourcePolicy() {
  let reducedOnBlur = false;

  window.addEventListener("blur", () => {
    if (document.hidden) return;
    if (clickById("quickPerfCpuBtn")) reducedOnBlur = true;
  }, { passive: true });

  window.addEventListener("focus", () => {
    if (!reducedOnBlur) return;
    reducedOnBlur = false;
    window.setTimeout(() => {
      clickById("quickPerfSmartBtn");
    }, 260);
  }, { passive: true });
}

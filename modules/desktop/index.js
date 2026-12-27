import { initDesktopShortcuts } from "./shortcuts.js";
import { initDesktopSystemUi } from "./system-ui.js";
import { initDesktopResourcePolicy } from "./resource-policy.js";
import { initDesktopNativeIo } from "./native-io.js";

export function initDesktopEnhancements() {
  document.body.classList.add("desktop-runtime");
  document.body.dataset.runtime = "tauri";

  // Reduce trabajo visual cuando la ventana pierde foco (desktop multitarea).
  const onVisibility = () => {
    const hidden = document.hidden;
    const maybeSetVisualizerPaused = globalThis.setVisualizerPaused;
    if (typeof maybeSetVisualizerPaused === "function") {
      try {
        maybeSetVisualizerPaused(Boolean(hidden));
      } catch (_) {
        // no-op
      }
    }
  };

  document.addEventListener("visibilitychange", onVisibility, { passive: true });
  onVisibility();

  initDesktopShortcuts();
  initDesktopSystemUi();
  initDesktopResourcePolicy();
  initDesktopNativeIo();
}

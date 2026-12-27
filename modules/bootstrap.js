import { initPwa } from "./pwa.js";
import { initModuleShell } from "./module-shell.js";
import { isTauriDesktopRuntime } from "./platform.js";

initModuleShell();
initPwa();

if (isTauriDesktopRuntime()) {
  import("./desktop/index.js")
    .then(({ initDesktopEnhancements }) => {
      if (typeof initDesktopEnhancements === "function") initDesktopEnhancements();
    })
    .catch(() => {});
}

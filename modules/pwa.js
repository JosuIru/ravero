function isHttpLike() {
  return globalThis.location?.protocol === "http:" || globalThis.location?.protocol === "https:";
}

function setupInstallPrompt() {
  const installBtn = document.getElementById("pwaInstallBtn");
  if (!installBtn) return;

  let deferredPrompt = null;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    installBtn.hidden = false;
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } catch (_) {
      // no-op
    }
    deferredPrompt = null;
    installBtn.hidden = true;
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installBtn.hidden = true;
  });
}

function registerServiceWorker() {
  if (!isHttpLike()) return;
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

export function initPwa() {
  registerServiceWorker();
  setupInstallPrompt();
}

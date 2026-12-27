export function isTauriDesktopRuntime() {
  try {
    if (typeof window === "undefined") return false;
    const protocol = String(window.location?.protocol || "");
    if (protocol === "tauri:") return true;
    if (Boolean(window.__TAURI_INTERNALS__)) return true;
    const ua = String(navigator?.userAgent || "");
    if (/tauri/i.test(ua)) return true;
    return false;
  } catch (_) {
    return false;
  }
}

function notifyDesktop(title, body) {
  if (!("Notification" in window)) return;
  const send = () => {
    try {
      new Notification(title, { body, silent: true });
    } catch (_) {
      // no-op
    }
  };

  if (Notification.permission === "granted") {
    send();
  } else if (Notification.permission === "default") {
    Notification.requestPermission().then((perm) => {
      if (perm === "granted") send();
    }).catch(() => {});
  }
}

function attachTransportNotifications() {
  const playBtn = document.getElementById("playBtn");
  const stopBtn = document.getElementById("stopBtn");
  if (playBtn) playBtn.addEventListener("click", () => notifyDesktop("Ravero", "Reproducción iniciada."));
  if (stopBtn) stopBtn.addEventListener("click", () => notifyDesktop("Ravero", "Reproducción detenida."));
}

function paintDesktopBadge() {
  const strip = document.querySelector(".status-strip");
  if (!strip) return;
  const badge = document.createElement("p");
  badge.className = "status-pill";
  badge.textContent = "Runtime: Desktop";
  strip.appendChild(badge);
}

export function initDesktopSystemUi() {
  attachTransportNotifications();
  paintDesktopBadge();
}

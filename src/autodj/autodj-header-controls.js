// Controles del botón de cabecera del AutoDJ, migrados del monolito (lote 80).
// refreshAutoDjHeaderButton sincroniza icono/estado/tooltip del botón con
// state.autoComposerEnabled; handleAutoDjModeToggleClick alterna el modo simple
// deduplicando el doble evento (touch+click) por timeStamp. Deps en src/:
// setAutoDjSimpleMode, refreshAutoComposerControls.
(function () {
  "use strict";

  // El icono SVG del botón es idéntico en ambos estados (solo cambia el punto
  // "activo" y el tooltip); se define una vez para no repetir el markup.
  const AUTO_DJ_HEADER_ICON_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
    '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>' +
    '<line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>' +
    '<line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>' +
    '<circle cx="4" cy="12" r="2"/><circle cx="12" cy="10" r="2"/><circle cx="20" cy="14" r="2"/></svg>';

  function refreshAutoDjHeaderButton() {
    const headerBtn = document.getElementById("autoDjHeaderBtn");
    if (!headerBtn) return;
    const enabled = state.autoComposerEnabled;
    headerBtn.classList.toggle("active", enabled);
    headerBtn.innerHTML = enabled
      ? `${AUTO_DJ_HEADER_ICON_SVG} Auto DJ <span class="autodj-active-dot"></span>`
      : `${AUTO_DJ_HEADER_ICON_SVG} Auto DJ`;
    headerBtn.title = enabled
      ? "Auto DJ activo - Click para desactivar"
      : "Auto DJ - Activa el modo automático y navega a controles";
  }

  // Sello del último evento procesado: dispositivos táctiles emiten touch+click con
  // el mismo timeStamp; lo usamos para ignorar el duplicado.
  let autoDjModeToggleEventStamp = -1;

  function handleAutoDjModeToggleClick(event = null) {
    const stamp = Number(event?.timeStamp || 0);
    if (stamp && stamp === autoDjModeToggleEventStamp) return;
    if (stamp) autoDjModeToggleEventStamp = stamp;
    if (event?.preventDefault) event.preventDefault();
    if (event?.stopPropagation) event.stopPropagation();
    setAutoDjSimpleMode(!state.autoDjSimpleMode);
    refreshAutoComposerControls();
  }

  window.refreshAutoDjHeaderButton = refreshAutoDjHeaderButton;
  window.handleAutoDjModeToggleClick = handleAutoDjModeToggleClick;
})();

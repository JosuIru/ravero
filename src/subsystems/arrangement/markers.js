/**
 * ============================================================================
 * ARRANGEMENT MARKERS MODULE
 * Marcadores de seccion (intro, verse, chorus, etc.)
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // ============================================
  // MARKER COLORS
  // ============================================

  const MARKER_COLORS = {
    intro: "#5d9cff",
    verse: "#9affe4",
    chorus: "#ffc857",
    drop: "#ff5d7d",
    bridge: "#c77dff",
    outro: "#5dff8a",
    break: "#ff8a5d",
    buildup: "#5ddcff",
  };

  function getMarkerColor(markerType) {
    return MARKER_COLORS[markerType] || "#9affe4";
  }

  // ============================================
  // CREATE MARKER
  // ============================================

  function createArrangementMarker(bar, name, markerType = "verse") {
    return {
      id: crypto.randomUUID?.() || `marker_${Date.now()}`,
      bar: bar,
      name: name,
      type: markerType,
      color: getMarkerColor(markerType),
      createdAt: Date.now(),
    };
  }

  // ============================================
  // ADD MARKER
  // ============================================

  function addMarker(bar, name, markerType = "verse") {
    const { arrangementState } = getState();
    if (!arrangementState) return null;

    // Eliminar marcador existente en la misma posicion
    arrangementState.markers = arrangementState.markers.filter((m) => m.bar !== bar);

    const marker = createArrangementMarker(bar, name, markerType);
    arrangementState.markers.push(marker);
    arrangementState.markers.sort((a, b) => a.bar - b.bar);

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    return marker;
  }

  // ============================================
  // REMOVE MARKER
  // ============================================

  function removeMarker(markerId) {
    const { arrangementState } = getState();
    if (!arrangementState) return false;

    const markerIndex = arrangementState.markers.findIndex((m) => m.id === markerId);
    if (markerIndex === -1) return false;

    arrangementState.markers.splice(markerIndex, 1);

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    return true;
  }

  // ============================================
  // SHOW MARKER EDIT MODAL
  // ============================================

  function showMarkerEditModal(markerId, markerBar) {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    const marker = arrangementState.markers.find(m => m.id === markerId);
    if (!marker) {
      safeCall(window.showToast, "Marcador no encontrado", { severity: "error" });
      return;
    }

    const markerTypes = ["intro", "verse", "chorus", "drop", "bridge", "outro"];
    const typeOptions = markerTypes.map(type =>
      `<option value="${type}" ${marker.type === type ? "selected" : ""}>${type.charAt(0).toUpperCase() + type.slice(1)}</option>`
    ).join("");

    const modalCategory = `modal:markerEdit_${Date.now()}`;

    const modalHtml = `
      <div class="marker-edit-modal glass" style="padding: 20px; border-radius: 12px; min-width: 280px;">
        <h3 style="margin: 0 0 16px 0; color: var(--accent);">📍 Editar Marcador</h3>
        <div style="display: flex; flex-direction: column; gap: 12px;">
          <div>
            <label style="font-size: 0.85rem; color: var(--text-muted);">Nombre</label>
            <input type="text" id="markerEditName" value="${marker.name}" class="marker-edit-input" style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface); color: var(--text);" />
          </div>
          <div>
            <label style="font-size: 0.85rem; color: var(--text-muted);">Tipo</label>
            <select id="markerEditType" class="marker-edit-select" style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface); color: var(--text);">
              ${typeOptions}
            </select>
          </div>
          <div>
            <label style="font-size: 0.85rem; color: var(--text-muted);">Bar: ${markerBar + 1}</label>
          </div>
          <div style="display: flex; gap: 8px; margin-top: 8px;">
            <button id="markerEditSave" class="btn btn-primary" style="flex: 1;">Guardar</button>
            <button id="markerEditDelete" class="btn" style="background: #ef4444;">Eliminar</button>
            <button id="markerEditCancel" class="btn">Cancelar</button>
          </div>
        </div>
      </div>
    `;

    const overlay = document.createElement("div");
    overlay.className = "marker-edit-overlay";
    overlay.style.cssText = "position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 10000;";
    overlay.innerHTML = modalHtml;
    document.body.appendChild(overlay);

    const nameInput = overlay.querySelector("#markerEditName");
    nameInput?.focus();
    nameInput?.select();

    const closeModal = () => {
      safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, modalCategory);
      overlay.remove();
    };

    safeCall(window.addManagedListener, overlay.querySelector("#markerEditSave"), "click", () => {
      const newName = overlay.querySelector("#markerEditName")?.value?.trim() || marker.name;
      const newType = overlay.querySelector("#markerEditType")?.value || marker.type;

      marker.name = newName;
      marker.type = newType;
      marker.color = getMarkerColor(newType);

      safeCall(window.updateArrangementUI);
      safeCall(window.saveArrangementToStorage);
      safeCall(window.showToast, `Marcador actualizado: "${newName}"`, { severity: "success" });
      closeModal();
    }, modalCategory);

    safeCall(window.addManagedListener, overlay.querySelector("#markerEditDelete"), "click", () => {
      if (confirm(`Eliminar marcador "${marker.name}"?`)) {
        removeMarker(markerId);
        safeCall(window.showToast, `Marcador "${marker.name}" eliminado`, { severity: "info" });
        closeModal();
      }
    }, modalCategory);

    safeCall(window.addManagedListener, overlay.querySelector("#markerEditCancel"), "click", closeModal, modalCategory);

    safeCall(window.addManagedListener, overlay, "click", (e) => {
      if (e.target === overlay) closeModal();
    }, modalCategory);

    safeCall(window.addManagedListener, document, "keydown", (e) => {
      if (e.key === "Escape") closeModal();
    }, modalCategory);

    safeCall(window.addManagedListener, nameInput, "keydown", (e) => {
      if (e.key === "Enter") {
        overlay.querySelector("#markerEditSave")?.click();
      }
    }, modalCategory);
  }

  // ============================================
  // GET MARKERS
  // ============================================

  function getMarkers() {
    const { arrangementState } = getState();
    return arrangementState?.markers || [];
  }

  function getMarkerAtBar(bar) {
    const { arrangementState } = getState();
    if (!arrangementState) return null;
    return arrangementState.markers.find(m => m.bar === bar);
  }

  function getMarkerById(markerId) {
    const { arrangementState } = getState();
    if (!arrangementState) return null;
    return arrangementState.markers.find(m => m.id === markerId);
  }

  // ============================================
  // CLEAR ALL MARKERS
  // ============================================

  function clearAllMarkers() {
    const { arrangementState } = getState();
    if (!arrangementState) return;

    arrangementState.markers = [];
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
    safeCall(window.showToast, "Todos los marcadores eliminados", { severity: "info" });
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const MarkersModule = {
    getMarkerColor,
    createArrangementMarker,
    addMarker,
    removeMarker,
    showMarkerEditModal,
    getMarkers,
    getMarkerAtBar,
    getMarkerById,
    clearAllMarkers,
    MARKER_COLORS,
  };

  // Export interno
  window._arrangementMarkers = MarkersModule;

  // Exports publicos
  window.getMarkerColor = getMarkerColor;
  window.createArrangementMarker = createArrangementMarker;
  window.addMarker = addMarker;
  window.removeMarker = removeMarker;
  window.showMarkerEditModal = showMarkerEditModal;
  window.getMarkers = getMarkers;
  window.getMarkerAtBar = getMarkerAtBar;
  window.getMarkerById = getMarkerById;
  window.clearAllMarkers = clearAllMarkers;

  console.log('[ArrangementMarkers] Modulo cargado');

})();

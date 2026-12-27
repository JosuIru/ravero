// Persistencia y normalización de la geometría (posición/tamaño) de los paneles
// en ventana flotante (popout), migrada del monolito (lote 76). Lee/escribe
// localStorage y solo depende de consts globales ya en src/ (PANEL_POPOUT_GEOMETRY_STORAGE_KEY,
// WORKSPACE_PANEL_KEYS_SET) y de window.screen.
(function () {
  "use strict";

  // Lee el mapa {panelKey -> geometría} guardado; devuelve {} ante cualquier fallo.
  function getPanelPopoutGeometryMap() {
    try {
      const raw = localStorage.getItem(PANEL_POPOUT_GEOMETRY_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      console.debug('[Panels] Error loading popout geometry:', error.message);
      return {};
    }
  }

  // Persiste el mapa completo de geometrías en localStorage.
  function savePanelPopoutGeometryMap(geometryMap) {
    try {
      localStorage.setItem(PANEL_POPOUT_GEOMETRY_STORAGE_KEY, JSON.stringify(geometryMap));
    } catch (error) {
      console.debug('[Panels] Error saving popout geometry:', error.message);
    }
  }

  // Acota una geometría a límites razonables y al área de pantalla disponible,
  // devolviendo {width,height,left,top} enteros o null si la entrada no es válida.
  function normalizePanelPopoutGeometry(geometry) {
    if (!geometry || typeof geometry !== "object") return null;
    const screenWidth = Math.max(720, Number(window.screen?.availWidth || window.innerWidth || 1280));
    const screenHeight = Math.max(520, Number(window.screen?.availHeight || window.innerHeight || 800));
    const width = Math.max(720, Math.min(screenWidth, Math.round(Number(geometry.width) || 0)));
    const height = Math.max(520, Math.min(screenHeight, Math.round(Number(geometry.height) || 0)));
    const left = Math.max(0, Math.min(screenWidth - width, Math.round(Number(geometry.left) || 0)));
    const top = Math.max(0, Math.min(screenHeight - height, Math.round(Number(geometry.top) || 0)));
    return { width, height, left, top };
  }

  // Guarda la geometría normalizada de un panel concreto (si su clave es válida).
  function savePanelPopoutGeometry(panelKey, geometry) {
    if (!WORKSPACE_PANEL_KEYS_SET.has(panelKey)) return;
    const normalized = normalizePanelPopoutGeometry(geometry);
    if (!normalized) return;
    const geometryMap = getPanelPopoutGeometryMap();
    geometryMap[panelKey] = normalized;
    savePanelPopoutGeometryMap(geometryMap);
  }

  window.getPanelPopoutGeometryMap = getPanelPopoutGeometryMap;
  window.savePanelPopoutGeometryMap = savePanelPopoutGeometryMap;
  window.normalizePanelPopoutGeometry = normalizePanelPopoutGeometry;
  window.savePanelPopoutGeometry = savePanelPopoutGeometry;
})();

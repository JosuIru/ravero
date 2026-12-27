/**
 * AUTO-MIGRATED: openWorkspacePanelInNewWindow (Fase 3)
 */
(function() {
  'use strict';

  function openWorkspacePanelInNewWindow(key) {
    if (!WORKSPACE_PANEL_KEYS_SET.has(key)) return null;
    enableLiveSyncMirroring();
    const url = new URL(window.location.href);
    url.searchParams.set("panel", key);
    url.searchParams.set("popout", "1");
    const storedGeometry = getPanelPopoutGeometry(key);
    const panel = getWorkspacePanelElement(key);
    const rect = panel?.getBoundingClientRect?.();
    const fallbackWidth = Math.max(980, Math.min(1900, Math.round(rect?.width || window.innerWidth * 0.86)));
    const fallbackHeight = Math.max(640, Math.min(1200, Math.round(rect?.height || window.innerHeight * 0.9)));
    const fallbackLeft = Math.max(0, Math.round((window.screenX || 0) + (window.innerWidth - fallbackWidth) * 0.5));
    const fallbackTop = Math.max(0, Math.round((window.screenY || 0) + 48));
    const width = storedGeometry?.width ?? fallbackWidth;
    const height = storedGeometry?.height ?? fallbackHeight;
    const left = storedGeometry?.left ?? fallbackLeft;
    const top = storedGeometry?.top ?? fallbackTop;
    const features = `popup=yes,width=${width},height=${height},left=${left},top=${top}`;
    const popout = window.open(url.toString(), `neon-grid-panel-${key}`, features);
    popout?.focus?.();
    return popout;
  }

  window.openWorkspacePanelInNewWindow = openWorkspacePanelInNewWindow;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] openWorkspacePanelInNewWindow cargado');
})();

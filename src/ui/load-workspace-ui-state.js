/**
 * AUTO-MIGRATED: loadWorkspaceUiState (Fase 3)
 */
(function() {
  'use strict';

  function loadWorkspaceUiState() {
    if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return ;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)
    try {
      const raw = localStorage.getItem(WORKSPACE_UI_STORAGE_KEY);
      if (!raw) {
        if (window.innerWidth < 700) {
          workspaceProfilePreset = "mobile-fast";
          workspaceModePreset = "edit";
        }
        return;
      }
      workspaceUiStateLastSerialized = raw;
      applyWorkspaceUiPayload(JSON.parse(raw));
    } catch (error) {
      console.debug('[Workspace] Invalid stored UI state:', error.message);
    }
  }

  window.loadWorkspaceUiState = loadWorkspaceUiState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] loadWorkspaceUiState cargado');
})();

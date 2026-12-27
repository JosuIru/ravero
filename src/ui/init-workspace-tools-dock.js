/**
 * AUTO-MIGRATED: initWorkspaceToolsDock (Fase 3)
 */
(function() {
  'use strict';

  function initWorkspaceToolsDock() {
    const tools = getCachedSelector(".workspace-tools");
    if (!tools) return;
    loadWorkspaceToolsDockWidth();
    applyWorkspaceToolsDockWidth();
    const searchInput = document.getElementById("workspaceToolsSearch");
    const clearBtn = document.getElementById("workspaceToolsSearchClearBtn");
    const resizeHandle = document.getElementById("workspaceToolsDockResizeHandle");
    if (searchInput) {
      searchInput.value = workspaceToolsSearchQuery;
      searchInput.addEventListener("input", () => {
        applyWorkspaceToolsSearchFilter(searchInput.value);
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        workspaceToolsSearchQuery = "";
        if (searchInput) searchInput.value = "";
        applyWorkspaceToolsSearchFilter("");
      });
    }
    if (resizeHandle && !resizeHandle.dataset.bound) {
      resizeHandle.dataset.bound = "1";
      let resizing = false;
      let startX = 0;
      let startWidth = 0;
      const onMove = (event) => {
        if (!resizing) return;
        const delta = startX - Number(event.clientX);
        workspaceToolsDockWidth = Math.max(320, Math.min(window.innerWidth - 110, startWidth + delta));
        applyWorkspaceToolsDockWidth();
      };
      // Throttle para evitar cálculos excesivos
      const throttledOnMove = createThrottledHandler(onMove, 16);
      const stopResize = () => {
        if (!resizing) return;
        resizing = false;
        tools.classList.remove("resizing");
        document.removeEventListener("mousemove", throttledOnMove);
        document.removeEventListener("mouseup", stopResize);
        saveWorkspaceToolsDockWidth();
        saveWorkspaceUiState();
      };
      resizeHandle.addEventListener("mousedown", (event) => {
        if (window.innerWidth < 700) return;
        resizing = true;
        startX = Number(event.clientX);
        startWidth = Number(workspaceToolsDockWidth);
        tools.classList.add("resizing");
        document.addEventListener("mousemove", throttledOnMove);
        document.addEventListener("mouseup", stopResize);
        event.preventDefault();
      });
    }
    applyWorkspaceToolsSearchFilter(workspaceToolsSearchQuery);
  
    // Inicializar secciones colapsables para reducir carga cognitiva
    initWorkspaceToolsSectionCollapse(tools);
  }

  window.initWorkspaceToolsDock = initWorkspaceToolsDock;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initWorkspaceToolsDock cargado');
})();

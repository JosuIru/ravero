/**
 * AUTO-MIGRATED: refreshWorkspacePanelControls (Fase 3)
 */
(function() {
  'use strict';

  function refreshWorkspacePanelControls() {
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      const key = panel.dataset.panel;
      const pinBtn = panel.querySelector(".panel-action[data-action='pin']");
      const homeBtn = panel.querySelector(".panel-action[data-action='home']");
      const panelBasicBtn = panel.querySelector(".panel-action[data-action='panel-basic']");
      const minimizeBtn = panel.querySelector(".panel-action[data-action='minimize']");
      const fullscreenBtn = panel.querySelector(".panel-action[data-action='fullscreen']");
      const playBtn = panel.querySelector(".panel-action[data-action='panel-play']");
      const pauseBtn = panel.querySelector(".panel-action[data-action='panel-pause']");
      const slot = getWorkspacePanelPinSlot(key);
      const atInitial = isWorkspacePanelAtInitialPosition(key);
      const hasLocalBasic = state.panelBasic.has(key);
      const effectiveBasic = isWorkspacePanelBasic(key);
      const minimized = state.panelMinimized.has(key);
      const fullscreenOn =
        document.fullscreenElement === panel || panel.classList.contains("panel-fullscreen-fallback");
      const status = (playBtn || pauseBtn) ? getWorkspacePanelPlayState(key) : { canPlay: false, canPause: false, playing: false };
      const idx = state.panelOrder.indexOf(key);
      const panelControlSignature = [
        slot,
        atInitial ? 1 : 0,
        hasLocalBasic ? 1 : 0,
        effectiveBasic ? 1 : 0,
        minimized ? 1 : 0,
        fullscreenOn ? 1 : 0,
        status.canPlay ? 1 : 0,
        status.canPause ? 1 : 0,
        status.playing ? 1 : 0,
        idx,
        state.panelOrder.length,
        state.detailMode,
      ].join("|");
      if (panel.dataset.panelCtlSig === panelControlSignature) return;
      panel.dataset.panelCtlSig = panelControlSignature;
      if (pinBtn) {
        pinBtn.textContent = "P";
        pinBtn.classList.toggle("active", slot !== "none");
        pinBtn.title =
          slot === "none"
            ? tUi("panelPinHint")
            : `${tUi("panelPinnedAt")}: ${slot}. ${tUi("panelPinnedClick")}`;
      }
      if (homeBtn) {
        homeBtn.disabled = atInitial;
        homeBtn.hidden = atInitial;
        if (!atInitial) homeBtn.title = tUi("panelHome");
      }
      if (panelBasicBtn) {
        panelBasicBtn.textContent = "B";
        panelBasicBtn.classList.toggle("active", effectiveBasic);
        if (state.detailMode === "basic") {
          panelBasicBtn.title = hasLocalBasic
            ? "Basico global activo (este panel queda fijado en basico para modo Pro)"
            : "Basico global activo (pulsa para fijar basico local en este panel)";
        } else {
          panelBasicBtn.title = hasLocalBasic ? "Panel en basico local (pulsa para volver a Pro)" : "Panel en Pro (pulsa para basico)";
        }
      }
      if (minimizeBtn) {
        minimizeBtn.textContent = minimized ? "+" : "-";
        minimizeBtn.title = minimized ? tUi("panelExpand") : tUi("panelMinimize");
        minimizeBtn.classList.toggle("active", minimized);
      }
      const mobileHandle = panel.querySelector(".panel-mobile-minimize");
      if (mobileHandle) {
        const minimized = state.panelMinimized.has(key);
        mobileHandle.classList.toggle("active", minimized);
        mobileHandle.title = minimized ? tUi("panelRestore") : tUi("panelMinimize");
      }
      if (fullscreenBtn) {
        panel.classList.toggle("panel-fullscreen", fullscreenOn);
        fullscreenBtn.textContent = fullscreenOn ? "[x]" : "[ ]";
        fullscreenBtn.title = fullscreenOn ? tUi("panelExitFullscreen") : tUi("panelFullscreen");
        fullscreenBtn.classList.toggle("active", fullscreenOn);
      }
      if (playBtn || pauseBtn) {
        if (playBtn) {
          playBtn.textContent = "▶";
          playBtn.title = tUi("panelPlay");
          playBtn.disabled = !status.canPlay;
          playBtn.classList.toggle("active", status.playing);
        }
        if (pauseBtn) {
          pauseBtn.textContent = "⏸";
          pauseBtn.title = tUi("panelPause");
          pauseBtn.disabled = !status.canPause;
          pauseBtn.classList.toggle("active", !status.playing);
        }
      }
      const upBtn = panel.querySelector(".panel-action[data-action='up']");
      const downBtn = panel.querySelector(".panel-action[data-action='down']");
      if (upBtn) upBtn.disabled = idx <= 0;
      if (downBtn) downBtn.disabled = idx < 0 || idx >= state.panelOrder.length - 1;
    });
  }

  window.refreshWorkspacePanelControls = refreshWorkspacePanelControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshWorkspacePanelControls cargado');
})();

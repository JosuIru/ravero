/**
 * AUTO-MIGRATED: updateAutoDjFeedbackPanel (Fase 3)
 */
(function() {
  'use strict';

  function updateAutoDjFeedbackPanel() {
    if (!autoDjFeedbackPanelEl) {
      autoDjFeedbackPanelEl = document.getElementById("autoDjFeedbackPanel");
    }
    if (!autoDjFeedbackPanelEl) return;
    if (!isPanelUiSurfaceVisible("autodj", autoDjFeedbackPanelEl)) return;
    const now = performance.now();
    if (state.playing && (now - autoDjFeedbackLastRenderAt) < 120) return;
    autoDjFeedbackLastRenderAt = now;
  
    const isActive = Boolean(state.autoComposerEnabled && state.playing);
    const currentEnergy = typeof getAutoComposerEnergy01 === "function" ? getAutoComposerEnergy01() : (state.autoComposerEnergy || 0.5);
    const energyPercent = Math.round(currentEnergy * 100);
    const currentBar = typeof arrangementState !== "undefined" ? (arrangementState.currentBar || 0) : 0;
    const signature = [
      isActive ? 1 : 0,
      state.autoComposerGenre || "techno",
      state.autoComposerScale || "",
      energyPercent,
      Math.round(currentEnergy * 1000) / 1000,
      state.autoComposerEnergyBuildActive ? 1 : 0,
      state.autoComposerDropPending ? 1 : 0,
      currentBar,
      state.autoComposerBars || 8,
      state.autoComposerThereminEnabled ? 1 : 0,
      state.autoComposerSawbladeEnabled ? 1 : 0,
    ].join("|");
    if (signature === autoDjFeedbackLastSignature) return;
    autoDjFeedbackLastSignature = signature;
  
    autoDjFeedbackPanelEl.style.opacity = isActive ? "1" : "0.5";
  
    // Actualizar género
    const genreBadgeEl = document.getElementById("autoDjGenreBadge");
    if (genreBadgeEl) {
      const currentGenre = state.autoComposerGenre || "techno";
      genreBadgeEl.textContent = currentGenre;
      genreBadgeEl.dataset.genre = currentGenre;
    }
  
    // Actualizar energía
    const energyBarEl = document.getElementById("autoDjEnergyBar");
    const energyValueEl = document.getElementById("autoDjEnergyValue");
    // Usar transform: scaleX() para evitar reflow (optimización CSS)
    if (energyBarEl) energyBarEl.style.transform = `scaleX(${energyPercent / 100})`;
    if (energyValueEl) energyValueEl.textContent = energyPercent + "%";
  
    // Actualizar momentum (dirección de la energía)
    const momentumArrowEl = document.getElementById("autoDjMomentumArrow");
    if (momentumArrowEl) {
      const energyDelta = currentEnergy - autoDjFeedbackLastEnergy;
      if (energyDelta > 0.02) {
        momentumArrowEl.textContent = "↑";
        momentumArrowEl.className = "momentum-arrow up";
      } else if (energyDelta < -0.02) {
        momentumArrowEl.textContent = "↓";
        momentumArrowEl.className = "momentum-arrow down";
      } else {
        momentumArrowEl.textContent = "→";
        momentumArrowEl.className = "momentum-arrow stable";
      }
    }
    autoDjFeedbackLastEnergy = currentEnergy;
  
    // Actualizar build-up/drop badges
    const buildBadgeEl = document.getElementById("autoDjBuildBadge");
    const dropBadgeEl = document.getElementById("autoDjDropBadge");
    const isBuildActive = Boolean(state.autoComposerEnergyBuildActive);
    const isDropPending = Boolean(state.autoComposerDropPending);
    if (buildBadgeEl) buildBadgeEl.classList.toggle("hidden", !isBuildActive);
    if (dropBadgeEl) dropBadgeEl.classList.toggle("hidden", !isDropPending);
  
    // Actualizar escala
    const scaleBadgeEl = document.getElementById("autoDjScaleBadge");
    if (scaleBadgeEl && typeof diatonicSessionState !== "undefined") {
      const rootNote = diatonicSessionState.rootNote || 0;
      const scaleName = diatonicSessionState.scale || state.autoComposerScale || "minor";
      const noteName = NOTE_NAMES_FEEDBACK[rootNote] || "C";
      const scaleLabel = scaleName === "minor" ? "m" : (scaleName === "major" ? "" : " " + scaleName);
      scaleBadgeEl.textContent = noteName + scaleLabel;
    }
  
    // Actualizar sección actual de la canción
    const sectionBadgeEl = document.getElementById("autoDjSectionBadge");
    if (sectionBadgeEl && typeof getArrangementContextForStep === "function") {
      const arrangementCtx = getArrangementContextForStep(Number(state.playbackStepCounter) || 0);
      const sectionName = arrangementCtx?.section?.name || "Loop";
      const sectionKey = sectionName.toLowerCase().replace(/[^a-z-]/g, "");
      sectionBadgeEl.textContent = sectionName;
      sectionBadgeEl.dataset.section = sectionKey;
      // Mostrar progreso dentro de la sección
      const barInSection = arrangementCtx?.barInSection || 0;
      const sectionBars = arrangementCtx?.section?.bars || 8;
      if (sectionBars > 1) {
        sectionBadgeEl.textContent = `${sectionName} ${barInSection + 1}/${sectionBars}`;
      }
    }
  
    // Actualizar contador de barras
    const barCounterEl = document.getElementById("autoDjBarCounter");
    if (barCounterEl) barCounterEl.textContent = "Bar " + (currentBar + 1);
  
    // Actualizar dots de frase
    const phraseDotsEl = document.getElementById("autoDjPhraseDots");
    if (phraseDotsEl) {
      const phraseBars = state.autoComposerBars || 8;
      const barsInPhrase = currentBar % phraseBars;
      const dots = phraseDotsEl.querySelectorAll(".phrase-dot");
      dots.forEach((dotEl, index) => {
        dotEl.classList.remove("active", "current");
        if (index < barsInPhrase) {
          dotEl.classList.add("active");
        }
        if (index === barsInPhrase) {
          dotEl.classList.add("current");
        }
        // Ocultar dots extra si la frase es más corta
        dotEl.style.display = index < phraseBars ? "" : "none";
      });
    }
  
    // Actualizar iconos de subsistemas
    const thereminIconEl = document.getElementById("autoDjThereminIcon");
    const sawbladeIconEl = document.getElementById("autoDjSawbladeIcon");
    if (thereminIconEl) thereminIconEl.classList.toggle("active", Boolean(state.autoComposerThereminEnabled));
    if (sawbladeIconEl) sawbladeIconEl.classList.toggle("active", Boolean(state.autoComposerSawbladeEnabled));
  }

  window.updateAutoDjFeedbackPanel = updateAutoDjFeedbackPanel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateAutoDjFeedbackPanel cargado');
})();

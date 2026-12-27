/**
 * AUTO-MIGRATED: refreshAutoComposerControlsNow (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutoComposerControlsNow() {
    const c = ensureAutoComposerControlsCache();
    bindAutoDjGenreButtonsOnce();
    rebuildAutoDjGenreSelect(c.simpleGenre, state.autoComposerGenre, true);
    // El select Pro necesita los MODOS de rotación auto/mixed (4º arg): la lógica
    // los detecta por el value de este select y el rebuild los borraba (bug
    // "aleatorio no funciona": asignar 'auto' fallaba en silencio).
    rebuildAutoDjGenreSelect(c.genre, state.autoComposerGenre, false, true);
    if (!refreshAutoComposerControlsNow._proControlsList) {
      refreshAutoComposerControlsNow._proControlsList = document.querySelectorAll('[id="autoDjProControls"]');
    }
    const proControlsList = refreshAutoComposerControlsNow._proControlsList;
    proControlsList.forEach((proControls) => {
      proControls.hidden = Boolean(state.autoDjSimpleMode);
      if (state.autoDjSimpleMode) proControls.setAttribute("hidden", "");
      else proControls.removeAttribute("hidden");
    });
    if (!refreshAutoComposerControlsNow._simpleCardList) {
      refreshAutoComposerControlsNow._simpleCardList = document.querySelectorAll('[id="autoDjSimpleCard"]');
    }
    const simpleCardList = refreshAutoComposerControlsNow._simpleCardList;
    simpleCardList.forEach((simpleCard) => {
      simpleCard.hidden = !state.autoDjSimpleMode;
      if (state.autoDjSimpleMode) simpleCard.removeAttribute("hidden");
      else simpleCard.setAttribute("hidden", "");
    });
    if (c.simpleProToggleBtn) c.simpleProToggleBtn.textContent = state.autoDjSimpleMode ? "⚙ Pro" : "✨ Simple";
    if (c.toolbarModeBtn) {
      c.toolbarModeBtn.textContent = state.autoDjSimpleMode ? "Modo: Simple" : "Modo: Pro";
      c.toolbarModeBtn.classList.toggle("active", !state.autoDjSimpleMode);
    }
    if (c.simplePrompt) {
      const nextPrompt = String(state.autoDjSimplePrompt || "");
      if (c.simplePrompt.value !== nextPrompt) c.simplePrompt.value = nextPrompt;
    }
    if (c.simpleTemplate) {
      c.simpleTemplate.value = normalizeAutoDjSimpleTemplate(state.autoDjSimpleTemplate || "auto");
    }
    if (c.simpleTemplatePro) {
      c.simpleTemplatePro.value = normalizeAutoDjSimpleTemplate(state.autoDjSimpleTemplate || "auto");
    }
    // Con el nombre a la vista (taller/sueño/órbita viven como su tronco + bandera): si no, el compacto volvía a
    // enseñar «industrial» o «ingravidez» nada más elegir el virtual.
    const generoDelCompacto = (typeof window.generoALaVista === 'function') ? window.generoALaVista(state.autoComposerGenre) : state.autoComposerGenre;
    if (c.simpleGenre) c.simpleGenre.value = Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, generoDelCompacto)
      ? generoDelCompacto
      : "mixed";
    if (c.simpleBars) c.simpleBars.value = String(normalizeAutoDjSimpleBars(state.autoDjSimpleBars));
    if (c.simpleBpm) {
      const bpmText = String(Math.round(clamp(Number(state.bpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200))));
      if (c.simpleBpm.value !== bpmText) c.simpleBpm.value = bpmText;
    }
  
    // === SINCRONIZAR PANEL UNIFICADO ===
    const unifiedGenre = document.getElementById("autoDjGenreUnified");
    if (unifiedGenre) {
      // Sueño/órbita viven como 'ingravidez'+flag y fusión como su base: generoALaVista es el dueño del nombre.
      const currentGenre = ((typeof window.generoALaVista === 'function')
        ? window.generoALaVista(state.autoComposerGenre) : state.autoComposerGenre) || "auto";
      // Mapear el género actual al valor del selector
      const genreValue = window.JamSession?.dirige?.() ? "jam" : currentGenre === "mixed" ? "mixed" :
                         (currentGenre === "sueno" || currentGenre === "orbita" || currentGenre === "taller" || currentGenre === "asia" || currentGenre === "dub"
                           || Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, currentGenre)) ? currentGenre : "auto";
      if (unifiedGenre.value !== genreValue) unifiedGenre.value = genreValue;
    }
    const unifiedEnergy = document.getElementById("autoDjEnergyUnified");
    const unifiedEnergyValue = document.getElementById("autoDjEnergyUnifiedValue");
    if (unifiedEnergy) {
      const energyPercent = Math.round((state.autoComposerIntensity || 0.5) * 100);
      if (Number(unifiedEnergy.value) !== energyPercent) unifiedEnergy.value = energyPercent;
      if (unifiedEnergyValue) unifiedEnergyValue.textContent = `${energyPercent}%`;
    }
    const unifiedBpm = document.getElementById("autoDjBpmUnified");
    if (unifiedBpm) {
      const bpm = Math.round(state.bpm || 120);
      if (Number(unifiedBpm.value) !== bpm) unifiedBpm.value = bpm;
    }
    const unifiedBars = document.getElementById("autoDjBarsUnified");
    if (unifiedBars) {
      const bars = state.autoComposerBars || 8;
      if (Number(unifiedBars.value) !== bars) unifiedBars.value = bars;
    }
    const unifiedVariation = document.getElementById("autoDjVariationUnified");
    if (unifiedVariation) {
      const variation = Math.round((state.autoComposerVariationRate || 0.45) * 100);
      if (Number(unifiedVariation.value) !== variation) unifiedVariation.value = variation;
    }
    const unifiedSecondary = document.getElementById("autoDjSecondaryGenreUnified");
    if (unifiedSecondary) {
      // El nombre que eligió el oyente («taller»), no el tronco que miran las tablas.
      const secondary = window.SegundoGenero ? window.SegundoGenero.aLaVista(state) : (state.autoComposerSecondaryGenre || "none");
      if (unifiedSecondary.value !== secondary) unifiedSecondary.value = secondary;
    }
    // Sincronizar toggles del panel Pro unificado
    const autoDjAutoInstBtn = document.getElementById("autoDjAutoInstrumentBtn");
    if (autoDjAutoInstBtn) autoDjAutoInstBtn.classList.toggle("active", state.autoComposerAutoInstrumentEnabled !== false);
    const autoDjEvolBtn = document.getElementById("autoDjEvolutionBtn");
    if (autoDjEvolBtn) autoDjEvolBtn.classList.toggle("active", state.autoComposerEvolveEnabled);
    const autoDjTherBtn = document.getElementById("autoDjThereminBtn");
    if (autoDjTherBtn) autoDjTherBtn.classList.toggle("active", state.autoComposerThereminEnabled);
    const autoDjSawBtn = document.getElementById("autoDjSawbladeBtn");
    if (autoDjSawBtn) autoDjSawBtn.classList.toggle("active", state.autoComposerSawbladeEnabled);
  
    if (!refreshAutoComposerControlsNow._autoDjPanels) {
      refreshAutoComposerControlsNow._autoDjPanels = document.querySelectorAll('.workspace-panel[data-panel="autodj"], .auto-dj-lab[data-panel="autodj"]');
    }
    refreshAutoComposerControlsNow._autoDjPanels.forEach((panel) => {
      panel.classList.toggle("simple-mode", Boolean(state.autoDjSimpleMode));
    });
    if (c.toggle) {
      c.toggle.textContent = state.autoComposerEnabled ? "Auto DJ activo" : "Auto DJ inactivo";
      c.toggle.classList.toggle("active", state.autoComposerEnabled);
    }
    if (c.songwriterToggle) {
      const on = state.autoComposerSongwriterMode !== false;
      c.songwriterToggle.textContent = on ? "Compositor continuo activo" : "Compositor continuo inactivo";
      c.songwriterToggle.classList.toggle("active", on);
    }
    if (c.instrumentToggle) {
      c.instrumentToggle.textContent = state.autoComposerInstrumentEnabled ? "Auto instrumento activo" : "Auto instrumento inactivo";
      c.instrumentToggle.classList.toggle("active", state.autoComposerInstrumentEnabled);
    }
    if (c.instrumentGuardToggle) {
      c.instrumentGuardToggle.textContent = state.autoComposerInstrumentGuardEnabled ? "Protección inst activa" : "Protección inst inactiva";
      c.instrumentGuardToggle.classList.toggle("active", state.autoComposerInstrumentGuardEnabled);
    }
    if (c.thereminToggle) {
      c.thereminToggle.textContent = state.autoComposerThereminEnabled ? "Auto Theremin activo" : "Auto Theremin inactivo";
      c.thereminToggle.classList.toggle("active", state.autoComposerThereminEnabled);
    }
    if (c.sawbladeToggle) {
      c.sawbladeToggle.textContent = state.autoComposerSawbladeEnabled ? "Auto sierra activa" : "Auto sierra inactiva";
      c.sawbladeToggle.classList.toggle("active", state.autoComposerSawbladeEnabled);
    }
    if (c.tempoLockToggle) {
      c.tempoLockToggle.textContent = state.autoComposerTempoLockEnabled ? "Bloqueo BPM activo" : "Bloqueo BPM inactivo";
      c.tempoLockToggle.classList.toggle("active", state.autoComposerTempoLockEnabled);
    }
    if (c.mobileBpmHoldToggle) {
      c.mobileBpmHoldToggle.textContent = state.autoComposerMobileBpmHoldEnabled ? "Bloqueo BPM móvil activo" : "Bloqueo BPM móvil inactivo";
      c.mobileBpmHoldToggle.classList.toggle("active", state.autoComposerMobileBpmHoldEnabled);
    }
    if (c.transitionToggle) {
      c.transitionToggle.textContent = state.autoComposerTransitionFxEnabled ? "FX transición activa" : "FX transición inactiva";
      c.transitionToggle.classList.toggle("active", state.autoComposerTransitionFxEnabled);
    }
    if (c.stableSoundToggle) {
      c.stableSoundToggle.textContent = state.autoComposerStableSoundLock ? "Sonido estable activo" : "Sonido estable inactivo";
      c.stableSoundToggle.classList.toggle("active", state.autoComposerStableSoundLock);
    }
    if (c.liveSetToggle) {
      c.liveSetToggle.textContent = state.autoComposerLiveSetMode ? "Set en vivo activo" : "Set en vivo inactivo";
      c.liveSetToggle.classList.toggle("active", state.autoComposerLiveSetMode);
    }
    if (c.ultraStableToggle) {
      c.ultraStableToggle.textContent = state.autoComposerUltraStableMode ? "Ultra estable activo" : "Ultra estable inactivo";
      c.ultraStableToggle.classList.toggle("active", state.autoComposerUltraStableMode);
    }
    if (c.concertToggle) {
      c.concertToggle.textContent = state.autoComposerConcertMode ? "Concierto activo" : "Concierto inactivo";
      c.concertToggle.classList.toggle("active", state.autoComposerConcertMode);
    }
    if (c.ceremonyToggle) {
      c.ceremonyToggle.textContent = state.autoComposerCeremonyMode ? "Ceremonia activa" : "Ceremonia inactiva";
      c.ceremonyToggle.classList.toggle("active", state.autoComposerCeremonyMode);
    }
    if (c.ritualDriftToggle) {
      c.ritualDriftToggle.textContent = state.autoComposerRitualDriftMode ? "Deriva ritual activa" : "Deriva ritual inactiva";
      c.ritualDriftToggle.classList.toggle("active", state.autoComposerRitualDriftMode);
    }
    if (c.infiniteMelodyToggle) {
      c.infiniteMelodyToggle.textContent = state.autoComposerInfiniteMelodyMode ? "Melodia Infinita On" : "Melodia Infinita Off";
      c.infiniteMelodyToggle.classList.toggle("active", state.autoComposerInfiniteMelodyMode);
    }
    if (c.progBuildToggle) {
      c.progBuildToggle.textContent = state.autoComposerProgBuildMode ? "Subidón prog activo" : "Subidón prog inactivo";
      c.progBuildToggle.classList.toggle("active", state.autoComposerProgBuildMode);
    }
    if (c.progBuildIntensity) {
      c.progBuildIntensity.value = ["soft", "club", "hard"].includes(state.autoComposerProgBuildIntensity)
        ? state.autoComposerProgBuildIntensity
        : "club";
      c.progBuildIntensity.disabled = !state.autoComposerProgBuildMode;
    }
    if (c.behaviorMode) {
      c.behaviorMode.value = AUTO_DJ_BEHAVIOR_MODES.has(state.autoComposerBehaviorMode)
        ? state.autoComposerBehaviorMode
        : "club";
    }
    if (c.maintenanceMode) {
      c.maintenanceMode.value = AUTO_DJ_MAINTENANCE_MODES.has(state.autoComposerMaintenanceMode)
        ? state.autoComposerMaintenanceMode
        : "soft";
    }
    if (c.warmupCycles) {
      const warmup = AUTO_DJ_STARTUP_WARMUP_ALLOWED.has(Number(state.autoComposerWarmupCycles))
        ? Number(state.autoComposerWarmupCycles)
        : AUTO_DJ_STARTUP_WARMUP_CYCLES;
      c.warmupCycles.value = String(warmup);
    }
    if (c.maintenancePulseToggle) {
      c.maintenancePulseToggle.textContent = state.autoComposerMaintenancePulseEnabled ? "Pulso de estado activo" : "Pulso de estado inactivo";
      c.maintenancePulseToggle.classList.toggle("active", state.autoComposerMaintenancePulseEnabled);
    }
    if (c.softClipToggle) {
      c.softClipToggle.textContent = state.autoComposerSoftClipEnabled ? "Soft clip activo" : "Soft clip inactivo";
      c.softClipToggle.classList.toggle("active", state.autoComposerSoftClipEnabled);
    }
    if (c.softClipAmount) {
      c.softClipAmount.value = String(clamp((Number.isFinite(Number(state.autoComposerSoftClipAmount)) ? Number(state.autoComposerSoftClipAmount) : 0.58), 0, 1));
      c.softClipAmount.disabled = !state.autoComposerSoftClipEnabled;
    }
    // Fusión elegida a mano suena como la BASE de su cruce (director-de-fusion.js): el selector debe
    // seguir diciendo «fusion», o al repintarse salta a la base y parece que no se puede elegir.
    // Y lo mismo con sueño/órbita (10-29): viven como ingravidez+flag y el selector decía «Ingravidez».
    // Y la jam session: el motor toca el género del músico de turno, el selector sigue diciendo «jam».
    if (c.genre) c.genre.value = window.JamSession?.dirige?.() ? 'jam' : ((typeof window.generoALaVista === 'function')
      ? window.generoALaVista(state.autoComposerGenre) : state.autoComposerGenre);
    if (c.songForm) {
      c.songForm.value = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm)
        ? state.autoComposerSongForm
        : "auto";
    }
    if (c.songLength) {
      const songLength = normalizeAutoComposerSongLengthBars(state.autoComposerSongLengthBars);
      c.songLength.value = String(songLength);
    }
    if (c.songFormCycleBtn) {
      const form = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto";
      c.songFormCycleBtn.textContent = `Estructura: ${getAutoComposerSongFormLabel(form)}`;
    }
    if (c.setWarmupBtn) c.setWarmupBtn.classList.toggle("active", state.autoComposerSongForm === "warmup-set");
    if (c.setPrimeBtn) c.setPrimeBtn.classList.toggle("active", state.autoComposerSongForm === "prime-time-set");
    if (c.setClosingBtn) c.setClosingBtn.classList.toggle("active", state.autoComposerSongForm === "closing-set");
    if (c.setAutoBtn) c.setAutoBtn.classList.remove("active");
    if (c.setAutoMode) c.setAutoMode.value = normalizeAutoDjSetAutoMode(state.autoDjSetAutoMode);
    if (c.intensity) c.intensity.value = String(state.autoComposerIntensity);
    const energyValue = clamp(Number(state.autoComposerEnergy) || 0.58, 0, 1);
    if (c.energy) c.energy.value = String(energyValue);
    if (c.energyCalmBtn) c.energyCalmBtn.classList.toggle("active", energyValue <= 0.4);
    if (c.energyGrooveBtn) c.energyGrooveBtn.classList.toggle("active", energyValue > 0.4 && energyValue < 0.8);
    if (c.energyPeakBtn) c.energyPeakBtn.classList.toggle("active", energyValue >= 0.8);
    if (c.energyBuildBtn) {
      const barsLeft = Math.max(0, Number(state.autoComposerEnergyBuildBarsLeft) || 0);
      c.energyBuildBtn.classList.toggle("active", Boolean(state.autoComposerEnergyBuildActive));
      c.energyBuildBtn.textContent = state.autoComposerEnergyBuildActive ? `Build ${barsLeft}b` : "Build";
    }
    if (c.stability) c.stability.value = String(state.autoComposerStability);
    if (c.drummerFeel) c.drummerFeel.value = String(clamp(Number(state.autoComposerDrummerFeel) || 0.62, 0, 1));
    if (c.drummerStyle) c.drummerStyle.value = getAutoComposerDrummerStyle(state.autoComposerDrummerStyle);
    if (c.genreFidelity) c.genreFidelity.value = normalizeAutoDjGenreFidelity(state.autoComposerGenreFidelity);
    if (c.tempoRps) c.tempoRps.value = String(state.autoComposerTempoRps);
    if (c.tempoLockBpm) {
      c.tempoLockBpm.value = String(Math.round(clamp(Number(state.autoComposerTempoLockBpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200))));
      c.tempoLockBpm.disabled = !state.autoComposerTempoLockEnabled;
    }
    if (c.tempoLockBpmNumber) {
      c.tempoLockBpmNumber.value = String(Math.round(clamp(Number(state.autoComposerTempoLockBpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200))));
      c.tempoLockBpmNumber.disabled = !state.autoComposerTempoLockEnabled;
    }
    refreshAutoComposerTempoLockReadout();
    if (c.toneAmount) c.toneAmount.value = String(state.autoComposerToneAmount);
    if (c.melody) c.melody.value = String(state.autoComposerMelody);
    if (c.melodyNovelty) c.melodyNovelty.value = String(clamp(Number(state.autoComposerMelodyNovelty) || 0.42, 0, 1));
    if (c.hookAmount) {
      c.hookAmount.value = String(clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1));
      c.hookAmount.disabled = Boolean(state.autoComposerEnabled);
      c.hookAmount.title = state.autoComposerEnabled
        ? "Auto DJ controla Hook Amount automáticamente"
        : "Ajuste manual de Hook Amount";
    }
    if (c.riffIntensityToggle) {
      const level = normalizeAutoDjRiffIntensity(state.autoComposerRiffIntensity);
      c.riffIntensityToggle.textContent = `Riff ${getAutoDjRiffIntensityLabel(level)}`;
      c.riffIntensityToggle.classList.toggle("active", level !== "soft");
      c.riffIntensityToggle.setAttribute("aria-label", `Intensidad de riff: ${getAutoDjRiffIntensityLabel(level)}`);
    }
    if (c.melodyScale) c.melodyScale.value = state.autoComposerScale;
    if (c.melodyScale) c.melodyScale.disabled = state.autoComposerCeremonyMode;
    if (c.melodyRange) c.melodyRange.value = String(state.autoComposerMelodyRange);
    if (c.bars) c.bars.value = String(state.autoComposerBars);
    if (c.livePhraseBars) c.livePhraseBars.value = String(state.autoComposerLivePhraseBars);
    if (c.ceremonyBars) c.ceremonyBars.value = String(state.autoComposerCeremonyBars);
    if (c.ritualDriftDepth) c.ritualDriftDepth.value = String(clamp(Number(state.autoComposerRitualDriftDepth) || 0.38, 0, 1));
    refreshAutoDjMaintenanceBadge();
    refreshAutoDjDiagnosticsUi();
    refreshAutoComposerStatus();
    refreshAutoDjHeaderButton();
  }

  // Versión con RAF que coalesce múltiples llamadas (lote 75, migrada del monolito).
  // Throttle de 120 ms: si llega una llamada demasiado pronto, la difiere con un
  // setTimeout que luego encadena el requestAnimationFrame. autoComposerControlsRafId
  // es un `let` global declarado en app.js; la escritura cruzada desde este IIFE
  // funciona por el entorno léxico global compartido entre scripts del documento.
  function refreshAutoComposerControls() {
    const now = performance.now();
    const minIntervalMs = 120;
    if (autoComposerControlsRafId) return;
    if (!refreshAutoComposerControls._lastRunAt) refreshAutoComposerControls._lastRunAt = 0;
    if (!refreshAutoComposerControls._timeoutId) refreshAutoComposerControls._timeoutId = 0;

    const elapsed = now - refreshAutoComposerControls._lastRunAt;
    const runRefresh = () => {
      autoComposerControlsRafId = 0;
      refreshAutoComposerControls._timeoutId = 0;
      refreshAutoComposerControls._lastRunAt = performance.now();
      refreshAutoComposerControlsNow();
    };

    if (elapsed < minIntervalMs) {
      if (refreshAutoComposerControls._timeoutId) return;
      refreshAutoComposerControls._timeoutId = window.setTimeout(() => {
        autoComposerControlsRafId = requestAnimationFrame(runRefresh);
      }, Math.max(16, Math.round(minIntervalMs - elapsed)));
      return;
    }

    autoComposerControlsRafId = requestAnimationFrame(runRefresh);
  }

  window.refreshAutoComposerControlsNow = refreshAutoComposerControlsNow;
  window.refreshAutoComposerControls = refreshAutoComposerControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutoComposerControlsNow cargado');
})();

/**
 * AutoDJ Toggles - Extraido de autodj-controls.js
 *
 * Setup de todos los listeners de botones toggle del panel AutoComposer/AutoDJ:
 * on/off del composer, songwriter, instrument, theremin, sawblade, tempo lock,
 * live set, ultra stable, concert, ceremony, ritual drift, long/infinite melody,
 * prog build, drop now, maintenance pulse, soft clip, evolve, debug, mood, etc.
 *
 * La funcion recibe registerListener como parametro para mantener el registry
 * centralizado en autodj-controls.js (cleanup automatico).
 */
(function () {
  "use strict";

  // Rota la intensidad de riff del Auto DJ (soft→medium→hard→soft) y refresca UI. [lote 127]
  // Deps globales (runtime): normalizeAutoDjRiffIntensity, getAutoDjRiffIntensityLabel,
  // refreshAutoComposerControls (src/), refreshAutoComposerStatus (src/), state, y la const
  // top-level de app.js AUTO_DJ_RIFF_INTENSITY_LEVELS (vía global lexical scope).
  function cycleAutoDjRiffIntensity() {
    const current = normalizeAutoDjRiffIntensity(state.autoComposerRiffIntensity);
    const idx = AUTO_DJ_RIFF_INTENSITY_LEVELS.indexOf(current);
    const next = AUTO_DJ_RIFF_INTENSITY_LEVELS[(idx + 1) % AUTO_DJ_RIFF_INTENSITY_LEVELS.length];
    state.autoComposerRiffIntensity = next;
    refreshAutoComposerControls();
    refreshAutoComposerStatus(`riff ${getAutoDjRiffIntensityLabel(next).toLowerCase()}`);
  }
  window.cycleAutoDjRiffIntensity = cycleAutoDjRiffIntensity;

  function setupAutoDjComposerToggles(registerListener) {
    if (typeof registerListener !== "function") return;

    registerListener("autoComposerToggleBtn", "click", () => {
      if (typeof state !== "undefined" && typeof setAutoComposerEnabled === "function") {
        setAutoComposerEnabled(!state.autoComposerEnabled);
        if (typeof refreshAutoComposerStatus === "function") {
          refreshAutoComposerStatus(state.autoComposerEnabled ? "activo" : "inactivo");
        }
      }
    });

    registerListener("autoComposerSongwriterBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerSongwriterMode = !(state.autoComposerSongwriterMode !== false);
      if (state.autoComposerSongwriterMode !== false && typeof arrangementState !== "undefined" && arrangementState?.loopEnabled) {
        if (typeof setArrangementLoop === "function") {
          setArrangementLoop(arrangementState.loopStart, arrangementState.loopEnd, false);
        }
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(state.autoComposerSongwriterMode !== false ? "songwriter on" : "songwriter off");
      }
    });

    registerListener("autoComposerInstrumentBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerInstrumentEnabled = !state.autoComposerInstrumentEnabled;
        if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      }
    });

    registerListener("autoComposerInstrumentGuardBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerInstrumentGuardEnabled = !state.autoComposerInstrumentGuardEnabled;
        if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
        if (typeof refreshAutoComposerStatus === "function") {
          refreshAutoComposerStatus(state.autoComposerInstrumentGuardEnabled ? "inst guard on" : "inst guard off");
        }
      }
    });

    registerListener("autoComposerThereminBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerThereminEnabled = !state.autoComposerThereminEnabled;
      if (!state.autoComposerThereminEnabled && state.autoComposerThereminOwned && typeof thereminState !== "undefined" && thereminState.active) {
        document.getElementById("thereminToggle")?.click();
        state.autoComposerThereminOwned = false;
        state.autoComposerThereminBarsLeft = 0;
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
    });

    registerListener("autoComposerSawbladeBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerSawbladeEnabled = !state.autoComposerSawbladeEnabled;
      if (!state.autoComposerSawbladeEnabled && state.autoComposerSawbladeOwned && typeof sawBladeState !== "undefined" && sawBladeState.active) {
        document.getElementById("sawbladeToggle")?.click();
        state.autoComposerSawbladeOwned = false;
        state.autoComposerSawbladeBarsLeft = 0;
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
    });

    registerListener("autoComposerTempoLockBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerTempoLockEnabled = !state.autoComposerTempoLockEnabled;
      if (state.autoComposerTempoLockEnabled) {
        const lockInput = document.getElementById("autoComposerTempoLockBpm");
        const requested = Number(lockInput?.value);
        const fallback = Number(state.autoComposerTempoLockBpm) || Number(state.bpm) || 120;
        if (typeof setAutoComposerTempoLockBpm === "function") {
          setAutoComposerTempoLockBpm(Number.isFinite(requested) ? requested : fallback, true);
        }
      } else {
        state.autoComposerTempoRampActive = false;
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
    });

    registerListener("autoComposerMobileBpmHoldBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerMobileBpmHoldEnabled = !state.autoComposerMobileBpmHoldEnabled;
      if (!state.autoComposerMobileBpmHoldEnabled && typeof autoComposerMobileBpmLockBars !== "undefined") {
        autoComposerMobileBpmLockBars = 0;
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(state.autoComposerMobileBpmHoldEnabled ? "bpm hold móvil on" : "bpm hold móvil off");
      }
    });

    registerListener("autoComposerTransitionBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerTransitionFxEnabled = !state.autoComposerTransitionFxEnabled;
        if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      }
    });

    registerListener("autoComposerStableSoundBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerStableSoundLock = !state.autoComposerStableSoundLock;
        if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
        if (typeof refreshAutoComposerStatus === "function") {
          refreshAutoComposerStatus(state.autoComposerStableSoundLock ? "sonido estable on" : "sonido estable off");
        }
      }
    });

    registerListener("autoComposerLiveSetBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerLiveSetMode = !state.autoComposerLiveSetMode;
        state.autoComposerCycleCounter = 0;
        if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      }
    });

    registerListener("autoComposerUltraStableBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerUltraStableMode = !state.autoComposerUltraStableMode;
      if (state.autoComposerUltraStableMode) {
        state.autoComposerLiveSetMode = true;
        if (state.autoComposerLivePhraseBars < 16) state.autoComposerLivePhraseBars = 16;
        if (state.autoComposerBars < 4) state.autoComposerBars = 4;
        state.autoComposerStability = Math.max(state.autoComposerStability, 0.88);
        state.autoComposerTempoRps = Math.min(state.autoComposerTempoRps, 0.8);
        state.autoComposerBarsSinceStyleChange = 32;
      } else {
        state.autoComposerBarsSinceStyleChange = 0;
      }
      state.autoComposerCycleCounter = 0;
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
    });

    registerListener("autoComposerConcertBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerConcertMode = !state.autoComposerConcertMode;
      if (state.autoComposerConcertMode) {
        state.autoComposerLiveSetMode = true;
        if (state.autoComposerLivePhraseBars < 16) state.autoComposerLivePhraseBars = 16;
      }
      state.autoComposerBarsSinceInstrumentChange = state.autoComposerConcertMode ? state.autoComposerLivePhraseBars : 0;
      state.autoComposerCycleCounter = 0;
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
    });

    registerListener("autoComposerCeremonyBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerCeremonyMode = !state.autoComposerCeremonyMode;
      if (state.autoComposerCeremonyMode) {
        state.autoComposerLiveSetMode = true;
        state.autoComposerConcertMode = true;
        state.autoComposerUltraStableMode = true;
        if (state.autoComposerLivePhraseBars < 32) state.autoComposerLivePhraseBars = 32;
        state.autoComposerCeremonyLockedScale = state.autoComposerScale;
        state.autoComposerBarsSinceRootChange = 0;
      }
      state.autoComposerCycleCounter = 0;
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
    });

    registerListener("autoComposerRitualDriftBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerRitualDriftMode = !state.autoComposerRitualDriftMode;
      if (state.autoComposerRitualDriftMode) {
        if (!state.autoComposerCeremonyMode) {
          state.autoComposerCeremonyMode = true;
          state.autoComposerLiveSetMode = true;
          state.autoComposerConcertMode = true;
          if (state.autoComposerLivePhraseBars < 32) state.autoComposerLivePhraseBars = 32;
        }
        if (typeof captureAutoComposerRitualBaseline === "function") {
          captureAutoComposerRitualBaseline();
        }
        state.autoComposerRitualDriftPhase = 0;
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
    });

    registerListener("autoComposerRitualResetBtn", "click", () => {
      if (typeof resetAutoComposerRitualDriftToBaseline === "function") {
        resetAutoComposerRitualDriftToBaseline();
      }
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus("ritual drift reset");
      }
    });

    registerListener("autoComposerLongMelodyBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerBars = Math.max(8, state.autoComposerBars);
      state.autoComposerLivePhraseBars = Math.max(32, state.autoComposerLivePhraseBars);
      state.autoComposerMelodyRange = Math.max(14, state.autoComposerMelodyRange);
      state.autoComposerStability = Math.max(0.8, state.autoComposerStability);
      state.autoComposerBarCounter = 0;
      state.autoComposerCycleCounter = 0;
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus("melodia larga activada");
      }
    });

    registerListener("autoComposerInfiniteMelodyBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerInfiniteMelodyMode = !state.autoComposerInfiniteMelodyMode;
      if (state.autoComposerInfiniteMelodyMode) {
        state.autoComposerLiveSetMode = true;
        state.autoComposerLivePhraseBars = Math.max(64, state.autoComposerLivePhraseBars);
        state.autoComposerBars = Math.max(8, state.autoComposerBars);
        state.autoComposerStability = Math.max(0.85, state.autoComposerStability);
        state.autoComposerBarsSinceStyleChange = 0;
      }
      state.autoComposerBarCounter = 0;
      state.autoComposerCycleCounter = 0;
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(state.autoComposerInfiniteMelodyMode ? "melodia infinita on" : "melodia infinita off");
      }
    });

    registerListener("autoComposerProgBuildBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerProgBuildMode = !state.autoComposerProgBuildMode;
        if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
        if (typeof refreshAutoComposerStatus === "function") {
          refreshAutoComposerStatus(state.autoComposerProgBuildMode ? "subidón prog activo" : "subidón prog inactivo");
        }
      }
    });

    registerListener("autoComposerDropNowBtn", "click", () => {
      if (typeof triggerAutoComposerDropNow === "function") {
        triggerAutoComposerDropNow();
      }
    });

    registerListener("autoComposerMaintPulseBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerMaintenancePulseEnabled = !state.autoComposerMaintenancePulseEnabled;
        if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
        if (typeof refreshAutoComposerStatus === "function") {
          refreshAutoComposerStatus(state.autoComposerMaintenancePulseEnabled ? "anim badge on" : "anim badge off");
        }
      }
    });

    registerListener("autoComposerSoftClipBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerSoftClipEnabled = !state.autoComposerSoftClipEnabled;
        if (typeof applyAutoDjSoftClipSettings === "function") applyAutoDjSoftClipSettings();
        if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
        if (typeof refreshAutoComposerStatus === "function") {
          refreshAutoComposerStatus(state.autoComposerSoftClipEnabled ? "soft clip auto dj on" : "soft clip auto dj off");
        }
      }
    });

    registerListener("autoComposerEvolveBtn", "click", () => {
      if (typeof state === "undefined") return;
      state.autoComposerEvolveEnabled = !state.autoComposerEvolveEnabled;
      const evolveBtn = document.getElementById("autoComposerEvolveBtn");
      if (evolveBtn) {
        evolveBtn.textContent = state.autoComposerEvolveEnabled ? "🧬 Evolución ON" : "🧬 Evolución OFF";
        evolveBtn.classList.toggle("active", state.autoComposerEvolveEnabled);
      }
      if (typeof showToast === "function") {
        showToast(state.autoComposerEvolveEnabled ? "🧬 Evolución automática ACTIVADA" : "🧬 Evolución automática desactivada", { severity: "info", duration: 2000 });
      }
    });

    registerListener("autoComposerDebugToggleBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerDebugEnabled = !state.autoComposerDebugEnabled;
        if (typeof refreshAutoComposerDebugPanel === "function") refreshAutoComposerDebugPanel();
      }
    });

    registerListener("autoComposerDebugClearBtn", "click", () => {
      if (typeof state !== "undefined") {
        state.autoComposerDebugLog = [];
        if (typeof refreshAutoComposerDebugPanel === "function") refreshAutoComposerDebugPanel();
      }
    });

    registerListener("autoComposerRiffIntensityBtn", "click", () => {
      if (typeof cycleAutoDjRiffIntensity === "function") {
        cycleAutoDjRiffIntensity();
      }
    });

    registerListener("autoComposerMoodResetBtn", "click", () => {
      if (typeof resetAutoComposerMood === "function") resetAutoComposerMood();
      if (typeof applyAutoComposerMoodImmediate === "function") applyAutoComposerMoodImmediate();
      if (typeof refreshAutoComposerMoodControls === "function") refreshAutoComposerMoodControls();
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus("mood reset");
    });

    registerListener("autoComposerMoodRandomBtn", "click", () => {
      if (typeof randomizeAutoComposerMood === "function") randomizeAutoComposerMood();
      if (typeof applyAutoComposerMoodImmediate === "function") applyAutoComposerMoodImmediate();
      if (typeof refreshAutoComposerMoodControls === "function") refreshAutoComposerMoodControls();
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus("mood aleatorio");
    });

    registerListener("autoDjProfilerResetBtn", "click", () => {
      if (typeof resetAutoDjProfiler === "function") {
        resetAutoDjProfiler();
      }
    });
  }

  window.setupAutoDjComposerToggles = setupAutoDjComposerToggles;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[AutoDjToggles] Modulo cargado');
  }
})();

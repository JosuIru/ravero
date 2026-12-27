/**
 * AUTO-MIGRATED: applyAutoDjSetPhasePreset (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjSetPhasePreset(phase) {
    const presetMap = {
      warmup: {
        label: "Warmup",
        songForm: "warmup-set",
        genrePool: ["ambient", "lofi", "house", "synthwave"],
        behaviorMode: "smooth",
        energy: 0.32,
        intensity: 0.38,
        stability: 0.86,
        tempoRps: 0.7,
        riff: "soft",
      },
      prime: {
        label: "Prime Time",
        songForm: "prime-time-set",
        genrePool: ["hardtechno", "techno", "trance", "goa", "drumandbass"],
        behaviorMode: "aggressive",
        energy: 0.86,
        intensity: 0.82,
        stability: 0.58,
        tempoRps: 2.2,
        riff: "hard",
      },
      closing: {
        label: "Closing",
        songForm: "closing-set",
        genrePool: ["synthwave", "ambient", "house", "reggae"],
        behaviorMode: "smooth",
        energy: 0.48,
        intensity: 0.52,
        stability: 0.8,
        tempoRps: 1.0,
        riff: "medium",
      },
    };
    const key = String(phase || "").toLowerCase();
    const preset = presetMap[key];
    if (!preset) return false;
  
    const normalizedPool = Array.isArray(preset.genrePool)
      ? preset.genrePool.filter((genre) => Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, genre))
      : [];
    const currentGenre = String(state.autoComposerGenre || "mixed");
    const keepCurrentGenre = normalizedPool.includes(currentGenre);
    const nextGenre = keepCurrentGenre
      ? currentGenre
      : (normalizedPool[Math.floor(Math.random() * normalizedPool.length)] || currentGenre);   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): género de la fase que elige el oyente: sorteo de sesión
    state.autoComposerEnergyBuildActive = false;
    state.autoComposerEnergyBuildBarsLeft = 0;
    state.autoComposerEnergyBuildBarsTotal = 0;
    state.autoComposerBehaviorMode = AUTO_DJ_BEHAVIOR_MODES.has(preset.behaviorMode) ? preset.behaviorMode : "club";
    state.autoComposerSongForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(preset.songForm) ? preset.songForm : "auto";
    state.__songFormOrigen = 'preset ' + String(phase || '');
    state.autoComposerLiveSetMode = true;
    state.autoComposerEnergy = clamp(Number(preset.energy), 0, 1);
    state.autoComposerIntensity = clamp(Number(preset.intensity), 0, 1);
    state.autoComposerStability = clamp(Number(preset.stability), 0, 1);
    state.autoComposerTempoRps = clamp(Number(preset.tempoRps), 0.1, 8);
    state.autoComposerRiffIntensity = normalizeAutoDjRiffIntensity(preset.riff);
    state.autoComposerBarCounter = 0;
    state.autoComposerCycleCounter = 0;
    window.autoComposerLastSongCycleIndex = 0; // Reset del índice de ciclo de canción
    state.autoComposerPhraseBarsLeft = 0;
    state.autoComposerPendingGenre = null;
    // Setter canónico en modo system: cambia el género SIN lock (la rotación
    // del preset de fase sigue libre) y aplica timbres con transición suave.
    window.setAutoComposerGenre(nextGenre, { mode: "system", lock: false, apply: "smooth" });
    applyAutoComposerGenreInstrumentHint(state.autoComposerGenre);
    // Configurar arpegiador según el nuevo género
    if (typeof configureArpeggiatorForGenre === "function") {
      configureArpeggiatorForGenre(nextGenre);
    }
    refreshAutoComposerControls();
    refreshAutoComposerStatus(`set ${preset.label.toLowerCase()} · ${state.autoComposerGenre} · ${getAutoComposerSongFormLabel(state.autoComposerSongForm)}`);
    showToast(`Set ${preset.label}: ${state.autoComposerGenre} · ${getAutoComposerSongFormLabel(state.autoComposerSongForm)}`, {
      severity: "success",
      duration: 1800,
      key: `set-phase:${key}`,
    });
    return true;
  }

  window.applyAutoDjSetPhasePreset = applyAutoDjSetPhasePreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjSetPhasePreset cargado');
})();

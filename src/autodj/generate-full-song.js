/**
 * AUTO-MIGRATED: generateFullSongWithStructure (Fase 3)
 */
(function() {
  'use strict';

  function generateFullSongWithStructure() {
    // Obtener género y BPM desde la UI
    const genreSelect = document.getElementById("autoDjSimpleGenre");
    const bpmInput = document.getElementById("autoDjSimpleBpm");
    const barsInput = document.getElementById("autoDjSimpleBars");
    const templateInput = document.getElementById("autoDjSimpleTemplate");
    const promptInput = document.getElementById("autoDjSimplePrompt");
  
    const selectedGenre = String(genreSelect?.value || state.autoComposerGenre || "techno");
    const selectedBpm = Number(bpmInput?.value) || getAutoDjSimpleGenreDefaultBpm(selectedGenre);
    const selectedBars = normalizeAutoDjSimpleBars(barsInput?.value || state.autoDjSimpleBars || 16);
    const selectedTemplate = normalizeAutoDjSimpleTemplate(templateInput?.value || getAutoDjSimpleTemplateInputValue() || state.autoDjSimpleTemplate || "auto");
    const prompt = String(promptInput?.value || "").trim();
  
    // Verificar si hay un plan de arreglo para este género
    const arrangementPlan = getAutoComposerGenreArrangementPlan(selectedGenre);
    if (!arrangementPlan) {
      showToast(`No hay estructura de canción disponible para ${selectedGenre}`, { severity: "warn", key: "full-song-no-plan" });
      // Fallback: usar el modo simple normal
      applyAutoDjSimpleRecipe({ prompt, genre: selectedGenre, bpm: selectedBpm });
      return;
    }
  
    // Configurar el estado para usar el plan de arreglo del género
    // Setter canónico (elección manual: fija género+lock y limpia pending).
    window.setAutoComposerGenre(selectedGenre);
    state.autoDjSimpleTemplate = selectedTemplate;
    state.autoComposerSongForm = selectedGenre === "ambient" || selectedGenre === "lofi"
      ? "lofi-tape"
      : (selectedGenre === "rock" || selectedGenre === "metal" ? "rock-anthem" : "classic");
    state.autoComposerSongLengthBars = selectedBars >= 32 ? 96 : (selectedBars >= 16 ? 64 : 32);
    state.autoComposerSongwriterMode = true;
    state.autoComposerBars = selectedBars;
    setAutoComposerScale(/(ambient|lofi|pop|house|reggae|ska)/.test(selectedGenre) ? "major" : "minor");
    applyAutoDjSimpleTemplatePreset(selectedTemplate, { applySongForm: true });
  
    // Activar el sistema de arreglos
    if (!arrangementState.enabled) toggleArrangementMode(true);
  
    // Aplicar BPM
    state.bpm = Math.round(clamp(selectedBpm, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200)));
    const tempoEl = document.getElementById("tempo");
    const tempoValueEl = document.getElementById("tempoValue");
    const simpleBpmEl = document.getElementById("autoDjSimpleBpm");
    if (tempoEl) tempoEl.value = String(state.bpm);
    if (tempoValueEl) tempoValueEl.textContent = String(state.bpm);
    if (simpleBpmEl) simpleBpmEl.value = String(state.bpm);
    applyBpm(state.bpm);
  
    // Configurar arpegiador según el género
    if (typeof configureArpeggiatorForGenre === "function") {
      configureArpeggiatorForGenre(selectedGenre);
    }
  
    // Configurar energía inicial moderada que sube con la estructura
    state.autoComposerEnergy = 0.45;
    state.autoComposerIntensity = 0.5;
    state.autoComposerStability = 0.7;
    state.autoComposerMelody = 0.6;
    state.autoComposerHookAmount = 0.55;
  
    // Aplicar perfil de frase del género
    applyAutoComposerGenrePhraseProfile(selectedGenre);
  
    // Aplicar configuración del género
    applyAutoComposerGenreImmediate(selectedGenre, { smoothTransition: true });
    applyAutoComposerMoodImmediate();

    // Activar Auto DJ
    setAutoComposerEnabled(true);
    ensureAutoDjArrangementSeed({ bars: Math.max(8, selectedBars) });
  
    // Resetear el contador de playback para empezar desde el inicio de la canción
    state.playbackStepCounter = 0;
    state.autoComposerTransportAbsoluteStep = 0;
  
    // Actualizar la etiqueta de la sección actual
    const initialSection = getArrangementForStep(0);
    updateArrangementLabel(initialSection?.name || "Intro");
  
    // Iniciar reproducción si no está activa
    if (!state.playing) {
      start();
    }

    // Asignar el banco de instrumento real del género DESPUES de start():
    // el audioCtx ya está activo (decodeAudioData necesita contexto) y el
    // contador de step está en 0, así que la sección se calcula bien.
    if (typeof applyAutoComposerGenreInstrumentHint === "function") {
      applyAutoComposerGenreInstrumentHint(selectedGenre);
    }

    // Actualizar controles y mostrar feedback
    refreshAutoComposerControls();
    refreshAutoComposerMoodControls();
  
    const planInfo = arrangementPlan.plan;
    const totalBars = planInfo?.totalBars || 64;
    const sections = planInfo?.sections?.map(s => s.name).filter((v, i, a) => a.indexOf(v) === i).join(" → ") || "Estructura completa";
  
    refreshAutoComposerStatus(`🎼 Canción: ${selectedGenre} · ${totalBars} bars`);
    showToast(`🎼 Canción Armónica: ${selectedGenre}\n${sections}`, {
      severity: "ok",
      duration: 4000,
      key: "full-song-generate"
    });
  }

  window.generateFullSongWithStructure = generateFullSongWithStructure;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] generateFullSongWithStructure cargado');
})();

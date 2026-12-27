/**
 * AUTO-MIGRATED: applyAutoDjSimpleRecipe (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjSimpleRecipe(options = {}) {
    const prompt = String(options.prompt || "").trim();
    const selectedGenre = String(options.genre || "mixed");
    const selectedBpm = Number(options.bpm);
    const selectedBars = normalizeAutoDjSimpleBars(options.bars ?? state.autoDjSimpleBars);
    const selectedTemplate = normalizeAutoDjSimpleTemplate(
      options.template
      || getAutoDjSimpleTemplateInputValue()
      || state.autoDjSimpleTemplate
      || "auto"
    );
    const useSmoothTransition = Boolean(options.smoothTransition) || state.playing;
    // ARRANQUE DEL PLAY (2026-11-03, el usuario: «los primeros segundos… siempre suena mal»). El ▶
    // llamaba aquí DESPUÉS de que setAutoComposerEnabled aplicara el género y sorteara la canción, y
    // esta receta genérica le pasaba por encima en los primeros frames: tempo de tabla (120 en
    // Aleatorio, el que fuera la cara), escala de la plantilla (vaciando y recuantizando los clips
    // ya compuestos), mood neutro (swing 0,16 a todo, drive/fuzz/EQ/reverb de serie con saltos de
    // ganancia sin rampa, filtros a 6 kHz, +0,075 de probabilidad en cada canal acumulándose a
    // cada play) y la energía de la portada ignorada. Con `arranqueDelPlay` y sin prompt ni tempo
    // pedidos, la canción que ya está decidida se respeta: solo se asegura el género y se arranca.
    const arranqueDelPlay = options.arranqueDelPlay === true && !prompt
      && !(Number.isFinite(selectedBpm) && selectedBpm >= 60 && selectedBpm <= 200);
    const previousGenre = state.autoComposerGenre;
    const parsed = parsePromptToAutoDj(prompt, selectedGenre);
    if (Number.isFinite(selectedBpm) && selectedBpm >= 60 && selectedBpm <= 200) {
      parsed.bpm = selectedBpm;
    }
    const forceVariation = Boolean(options.variation);
    const forceEnergyBoost = Boolean(options.energyBoost);
    const surprise = Boolean(options.surprise);
    if (surprise) {
      parsed.genre = ["techno", "house", "trance", "hardtechno", "drumandbass", "trap", "lofi", "ambient"][Math.floor(Math.random() * 8)];   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): botón Sorpresa (y Variación, abajo)
      parsed.energy = clamp(0.35 + Math.random() * 0.55, 0, 1);
      parsed.intensity = clamp(0.35 + Math.random() * 0.55, 0, 1);
      parsed.melody = clamp(0.35 + Math.random() * 0.55, 0, 1);
      parsed.hook = clamp(0.35 + Math.random() * 0.55, 0, 1);
      parsed.bpm = getAutoDjSimpleGenreDefaultBpm(parsed.genre);
    }
    if (forceVariation) {
      parsed.energy = clamp(parsed.energy + (Math.random() - 0.5) * 0.18, 0.2, 0.95);
      parsed.intensity = clamp(parsed.intensity + (Math.random() - 0.5) * 0.22, 0.2, 0.95);
      parsed.mood.space = clamp(parsed.mood.space + (Math.random() - 0.5) * 0.2, 0, 1);
      parsed.mood.melodic = clamp(parsed.mood.melodic + (Math.random() - 0.5) * 0.2, 0, 1);
    }
    if (forceEnergyBoost) {
      parsed.energy = clamp(parsed.energy + 0.12, 0, 1);
      parsed.intensity = clamp(parsed.intensity + 0.1, 0, 1);
      parsed.mood.energy = clamp(parsed.mood.energy + 0.14, 0, 1);
    }
  
    // Fase 1: Actualizar estado inmediatamente (rápido, sin DOM)
    state.autoDjSimplePrompt = prompt;
    state.autoDjSimpleBars = selectedBars;
    state.autoDjSimpleTemplate = selectedTemplate;
    state.autoComposerBars = selectedBars;
    // Setter canónico del trío (auditoría 2026-07-08).
    // MODO "auto" (aleatorio): NO es un género de POOLS y el fallback (aquí y ya
    // dentro de parsePromptToAutoDj) lo convertía en "mixed" — pisaba el género
    // concreto que setAutoComposerEnabled acababa de sortear y el AutoDJ se
    // quedaba en el pseudo-género genérico ("aleatorio no funciona", 2026-07-13).
    // Semántica correcta: conservar el género ya resuelto (o sortear uno) SIN
    // lock manual, para que la rotación libre por canción — la gracia de
    // "aleatorio" — siga viva. Se mira el valor CRUDO del select (selectedGenre):
    // parsed.genre ya llega degradado a "mixed"; si el prompt sí nombró un
    // género (parsed.genre concreto), ese manda por la rama normal.
    // JAM SESSION: «jam» no es un género de POOLS (caía a «mixed» y el ▶ paraba la jam recién elegida). Si ya
    // dirige, el setter devuelve el músico que suena; si no, la arranca.
    if (selectedGenre === "jam" && parsed.genre === "mixed" && window.JamSession) {
      window.setAutoComposerGenre("jam");
    } else if (selectedGenre === "auto" && parsed.genre === "mixed") {
      const generoResueltoAleatorio =
        Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, state.autoComposerGenre)
          ? state.autoComposerGenre
          : resolveAutoComposerGenre("auto");
      window.setAutoComposerGenre(generoResueltoAleatorio, { mode: "system", lock: false });
    } else {
      window.setAutoComposerGenre(
        Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, parsed.genre) ? parsed.genre : "mixed",
      );
    }
    // PRECARGA TEMPRANA de los bancos del género entrante (idempotente, fire-and-forget):
    // esta receta hace el swap EN CALIENTE unos frames después, sin pasar por el
    // crossfade DJ ni su gate de "bancos cargados" — sin ventaja, el gate de
    // trigger-one-shot abortaba las primeras notas de banda y el género nacía mudo.
    if (window.GENRE_TRANSITION_EAGER_PRELOAD !== false
        && typeof window.preloadInstrumentBanks === "function") {
      try {
        const bancosEntrantes = (window.AUTO_COMPOSER_GENRE_BANKS
          && window.AUTO_COMPOSER_GENRE_BANKS[state.autoComposerGenre]) || [];
        if (bancosEntrantes.length) window.preloadInstrumentBanks(bancosEntrantes);
      } catch (e) { window.RedDeFallos?.avisar(e, "la precarga nunca debe romper la receta"); }
    }
    if (!arranqueDelPlay) {
      state.autoComposerEnergy = clamp(parsed.energy, 0, 1);
      state.autoComposerIntensity = clamp(parsed.intensity, 0, 1);
      state.autoComposerStability = clamp(parsed.stability, 0, 1);
      state.autoComposerMelody = clamp(parsed.melody, 0, 1);
      state.autoComposerHookAmount = clamp(parsed.hook, 0, 1);
      state.autoComposerMoodHappy = clamp(parsed.mood.happy, 0, 1);
      state.autoComposerMoodBright = clamp(parsed.mood.bright, 0, 1);
      state.autoComposerMoodAggro = clamp(parsed.mood.aggro, 0, 1);
      state.autoComposerMoodMelodic = clamp(parsed.mood.melodic, 0, 1);
      state.autoComposerMoodEnergy = clamp(parsed.mood.energy, 0, 1);
      state.autoComposerMoodSpace = clamp(parsed.mood.space, 0, 1);
    }
  
    // En el arranque del play manda el tempo de la canción sorteada (la franja de su cara).
    const tempoDeLaCancion = Number(state.bpm);
    const bpmTarget = (arranqueDelPlay && Number.isFinite(tempoDeLaCancion) && tempoDeLaCancion >= 40)
      ? tempoDeLaCancion
      : clamp(Number(parsed.bpm) || getAutoDjSimpleGenreDefaultBpm(state.autoComposerGenre), 60, 200);
    state.bpm = arranqueDelPlay ? bpmTarget : Math.round(bpmTarget);
  
    // Mostrar feedback inmediato al usuario
    const transitionMsg = useSmoothTransition && previousGenre !== state.autoComposerGenre
      ? `🎛 Mezclando: ${previousGenre} → ${state.autoComposerGenre} @ ${state.bpm} BPM`
      : `Auto DJ: ${state.autoComposerGenre} @ ${state.bpm} BPM`;
    showToast(transitionMsg, { severity: "ok", key: "autodj-simple-generate", duration: useSmoothTransition ? 3000 : 2000 });
  
    // Fase 2: Distribuir trabajo pesado en frames para evitar bloqueo
    const deferredTasks = [
      // Frame 1: Template y BPM (con transición gradual si está sonando)
      () => {
        // La plantilla fija escala y forma: en el arranque del play ya las decidió la canción.
        if (!arranqueDelPlay) applyAutoDjSimpleTemplatePreset(selectedTemplate, { applySongForm: true });
        const tempoEl = document.getElementById("tempo");
        const tempoValueEl = document.getElementById("tempoValue");
        const simpleBpmEl = document.getElementById("autoDjSimpleBpm");
  
        // Si está sonando, hacer transición gradual de BPM
        if (useSmoothTransition && typeof state.bpm === "number") {
          const currentBpm = Number(tempoEl?.value) || state.bpm;
          const targetBpm = bpmTarget;
          if (Math.abs(currentBpm - targetBpm) > 5) {
            // Transición gradual de BPM en 2 segundos
            let bpmProgress = 0;
            const bpmTransitionDuration = 2000;
            const bpmTransitionStart = performance.now();
            const bpmTransitionStep = () => {
              const elapsed = performance.now() - bpmTransitionStart;
              bpmProgress = Math.min(1, elapsed / bpmTransitionDuration);
              const easedProgress = 1 - Math.pow(1 - bpmProgress, 3); // Ease out cubic
              const interpolatedBpm = Math.round(currentBpm + (targetBpm - currentBpm) * easedProgress);
              state.bpm = interpolatedBpm;
              if (tempoEl) tempoEl.value = String(interpolatedBpm);
              if (tempoValueEl) tempoValueEl.textContent = String(interpolatedBpm);
              if (simpleBpmEl) simpleBpmEl.value = String(interpolatedBpm);
              applyBpm(interpolatedBpm);
              if (bpmProgress < 1) {
                requestAnimationFrame(bpmTransitionStep);
              }
            };
            requestAnimationFrame(bpmTransitionStep);
          } else {
            // Diferencia pequeña, aplicar directo
            if (tempoEl) tempoEl.value = String(state.bpm);
            if (tempoValueEl) tempoValueEl.textContent = String(state.bpm);
            if (simpleBpmEl) simpleBpmEl.value = String(state.bpm);
            applyBpm(state.bpm);
          }
        } else {
          if (tempoEl) tempoEl.value = String(state.bpm);
          if (tempoValueEl) tempoValueEl.textContent = String(state.bpm);
          if (simpleBpmEl) simpleBpmEl.value = String(state.bpm);
          applyBpm(state.bpm);
        }
      },
      // Frame 2: Género (operación más pesada) - con transición DJ si está sonando
      () => {
        // Reaplicar el MISMO género recién aplicado no cambia nada audible y reiniciaba la
        // precarga de bancos en curso (genre-transition: nueva generación de precarga).
        if (arranqueDelPlay && window.__ultimoGeneroAplicadoTimbres === state.autoComposerGenre) return;
        if (useSmoothTransition && previousGenre && previousGenre !== state.autoComposerGenre) {
          // Transición tipo DJ: crossfade gradual entre géneros.
          // userInitiated:true — el botón de generar ES una acción del usuario; sin la
          // marca, el guard "banda de locos" de Transitions bloqueaba el dip cuando el
          // género SALIENTE era de banda → cambio violento sin máscara (auditoría 07-29).
          if (typeof Transitions !== "undefined" && Transitions.initiateGenreTransition) {
            Transitions.initiateGenreTransition(previousGenre, state.autoComposerGenre, { userInitiated: true });
          }
          // Aplicar género con transición extendida
          applyAutoComposerGenreImmediate(state.autoComposerGenre, { smoothTransition: true });
        } else {
          applyAutoComposerGenreImmediate(state.autoComposerGenre, { smoothTransition: useSmoothTransition });
        }
      },
      // Frame 3: Mood e instrumentos
      () => {
        if (!arranqueDelPlay) applyAutoComposerMoodImmediate();
        if (typeof applyAutoComposerGenreInstrumentHint === "function") {
          applyAutoComposerGenreInstrumentHint(state.autoComposerGenre);
        }
      },
      // Frame 4: Habilitar Auto DJ y builds
      () => {
        setAutoComposerEnabled(true);
        if (parsed.buildLong) {
          beginAutoComposerEnergyBuild({ target: Math.max(0.82, state.autoComposerEnergy), bars: 4 });
        }
        if (parsed.dropNow && typeof triggerAutoComposerDropNow === "function") {
          triggerAutoComposerDropNow();
        }
        if (forceEnergyBoost) {
          beginAutoComposerEnergyBuild({ target: Math.max(0.85, state.autoComposerEnergy), bars: AUTO_DJ_ENERGY_BUILD_BARS });
        }
      },
      // Frame 5: Actualizar UI
      () => {
        refreshAutoComposerControls();
        refreshAutoComposerMoodControls();
        refreshAutoComposerStatus(`simple mode · ${state.autoComposerGenre} · ${state.bpm} bpm · tpl ${state.autoDjSimpleTemplate}`);
      },
      // Frame 6: ARRANCAR la reproducción. El botón de generar solo ACTIVABA el AutoDJ
      // (setAutoComposerEnabled) pero NUNCA iniciaba el transport → "genera pero no
      // reproduce, siempre tengo que dar al Play general". Ahora arranca solo, salvo
      // que ya esté sonando (entonces es una transición en caliente y no se reinicia).
      () => {
        if (typeof state !== "undefined" && !state.playing && typeof window.start === "function") {
          try { window.start(); } catch (e) { window.RedDeFallos?.avisar(e, 'start'); }
        }
      },
    ];
  
    // Ejecutar tareas distribuidas en frames
    let taskIndex = 0;
    function runNextTask() {
      if (taskIndex < deferredTasks.length) {
        try {
          deferredTasks[taskIndex]();
        } catch (err) {
          console.warn("[AutoDJ Recipe] Error en tarea:", err);
        }
        taskIndex++;
        requestAnimationFrame(runNextTask);
      }
    }
    requestAnimationFrame(runNextTask);
  }

  window.applyAutoDjSimpleRecipe = applyAutoDjSimpleRecipe;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjSimpleRecipe cargado');
})();

/**
 * AUTO-MIGRATED: startAutoComposerGenrePatternTransition (Fase 3)
 */
(function() {
  'use strict';

  /**
   * La velocidad del golpe NO vive en el patrón sino en `state.patternVelocities`, que es
   * de donde la lee el trigger (`track-step-trigger.js:947` y hermanas). Dos rejillas para
   * el mismo golpe: una dice si suena y otra con cuánta fuerza. Al cambiar de género había
   * que escribir las dos o la sombra declarada en la tabla no llegaba a ningún sitio.
   * La rejilla de velocidades puede tener 64 pasos (4 compases) sobre un patrón de 16, así
   * que la sombra se espeja cada 16 o solo valdría para el primer compás.
   */
  function escribirVelocidadDelPaso(track, paso, valorDelPatron) {
    const rejilla = state.patternVelocities && state.patternVelocities[track];
    if (!Array.isArray(rejilla)) return;
    const numero = Number(valorDelPatron);
    // EL SILENCIO SE DEJA EN 1, NO EN 0 (2026-08-26, regresión propia cazada con la
    // telemetría del usuario en hardtechno: `kick 118/118 disparados → 79 sonaron`, la
    // mitad de las cajas perdidas y sin motivo anotado). Escribir 0 en los pasos que la
    // tabla deja vacíos parece inofensivo —ahí no hay golpe— pero los FILLS y el groove
    // añaden golpes justo en esos huecos, y se encontraban la velocidad a cero: el golpe
    // existía y salía mudo. La rejilla de velocidades es el peso de QUIEN PASE por ahí,
    // no una copia del patrón. Solo se escribe cuando hay sombra que declarar.
    if (!Number.isFinite(numero) || numero <= 0 || numero >= 1) {
      for (let i = paso; i < rejilla.length; i += 16) rejilla[i] = 1;
      return;
    }
    for (let i = paso; i < rejilla.length; i += 16) rejilla[i] = numero;
  }

  function startAutoComposerGenrePatternTransition(patterns, options = {}) {
    const ticks = Math.max(2, Math.min(12, Math.round(Number(options.ticks) || (IS_MOBILE_DEVICE ? 6 : 8))));
    const intervalMs = Math.max(60, Math.min(260, Math.round(Number(options.intervalMs) || (IS_MOBILE_DEVICE ? 130 : 110))));
    if (autoComposerGenreTransitionTimerId) {
      TimerRegistry.clear(autoComposerGenreTransitionTimerId);
      autoComposerGenreTransitionTimerId = null;
    }
  
    const plan = {};
    ["kick", "snare", "hihat", "clap", "bass"].forEach((track) => {
      // EL DESTINO ES LA BATERÍA DE LA CARA (2026-09-25): la transición llevaba la rejilla hacia la
      // base del género y la grababa en el clip, compás a compás, DESPUÉS de que la cara impusiera
      // la suya — medido en directo: la caja vacía del tramo quieto de la balada que crece acababa en 4 y 12.
      const deLaCara = typeof ensureAutoDjDrumSeedPattern?.varianteDeLaCara === 'function'
        ? ensureAutoDjDrumSeedPattern.varianteDeLaCara(String(state.autoComposerGenre || '').toLowerCase(), track, 'drumVariant') : null;
      const targetPattern = deLaCara ? deLaCara.pasos.slice(0, STEPS) : patterns?.[track];
      const currentPattern = state.patterns?.[track];
      if (!Array.isArray(targetPattern) || !Array.isArray(currentPattern) || targetPattern.length !== STEPS || currentPattern.length !== STEPS) return;
      // SIN APLANAR (2026-08-26). Esta es LA ruta del cambio de género —la transición
      // suave—, y su `step ? 1 : 0` convertía en golpe a tope cualquier fantasma de la
      // tabla. Con eso, todo el sombreado de velocidad que declaran los géneros llegaba
      // idéntico: los kicks de techno/deephouse/techhouse/trance/minimal salían siendo el
      // mismo four-on-the-floor plano, que es exactamente lo que se oía ("el kick pasa de
      // un género a otro sin cambiar en absoluto"). El trigger lee números desde siempre.
      // Se compara por PRESENCIA (hay golpe o no) para decidir qué pasos cambian, pero lo
      // que se escribe es el valor con su velocidad.
      const hayGolpe = (v) => v === true || (Number.isFinite(Number(v)) && Number(v) > 0);
      const valorConVelocidad = (v) => {
        if (v === true) return true;
        const n = Number(v);
        if (!Number.isFinite(n) || n <= 0) return 0;
        return n >= 1 ? 1 : n;
      };
      const changedIndexes = [];
      for (let i = 0; i < STEPS; i += 1) {
        const antes = valorConVelocidad(currentPattern[i]);
        const despues = valorConVelocidad(targetPattern[i]);
        // Cambia si aparece/desaparece el golpe O si cambia su peso (un fantasma que se
        // vuelve acento es un cambio audible aunque en ambos casos "haya golpe").
        if (hayGolpe(currentPattern[i]) !== hayGolpe(targetPattern[i]) || antes !== despues) {
          changedIndexes.push(i);
        }
      }
      if (!changedIndexes.length) return;
      plan[track] = {
        target: targetPattern.map(valorConVelocidad),
        indexes: window.Barajar.mezclar(changedIndexes),
        cursor: 0,
      };
    });
  
    const tracks = Object.keys(plan);
    if (!tracks.length) {
      requestStepGridVisualRefresh();
      return;
    }
  
    let tick = 0;
    autoComposerGenreTransitionTimerId = TimerRegistry.setInterval(() => {
      // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, detener el timer
      if (patternsExplicitlyCleared && !state.autoComposerEnabled) {
        TimerRegistry.clear(autoComposerGenreTransitionTimerId);
        autoComposerGenreTransitionTimerId = null;
        return;
      }
      // Resetear flag si AutoDJ está activo
      if (state.autoComposerEnabled && patternsExplicitlyCleared) {
        patternsExplicitlyCleared = false;
      }
      // Mientras la caja de ritmos solea porque el oyente le dio la palabra (dirigir-la-banda.js), la transición espera: sus
      // escrituras por temporizador caían a mitad de compás y partían el redoble (medido en techno). Sigue al acabar el solo.
      if (window.DirigirLaBanda?.soleaLaMaquina?.() === true) return;
      tick += 1;
      tracks.forEach((track) => {
        const lane = plan[track];
        if (!lane) return;
        // La cara puede llegar DESPUÉS de empezar la transición (el género cambia y la canción nueva
        // sortea su cara unos ticks más tarde): si ya impone batería en esta pista, se pone entera y
        // la pista sale de la transición.
        const caraAhora = typeof ensureAutoDjDrumSeedPattern?.varianteDeLaCara === 'function'
          ? ensureAutoDjDrumSeedPattern.varianteDeLaCara(String(state.autoComposerGenre || '').toLowerCase(), track, 'drumVariant') : null;
        if (caraAhora) {
          for (let idx = 0; idx < STEPS; idx += 1) state.patterns[track][idx] = caraAhora.pasos[idx % caraAhora.pasos.length] ? 1 : 0;
          syncPatternToBank(track);
          syncPatternToActiveArrangementClip(track, false);
          delete plan[track];
          return;
        }
        const total = lane.indexes.length;
        if (!total) return;
        const targetCursor = Math.min(total, Math.round((tick / ticks) * total));
        while (lane.cursor < targetCursor) {
          const idx = lane.indexes[lane.cursor];
          state.patterns[track][idx] = lane.target[idx];
          // La velocidad va en OTRO array (state.patternVelocities), que es el que lee el
          // trigger. Sin escribirla aquí, un fantasma de 0,35 de la tabla contaba como
          // golpe y salía a la velocidad que hubiera quedado del género anterior —
          // normalmente 1, o sea a tope: más kicks, no más matiz.
          escribirVelocidadDelPaso(track, idx, lane.target[idx]);
          syncPatternToActiveArrangementClip(track, false);
          lane.cursor += 1;
        }
      });
      requestStepGridVisualRefresh();
      if (tick >= ticks) {
        TimerRegistry.clear(autoComposerGenreTransitionTimerId);
        autoComposerGenreTransitionTimerId = null;
        tracks.forEach((track) => {
          const lane = plan[track];
          if (!lane) return;
          state.patterns[track] = [...lane.target];
          for (let idx = 0; idx < lane.target.length; idx += 1) {
            escribirVelocidadDelPaso(track, idx, lane.target[idx]);
          }
          // Sincronizar siempre con el banco primero
          syncPatternToBank(track);
          // Luego con el clip activo
          syncPatternToActiveArrangementClip(track, false);
        });
        savePatternBankToStorage();
        requestStepGridVisualRefresh();
        // Actualizar visualización del arrangement
        if (typeof updateArrangementUI === "function") {
          updateArrangementUI();
        }
      }
    }, intervalMs, "autocomposer");
  }

  window.startAutoComposerGenrePatternTransition = startAutoComposerGenrePatternTransition;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startAutoComposerGenrePatternTransition cargado');
})();

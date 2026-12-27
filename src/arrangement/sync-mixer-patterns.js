/**
 * AUTO-MIGRATED: syncMixerPatternsFromArrangement (Fase 3)
 */
(function() {
  'use strict';

  const PIEZAS_DE_BATERIA = /^(kick|snare|clap|hihat|hat|perc|ride|crash|tom|shaker|rim)/;   // la misma lista que baraja-de-breaks.js

  /** ¿Suena en esta pista la rejilla que compuso el motor y no el patrón del clip? (ver el comentario de abajo) */
  function mandaLoCompuesto(track, absoluteStep) {
    if (!state.autoComposerEnabled || !PIEZAS_DE_BATERIA.test(String(track).toLowerCase()) || !Array.isArray(state.patterns?.[track])) return false;
    if (typeof window.esClipReescribiblePorElMotor !== 'function' || typeof getActiveArrangementClipForTrack !== 'function') return false;
    const clipDeLaPista = getActiveArrangementClipForTrack(track, absoluteStep);
    return Boolean(clipDeLaPista && window.esClipReescribiblePorElMotor(clipDeLaPista));
  }

  // LOS RELLENOS SOBREVIVEN AL CLIP (2026-11-16). El relleno de batería (apply-genre-drum-fill, drum-fills) se escribe en
  // state.patterns en el paso 15 del compás anterior y apunta cada paso que cambia como préstamo; aquí, en el paso 0,
  // el clip del arreglo pisaba la rejilla y el relleno no sonaba. Medido con una sonda en renders: house perdía sus 2
  // rellenos de frontera (6 golpes de charles y 2 de caja), rock el único que tuvo. Después de poner el clip, el préstamo
  // vuelve a escribirse encima, y su valor previo pasa a ser el del clip: al devolverlo (devolverPasosDelFill, al empezar
  // el compás siguiente) la rejilla queda como dice el clip.
  function reescribirRellenosSobreElClip() {
    let reescrito = false;
    const prestados = window.__pasosPrestadosPorFill;
    if (Array.isArray(prestados) && prestados.length) {
      for (const prestamo of prestados) {
        const patron = state.patterns?.[prestamo.track];
        if (!Array.isArray(patron) || prestamo.step < 0 || prestamo.step >= patron.length) continue;
        const valorDelClip = patron[prestamo.step];
        if (Boolean(valorDelClip) === Boolean(prestamo.valorNuevo)) continue;
        prestamo.valorPrevio = valorDelClip;
        patron[prestamo.step] = prestamo.valorNuevo;
        reescrito = true;
      }
    }
    return reescrito;
  }

  function syncMixerPatternsFromArrangement(absoluteStep) {
    if (!arrangementState || !arrangementState.enabled) return;
    let changed = false;
  
    for (let i = 0; i < TRACKS.length; i += 1) {
      const track = TRACKS[i];
      const arrangementPattern = getArrangementPatternForTrack(track, absoluteStep);
  
      // FIX: Si no hay clip de arrangement para este track, NO sobrescribir el patrón
      // Esto permite usar el secuenciador manual sin necesidad de clips de arrangement
      // (antes solo protegía cuando autoComposerEnabled estaba activo)
      if (!arrangementPattern) {
        continue; // Mantener el patrón actual del secuenciador
      }

      // CON EL AUTOCOMPOSITOR, LA BATERÍA DEL MOTOR LA DICTA LO COMPUESTO (2026-11-16). El clip de batería que el propio
      // motor sembró lee un patrón del banco que nadie pone al día: lo que el compositor escribe en la rejilla por compás
      // (la variación infinita, la batería de reggae y ska…) llegaba hasta aquí y el clip lo pisaba. Medido con una sonda
      // en renders: reggae y ska perdían caja y charles en 18 de 32 compases (los fantasmas de la variación, que el clip
      // borraba volviendo al patrón sembrado), latin en 4 de 45; house, rock, techno, gabber, salsa, hiphop y funk, 0-1 (su clip
      // ya coincide con lo compuesto: aquí no cambia nada). Un clip capturado o editado a mano sigue mandando, y con el
      // autocompositor apagado (Composer, secuenciador a mano) también.
      if (mandaLoCompuesto(track, absoluteStep)) continue;
  
      const currentPattern = state.patterns?.[track];
      const hasCurrentPattern = Array.isArray(currentPattern) && currentPattern.length === STEPS;
  
      // Optimización: comprobar diferencias antes de crear array nuevo
      let hasDifference = !hasCurrentPattern;
      if (!hasDifference && arrangementPattern) {
        for (let stepIdx = 0; stepIdx < STEPS; stepIdx++) {
          const nextValue = normalizeArrangementStepValue(arrangementPattern[stepIdx]);
          if (Number(currentPattern[stepIdx] || 0) !== nextValue) {
            hasDifference = true;
            break;
          }
        }
      } else if (!hasDifference && !arrangementPattern) {
        // Sin arrangement pattern, verificar si ya está en ceros
        for (let stepIdx = 0; stepIdx < STEPS; stepIdx++) {
          if (Number(currentPattern[stepIdx] || 0) !== 0) {
            hasDifference = true;
            break;
          }
        }
      }
  
      if (!hasDifference) continue;
  
      // Solo crear array nuevo si hay diferencia real
      const nextPattern = new Array(STEPS);
      for (let stepIdx = 0; stepIdx < STEPS; stepIdx++) {
        const stepValue = arrangementPattern ? arrangementPattern[stepIdx] : 0;
        nextPattern[stepIdx] = normalizeArrangementStepValue(stepValue);
      }
      state.patterns[track] = nextPattern;
      changed = true;
    }
  
    if (reescribirRellenosSobreElClip()) changed = true;

    // Optimización: no refrescar visuals durante reproducción para evitar lag
    if (changed && !state.playing) {
      requestStepGridVisualRefresh();
    }
  }

  window.syncMixerPatternsFromArrangement = syncMixerPatternsFromArrangement;
  // La misma decisión para quien prepara el compás contra lo que sonará (golpes-del-compas.js).
  syncMixerPatternsFromArrangement.mandaLoCompuesto = mandaLoCompuesto;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncMixerPatternsFromArrangement cargado');
})();

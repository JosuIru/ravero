/**
 * AUTO-MIGRATED: initSubsystems (Fase 3)
 */
(function() {
  'use strict';

  function initSubsystems() {
    if (window.__ngmSubsystemsInitDone || window.__ngmSubsystemsInitInProgress) {
      syncStateToHub();
      return;
    }
    window.__ngmSubsystemsInitInProgress = true;
  
    if (typeof ArrangementHub === "undefined") {
      console.warn("[Subsystems] ArrangementHub no disponible");
      window.__ngmSubsystemsInitInProgress = false;
      return;
    }
  
    try {
      initArrangementHubSubsystems();
      if (audioCtx) initAudioSubsystems();
  
      // Inicializar ClipIndex con clips existentes (idempotente)
      if (typeof ClipIndex !== "undefined" && arrangementState?.clips) {
        ClipIndex.rebuild(arrangementState.clips);
      }
  
      syncStateToHub();
      window.__ngmSubsystemsInitDone = true;
      console.log("[Subsystems] Todos los subsistemas inicializados");
    } catch (error) {
      // SIN ESTE CATCH el motor arrancaba a medias EN SILENCIO (2026-09-04): si algo de
      // aquí lanzaba, `__ngmSubsystemsInitDone` no se marcaba nunca, la excepción escapaba
      // hasta el setTimeout que nos llamó y el reintento no se reprogramaba — porque el
      // programador vivía en la otra rama del if. Resultado: subsistemas sin inicializar,
      // ni un mensaje, y un usuario diciendo "falta algo" sin una sola pista.
      // Sin flag global propio: el guardián de globals lo rechazó con razón —el fallo ya
      // queda en RedDeFallos (window.RedDeFallos.informe()) y en consola, así que un
      // `window.__ngmSubsystemsInitFallo` sería un sello más que nadie lee.
      if (window.RedDeFallos && window.RedDeFallos.avisar) window.RedDeFallos.avisar(error, 'initSubsystems');
      else console.error('[Subsystems] fallo al inicializar:', error);
    } finally {
      window.__ngmSubsystemsInitInProgress = false;
    }
  }

  window.initSubsystems = initSubsystems;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initSubsystems cargado');
})();

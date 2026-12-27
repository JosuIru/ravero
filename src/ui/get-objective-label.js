/**
 * AUTO-MIGRATED: getObjectiveLabel (Fase 3)
 */
(function() {
  'use strict';

  function getObjectiveLabel(key) {
    if (key === "style") return "Aplica el estilo sugerido.";
    if (key === "play") return "Pulsa Play para arrancar.";
    if (key === "kick_boom_mid") return state.guideExpertMode ? "Sube Kick Boom a 0.78 o mas." : "Sube Kick Boom a 0.65 o mas.";
    if (key === "reactor_x_mid") return state.guideExpertMode ? "Pon Reactor X en 0.72 o mas." : "Pon Reactor X en 0.55 o mas.";
    if (key === "macro_recorded") return state.guideExpertMode ? "Graba al menos 6 puntos de macro." : "Graba al menos 3 puntos de macro.";
    if (key === "kick_sub_extreme") return state.guideExpertMode ? "Kick Tune <= -14 y Boom >= 0.9." : "Kick Tune <= -10 y Boom >= 0.8.";
    if (key === "sidechain_high") return state.guideExpertMode ? "Sidechain a 0.78 o mas." : "Sidechain a 0.65 o mas.";
    if (key === "reactor_hit") return state.guideExpertMode ? "Dispara Reactor Hit (ventana <= 2.2s)." : "Dispara Reactor Hit.";
    if (key === "arp_on") return "Activa Arp (no Off).";
    if (key === "chord_on") return "Activa acordes (no Off).";
    if (key === "ring_mid") return state.guideExpertMode ? "Ring a 0.48 o mas." : "Ring a 0.35 o mas.";
    if (key === "sonify_mapped") return "Pulsa Mapear en Lab Sonico.";
    if (key === "bpm_low") return state.guideExpertMode ? "Baja BPM a 102 o menos." : "Baja BPM a 118 o menos.";
    if (key === "reverb_high") return state.guideExpertMode ? "Reverb instrumento a 0.58 o mas." : "Reverb instrumento a 0.45 o mas.";
    if (key === "disperse_high") return state.guideExpertMode ? "Dispersor a 0.6 o mas." : "Dispersor a 0.45 o mas.";
    if (key === "drone_on") return "Activa Drone.";
    if (key === "lock_kick_bass") return state.guideExpertMode ? "Bloquea Kick, Bass y Snare con Lock." : "Bloquea Kick y Bass con Lock.";
    if (key === "evolve_on") return state.guideExpertMode ? "Activa Evolve con 1-2 bars." : "Activa Evolve.";
    if (key === "latch_on") return "Activa Latch.";
    return "Completa el objetivo.";
  }

  window.getObjectiveLabel = getObjectiveLabel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getObjectiveLabel cargado');
})();

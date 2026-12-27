/**
 * AUTO-MIGRATED: triggerAutoRiser (Fase 3)
 */
(function() {
  'use strict';

  function triggerAutoRiser(barsBeforeDrop = 2) {
    if (!audioCtx || !masterBus) return;
    if (activeRiser) return; // Ya hay un riser activo
    // GOBIERNO DEL MIXER, 2ª iteración: por musicBus recibe los trims del bus
    // (1ª caza, ver abajo), pero el MUTE de canal seguía sin gobernarlo — con
    // todo muteado quedaba un swell a −36 dB anticipando cada peak (cazado por
    // la sonda de suelo continua). Mismo canal de control que triggerDrumSound
    // y edm-risers: el KICK (el build anuncia la vuelta del kick; kick muteado
    // = nada que anunciar).
    if ((typeof state !== 'undefined') && state?.channels?.kick?.muted) return;

    // El descanso de 4 compases se cuenta en el TRANSPORTE (12-25): playbackStepCounter vuelve atrás con la ventana del
    // arreglo y el último barrido, apuntado en un compás alto, vetaba los drops siguientes. Si el transporte vuelve a 0
    // (parar y empezar), el apunte es de otra sesión y no frena.
    const currentBar = window.PlanDeCancion?.barActual?.() ?? state.playbackStepCounter / STEPS;
    if (currentBar >= lastRiserTriggerBar && currentBar - lastRiserTriggerBar < 4) return; // Cooldown de 4 bars

    const bpm = state.bpm || 120;
    const barDuration = (60 / bpm) * 4; // 4 beats por bar
    const riserDuration = barDuration * barsBeforeDrop;

    const energy = getAutoComposerEnergy01?.() ?? 0.6;
    // Al bus de MÚSICA, no al máster: cableado a masterBus el barrido esquivaba
    // TODO el gobierno de la mezcla (mute/faders, trims del medidor, presence
    // guard, sidechain) — medido con la sonda de suelo: con todos los canales
    // muteados quedaba un ruido brillante sostenido (~−27 dB, centroide ~8 kHz)
    // que ningún control podía bajar. Por musicBus recibe los mismos recortes
    // que el resto del colchón.
    const riserDestination = window.busDelContexto(audioCtx, window.musicBus, masterBus);   // y respeta ?solo=
    // Desde el 1 del compás que se compone (rejilla-del-compas.js): así termina justo donde cae el impacto del drop.
    const inicioDelRiser = window.RejillaDelCompas ? window.RejillaDelCompas.instante(audioCtx) : audioCtx.currentTime;
    activeRiser = triggerRiser(audioCtx, riserDestination, inicioDelRiser, riserDuration, {
      intensity: 0.4 + energy * 0.4,
      type: 'up',
      filterRange: [150, 10000 + energy * 4000],
    });
  
    lastRiserTriggerBar = currentBar;
  
    // Limpiar referencia cuando termine
    setTimeout(() => {
      activeRiser = null;
    }, riserDuration * 1000 + 200);
  }

  window.triggerAutoRiser = triggerAutoRiser;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerAutoRiser cargado');
})();

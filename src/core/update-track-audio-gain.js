/**
 * AUTO-MIGRATED: updateTrackAudioGain (Fase 3)
 */
(function() {
  'use strict';

  // El «fader apagado» del motor no es 0 sino 0,0001 (−80 dB): a partir de ahí no se oye.
  const UMBRAL_DE_CANAL_CERRADO = 0.00011;

  function updateTrackAudioGain(trackId) {
    const channel = trackAudioChannels.get(trackId);
    if (!channel || !audioCtx) return;
  
    // Verificar si hay algún canal en solo
    let anyChannelSoloed = false;
    trackAudioChannels.forEach(ch => { if (ch.solo) anyChannelSoloed = true; });
  
    let effectiveGain = channel.volume;
  
    // Aplicar mute
    if (channel.muted) {
      effectiveGain = 0;
    }
  
    // Aplicar lógica de solo
    if (anyChannelSoloed && !channel.solo) {
      effectiveGain = 0;
    }
  
    // UN CANAL CERRADO SALE DEL GRAFO (2026-09-30, «el motor hace gasto innecesario»). Por estos
    // canales salen la sierra y el theremin, que llevan osciladores encendidos toda la sesión:
    // medido en hardtechno, la sierra «sonaba» en modo arco contra un fader a 0,0001 y el
    // theremin igual — 19 nodos calculados en cada bloque de audio para −80 dB. Una ganancia a
    // cero no ahorra nada aguas arriba (se calcula todo y se multiplica al final); lo que ahorra
    // es no tener camino a la salida. Se reconecta ANTES de abrir la ganancia y se suelta cuando
    // la rampa de cierre ya ha muerto. En un render offline no se poda: allí el reloj de pared
    // no tiene nada que ver con el de audio.
    const cerrado = effectiveGain <= UMBRAL_DE_CANAL_CERRADO;
    const esOffline = typeof OfflineAudioContext !== 'undefined' && audioCtx instanceof OfflineAudioContext;
    const destino = channel.destino && channel.destino.context === audioCtx ? channel.destino : null;
    if (destino && !esOffline) {
      if (!cerrado) {
        if (channel.temporizadorDePoda) { clearTimeout(channel.temporizadorDePoda); channel.temporizadorDePoda = null; }
        if (channel.podado) {
          channel.panNode.connect(destino);
          channel.podado = false;
        }
      } else if (!channel.podado && !channel.temporizadorDePoda) {
        channel.temporizadorDePoda = setTimeout(() => {
          channel.temporizadorDePoda = null;
          if (channel.podado || channel.destino !== destino) return;
          channel.panNode.disconnect(destino);
          channel.podado = true;
        }, 1000);
      }
    }

    // Aplicar con rampa suave
    channel.gainNode.gain.setTargetAtTime(
      effectiveGain,
      audioCtx.currentTime,
      0.01
    );
  }

  window.updateTrackAudioGain = updateTrackAudioGain;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateTrackAudioGain cargado');
})();

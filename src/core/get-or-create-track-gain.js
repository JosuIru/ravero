/**
 * AUTO-MIGRATED: getOrCreateTrackGainNode (Fase 3)
 */
(function() {
  'use strict';

  function getOrCreateTrackGainNode(trackId) {
    if (!audioCtx) return null;
  
    // Si ya existe, retornar el gainNode existente
    if (trackAudioChannels.has(trackId)) {
      return trackAudioChannels.get(trackId).gainNode;
    }
  
    // Crear nuevos nodos
    const gainNode = audioCtx.createGain();
    const panNode = audioCtx.createStereoPanner();
    gainNode.gain.value = 0.7; // Volumen inicial moderado
    panNode.pan.value = 0;
  
    // Determinar bus destino basado en el tipo de track
    const busId = getTrackBus(trackId);
    const destinationBus = busId === "drums" ? drumsBus : musicBus;
  
    // Conectar: gainNode → panNode → bus
    gainNode.connect(panNode);
    panNode.connect(destinationBus);
  
    // Almacenar en el Map
    trackAudioChannels.set(trackId, {
      gainNode,
      panNode,
      busId,
      destino: destinationBus,   // lo lee updateTrackAudioGain para sacar del grafo un canal cerrado
      muted: false,
      solo: false,
      volume: 0.7
    });
  
    devLog("TrackAudio",` Canal creado para '${trackId}' → bus '${busId}'`);
    return gainNode;
  }

  window.getOrCreateTrackGainNode = getOrCreateTrackGainNode;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getOrCreateTrackGainNode cargado');
})();

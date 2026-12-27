/**
 * AUTO-MIGRATED: applyAutoDjSmartDucking (Fase 3)
 *
 * #6 (ducking por frecuencia / protección del protagonista):
 * El `instrumentBus` lleva SOLO el lead melódico (el protagonista). El bajo va por
 * otro camino (canal 'bass' → musicBus) y el pump grave kick→bass de los géneros
 * electrónicos ya lo hace `pumpSidechain` (src/core/pump-sidechain.js), disparado por
 * el kick en schedule-note.js con profundidad state.sidechain. (El RhythmicSidechain
 * del EdmEngine es un camino legacy NO cableado: no insertar — sería doble ducking.)
 * Por eso aquí NO se debe
 * machacar el lead en banda ancha como hacía antes (factor 0.85, suelo 0.40 = el lead
 * desaparecía bajo la batería). El ducking del protagonista debe ser:
 *   - disparado SOLO por los transitorios que de verdad enmascaran (kick + snare/clap),
 *     no por hihat/perc (que no compiten con la melodía),
 *   - poco profundo y con SUELO ALTO (la melodía sigue presente, solo respira),
 *   - de recuperación rápida (vuelve enseguida tras el golpe).
 */
(function() {
  'use strict';

  function applyAutoDjSmartDucking() {
    if (!state.channels || !state.playing) return 0;

    // Solo los percusivos que ENMASCARAN la melodía (transitorios fuertes en el
    // rango medio): kick, snare, clap. Hihat/tom/perc no compiten con el lead.
    const maskingDrumTracks = ["kick", "snare", "clap"];
    let maskingActivity = 0;
    for (const drumTrackName of maskingDrumTracks) {
      const drumChannel = state.channels[drumTrackName];
      if (drumChannel && !drumChannel.muted) {
        const drumVolume = Number(drumChannel.volume) || 0;
        if (drumVolume > 0.3) maskingActivity += drumVolume;
      }
    }

    // Ducking del protagonista: respira bajo golpes densos para dar "pump" producido,
    // pero sin desaparecer. Profundizado un punto (0.90→0.84 ≈ −1.5 dB en denso) para
    // que el bombo/caja abran hueco a la melodía con sensación pro; suelo alto (0.50)
    // garantiza que el lead siga presente. El pump grave kick→bass lo hace pumpSidechain.
    const duckingFactor = maskingActivity > 1.7 ? 0.84 : maskingActivity > 1.1 ? 0.91 : 1.0;
    const instrumentFloor = 0.50; // antes 0.55; sigue alto (el lead nunca se hunde)

    const instrumentBusRef = (typeof instrumentBus !== 'undefined' && instrumentBus) || window.instrumentBus;
    if (instrumentBusRef?.gain && audioCtx) {
      const baseInstrumentVolume = Number(state.instrumentVol) || 0.72;
      const targetInstrumentVolume = duckingFactor < 1.0
        ? Math.max(instrumentFloor, baseInstrumentVolume * duckingFactor)
        : baseInstrumentVolume;
      const currentInstrumentGain = Number(instrumentBusRef.gain.value) || 0;
      if (Math.abs(currentInstrumentGain - targetInstrumentVolume) > 0.015) {
        // Recuperación rápida (0.10 s) y ataque del duck también ágil (0.06 s):
        // limpia el golpe sin tragarse la melodía.
        const timeConstant = duckingFactor < 1.0 ? 0.06 : 0.10;
        instrumentBusRef.gain.setTargetAtTime(targetInstrumentVolume, audioCtx.currentTime, timeConstant);
        return 1;
      }
    }

    return 0;
  }

  window.applyAutoDjSmartDucking = applyAutoDjSmartDucking;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjSmartDucking cargado');
})();

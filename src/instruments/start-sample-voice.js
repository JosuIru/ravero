/**
 * AUTO-MIGRATED: startInstrumentSampleVoice (Fase 3)
 */
(function() {
  'use strict';

  // velocidadDeToque (0-1) elige la CAPA del banco (pp/mf/ff), igual que hace la ruta del
  // AutoDJ en trigger-one-shot. Sin ella, el selector caía siempre en su default 0.78 → el
  // teclado en vivo tocaba SIEMPRE la capa fuerte de los bancos multicapa (piano, guitarra
  // clásica, sax…), por suave que se pulsara. Es opcional a propósito: los llamadores que no
  // tienen una velocity real (sostenidos de la UI) conservan el comportamiento de antes.
  // Solo elige capa; el NIVEL de salida no se toca aquí (timbre ≠ volumen).
  function startInstrumentSampleVoice(midi, velocidadDeToque) {
    if (!audioCtx || !instrumentSampleBuffer || !instrumentBus) return;
    const now = audioCtx.currentTime;
    let sourceBuffer = instrumentSampleBuffer;
    let rootMidi = Number(state.instrumentSampleRootMidi) || 60;
    let zoneMin = rootMidi;
    let zoneMax = rootMidi;
    let zonePlayStartSec = 0;
    let zonePlayEndSec = sourceBuffer.duration || 0;
    let zoneLoopStartSec = NaN;   // loop points horneados (ver trigger-one-shot, misma regla)
    let zoneLoopEndSec = NaN;
    let releaseBuffers = [];
    let centsDeLaMuestra = 0;
    let nivelDeLaMuestra = 1;
    if (instrumentSampleMap.length) {
      const best = Number.isFinite(velocidadDeToque)
        ? pickNearestInstrumentSampleZone(midi, velocidadDeToque)
        : pickNearestInstrumentSampleZone(midi);
      if (best) {
        const zoneLayers = Array.isArray(best.layers) && best.layers.length
          ? best.layers
          : [{ buffer: best.buffer, playStartSec: best.playStartSec, playEndSec: best.playEndSec }];
        const zoneCursorKey = Number.isFinite(best.midiMin) ? best.midiMin : best.midi;
        const cursor = instrumentSampleZoneCursor.get(zoneCursorKey) || 0;
        const pickedLayer = zoneLayers[cursor % zoneLayers.length] || zoneLayers[0] || null;
        sourceBuffer = pickedLayer?.buffer || best.buffer;
        instrumentSampleZoneCursor.set(zoneCursorKey, cursor + 1);
        zoneMin = Number.isFinite(best.midiMin) ? best.midiMin : (Number(best.midi) || rootMidi);
        zoneMax = Number.isFinite(best.midiMax) ? best.midiMax : (Number(best.midi) || rootMidi);
        zonePlayStartSec = Number.isFinite(pickedLayer?.playStartSec)
          ? pickedLayer.playStartSec
          : (Number.isFinite(best.playStartSec) ? best.playStartSec : 0);
        zonePlayEndSec = Number.isFinite(pickedLayer?.playEndSec)
          ? pickedLayer.playEndSec
          : (Number.isFinite(best.playEndSec) ? best.playEndSec : (sourceBuffer.duration || 0));
        zoneLoopStartSec = Number.isFinite(pickedLayer?.loopStartSec) ? pickedLayer.loopStartSec : (Number.isFinite(best.loopStartSec) ? best.loopStartSec : NaN);
        zoneLoopEndSec = Number.isFinite(pickedLayer?.loopEndSec) ? pickedLayer.loopEndSec : (Number.isFinite(best.loopEndSec) ? best.loopEndSec : NaN);
        // rootMidi = pitch NATIVO de la muestra (best.midi), no el clamp del target.
        // Con zonas de RANGO (p.ej. ney 52-55 desde una muestra) usar el target daría
        // semitones=0 → todas las notas del rango al mismo pitch (desafinado). Espejo
        // del fix ya presente en trigger-one-shot.js (la ruta real del lead).
        rootMidi = Number.isFinite(best.midi)
          ? Number(best.midi)
          : (zoneMax > zoneMin ? Math.max(zoneMin, Math.min(zoneMax, midi)) : rootMidi);
        // Afinación y nivel medidos de ESTA muestra, igual que la ruta del lead: sin ellos cada tecla sonaba a su altura
        // cruda y las capas saltaban de volumen entre notas vecinas, con lo que el mismo banco no era el del AutoDJ.
        const centsDeLaCapa = Number.isFinite(pickedLayer?.centsDeAfinacion) ? pickedLayer.centsDeAfinacion : best.centsDeAfinacion;
        if (window.AFINA_CADA_MUESTRA !== false && Number.isFinite(centsDeLaCapa)) centsDeLaMuestra = centsDeLaCapa;
        const nivelDeLaCapa = Number.isFinite(pickedLayer?.gainMul) ? pickedLayer.gainMul : best.gainMul;
        if (Number.isFinite(nivelDeLaCapa)) nivelDeLaMuestra = nivelDeLaCapa;
        releaseBuffers = Array.isArray(best.releaseBuffers) ? best.releaseBuffers.filter(Boolean) : [];
      }
    }
    const semitones = midi - rootMidi - centsDeLaMuestra / 100;
    const rate = Math.max(0.125, Math.min(8, 2 ** (semitones / 12)));
    const grain = Math.max(0, Math.min(1, Number(state.instrumentSampleGrain) || 0));
    const humanize = Math.max(0, Math.min(1, Number(state.instrumentSampleHumanize) || 0));
    const lengthBias = Math.max(0, Math.min(1, Number(state.instrumentSampleLength) || 0));
    const punch = Math.max(0, Math.min(1, Number(state.instrumentSamplePunch) || 0));
    const baseWindowSec = 0.12 + grain * 0.92;
    const windowSec = Math.max(0.12, Math.min(2.4, baseWindowSec * (0.6 + lengthBias * 1.8)));
    const sampleBuffer = instrumentSampleMap.length
      ? sourceBuffer
      : instrumentSampleVariantBuffers.length
      ? instrumentSampleVariantBuffers[instrumentSampleVariantIndex++ % instrumentSampleVariantBuffers.length]
      : sourceBuffer;
    const safeZoneStart = clamp(Number(zonePlayStartSec) || 0, 0, Math.max(0, sampleBuffer.duration - 0.02));
    const safeZoneEnd = clamp(Number(zonePlayEndSec) || sampleBuffer.duration, safeZoneStart + 0.02, sampleBuffer.duration);
    const maxStart = Math.max(safeZoneStart, safeZoneEnd - windowSec);
    const hasRangeZone = zoneMax > zoneMin;
    const rangeProgress = hasRangeZone ? clamp((midi - zoneMin) / Math.max(1, zoneMax - zoneMin), 0, 1) : 0.5;
    const rangeSpan = Math.max(0, maxStart - safeZoneStart);
    const rangeBaseOffset = safeZoneStart + (rangeSpan * rangeProgress);
    const rangeJitter = rangeSpan * (0.02 + humanize * 0.08);
    // LA NOTA EMPIEZA DONDE EMPIEZA LA NOTA — copia EXACTA del criterio de trigger-one-shot.js
    // (ver allí la nota larga y la medida: el 9 % de las voces de rock entraba 3,1 s dentro del
    // sample, sin ataque). Esta ruta gemela era PEOR: no tenía siquiera el escape de `stable`,
    // así que paseaba el punto de entrada por el buffer en TODAS las notas.
    // Las dos rutas tienen que hacer lo mismo: hoy mismo, tocar una sola de las dos gemelas de
    // pick-*.js costó una divergencia de 34 notas que solo cazó el validador. Si se toca una,
    // se toca la otra. Knob compartido: window.SAMPLE_ENTRADA_ALEATORIA = true.
    const paseoPorElBuffer = window.SAMPLE_ENTRADA_ALEATORIA === true;
    const offset = paseoPorElBuffer
      ? (hasRangeZone
        ? Math.max(safeZoneStart, Math.min(maxStart, rangeBaseOffset + (AzarDeAudio.tirar() * 2 - 1) * rangeJitter))
        : Math.max(safeZoneStart, Math.min(maxStart, safeZoneStart + AzarDeAudio.tirar() * Math.max(0, rangeSpan))))
      : safeZoneStart;
  
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    const pan = audioCtx.createStereoPanner();
    const source = audioCtx.createBufferSource();
    const lfoOsc = audioCtx.createOscillator();
    const lfoDepth = audioCtx.createGain();
  
    const cfg = getInstrumentConfig("mic-sample");
    const spread = state.instrumentSpread;
    // PULSADO (guitarra flamenca): la cuerda se pulsa, DECAE y no se sostiene en bucle (que sonaba a
    // arpa/piano). El banco lo marca con plucked:true (instruments-real.js).
    // GUARD DEL SELLO: state.instrumentSamplerBank se escribe al SELECCIONAR, pero el MAPA de samples
    // global puede seguir siendo del banco anterior mientras carga (__instrumentSampleMapBank es el
    // sello de lo que hay de verdad). En esa ventana la voz sonaba con el buffer del banco VIEJO y la
    // envolvente/gain del NUEVO (mismo guard que trigger-one-shot).
    const bankSlotForPluck = state.instrumentSamplerBank || "none";
    const bankKeyForPluck = (window.__instrumentSampleMapBank === undefined
      || window.__instrumentSampleMapBank === bankSlotForPluck)
      ? bankSlotForPluck
      : String(window.__instrumentSampleMapBank || "none");
    const esPulsada = INSTRUMENT_REAL_SAMPLER_BANKS?.[bankKeyForPluck]?.plucked === true;
    const esSinBucle = INSTRUMENT_REAL_SAMPLER_BANKS?.[bankKeyForPluck]?.sinBucle === true;   // travesera recta: sin bucle, sin trato de pulsada
    // ATAQUE del pulsado INSTANTÁNEO (0.001): preserva el CHASQUIDO del pulso (uña sobre cuerda), lo que
    // hace que suene a GUITARRA percusiva y no a arpa/piano. Un commit de esta sesión lo suavizó a 0.005
    // creyendo evitar un "clic", pero eso QUITÓ el ataque de la guitarra → sonaba a piano. Vuelta a 0.001.
    const attack = esPulsada ? 0.001 : Math.max(0.0015, cfg.attack * (1 - punch * 0.72));
    const release = esPulsada ? 0.12 : Math.max(0.06, cfg.release * (0.7 + lengthBias * 2));
    const sustain = Math.max(0.04, 0.32 + grain * 0.44 + lengthBias * 0.12);

    source.buffer = sampleBuffer;
    source.loop = !esPulsada && !esSinBucle;   // pulsado o sin bucle: la muestra decae natural; sostenidos: loop
    // El bucle no re-dispara el ATAQUE (2026-08-13, mismo fix que trigger-one-shot):
    // arrancar el loop en el offset re-picaba el transitorio cada vuelta = "estirado
    // forzado". El bucle vive en el sostenido. Knob compartido: LOOP_SKIP_ATTACK.
    const saltoDeAtaqueSSV = Math.min(0.12, Math.max(0, (safeZoneEnd - offset) * 0.25));
    // LOOP HORNEADO MANDA (2026-09-09): gemelo exacto de trigger-one-shot. Knob: LOOPS_HORNEADOS.
    const loopHorneadoSSV = window.LOOPS_HORNEADOS !== false
      && Number.isFinite(zoneLoopStartSec) && Number.isFinite(zoneLoopEndSec)
      && zoneLoopEndSec > zoneLoopStartSec + 0.01 && zoneLoopEndSec <= sampleBuffer.duration;
    source.loopStart = loopHorneadoSSV ? zoneLoopStartSec : Math.min(Math.max(0, safeZoneEnd - 0.02), offset + saltoDeAtaqueSSV);
    // Mismo criterio que en trigger-one-shot (2026-09-05, "suena a lata"): el bucle recorre
    // todo el sostenido disponible y no la ventana de lectura, que puede dejar ciclos de
    // 0,13 s — periodicidad artificial que se oye como resonancia metálica.
    // Las dos rutas tienen que ir iguales: si sólo se arregla una, el mismo instrumento suena
    // distinto según por dónde entre, y eso es imposible de depurar de oído.
    source.loopEnd = loopHorneadoSSV ? zoneLoopEndSec : Math.max(source.loopStart + 0.01,
      safeZoneEnd);
    source.playbackRate.setValueAtTime(rate * (1 + (AzarDeAudio.tirar() * 2 - 1) * humanize * 0.03), now);
    source.detune.setValueAtTime((AzarDeAudio.tirar() * 2 - 1) * (spread + humanize * 10), now);
  
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1200 + (1 - grain) * 5200 + punch * 2300, now);
    filter.Q.value = (cfg.q ?? 0.7) + punch * 0.45;
    pan.pan.value = Math.max(-1, Math.min(1, (AzarDeAudio.tirar() * 2 - 1) * ((spread / 28) + humanize * 0.15)));
  
    // Obtener gain específico del banco de samples (normaliza volumen entre instrumentos).
    // Mismo guard del sello que esPulsada: el gain debe ser del banco cuyo BUFFER suena.
    const currentBankKey = bankKeyForPluck;
    const bankSpec = INSTRUMENT_REAL_SAMPLER_BANKS?.[currentBankKey];
    const bankGain = Math.max(0.2, Math.min(1.2, Number(bankSpec?.gain) || 0.6)) * nivelDeLaMuestra;
    const peakGain = bankGain * (0.9 + punch * 0.35);
  
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + attack);
    if (esPulsada) {
      // DECAIMIENTO de cuerda pulsada: percusivo y seco (0.45s). REGRESIÓN CORREGIDA: un commit de esta
      // sesión lo alargó a 0.77s creyendo arreglar un "roto", pero eso convirtió la guitarra PERCUSIVA en
      // un sostenido tipo PIANO (en falsetas rápidas las notas se solapaban en un lavado). Vuelta al valor
      // de ANTES, que sonaba a guitarra de verdad. Junto con el ataque 0.001 (el chasquido del pulso).
      // Tunable: window.PLUCK_DECAY_BASE.
      const pluckDecayBase = Number.isFinite(Number(window.PLUCK_DECAY_BASE)) ? Number(window.PLUCK_DECAY_BASE) : 0.30;
      const decaySec = pluckDecayBase + grain * 1.1;
      gain.gain.exponentialRampToValueAtTime(0.0002, now + attack + decaySec);
    } else {
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain * bankGain), now + attack + 0.06);
    }
  
    lfoOsc.type = "sine";
    lfoOsc.frequency.setValueAtTime(state.instrumentLfoRate, now);
    lfoDepth.gain.setValueAtTime(state.instrumentLfoDepth * 1200, now);
    lfoOsc.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);
  
    source.connect(filter);
    filter.connect(pan);
    pan.connect(gain);
    gain.connect(instrumentBus);
  
    source.start(now + humanize * (AzarDeAudio.tirar() * 0.018));
    lfoOsc.start(now);
    activeInstrumentVoices.set(midi, {
      kind: "sample",
      source,
      gain,
      filter,
      pan,
      lfoOsc,
      lfoDepth,
      release,
      releaseBuffers,
      rootMidi,
      playbackRate: rate,
      humanize,
    });
  }

  window.startInstrumentSampleVoice = startInstrumentSampleVoice;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startInstrumentSampleVoice cargado');
})();

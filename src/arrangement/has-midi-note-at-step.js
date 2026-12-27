/**
 * AUTO-MIGRATED: hasMidiNoteAtArrangementStep (Fase 3)
 */
(function() {
  'use strict';

  // PERF: Cachear por midiClip los valores derivados caros. Antes cada llamada
  // (step × track = miles/seg) hacia Math.max(...notes.map(...)) y .some() sobre
  // TODAS las notas. En movil con clips de 50+ notas eso eran ~10k iteraciones/seg
  // que causaban GC pauses y freezes. Ahora cache invalidado por modifiedAt.
  function _getMidiClipCache(midiClip, fallbackLengthSteps) {
    const cache = midiClip._cachedPlaybackMeta;
    // Bug fix: si modifiedAt no esta definido, usar notesRef (identidad del array)
    // para detectar cambios. Antes undefined===undefined hacia el cache ETERNO
    // → las melodias parecian repetitivas porque el bitmap nunca se regeneraba.
    const notesRef = midiClip.notes;
    const notesLen = notesRef ? notesRef.length : 0;
    const mtime = midiClip.modifiedAt;
    if (
      cache
      && cache.fallbackLength === fallbackLengthSteps
      && cache.notesRef === notesRef
      && cache.notesLen === notesLen
      && (mtime !== undefined ? cache.modifiedAt === mtime : true)
    ) {
      return cache;
    }
    const notes = midiClip.notes || [];
    // Celda y duración por la RESOLUCIÓN DEL CLIP (2026-11-03, PLAN-DIEZ F5.4): en un clip de pasos, el mismo
    // redondeo de `startStep`/`durationSteps` de siempre; en uno de ticks, la celda que contiene el tick.
    const resolucion = window.ResolucionDeClip;
    let maxNoteStep = 0;
    let maxStartStep = -1;
    // Primer pase: maxNoteStep (final con duracion) y maxStartStep (solo arranque).
    for (let i = 0; i < notes.length; i += 1) {
      const n = notes[i];
      if (!n) continue;
      const s = Math.max(0, resolucion.celdaDeInicio(n, midiClip));
      const d = Math.max(1, Math.round(resolucion.duracionEnPasos(n, midiClip) || 1));
      const end = s + d;
      if (end > maxNoteStep) maxNoteStep = end;
      if (s > maxStartStep) maxStartStep = s;
    }
    // FIX loop de 1 bar: decidir el loop por startStep (no por end). Antes,
    // una nota con startStep=14 duration=2 daba end=17 > STEPS=16 → se asumia
    // que el pattern era multi-bar y el clip no loopeaba → guitar_rhythm con
    // pattern denso de 1 bar solo sonaba en el primer bar del clip.
    // Si todas las notas ARRANCAN dentro del primer bar, tratar como pattern
    // de 1 bar que loopea (la cola de la ultima nota se trunca al modular).
    const effectiveLength = maxStartStep < STEPS
      ? STEPS
      : Math.max(1, Number(midiClip.length) || 0, fallbackLengthSteps, maxStartStep + 1);
    // Segundo pase: bitmap de steps activos (ciclado a effectiveLength)
    const activeMask = new Uint8Array(effectiveLength);
    // SOLO ARRANQUES (2026-09-18): la percusión dispara UNA vez por nota. activeMask marca toda
    // la duración (una nota de bombo de 2 pasos deja el paso siguiente "activo") y el trigger de
    // batería no mira la nota, mira la verja: bombo doble en 0-1 y 12-13 en cada compás del
    // Composer ("lo del bombo"). En la app no pasaba porque con el AutoDJ la batería sale de la
    // rejilla, que no tiene duración. Las melódicas siguen con activeMask (su trigger sí lee la nota).
    const startMask = new Uint8Array(effectiveLength);
    for (let i = 0; i < notes.length; i += 1) {
      const n = notes[i];
      if (!n) continue;
      const s = Math.max(0, resolucion.celdaDeInicio(n, midiClip));
      const d = Math.max(1, Math.round(resolucion.duracionEnPasos(n, midiClip) || 1));
      startMask[s % effectiveLength] = 1;
      for (let k = 0; k < d; k += 1) {
        const pos = (s + k) % effectiveLength;
        activeMask[pos] = 1;
      }
    }
    const next = {
      modifiedAt: midiClip.modifiedAt,
      notesRef,
      notesLen,
      fallbackLength: fallbackLengthSteps,
      effectiveLength,
      activeMask,
      startMask,
      // Se publica porque el TRIGGER lo necesita y lo recalculaba por su cuenta en cada
      // paso (ver getArrangementMidiClipMeta, abajo). Ya está calculado aquí arriba: no
      // cuesta nada exponerlo y evita mantener dos versiones del mismo número.
      maxStartStep: Math.max(0, maxStartStep),
    };
    midiClip._cachedPlaybackMeta = next;
    return next;
  }

  function hasMidiNoteAtArrangementStep(trackId, absoluteStep) {
    const clip = getActiveArrangementClipForTrack(trackId, absoluteStep);
    if (!clip || isAudioArrangementClip(clip)) return false;
    if (clip.muted) return false;
    const midiClipId = String(clip.midiClipId || "").trim();
    const midiClip = getMidiClip(midiClipId);
    if (!midiClip) return false;
    if (!Array.isArray(midiClip.notes) || midiClip.notes.length === 0) return false;
    const localStep = getClipLocalStep(clip, absoluteStep);
    const fallbackLength = Math.max(1, Number(clip.durationBars || 1) * STEPS);
    // Clips del AutoDJ: el barrido compone la longitud COMPLETA — el heurístico
    // "todas las notas arrancan en el bar 1 → loop de 1 bar" convertía una
    // composición esparsa (1 nota + 3 compases de silencio) en un RELOJ que
    // repite esa nota cada compás. El silencio compuesto es silencio.
    // Percusión: solo los arranques de nota (ver startMask).
    const esPercusion = (typeof window.isDrumLikeInstrument === 'function') && window.isDrumLikeInstrument(trackId, trackId);
    const mascaraDe = (meta) => (esPercusion && meta.startMask ? meta.startMask : meta.activeMask);
    if (window.esClipDelMotor(clip)) {
      const fullLength = Math.max(1, Number(midiClip.length) || 0, fallbackLength);
      const meta = _getMidiClipCache(midiClip, fallbackLength);
      const midiStep = localStep % Math.max(meta.effectiveLength, fullLength);
      return midiStep < meta.effectiveLength ? mascaraDe(meta)[midiStep] === 1 : false;
    }
    const meta = _getMidiClipCache(midiClip, fallbackLength);
    const midiStep = localStep % meta.effectiveLength;
    return mascaraDe(meta)[midiStep] === 1;
  }

  window.hasMidiNoteAtArrangementStep = hasMidiNoteAtArrangementStep;
  // Expuesto para que el TRIGGER (track-step-trigger.js) reutilice esta misma caché en vez
  // de recalcular lo mismo por su cuenta en cada paso. El gate recibió esta optimización en
  // su día por causar "GC pauses y freezes"; su gemelo se quedó sin ella y seguía haciendo
  // `Math.max(...notes.map(...))` —array intermedio y spread, con riesgo de RangeError en
  // clips largos— y un `filter` sobre TODAS las notas, por pista y por paso.
  // Devuelve el meta cacheado (maxStartStep, effectiveLength, activeMask), invalidado por
  // modifiedAt / identidad del array de notas.
  window.getArrangementMidiClipMeta = function getArrangementMidiClipMeta(midiClip, fallbackLengthSteps) {
    if (!midiClip || !Array.isArray(midiClip.notes)) return null;
    try { return _getMidiClipCache(midiClip, Math.max(1, Number(fallbackLengthSteps) || 0)); }
    catch (_e) { return null; }
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] hasMidiNoteAtArrangementStep cargado');
})();

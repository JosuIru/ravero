/**
 * GuitarVoicings — voicings de guitarra APRENDIDOS (GuitarSet) para el AutoComposer.
 *
 * Carga assets/training/guitar-voicings.json (de scripts/ingest/guitar-voicings.js)
 * y, dado (rootMidi, calidad de acorde), devuelve notas MIDI usando un voicing real
 * de guitarra (offsets desde el bajo) en vez de la triada teórica. Degrada con
 * gracia: si no hay modelo cargado o calidad sin datos → intervalos teóricos
 * (window.getChordIntervals) → comportamiento idéntico al actual.
 *
 * Punto de consumo canónico: getChordVoicingStyled(..., 'guitar') en chord-modes.js.
 * Flag opt-out: window.GUITAR_VOICINGS_ENABLED = false.
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('guitar-voicing-sampler') : Math.random());

  const MODEL_URL = 'assets/training/guitar-voicings.json';
  let model = null;
  let ready = false;

  // chordType interno del proyecto → calidad Harte del JSON (GuitarSet).
  const QUALITY_MAP = {
    major: 'maj', maj: 'maj', minor: 'min', min: 'min',
    dominant7: '7', dom7: '7', '7': '7',
    minor7: 'min7', min7: 'min7', m7: 'min7',
    major7: 'maj7', maj7: 'maj7',
    power: '5', '5': '5',
    sus4: 'sus4', sus2: 'sus2', dim: 'dim', aug: 'aug',
    min6: 'min6', '6': 'maj6', maj6: 'maj6', add9: 'maj',
    // Calidades extendidas del modelo re-entrenado (anotación "performed" de
    // GuitarSet): novenas y disminuidos con datos reales.
    dom9: '9', '9': '9', maj9: 'maj9', min9: 'min9', m9: 'min9',
    hdim7: 'hdim7', m7b5: 'hdim7', dim7: 'dim7',
  };

  // Elige un voicing aprendido para la calidad (prefiere bajo=fundamental;
  // ponderado por frecuencia). null si no hay datos.
  function pickVoicing(quality) {
    if (!ready || !model || !model.byQuality) return null;
    const list = model.byQuality[quality];
    if (!Array.isArray(list) || list.length === 0) return null;
    const rootedfirst = list.filter((v) => v.bassIsRoot);
    const pool = rootedfirst.length ? rootedfirst : list;
    const total = pool.reduce((sum, v) => sum + (v.count || 1), 0);
    let roll = tiradaDelCompas() * total;
    for (const v of pool) { roll -= (v.count || 1); if (roll <= 0) return v; }
    return pool[pool.length - 1];
  }

  // Notas MIDI del acorde: voicing aprendido si existe, si no la triada teórica.
  function voiceChord(rootMidi, chordType, options) {
    const opts = options || {};
    if (window.GUITAR_VOICINGS_ENABLED !== false && ready) {
      const quality = QUALITY_MAP[String(chordType || '').toLowerCase()] || String(chordType || '').toLowerCase();
      const voicing = pickVoicing(quality);
      if (voicing) {
        let notes = voicing.offsets.map((offset) => rootMidi + offset);
        if (opts.maxNotes && notes.length > opts.maxNotes) notes = notes.slice(0, opts.maxNotes);
        return notes;
      }
    }
    // Fallback teórico (comportamiento previo).
    const intervals = (typeof window.getChordIntervals === 'function') ? window.getChordIntervals(chordType) : null;
    const safeIntervals = (Array.isArray(intervals) && intervals.length) ? intervals : [0, 4, 7];
    return safeIntervals.map((interval) => rootMidi + interval);
  }

  // Feel de rasgueo aprendido (spread en ms, ratio de downstrokes) para clip-strum.
  function strumFeel() {
    return (model && model.strum) || { spreadMsMean: null, downRatio: null };
  }

  if (typeof fetch === 'function' && window.GUITAR_VOICINGS_ENABLED !== false) {
    fetch(MODEL_URL, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (m && m.byQuality) {
          model = m; ready = true;
          console.log(`[GuitarVoicings] voicings aprendidos cargados: ${Object.keys(m.byQuality).length} calidades (strum ${m.strum && m.strum.spreadMsMean}ms)`);
        }
      })
      .catch(() => {}); // sin modelo (no descargado aún) → fallback teórico
  }

  window.GuitarVoicings = { isReady: () => ready, voiceChord, pickVoicing, strumFeel, getModel: () => model };
})();

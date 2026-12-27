/**
 * MAQAM TUNING — Afinación microtonal por género (Fase B del marco de fidelidad)
 *
 * Da soporte a cuartos de tono (cents) que el sistema 12-TET no puede expresar.
 * El canal es de SOLO LECTURA para el resto del motor: una función pura
 * getMaqamCentsOffset(midi, tonica, genero) devuelve el ajuste en cents que la
 * capa de voz aplica vía AudioParam.detune. Para géneros sin maqam declarado el
 * resultado es SIEMPRE 0 → el comportamiento 12-TET queda intacto.
 *
 * Definición de cada maqam:
 *   - escalaBase: la escala de 12 semitonos sobre la que se genera la melodía
 *     (el AutoComposer sigue trabajando en enteros MIDI con esta escala).
 *   - ajusteCentsPorGrado: mapa { claseDeAltura(0-11 relativa a la tónica) ->
 *     ajuste en cents respecto al 12-TET }. Solo los grados que llevan cuarto de
 *     tono aparecen aquí; el resto se queda en 0 (afinación temperada normal).
 *
 * Los maqamat sin cuartos de tono (Hijaz, Nahawand, Kurd) tienen el mapa vacío:
 * son escalas idiomáticas árabes pero EXPRESABLES en 12-TET, así que no
 * necesitan microafinación. Bayati, Rast y Saba sí la necesitan.
 */
(function () {
  'use strict';

  // Interruptor global: si se pone a false, todo el sistema vuelve a 12-TET puro.
  if (typeof window.MAQAM_MICROTUNING_ENABLED === 'undefined') {
    window.MAQAM_MICROTUNING_ENABLED = true;
  }

  // medioBemol = un cuarto de tono por debajo del semitono temperado.
  const medioBemol = -50;
  // medioSostenido = un cuarto de tono por encima del semitono temperado.
  const medioSostenido = 50;

  const MAQAM_DEFINITIONS = {
    // Bayati — el maqam más común en la música árabe/turca. Su firma es el
    // SEGUNDO grado "neutral" (a medio camino entre 2ª menor y 2ª mayor).
    // Base frigia [0,1,3,5,7,8,10]; el grado pc=1 (2ª menor temperada) sube
    // medio tono hasta 150 cents → 2ª neutral.
    bayati: {
      escalaBase: 'phrygian',
      ajusteCentsPorGrado: { 1: medioSostenido },
    },
    // Rast — el "do mayor árabe". Tercer y séptimo grados neutrales.
    // Base mayor [0,2,4,5,7,9,11]; pc=4 (3ª mayor) y pc=11 (7ª mayor) bajan
    // medio tono → 3ª y 7ª neutrales (350 y 1050 cents).
    rast: {
      escalaBase: 'major',
      ajusteCentsPorGrado: { 4: medioBemol, 11: medioBemol },
    },
    // Saba — melancólico, con 2ª neutral y 4ª disminuida. Aproximación: la 2ª
    // neutral como en Bayati (el resto del color lo da la propia escala base).
    saba: {
      escalaBase: 'phrygian',
      ajusteCentsPorGrado: { 1: medioSostenido },
    },
    // === RAGAS (India) — reutilizan el motor de maqam: escala base 12-TET + cents ===
    // Bhairav: base 'arabic' (= 1 b2 3 4 5 b6 7). El re komal (pc=1) y el dha komal
    // (pc=8) suenan algo BAJOS en la entonación india (shruti). Microtono MODESTO
    // (no cuarto de tono): da color sin "desentonar".
    bhairav: {
      escalaBase: 'arabic',
      ajusteCentsPorGrado: { 1: -23, 8: -18 },
    },
    // Kafi: base dórica (1 2 b3 4 5 6 b7). Romántico, sin microtono (12-TET).
    kafi: {
      escalaBase: 'dorian',
      ajusteCentsPorGrado: {},
    },
    // Bhairavi: base frigia (1 b2 b3 4 5 b6 b7). Devocional; re komal algo bajo.
    bhairavi: {
      escalaBase: 'phrygian',
      ajusteCentsPorGrado: { 1: -20 },
    },
    // Hijaz — el "árabe de película" (2ª aumentada). Expresable en 12-TET.
    hijaz: {
      // 'arabic' (no 'phrygianDominant'): ese nombre NO existe en AUTO_COMPOSER_SCALE_MAP
      // ni en buildAutoComposerScaleSteps → la melodía caía a fallback y el bajo a otra
      // escala → se perdía la 2ª aumentada (el sonido árabe) y lead/bajo discordaban.
      // 'arabic' = [0,1,4,5,7,8,11], resuelto igual por melodía, cuantización y bajo.
      escalaBase: 'arabic',
      ajusteCentsPorGrado: {},
    },
    // Nahawand — equivalente al menor occidental. 12-TET puro.
    nahawand: {
      escalaBase: 'harmonicMinor',
      ajusteCentsPorGrado: {},
    },
    // Kurd — equivalente al frigio occidental. 12-TET puro.
    kurd: {
      escalaBase: 'phrygian',
      ajusteCentsPorGrado: {},
    },
  };

  /**
   * Registro de fidelidad idiomática por género. Por ahora solo declara el
   * maqam; en fases siguientes crecerá con harmonyMode, melodyGenerator, etc.
   * Un género que no aparezca aquí no tiene afinación especial (12-TET).
   */
  const GENRE_FIDELITY = {
    arabic: { maqam: 'bayati' },
    // India: los ragas reutilizan el MISMO motor (escala modal + microtono + drone).
    // Bhairav (mañana, intenso) = base 'arabic' [0,1,4,5,7,8,11] con re/dha komal
    // (bemoles) ligeramente bajos (shruti). Kafi/Bhairavi añaden variedad por canción.
    indian: { maqam: 'bhairav' },
  };

  function getGenreMaqamName(genero) {
    const claveGenero = String(genero || '').toLowerCase();
    const fidelidad = GENRE_FIDELITY[claveGenero];
    if (!fidelidad || !fidelidad.maqam) return null;
    // Maqam por CANCIÓN: el reroll de canción puede fijar state.autoComposerSongMaqam
    // para rotar bayati/hijaz/saba/rast/nahawand/kurd dentro del mismo género árabe
    // = "cambiar de canción/estilo". El generador, la escala base y los microtonos
    // siguen este maqam automáticamente. Solo si es un maqam válido definido.
    const songMaqam = (typeof window !== 'undefined' && window.state) ? window.state.autoComposerSongMaqam : null;
    if (songMaqam && MAQAM_DEFINITIONS[songMaqam]) return songMaqam;
    return fidelidad.maqam;
  }

  /**
   * Escala de 12 semitonos sobre la que debe generar el AutoComposer para que la
   * microafinación del maqam tenga sentido. Devuelve null si el género no tiene
   * maqam declarado (el AutoComposer usa entonces su escala habitual).
   */
  function getGenreMaqamScale(genero) {
    const nombreMaqam = getGenreMaqamName(genero);
    if (!nombreMaqam) return null;
    const definicion = MAQAM_DEFINITIONS[nombreMaqam];
    return definicion ? definicion.escalaBase : null;
  }

  /**
   * Ajuste de afinación en cents para una nota concreta.
   * @param {number} midiNota   - nota MIDI absoluta que se va a tocar
   * @param {number} midiTonica - tónica actual del AutoComposer (state.autoComposerPhraseRoot)
   * @param {string} genero     - género activo (state.autoComposerGenre)
   * @returns {number} cents a sumar al detune de la voz (0 = sin cambio, 12-TET)
   */
  function getMaqamCentsOffset(midiNota, midiTonica, genero) {
    if (!window.MAQAM_MICROTUNING_ENABLED) return 0;
    const nombreMaqam = getGenreMaqamName(genero);
    if (!nombreMaqam) return 0;
    const definicion = MAQAM_DEFINITIONS[nombreMaqam];
    if (!definicion) return 0;
    const ajustes = definicion.ajusteCentsPorGrado;
    if (!ajustes) return 0;
    const notaValida = Number(midiNota);
    const tonicaValida = Number(midiTonica);
    if (!Number.isFinite(notaValida) || !Number.isFinite(tonicaValida)) return 0;
    const claseDeAltura = (((Math.round(notaValida) - Math.round(tonicaValida)) % 12) + 12) % 12;
    return Number(ajustes[claseDeAltura]) || 0;
  }

  window.MaqamTuning = {
    MAQAM_DEFINITIONS,
    GENRE_FIDELITY,
    getGenreMaqamName,
    getGenreMaqamScale,
    getMaqamCentsOffset,
  };
  // Atajo global usado por la capa de voz (trigger-one-shot / trigger-bass).
  window.getMaqamCentsOffset = getMaqamCentsOffset;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[MaqamTuning] Módulo cargado — afinación microtonal por maqam');
  }
})();

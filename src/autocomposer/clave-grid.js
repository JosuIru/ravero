// ============================================================================
// REJILLA DE CLAVE — son 3-2 / 2-3 real (dramaturgia Fase 4, groove idiomático)
// ----------------------------------------------------------------------------
// La salsa/latin no tenía CLAVE de verdad: el clap del patrón es una
// aproximación de 1 compás y los acentos melódicos eran fijos ([1,4] o el
// contour del montuno) — pero la clave es un CICLO DE 2 COMPASES con dirección
// (3-2 o 2-3) y TODA la música respira con ella: los acentos caen en sus golpes
// y ceden en los pulsos fuertes que no le pertenecen.
//
// Clave SON en 16 steps/compás:
//   lado "3" (tresillo): steps 0, 6, 12   (beats 1, 2y, 4)
//   lado "2":            steps 4, 8       (beats 2, 3)
// Dirección por CANCIÓN (determinista con songCounter): 3-2 ↔ 2-3 alternan
// entre canciones — dos salsas seguidas no acentúan igual.
//
// Consumidores: rutas melódicas de salsa/latin (montuno, lead) vía
// applyClaveAccentsToClipNotes; getClaveStepsAtBar queda público para anclar
// percusión/futuras capas al mismo reloj.
//        window.CLAVE_GENRES (Set vivo, default salsa/latin)
// ============================================================================
(() => {
  "use strict";

  const CLAVE_SIDE_THREE = [0, 6, 12];
  const CLAVE_SIDE_TWO = [4, 8];
  const STRONG_BEAT_STEPS = [0, 4, 8, 12];
  const DEFAULT_CLAVE_GENRES = new Set(["salsa", "latin"]);

  // Subestilos de los géneros de clave que NO son música de clave (latin-aux tampoco les pone claves): cumbia,
  // merengue, bachata y bolero tienen su propio pulso y no se les impone la clave son.
  const SUBESTILOS_SIN_CLAVE = /^(cumbia|merengue|bachata|bolero)$/;
  // ¿Manda la clave en la canción que suena? Género de clave y subestilo de clave. Una sola respuesta para el montuno,
  // la regla del lado y la batería (2026-11-03).
  function mandaLaClave(genero) {
    const clave = String(genero || window.state?.autoComposerGenre || "").toLowerCase();
    return claveGenresActive().has(clave)
      && !SUBESTILOS_SIN_CLAVE.test(String(window.state?.autoComposerSongRecipe?.subgenre || "").toLowerCase());
  }

  function claveGenresActive() {
    return window.CLAVE_GENRES instanceof Set ? window.CLAVE_GENRES : DEFAULT_CLAVE_GENRES;
  }

  // Dirección de la canción actual: par → 3-2, impar → 2-3 (alterna entre canciones).
  function claveDirectionForSong() {
    const songCounter = Math.max(0, Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    return (songCounter % 2 === 0) ? "3-2" : "2-3";
  }

  // Steps (0-15, relativos al compás) con golpe de clave en este compás ABSOLUTO.
  function getClaveStepsAtBar(absoluteBar) {
    const bar = Math.max(0, Math.round(Number(absoluteBar) || 0));
    const direction = claveDirectionForSong();
    const isFirstBarOfCycle = (bar % 2 === 0);
    const sideThreeFirst = direction === "3-2";
    return (isFirstBarOfCycle === sideThreeFirst) ? CLAVE_SIDE_THREE : CLAVE_SIDE_TWO;
  }

  // EL GOLPE QUE ES SOLO DEL OTRO LADO (2026-11-03, PLAN-DIEZ F7.3; lector clave: 10-22 % de los golpes fuertes de
  // metales, solistas y montuno caían ahí). Lo que distingue un compás de clave del otro es el «y» del 2 (paso 6),
  // que solo tiene el lado 3, y el 3 (paso 8), que solo tiene el lado 2; el 1, el 2 y el 4 son de los dos. Un acento
  // en el 6 de un compás del lado 2 —o en el 8 de uno del lado 3— frasea la clave al revés («cruzado»): la nota se
  // queda, pero sin acento, por debajo de cualquier golpe de clave. El bajo y la batería no pasan por aquí.
  const SOLO_DEL_LADO_TRES = 6;
  const SOLO_DEL_LADO_DOS = 8;
  const TECHO_DE_LA_NOTA_CRUZADA = 84;
  function cederElLadoContrario(notes, options = {}) {
    if (!Array.isArray(notes) || !notes.length || !mandaLaClave()) return notes;
    const stepsPerBar = Math.max(4, Math.round(Number(options.stepsPerBar) || 16));
    const clipStartBar = Math.max(0, Math.round(Number(options.startBar) || 0));
    const scale = stepsPerBar / 16;
    for (const note of notes) {
      const noteStep = Number(note?.startStep);
      if (!note || !Number.isFinite(noteStep)) continue;
      const localBar = Math.floor(Math.max(0, noteStep) / stepsPerBar);
      const stepInBar = Math.round((noteStep - localBar * stepsPerBar) / scale);
      const ladoTres = getClaveStepsAtBar(clipStartBar + localBar).length === 3;
      if (stepInBar === (ladoTres ? SOLO_DEL_LADO_DOS : SOLO_DEL_LADO_TRES)) {
        note.velocity = Math.max(1, Math.min(TECHO_DE_LA_NOTA_CRUZADA, Math.round((Number(note.velocity) || 90) * 0.8)));
      }
    }
    return notes;
  }

  // Al final del clip (refresh-managed-clip-midi, tras todo lo que reescala la dinámica): las pistas que frasean —metales,
  // solistas, montuno, cuerdas— no acentúan el lado contrario, las haya escrito quien las haya escrito.
  const PISTAS_QUE_NO_FRASEAN = /^(bass|bass_synth|sub|kick|snare|hihat|clap|perc|drums)$/;
  function cederElLadoContrarioDelClip(clip) {
    if (!clip || !mandaLaClave() || PISTAS_QUE_NO_FRASEAN.test(String(clip.trackId || "").toLowerCase())) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes)) return;
    cederElLadoContrario(midiClip.notes, { startBar: clip.startBar, stepsPerBar: Number(window.STEPS) || 16 });
  }

  // Acentúa las notas del clip con la clave: los golpes de clave PESAN (×1.14),
  // los pulsos fuertes que NO son de clave CEDEN (×0.94) → el vaivén 3-2; y el golpe del otro lado, más.
  function applyClaveAccentsToClipNotes(notes, options = {}) {
    if (!Array.isArray(notes) || !notes.length) return notes;
    const genreKey = String(window.state?.autoComposerGenre || "").toLowerCase();
    if (!claveGenresActive().has(genreKey)) return notes;

    const stepsPerBar = Math.max(4, Math.round(Number(options.stepsPerBar) || 16));
    const clipStartBar = Math.max(0, Math.round(Number(options.startBar) || 0));
    // La clave son está definida en rejilla de 16; en otras resoluciones, escalar.
    const scale = stepsPerBar / 16;

    for (const note of notes) {
      const noteStep = Number(note?.startStep);
      if (!note || !Number.isFinite(noteStep)) continue;
      const localBar = Math.floor(Math.max(0, noteStep) / stepsPerBar);
      const stepInBar = Math.round((noteStep - localBar * stepsPerBar) / scale);
      const claveSteps = getClaveStepsAtBar(clipStartBar + localBar);
      const baseVelocity = Number(note.velocity) || 90;
      if (claveSteps.includes(stepInBar)) {
        note.velocity = Math.max(1, Math.min(127, Math.round(baseVelocity * 1.14)));
      } else if (STRONG_BEAT_STEPS.includes(stepInBar)) {
        note.velocity = Math.max(1, Math.round(baseVelocity * 0.94));
      }
    }
    return cederElLadoContrario(notes, options);
  }

  window.getClaveStepsAtBar = getClaveStepsAtBar;
  window.claveDirectionForSong = claveDirectionForSong;
  window.applyClaveAccentsToClipNotes = applyClaveAccentsToClipNotes;
  // LA CONGA Y EL SLAP CON LA CLAVE (2026-11-03, PLAN-DIEZ F7.3; lector clave: 14-22 % de los golpes del bombo —que en
  // salsa suena como la tumba de la conga, latin-percussion— en el lado equivocado). Las tablas de batería de salsa
  // son de UN compás y no saben de qué lado de la clave están: ponían el «y» del 2 en todos los compases, y la caja
  // (el slap) tocaba la clave entera comprimida en un compás, otro reloj distinto del de las claves. Aquí, en el único
  // escritor de la rejilla (applyBandDrumPattern), con el compás que suena:
  //   · la tumba hace el tumbao de la conga: los abiertos en el 4 y su «y» (12 y 14), en los dos compases; el «bombo»
  //     del «y» del 2 solo en el lado 3; el 1, si la sección lo traía. Una sección sin bombo (break) se respeta.
  //   · el slap pierde el golpe que es solo del otro lado; lo demás se queda.
  // Fuera: los subestilos que no son de clave (cumbia, merengue, bachata, bolero; latin-aux tampoco les pone claves).
  const ABIERTOS_DEL_TUMBAO = [12, 14];
  function bateriaConLaClave(pattern, genero, compas) {
    if (!pattern || !mandaLaClave(genero)) return pattern;
    const ladoTres = getClaveStepsAtBar(compas).length === 3;
    const golpe = (valor) => valor === true || Number(valor) > 0;
    const conLaClave = { ...pattern };
    if (Array.isArray(pattern.kick) && pattern.kick.some(golpe)) {
      const pasos = new Set(ABIERTOS_DEL_TUMBAO);
      if (golpe(pattern.kick[0])) pasos.add(0);
      if (ladoTres) pasos.add(SOLO_DEL_LADO_TRES);
      conLaClave.kick = pattern.kick.map((valor, paso) => (pasos.has(paso % 16) ? 1 : 0));
    }
    if (Array.isArray(pattern.snare)) {
      const contrario = ladoTres ? SOLO_DEL_LADO_DOS : SOLO_DEL_LADO_TRES;
      conLaClave.snare = pattern.snare.map((valor, paso) => (paso % 16 === contrario ? 0 : valor));
    }
    return conLaClave;
  }
  getClaveStepsAtBar.bateriaConLaClave = bateriaConLaClave;
  getClaveStepsAtBar.mandaLaClave = mandaLaClave;

  // Sin global nuevo: la regla del lado viaja colgada del aplicador de acentos, que es su dueño.
  applyClaveAccentsToClipNotes.cederElLadoContrarioDelClip = cederElLadoContrarioDelClip;
})();

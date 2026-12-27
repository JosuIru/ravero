/**
 * LEDGER DE SESIÓN — el pasado del directo, para poder capturarlo.
 *
 * POR QUÉ EXISTE. El AutoDJ ya siembra clips reales en el arrangement
 * (`__autoDjManaged`), pero `refreshAutoDjManagedClipMidi` los REESCRIBE compás a
 * compás: el midiClip que sonó en el compás 40 ya no existe en el 41. Y la batería
 * ni siquiera tiene clips MIDI — se dispara leyendo `state.patterns.*`, así que un
 * fill, una vez sonó, no queda en ningún dato. Resultado: sin este registro,
 * "convertir lo que acabo de oír en canción editable" es imposible, porque no hay
 * pasado que convertir.
 *
 * QUÉ GUARDA: por cada compás COMPLETADO, lo que de verdad sonó — las filas on/off
 * de percusión (ya con el veto de fase aplicado, igual que hace la traza de batería)
 * y las notas de cada pista melódica con clip activo, rebasadas al compás. Más el
 * contexto que hará falta al capturar: género, sección, tónica, escala, acorde, BPM,
 * instrumento por pista y la `__compositionTrace` del clip que las escribió.
 *
 * QUÉ NO HACE: no toca audio, no muta nada del arrangement, no decide nada. Es un
 * anillo en memoria. Quien captura es `captureAutoDjToArrangement` (siguiente paso).
 *
 * COSTE: un pase por las notas de las pistas activas, una vez por compás, fuera del
 * scheduler de audio y detrás de try/catch en el llamador. Anillo acotado
 * (SESSION_LEDGER_BARS, 256 compases ≈ 8 min a 128 bpm) para no crecer sin fin en
 * sesiones largas de radio.
 *
 * Knob de escape: window.SESSION_LEDGER = false lo apaga entero.
 */
(function() {
  'use strict';

  const PASOS_POR_COMPAS_FALLBACK = 16;
  const CAPACIDAD_POR_DEFECTO = 256;

  // Mismas claves que la traza de batería: si una suena, tiene que poder capturarse.
  const PISTAS_DE_PERCUSION = [
    "kick", "snare", "hihat", "clap", "tom", "tom1", "tom2",
    "perc", "ride", "crash", "rim", "cowbell", "shaker", "openhat",
  ];

  let compasesRegistrados = [];
  let capacidadEnCompases = CAPACIDAD_POR_DEFECTO;

  function pasosPorCompas() {
    const pasos = Number(window.STEPS);
    return Number.isFinite(pasos) && pasos > 0 ? pasos : PASOS_POR_COMPAS_FALLBACK;
  }

  // ── Percusión ────────────────────────────────────────────────────────────
  // Se lee LO QUE SUENA, no la rejilla: drumPhaseGate veta golpes en el disparo
  // (máscara de batería por fase), así que un break registrado sin ese filtro
  // devolvería un compás lleno que el oído no oyó — y al capturarlo aparecerían
  // golpes que nunca existieron.
  function capturarFilasDePercusion() {
    const patrones = window.state?.patterns || {};
    const filas = {};
    const pasos = pasosPorCompas();
    let golpesTotales = 0;

    for (const pista of PISTAS_DE_PERCUSION) {
      const rejilla = patrones[pista];
      if (!Array.isArray(rejilla)) continue;
      let fila = "";
      let golpes = 0;
      for (let paso = 0; paso < pasos; paso += 1) {
        const vetado = typeof window.drumPhaseGate === "function"
          && !window.drumPhaseGate(pista, paso);
        const suena = (rejilla[paso] && !vetado) ? 1 : 0;
        golpes += suena;
        fila += suena;
      }
      if (golpes > 0) { filas[pista] = fila; golpesTotales += golpes; }
    }

    // Crash y ride no viven en state.patterns sino en sus propios arrays (los lee
    // schedule-note). Sin ellos, el crash del 1 tras el fill no se podría capturar.
    for (const [clave, rejilla] of [["crash", window.state?.crashSteps], ["ride", window.state?.rideSteps]]) {
      if (!Array.isArray(rejilla)) continue;
      let fila = "";
      let golpes = 0;
      for (let paso = 0; paso < pasos; paso += 1) {
        const suena = rejilla[paso] ? 1 : 0;
        golpes += suena;
        fila += suena;
      }
      if (golpes > 0) { filas[clave] = fila; golpesTotales += golpes; }
    }

    return { filas, golpesTotales };
  }

  // ── Pistas melódicas ─────────────────────────────────────────────────────
  // Las notas se leen del midiClip del clip activo y se REBASAN al compás: lo que
  // se guarda son 0..STEPS-1, listo para volcarse tal cual a un clip de un compás.
  // El módulo por `effectiveLength` replica la regla de reproducción real
  // (has-midi-note-at-step): un patrón de un compás loopea, y el silencio compuesto
  // por el barrido del AutoDJ sigue siendo silencio.
  function capturarNotasDePista(trackId, pasoAbsolutoDelCompas) {
    const obtenerClip = window.getActiveArrangementClipForTrack;
    if (typeof obtenerClip !== "function") return null;

    const clip = obtenerClip(trackId, pasoAbsolutoDelCompas);
    if (!clip) return null;
    if (typeof window.isAudioArrangementClip === "function" && window.isAudioArrangementClip(clip)) return null;
    if (clip.muted) return null;

    const midiClip = typeof window.getMidiClip === "function"
      ? window.getMidiClip(String(clip.midiClipId || "").trim())
      : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length === 0) return null;

    const pasos = pasosPorCompas();
    const longitudFallback = Math.max(1, (Number(clip.durationBars) || 1) * pasos);
    const meta = typeof window.getArrangementMidiClipMeta === "function"
      ? window.getArrangementMidiClipMeta(midiClip, longitudFallback)
      : null;
    const longitudEfectiva = Math.max(1, Number(meta?.effectiveLength) || longitudFallback);

    const pasoLocalDelCompas = typeof window.getClipLocalStep === "function"
      ? Math.max(0, Math.round(Number(window.getClipLocalStep(clip, pasoAbsolutoDelCompas)) || 0))
      : 0;

    // Ventana del compás dentro del clip, ya modulada por el loop. Se indexa por
    // posición para no asumir que effectiveLength sea múltiplo del compás (un clip
    // con longitud rara no debe perder notas ni inventarlas).
    const pasoLocalPorPosicion = new Map();
    for (let i = 0; i < pasos; i += 1) {
      const posicion = (pasoLocalDelCompas + i) % longitudEfectiva;
      if (!pasoLocalPorPosicion.has(posicion)) pasoLocalPorPosicion.set(posicion, i);
    }

    const notasDelCompas = [];
    for (const nota of midiClip.notes) {
      if (!nota) continue;
      const inicio = Math.max(0, Math.round(Number(nota.startStep) || 0)) % longitudEfectiva;
      const pasoEnElCompas = pasoLocalPorPosicion.get(inicio);
      if (pasoEnElCompas === undefined) continue;
      notasDelCompas.push({
        pitch: Math.max(0, Math.min(127, Math.round(Number(nota.pitch) || 0))),
        startStep: pasoEnElCompas,
        durationSteps: Math.max(1, Math.round(Number(nota.durationSteps) || 1)),
        velocity: Math.max(1, Math.min(127, Math.round(Number(nota.velocity) || 100))),
      });
    }
    if (notasDelCompas.length === 0) return null;

    notasDelCompas.sort((a, b) => (a.startStep - b.startStep) || (a.pitch - b.pitch));

    const traza = typeof window.AutoDJCompositionTrace?.getTraceForClip === "function"
      ? window.AutoDJCompositionTrace.getTraceForClip(clip)
      : null;

    return {
      clipId: String(clip.id || ""),
      midiClipId: String(clip.midiClipId || ""),
      delMotor: Boolean(window.esClipDelMotor && window.esClipDelMotor(clip)),
      estadoDeEdicion: window.ClipOwnership ? window.ClipOwnership.estadoDeEdicion(clip) : "live",
      notas: notasDelCompas,
      // La traza se copia por referencia a propósito: es un objeto que ya no se muta
      // (writeTrace lo REEMPLAZA en cada escritura, no lo edita in situ).
      traza: traza || null,
    };
  }

  function listarPistasMelodicas() {
    const pistas = Array.isArray(window.arrangementState?.tracks) ? window.arrangementState.tracks : [];
    const percusion = new Set(PISTAS_DE_PERCUSION);
    const resultado = [];
    for (const pista of pistas) {
      const trackId = String(pista?.id || "").trim();
      if (!trackId || percusion.has(trackId)) continue;
      resultado.push({ trackId, instrumento: pista.instrument || null });
    }
    return resultado;
  }

  // ── API ──────────────────────────────────────────────────────────────────

  /**
   * Registra el compás que ACABA de sonar. Debe llamarse una vez por compás y
   * ANTES de que el AutoDJ recomponga (runAutoComposerBar), o lo que se guarde
   * será el compás siguiente, no el que se oyó.
   */
  function recordBar(bar, info = {}) {
    if (window.SESSION_LEDGER === false) return null;
    const compas = Math.max(0, Math.round(Number(bar) || 0));

    // Idempotente por compás: el paso del secuenciador y el mantenimiento por
    // compás podrían llamar los dos, como ya pasó con la traza de batería.
    const ultimo = compasesRegistrados[compasesRegistrados.length - 1];
    if (ultimo && ultimo.bar === compas) return ultimo;

    const pasoAbsolutoDelCompas = compas * pasosPorCompas();
    const { filas, golpesTotales } = capturarFilasDePercusion();

    const pistas = {};
    for (const { trackId, instrumento } of listarPistasMelodicas()) {
      const capturada = capturarNotasDePista(trackId, pasoAbsolutoDelCompas);
      if (!capturada) continue;
      capturada.instrumento = instrumento;
      pistas[trackId] = capturada;
    }

    // Un compás sin nada que capturar no se registra: el silencio se mide por
    // AUSENCIA de entrada, no inventando una entrada vacía (mismo criterio que
    // la traza de batería). Así un hueco real no se confunde con datos.
    if (golpesTotales <= 0 && Object.keys(pistas).length === 0) return null;

    const estado = window.state || {};
    const entrada = {
      bar: compas,
      genero: String(info.genero || estado.autoComposerGenre || "unknown"),
      seccion: String(info.seccion || estado.autoComposerBandSection || estado.autoComposerMacroPhase || "unknown"),
      faseMacro: String(estado.autoComposerMacroPhase || ""),
      // Canales de intención antes INVISIBLES (caza sin-lector 08-28): registrados aquí
      // dejan de ser letra muerta — los evals y dumps pueden auditarlos por compás.
      harmonyMood: String(estado.autoComposerHarmonyMood || ""),
      planGoal: String(estado.autoComposerSongPlanGoal || ""),
      leadMode: String(estado.autoComposerBandLeadMode || ""),
      chordOffset: Number.isFinite(Number(estado.autoComposerBandChordOffset)) ? Number(estado.autoComposerBandChordOffset) : null,
      vozCruzada: String((estado.autoComposerSongRecipe || {}).vozCruzada || ""),
      seccionDeArreglo: String(
        (typeof window.getArrangementForStep === "function"
          && window.getArrangementForStep(Number(estado.playbackStepCounter) || 0)?.name) || ""
      ),
      bpm: Number(estado.bpm) || Number(window.bpm) || 0,
      escala: String(estado.autoComposerScale || ""),
      acorde: String(estado.autoComposerBandChordSymbol || ""),
      tonicaDeFrase: Number.isFinite(Number(estado.autoComposerPhraseRoot)) ? Number(estado.autoComposerPhraseRoot) : null,
      desplazamientoDeTono: Number(estado.autoComposerKeyShift) || 0,
      percusion: filas,
      golpesDePercusion: golpesTotales,
      // El fill del compás se marca con el mismo marcador que ya publica SECTION_FILLS:
      // sin esto, "regenerar el fill del compás 32" no tiene a qué apuntar.
      fill: Boolean(info.fill)
        || (Number.isFinite(Number(window.__ultimoSectionFillBar))
          && Number(window.__ultimoSectionFillBar) === compas),
      pistas,
      registradoEn: Date.now(),
    };

    compasesRegistrados.push(entrada);
    if (compasesRegistrados.length > capacidadEnCompases) {
      compasesRegistrados = compasesRegistrados.slice(-capacidadEnCompases);
    }
    return entrada;
  }

  /** Compases registrados que caen en [startBar, startBar+bars). */
  function getRange(startBar, bars) {
    const desde = Math.max(0, Math.round(Number(startBar) || 0));
    const cuantos = Math.max(1, Math.round(Number(bars) || 1));
    const hasta = desde + cuantos;
    return compasesRegistrados.filter((entrada) => entrada.bar >= desde && entrada.bar < hasta);
  }

  /**
   * Qué hay grabado ahora mismo. `huecos` cuenta los compases del tramo que NO
   * tienen entrada — la diferencia entre "no sonó nada" y "el ledger no estaba
   * corriendo" hay que poder verla antes de prometerle al usuario una captura.
   */
  function getSpan() {
    if (compasesRegistrados.length === 0) {
      return { primerCompas: null, ultimoCompas: null, compases: 0, huecos: 0 };
    }
    const primerCompas = compasesRegistrados[0].bar;
    const ultimoCompas = compasesRegistrados[compasesRegistrados.length - 1].bar;
    return {
      primerCompas,
      ultimoCompas,
      compases: compasesRegistrados.length,
      huecos: Math.max(0, (ultimoCompas - primerCompas + 1) - compasesRegistrados.length),
    };
  }

  function reset() { compasesRegistrados = []; }

  function setCapacity(compases) {
    const nueva = Math.max(16, Math.round(Number(compases) || 0));
    if (!Number.isFinite(nueva)) return capacidadEnCompases;
    capacidadEnCompases = nueva;
    if (compasesRegistrados.length > capacidadEnCompases) {
      compasesRegistrados = compasesRegistrados.slice(-capacidadEnCompases);
    }
    return capacidadEnCompases;
  }

  window.SessionLedger = {
    recordBar,
    getRange,
    getSpan,
    reset,
    setCapacity,
    PISTAS_DE_PERCUSION,
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[SessionLedger] cargado');
})();

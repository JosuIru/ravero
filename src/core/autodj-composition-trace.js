/**
 * AutoDJCompositionTrace
 * Trazabilidad ligera para saber que ruta compuso cada clip MIDI y detectar
 * duplicados/repeticion en auditorias.
 */
(function () {
  "use strict";

  function hashMidiNotes(notes = []) {
    let hash = 2166136261 >>> 0;
    const sorted = (Array.isArray(notes) ? notes : [])
      .filter(Boolean)
      .slice()
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0)
        || (Number(a.pitch ?? a.note) || 0) - (Number(b.pitch ?? b.note) || 0));
    for (let i = 0; i < sorted.length; i += 1) {
      const note = sorted[i] || {};
      const pitch = Math.max(0, Math.min(127, Math.round(Number(note.note ?? note.pitch) || 60)));
      const start = Math.max(0, Math.round(Number(note.startStep) || 0));
      const duration = Math.max(1, Math.round(Number(note.durationSteps ?? note.duration ?? note.length) || 1));
      const velocity = Math.max(1, Math.min(127, Math.round(Number(note.velocity) || 96)));
      hash ^= (pitch + (start << 1) + (duration << 2) + (velocity << 3)) >>> 0;
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
  }

  function writeTrace(clip, midiClip, info = {}) {
    if (!clip || !midiClip) return null;
    const notes = Array.isArray(midiClip.notes) ? midiClip.notes : [];
    const trace = {
      source: String(info.source || "unknown"),
      generator: String(info.generator || info.source || "unknown"),
      role: String(info.role || clip.trackId || "unknown"),
      genre: String(info.genre || window.state?.autoComposerGenre || "unknown"),
      trackId: String(clip.trackId || ""),
      clipId: String(clip.id || ""),
      midiClipId: String(clip.midiClipId || ""),
      startBar: Number(clip.startBar) || 0,
      durationBars: Math.max(1, Number(clip.durationBars) || 1),
      section: String(info.section || window.state?.autoComposerBandSection || window.state?.autoComposerMacroPhase || "unknown"),
      chordSymbol: String(info.chordSymbol || window.state?.autoComposerBandChordSymbol || ""),
      chordRootMidi: Number.isFinite(Number(info.chordRootMidi)) ? Number(info.chordRootMidi) : null,
      scale: String(info.scale || window.state?.autoComposerScale || ""),
      // SONDA DEL SHIFT (2026-08-13, fleco ambient): en el maratón, ambient tenía
      // notas que encajaban con su escala japanese DESPLAZADA — la sospecha es que
      // capas escritas bajo keyShift de modulación DISTINTOS conviven. Sin estampar
      // el shift del momento de escritura, ningún snapshot puede adjudicarlo.
      keyShift: Number(window.state?.autoComposerKeyShift) || 0,
      // PLAN TONAL (2026-08-22): la tónica de frase, la casa, la fase macro y el viaje del
      // plan en el momento de escribir. Sin esto un snapshot no puede decir si la canción
      // moduló donde debía — y el primer intento de verificarlo se quedó ciego justo aquí.
      phraseRoot: Number.isFinite(Number(window.state?.autoComposerPhraseRoot)) ? Number(window.state.autoComposerPhraseRoot) : null,
      macroBaseRoot: Number.isFinite(Number(window.state?.autoComposerMacroBaseRoot)) ? Number(window.state.autoComposerMacroBaseRoot) : null,
      macroPhase: String(window.state?.autoComposerMacroPhase || ""),
      // La sección del ARREGLO (getArrangementForStep) es otro reloj distinto del de banda
      // (autoComposerBandSection) que va en `section`: el plan tonal mira este.
      arrangementSection: String((typeof window.getArrangementForStep === "function" && window.getArrangementForStep(Number(window.state?.playbackStepCounter) || 0)?.name) || ""),
      tonalPlan: (typeof window.planTonalDeLaCancion === "function" && window.planTonalDeLaCancion()?.etiqueta) || "",
      noteCount: notes.length,
      noteHash: hashMidiNotes(notes),
      writtenAtBar: Math.floor(Math.max(0, Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16)),
      writtenAt: Date.now(),
    };
    // HISTORIAL DE ESCRITORES (2026-10-05, plan de saneamiento, tanda S3: «quién pisa a quién»). La traza solo
    // guardaba el ÚLTIMO escritor: si otro generador reescribía un clip ya compuesto, el primero desaparecía
    // sin rastro. Aquí queda la cadena (acotada a 6) cuando cambia de autor y el anterior había escrito notas.
    // Solo diagnóstico: no toca ninguna nota.
    const anterior = midiClip.__compositionTrace;
    const historial = Array.isArray(midiClip.__historialDeEscritores) ? midiClip.__historialDeEscritores : [];
    if (anterior && anterior.generator !== trace.generator && anterior.noteCount > 0 && anterior.noteHash !== trace.noteHash) {
      historial.push({ generator: anterior.generator, role: anterior.role, noteCount: anterior.noteCount, writtenAtBar: anterior.writtenAtBar });
      if (historial.length > 6) historial.shift();
    }
    trace.pisados = historial.slice();
    midiClip.__historialDeEscritores = historial;
    midiClip.__compositionTrace = trace;
    clip.__compositionTrace = trace;
    return trace;
  }

  // ── Canal auxiliar de EVENTOS DE CAPA ────────────────────────────────────
  // Las capas de DECORACIÓN (counterline, vocal-hook, signature-layers) no crean
  // un clip propio: mutan `state.clipNotes` in situ y sus notas se funden en el
  // clip cuyo trace queda etiquetado "ClipNotes". El auditor de riqueza, por eso,
  // era CIEGO a ellas (no podía responder "¿cuántos eventos de counterline por
  // género?"). Este log ligero las hace medibles sin inventarles un clip: cada capa
  // se auto-reporta con su generador, nº de eventos, género y sección. buildSnapshot
  // lo serializa → el reporter cruza esperado-vs-disparado por capa de decoración.
  let layerEventLog = [];
  function recordLayerEvents(generator, events, info = {}) {
    const eventCount = Math.max(0, Math.round(Number(events) || 0));
    if (!generator || eventCount <= 0) return;
    layerEventLog.push({
      generator: String(generator),
      events: eventCount,
      genre: String(info.genre || window.state?.autoComposerGenre || "unknown"),
      section: String(info.section || window.state?.autoComposerBandSection || window.state?.autoComposerMacroPhase || "unknown"),
      bar: Math.floor(Math.max(0, Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16)),
    });
    // Tope para no crecer sin límite en sesiones largas (presupuesto móvil).
    if (layerEventLog.length > 4000) layerEventLog = layerEventLog.slice(-2000);
  }
  function resetLayerEvents() { layerEventLog = []; }
  function getLayerEvents() { return layerEventLog.slice(); }

  // ── Traza de BATERÍA por compás (Nivel C de cobertura) ────────────────────
  // La batería NO usa midi-clips: se dispara por triggerDrumSound leyendo los arrays
  // booleanos de `state.patterns.kick/snare/hihat/...`. Por eso era INVISIBLE al trace de
  // clips — fills, rolls y variación de groove no se podían medir (gran parte de la identidad
  // de género). Esto resume el patrón FINAL del compás (densidad por track + hash del on/off
  // combinado) una sola vez por compás y fuera del scheduler de audio. El hash permite medir
  // VARIACIÓN (¿el groove cambia por sección o es el mismo loop?); la densidad, la ocupación.
  const DRUM_TRACK_KEYS = ["kick", "snare", "hihat", "clap", "tom", "tom1", "tom2", "perc", "ride", "crash", "rim", "cowbell", "shaker", "openhat"];
  let drumBarLog = [];
  function recordDrumBar(info = {}) {
    // DEDUPE por compás (2026-08-05): con el grabador por compás del secuenciador Y el
    // de run-bar (que aporta el flag fill), el mismo compás llegaría dos veces.
    const barPedido = Math.max(0, Math.round(Number(info.bar) || 0));
    const ultimo = drumBarLog[drumBarLog.length - 1];
    if (ultimo && ultimo.bar === barPedido && !info.fill) return;
    const patterns = window.state?.patterns || {};
    const density = {};
    let totalHits = 0;
    let signature = "";
    for (const trackKey of DRUM_TRACK_KEYS) {
      const steps = patterns[trackKey];
      if (!Array.isArray(steps)) continue;
      const stepCount = Math.min(16, steps.length);
      let hits = 0;
      let row = "";
      for (let i = 0; i < stepCount; i += 1) {
        // El chivato mide LO QUE SUENA, no solo la rejilla (2026-08-04): la máscara de
        // batería por fase (drum-phase-mask) veta golpes EN EL DISPARO — sin pasarla por
        // aquí, la película decía "el break sigue lleno" con el kick ya fuera, y el
        // detector arco-muerto acusaba una plana que el oído no oye.
        const vetado = (typeof window.drumPhaseGate === 'function' && !window.drumPhaseGate(trackKey, i));
        const on = (steps[i] && !vetado) ? 1 : 0;
        hits += on;
        row += on;
      }
      if (hits > 0) { density[trackKey] = hits; totalHits += hits; signature += trackKey[0] + row; }
    }
    // PLATILLOS (2026-08-22): crash y ride no viven en state.patterns sino en
    // state.crashSteps/rideSteps (los lee schedule-note). Sin esto el rastro no podía
    // decir si el crash cae en el 1 tras el fill ni si el estribillo va al ride.
    for (const [clave, pasos] of [["crash", window.state?.crashSteps], ["ride", window.state?.rideSteps]]) {
      if (!Array.isArray(pasos)) continue;
      let hits = 0; let row = "";
      for (let i = 0; i < 16; i += 1) { const on = pasos[i] ? 1 : 0; hits += on; row += on; }
      if (hits > 0) { density[clave] = hits; density[clave + "Row"] = row; totalHits += hits; signature += clave[0] + row; }
    }
    // Compás sin batería = no registramos (el "silencio intencionado" se mide por AUSENCIA
    // de entrada en ese compás, no inventando una entrada vacía).
    if (totalHits <= 0) return;
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < signature.length; i += 1) {
      hash ^= signature.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    drumBarLog.push({
      genre: String(info.genre || window.state?.autoComposerGenre || "unknown"),
      section: String(info.section || window.state?.autoComposerBandSection || window.state?.autoComposerMacroPhase || "unknown"),
      bar: Math.max(0, Math.round(Number(info.bar) || 0)),
      // EL FILL SE PERDÍA SIEMPRE (2026-08-14): `info.fill` solo lo pasa el registrador
      // de run-bar… que vive en la mitad POR-CICLO (tras el return de autoComposerBars),
      // o sea 1 de cada 8 compases. El registro que corre CADA compás es el del
      // secuenciador (run-sequencer-step) y no lleva la marca → el audit de riqueza daba
      // "0 fills" en los 65 géneros del catálogo, para siempre. Mismo tipo de ceguera que
      // resetDrumBars sin llamador. Se lee también el marcador por-compás que ya publica
      // SECTION_FILLS, así que el registro honesto no depende de quién llame.
      fill: Boolean(info.fill)
        || (Number.isFinite(Number(window.__ultimoSectionFillBar))
          && Number(window.__ultimoSectionFillBar) === Math.max(0, Math.round(Number(info.bar) || 0))),
      totalHits,
      density,
      hash: hash.toString(16).padStart(8, "0"),
    });
    if (drumBarLog.length > 4000) drumBarLog = drumBarLog.slice(-2000);
  }
  function resetDrumBars() { drumBarLog = []; }
  function getDrumBars() { return drumBarLog.slice(); }

  // ── Traza de REESCRITURAS DE ARREGLO (anti-repetición de sesión larga) ────
  // applyAutoDjArrangementMacroRewrite decide en cada límite de frase CÓMO reescribir
  // el arreglo (mode strip/rebuild/contrast/densify) y lleva un sistema anti-repetición
  // sofisticado (firma repeatSeed, ventana de 8 firmas recientes, similarHits ponderado,
  // novelty-debt que se satura). PERO nada de eso salía al snapshot: solo se veía el
  // ÚLTIMO valor en state, no la HISTORIA → no se podía responder "¿la sesión larga repite
  // el mismo arreglo o de verdad evoluciona?". Este log registra cada reescritura como una
  // serie temporal → el auditor puede medir repetición de firmas y si la anti-repetición
  // dispara (o si novelty-debt se satura = incapaz de diversificar = monotonía). Flag
  // window.ARRANGEMENT_TRACE (default true). Una entrada por reescritura, fuera del scheduler.
  let arrangementRewriteLog = [];
  function recordArrangementRewrite(info = {}) {
    arrangementRewriteLog.push({
      genre: String(info.genre || window.state?.autoComposerGenre || "unknown"),
      section: String(info.section || "unknown"),
      phase: String(info.phase || window.state?.autoComposerMacroPhase || "unknown"),
      mode: String(info.mode || "unknown"),
      signature: String(info.signature || ""),
      similarHits: Math.max(0, Math.round(Number(info.similarHits) || 0)),
      antiRepeatActive: Boolean(info.antiRepeatActive),
      noveltyApplied: Number.isFinite(Number(info.noveltyApplied)) ? Number(info.noveltyApplied) : 0,
      noveltyDebt: Number.isFinite(Number(info.noveltyDebt)) ? Number(info.noveltyDebt) : 0,
      bar: Math.floor(Math.max(0, Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16)),
    });
    if (arrangementRewriteLog.length > 2000) arrangementRewriteLog = arrangementRewriteLog.slice(-1000);
  }
  function resetArrangementRewrites() { arrangementRewriteLog = []; }
  function getArrangementRewrites() { return arrangementRewriteLog.slice(); }

  function getTraceForClip(clip) {
    if (!clip) return null;
    const midiClip = clip.midiClipId && typeof window.getMidiClip === "function"
      ? window.getMidiClip(clip.midiClipId)
      : null;
    return midiClip?.__compositionTrace || clip.__compositionTrace || null;
  }

  function buildSnapshot() {
    const arrangementState = window.arrangementState || {};
    if (Array.isArray(arrangementState.clips)) {
      arrangementState.clips.forEach((clip) => {
        if (!clip || !window.esClipDelMotor(clip) || clip.__compositionTrace) return;
        const trackId = String(clip.trackId || "");
        if (/(kick|snare|hat|clap|perc|drum|tom|cymbal|bass|sub|808|reese)/i.test(trackId)) return;
        const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
        if (!midiClip || midiClip.__compositionTrace || !Array.isArray(midiClip.notes) || midiClip.notes.length === 0) return;
        writeTrace(clip, midiClip, {
          source: "snapshot-preserved-midi",
          generator: "PreservedMidi",
          role: trackId || "melodic",
          genre: window.state?.autoComposerGenre || "unknown",
        });
      });
    }
    const clips = Array.isArray(arrangementState.clips)
      ? arrangementState.clips.map((clip) => ({ ...clip }))
      : [];
    const midiStore = window.midiClips || {};
    const midiClips = {};
    Object.keys(midiStore).forEach((id) => {
      const midi = midiStore[id];
      if (!midi || typeof midi !== "object") return;
      midiClips[id] = {
        ...midi,
        notes: Array.isArray(midi.notes) ? midi.notes.map((note) => ({ ...note })) : [],
        __compositionTrace: midi.__compositionTrace ? { ...midi.__compositionTrace } : null,
      };
    });
    return {
      state: {
        autoComposerGenre: window.state?.autoComposerGenre,
        autoComposerSuenoMode: window.state?.autoComposerSuenoMode,
        autoComposerOrbitaMode: window.state?.autoComposerOrbitaMode,
        autoComposerScale: window.state?.autoComposerScale,
        // ALTURA de la canción, no solo su color: sin estos tres campos el snapshot dice
        // en qué MODO está la canción pero no en qué TONO, y ninguna auditoría podía
        // distinguir "el motor transpone" de "todo cae al C por defecto de
        // getTrackBaseNote" (bass 36 / pad 48 / lead 60, todos C). Ver eval:patologias.
        autoComposerPhraseRoot: window.state?.autoComposerPhraseRoot,
        // PLAN TONAL (2026-08-22): casa original, diario de cambios de casa y plan vigente.
        autoComposerMacroBaseRoot: window.state?.autoComposerMacroBaseRoot,
        // Dominantes secundarias (band-composer): calidades forzadas de la progresión vigente.
        autoComposerBandChordQualities: window.state?.autoComposerBandChordQualities || null,
        autoComposerBandProgression: window.state?.autoComposerBandProgression || null,
        autoComposerBandDrumLog: Array.isArray(window.state?.autoComposerBandDrumLog) ? window.state.autoComposerBandDrumLog.slice() : [],
        bassGateStats: window.__bassGateStats ? { ...window.__bassGateStats } : null,
        pedalStats: window.__pedalStats ? { ...window.__pedalStats } : null,
        kickTuneStats: window.__kickTuneStats ? { ...window.__kickTuneStats } : null,
        autoComposerBandSection: window.state?.autoComposerBandSection || null,
        autoComposerBandChordSymbol: window.state?.autoComposerBandChordSymbol || null,
        autoComposerTonalLog: Array.isArray(window.state?.autoComposerTonalLog) ? window.state.autoComposerTonalLog.slice() : [],
        autoComposerTonalPlan: (typeof window.planTonalDeLaCancion === "function" && window.planTonalDeLaCancion()?.etiqueta) || "",
        autoComposerBandChordRoot: window.state?.autoComposerBandChordRoot,
        autoComposerKeyShift: window.state?.autoComposerKeyShift,
        autoComposerSongLengthBars: window.state?.autoComposerSongLengthBars,
        // 2026-09-07: la CANCIÓN es el ciclo efectivo (reloj unificado), no los 64 declarados;
        // sin esto eval:ficha tenía que inferir el largo por la vuelta a la intro.
        autoComposerEffectiveCycleBars: window.state?.autoComposerEffectiveCycleBars,
        autoComposerLongFormBars: window.state?.autoComposerLongFormBars,
        autoComposerSongCounter: window.state?.autoComposerSongCounter,
        autoComposerSongRecipe: window.state?.autoComposerSongRecipe ? { ...window.state.autoComposerSongRecipe } : null,
        // Los grados que phrase-plan publica (2026-08-04): son la fuente de la progresión
        // por compás en no-banda; sin verlos en el snapshot, "¿por qué este género no
        // sigue su receta?" no se puede adjudicar entre "no publica" y "no consume".
        activeProgressionDegrees: Array.isArray(window.state?.activeProgressionDegrees)
          ? [...window.state.activeProgressionDegrees] : null,
        // Sello de frescura de la publicación (phrase-plan): canción+género en que se
        // publicó — sin él, unos grados rancios de otro género pasan por autoridad.
        activeProgressionStamp: window.state?.activeProgressionStamp
          ? { ...window.state.activeProgressionStamp } : null,
        // La CONGELADA POR CANCIÓN (2026-08-14): lo que bajo/acordes consumen de verdad
        // es la foto congelada (__progresionCongeladaCancion), no los grados vivos —
        // deephouse midió el bajo en período 2 ([0,4]) con los grados vivos en [0,1,4,3]
        // y sin serializar la congelada no se puede adjudicar dónde se pierde la promesa.
        progresionCongeladaCancion: window.state?.__progresionCongeladaCancion
          ? { ...window.state.__progresionCongeladaCancion } : null,
        // La AUTORIDAD DE BANDA (2026-08-04): en los géneros de banda la progresión que
        // de verdad se consume es bandState.currentProgression (vamp por canción/tabla
        // por sección) — la receta ni se lee (esGeneroDeBandaProg la puentea). Sin verla
        // en el snapshot, el detector de armonía inerte comparaba ska/soul/reggae contra
        // una receta que nadie consume → 66 acusaciones falsas en el maratón de radio.
        bandProgression: (window.BandComposer && window.BandComposer.bandState
          && Array.isArray(window.BandComposer.bandState.currentProgression))
          ? [...window.BandComposer.bandState.currentProgression] : null,
        bandSongProgression: (window.BandComposer && window.BandComposer.bandState
          && Array.isArray(window.BandComposer.bandState.songProgression))
          ? [...window.BandComposer.bandState.songProgression] : null,
        autoComposerSongSpace: window.state?.autoComposerSongSpace ? { ...window.state.autoComposerSongSpace } : null,
        autoComposerSongVariant: window.state?.autoComposerSongVariant,
        // LA INTENCIÓN DECLARADA (2026-08-03): EmotionEngine tira una emoción por canción
        // y con ella un contrato de 5 números (modos, tempoBias, dynamics, dissonance,
        // contour). Sin llevarla al snapshot, ninguna auditoría podía preguntar lo único
        // falsable del terreno artístico: si LLEGA al sonido lo que la canción se propuso.
        // La consume scripts/eval/auditoria-artistica.js.
        autoComposerSongEmotion: window.state?.autoComposerSongEmotion,
        autoComposerSessionLeadBank: window.state?.autoComposerSessionLeadBank,
        autoComposerSessionLeadPreset: window.state?.autoComposerSessionLeadPreset,
        autoComposerSessionLeadGenre: window.state?.autoComposerSessionLeadGenre,
        autoComposerAmpTone: window.state?.autoComposerAmpTone ? { ...window.state.autoComposerAmpTone } : null,
        hardtechnoVariant: window.state?.hardtechnoVariant,
        bpm: window.state?.bpm,
      },
      arrangementState: {
        enabled: Boolean(arrangementState.enabled),
        length: Number(arrangementState.length) || 0,
        loopEnabled: Boolean(arrangementState.loopEnabled),
        loopStart: Number(arrangementState.loopStart) || 0,
        loopEnd: Number(arrangementState.loopEnd) || 0,
        clips,
      },
      midiClips,
      // El GRAVE DELEGADO (r346): en los electrónicos con bass_synth y sin bass, el clip
      // MIDI de bajo se vacía A PROPÓSITO y el grave va por la ruta de patrón
      // (triggerBass), invisible para los clips de este snapshot. Sin este campo,
      // eval:patologias acusaba "rol-sin-notas ALTA" al bajo de 17 géneros que SÍ suenan
      // (adjudicado 2026-08-01: espía sobre triggerBass = 259 llamadas/45 s en acid).
      bassDelegadoAlSinte: typeof window.elGraveLoLlevaElSintetico === "function"
        ? window.elGraveLoLlevaElSintetico("bass") === true : false,
      runtimeInspector: window.AutoDJRuntimeInspector?.exportReport
        ? window.AutoDJRuntimeInspector.exportReport({ limits: { tracks: 60, voices: 60, warnings: 30 } })
        : null,
      layerEvents: layerEventLog.slice(),
      drumBars: drumBarLog.slice(),
      arrangementRewrites: arrangementRewriteLog.slice(),
      audioNodeCensus: (window.AudioNodeCensus && typeof window.AudioNodeCensus.getStats === "function")
        ? window.AudioNodeCensus.getStats()
        : null,
      professionalSystems: (window.ProfessionalSystems && typeof window.ProfessionalSystems.getSystemStats === "function")
        ? window.ProfessionalSystems.getSystemStats()
        : null,
      createdAt: new Date().toISOString(),
    };
  }

  // EL COMPOSITOR DEL ESTILO CONSERVA SU CLIP (2026-10-05, usuario: «se va escuchando cada vez más denso y con menor
  // calidad»). generateMelodyForClip tira un dado en CADA refresco (symbolic-composer, LEARNED_MELODY_CHANCE 0,9 →
  // null el 10 %) y, al «pasar», la ruta genérica del enrutador (ClipNotes / PatternFallback) reescribía el clip que el
  // compositor ya había escrito con una copia de state.clipNotes a una nota por paso — hasta 16-32 notas por compás,
  // sin tope, y esa semilla engorda con las capas de decoración. Medido con `npm run pisotones`: dnb ×18, flamenco
  // ×14, reggae ×13-14, trance ×15, minimal ×12. Cuantos más refrescos, más clips densos: la degradación con el
  // tiempo. El enrutador pregunta esto justo antes de la ruta genérica. Knob: window.CONSERVAR_COMPOSITOR = false.
  const COMPOSITORES_DEL_ESTILO = /MelodyGenerator|Falseta|Maqam|Jazz|Pentatonic|ProcesoTechno|PhraseBank|AcidLine|Orchestral/;
  function compositorConservaSuClip(midiClip) {
    if (window.CONSERVAR_COMPOSITOR === false || !midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    const traza = midiClip.__compositionTrace;
    return Boolean(traza && COMPOSITORES_DEL_ESTILO.test(String(traza.generator || '')));
  }

  window.AutoDJCompositionTrace = {
    compositorConservaSuClip,
    hashMidiNotes,
    writeTrace,
    getTraceForClip,
    buildSnapshot,
    recordLayerEvents,
    resetLayerEvents,
    getLayerEvents,
    recordDrumBar,
    resetDrumBars,
    getDrumBars,
    recordArrangementRewrite,
    resetArrangementRewrites,
    getArrangementRewrites,
  };
})();

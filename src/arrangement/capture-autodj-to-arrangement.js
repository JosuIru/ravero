/**
 * CAPTURAR EL DIRECTO — convertir lo que acaba de sonar en canción editable.
 *
 * Es el paso donde el ledger de sesión y la propiedad de clips sirven para algo:
 * `SessionLedger` guarda lo que sonó compás a compás, `ClipOwnership` distingue lo que
 * el motor puede pisar de lo que ya es del usuario, y esto coge un tramo del primero y
 * lo deja escrito en el arrangement con la marca del segundo.
 *
 * LO QUE HAY QUE ENTENDER PARA LEER ESTO. Capturar NO es marcar clips: los clips del
 * directo son de un compás y su MIDI se reescribe constantemente, así que "marcar" uno
 * salvaría el envase y perdería el contenido. Lo que se hace es CONSTRUIR material
 * nuevo a partir del registro:
 *
 *   - Melódicas → un midiClip nuevo por pista, de `bars` compases, con las notas de
 *     cada compás desplazadas a su sitio. Editable en piano roll de una sentada.
 *   - Percusión → clips de patrón. Como un patrón dura un compás, se agrupan los
 *     compases consecutivos con la MISMA fila en un solo clip (en techno el kick suele
 *     ser el mismo durante decenas de compases: sin agrupar saldrían cientos de clips
 *     de un compás y el arrangement quedaría inservible).
 *
 * LO QUE SE CONGELA ADEMÁS DE LAS NOTAS. El timbre y la mezcla los gobierna el género
 * ACTIVO, no el clip. Un lead capturado en asiandub, oído con la rotación ya en techno,
 * sonaría a otra cosa — "editable" sería cierto y "suena como lo que oí", falso. Por eso
 * se guarda el instrumento de cada pista y el volumen de su canal en el momento de
 * capturar.
 *
 * LO QUE NO SE CAPTURA, Y HAY QUE DECIRLO. Crash y ride no tienen pista de arrangement:
 * viven en `state.crashSteps`/`rideSteps` y los dispara schedule-note leyendo el estado
 * global. Sus filas se guardan como metadata del clip (`__platillosCapturados`) para no
 * perder el dato, pero HOY no se reproducen desde ahí. Sale en los avisos del informe:
 * una función que finge éxito es peor que una que dice qué se dejó fuera.
 */
(function() {
  'use strict';

  const PASOS_FALLBACK = 16;

  function pasosPorCompas() {
    const pasos = Number(window.STEPS);
    return Number.isFinite(pasos) && pasos > 0 ? pasos : PASOS_FALLBACK;
  }

  function esPistaDePercusion(trackId) {
    const percusion = window.SessionLedger?.PISTAS_DE_PERCUSION;
    return Array.isArray(percusion) && percusion.includes(trackId);
  }

  function clipsQueSolapan(compasInicial, compases, filtro) {
    const clips = Array.isArray(window.arrangementState?.clips) ? window.arrangementState.clips : [];
    const final = compasInicial + compases;
    return clips.filter((clip) => {
      if (!filtro(clip)) return false;
      const inicio = Number(clip.startBar) || 0;
      const fin = inicio + Math.max(1, Number(clip.durationBars) || 1);
      return inicio < final && fin > compasInicial;
    });
  }

  /**
   * Retira los clips que el motor todavía puede pisar y que estorban en el destino.
   * Lo YA capturado no se toca aquí: borrar el trabajo de alguien no puede ser el
   * efecto colateral de repetir una llamada. Quien quiera rehacerlo lo pide explícito.
   */
  function despejarDestino(compasInicial, compases, avisos) {
    const estorban = clipsQueSolapan(compasInicial, compases, window.esClipReescribiblePorElMotor);
    let retirados = 0;
    for (const clip of estorban) {
      if (typeof window.removeClip === "function" && window.removeClip(clip.id)) retirados += 1;
    }
    if (retirados > 0 && estorban.length !== retirados) {
      avisos.push(`${estorban.length - retirados} clip(s) del directo no se pudieron retirar del destino.`);
    }
    return retirados;
  }

  // ── Melódicas ────────────────────────────────────────────────────────────
  function capturarPistaMelodica(trackId, compasesDelLedger, compasInicial, destino, compases, avisos) {
    const pasos = pasosPorCompas();
    const notas = [];
    let instrumento = null;
    let traza = null;

    for (const entrada of compasesDelLedger) {
      const registro = entrada.pistas?.[trackId];
      if (!registro) continue;
      const desplazamiento = (entrada.bar - compasInicial) * pasos;
      for (const nota of registro.notas) {
        notas.push({
          id: crypto.randomUUID?.() || `note_${notas.length}_${nota.pitch}_${desplazamiento}`,
          pitch: nota.pitch,
          startStep: desplazamiento + nota.startStep,
          durationSteps: nota.durationSteps,
          velocity: nota.velocity,
          selected: false,
        });
      }
      if (!instrumento && registro.instrumento) instrumento = registro.instrumento;
      if (!traza && registro.traza) traza = registro.traza;
    }
    if (notas.length === 0) return null;

    if (typeof window.createMidiClip !== "function" || typeof window.upsertMidiClip !== "function") {
      avisos.push(`Sin API de midiClips: la pista ${trackId} no se pudo capturar.`);
      return null;
    }
    const midiClip = window.createMidiClip(compases * pasos);
    midiClip.name = `${trackId} capturado ${destino}`;
    midiClip.notes = notas;
    midiClip.modifiedAt = Date.now();
    if (traza) midiClip.__compositionTrace = traza;
    window.upsertMidiClip(midiClip);

    const patternId = Number(window.state?.selectedPatternIndex?.[trackId]) || 0;
    const clip = window.addClip(trackId, patternId, destino, compases, { silent: true });
    if (!clip) {
      avisos.push(`No se pudo crear el clip de ${trackId} en el compás ${destino} (colisión).`);
      return null;
    }
    clip.midiClipId = midiClip.id;
    if (instrumento) clip.instrument = instrumento;
    if (traza) clip.__compositionTrace = traza;
    clip.__mezclaCapturada = congelarMezcla(trackId);
    window.ClipOwnership.marcarComoCapturado(clip);
    return { trackId, notas: notas.length, clipId: clip.id };
  }

  /** El volumen del canal en el momento de capturar: el género activo lo mueve después. */
  function congelarMezcla(trackId) {
    const canal = window.state?.channels?.[trackId];
    if (!canal) return null;
    return {
      volumen: Number(canal.volume),
      silenciado: Boolean(canal.muted),
      instrumento: String(canal.instrument || ""),
    };
  }

  // ── Percusión ────────────────────────────────────────────────────────────
  /** Tramos consecutivos con la misma fila: un clip por tramo, no por compás. */
  function agruparTramosIguales(compasesDelLedger, trackId, compasInicial, compases) {
    const filaPorCompas = new Map();
    for (const entrada of compasesDelLedger) {
      const fila = entrada.percusion?.[trackId];
      if (fila) filaPorCompas.set(entrada.bar, fila);
    }
    if (filaPorCompas.size === 0) return [];

    const tramos = [];
    let actual = null;
    for (let i = 0; i < compases; i += 1) {
      const fila = filaPorCompas.get(compasInicial + i) || null;
      if (actual && actual.fila === fila) { actual.compases += 1; continue; }
      if (actual && actual.fila) tramos.push(actual);
      actual = fila ? { desplazamiento: i, compases: 1, fila } : null;
    }
    if (actual && actual.fila) tramos.push(actual);
    return tramos;
  }

  function capturarPistaDePercusion(trackId, compasesDelLedger, compasInicial, destino, compases, avisos) {
    const tramos = agruparTramosIguales(compasesDelLedger, trackId, compasInicial, compases);
    if (tramos.length === 0) return null;
    if (typeof window.appendPatternEntry !== "function" || typeof window.createEmptyPattern !== "function") {
      avisos.push(`Sin API de patrones: la pista ${trackId} no se pudo capturar.`);
      return null;
    }

    const pasos = pasosPorCompas();
    let clipsCreados = 0;
    let primerClipId = null;
    for (const tramo of tramos) {
      const patron = window.createEmptyPattern(pasos);
      patron.name = `${trackId} capturado ${destino + tramo.desplazamiento}`;
      for (let paso = 0; paso < pasos; paso += 1) {
        patron.steps[paso] = tramo.fila[paso] === '1' ? 1 : 0;
      }
      const patternId = window.appendPatternEntry(trackId, patron, { persist: false });
      if (patternId === null || patternId === undefined) continue;

      const clip = window.addClip(trackId, patternId, destino + tramo.desplazamiento, tramo.compases, { silent: true });
      if (!clip) {
        avisos.push(`No se pudo crear el clip de ${trackId} en el compás ${destino + tramo.desplazamiento}.`);
        continue;
      }
      clip.__mezclaCapturada = congelarMezcla(trackId);
      window.ClipOwnership.marcarComoCapturado(clip);
      if (!primerClipId) primerClipId = clip.id;
      clipsCreados += 1;
    }
    return clipsCreados > 0 ? { trackId, tramos: clipsCreados, clipId: primerClipId } : null;
  }

  /** Crash y ride: se guarda el dato aunque hoy no se reproduzca desde el clip. */
  function guardarPlatillos(compasesDelLedger, compasInicial) {
    const porCompas = {};
    for (const entrada of compasesDelLedger) {
      const crash = entrada.percusion?.crash;
      const ride = entrada.percusion?.ride;
      if (!crash && !ride) continue;
      porCompas[entrada.bar - compasInicial] = { crash: crash || null, ride: ride || null };
    }
    return Object.keys(porCompas).length > 0 ? porCompas : null;
  }

  // ── API ──────────────────────────────────────────────────────────────────

  /**
   * Convierte un tramo del directo en clips editables.
   *
   * @param {number} opciones.startBar  primer compás a capturar (por defecto, los
   *                                    últimos `bars` que haya registrados)
   * @param {number} opciones.bars      cuántos compases (por defecto 32)
   * @param {number} opciones.targetStartBar  dónde dejarlos (por defecto, su sitio)
   * @returns informe con lo capturado y, sobre todo, con lo que NO se pudo capturar
   */
  function captureAutoDjToArrangement(opciones = {}) {
    const avisos = [];
    if (!window.SessionLedger || typeof window.SessionLedger.getRange !== "function") {
      return { ok: false, error: "El ledger de sesión no está disponible.", avisos };
    }
    if (!window.ClipOwnership || typeof window.addClip !== "function") {
      return { ok: false, error: "Falta la API de arrangement (addClip/ClipOwnership).", avisos };
    }

    const registrado = window.SessionLedger.getSpan();
    if (!registrado.compases) {
      return { ok: false, error: "No hay nada registrado todavía: reproduce unos compases antes.", avisos };
    }

    const compases = Math.max(1, Math.round(Number(opciones.bars) || 32));
    const compasInicial = Number.isFinite(Number(opciones.startBar))
      ? Math.max(0, Math.round(Number(opciones.startBar)))
      : Math.max(registrado.primerCompas, registrado.ultimoCompas - compases + 1);
    const destino = Number.isFinite(Number(opciones.targetStartBar))
      ? Math.max(0, Math.round(Number(opciones.targetStartBar)))
      : compasInicial;

    const compasesDelLedger = window.SessionLedger.getRange(compasInicial, compases);
    if (compasesDelLedger.length === 0) {
      return { ok: false, error: `No hay compases registrados en [${compasInicial}, ${compasInicial + compases}).`, avisos };
    }
    // Un tramo con huecos se captura igual, pero el usuario tiene que saber que lo
    // que reciba no es continuo: prometerle 32 compases y darle 19 es peor que avisar.
    const huecos = compases - compasesDelLedger.length;
    if (huecos > 0) {
      avisos.push(`${huecos} de los ${compases} compases no estaban registrados (silencio o ledger arrancado tarde).`);
    }

    // RECAPTURAR EL MISMO TRAMO: sin esto, addClip rechazaba clip a clip por colisión y
    // la llamada devolvía ok:false con una lista de avisos crípticos. Es una pregunta de
    // producto, no un error: ¿rehago lo que ya capturé aquí, perdiendo lo que haya editado?
    const yaCapturados = clipsQueSolapan(destino, compases,
      (clip) => window.ClipOwnership.esClipDelMotor(clip) && !window.esClipReescribiblePorElMotor(clip));
    if (yaCapturados.length > 0) {
      if (!opciones.reemplazar) {
        return {
          ok: false,
          error: `Los compases [${destino}, ${destino + compases}) ya tienen ${yaCapturados.length} clip(s) capturados. `
            + "Vuelve a llamar con { reemplazar: true } para rehacerlos, o pasa targetStartBar para dejarlos en otro sitio.",
          yaCapturados: yaCapturados.length,
          avisos,
        };
      }
      let reemplazados = 0;
      for (const clip of yaCapturados) {
        if (typeof window.removeClip === "function" && window.removeClip(clip.id)) reemplazados += 1;
      }
      avisos.push(`Se reemplazaron ${reemplazados} clip(s) capturados que ya ocupaban el destino.`);
    }

    const clipsRetirados = despejarDestino(destino, compases, avisos);

    // Qué pistas aparecen en el tramo, y de qué tipo.
    const melodicas = new Set();
    const percusion = new Set();
    for (const entrada of compasesDelLedger) {
      for (const trackId of Object.keys(entrada.pistas || {})) melodicas.add(trackId);
      for (const trackId of Object.keys(entrada.percusion || {})) {
        if (trackId === 'crash' || trackId === 'ride') continue; // sin pista propia
        if (esPistaDePercusion(trackId)) percusion.add(trackId);
      }
    }

    const capturadasMelodicas = [];
    for (const trackId of melodicas) {
      const resultado = capturarPistaMelodica(trackId, compasesDelLedger, compasInicial, destino, compases, avisos);
      if (resultado) capturadasMelodicas.push(resultado);
    }
    const capturadasDePercusion = [];
    for (const trackId of percusion) {
      const resultado = capturarPistaDePercusion(trackId, compasesDelLedger, compasInicial, destino, compases, avisos);
      if (resultado) capturadasDePercusion.push(resultado);
    }

    const platillos = guardarPlatillos(compasesDelLedger, compasInicial);
    if (platillos) {
      const primerClip = capturadasDePercusion[0];
      if (primerClip && typeof window.getClipById === "function") {
        const clip = window.getClipById(primerClip.clipId);
        if (clip) clip.__platillosCapturados = platillos;
      }
      avisos.push("Crash y ride se guardaron como metadata: hoy NO se reproducen desde el clip capturado.");
    }

    if (typeof window.savePatternBankToStorage === "function") window.savePatternBankToStorage();
    if (typeof window.notifyArrangementClipMutation === "function") window.notifyArrangementClipMutation({});
    if (typeof window.updateArrangementUI === "function") window.updateArrangementUI();
    if (typeof window.saveArrangementToStorage === "function") window.saveArrangementToStorage();

    const informe = {
      ok: capturadasMelodicas.length + capturadasDePercusion.length > 0,
      compasInicial,
      destino,
      compases,
      compasesRegistrados: compasesDelLedger.length,
      genero: compasesDelLedger[0].genero,
      clipsDelDirectoRetirados: clipsRetirados,
      melodicas: capturadasMelodicas,
      percusion: capturadasDePercusion,
      notasTotales: capturadasMelodicas.reduce((suma, pista) => suma + pista.notas, 0),
      avisos,
    };
    if (!informe.ok) informe.error = "El tramo no tenía material capturable.";
    return informe;
  }

  window.captureAutoDjToArrangement = captureAutoDjToArrangement;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[CaptureAutoDj] cargado');
})();

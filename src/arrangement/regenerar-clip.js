/**
 * REGENERAR UN CLIP — "esta idea no, dame otra", sin rehacer la canción entera.
 *
 * QUÉ ES REALISTA PROMETER AQUÍ. `refreshAutoDjManagedClipMidi` usa `Math.random` en 35
 * sitios, así que una regeneración NO es reproducible: pedir "la misma variación otra
 * vez" no se puede cumplir sin sembrar todo ese camino, y fingir que sí lo hace sería
 * peor que no ofrecerlo. Lo que sí se puede garantizar, y es lo que de verdad hace falta
 * cuando uno prueba variantes, es que **nada se pierda**: cada regeneración guarda la
 * versión anterior y se puede volver atrás tantas veces como se avanzó.
 *
 * LOS MODOS. 'otra' deja al generador hacer lo suyo. Los demás son post-proceso
 * determinista sobre lo que devuelva, que es la parte que sí está bajo control:
 *   'simple'  — quita las notas de relleno y deja el esqueleto
 *   'intenso' — dobla las notas largas en dos
 *   'ritmo'   — respeta DÓNDE caían las notas y cambia cuáles son
 *   'melodia' — respeta QUÉ notas son y cambia dónde caen
 *
 * CÓMO REGENERA. El clip vuelve a 'live' un instante, se le borran los sellos que le
 * dicen al motor "ya estás al día" (`__genRoot`, `__genGenre`, `__genSong`) y el sello
 * de edición manual, se le pide al motor que lo reescriba, y se le devuelve su estado de
 * propiedad. Si el motor se niega a escribir, se restaura la versión previa: una función
 * que deja el clip vacío y dice "listo" es exactamente el fallo que hay que evitar.
 */
(function() {
  'use strict';

  const MAXIMO_DE_VERSIONES = 8;

  function clonarNotas(notas) {
    return (Array.isArray(notas) ? notas : []).map((nota) => ({ ...nota }));
  }

  function guardarVersion(clip, midiClip) {
    if (!clip.__versionesDeNotas) clip.__versionesDeNotas = [];
    clip.__versionesDeNotas.push(clonarNotas(midiClip.notes));
    if (clip.__versionesDeNotas.length > MAXIMO_DE_VERSIONES) clip.__versionesDeNotas.shift();
  }

  // ── Post-proceso por modo ────────────────────────────────────────────────

  /** Se queda con las notas que caen en pulso fuerte: el esqueleto de la frase. */
  function simplificar(notas, pasosPorCompas) {
    const pulso = Math.max(1, Math.round(pasosPorCompas / 4));
    const esqueleto = notas.filter((nota) => Number(nota.startStep) % pulso === 0);
    // Nunca devolver un clip mudo: si el esqueleto se queda en nada, no se simplifica.
    return esqueleto.length >= 2 ? esqueleto : notas;
  }

  /** Parte en dos las notas que duran más de un pulso: la misma idea, más movida. */
  function intensificar(notas, pasosPorCompas) {
    const pulso = Math.max(1, Math.round(pasosPorCompas / 4));
    const resultado = [];
    for (const nota of notas) {
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      if (duracion < pulso * 2) { resultado.push(nota); continue; }
      const mitad = Math.floor(duracion / 2);
      resultado.push({ ...nota, durationSteps: mitad });
      resultado.push({
        ...nota,
        id: `${nota.id || 'nota'}_eco`,
        startStep: Math.round(Number(nota.startStep) || 0) + mitad,
        durationSteps: duracion - mitad,
      });
    }
    return resultado;
  }

  /** Alturas nuevas sobre el ritmo viejo: las posiciones de `previas` mandan. */
  function respetarRitmo(previas, nuevas) {
    if (previas.length === 0 || nuevas.length === 0) return nuevas;
    return previas.map((nota, indice) => ({
      ...nota,
      pitch: nuevas[indice % nuevas.length].pitch,
    }));
  }

  /** Ritmo nuevo sobre las alturas viejas: los pitches de `previas` mandan. */
  function respetarMelodia(previas, nuevas) {
    if (previas.length === 0 || nuevas.length === 0) return nuevas;
    return nuevas.map((nota, indice) => ({
      ...nota,
      pitch: previas[indice % previas.length].pitch,
    }));
  }

  // ── API ──────────────────────────────────────────────────────────────────

  function regenerarClipDelMotor(clipId, opciones = {}) {
    const modo = String(opciones.modo || 'otra');
    const clip = typeof window.getClipById === "function" ? window.getClipById(clipId) : null;
    if (!clip) return { ok: false, error: "No existe ese clip." };
    if (!window.ClipOwnership || !window.ClipOwnership.esClipDelMotor(clip)) {
      return { ok: false, error: "Este clip no lo escribió el Auto DJ: no hay generador al que pedirle otra versión." };
    }
    if (typeof window.refreshAutoDjManagedClipMidi !== "function") {
      return { ok: false, error: "El generador de clips no está disponible." };
    }
    const midiClip = typeof window.getMidiClip === "function" ? window.getMidiClip(clip.midiClipId) : null;
    if (!midiClip) return { ok: false, error: "El clip no tiene MIDI que regenerar." };

    const notasPrevias = clonarNotas(midiClip.notes);
    guardarVersion(clip, midiClip);

    const estadoPrevio = window.ClipOwnership.estadoDeEdicion(clip);
    const selloManualPrevio = midiClip.__edicionManual;

    // Devolverlo al motor lo justo para que acepte reescribirlo.
    clip.editState = 'live';
    delete midiClip.__edicionManual;
    clip.__genRoot = undefined;
    clip.__genGenre = undefined;
    clip.__genSong = undefined;
    clip.__lastRegenBar = undefined;

    let escribio = false;
    try {
      escribio = Boolean(window.refreshAutoDjManagedClipMidi(clip));
    } catch (error) {
      escribio = false;
    }

    // Restaurar la propiedad SIEMPRE, salga bien o mal: dejar un clip capturado en
    // estado 'live' por una excepción sería entregárselo al motor a espaldas del usuario.
    clip.editState = estadoPrevio;
    if (estadoPrevio !== 'live' && selloManualPrevio) midiClip.__edicionManual = selloManualPrevio;

    const notasNuevas = clonarNotas(midiClip.notes);
    if (!escribio || notasNuevas.length === 0) {
      midiClip.notes = notasPrevias;
      midiClip.modifiedAt = Date.now();
      if (clip.__versionesDeNotas) clip.__versionesDeNotas.pop();
      return { ok: false, error: "El generador no escribió nada; se restauró la versión anterior.", modo };
    }

    const pasosPorCompas = Number(window.STEPS) || 16;
    let resultado = notasNuevas;
    if (modo === 'simple') resultado = simplificar(notasNuevas, pasosPorCompas);
    else if (modo === 'intenso') resultado = intensificar(notasNuevas, pasosPorCompas);
    else if (modo === 'ritmo') resultado = respetarRitmo(notasPrevias, notasNuevas);
    else if (modo === 'melodia') resultado = respetarMelodia(notasPrevias, notasNuevas);

    midiClip.notes = resultado;
    midiClip.modifiedAt = Date.now();
    if (typeof window.normalizeMidiClipNotePositionsInClip === "function") {
      window.normalizeMidiClipNotePositionsInClip(midiClip);
    }
    if (typeof window.schedulePianoRollUiUpdate === "function") window.schedulePianoRollUiUpdate();
    if (typeof window.updateArrangementUI === "function") window.updateArrangementUI();

    return {
      ok: true,
      modo,
      trackId: clip.trackId,
      notasAntes: notasPrevias.length,
      notasDespues: resultado.length,
      versionesGuardadas: clip.__versionesDeNotas?.length || 0,
      generador: midiClip.__compositionTrace?.generator || null,
    };
  }

  /** Vuelve a la versión anterior. Se puede encadenar hasta agotar el historial. */
  function deshacerRegeneracionDeClip(clipId) {
    const clip = typeof window.getClipById === "function" ? window.getClipById(clipId) : null;
    if (!clip) return { ok: false, error: "No existe ese clip." };
    const versiones = clip.__versionesDeNotas;
    if (!Array.isArray(versiones) || versiones.length === 0) {
      return { ok: false, error: "Este clip no tiene versiones anteriores guardadas." };
    }
    const midiClip = typeof window.getMidiClip === "function" ? window.getMidiClip(clip.midiClipId) : null;
    if (!midiClip) return { ok: false, error: "El clip no tiene MIDI." };

    midiClip.notes = versiones.pop();
    midiClip.modifiedAt = Date.now();
    if (typeof window.schedulePianoRollUiUpdate === "function") window.schedulePianoRollUiUpdate();
    if (typeof window.updateArrangementUI === "function") window.updateArrangementUI();
    return { ok: true, notas: midiClip.notes.length, versionesRestantes: versiones.length };
  }

  window.regenerarClipDelMotor = regenerarClipDelMotor;
  window.deshacerRegeneracionDeClip = deshacerRegeneracionDeClip;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[RegenerarClip] cargado');
})();

/**
 * PERSISTIR EL MIDI DEL MATERIAL DEL USUARIO.
 *
 * EL AGUJERO QUE TAPA. El arrangement guardaba sus clips enteros en localStorage, pero el
 * store de midiClips (piano-roll-subsystem) vivía SOLO en memoria: nadie lo serializaba.
 * Al recargar, un clip conservaba su `midiClipId` y el midiClip al que apuntaba ya no
 * existía, así que el sistema le fabricaba uno de relleno. Traducido: capturabas 16
 * compases del directo, recargabas, y las notas no estaban. La captura era una demo que
 * funcionaba hasta cerrar la pestaña.
 *
 * QUÉ SE GUARDA Y QUÉ NO. Solo el MIDI de los clips que el motor ya NO puede reescribir:
 * capturados, bloqueados y los dibujados a mano. El material en vivo se regenera solo en
 * el siguiente compás, así que persistirlo sería gastar cuota en algo que se va a pisar
 * de todos modos — y son la inmensa mayoría de los clips en una sesión de radio.
 *
 * CUOTA. localStorage ronda los 5 MB para TODO el proyecto (patrones, mezcla, presets),
 * así que esto se limita solo: se guarda hasta LIMITE_DE_BYTES y, si no cabe todo, se
 * conservan los clips más recientes y se avisa por consola con cuántos se quedaron
 * fuera. Un guardado que desborda la cuota tira una excepción que puede llevarse por
 * delante el guardado del arrangement entero; perder los más viejos es preferible a eso,
 * pero perderlos EN SILENCIO no.
 */
(function() {
  'use strict';

  const CLAVE = 'neon-grid-midi-clips-v1';
  const LIMITE_DE_BYTES = 2 * 1024 * 1024;

  function esMaterialDelUsuario(clip) {
    if (!clip) return false;
    if (typeof window.esClipReescribiblePorElMotor !== 'function') return false;
    if (window.esClipReescribiblePorElMotor(clip)) return false; // en vivo: se regenera
    return Boolean(String(clip.midiClipId || '').trim());
  }

  // LO QUE ESTÁ ENTRE DOS CELDAS TAMBIÉN SE GUARDA (2026-11-05, fase 2 de la resolución en ticks; PLAN-PARTITURA-VERTICAL
  // §3 T1). Se guardaba `round(startStep)` y nada más: una nota que el editor dejó entre dos celdas (snap 1/32, humanize:
  // `subStep`) volvía a la celda entera al recargar, y un clip en ticks (ResolucionDeClip, 480 por negra) perdería su
  // verdad. Campos opcionales —un clip de pasos se guarda igual que siempre y lo guardado antes carga igual—:
  // `u` = subStep; en un clip en ticks, `t`/`dt` = startTick/durationTicks y `tpn` = la marca del clip.
  const enTicks = (midiClip) => Boolean(window.ResolucionDeClip && window.ResolucionDeClip.clipEnTicks && window.ResolucionDeClip.clipEnTicks(midiClip));
  function serializarNota(nota, clipEnTicks) {
    const guardada = {
      p: Math.round(Number(nota.pitch) || 0),
      s: Math.round(Number(nota.startStep) || 0),
      d: Math.max(1, Math.round(Number(nota.durationSteps) || 1)),
      v: Math.round(Number(nota.velocity) || 100),
    };
    const fraccion = Number(nota.subStep);
    if (Number.isFinite(fraccion) && fraccion > 0) guardada.u = Math.round(fraccion * 1000) / 1000;
    if (clipEnTicks && Number.isFinite(Number(nota.startTick))) {
      guardada.t = Math.round(Number(nota.startTick));
      if (Number.isFinite(Number(nota.durationTicks))) guardada.dt = Math.round(Number(nota.durationTicks));
    }
    return guardada;
  }

  /** Solo los campos que hacen falta para volver a sonar y para el inspector. */
  function serializarMidiClip(midiClip) {
    const clipEnTicks = enTicks(midiClip);
    return {
      id: midiClip.id,
      name: midiClip.name || '',
      length: Number(midiClip.length) || 16,
      quantization: midiClip.quantization || '1/16',
      ...(clipEnTicks ? { tpn: midiClip.ticksPorNegra } : {}),
      notes: (midiClip.notes || []).map((nota) => serializarNota(nota, clipEnTicks)),
      traza: midiClip.__compositionTrace || null,
      edicionManual: midiClip.__edicionManual || null,
      modificadoEn: Number(midiClip.modifiedAt) || Date.now(),
    };
  }

  function deserializarMidiClip(guardado) {
    return {
      id: guardado.id,
      name: guardado.name || '',
      length: Number(guardado.length) || 16,
      quantization: guardado.quantization || '1/16',
      ...(Number.isFinite(Number(guardado.tpn)) ? { ticksPorNegra: Number(guardado.tpn) } : {}),
      notes: (guardado.notes || []).map((nota, indice) => ({
        id: `nota_${guardado.id}_${indice}`,
        pitch: Number(nota.p) || 0,
        startStep: Number(nota.s) || 0,
        durationSteps: Math.max(1, Number(nota.d) || 1),
        velocity: Number(nota.v) || 100,
        selected: false,
        ...(Number(nota.u) > 0 ? { subStep: Number(nota.u) } : {}),
        ...(Number.isFinite(Number(nota.t)) ? { startTick: Number(nota.t) } : {}),
        ...(Number.isFinite(Number(nota.dt)) ? { durationTicks: Number(nota.dt) } : {}),
      })),
      createdAt: Number(guardado.modificadoEn) || Date.now(),
      modifiedAt: Number(guardado.modificadoEn) || Date.now(),
      __compositionTrace: guardado.traza || undefined,
      __edicionManual: guardado.edicionManual || undefined,
    };
  }

  function guardarMidiClipsDelUsuario() {
    try {
      const clips = Array.isArray(window.arrangementState?.clips) ? window.arrangementState.clips : [];
      const porGuardar = [];
      const vistos = new Set();
      for (const clip of clips) {
        if (!esMaterialDelUsuario(clip)) continue;
        const midiClipId = String(clip.midiClipId).trim();
        if (vistos.has(midiClipId)) continue;
        const midiClip = typeof window.getMidiClip === 'function' ? window.getMidiClip(midiClipId) : null;
        if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length === 0) continue;
        vistos.add(midiClipId);
        porGuardar.push(serializarMidiClip(midiClip));
      }

      if (porGuardar.length === 0) {
        localStorage.removeItem(CLAVE);
        return { guardados: 0, descartados: 0 };
      }

      // Los más recientes primero: si hay que recortar, se pierden los más viejos.
      porGuardar.sort((a, b) => b.modificadoEn - a.modificadoEn);
      let payload = JSON.stringify({ version: 1, clips: porGuardar });
      let descartados = 0;
      while (payload.length > LIMITE_DE_BYTES && porGuardar.length > 1) {
        porGuardar.pop();
        descartados += 1;
        payload = JSON.stringify({ version: 1, clips: porGuardar });
      }
      localStorage.setItem(CLAVE, payload);
      if (descartados > 0) {
        console.warn(`[MidiClipsStore] ${descartados} clip(s) MIDI antiguos NO se guardaron: no caben en la cuota.`);
      }
      return { guardados: porGuardar.length, descartados };
    } catch (error) {
      console.warn('[MidiClipsStore] No se pudo guardar el MIDI del usuario:', error?.message || error);
      return { guardados: 0, descartados: 0, error: String(error?.message || error) };
    }
  }

  /**
   * Restaura los midiClips guardados. Tiene que correr ANTES de que nadie pida el MIDI
   * de un clip restaurado: si `ensureMidiClipFromArrangementClip` llega primero, fabrica
   * un clip de relleno con ese id y lo capturado queda enterrado bajo notas inventadas.
   */
  function restaurarMidiClipsDelUsuario() {
    try {
      const crudo = localStorage.getItem(CLAVE);
      if (!crudo) return { restaurados: 0 };
      const datos = JSON.parse(crudo);
      if (!datos || !Array.isArray(datos.clips)) return { restaurados: 0 };
      if (typeof window.upsertMidiClip !== 'function') {
        console.warn('[MidiClipsStore] upsertMidiClip no está disponible: no se restauró nada.');
        return { restaurados: 0 };
      }
      let restaurados = 0;
      for (const guardado of datos.clips) {
        if (!guardado || !guardado.id) continue;
        window.upsertMidiClip(deserializarMidiClip(guardado));
        restaurados += 1;
      }
      return { restaurados };
    } catch (error) {
      console.warn('[MidiClipsStore] No se pudo restaurar el MIDI del usuario:', error?.message || error);
      return { restaurados: 0, error: String(error?.message || error) };
    }
  }

  window.MidiClipsStore = {
    guardarMidiClipsDelUsuario,
    restaurarMidiClipsDelUsuario,
    serializarMidiClip,     // para la prueba de ida y vuelta (scripts/test-persistencia-de-ticks.js)
    deserializarMidiClip,
    CLAVE,
  };
  window.guardarMidiClipsDelUsuario = guardarMidiClipsDelUsuario;
  window.restaurarMidiClipsDelUsuario = restaurarMidiClipsDelUsuario;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[MidiClipsStore] cargado');
})();

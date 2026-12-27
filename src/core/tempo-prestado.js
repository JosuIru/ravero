/**
 * TEMPO PRESTADO — un solo dueño para quien pide prestado el bloqueo de tempo (2026-10-09)
 * ============================================================================
 * Cuatro módulos imponen un tempo durante un rato con el bloqueo de tempo del usuario (autoComposerTempoLockEnabled +
 * autoComposerTempoLockBpm), que es lo único que impide a run-bar devolverlo a la franja de la cara:
 *   · 'conjunto'     · el tempo del Ravero máster, compás a compás (mando-companero.js, desde el 10-09);
 *   · 'enlace'       · el ?bpm= de un enlace de canción, la primera canción (enlace-de-cancion.js);
 *   · 'relevo'       · el viaje de tempo de 8 compases al pasar del 50 % en la mezcla (relevo-de-mezcla.js);
 *   · 'tocar-encima' · el tempo del tema o la grabación que se sigue (tocar-encima.js).
 * Cada uno guardaba el bloqueo de antes y lo devolvía al acabar. Cruzados, se pisaban (revisión del 10-09): el enlace
 * devolvía «sin bloqueo» en mitad de tocar encima, y tocar encima devolvía después el bloqueo del enlace — y se quedaba
 * puesto PARA SIEMPRE, con el reroll saltándose el tempo de cada canción nueva.
 *
 * Aquí se guarda el bloqueo de antes UNA vez (al primer préstamo) y se devuelve al soltar el último. Manda el préstamo
 * de más prioridad (conjunto > tocar encima > relevo > enlace). Si mientras tanto el bloqueo cambia y no fue un préstamo (el
 * usuario lo tocó), los préstamos se olvidan y se queda lo del usuario. Sin `forzar`, nadie pisa un bloqueo que ya
 * era del usuario; tocar encima fuerza (es un gesto explícito del usuario) y al soltar se lo devuelve.
 *
 * QUIETO (10-09). Dos préstamos necesitan el tempo EXACTO, sin el rubato por secciones (TempoQueRespira) ni el
 * ritardando final (FINAL_COMPUESTO), que mueven el tempo sin mirar el bloqueo: el modo conjunto (dos Raveros) y tocar
 * encima. Cada uno los apagaba y los devolvía por su cuenta, y cruzados se pisaban igual que el bloqueo: el que se iba
 * primero los encendía con el otro sonando, y el último devolvía «apagado» para siempre. Además el conjunto apagaba el
 * rubato sin `restaurar()`: en el compás siguiente el tempo volvía a su base guardada (lo medido en tocar encima el 08-10:
 * pop 119,9 → 105). Ahora `{ quieto: true }` lo pide y el dueño es este: se apaga con el primero (restaurando) y se
 * devuelve como estaba al soltar el último.
 *
 * Prioridad del conjunto: la más alta. Dos Raveros que tocan juntos no se separan porque uno escuche una pestaña (la misma
 * regla que en AlineacionExterna).
 *
 * Namespace único: window.TempoPrestado = { pedir, soltar, tiene, quienes }.
 */
(function () {
  'use strict';

  const PRIORIDAD = { conjunto: 4, 'tocar-encima': 3, relevo: 2, enlace: 1 };
  const prestamos = new Map();   // quien → bpm
  const quietos = new Set();     // quienes piden el tempo sin rubato ni ritardando
  let antesDeQuieto = null;      // { respira, final } antes del primer préstamo quieto
  let antes = null;              // { activo, bpm } del bloqueo antes del primer préstamo
  let puesto = null;             // el bpm que dejó puesto el último préstamo aplicado

  const estado = () => window.state || null;

  function mandaAhora() {
    let mejor = null;
    for (const quien of prestamos.keys()) if (!mejor || (PRIORIDAD[quien] || 0) > (PRIORIDAD[mejor] || 0)) mejor = quien;
    return mejor;
  }

  /** ¿Alguien que no es un préstamo cambió el bloqueo desde que se puso? (el usuario: manda él) */
  function loTocoOtro(st) {
    return puesto !== null && (!st.autoComposerTempoLockEnabled || Math.abs(Number(st.autoComposerTempoLockBpm) - puesto) > 0.05);
  }

  /** Apaga el rubato (restaurándolo antes: si no, devuelve el tempo a su base en el compás siguiente) y el ritardando. */
  function aquietar(st) {
    const respira = window.TempoQueRespira;
    if (!antesDeQuieto) antesDeQuieto = { respira: respira ? respira.ACTIVO : undefined, final: window.FINAL_COMPUESTO };
    if (respira) {
      if (typeof respira.restaurar === 'function') respira.restaurar(st);
      respira.ACTIVO = false;
    }
    window.FINAL_COMPUESTO = false;
  }

  function devolverLaQuietud() {
    if (!antesDeQuieto) return;
    if (window.TempoQueRespira && antesDeQuieto.respira !== undefined) window.TempoQueRespira.ACTIVO = antesDeQuieto.respira;
    window.FINAL_COMPUESTO = antesDeQuieto.final;
    antesDeQuieto = null;
  }

  function olvidar() {
    prestamos.clear();
    antes = null;
    puesto = null;
  }

  function aplicar(st) {
    const quien = mandaAhora();
    if (!quien) return;
    const bpm = prestamos.get(quien);
    if (Number.isFinite(bpm) && typeof window.applyBpm === 'function') window.applyBpm(bpm, { exacto: true });
    st.autoComposerTempoLockEnabled = true;
    st.autoComposerTempoLockBpm = st.bpm;
    st.autoComposerTempoRampActive = false;
    st.autoComposerTempoTargetBpm = st.bpm;
    puesto = Number(st.autoComposerTempoLockBpm);
  }

  /** Pide (o actualiza) el préstamo de `quien` a `bpm`. Devuelve false si no puede (bloqueo del usuario sin forzar). */
  function pedir(quien, bpm, opciones) {
    const st = estado();
    if (!st || !(bpm > 0)) return false;
    if (prestamos.size && loTocoOtro(st)) olvidar();
    if (!prestamos.size) {
      if (st.autoComposerTempoLockEnabled && !(opciones && opciones.forzar)) return false;
      antes = { activo: Boolean(st.autoComposerTempoLockEnabled), bpm: st.autoComposerTempoLockBpm };
    }
    prestamos.set(quien, bpm);
    const quieto = Boolean(opciones && opciones.quieto);
    if (quieto) {
      quietos.add(quien);
      // Cada vez, no solo la primera: el reroll vuelve a encender el ritardando de la canción nueva.
      aquietar(st);
    }
    // Restaurar el rubato puede mover st.bpm: tras aquietar se reaplica el que manda aunque no sea quien pide.
    if (mandaAhora() === quien || quieto) aplicar(st);
    return true;
  }

  /** Suelta el préstamo de `quien`. Con el último, el bloqueo vuelve a como estaba (salvo que lo tocara el usuario). */
  function soltar(quien) {
    const st = estado();
    // La quietud va aparte del bloqueo: aunque el usuario tocara el bloqueo, el rubato se devuelve con el último quieto.
    if (quietos.delete(quien) && !quietos.size) devolverLaQuietud();
    if (!prestamos.has(quien)) return;
    if (st && loTocoOtro(st)) { olvidar(); return; }
    prestamos.delete(quien);
    if (prestamos.size) { if (st) aplicar(st); return; }
    if (st && antes) {
      st.autoComposerTempoLockEnabled = antes.activo;
      st.autoComposerTempoLockBpm = antes.bpm;
    }
    antes = null;
    puesto = null;
  }

  window.TempoPrestado = {
    pedir,
    soltar,
    tiene: (quien) => prestamos.has(quien),
    quienes: () => Array.from(prestamos.keys()),
  };
})();

/**
 * TRAZA DE GESTOS — qué efectos y cambios DISPARAN de verdad, compás a compás (2026-09-08).
 * ============================================================================
 * El usuario pide "efectos, cambios y fraseos más elaborados y espectaculares". El motor tiene
 * veintitantos gestos cableados (gate, throw, barrido, riser, impacto, sirena, reverse crash,
 * airhorn, zap, filtro de sección, redoble pre-drop, bombo fuera, tartamudeo…) y un director que
 * decide cuándo; lo que no tenía era un registro de cuáles SUENAN en cada canción. Antes de
 * añadir espectáculo hay que saber qué llega: en esta base lo declarado y lo oído se separan.
 *
 * Cada módulo llama a `TrazaDeGestos.marcar(nombre, modulo)` en el punto donde programa audio.
 * El registro del panel imprime `GESTOS ·` por canción. Solo lectura, coste cero.
 * Namespace único: window.TrazaDeGestos = { marcar, ultimas, resumen, reiniciar }.
 */
(function () {
  'use strict';
  const TOPE = 400;
  const lista = [];
  function compasActual() {
    try { return window.PlanDeCancion && typeof window.PlanDeCancion.barActual === 'function' ? window.PlanDeCancion.barActual() : Math.floor((Number((window.state || {}).playbackStepCounter) || 0) / (Number(window.STEPS) || 16)); } catch (e) { return -1; }
  }
  function marcar(nombre, modulo, detalle) {
    try {
      const st = window.state || {};
      const ahora = Date.now(); const bar = compasActual();
      const ultimo = lista[lista.length - 1];
      if (ultimo && ultimo.nombre === String(nombre || '?') && ultimo.bar === bar && ahora - ultimo.t < 1500) return;   // el mismo gesto re-programado en el mismo compás no es dos gestos
      lista.push({ t: ahora, bar, fase: String(st.autoComposerMacroPhase || ''), cancion: Number(st.autoComposerSongCounter) || 0, genero: String(st.autoComposerGenre || ''), nombre: String(nombre || '?'), modulo: String(modulo || '?'), detalle: detalle === undefined ? null : detalle });
      if (lista.length > TOPE) lista.shift();
    } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos.marcar'); }
  }
  function ultimas(n) { return lista.slice(-(n || 40)); }
  /** Resumen de la canción en curso: conteo por gesto y los compases (relativos al plan si se puede). */
  function resumen(cancion) {
    const st = window.state || {};
    const c = cancion === undefined ? (Number(st.autoComposerSongCounter) || 0) : cancion;
    const propios = lista.filter((g) => g.cancion === c);
    if (!propios.length) return null;
    let inicio = 0;
    try { const p = window.PlanDeCancion && window.PlanDeCancion.actual(); if (p && Number.isFinite(p.inicio)) inicio = p.inicio; } catch (e) { inicio = 0; }
    const porGesto = new Map();
    for (const g of propios) { const k = g.nombre; if (!porGesto.has(k)) porGesto.set(k, []); porGesto.get(k).push(g.bar - inicio); }
    return [...porGesto.entries()].sort((a, b) => b[1].length - a[1].length)
      .map(([k, bars]) => k + '×' + bars.length + '@' + bars.slice(0, 6).join(',') + (bars.length > 6 ? '…' : '')).join(' · ');
  }
  function reiniciar() { lista.length = 0; }
  window.TrazaDeGestos = { marcar, ultimas, resumen, reiniciar };
})();

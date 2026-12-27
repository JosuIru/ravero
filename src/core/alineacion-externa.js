/**
 * ALINEACIÓN EXTERNA — quién le dicta a la banda, desde FUERA, acordes, tónica, escala y fases (2026-10-08)
 * ============================================================================
 * Los dueños de esas decisiones (getArrangementDiatonicChord, getBandChordOffsetForBar, la raíz por compás de
 * refresh-managed-clip-midi, el plan tonal, la escala, la fase macro) llevan un gancho de una línea que pregunta
 * a `window.AlineacionExterna`; si contesta, manda lo de fuera; si no (undefined), deciden ellos como siempre.
 *
 * Hasta el 08-10 ese global lo definía el modo conjunto (mando-companero.js: otro Ravero máster en la sala) y
 * solo cuando estaba activo. Ahora hay DOS fuentes —ese Ravero y el TEMA que suena (tocar-encima.js: la banda
 * sigue sus acordes)— y la regla de oro del repo es un global, un archivo. Este es el dueño: un repartidor que
 * pasa cada pregunta a la fuente registrada de más prioridad. Sin ninguna, contesta «nada» (undefined, false,
 * null), exactamente lo que daba el `?.` cuando el global no existía: sin fuentes, nada cambia.
 *
 * Prioridad: el modo conjunto gana al tema (dos Raveros que tocan juntos no deben separarse porque uno escuche
 * una pestaña).
 *
 * Uso de una fuente: AlineacionExterna.registrar('tema', { acordeEn, raizEn, … }) y AlineacionExterna.soltar('tema').
 */
(function () {
  'use strict';

  const PRIORIDAD = { conjunto: 2, tema: 1 };
  const fuentes = new Map();

  function nombreActivo() {
    let mejor = null;
    let prioridadMejor = -Infinity;
    for (const nombre of fuentes.keys()) {
      const prioridad = PRIORIDAD[nombre] || 0;
      if (prioridad > prioridadMejor) { prioridadMejor = prioridad; mejor = nombre; }
    }
    return mejor;
  }

  /**
   * Pasa la pregunta a las fuentes de MÁS a menos prioridad y se queda con la primera que contesta algo (revisión
   * 10-09: el modo conjunto queda registrado aunque no haya máster vigente, y entonces contesta undefined; preguntar
   * solo a la de más prioridad dejaba al tema sin dictar nada). Sin respuesta, `siNo()`.
   */
  function delegar(metodo, siNo) {
    return function (...argumentos) {
      const ordenadas = Array.from(fuentes.keys()).sort((a, b) => (PRIORIDAD[b] || 0) - (PRIORIDAD[a] || 0));
      for (const nombre of ordenadas) {
        const fuente = fuentes.get(nombre);
        if (!fuente || typeof fuente[metodo] !== 'function') continue;
        const respuesta = fuente[metodo](...argumentos);
        if (respuesta !== undefined && respuesta !== null && respuesta !== false) return respuesta;
      }
      return siNo();
    };
  }
  const nada = () => undefined;

  window.AlineacionExterna = {
    registrar(nombre, fuente) { if (nombre && fuente) fuentes.set(String(nombre), fuente); },
    soltar(nombre) { fuentes.delete(String(nombre)); },
    activa: nombreActivo,
    acordeEn: delegar('acordeEn', nada),
    offsetEn: delegar('offsetEn', nada),
    faseEn: delegar('faseEn', nada),
    casaTonal: delegar('casaTonal', nada),
    raizEn: delegar('raizEn', nada),
    // Lo hace el repartidor con raizEn, compás a compás: llamar al ajustarRaices de cada fuente aplicaría dos a la vez.
    ajustarRaices(compasDeInicio, raices, tonica) {
      if (!Array.isArray(raices)) return;
      for (let i = 0; i < raices.length; i += 1) {
        const raiz = window.AlineacionExterna.raizEn(compasDeInicio + i, Number.isFinite(raices[i]) ? raices[i] : tonica, tonica);
        if (Number.isFinite(raiz)) raices[i] = raiz;
      }
    },
    clipDesalineado: delegar('clipDesalineado', () => false),
    intervalos: delegar('intervalos', () => null),
    cuentas: delegar('cuentas', () => ({})),
    desplazamiento: delegar('desplazamiento', () => null),
    distancia: delegar('distancia', () => null),
  };
})();

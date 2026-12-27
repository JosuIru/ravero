/**
 * BARAJAR — Fisher-Yates con Math.random (2026-09-17).
 *
 * `array.sort(() => Math.random() - 0.5)` no baraja bien y, peor para nosotros, el NÚMERO de
 * veces que el motor de JavaScript llama al comparador depende de su implementación de sort:
 * Node 18 y Chrome 128 llevan V8 distintos y tiraban distinto número de dados para la misma
 * lista, así que el compositor escribía notas distintas para la misma semilla según dónde
 * corriera (cazado en la tirada 67 del espía Node-vs-navegador, arrangement-pattern-variant).
 * Fisher-Yates tira exactamente n-1 dados, siempre, en cualquier motor.
 */
(function () {
  'use strict';

  /** Devuelve una COPIA barajada; no toca la lista original. */
  function mezclar(lista) {
    const copia = Array.isArray(lista) ? lista.slice() : Array.from(lista || []);
    for (let i = copia.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copia[i]; copia[i] = copia[j]; copia[j] = tmp;
    }
    return copia;
  }

  window.Barajar = Object.freeze({ mezclar });
})();

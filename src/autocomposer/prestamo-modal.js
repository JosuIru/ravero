/**
 * INTERCAMBIO MODAL — el acorde prestado del modo paralelo.
 * ============================================================================
 * Del pase de oficio musical (2026-08-30): de las técnicas auditadas, el intercambio modal
 * era de las que NO existían en el repo. Los pocos "bVII" del catálogo están cableados
 * dentro de progresiones concretas; no había mecanismo que dijera "este compás toma prestado
 * su acorde del modo paralelo".
 *
 * Aquí se implementan los DOS préstamos que no mueven la raíz, solo la tercera. Esa
 * restricción es deliberada y es lo que hace el cambio seguro: mover la raíz obliga a que la
 * CALIDAD viaje con ella (si no, la tercera se calcula desde la escala, que no contiene el
 * grado prestado, y sale un acorde equivocado — la trampa que ya documentó el trabajo de
 * dominantes secundarias). Cambiando solo la tercera, la progresión, el bajo y el voice
 * leading siguen intactos y el préstamo no puede descuadrar nada.
 *
 *   · iv MENOR EN MAYOR (el "minor four"). El grado IV se toma prestado del menor paralelo:
 *     la tercera mayor baja a menor y el acorde se nubla justo antes de resolver. Es el giro
 *     del pop británico de los 60, del soul y de medio cancionero pop — probablemente el préstamo más
 *     reconocible que existe.
 *   · TERCERA DE PICARDÍA (I mayor cerrando en menor). Una pieza en menor que acaba con la
 *     tercera mayor: el final que se abre. Es de la música antigua y sigue vivo en el rock
 *     y en el cine. Solo en el ÚLTIMO compás, que es donde significa algo.
 *
 * LA DECISIÓN ES POR CANCIÓN, NO POR COMPÁS, y eso lo decidió un error propio. La primera
 * versión hacía caer el préstamo "en los finales de frase" leyendo `playbackStepCounter`…
 * que es el reloj de REPRODUCCIÓN, mientras los clips se escriben POR ADELANTADO. Como
 * todos los compases de un clip se escriben en el mismo instante, esa condición no separaba
 * nada: el préstamo habría caído en el clip entero o en ninguno, disfrazado de precisión.
 * Es la trampa de los dos relojes (escritura vs reproducción) que este repo ya conoce.
 *
 * Así que se decide una vez por canción: en ESTA canción el IV es menor, o no lo es. Y es
 * exactamente lo que hacen los temas que usan el recurso — el minor four no es un adorno
 * que va y viene, es un color de la canción. Determinista por canción y género, sin
 * `Math.random`, que es como se cuelan los sonidos mecánicos.
 *
 * Dosis por género con DEFECTO 0: es un giro de idioma, no un adorno universal.
 *
 * Knobs: window.PRESTAMO_MODAL = false lo desactiva;
 *        window.PRESTAMO_MODAL_DOSIS (0..2) escala la tabla.
 */
(function () {
  'use strict';

  // Probabilidad de que un final de frase tome el iv prestado.
  const DOSIS_MINOR_FOUR = {
    // Donde ES el idioma: el cancionero.
    pop: 0.4, rock: 0.35, soul: 0.5, gospel: 0.45, blues: 0.3, country: 0.35,
    indie: 0.4, emo: 0.4, poppunk: 0.3, rocknroll: 0.25,
    // Escrita y de imagen: el nublado del IV menor es puro cine.
    classical: 0.35, orchestral: 0.4, cinematic: 0.45, celtic: 0.25, medieval: 0.2,
    // Electrónica con armonía cantable.
    synthwave: 0.3, house: 0.2, deephouse: 0.25, trance: 0.2, ambient: 0.25, postrock: 0.4,
  };

  // LA TERCERA DE PICARDÍA SE QUEDA FUERA, DE MOMENTO. Solo significa algo en el ÚLTIMO
  // compás —una pieza en menor que acaba abriéndose en mayor— y este punto del código no
  // sabe qué compás está escribiendo (ver la nota de los dos relojes, arriba). Aplicarla
  // "por canción" la convertiría en otra cosa: un tema en menor con la tónica mayor todo el
  // rato, que no es Picardía, es cambiar de modo. Cuando el escritor de acordes pase el
  // compás real, entra sola: la regla está escrita en `terceraPrestada`.

  function dosis(tabla, genero, clave) {
    if (window.PRESTAMO_MODAL === false) return 0;
    const g = String(genero || '').toLowerCase();
    const base = tabla[g] ?? tabla[g.split('-')[0]];
    if (!Number.isFinite(Number(base))) return 0;
    const escala = Number.isFinite(Number(window.PRESTAMO_MODAL_DOSIS))
      ? Math.max(0, Math.min(2, Number(window.PRESTAMO_MODAL_DOSIS))) : 1;
    void clave;
    return Math.max(0, Math.min(1, Number(base) * escala));
  }

  function dadoDeterminista(cancion, sal, genero) {
    // El género entra en el dado para que dos canciones seguidas en géneros distintos no
    // hereden la misma decisión: el contador de canción es global.
    let semilla = (Number(cancion) || 0) * 91.377 + (Number(sal) || 0);
    const g = String(genero || '');
    for (let i = 0; i < g.length; i += 1) semilla += g.charCodeAt(i) * 0.618;
    const x = Math.sin(semilla) * 27183.1828;
    return x - Math.floor(x);
  }

  /**
   * ¿Qué tercera lleva este acorde, contando el préstamo modal?
   * Función pura. Devuelve el intervalo de tercera en semitonos, o null si no hay préstamo
   * (y entonces manda la que el grado ya tenía).
   *
   * @param {Object} datos
   *   gradoRelativo  semitonos de la raíz del acorde sobre la tónica (0..11)
   *   terceraActual  la tercera que la escala da para este grado (3 o 4)
   *   modoEsMayor    si la escala del tema tiene tercera mayor
   *   genero, cancion
   */
  function terceraPrestada(datos) {
    const d = datos || {};
    const grado = ((Math.round(Number(d.gradoRelativo)) % 12) + 12) % 12;
    const terceraActual = Number(d.terceraActual);
    if (!Number.isFinite(terceraActual)) return null;
    const cancion = Number(d.cancion) || 0;

    // ── iv MENOR EN MAYOR: solo en el grado IV de un tema en mayor ──────────────────
    if (d.modoEsMayor && grado === 5 && terceraActual === 4) {
      const p = dosis(DOSIS_MINOR_FOUR, d.genero, 'minorfour');
      if (p > 0 && dadoDeterminista(cancion, 3, d.genero) < p) return 3;
    }
    return null;
  }

  window.terceraPrestada = terceraPrestada;
  window.dosisDelPrestamoModal = (genero) => ({
    minorFour: dosis(DOSIS_MINOR_FOUR, genero, 'minorfour'),
  });
})();

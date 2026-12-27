/**
 * EL EVENTO ÚNICO — lo que pasa UNA sola vez en la canción.
 * ============================================================================
 * Auditoría 2026-08-30 ("que la música sorprenda, emocione, no aburra"): se buscó en todo
 * el motor algo que ocurriera una sola vez por canción y no había NADA. Todo lo que suena
 * es sistemático — se repite por compás, por frase, por sección o por fase. Los fills, los
 * hooks, las transiciones, el tema que vuelve: todos son recurrentes por diseño, y están
 * bien así.
 *
 * Pero lo que uno recuerda de un tema es justo lo contrario: el momento que pasó una vez.
 * El golpe que no se repite, el silencio más largo de la cuenta, la voz que se queda sola.
 * Eso no se puede sistematizar sin destruirlo — en cuanto ocurre dos veces deja de ser un
 * acontecimiento y pasa a ser un recurso.
 *
 * Aquí se elige UN evento por canción, de forma determinista por el contador de canción
 * (dos escuchas del mismo tema traen el mismo momento: es parte de la canción, no un
 * accidente), y se dispara una sola vez, en la entrada de su sección más alta.
 *
 * Los tres reutilizan maquinaria ya probada — ninguno inventa una ruta de audio nueva:
 *   · EL GRAN VACÍO   — el corte antes del drop, pero de un compás entero en vez de una
 *                       corchea. El agujero que hace enorme lo que entra después.
 *   · LA VOZ SOLA     — calla todo menos el solista durante un compás. La melodía, que
 *                       llevaba toda la canción acompañada, se queda desnuda.
 *   · LA DOBLE PARADA — dos cortes secos separados por un latido, como una banda que para
 *                       en seco, respira y arranca. El gesto más físico de los tres.
 *
 * Todos actúan sobre el MISMO gate de `triggerArrangementTrackStep` que ejecuta el corte,
 * así que son silencio de notas de verdad —no fundidos— y funcionan igual en el directo y
 * en el render de la radio (nada depende del reloj de pared).
 *
 * Knobs: window.EVENTO_UNICO = false lo desactiva;
 *        window.EVENTO_UNICO_FORZAR = 'vacio' | 'voz' | 'parada' fija la variante para
 *        poder oírlas una a una sin esperar a que toque.
 */
(function() {
  'use strict';

  const VARIANTES = ['vacio', 'voz', 'parada'];

  // Estado del evento de ESTA canción. Se rearma solo cuando cambia el contador: no hace
  // falta que nadie llame a un reset (la lección de las funciones de reinicio huérfanas).
  let cancionArmada = null;
  let yaOcurrio = false;

  function variantePorCancion(contador) {
    const forzada = String(window.EVENTO_UNICO_FORZAR || '').toLowerCase();
    if (VARIANTES.includes(forzada)) return forzada;
    // Hash entero simple: canciones consecutivas no repiten variante en bloque.
    const mezclado = (Math.abs(Number(contador) || 0) * 2654435761) >>> 0;
    return VARIANTES[mezclado % VARIANTES.length];
  }

  // El tramo del clímax según el plan de canción ({ desde, key }), o null si no hay plan o el knob lo apaga.
  function climaxDelPlan() {
    if (window.EVENTO_EN_EL_CLIMAX === false || !window.PlanDeCancion
      || typeof window.PlanDeCancion.actual !== 'function' || typeof window.PlanDeCancion.barActual !== 'function') return null;
    const plan = window.PlanDeCancion.actual();
    if (!plan || !Number.isFinite(plan.climaxEnBar) || !Array.isArray(plan.segmentos)) return null;
    // El tramo que CONTIENE el clímax: en un pico largo el clímax cae dentro, en sus últimos 16 compases (plan-de-cancion.js).
    const tramo = plan.segmentos.find((segmento) => plan.climaxEnBar >= segmento.desde && plan.climaxEnBar <= segmento.hasta);
    return tramo ? { desde: plan.climaxEnBar, key: String(tramo.key) } : null;
  }

  /**
   * ¿Toca el evento en este compás? Lo llama run-bar una vez por compás, con la clave de
   * fase de ESTE compás y la del siguiente.
   * @returns {Object|null} descriptor del evento armado, o null.
   */
  function armarEventoUnico(claveAqui, claveSiguiente) {
    if (window.EVENTO_UNICO === false) return null;
    const state = window.state || {};
    const contador = Number(state.autoComposerSongCounter) || 0;
    if (cancionArmada !== contador) {   // canción nueva: el evento vuelve a estar disponible
      cancionArmada = contador;
      yaOcurrio = false;
    }
    if (yaOcurrio) return null;
    if (!claveAqui || !claveSiguiente || claveAqui === claveSiguiente) return null;
    // EL EVENTO VA AL CLÍMAX (2026-10-11). Caía en la entrada del PRIMER peak/drop, pero desde el 10-07
    // el clímax es el pico MAYOR (plan-de-cancion.js, elegirClimax) y suele ser el último: el silencio
    // que hace enorme lo que entra después se gastaba en el primer estribillo, y la apoteosis del tema
    // y el escalofrío (escalofrio.js) llegaban sin él. Ahora los picos de antes del clímax no lo gastan,
    // y si el clímax es un tramo 'final' su entrada también vale. Sin plan, como siempre: el primero.
    // Knob: window.EVENTO_EN_EL_CLIMAX = false.
    const climax = climaxDelPlan();
    if (climax && window.PlanDeCancion.barActual() + 1 < climax.desde) return null;
    const esEntradaFuerte = /^(peak|drop)$/.test(String(claveSiguiente))
      || Boolean(climax && String(claveSiguiente) === climax.key);
    if (!esEntradaFuerte) return null;

    // LA CARTA (I6, 2026-10-15): fuera del club, el evento único es la idea `unico` o no es (sonaba en TODAS las
    // canciones: lector `carta`, 28 canciones). En el club lo sigue repartiendo la carta de llegada, abajo.
    const ideaDelCuerpo = window.PlanDeCancion?.actual?.()?.ideaDelCuerpo || null;
    const gobiernaLaLlegada = Boolean(window.BarajaDeSorpresas?.gobierna?.());
    if (ideaDelCuerpo && ideaDelCuerpo !== 'unico' && !gobiernaLaLlegada
        && !VARIANTES.includes(String(window.EVENTO_UNICO_FORZAR || '').toLowerCase())) return null;
    yaOcurrio = true;
    // BARAJA DE SORPRESAS (2026-09-17): en sus géneros el evento solo ocurre cuando sale su carta, con la
    // variante de la carta (el ciclo `contador % 3` era un patrón que el oído aprende en tres canciones).
    let variante = variantePorCancion(contador);
    const baraja = window.BarajaDeSorpresas;
    if (!VARIANTES.includes(String(window.EVENTO_UNICO_FORZAR || '').toLowerCase()) && baraja?.gobierna?.()) {
      const carta = (typeof baraja.cartaDeClub === 'function' && baraja.cartaDeClub()) || baraja.cartaDe(contador);
      if (carta.familia !== 'evento') return null;
      variante = carta.nombre;
    }
    state.__eventoUnicoDeLaCancion = variante;   // visible para la traza y el diagnóstico
    return { variante };
  }

  /**
   * Traduce la variante a la forma que entiende el gate del trigger:
   *   pasos       cuántos pasos finales del compás callan
   *   exceptoLead si el solista sigue sonando mientras todo lo demás calla
   *   huecos      lista de pasos concretos que callan (para la doble parada)
   */
  function gateDelEvento(variante, pasosPorCompas) {
    const STEPS = Math.max(4, Number(pasosPorCompas) || 16);
    switch (variante) {
      case 'vacio':
        // Compás entero de silencio. Es mucho, y de eso se trata.
        return { pasos: STEPS };
      case 'voz':
        // Medio compás en el que solo queda el solista.
        return { pasos: Math.round(STEPS / 2), exceptoLead: true };
      case 'parada':
        // Dos silencios cortos con un latido en medio: para, respira, para, y entra.
        return { huecos: [STEPS - 8, STEPS - 7, STEPS - 4, STEPS - 3, STEPS - 2, STEPS - 1] };
      default:
        return null;
    }
  }

  function eventoUnicoDeLaCancion() {
    return (window.state && window.state.__eventoUnicoDeLaCancion) || null;
  }

  window.armarEventoUnico = armarEventoUnico;
  window.gateDelEventoUnico = gateDelEvento;
  window.eventoUnicoDeLaCancion = eventoUnicoDeLaCancion;
})();

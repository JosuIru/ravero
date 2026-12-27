/**
 * EL CIERRE DE FRASE — que la última nota respire en vez de cortarse.
 * ============================================================================
 * MEDIDO (2026-09-09, eval:frases sobre reportes/qa-snap-0909): el 25 % de las frases del
 * solista terminan en nota CORTA — más breve que la media de su propia frase. No es una
 * cadencia, es un corte: la melodía deja de sonar porque se acabó el material, no porque
 * haya llegado a algún sitio. Y es una REGRESIÓN reciente: en los snapshots del 4 de agosto
 * la mediana de cierres cortos era 0 % y hoy es 25 %, con flamenco al 88 %, reggaeton 83 %,
 * metal 75 % y ambient 100 %.
 *
 * Un intérprete hace lo contrario: la nota que cierra la frase es la que MÁS dura, porque es
 * la que deja el silencio detrás. Aquí se le devuelve ese valor.
 *
 * LA DEFINICIÓN ES LA DE LA VARA, a propósito (scripts/eval/frases-y-forma.js):
 *   · frase   = notas seguidas separadas de las siguientes por un hueco ≥ 4 pasos (¼ compás)
 *   · corte   = la última nota dura menos del 80 % de la media de las notas de su frase
 * Si aquí se usara otro criterio estaríamos arreglando una cosa y midiendo otra — que es
 * como se han caído aquí varias hipótesis.
 *
 * LÍMITES, y por qué:
 *  · La nota crece hasta la media de su frase, nunca más: el objetivo es que cierre con el
 *    peso de lo que la rodea, no convertirla en una tenida que no venía a cuento.
 *  · Nunca invade el hueco entero. Se le deja al silencio al menos un paso: el aire que
 *    separa una frase de la siguiente es justamente lo que las hace dos frases.
 *  · Nunca llega al borde del clip. Tocar el borde es el otro defecto que mide la misma vara
 *    ("cortada por el contenedor", 20 %) y sería cambiar un fallo por otro.
 *  · No toca ALTURAS. El 25 % de frases "colgadas" (que no resuelven en nota del acorde) es
 *    un defecto hermano y real, pero mover la altura de un final es meterse con lo que ya
 *    escriben la partitura y la cadencia: eso se decide con el oído, y aparte.
 *
 * Knob: window.CIERRE_DE_FRASE = false (apagar).
 * Diagnóstico: window.CierreDeFrase.estado().
 */
(function () {
  'use strict';

  // QUIÉN CIERRA FRASES: el solista, se llame como se llame — `isAutoDjSoloTrackId`
  // (track-predicates.js) es la respuesta única del motor. La primera versión de este módulo
  // usaba los cuatro nombres que busca la vara y dejaba fuera a `brass` (la melodía de ska y
  // de 13 géneros más), `flute`, `winds` y `ney`.
  function esSolista(pista, notas) {
    return (typeof window.isAutoDjSoloTrackId === 'function')
      ? Boolean(window.isAutoDjSoloTrackId(pista, notas))
      : /^(lead|melody|guitar_lead|instrument)$/.test(pista);
  }

  const HUECO_DE_FRASE = 4;       // ¼ de compás: el mismo corte que usa la vara
  const PROPORCION_CORTE = 0.8;   // por debajo de esto la vara lo llama corte

  const stats = { frases: 0, cortes: 0, alargadas: 0, porGenero: {} };

  function generoActual() {
    return String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
  }

  /** Agrupa las notas en frases con el mismo criterio que scripts/eval/frases-y-forma.js. */
  function frasesDe(notas) {
    const ordenadas = notas
      .filter((nota) => nota && Number.isFinite(Number(nota.startStep)))
      .slice()
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (ordenadas.length === 0) return [];

    const frases = [[ordenadas[0]]];
    for (let i = 1; i < ordenadas.length; i += 1) {
      const inicio = Number(ordenadas[i].startStep) || 0;
      const anterior = ordenadas[i - 1];
      const finAnterior = (Number(anterior.startStep) || 0) + (Number(anterior.durationSteps) || 1);
      if (inicio - finAnterior >= HUECO_DE_FRASE) frases.push([]);
      frases[frases.length - 1].push(ordenadas[i]);
    }
    // La vara solo considera frase un grupo de 3 notas o más; menos que eso es un gesto.
    return frases.filter((frase) => frase.length >= 3);
  }

  function cerrar(midiClip) {
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length === 0) return 0;
    const largoDelClip = Number(midiClip.length) || 32;
    const frases = frasesDe(midiClip.notes);
    if (frases.length === 0) return 0;

    // Dónde empieza la nota siguiente a cada frase: es el techo al que puede crecer.
    const inicios = midiClip.notes
      .map((nota) => Math.round(Number(nota.startStep) || 0))
      .sort((a, b) => a - b);

    let alargadas = 0;
    for (const frase of frases) {
      stats.frases += 1;
      const ultima = frase[frase.length - 1];
      const inicioUltima = Math.round(Number(ultima.startStep) || 0);
      const duracionUltima = Math.max(1, Math.round(Number(ultima.durationSteps) || 1));
      const duracionMedia = frase.reduce(
        (suma, nota) => suma + Math.max(1, Number(nota.durationSteps) || 1), 0,
      ) / frase.length;

      if (duracionUltima >= duracionMedia * PROPORCION_CORTE) continue;
      // ¿Es la última nota del clip? Entonces no se sabe qué hay detrás: se deja.
      if (!inicios.some((paso) => paso > inicioUltima)) continue;
      stats.cortes += 1;

      // Techo 1: la nota que venga después (de esta frase o de la siguiente).
      const siguienteInicio = inicios.find((paso) => paso > inicioUltima);
      // Techo 2: el borde del clip, y sobre todo EL SILENCIO QUE HACE FRASE A LA FRASE.
      //
      // BUG DE LA PRIMERA VERSIÓN (cazado midiendo, 2026-09-09): dejaba un solo paso de aire
      // antes de la nota siguiente. Pero si ese hueco era el de frontera (≥ HUECO_DE_FRASE),
      // al comerlo las dos frases se fundían en UNA — y entonces no es que la frase cerrara
      // mejor, es que había una frase menos. La medida lo delató: soul pasó de 10 % a 75 %
      // de cierres cortos, porque la vara volvía a segmentar y encontraba otras frases.
      // Alargar el final NUNCA puede comerse la respiración que lo separa de lo siguiente.
      const huecoOriginal = Number.isFinite(siguienteInicio)
        ? siguienteInicio - (inicioUltima + duracionUltima)
        : Infinity;
      const aireQueSeRespeta = huecoOriginal >= HUECO_DE_FRASE ? HUECO_DE_FRASE : 1;
      // EL BORDE DEL CLIP TAMBIÉN ES UNA FRONTERA (2026-09-09, segunda pasada de medición).
      // Este módulo razona dentro de un clip, pero las frases CRUZAN clips: cuando la última
      // nota de la frase era además la última del clip, se alargaba hasta el borde — y la
      // frase siguiente empezaba justo después, en el clip contiguo. El hueco de 4 pasos que
      // las separaba me lo comía yo, y las dos frases se fundían (medido: pop 5 grupos → 4,
      // con la nota del paso 27 estirada hasta el 31). Al otro lado del borde no se ve nada,
      // así que se le deja la misma respiración que a una nota siguiente conocida.
      // NO SE TOCA LA ÚLTIMA NOTA DEL CLIP. Aquí dentro no se puede saber si la frase sigue
      // al otro lado del borde, y tres intentos de adivinarlo salieron los tres peor que no
      // hacer nada: reservar siempre el aire anuló el módulo donde la frase sí terminaba
      // (reggaeton, de 0 % a 83 %); no reservarlo fundía frases (5 géneros de 10); y medir
      // el hueco a través del borde dejó notas tocando el borde y fue lo peor de todo
      // (39,6 %, casi como con el módulo apagado). Lo que sí se sabe con certeza es lo que
      // pasa DENTRO del clip, así que el módulo se queda ahí: la última nota del clip la
      // cierra quien pueda verla entera, no este pase. Menos casos, cero daño.
      const topeDelBorde = largoDelClip - 1;
      const topeSiguiente = Number.isFinite(siguienteInicio)
        ? siguienteInicio - aireQueSeRespeta
        : topeDelBorde;
      const topeAbsoluto = Math.min(topeSiguiente, topeDelBorde);
      // Techo 3: la media de su propia frase — cierra con el peso de lo que la rodea.
      const duracionDeseada = Math.round(duracionMedia);
      const duracionPosible = Math.min(duracionDeseada, topeAbsoluto - inicioUltima);

      if (duracionPosible > duracionUltima) {
        ultima.durationSteps = duracionPosible;
        alargadas += 1;
      }
    }

    if (alargadas > 0) {
      const genero = generoActual();
      stats.alargadas += alargadas;
      stats.porGenero[genero] = (stats.porGenero[genero] || 0) + alargadas;
      midiClip.__cierreDeFrase = true;
    }
    return alargadas;
  }

  // LA BALADA SE POSA (2026-12-27, juez en cuatro canciones: reggaeton romantico, 7-33 % de frases con reposo). El saxo cerraba
  // cada cuatro compases con una corchea en el tercer tiempo y se callaba. La cara que lo pide (`posaLaFrase: true`) llega a su
  // último compás y sostiene la nota con la que entra en él: la carrerilla corta que venía detrás se queda sin tocar. Vale
  // también para el viento, porque no alarga dentro de su respiro: lo cambia por una nota tenida que respira igual detrás.
  const PASOS_DE_LA_POSADA = 11;   // deja más de un tiempo de aire antes del compás siguiente
  // …Y EL GANCHO TAMBIÉN (`posaLaFrase: 'gancho'`: cumbiaton, reggaeton-pop y trapeton, dos canciones cada una). Su último compás
  // corría hasta una semicorchea y ahí se cortaba. El gancho anda igual, y la nota del tercer tiempo se sostiene y calla.
  const TIEMPO_EN_QUE_SE_POSA_EL_GANCHO = 8;
  const FIN_DEL_GANCHO = 12;
  function posarLaFrase(midiClip, comoGancho) {
    const pasos = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.round((Number(midiClip.length) || pasos) / pasos));
    let posadas = 0;
    for (let compas = 0; compas < compases; compas += 1) {
      const enElCompas = (nota) => Math.floor((Number(nota.startStep) || 0) / pasos) === compas;
      const notas = midiClip.notes.filter(enElCompas).sort((a, b) => Number(a.startStep) - Number(b.startStep));
      if (notas.length < 2 || Number(notas[0].startStep) % pasos !== 0) continue;
      const ultima = notas[notas.length - 1];
      const finDeLaUltima = Number(ultima.startStep) % pasos + Number(ultima.durationSteps);
      if (finDeLaUltima > pasos - HUECO_DE_FRASE) continue;   // la línea sigue: no es el final de la frase
      const enSuTiempo = (nota) => Number(nota.startStep) % pasos;
      const posada = comoGancho ? notas.filter((nota) => enSuTiempo(nota) <= TIEMPO_EN_QUE_SE_POSA_EL_GANCHO).pop() : notas[0];
      posada.durationSteps = comoGancho ? FIN_DEL_GANCHO - enSuTiempo(posada) : PASOS_DE_LA_POSADA;
      midiClip.notes = midiClip.notes.filter((nota) => !enElCompas(nota) || notas.indexOf(nota) <= notas.indexOf(posada));
      posadas += 1;
    }
    return posadas;
  }

  function cerrarSiEsSolista(clip) {
    if (window.CIERRE_DE_FRASE === false) return 0;
    if (!clip) return 0;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const midiQueSePosa = receta && receta.posaLaFrase && /^(lead|melody)$/.test(String(clip.trackId || '')) && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (midiQueSePosa && Array.isArray(midiQueSePosa.notes)) return posarLaFrase(midiQueSePosa, receta.posaLaFrase === 'gancho');
    // TERRITORIO DE WIND-PHRASING (2026-09-09): los vientos YA tienen quien les cierre la
    // frase, y mejor —con respiro y con las notas que el soplador no llega a tocar—. Cuando
    // los dos módulos tocaban la misma línea, el alargue de aquí cambiaba qué notas retiraba
    // aquél y la línea perdía una (medido en balkan con trumpet-stac y en cinematic). Dos
    // autoridades sobre la misma nota es el error de siempre: el que llega después cede.
    if (typeof window.esPistaDeVientoQueRespira === 'function'
        && window.esPistaDeVientoQueRespira(clip.trackId, generoActual())) return 0;
    const midiClip = (window.midiClips && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
    if (!esSolista(String(clip.trackId || '').toLowerCase(), midiClip && midiClip.notes)) return 0;
    return cerrar(midiClip);
  }

  window.CierreDeFrase = {
    cerrarSiEsSolista,
    estado() {
      return {
        frasesVistas: stats.frases,
        cierresCortos: stats.cortes,
        alargadas: stats.alargadas,
        porGenero: { ...stats.porGenero },
      };
    },
  };
})();

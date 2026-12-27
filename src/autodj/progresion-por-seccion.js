/**
 * PROGRESIÓN POR SECCIÓN — la base armónica cambia con la parte de la canción. (2026-10-05)
 * ================================================================================================
 * Usuario: «añades instrumentos, pero la base de la canción y sus progresiones siempre parecen
 * iguales» / «exactamente iguales». Medido en techno y minimal: el enrutador (refresh-managed-clip-midi)
 * congelaba la progresión de arranque ('verse') para TODA la canción —la misma vuelta de cuatro
 * compases del primero al último en bajo, acordes, pad y cama— mientras el solista ya pedía la de cada
 * sección al plan de frases. Aquí el groove sigue con esa foto y build, pico y break (intro y outro
 * incluidos) toman la de su sección, con la MISMA clave que el solista (getAutoComposerSectionKey), así
 * base y melodía van juntas. Cacheada por canción, género y sección.
 *
 *   window.ProgresionPorSeccion.gradosDelCompas({ genero, cancion, compas, gradosDeLaCancion, preparar })
 *     → los grados que tocan en ese compás (o gradosDeLaCancion si la sección no trae los suyos).
 *     `preparar(grados)` lo pone el enrutador: cadencia y período fundamental, sus ayudantes de siempre.
 *
 * Knob: window.PROGRESION_POR_SECCION = false (la foto única de antes).
 */
(function () {
  'use strict';

  const sonProgresion = (grados) => Array.isArray(grados) && new Set(grados.map(Number)).size >= 2;

  function seccionDelCompas(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function' || typeof window.getAutoComposerSectionKey !== 'function') return 'verse';
    try {
      return window.getAutoComposerSectionKey(String((window.getAutoComposerPhaseAtBar(compas) || {}).key || ''));
    } catch (error) { window.RedDeFallos?.avisar(error, 'sección de la progresión'); return 'verse'; }
  }

  function gradosDelCompas({ genero, cancion, compas, gradosDeLaCancion, preparar }) {
    if (window.PROGRESION_POR_SECCION === false || !gradosDeLaCancion
        || typeof window.autoComposerPhrasePlan?.gradosDeSeccion !== 'function') return gradosDeLaCancion;
    // Con plan armónico (12-27) cada VEZ que sale una sección tiene su versión: segunda estrofa con giro, último estribillo
    // rearmonizado. Ya trae sus finales de frase: no pasa por `preparar`, que le pondría a todas el mismo V-I.
    const delPlanArmonico = window.PlanArmonico?.gradosDelCompas({ genero, cancion, compas });
    if (delPlanArmonico) return delPlanArmonico;
    const seccion = seccionDelCompas(compas);
    if (seccion === 'verse' || seccion === 'loop') return gradosDeLaCancion;
    const estado = window.state || {};
    if (!estado.__progresionPorSeccion || estado.__progresionPorSeccion.cancion !== cancion || estado.__progresionPorSeccion.genero !== genero) {
      estado.__progresionPorSeccion = { cancion, genero, grados: {} };
    }
    const cache = estado.__progresionPorSeccion.grados;
    if (!(seccion in cache)) {
      let grados = null;
      try { grados = window.autoComposerPhrasePlan.gradosDeSeccion(genero, seccion); } catch (error) { window.RedDeFallos?.avisar(error, 'grados de la sección'); }
      cache[seccion] = sonProgresion(grados) ? (typeof preparar === 'function' ? preparar([...grados]) : grados) : null;
    }
    return cache[seccion] || gradosDeLaCancion;
  }

  window.ProgresionPorSeccion = { gradosDelCompas };
})();

/**
 * PLATOS Y TOMS DE LA BANDA, DECIDIDOS AL COMPONER (2026-11-06, golpes-del-compas.js).
 *
 * El compositor de banda (band-composer.js) escribe cada compás qué pasos llevan crash, ride y tom
 * (state.crashSteps / rideSteps / tomSteps / tomVelocities), como escribe el patrón. Lo que se decidía al sonar era si
 * ENTRAN: el platillo marca entradas y no compases (platillo-de-entrada.js), en el break de club la batería calla
 * (baraja-de-breaks.js), y mientras la guitarra de crossover toca sola o tras su golpe final callan los platos
 * (guitarra-del-riff.js). Y el platazo de la banda de tres: el crash que la forma de crossover pone al entrar la banda,
 * en cada sección y en el uno de cada frase de cuatro del estribillo, donde el patrón no lo tiene ya.
 *
 * Aquí se decide todo eso para un paso cualquiera; schedule-note solo mezcla (mute, solo, volumen del canal, nivel del
 * arreglo). Crash, ride y platazo suenan por el canal del charles; el tom, por el de la caja.
 *
 * Por qué solo con el AutoDJ componiendo un género de banda (de schedule-note, 2026-07-08): en géneros que no son de
 * banda los arrays se quedaban «pegados» del último tema de banda y sonaban como percusión fantasma (161 toms en ~10 s).
 */
(function () {
  'use strict';

  const PASOS = 16;

  function bandaComponiendo() {
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    return Boolean(estado.autoComposerEnabled) && (
      (typeof window.isBandGenre === 'function' && window.isBandGenre(genero))
      || (window.AUTO_COMPOSER_REAL_BAND_GENRES instanceof Set && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(genero))
    );
  }

  /** Los platos y toms de un paso: [{ pieza: 'crash'|'ride'|'tom'|'platazo', tipo?, fuerza? }]. */
  function decidirPlatosYToms(pasoAbsoluto) {
    const estado = window.state || {};
    const paso = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    const golpes = [];
    const forma = window.RiffDeBajoDeCancion?.forma;
    if (bandaComponiendo()) {
      // El break que se queda sin batería (baraja de breaks): sin platos ni toms tampoco. Ni mientras la guitarra de
      // crossover toca sola o tras su golpe final.
      const callanEnElBreak = window.BarajaDeBreaks?.pasoDelBreakDeClub?.('crash') === false;
      const callanPorLaForma = Boolean(forma?.bandaCalla(pasoAbsoluto));
      // …salvo los toms del remate que devuelve a la banda (el último medio compás del solista a capela, 12-28).
      const tomDelRemate = callanEnElBreak && !callanPorLaForma && estado.tomSteps?.[paso]
        && window.BarajaDeBreaks.pasoDelBreakDeClub('tom', paso, pasoAbsoluto) === true;
      if (tomDelRemate) golpes.push({ pieza: 'tom', tipo: estado.tomSteps[paso], fuerza: estado.tomVelocities?.[paso] ?? 0.9 });
      if (!callanEnElBreak && !callanPorLaForma) {
        if (estado.crashSteps?.[paso] && (!window.PlatilloDeEntrada || window.PlatilloDeEntrada.entraElPlatillo(pasoAbsoluto))) {
          golpes.push({ pieza: 'crash' });
        }
        if (estado.rideSteps?.[paso]) golpes.push({ pieza: 'ride' });
        const tipoDeTom = estado.tomSteps?.[paso];
        if (tipoDeTom) golpes.push({ pieza: 'tom', tipo: tipoDeTom, fuerza: estado.tomVelocities?.[paso] ?? 0.9 });
      }
    }
    // EL PLATAZO DE LA BANDA DE TRES (2026-10-30, crossover-rage: «más contundencia»). La batería de fusión sale del
    // patrón de breakbeat, que no trae fila de crash: medido, 1 crash en 96 compases. Si el patrón ya lo tiene en ese
    // paso, no se dobla.
    if (!estado.crashSteps?.[paso] && forma?.crashDeLaBanda?.(pasoAbsoluto)) golpes.push({ pieza: 'platazo' });
    return golpes;
  }

  window.GolpesDelCompas?.registrar('platos-y-toms', { decidir: decidirPlatosYToms });
})();

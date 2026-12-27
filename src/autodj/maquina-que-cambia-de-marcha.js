/**
 * LA MÁQUINA CAMBIA DE MARCHA — el bajo de industrial por tramos de la canción (2026-12-21)
 * ================================================================================================
 * Juez: COLA-RECICLADA del bajo en machine-techno y ebm (24-31 compases) y, al dar a rhythmic-noise y
 * warehouse-dark el acorde único que pide su carta, ~100 compases sin estrenar una figura. El bajista duro de la
 * canción toca lo mismo de principio a fin, y con la raíz quieta ya no hay acorde que lo mueva. Una máquina no
 * desarrolla, pero sí cambia de marcha: la MISMA figura, y la canción en tres tramos.
 * primer tercio   tal cual.
 * tramo central   en los compases impares la última nota de los tiempos 2 y 4 abre a la quinta.
 * final (últimos 24 compases)   la nota del contratiempo del 3 muerde la ♭2 y el cierre del compás salta a la
 * octava; en los últimos 8, la octava va rotando de tiempo, compás a compás (a fondo).
 * Solo alturas: ni un ataque de más ni de menos, el pulso de la nave no se toca. El valle (pocas notas) se deja.
 * Y la cara que pide `segundaMenorCada: N` cierra cada N compases mordiendo la ♭2 de la tonalidad (ver más abajo).
 * Cuelga de RiffDeBajoDeCancion (riff-de-bajo-de-cancion.js, que se carga antes): el censo de globals no admite uno más.
 */
(function () {
  'use strict';

  const GENEROS_CON_MARCHAS = /^(industrial)$/;
  const NOTAS_DEL_COMPAS_CON_MARCHA = 5;   // menos es el valle de industrial: dos o cuatro notas largas, sin marcha que cambiar
  // POR CARA (2026-12-22, juez: COLA-RECICLADA del bajo en acid braindance, 36 compases, y en tech house ácido con filo).
  // La cara lo pide con `marchasDelBajo: { desdeNotas }` en su receta: `desdeNotas` es cuántas notas tiene su compás
  // lleno (el sub a contratiempo de tech house son cuatro), para no tocar el valle.
  function marchasDeLaCara() {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || null;
    const pedidas = receta && receta.marchasDelBajo;
    if (!pedidas || typeof pedidas !== 'object') return null;
    return {
      desdeNotas: Math.max(2, Math.round(Number(pedidas.desdeNotas) || NOTAS_DEL_COMPAS_CON_MARCHA)),
      segundaMenorCada: Math.max(0, Math.round(Number(pedidas.segundaMenorCada) || 0)),
    };
  }
  const COMPASES_DEL_FINAL = 24;
  function tramoDeLaCancion(compasAbsoluto) {
    try {
      const pasosPorCompas = Number(window.STEPS);
      if (!(pasosPorCompas > 0)) return null;
      const contexto = window.getArrangementContextForStep?.(compasAbsoluto * pasosPorCompas);
      const compasesDeLaCancion = Number(contexto?.plan?.totalBars);
      const compasActual = Number(contexto?.currentBar);
      if (!(compasesDeLaCancion > 0) || !Number.isFinite(compasActual)) return null;
      const quedan = compasesDeLaCancion - compasActual;
      if (quedan <= COMPASES_DEL_FINAL) return { tramo: 'final', aFondo: quedan <= 8 };
      return { tramo: compasActual >= compasesDeLaCancion / 3 ? 'central' : 'primero', aFondo: false };
    } catch (e) { window.RedDeFallos?.avisar(e, 'tramoDeLaCancion'); return null; }
  }
  // LA ♭2 QUE CIERRA LA FRASE (2026-12-22, juez: órbita oscura es frigia y su nota frigia no la tocaba nadie). La última
  // nota del compás que cierra la frase baja a la ♭2 de la TONALIDAD (no del acorde: sobre el VII sería otra nota), en la
  // octava más cercana a la que había, y cae por semitono en la tónica del compás siguiente.
  // En el compás previo al drop órbita calla el último tiempo (bajo-de-clip.js): ahí muerde la última que queda antes.
  function cerrarConLaSegundaMenor(delCompas, compasAbsoluto, finDelCompas, negra) {
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    const callaElUltimoTiempo = typeof window.orbitaIsPreDropBar === 'function' && window.isIngravidezOrbitaMode?.() && window.orbitaIsPreDropBar(compasAbsoluto);
    const queSuenan = callaElUltimoTiempo ? delCompas.filter((notaDelBajo) => (Number(notaDelBajo.startStep) || 0) < finDelCompas - negra) : delCompas;
    if (!queSuenan.length) return;
    const ultima = queSuenan.reduce((una, otra) => ((Number(otra.startStep) || 0) > (Number(una.startStep) || 0) ? otra : una));
    const alturaDeAntes = Math.min(...delCompas.map((notaDelBajo) => Number(notaDelBajo.pitch) || 0));
    const subida = ((((tonica + 1 - alturaDeAntes) % 12) + 12) % 12);
    ultima.pitch = alturaDeAntes + (subida > 6 ? subida - 12 : subida);
  }
  function maquinaQueCambiaDeMarcha(notas, genero, pasosPorCompas, compasDeInicio) {
    if (!Array.isArray(notas) || !notas.length) return notas;
    const delGenero = GENEROS_CON_MARCHAS.test(String(genero || '').toLowerCase());
    const deLaCara = delGenero ? null : marchasDeLaCara();
    if (!delGenero && !deLaCara) return notas;
    const notasDelCompasLleno = deLaCara ? deLaCara.desdeNotas : NOTAS_DEL_COMPAS_CON_MARCHA;
    const negra = pasosPorCompas / 4;
    const porCompas = new Map();
    for (const notaDelBajo of notas) {
      const compasLocal = Math.floor((Number(notaDelBajo.startStep) || 0) / pasosPorCompas);
      if (!porCompas.has(compasLocal)) porCompas.set(compasLocal, []);
      porCompas.get(compasLocal).push(notaDelBajo);
    }
    for (const [compasLocal, delCompas] of porCompas) {
      if (delCompas.length < notasDelCompasLleno) continue;   // el valle no cambia de marcha
      const compasAbsoluto = compasDeInicio + compasLocal;
      if (deLaCara && deLaCara.segundaMenorCada && (compasAbsoluto + 1) % deLaCara.segundaMenorCada === 0) {
        cerrarConLaSegundaMenor(delCompas, compasAbsoluto, (compasLocal + 1) * pasosPorCompas, negra);
        continue;   // un gesto por compás: el que muerde no abre además a la quinta ni a la octava
      }
      const lugar = tramoDeLaCancion(compasAbsoluto);
      if (!lugar || lugar.tramo === 'primero') continue;
      const raizDelCompas = Math.min(...delCompas.map((notaDelBajo) => Number(notaDelBajo.pitch) || 0));
      const pasoEnElCompas = (notaDelBajo) => (Number(notaDelBajo.startStep) || 0) - compasLocal * pasosPorCompas;
      const ultimaDelTiempo = (tiempo) => delCompas
        .filter((notaDelBajo) => Math.floor(pasoEnElCompas(notaDelBajo) / negra) === tiempo && (Number(notaDelBajo.pitch) || 0) === raizDelCompas)
        .sort((una, otra) => pasoEnElCompas(otra) - pasoEnElCompas(una))[0];
      if (lugar.tramo === 'central') {
        if (compasAbsoluto % 2 !== 1) continue;
        for (const tiempo of [1, 3]) { const abre = ultimaDelTiempo(tiempo); if (abre) abre.pitch = raizDelCompas + 7; }
        continue;
      }
      const muerde = ultimaDelTiempo(2);
      if (muerde) muerde.pitch = raizDelCompas + 1;
      const tiempoDeLaOctava = lugar.aFondo ? ((compasAbsoluto % 4) + 4) % 4 : 3;
      const salta = ultimaDelTiempo(tiempoDeLaOctava === 2 ? 0 : tiempoDeLaOctava);
      if (salta) salta.pitch = raizDelCompas + 12;
    }
    return notas;
  }

  if (window.RiffDeBajoDeCancion) window.RiffDeBajoDeCancion.maquinaQueCambiaDeMarcha = maquinaQueCambiaDeMarcha;
})();

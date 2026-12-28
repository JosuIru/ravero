/**
 * PROGRESIONES DE BANDA — los acordes de cada canción, compuestos como estrofa y vuelta. (2026-12-27)
 * ================================================================================================
 * Usuario: «cuando llevas un rato oyendo siempre al final las reconoces, es como que siempre son las mismas canciones».
 * Medido en ocho canciones por género tal como salen: dos bossas cualesquiera compartían progresión en más de ocho de
 * cada diez parejas. La causa: band-composer sorteaba cada sección de una tabla de dos a seis vueltas de cuatro acordes.
 *
 * Aquí la sección es un período de ocho: una célula del idioma y su vuelta, que empieza igual y sale por otra puerta. La
 * célula de la estrofa se reparte por bolsa barajada (no vuelve hasta que han salido todas) y el estribillo coge otra
 * que arranque en otro acorde. En semitonos desde la tónica, como las tablas de band-composer.
 *
 * Las células de cada género y las reglas de cada cara: idiomas-de-banda.js. En soul, gospel, rnb, pop y country lo compuesto
 * pasa además por la gramática (dominantes secundarias, acordes de paso): ahí esos adornos son el idioma (`conGramatica`).
 *
 * NO PASAN POR AQUÍ: el blues y las formas de jazz (su ciclo es la forma), el shuffle de blues del rock duro y el reggae
 * (un vamp por canción es su idioma).
 * Determinista por (género, canción, sección). Lo llama band-composer.js.
 * Namespace: window.ProgresionesDeBanda = { componer }.
 */
(function () {
  'use strict';

  const { IDIOMAS, POR_CARA } = window.IdiomasDeBanda;

  function modoDe(genero, intervalos) {
    const clases = new Set((intervalos || []).map((semitono) => ((Number(semitono) % 12) + 12) % 12));
    if (IDIOMAS[genero].mixolidio && clases.has(4) && clases.has(10)) return 'mixolidio';
    if (IDIOMAS[genero].dorico && clases.has(3) && clases.has(9)) return 'dorico';
    return clases.has(4) && !clases.has(3) ? 'mayor' : 'menor';
  }

  // Bolsa barajada: la célula de la estrofa no vuelve hasta que han salido todas.
  function deLaBolsa(lista, cancion, ...etiquetas) {
    const azar = window.Semillas.azar('bolsa-de-banda', ...etiquetas, Math.floor(cancion / lista.length));
    const orden = lista.slice();
    for (let indice = orden.length - 1; indice > 0; indice -= 1) {
      const otro = Math.floor(azar() * (indice + 1));
      [orden[indice], orden[otro]] = [orden[otro], orden[indice]];
    }
    return orden[cancion % orden.length];
  }

  /** La progresión (semitonos, con `calidades` si lleva dominantes de fuera) de esta canción y sección, o null si no es de aquí. */
  function componer({ genero: generoPedido, cara, cancion, seccion }) {
    const genero = String(generoPedido || '').toLowerCase();
    const reglas = POR_CARA[`${genero}:${cara}`] || {};
    if (!IDIOMAS[genero] || !window.Semillas || reglas.quieta) return null;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (receta && receta.esVamp === true && !reglas.tabla) return null;   // la quietud es su idioma
    if (seccion === 'prechorus') return null;   // la subida tiene su tabla propia: es función, no vuelta
    const intervalos = typeof window.gradosArmonicosVivos === 'function' ? window.gradosArmonicosVivos('progresiones-de-banda') : null;
    if (!Array.isArray(intervalos) || !intervalos.length) return null;   // aún sin escala: manda la tabla
    const modo = reglas.modo || modoDe(genero, intervalos);
    const idioma = IDIOMAS[reglas.idioma || genero];   // el bolero habla en bossa
    const tabla = (reglas.tabla && (!reglas.soloEn || reglas.soloEn === modo) ? reglas.tabla : idioma[modo]) || idioma.menor || idioma.mayor;
    const celulas = reglas.cabe ? tabla.celulas.filter(reglas.cabe) : tabla.celulas;
    const salidas = tabla.salidas && (reglas.cabe ? tabla.salidas.filter(reglas.cabe) : tabla.salidas);
    const deLaEstrofa = deLaBolsa(celulas, cancion, genero, modo);
    const azar = window.Semillas.azar('progresion-de-banda', genero, cancion, seccion);
    const elegir = (lista) => lista[Math.floor(azar() * lista.length) % lista.length];
    const contrastan = celulas.filter((celula) => celula !== deLaEstrofa && celula[0] !== deLaEstrofa[0]);
    const otras = celulas.filter((celula) => celula !== deLaEstrofa);
    const celula = /^(verse|cancion)$/.test(seccion) ? deLaEstrofa : elegir(contrastan.length && azar() < 0.7 ? contrastan : otras);
    const salida = salidas ? elegir(salidas) : null;
    const progresion = salida ? [...celula, celula[0], celula[1], ...salida] : [...celula, ...celula];
    const dominantes = [...(celula.dom7 || []), ...((salida && salida.dom7) || [])];
    if (IDIOMAS[genero].conGramatica) progresion.conGramatica = true;
    if (dominantes.length) progresion.calidades = Object.fromEntries(dominantes.map((raiz) => [raiz, 'dom7']));
    return progresion;
  }

  window.ProgresionesDeBanda = { componer };
})();

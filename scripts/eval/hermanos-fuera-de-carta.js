#!/usr/bin/env node
/**
 * HERMANOS FUERA DE CARTA — ¿qué caras pierden el instrumento de su carta por el timbre hermano? (2026-12-18)
 * ================================================================================================
 * TimbresHermanos.variar cambia, por canción, el banco de las pistas de acompañamiento (pad, keys, strings, stabs…)
 * por uno de su familia o de las caras hermanas: es a propósito («que la misma cara suene de distintas maneras»). Pero
 * cuando la carta de la cara NOMBRA ese instrumento, el hermano la incumple en una de cada N canciones, y el juez lo ve
 * solo si la canción medida cae en el hermano (palimpsesto/cita pasó dos canciones por suerte y fallaba 26 de 40).
 *
 * Sin navegador (~1 s): carga recetas, cartas y TimbresHermanos en node, simula 40 canciones por cara y lista cada
 * pista cuya carta nombra su banco y que sale con otro que la carta no admite. Cada fila es una decisión: si la familia
 * es legítima se AMPLÍA la carta; si el instrumento ES la cara, se CIERRA en la receta con `hermanos: { pista: [] }`.
 * No cierra nada en bloque: cerrar quita variación, que es lo que el usuario pide.
 *
 * Uso:
 *   node scripts/eval/hermanos-fuera-de-carta.js              # todas las caras
 *   node scripts/eval/hermanos-fuera-de-carta.js --canciones=80
 *   npm run eval:hermanos -- --check   # en `npm run check`: sale con error si hay alguna fila (base: 0, 12-18)
 */
'use strict';
const path = require('path');
const RAIZ = path.join(__dirname, '..', '..');
global.window = global; global.state = {};
const consolaOriginal = console.log; console.log = () => {};
for (const archivo of ['src/core/semillas.js', 'src/config/instruments-real.js', 'src/autocomposer/recetas-y-paletas-data.js', 'src/autocomposer/timbres-hermanos.js']) require(path.join(RAIZ, archivo));
console.log = consolaOriginal;
const rasgosDeLasCartas = require(path.join(RAIZ, 'scripts/lib/rasgos-de-las-cartas'));
// La MISMA regla que el juez (alias de banco, prefijos de familia, flauta = travesera): si no, la vara y el lector discrepan.
const { timbreCoincide } = require(path.join(RAIZ, 'scripts/eval/lectores/cartas-de-idioma'));
const admite = (comprobacion, banco) => comprobacion.permitidos.some((permitido) => timbreCoincide({ instrumento: banco }, permitido));
const argumentoCanciones = process.argv.find((argumento) => argumento.startsWith('--canciones='));
const CANCIONES = argumentoCanciones ? Math.max(1, Number(argumentoCanciones.split('=')[1]) || 40) : 40;
const { RECIPE_FAMILIES, GENRE_RECIPE_FAMILY } = window.RecetasYPaletas;
const PISTAS_QUE_VARIAN = /^(pad|synth_pad|chords|synth_stab|arp|keys|organ|strings)$/;
const filas = [];
for (const [genero, familia] of Object.entries(GENRE_RECIPE_FAMILY)) {
  for (const cara of RECIPE_FAMILIES[familia] || []) {
    if (cara.timbresFijos) continue;
    let rasgos = [];
    try { rasgos = rasgosDeLasCartas.rasgosDeLaCara(genero, cara.name) || []; } catch (error) { continue; }
    const comprobaciones = rasgos.filter((rasgo) => rasgo.dimension === 'timbre').flatMap((rasgo) => rasgo.comprobaciones || []);
    for (const [pista, banco] of Object.entries(cara.bancos || {})) {
      if (!PISTAS_QUE_VARIAN.test(pista) || (cara.hermanos && Array.isArray(cara.hermanos[pista]))) continue;
      const laNombra = comprobaciones.find((comprobacion) => comprobacion.tipo === 'timbre' && Array.isArray(comprobacion.permitidos) && admite(comprobacion, banco)
        && (comprobacion.pistas || []).some((pistaDeLaCarta) => pistaDeLaCarta === pista || (pistaDeLaCarta === 'pad' && pista === 'synth_pad')));
      if (!laNombra) continue;
      const salidas = {};
      for (let cancion = 1; cancion <= CANCIONES; cancion += 1) {
        state.autoComposerSongCounter = cancion;
        const elegido = window.TimbresHermanos.variar(genero, pista, banco, cara);
        salidas[elegido] = (salidas[elegido] || 0) + 1;
      }
      const fuera = Object.entries(salidas).filter(([elegido]) => !admite(laNombra, elegido));
      if (fuera.length) filas.push(`${genero}/${cara.name}  ${pista}=${banco}  carta {${laNombra.permitidos.join(', ')}}  fuera en ${fuera.reduce((suma, [, veces]) => suma + veces, 0)}/${CANCIONES}: ${fuera.map(([elegido, veces]) => `${elegido}×${veces}`).join(' ')}`);
    }
  }
}
[...new Set(filas)].sort().forEach((fila) => console.log(fila));
console.log(`\n${new Set(filas).size} pista(s) cuya carta nombra su banco y el hermano la incumple (${CANCIONES} canciones simuladas por cara).`);
// En la cadena de check: la base es CERO (12-18). Una fila nueva es una decisión pendiente —ampliar la carta o cerrar el
// hermano en la receta—, no ruido que se acepta.
if (process.argv.includes('--check') && filas.length) process.exitCode = 1;

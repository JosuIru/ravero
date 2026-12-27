#!/usr/bin/env node
/**
 * CONTRATOS DEL NÚCLEO — lo que las funciones de las que depende la variedad PROMETEN, comprobado. (2026-10-05)
 * ================================================================================================
 * Plan docs/PLAN-SANEAR-EL-MOTOR-2026-10-05.md, tanda S1. Nace de dos fallos del mismo día que hacían
 * repetir música y que ninguna de las 60 comprobaciones vio, porque miran la FORMA del código y no lo que
 * hace: un hash lineal que con pools de 7 daba la misma progresión a las canciones 13 y 20, y un hashSeed
 * que perdía argumentos y convertía texto en 0. Esto EJECUTA las funciones (src/core/semillas.js) y
 * comprueba su comportamiento:
 *
 *   · compatibilidad: la llamada de siempre (género, nº, sal) da la secuencia exacta de StrudelPatterns
 *   · ninguna parte se pierde: cambiar la cuarta parte, o un texto en la segunda, cambia la semilla
 *   · reparto: 700 canciones caen repartidas en pools de 3, 7 y 8 (cada cubo entre 0,6 y 1,4 de lo esperado)
 *   · sin colisión sistemática: la canción n y la n+7 comparten índice como mucho lo que da el azar (≤ 30 %)
 *
 * CONTROL NEGATIVO: los mismos tests sobre el hash lineal de antes TIENEN que fallar; si no, no miden nada.
 * Uso: node scripts/validate/contratos-del-nucleo.js  (en `npm run check`)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
function cargar(rutaRelativa, ventana) {
  vm.runInNewContext(fs.readFileSync(path.join(RAIZ, rutaRelativa), 'utf8'), { window: ventana, console }, { filename: rutaRelativa });
}

const ventana = {};
cargar('src/core/semillas.js', ventana);
cargar('src/autodj/strudel-drum-variation.js', ventana);
const { azar, indiceEstable } = ventana.Semillas;
const { mulberry32, hashSeed } = ventana.StrudelPatterns;

const fallos = [];
const comprobar = (nombre, ok, detalle) => { if (!ok) fallos.push(`${nombre}: ${detalle}`); };
const primeros = (generador, cuantos = 4) => Array.from({ length: cuantos }, () => generador());
const iguales = (a, b) => a.every((valor, indice) => valor === b[indice]);

// 1 · Compatibilidad exacta con StrudelPatterns.
for (const [genero, numero, sal] of [['techno', 3, 'gramatica-armonica'], ['house', 0, 'x'], ['celtic', 41, '']]) {
  comprobar('compatibilidad', iguales(primeros(azar(genero, numero, sal)), primeros(mulberry32(hashSeed(genero, numero, sal)))),
    `azar(${genero}, ${numero}, ${sal}) no da la secuencia de StrudelPatterns`);
}
// 2 · Ninguna parte se pierde.
comprobar('cuarta parte', !iguales(primeros(azar('techno', 3, 'build', 'a')), primeros(azar('techno', 3, 'build', 'b'))), 'la cuarta parte no cuenta');
comprobar('texto en la segunda', !iguales(primeros(azar('techno', '3:c4', 'x')), primeros(azar('techno', '7:c1', 'x'))), '"3:c4" y "7:c1" dan la misma semilla');
comprobar('texto no es cero', !iguales(primeros(azar('techno', '3:c4', 'x')), primeros(azar('techno', 0, 'x'))), 'un texto en la segunda parte vale 0');

// 3 y 4 · Reparto y colisiones de un índice estable (se aplican al nuevo y, como control, al lineal de antes).
function repartoYColisiones(indice) {
  const problemas = [];
  for (const modulo of [3, 7, 8]) {
    const cubos = new Array(modulo).fill(0);
    for (let cancion = 0; cancion < 700; cancion += 1) cubos[indice(`techno:verse:0:${cancion}`, modulo)] += 1;
    const esperado = 700 / modulo;
    if (cubos.some((cuenta) => cuenta < esperado * 0.6 || cuenta > esperado * 1.4)) problemas.push(`reparto desigual en pools de ${modulo}: ${cubos.join('/')}`);
  }
  let coinciden = 0; let pares = 0;
  for (let cancion = 10; cancion < 90; cancion += 1) {
    if (String(cancion).length !== String(cancion + 7).length) continue;
    pares += 1;
    if (indice(`techno:drop:0:${cancion}`, 7) === indice(`techno:drop:0:${cancion + 7}`, 7)) coinciden += 1;
  }
  if (coinciden / pares > 0.3) problemas.push(`la canción n y la n+7 comparten progresión el ${Math.round(coinciden / pares * 100)} % de las veces`);
  return problemas;
}
for (const problema of repartoYColisiones(indiceEstable)) comprobar('índice estable', false, problema);

function linealDeAntes(clave, modulo) {
  let h = 0;
  for (let i = 0; i < clave.length; i += 1) h = (h * 31 + clave.charCodeAt(i)) | 0;
  return ((h % modulo) + modulo) % modulo;
}
comprobar('control negativo', repartoYColisiones(linealDeAntes).length > 0, 'el hash lineal de antes PASA los tests: no miden nada');

if (fallos.length) {
  console.log('✗ CONTRATOS DEL NÚCLEO rotos:');
  for (const fallo of fallos) console.log('    ' + fallo);
  process.exit(1);
}
console.log('✓ Contratos del núcleo: semillas compatibles y completas, índice estable repartido y sin colisiones (el lineal de antes falla, como debe).');

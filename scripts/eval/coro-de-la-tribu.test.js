#!/usr/bin/env node
/**
 * EL CORO DE LA TRIBU — ¿la gente entra donde debe, deja solos a los tambores al principio y cambia de canción en canción? (2026-12-29)
 * Carga coro-de-la-tribu.js en un `vm`, sin audio, y mira qué canta en cada sección. También que un cálculo en archivo no corte los golpes.
 * Uso: node --test scripts/eval/coro-de-la-tribu.test.js
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..');
const leer = (archivo) => fs.readFileSync(path.join(raiz, 'src/audio', archivo), 'utf8');

function tribu(cancion) {
  let tirada = cancion * 7919 + 13;
  const azar = () => { tirada = (Math.imul(tirada, 1103515245) + 12345) >>> 0; return (tirada >>> 8) / 16777216; };
  const ventana = { state: { autoComposerSongCounter: cancion }, TamboresDeLaTribu: {}, Semillas: { salDeLaSesion: () => '', azar: () => azar, indiceEstable: () => 0 } };
  vm.runInContext(leer('coro-de-la-tribu.js'), vm.createContext({ window: ventana, Math, setTimeout }));
  return ventana.TamboresDeLaTribu.coro;
}
const seccion = (coro, papel, largo) => Array.from({ length: largo }, (_, dentro) => coro.compas({ papel, dentro, quedan: largo - dentro }));

test('los ocho primeros compases son solo de los tambores', () => {
  for (let cancion = 0; cancion < 20; cancion += 1) assert.ok(seccion(tribu(cancion), 'intro', 16).slice(0, 8).every((voces) => !voces.length));
});

test('en el verso la llamada va en el compás de los tambores solos, para no pisar a la máquina', () => {
  seccion(tribu(3), 'groove', 16).forEach((voces, dentro) => assert.equal(voces.length > 0, dentro >= 4 && dentro % 4 === 0, `compás ${dentro}`));
});

test('hay gritos en la subida y en el estribillo, y nadie canta en la despedida', () => {
  const gritos = (papel) => seccion(tribu(3), papel, 8).flat().filter(({ que }) => que === 'grito').length;
  assert.ok(gritos('build') >= 8 && gritos('estribillo') >= 4);
  assert.equal(seccion(tribu(3), 'outro', 8).flat().length, 0);
});

test('cada canción trae lo suyo', () => {
  const materiales = new Set(Array.from({ length: 40 }, (_, cancion) => JSON.stringify(tribu(cancion).materialDeLaCancion())));
  assert.ok(materiales.size > 25, `${materiales.size} distintos de 40`);
});

test('al calcular en archivo no se pone temporizador; en directo sí', () => {
  for (const [enArchivo, esperados] of [[true, 0], [false, 1]]) {
    let temporizadores = 0;
    const ventana = {};
    vm.runInContext(leer('percusion-de-muestras.js'), vm.createContext({ window: ventana, setTimeout: () => { temporizadores += 1; return 1; }, clearTimeout: () => {} }));
    const contexto = enArchivo ? { currentTime: 0, startRendering() {} } : { currentTime: 0 };
    ventana.PercusionDeMuestras.liberarAlAcabar({ context: contexto }, [], 1, 0.5);
    assert.equal(temporizadores, esperados);
  }
});

#!/usr/bin/env node
/**
 * El bajista de la canción: de vez en cuando otro bajo, y de vez en cuando un rato sin bajo (src/autocomposer/bajista-de-la-cancion.js).
 *   node --test scripts/eval/bajista-de-la-cancion.test.js
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

global.window = global;
const RAIZ = path.join(__dirname, '../../src');
require(path.join(RAIZ, 'core/semillas.js'));
require(path.join(RAIZ, 'autocomposer/bajista-de-la-cancion.js'));
const { OTRAS_VOCES, elegirVoz, cambiaDeVoz, seCallaEnEstaCancion, capaSuena, aplicarAlClip } = window.BajistaDeLaCancion;

const FORMA = (secciones) => {
  const compases = secciones.flatMap(([fase, largo]) => Array(largo).fill(fase));
  window.getAutoComposerPhaseAtBar = (compas) => ({ key: compases[Math.min(compases.length - 1, Math.max(0, compas - 100))], startBar: 100, totalBars: compases.length });
};
const estadoDe = (numero, receta) => (window.state = { autoComposerSongCounter: numero, autoComposerSongRecipe: receta });
const cancionQueCalla = (genero) => [1, 2, 3, 4].find((numero) => { estadoDe(numero, {}); return seCallaEnEstaCancion(genero); });
const compasesCallados = (genero, pista) => Array.from({ length: 96 }, (_, compas) => compas).filter((compas) => capaSuena(genero, pista, (100 + compas) * 16) === false);

test('dos de cada cinco canciones cambian de bajo, y la misma canción sale siempre igual', () => {
  for (const genero of ['house', 'techno', 'chillout', 'metal']) {
    const cambian = Array.from({ length: 20 }, (_, numero) => cambiaDeVoz(genero, numero)).filter(Boolean).length;
    assert.equal(cambian, 8, genero);
  }
  const voz = () => { const receta = { name: 'peak', bancos: {} }; const estado = estadoDe(1, receta); elegirVoz('house', estado); return receta.bassBank; };
  assert.equal(voz(), voz());
});

test('no estrena el que ya llevaba, ni el que toca otra pista, y respeta a la cara que dice que no', () => {
  for (let numero = 0; numero < 40; numero += 1) {
    const receta = { name: 'peak', bassBank: 'sub', bancos: { pad: 'fm-bass-lately' } };
    elegirVoz('house', estadoDe(numero, receta));
    if (receta.bajistaDeLaCancion) assert.ok(!['sub', 'fm-bass-lately'].includes(receta.bassBank));
    const dub = { name: 'deep-dub' };
    assert.equal(elegirVoz('techno', estadoDe(numero, dub)), null);
    const fija = { name: 'peak', timbresFijos: true };
    assert.equal(elegirVoz('house', estadoDe(numero, fija)), null);
  }
});

test('el hueco va una vez, al final del groove, y el bajo vuelve con la subida', () => {
  const numero = cancionQueCalla('house');
  estadoDe(numero, {});
  FORMA([['intro', 8], ['groove', 24], ['build', 8], ['peak', 16], ['break', 8], ['groove', 24], ['peak', 8]]);
  assert.deepEqual(compasesCallados('house', 'bass'), [24, 25, 26, 27, 28, 29, 30, 31]);
  assert.deepEqual(compasesCallados('house', 'lead'), []);
  const clip = { notes: [{ startStep: 0 }, { startStep: 16 * 7 }, { startStep: 16 * 8 }] };
  aplicarAlClip({ startBar: 124 }, clip, 'house', 'bass');
  assert.deepEqual(clip.notes, [{ startStep: 16 * 8 }]);
});

test('no deja dieciséis compases sin suelo: si detrás del groove viene el break, no hay hueco', () => {
  const numero = cancionQueCalla('minimal');
  estadoDe(numero, {});
  FORMA([['intro', 16], ['groove', 16], ['break', 8], ['peak', 16]]);
  assert.deepEqual(compasesCallados('minimal', 'bass_synth'), []);
  FORMA([['intro', 16], ['groove', 12], ['build', 8], ['groove', 24], ['peak', 16]]);
  assert.deepEqual(compasesCallados('minimal', 'bass_mid'), [52, 53, 54, 55, 56, 57, 58, 59]);
});

test('cada voz de la tabla existe como banco o como preset', () => {
  const fs = require('node:fs');
  const fuente = ['config/instruments-real.js', 'instruments/get-config.js', 'audio/fm-operadores.js', 'audio/wavetable.js'].map((archivo) => fs.readFileSync(path.join(RAIZ, archivo), 'utf8')).join('\n');
  const voces = new Set(Object.values(OTRAS_VOCES).flatMap((pistas) => Object.values(pistas).flat()));
  for (const voz of voces) assert.ok(new RegExp(`["']${voz}["']`).test(fuente), voz);
});

#!/usr/bin/env node
/**
 * LA PELEA DE LAS MÁQUINAS — ¿el bajo del pico de órbita rave toca lo mismo que acaba de decir la máquina? (2026-12-26)
 * Carga orbita-dialogo.js y orbita-pelea.js en un `vm` con una canción de mentira y comprueba, sin audio, lo que no se puede perder: que la
 * sentencia y el bajo caen en los mismos golpes, que el compás de la sentencia para, que en el último pico el bajo cambia de bando y
 * que las caras sin `pelea` no se enteran.
 * Uso: node --test scripts/eval/orbita-pelea.test.js
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..', '..');
const FORMA = [['intro', 8], ['groove', 24], ['build', 8], ['peak', 16], ['break', 16], ['build', 8], ['peak', 24], ['outro', 8]];
const FASES = FORMA.flatMap(([fase, compases]) => Array(compases).fill(fase));
const PRIMER_PICO = 40;
const SEGUNDO_PICO = 80;

function motor({ cancion = 1, pelea = true } = {}) {
  const ventana = { STEPS: 16, state: { autoComposerSongCounter: cancion }, isIngravidezOrbitaMode: () => true, getActiveSongRecipe: () => ({ pelea }),
    getAutoComposerPhaseAtBar: (compas) => ({ key: FASES[compas] || '' }), OrbitaVacio: { paisajeDeLaCara: () => ({ pareja: ['sonda', 'nodriza'], charla: 1.3 }) } };
  const contexto = vm.createContext({ window: ventana, console });
  for (const archivo of ['orbita-dialogo.js', 'orbita-pelea.js']) vm.runInContext(fs.readFileSync(path.join(raiz, 'src/audio', archivo), 'utf8'), contexto);
  return ventana.OrbitaVacio;
}
const pasosDe = (golpes) => Array.from(golpes, ({ paso }) => paso).join(' ');
const CANCIONES = Array.from({ length: 40 }, (_, i) => i);

test('el pico entra tocando los mismos golpes que la sentencia de la nodriza', () => {
  for (const cancion of CANCIONES) {
    const orbita = motor({ cancion });
    const [sentencia, ...resto] = orbita.turnosDelCompas(PRIMER_PICO - 1);
    assert.equal(sentencia.quien, 'nodriza');
    assert.equal(resto.length, 0);
    assert.equal(sentencia.golpes.reduce((suma, { largo }) => suma + largo, 0), 16);
    assert.equal(pasosDe(orbita.bajoDeLaPalabra(PRIMER_PICO)), pasosDe(sentencia.golpes));
  }
});

test('solo se para el compás de la sentencia', () => {
  const orbita = motor();
  assert.deepEqual(FASES.map((_, compas) => compas).filter((compas) => orbita.enSentencia(compas)), [PRIMER_PICO - 1, SEGUNDO_PICO - 1]);
});

test('después de dos compases vuelve el rodillo, sin pisarse y con la palabra más fuerte que el relleno', () => {
  for (const cancion of CANCIONES) {
    const orbita = motor({ cancion });
    const palabra = new Set(Array.from(orbita.golpesDeLaPalabra('nodriza', cancion), ({ paso }) => paso));
    const bajo = Array.from(orbita.bajoDeLaPalabra(PRIMER_PICO + 2));
    assert.equal(new Set(bajo.map(({ paso }) => paso)).size, bajo.length);
    bajo.forEach(({ paso, largo, fuerza }, i) => {
      assert.ok(paso + largo <= (bajo[i + 1]?.paso ?? 16), `canción ${cancion}: el golpe ${paso} pisa al siguiente`);
      assert.equal(fuerza > 90, palabra.has(paso));
    });
  }
});

test('en la mitad del último pico contesta la sonda y el bajo se cambia de bando; en los demás no', () => {
  const orbita = motor();
  const quienes = (desde, largo) => Array.from({ length: largo }, (_, i) => orbita.turnosDeLaPelea(desde + i, ['sonda', 'nodriza'])?.[0]?.quien || '');
  assert.deepEqual(quienes(PRIMER_PICO, 16).filter(Boolean), ['nodriza']);   // solo su palabra, con el primer golpe
  const remate = quienes(SEGUNDO_PICO, 24).indexOf('sonda');
  assert.equal(remate, 12);
  assert.equal(pasosDe(orbita.bajoDeLaPalabra(SEGUNDO_PICO + remate)), pasosDe(orbita.golpesDeLaPalabra('sonda')));
});

test('la bronca se acelera hacia el pico y cada vez está más rota', () => {
  const orbita = motor();
  const bronca = [8, 5, 2].map((faltan) => orbita.turnosDelCompas(PRIMER_PICO - faltan));
  assert.deepEqual(bronca.map((turnos) => turnos.length), [1, 2, 4]);
  assert.ok(bronca[0][0].rotura < bronca[1][0].rotura && bronca[1][0].rotura < bronca[2][0].rotura);
  assert.equal(new Set(Array.from(bronca[2], ({ quien }) => quien)).size, 2);
});

test('cada canción tiene su golpe', () => {
  const distintos = new Set(CANCIONES.map((cancion) => pasosDe(motor({ cancion }).golpesDeLaPalabra('nodriza', cancion))));
  assert.ok(distintos.size >= 12, `solo ${distintos.size} golpes distintos en ${CANCIONES.length} canciones`);
});

test('una cara sin pelea sigue como estaba', () => {
  const orbita = motor({ pelea: false });
  assert.equal(orbita.bajoDeLaPalabra(PRIMER_PICO), null);
  assert.equal(FASES.some((_, compas) => orbita.enSentencia(compas) || orbita.turnosDeLaPelea(compas, ['sonda', 'nodriza'])), false);
});

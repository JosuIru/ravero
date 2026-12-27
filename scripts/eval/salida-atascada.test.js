'use strict';
/**
 * ¿La salida que se queda muda con la canción avanzando se cura sola, sin confundirla con una sobrecarga? (2026-12-26)
 *
 * El PC de 4 núcleos del usuario: ceros exactos en el altavoz y el reloj del audio a su paso. Corren los dos módulos de
 * verdad (el vigía mide, salida-atascada cura) con un reloj de mentira.
 *   node --test scripts/eval/salida-atascada.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const leer = (archivo) => fs.readFileSync(path.join(__dirname, '../../src/core', archivo), 'utf8');

function pcDePrueba() {
  const pc = { real: 0, huecos: 0, curas: 0, pausas: [], reanudaciones: 0, atascada: false, pasoDelReloj: 1, seCura: true };
  const contexto = {
    state: 'running', currentTime: 0, playbackStats: { get underrunDuration() { return pc.huecos; } },
    suspend: async () => { pc.curas += 1; if (pc.seCura) pc.atascada = false; }, resume: async () => { pc.reanudaciones += 1; },
  };
  const window = { state: { playing: true }, audioCtx: contexto };
  const entorno = { window, setInterval: () => 0, setTimeout: (llamar, ms) => { pc.pausas.push(ms); setImmediate(llamar); }, performance: { now: () => pc.real * 1000 } };
  vm.createContext(entorno);
  vm.runInContext(leer('salida-atascada.js'), entorno);
  vm.runInContext(leer('vigia-de-fluidez.js'), entorno);
  const correr = async (segundos) => {
    for (let segundo = 0; segundo < segundos; segundo += 1) {
      pc.real += 1;
      contexto.currentTime += pc.pasoDelReloj;
      if (pc.atascada) pc.huecos += 1;
      window.VigiaDeFluidez.medirUnSegundo();
      await new Promise((resolver) => setImmediate(resolver));
    }
  };
  return { pc, window, correr };
}

test('muda con el reloj a su paso: pausa y reanuda en pocos segundos, una sola vez', async () => {
  const { pc, correr } = pcDePrueba();
  await correr(20);
  assert.equal(pc.curas, 0);
  pc.atascada = true;
  await correr(5);
  assert.equal(pc.curas, 1);
  await correr(120);
  assert.equal(pc.curas, 1);
});

test('una sobrecarga de verdad (el reloj se queda atrás) no la toca: es del vigía', async () => {
  const { pc, window, correr } = pcDePrueba();
  await correr(10);
  pc.atascada = true; pc.pasoDelReloj = 0.5;
  await correr(60);
  assert.equal(pc.curas, 0);
  assert.equal(window.VigiaDeFluidez.estado().nivel, 6);
});

test('si recae, da un respiro que crece y no deja 40 s de silencio entre intentos', async () => {
  const { pc, correr } = pcDePrueba();
  await correr(10);
  pc.atascada = true; pc.seCura = false;
  await correr(120);
  assert.ok(pc.curas >= 7 && pc.curas <= 12, `${pc.curas} curas en dos minutos`);
  assert.deepEqual(pc.pausas.slice(0, 4), [400, 800, 1600, 1600]);
  assert.equal(pc.reanudaciones, pc.curas);
});

test('si durante el respiro el usuario para la música, la cura no la reanuda', async () => {
  const { pc, window, correr } = pcDePrueba();
  await correr(10);
  pc.atascada = true; pc.seCura = false;
  await correr(4);
  assert.equal(pc.curas, 1);
  const reanudadas = pc.reanudaciones;
  window.audioCtx.suspend = async () => { window.state.playing = false; };
  await correr(20);
  assert.equal(pc.reanudaciones, reanudadas);
});

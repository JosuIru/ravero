'use strict';
/**
 * ¿El vigía de fluidez alivia sin provocar cortes él mismo? (2026-12-23)
 *
 * En las cajas negras de diciembre soltaba el último peldaño cada 90 s y volvían los cortes. Aquí corre el módulo de verdad
 * con un reloj de mentira y un PC que corta siempre que el alivio baja de cierto peldaño.
 *   node --test scripts/eval/vigia-de-fluidez.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const CODIGO = fs.readFileSync(path.join(__dirname, '../../src/core/vigia-de-fluidez.js'), 'utf8');

function pcQueNecesita(peldanoQueBasta) {
  const pc = { peldanoQueBasta, real: 0, audio: 0, reaplicaciones: 0, atmosfera: null };
  const window = {
    state: { playing: true, autoComposerGenre: 'ingravidez', autoComposerSecondaryGenre: 'reggae' },
    AUDIO_ENGINE_LITE: false, ATMOSPHERE_ENABLED: true, DRONE_LAYER: true,
    applyAutoComposerGenreImmediate: () => { pc.reaplicaciones += 1; },
    AtmosphereLayer: {
      isActiveForGenre: (genero) => genero === 'ingravidez', setGenre: (genero) => { pc.atmosfera = genero; },
      enable: () => { window.ATMOSPHERE_ENABLED = true; }, disable: () => { window.ATMOSPHERE_ENABLED = false; },
    },
    audioCtx: { state: 'running', getOutputTimestamp: () => ({ contextTime: pc.audio, performanceTime: pc.real * 1000 }) },
  };
  vm.runInNewContext(CODIGO, { window, setInterval: () => 0, performance: { now: () => pc.real * 1000 } });
  const vigia = window.VigiaDeFluidez;
  const correr = (segundos) => {
    const cortesAntes = vigia.estado().segundosConCortes;
    for (let segundo = 0; segundo < segundos; segundo += 1) {
      pc.real += 1;
      pc.audio += vigia.estado().nivel < pc.peldanoQueBasta ? 0.9 : 1;
      vigia.medirUnSegundo();
    }
    return vigia.estado().segundosConCortes - cortesAntes;
  };
  return { pc, window, vigia, correr };
}

test('un PC que necesita el último peldaño deja de recaer cada 90 s', () => {
  const { correr } = pcQueNecesita(6);
  correr(120);   // llega al peldaño que le basta
  const cortes = correr(3600);
  // Con la espera fija de 90 s eran 228 segundos con cortes; con la espera que se dobla, 36.
  assert.ok(cortes > 0 && cortes <= 50, `${cortes} segundos con cortes en una hora`);
});

test('si la carga afloja, devuelve toda la calidad', () => {
  const { pc, window, vigia, correr } = pcQueNecesita(6);
  correr(600);
  pc.peldanoQueBasta = 0;
  correr(3600);
  assert.strictEqual(vigia.estado().nivel, 0);
  assert.strictEqual(window.AUDIO_ENGINE_LITE, false);
  assert.strictEqual(window.DRONE_LAYER, true);
});

test('al cambiar de género se olvida la espera aprendida', () => {
  const { window, vigia, correr } = pcQueNecesita(6);
  correr(1500);
  assert.ok(vigia.estado().calmaPedida > 90);
  window.state.autoComposerGenre = 'celta';
  correr(1);
  assert.strictEqual(vigia.estado().calmaPedida, 90);
});

test('aliviar no reaplica el género, y al volver la atmósfera es la del que suena', () => {
  const { pc, window, vigia, correr } = pcQueNecesita(6);
  correr(120);
  assert.strictEqual(vigia.estado().nivel, 6);
  assert.strictEqual(window.ATMOSPHERE_ENABLED, false);
  window.state.autoComposerGenre = 'techno';   // no lleva atmósfera
  pc.peldanoQueBasta = 0;
  correr(200);
  assert.ok(vigia.estado().nivel < 6);
  assert.strictEqual(window.ATMOSPHERE_ENABLED, false);
  assert.strictEqual(pc.reaplicaciones, 0);
});

test('con los huecos que cuenta Chrome: ve el corte que el reloj esconde, y no ve cortes donde el reloj solo baila', () => {
  const { pc, window, vigia } = pcQueNecesita(0);
  const huecos = { underrunDuration: 0 };
  window.audioCtx.playbackStats = huecos;
  window.audioCtx.currentTime = 0;
  const pasarSegundos = (cuantos, huecoS, baileS) => {
    const cortesAntes = vigia.estado().segundosConCortes;
    for (let segundo = 0; segundo < cuantos; segundo += 1) {
      pc.real += 1;
      window.audioCtx.currentTime = pc.real + (segundo % 2 ? baileS : 0);
      huecos.underrunDuration += huecoS;
      vigia.medirUnSegundo();
    }
    return vigia.estado().segundosConCortes - cortesAntes;
  };
  pasarSegundos(6, 0, 0);
  assert.strictEqual(pasarSegundos(30, 0, 0.3), 0);
  assert.strictEqual(vigia.estado().nivel, 0);
  assert.strictEqual(pasarSegundos(3, 0.5, 0), 3);
  assert.ok(vigia.estado().nivel > 0);
});

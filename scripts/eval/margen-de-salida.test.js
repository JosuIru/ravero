'use strict';
/**
 * ¿Quién lleva el margen de salida amplio? Solo el equipo que ha tenido cortes y donde nadie toca en directo (2026-12-23).
 *   node --test scripts/eval/margen-de-salida.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const CODIGO = fs.readFileSync(path.join(__dirname, '../../src/audio/margen-de-salida.js'), 'utf8');

function equipo() {
  const pc = { ahora: Date.UTC(2026, 11, 23), guardado: {}, mandos: 0, avisos: 0 };
  /** Una carga de página: módulo recién leído, con lo que quedó guardado de la anterior. */
  pc.cargar = (margenRealS = 0.021) => {
    const window = {
      MandoMovil: { mandos: () => pc.mandos }, audioCtx: { baseLatency: margenRealS },
      isRealMobileAudioDevice: () => false, refreshAutoComposerStatus: () => { pc.avisos += 1; },
    };
    vm.runInNewContext(CODIGO, {
      window, Date: { now: () => pc.ahora }, performance: { now: () => pc.ahora },
      localStorage: { getItem: (clave) => pc.guardado[clave] ?? null, setItem: (clave, valor) => { pc.guardado[clave] = valor; } },
    });
    return window.MargenDeSalida;
  };
  return pc;
}
const cortar = (margen, veces) => { for (let vez = 0; vez < veces; vez += 1) margen.anotarCorte(); };

test('sin cortes, el de siempre; con cortes de verdad, el amplio desde la siguiente carga y durante dos semanas', () => {
  const pc = equipo();
  assert.strictEqual(pc.cargar().paraElContexto(), null);
  cortar(pc.cargar(), 2);
  assert.strictEqual(pc.cargar().paraElContexto(), null);
  cortar(pc.cargar(), 3);
  assert.strictEqual(pc.cargar().paraElContexto(), 0.1);
  pc.ahora += 15 * 24 * 3600000;
  assert.strictEqual(pc.cargar().paraElContexto(), null);
});

test('con un mando conectado, o tras tocar en directo, no hay retraso de más', () => {
  const pc = equipo();
  cortar(pc.cargar(), 3);
  pc.mandos = 1;
  assert.strictEqual(pc.cargar().paraElContexto(), null);
  pc.mandos = 0;
  pc.cargar().anotarDirecto();
  assert.strictEqual(pc.cargar().paraElContexto(), null);
  pc.ahora += 13 * 3600000;
  assert.strictEqual(pc.cargar().paraElContexto(), 0.1);
});

test('avisa una sola vez, y solo si el margen amplio ya está puesto', () => {
  const pc = equipo();
  pc.cargar(0.021).anotarDirecto();
  assert.strictEqual(pc.avisos, 0);
  const margen = pc.cargar(0.101);
  margen.anotarDirecto();
  margen.anotarDirecto();
  assert.strictEqual(pc.avisos, 1);
});

test('el planificador solo compensa el salto del búfer amplio', () => {
  const pc = equipo();
  assert.strictEqual(pc.cargar(0.021).adelantoDeMasS(), 0);
  assert.ok(Math.abs(pc.cargar(0.101).adelantoDeMasS() - 0.075) < 1e-9);
});

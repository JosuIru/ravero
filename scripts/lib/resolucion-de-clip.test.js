// Pruebas de src/core/resolucion-de-clip.js (2026-11-03, PLAN-DIEZ F5.4 fase 1): la conversión ticks ↔ pasos
// y, sobre todo, que un clip de PASOS devuelva exactamente las expresiones que los lectores usaban antes.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function cargar() {
  const ventana = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'core', 'resolucion-de-clip.js'), 'utf8'), { window: ventana });
  return ventana.ResolucionDeClip;
}
const R = cargar();

test('480 por negra, 120 por paso de semicorchea, 1920 por compás de 4/4', () => {
  assert.strictEqual(R.TICKS_POR_PASO, 120);
  assert.strictEqual(R.pasosATicks(16), 1920);
  assert.strictEqual(R.ticksAPasos(1920), 16);
  // el tresillo de corchea (un tercio de negra) es exacto en ticks y no en pasos
  assert.strictEqual(R.TICKS_POR_NEGRA % 3, 0);
  assert.strictEqual(R.TICKS_POR_NEGRA % 5, 0);
});

test('clip de pasos: las mismas expresiones que el disparo, la verja y la exportación', () => {
  const clip = { notes: [] };
  const casos = [
    { startStep: 4, durationSteps: 2 },
    { startStep: 4.5, durationSteps: 1 },          // redondeo hacia arriba, como `Math.round(startStep)`
    { startStep: 7, subStep: 0.25, durationSteps: 3 },
    { startStep: '3', durationSteps: '2' },        // cadenas: Number() igual que antes
    { durationSteps: 0 },                          // sin inicio → 0
    { startStep: 2.4999, durationSteps: 1.6 },
  ];
  for (const nota of casos) {
    assert.strictEqual(R.celdaDeInicio(nota, clip), Math.round(Number(nota.startStep) || 0));
    assert.strictEqual(R.fraccionDePaso(nota, clip), Number(nota.subStep) || 0);
    assert.strictEqual(R.inicioEnTicks(nota, clip), ((Number(nota.startStep) || 0) + (Number(nota.subStep) || 0)) * 120);
    assert.strictEqual(R.duracionEnTicks(nota, clip), (Number(nota.durationSteps) || 0) * 120);
    assert.ok(Object.is(R.duracionEnPasos(nota, clip), Number(nota.durationSteps)));
  }
  // un clip de pasos que trae startTick suelto (copiado de otro) se sigue leyendo en pasos
  assert.strictEqual(R.celdaDeInicio({ startStep: 3, startTick: 9999 }, clip), 3);
  assert.strictEqual(R.celdaDeInicio({ startStep: 3 }, null), 3);
});

test('clip en ticks: celda, fracción y vista sellada', () => {
  const tresillo = [0, 160, 320].map((startTick) => ({ startTick, durationTicks: 160, pitch: 60 }));
  const clip = { ticksPorNegra: 480, notes: tresillo };
  assert.deepStrictEqual(tresillo.map((nota) => R.celdaDeInicio(nota, clip)), [0, 1, 2]);
  assert.ok(Math.abs(R.fraccionDePaso(tresillo[1], clip) - 1 / 3) < 1e-12);
  assert.strictEqual(R.inicioEnTicks(tresillo[2], clip), 320);
  assert.strictEqual(R.sellarVista(clip), 3);
  assert.deepStrictEqual(tresillo.map((nota) => nota.startStep), [0, 1, 2]);
  assert.strictEqual(tresillo[0].subStep, undefined);
  assert.deepStrictEqual(tresillo.map((nota) => nota.durationSteps), [1, 1, 1]);
  assert.deepStrictEqual(R.vistaDesincronizada(clip), []);
  // una pasada en pasos mueve la vista y no los ticks: la vara lo caza
  tresillo[2].startStep = 3;
  assert.strictEqual(R.vistaDesincronizada(clip).length, 1);
  // sellar en un clip de pasos no toca nada
  assert.strictEqual(R.sellarVista({ notes: [{ startStep: 1, startTick: 0 }] }), 0);
});

// Las cuatro expresiones que los lectores tenían escritas a mano y que ahora pasan por el módulo, comparadas
// sobre notas al azar (números, fracciones, negativos, cadenas, vacíos): en un clip de pasos, idénticas.
test('equivalencia de los lectores en clips de pasos, notas al azar', () => {
  let semilla = 20261103;
  const azar = () => { semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0; return semilla / 2 ** 32; };
  const valor = () => {
    const tirada = azar();
    if (tirada < 0.08) return undefined;
    if (tirada < 0.12) return String(Math.round(azar() * 40));
    if (tirada < 0.15) return NaN;
    if (tirada < 0.2) return -azar() * 4;
    return tirada < 0.6 ? Math.round(azar() * 64) : azar() * 64;
  };
  const clip = { notes: [] };
  for (let vuelta = 0; vuelta < 5000; vuelta += 1) {
    const nota = { startStep: valor(), durationSteps: valor(), subStep: azar() < 0.3 ? azar() : undefined };
    // disparo (track-step-trigger): celda, duración y fracción
    assert.strictEqual(R.celdaDeInicio(nota, clip), Math.round(Number(nota?.startStep) || 0));
    assert.strictEqual(Math.max(1, Math.round(R.duracionEnPasos(nota, clip) || 1)), Math.max(1, Math.round(Number(nota?.durationSteps) || 1)));
    assert.strictEqual(R.fraccionDePaso(nota, clip), Number(nota?.subStep) || 0);
    // verja (has-midi-note-at-step)
    assert.strictEqual(Math.max(0, R.celdaDeInicio(nota, clip)), Math.max(0, Math.round(Number(nota.startStep) || 0)));
    // exportación (midi-export, 120 ticks por paso)
    assert.strictEqual(R.inicioEnTicks(nota, clip), ((Number(nota.startStep) || 0) + (Number(nota.subStep) || 0)) * 120);
    assert.strictEqual(Math.max(120, R.duracionEnTicks(nota, clip) || 120), Math.max(1, Number(nota.durationSteps) || 1) * 120);
  }
});

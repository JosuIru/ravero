'use strict';
// ¿track-balance llama MUDA a una pista medida con la canción ya acabada? Control de sus veredictos sin Chrome.
// Caso que lo motivó (2026-12-19): reggae:lovers, chords:rhodes en fase «final» a −120 dB exactos salía «MUDA» sonando.
const test = require('node:test');
const assert = require('node:assert');
const { veredictoDe } = require('./track-balance.js');

const SUELO = -89;
const BATERIA = -22;
const pistaCallada = { db: -120, peakDb: -120, dbActivo: -120, notas: 264, notasVentana: 36, instrument: 'rhodes', enBlueprint: true };

test('callada DENTRO de la canción sigue siendo MUDA (el control no se ablanda)', () => {
  assert.strictEqual(veredictoDe({ ...pistaCallada, fueraDeCancion: false }, BATERIA, SUELO, { trackId: 'chords' }), 'MUDA');
});

test('callada con la canción acabada es FUERA-DE-CANCIÓN, no MUDA', () => {
  assert.strictEqual(veredictoDe({ ...pistaCallada, fueraDeCancion: true }, BATERIA, SUELO, { trackId: 'chords' }), 'FUERA-DE-CANCIÓN');
});

test('enterrada con la canción acabada tampoco se juzga', () => {
  const baja = { ...pistaCallada, db: -45, peakDb: -38, dbActivo: -45, cobertura: 0.8, fueraDeCancion: true };
  assert.strictEqual(veredictoDe(baja, BATERIA, SUELO, { trackId: 'chords' }), 'FUERA-DE-CANCIÓN');
});

test('si suena FUERTE en el final, el juicio de nivel sigue valiendo', () => {
  const fuerte = { ...pistaCallada, db: -15, peakDb: -8, dbActivo: -15, cobertura: 0.9, fueraDeCancion: true };
  assert.strictEqual(veredictoDe(fuerte, BATERIA, SUELO, { trackId: 'chords' }), 'ATRONA');
});

test('sin el campo (JSON viejo) se comporta como antes', () => {
  assert.strictEqual(veredictoDe({ ...pistaCallada }, BATERIA, SUELO, { trackId: 'chords' }), 'MUDA');
});

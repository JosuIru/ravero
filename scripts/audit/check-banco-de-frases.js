#!/usr/bin/env node
/**
 * GUARDIÁN — salud del banco de frases melódicas (PhraseBank).
 * ============================================================================
 * El banco es la voz de la casa: `pickPhrase` es `songCounter % lista.length`, así que el
 * tamaño de cada lista ES el periodo con el que un oyente vuelve a escuchar la misma
 * melodía. Con 5 frases, el hook vuelve cada 5 canciones; con 9, cada 9.
 *
 * Qué vigila:
 *   1. MÍNIMO POR GÉNERO. Menos de 7 frases y el ciclo se nota en una sesión normal.
 *   2. FRASES CLONADAS ENTRE GÉNEROS. El caso que lo motiva (2026-08-30): techhouse era
 *      un alias de house en el banco, así que tocaba sus melodías LITERALES después de
 *      haberlo separado en timbre, BPM, groove, progresión y perfil. Dos géneros distintos
 *      no pueden compartir la misma melodía nota por nota.
 *   3. NOMBRES REPETIDOS y notas mal formadas (duración <= 0, altura absurda): errores de
 *      dedo al escribir frases a mano, que es como se escriben todas.
 *
 * Uso: node scripts/audit/check-banco-de-frases.js   (npm run check:banco)
 */
'use strict';

const path = require('path');
const repo = path.resolve(__dirname, '..', '..');

const MINIMO_POR_GENERO = 7;

global.window = {};
require(path.join(repo, 'src/autocomposer/phrase-bank.js'));
const PHRASES = global.window.PhraseBank && global.window.PhraseBank.PHRASES;
if (!PHRASES) { console.error('No se pudo cargar PhraseBank'); process.exit(1); }

let fallos = 0;
const huellas = new Map();   // notas serializadas → "genero/nombre"
const nombres = new Map();
let total = 0;

const cortos = [];
for (const [genero, lista] of Object.entries(PHRASES)) {
  if (!Array.isArray(lista)) continue;
  total += lista.length;
  if (lista.length < MINIMO_POR_GENERO) cortos.push(`${genero} (${lista.length})`);

  for (const frase of lista) {
    const nombre = String(frase && frase.name || '');
    if (nombres.has(nombre)) {
      console.log(`  ✗ nombre repetido "${nombre}": ${nombres.get(nombre)} y ${genero}`);
      fallos += 1;
    } else nombres.set(nombre, genero);

    if (!Array.isArray(frase.notes) || !frase.notes.length) {
      console.log(`  ✗ ${genero}/${nombre}: sin notas`);
      fallos += 1;
      continue;
    }
    for (const [semitono, corcheas] of frase.notes) {
      // null = SILENCIO (convención del banco desde synthwave 09-06: "el lead canta ~85 % del
      // tiempo"); el lector (refresh-managed, ruta PhraseBank) lo salta avanzando el tiempo.
      if (semitono === null) {
        if (!Number.isFinite(corcheas) || corcheas <= 0) { console.log(`  ✗ ${genero}/${nombre}: silencio con duración inválida (${corcheas})`); fallos += 1; }
        continue;
      }
      if (!Number.isFinite(semitono) || semitono < -24 || semitono > 24) {
        console.log(`  ✗ ${genero}/${nombre}: semitono fuera de rango (${semitono})`);
        fallos += 1;
      }
      if (!Number.isFinite(corcheas) || corcheas <= 0) {
        console.log(`  ✗ ${genero}/${nombre}: duración inválida (${corcheas})`);
        fallos += 1;
      }
    }

    const huella = frase.notes.map((n) => n.join(':')).join(',');
    if (huellas.has(huella)) {
      console.log(`  ✗ frase CLONADA entre géneros: ${genero}/${nombre} == ${huellas.get(huella)}`);
      fallos += 1;
    } else huellas.set(huella, `${genero}/${nombre}`);
  }
}

console.log('\n  BANCO DE FRASES — salud del vocabulario melódico\n');
console.log(`  ${Object.keys(PHRASES).length} géneros · ${total} frases · ${(total / Object.keys(PHRASES).length).toFixed(1)} por género`);
if (cortos.length) {
  console.log(`  ✗ por debajo del mínimo de ${MINIMO_POR_GENERO}: ${cortos.join(', ')}`);
  console.log('    (con N frases el mismo hook vuelve cada N canciones del género)');
  fallos += cortos.length;
} else {
  console.log(`  ✓ todos los géneros llegan al mínimo de ${MINIMO_POR_GENERO} frases.`);
}
if (fallos === 0) console.log('  ✓ sin frases clonadas entre géneros, nombres únicos, notas bien formadas.');
console.log('');
process.exit(fallos === 0 ? 0 : 1);

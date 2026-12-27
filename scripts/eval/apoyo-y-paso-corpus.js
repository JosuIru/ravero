#!/usr/bin/env node
/**
 * EVAL — APOYO Y PASO sobre el corpus real de melodía.
 * ============================================================================
 * Mide el COMPONENTE, no el sistema (la lección recurrente del proyecto): corre
 * `reescribirRitmoPorApoyoYPaso` sobre las frases de assets/training/melody-corpus.json
 * y compara antes/después. Sin navegador, sin AudioContext, sin robarle CPU al directo.
 *
 * Qué mide:
 *   - FRASES MONORRÍTMICAS: las que tienen un solo valor de nota. Son la escalera.
 *   - APOYO EN EL ACORDE: qué fracción del tiempo de la frase la ocupan notas del
 *     acorde. Si sube, las notas largas han caído donde deben.
 *   - PESO EN TIEMPO FUERTE: fracción del tiempo que ocupan las notas que empiezan
 *     en 1 y 3. Si sube, la frase tiene jerarquía métrica en vez de ser plana.
 *   - INVARIANTE: ningún compás puede cambiar de duración total (deriva).
 *
 * Uso: node scripts/eval/apoyo-y-paso-corpus.js [genero,genero...]
 */
'use strict';

const path = require('path');
const repo = path.resolve(__dirname, '..', '..');

// El módulo es un IIFE que cuelga de `window`: se le da uno de mentira.
global.window = global.window || {};
require(path.join(repo, 'src/autocomposer/apoyo-y-paso.js'));
const reescribir = global.window.reescribirRitmoPorApoyoYPaso;
const { esTonoDelAcorde } = global.window.__apoyoYPasoInternals;

const PASOS = 16;
const corpus = require(path.join(repo, 'assets/training/melody-corpus.json')).genres;
const filtro = String(process.argv[2] || '').split(',').filter(Boolean);

function analizar(degrees, durations) {
  let paso = 0;
  let tiempoEnAcorde = 0;
  let tiempoEnFuerte = 0;
  for (let i = 0; i < degrees.length; i += 1) {
    const dur = durations[i];
    if (esTonoDelAcorde(degrees[i])) tiempoEnAcorde += dur;
    if (paso === 0 || paso === 8) tiempoEnFuerte += dur;
    paso += dur;
  }
  return { tiempoEnAcorde, tiempoEnFuerte, valores: new Set(durations).size };
}

const filas = [];
let derivas = 0;
let frasesTotales = 0;

for (const [genero, acordes] of Object.entries(corpus)) {
  if (filtro.length && !filtro.includes(genero)) continue;
  const acc = {
    frases: 0, monoAntes: 0, monoDespues: 0,
    acordeAntes: 0, acordeDespues: 0,
    fuerteAntes: 0, fuerteDespues: 0, tiempo: 0, tocadas: 0,
  };
  for (const frases of Object.values(acordes)) {
    if (!Array.isArray(frases)) continue;
    for (const frase of frases) {
      if (!Array.isArray(frase) || frase.length < 3) continue;
      const degrees = [];
      const durations = [];
      for (const token of frase) {
        const m = String(token).match(/^([^:]+):(\d+)$/);
        if (!m) continue;
        degrees.push(m[1]);
        durations.push(Number(m[2]));
      }
      if (degrees.length < 3) continue;
      if (durations.reduce((a, b) => a + b, 0) !== PASOS) continue;   // solo compases exactos

      frasesTotales += 1;
      acc.frases += 1;
      const nuevas = reescribir(degrees, durations, {
        pasosPorCompas: PASOS, intensidad: 0.6, cerrarFrase: true,
      });
      if (nuevas.reduce((a, b) => a + b, 0) !== PASOS) derivas += 1;
      if (nuevas.some((d, i) => d !== durations[i])) acc.tocadas += 1;

      const antes = analizar(degrees, durations);
      const despues = analizar(degrees, nuevas);
      if (antes.valores === 1) acc.monoAntes += 1;
      if (despues.valores === 1) acc.monoDespues += 1;
      acc.acordeAntes += antes.tiempoEnAcorde;
      acc.acordeDespues += despues.tiempoEnAcorde;
      acc.fuerteAntes += antes.tiempoEnFuerte;
      acc.fuerteDespues += despues.tiempoEnFuerte;
      acc.tiempo += PASOS;
    }
  }
  if (acc.frases > 0) filas.push({ genero, ...acc });
}

const pct = (n, d) => (d ? (n / d * 100) : 0);
filas.sort((a, b) => (pct(b.monoAntes, b.frases) - pct(a.monoAntes, a.frases)));

console.log('\n  APOYO Y PASO — efecto sobre el corpus de melodía\n');
console.log('  ' + 'género'.padEnd(18) + 'frases'.padStart(7) + 'tocadas'.padStart(9)
  + 'monorrítmicas'.padStart(16) + 'apoyo en acorde'.padStart(18) + 'peso en fuerte'.padStart(17));
for (const f of filas) {
  const mono = `${pct(f.monoAntes, f.frases).toFixed(0)}% → ${pct(f.monoDespues, f.frases).toFixed(0)}%`;
  const acorde = `${pct(f.acordeAntes, f.tiempo).toFixed(1)}% → ${pct(f.acordeDespues, f.tiempo).toFixed(1)}%`;
  const fuerte = `${pct(f.fuerteAntes, f.tiempo).toFixed(1)}% → ${pct(f.fuerteDespues, f.tiempo).toFixed(1)}%`;
  console.log('  ' + f.genero.padEnd(18) + String(f.frases).padStart(7)
    + (pct(f.tocadas, f.frases).toFixed(0) + '%').padStart(9)
    + mono.padStart(16) + acorde.padStart(18) + fuerte.padStart(17));
}

const tot = filas.reduce((a, f) => ({
  frases: a.frases + f.frases, tocadas: a.tocadas + f.tocadas,
  monoAntes: a.monoAntes + f.monoAntes, monoDespues: a.monoDespues + f.monoDespues,
  acordeAntes: a.acordeAntes + f.acordeAntes, acordeDespues: a.acordeDespues + f.acordeDespues,
  fuerteAntes: a.fuerteAntes + f.fuerteAntes, fuerteDespues: a.fuerteDespues + f.fuerteDespues,
  tiempo: a.tiempo + f.tiempo,
}), { frases: 0, tocadas: 0, monoAntes: 0, monoDespues: 0, acordeAntes: 0, acordeDespues: 0, fuerteAntes: 0, fuerteDespues: 0, tiempo: 0 });

console.log('\n  TOTAL: ' + tot.frases + ' frases · tocadas ' + pct(tot.tocadas, tot.frases).toFixed(1) + '%');
console.log('    monorrítmicas   ' + pct(tot.monoAntes, tot.frases).toFixed(1) + '% → ' + pct(tot.monoDespues, tot.frases).toFixed(1) + '%');
console.log('    apoyo en acorde ' + pct(tot.acordeAntes, tot.tiempo).toFixed(2) + '% → ' + pct(tot.acordeDespues, tot.tiempo).toFixed(2) + '%');
console.log('    peso en fuerte  ' + pct(tot.fuerteAntes, tot.tiempo).toFixed(2) + '% → ' + pct(tot.fuerteDespues, tot.tiempo).toFixed(2) + '%');
console.log(derivas === 0
  ? '\n  ✓ INVARIANTE: ningún compás cambió de duración (0 derivas de ' + frasesTotales + ').\n'
  : '\n  ✗ DERIVA: ' + derivas + ' compases cambiaron de duración — NO integrar.\n');
process.exit(derivas === 0 ? 0 : 1);

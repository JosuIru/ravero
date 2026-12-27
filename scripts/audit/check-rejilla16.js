#!/usr/bin/env node
/**
 * GUARDIÁN DE LA REJILLA DE 16 — que no aparezcan supuestos NUEVOS de compás de 16 pasos (2026-11-05)
 * ================================================================================================
 * PLAN-PARTITURA-VERTICAL §3 (ticks y metro nativo), fase T0. El motor escribe en pasos de semicorchea y da por hecho
 * un 4/4 de 16 pasos en unos 1.000-1.500 sitios (`STEPS || 16`, `% 16`, `/ 16`, comparaciones con 16…): por eso los
 * metros impares se meten a la fuerza en 16 (el 7/8 y el 9/8 de la balcánica, el 6/8 celta de corcheas 3-2-3).
 * Convertirlos todos a ticks no compensa; lo que sí se puede es que NO CREZCAN mientras se prepara la rejilla fina
 * (T1, `Rejilla.canon`): este guardián congela el censo por archivo, como check:globalsnuevos con los globales.
 *
 *   - un archivo con MÁS supuestos que su referencia → exit 1. Lo bueno es leer el compás de `window.STEPS`
 *     (o, cuando exista, de la rejilla) en vez de escribir otro 16 literal;
 *   - un archivo con MENOS → aviso y sugerencia de --update (premiar el progreso);
 *   - `--update` reescribe la referencia: subirla es un acto consciente que se cuenta en el commit.
 *
 * Patrones (sobre el código sin comentarios de src/): `STEPS || 16`, `% 16`, `/ 16`, `* 16` y comparaciones con 16
 * (`=== 16`, `== 16`, `< 16`, `<= 16`, `> 16`, `>= 16`). Regex, no análisis: cuenta también algún 16 que no es un compás
 * (un MIDI, un tope de voces); eso da igual, lo que vigila es que el número no suba.
 *
 * Uso:  node scripts/audit/check-rejilla16.js [--update]
 * Síntomas: «el 7/8 suena metido en 4/4», «el 6/8 celta cojea», metros impares, supuestos de 16 pasos, ticks.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const REFERENCIA = path.join(__dirname, 'rejilla16-baseline.json');
const PATRONES = [
  /STEPS\s*\|\|\s*16\b/g,
  /%\s*16\b/g,
  /[/*]\s*16\b/g,
  /(?:===?|<=?|>=?)\s*16\b/g,
];

function archivosDe(dir) {
  const salida = [];
  for (const entrada of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const relativo = path.posix.join(dir, entrada.name);
    if (entrada.isDirectory()) salida.push(...archivosDe(relativo));
    else if (entrada.name.endsWith('.js')) salida.push(relativo);
  }
  return salida;
}

// Sin comentarios: el plan cuenta código, y los comentarios de este repo hablan mucho de «16 pasos».
function sinComentarios(codigo) {
  return codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

function censo() {
  const porArchivo = {};
  for (const archivo of archivosDe('src')) {
    const codigo = sinComentarios(fs.readFileSync(path.join(RAIZ, archivo), 'utf8'));
    const total = PATRONES.reduce((suma, patron) => suma + (codigo.match(patron) || []).length, 0);
    if (total) porArchivo[archivo] = total;
  }
  return porArchivo;
}

const actual = censo();
const totalActual = Object.values(actual).reduce((suma, n) => suma + n, 0);
if (process.argv.includes('--update') || !fs.existsSync(REFERENCIA)) {
  fs.writeFileSync(REFERENCIA, JSON.stringify(actual, null, 2) + '\n');
  console.log(`✓ referencia de la rejilla de 16 escrita: ${totalActual} supuestos en ${Object.keys(actual).length} archivos.`);
  process.exit(0);
}
const referencia = JSON.parse(fs.readFileSync(REFERENCIA, 'utf8'));
const crecen = Object.entries(actual).filter(([archivo, n]) => n > (referencia[archivo] || 0));
const bajan = Object.entries(referencia).filter(([archivo, n]) => (actual[archivo] || 0) < n);
if (crecen.length) {
  console.log('✗ GUARDIÁN DE LA REJILLA DE 16: supuestos NUEVOS de compás de 16 pasos.');
  for (const [archivo, n] of crecen) console.log(`    ${archivo}: ${referencia[archivo] || 0} → ${n}`);
  console.log('  Lee el compás de window.STEPS (o de la rejilla, cuando exista) en vez de otro 16 literal.');
  console.log('  Si es consciente: node scripts/audit/check-rejilla16.js --update, y cuéntalo en el commit.');
  process.exit(1);
}
if (bajan.length) {
  console.log(`✂ ${bajan.length} archivo(s) con menos supuestos de 16 — baja la referencia con --update para consolidarlo.`);
}
console.log(`✓ Sin supuestos nuevos de compás de 16 (${totalActual} en ${Object.keys(actual).length} archivos, congelados).`);

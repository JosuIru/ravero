#!/usr/bin/env node
/**
 * GUARDIÁN: LISTAS GEMELAS QUE DIVERGEN
 * ============================================================================
 * La MISMA lista de géneros/pistas/caras vive copiada en varios archivos (un regex
 * `/(a|b|c)/` o un `new Set([...])`). Cuando alguien añade un elemento en una copia y
 * no en la otra, algo queda mudo, mal enrutado o descoordinado — y en silencio, porque
 * las dos listas son correctas por separado.
 *
 * Es la clase de bug MÁS REPETIDA del repo. Cazadas a mano el 2026-08-28 (once):
 *   · 'vocal' estaba en el cubo ÉPICO de la escritura y la interpretación, y en el
 *     ÍNTIMO del timbre → el himno cantable de trance se timbraba en niebla: los dos
 *     gestos se cancelaban.
 *   · `minimal` faltaba en GENEROS_DE_PUMP_FUERTE — el género que MÁS vive del bombeo
 *     era el único electrónico puro con el duck genérico.
 *   · `tientos` en 2 de las 5 copias de PALOS_HONDOS → melodía honda con rasgueo y
 *     bajo festeros.
 *   · `funk` en una mitad de COMPING_BACKBEAT y no en la otra → el "One" borroso.
 *   · la gaita fuera del brillo-por-velocity que sus hermanas sí tenían.
 *
 * Cómo funciona: extrae listas de ≥4 elementos (regex de alternancia y Sets/arrays de
 * strings), las agrupa por similitud (Jaccard alto pero < 1: gemelas que NO coinciden)
 * y canta el delta exacto. Con baseline, porque muchas parejas divergen a propósito.
 *
 * Uso: node scripts/audit/check-listas-gemelas.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'listas-gemelas-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

const MIN_ELEMENTOS = 6;      // listas cortas coinciden por casualidad
const SIMILITUD_MINIMA = 0.86;   // gemelas de VERDAD: 0.62 daba 1591 parejas casuales

function listarJs(dir, acc = []) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entrada.name === 'node_modules' || entrada.name.startsWith('.')) continue;
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) listarJs(completo, acc);
    else if (entrada.name.endsWith('.js')) acc.push(completo);
  }
  return acc;
}

const listas = [];
for (const fichero of listarJs(path.join(RAIZ, 'src'))) {
  const texto = fs.readFileSync(fichero, 'utf8');
  const relativo = path.relative(RAIZ, fichero);
  const lineaDe = (indice) => texto.slice(0, indice).split('\n').length;

  // 1) Regex de alternancia: /(techno|house|trance|…)/
  for (const m of texto.matchAll(/\/\^?\(([a-z0-9|_\-]{12,})\)\$?\//g)) {
    const tokens = m[1].split('|').map((t) => t.trim()).filter(Boolean);
    if (tokens.length < MIN_ELEMENTOS) continue;
    listas.push({ fichero: relativo, linea: lineaDe(m.index), tokens: new Set(tokens), forma: 'regex' });
  }
  // 2) Sets y arrays de strings: new Set(['a','b',…]) / ['a','b',…]
  for (const m of texto.matchAll(/\[\s*((?:["'][a-z0-9_\-]+["']\s*,\s*){3,}["'][a-z0-9_\-]+["'])\s*,?\s*\]/g)) {
    const tokens = [...m[1].matchAll(/["']([a-z0-9_\-]+)["']/g)].map((x) => x[1]);
    if (tokens.length < MIN_ELEMENTOS) continue;
    listas.push({ fichero: relativo, linea: lineaDe(m.index), tokens: new Set(tokens), forma: 'lista' });
  }
}

function jaccard(a, b) {
  let comunes = 0;
  for (const t of a) if (b.has(t)) comunes += 1;
  return comunes / (a.size + b.size - comunes);
}

const hallazgos = [];
const detalle = [];
for (let i = 0; i < listas.length; i += 1) {
  for (let j = i + 1; j < listas.length; j += 1) {
    const a = listas[i];
    const b = listas[j];
    if (a.fichero === b.fichero && a.linea === b.linea) continue;
    const sim = jaccard(a.tokens, b.tokens);
    if (sim < SIMILITUD_MINIMA || sim === 1) continue;
    const soloA = [...a.tokens].filter((t) => !b.tokens.has(t));
    const soloB = [...b.tokens].filter((t) => !a.tokens.has(t));
    if (!soloA.length && !soloB.length) continue;
    // Firma estable (no depende del número de línea, que se mueve con cada edición).
    const firma = [a.fichero, b.fichero, [...soloA, '/', ...soloB].sort().join(',')].join(' | ');
    if (hallazgos.includes(firma)) continue;
    hallazgos.push(firma);
    detalle.push({ firma, a, b, sim, soloA, soloB });
  }
}

hallazgos.sort();
detalle.sort((x, y) => y.sim - x.sim);

if (VERBOSE) {
  console.log(`\n  LISTAS GEMELAS QUE DIVERGEN (${detalle.length}), más parecidas primero:`);
  for (const d of detalle.slice(0, 25)) {
    console.log(`\n    ${(d.sim * 100).toFixed(0)}%  ${d.a.fichero}:${d.a.linea}  ↔  ${d.b.fichero}:${d.b.linea}`);
    if (d.soloA.length) console.log(`         solo en la 1ª: ${d.soloA.join(', ')}`);
    if (d.soloB.length) console.log(`         solo en la 2ª: ${d.soloB.join(', ')}`);
  }
  console.log('');
}

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Parejas de listas casi identicas (>= ' + Math.round(SIMILITUD_MINIMA * 100)
      + '% de coincidencia) que DIVERGEN en algun elemento. Muchas divergen a proposito; '
      + 'lo que importa es que no aparezcan PAREJAS NUEVAS sin querer.',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} parejas divergentes.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} pareja(s) de listas gemelas que ahora DIVERGEN:`);
  for (const h of nuevos.slice(0, 12)) {
    const d = detalle.find((x) => x.firma === h);
    console.log(`\n      ${d.a.fichero}:${d.a.linea}  ↔  ${d.b.fichero}:${d.b.linea}  (${(d.sim * 100).toFixed(0)}%)`);
    if (d.soloA.length) console.log(`        solo en la 1ª: ${d.soloA.join(', ')}`);
    if (d.soloB.length) console.log(`        solo en la 2ª: ${d.soloB.join(', ')}`);
  }
  if (nuevos.length > 12) console.log(`\n      … y ${nuevos.length - 12} más.`);
  console.log('\n  Si la divergencia es a propósito, documenta el porqué en el código y');
  console.log('  actualiza el baseline (--update-baseline). Si no lo es, ese elemento se');
  console.log('  quedará mudo o descoordinado en silencio.\n');
  process.exit(1);
}

console.log(`  ✓ Sin parejas nuevas divergentes (${hallazgos.length} conocidas en baseline).`);

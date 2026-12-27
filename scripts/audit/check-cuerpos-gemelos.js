#!/usr/bin/env node
/**
 * GUARDIÁN DE CUERPOS GEMELOS — la misma función copiada en dos archivos.
 * ============================================================================
 * Hermano de check-global-collisions (mismo NOMBRE en dos sitios) y de check-listas-gemelas
 * (misma LISTA en dos sitios). Este mira el CUERPO: dos funciones de 8+ líneas que, sin
 * comentarios ni espacios, son idénticas aunque se llamen distinto o vivan en archivos
 * distintos. Es la deuda del copiar-pegar: se arregla una y la otra sigue rota.
 *
 * Caza del 2026-09-02: audio-node-pool.js entero duplicaba audio-pool.js (borrado),
 * alternarZonaSiNotaRepetida (57 líneas) vivía por duplicado en dos selectores de zona,
 * updateArrangementAdaptiveHeight y createManagedModal tenían una copia PISADA por el orden
 * de carga. Lo que queda en el baseline está auditado: helpers pequeños de percusión de mano,
 * el hash de premisa/transgresión, registerListener de los controles… — deuda menor conocida.
 *
 * Uso:
 *   node scripts/audit/check-cuerpos-gemelos.js                     # falla si hay grupos nuevos
 *   node scripts/audit/check-cuerpos-gemelos.js --update-baseline    # acepta los actuales
 *   node scripts/audit/check-cuerpos-gemelos.js --todas              # lista también el baseline
 */
'use strict';
const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');

const repo = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'cuerpos-gemelos-baseline.json');
const MIN_LINEAS = 8;

function listar(dir, salida = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listar(p, salida); else if (/\.js$/.test(e.name)) salida.push(p);
  }
  return salida;
}
const archivos = ['app.js', ...listar(path.join(repo, 'src')).map((r) => path.relative(repo, r))];
const grupos = new Map();
for (const ruta of archivos) {
  const texto = fs.readFileSync(path.join(repo, ruta), 'utf8');
  const re = /(?:function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:function\s*\([^)]*\)|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>))\s*\{/g;
  let m;
  while ((m = re.exec(texto)) !== null) {
    const nombre = m[1] || m[2];
    let i = re.lastIndex; let prof = 1;
    while (i < texto.length && prof) { if (texto[i] === '{') prof += 1; else if (texto[i] === '}') prof -= 1; i += 1; }
    const cuerpo = texto.slice(re.lastIndex, i - 1);
    if (cuerpo.split('\n').length < MIN_LINEAS) continue;
    const norm = cuerpo.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
    const hash = nodeCrypto.createHash('md5').update(norm).digest('hex').slice(0, 12);
    if (!grupos.has(hash)) grupos.set(hash, []);
    grupos.get(hash).push({ ruta, nombre, lineas: cuerpo.split('\n').length });
  }
}
const dups = [...grupos.entries()]
  .filter(([, g]) => new Set(g.map((x) => x.ruta)).size > 1)   // solo entre ARCHIVOS distintos
  .map(([hash, g]) => ({ hash, lineas: g[0].lineas, sitios: g.map((x) => x.ruta + ' ' + x.nombre).sort() }))
  .sort((a, b) => b.lineas - a.lineas);

const args = process.argv.slice(2);
const baseline = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
if (args.includes('--update-baseline')) {
  const nuevo = {};
  for (const d of dups) nuevo[d.hash] = baseline[d.hash] || { lineas: d.lineas, sitios: d.sitios, nota: 'PENDIENTE DE EXPLICAR' };
  fs.writeFileSync(BASELINE, JSON.stringify(nuevo, null, 2) + '\n');
  console.log('✓ Baseline de cuerpos gemelos: ' + dups.length + ' grupos aceptados.');
  process.exit(0);
}
console.log('\n  CUERPOS GEMELOS — la misma función (≥' + MIN_LINEAS + ' líneas) en dos archivos\n');
const nuevos = dups.filter((d) => !(d.hash in baseline));
const resueltos = Object.keys(baseline).filter((h) => !dups.some((d) => d.hash === h));
if (args.includes('--todas')) for (const d of dups) console.log('  · ' + d.lineas + ' líneas: ' + d.sitios.join('  |  '));
if (resueltos.length) console.log('  ℹ grupos que ya no existen (quítalos del baseline): ' + resueltos.length + '\n');
if (nuevos.length) {
  console.log('  ✗ ' + nuevos.length + ' grupo(s) NUEVO(S) de funciones idénticas en archivos distintos:');
  for (const d of nuevos) console.log('    ' + d.lineas + ' líneas: ' + d.sitios.join('  |  '));
  console.log('\n  Deja UNA (exportada en un namespace o en window) y que la otra la use. Si es a\n  propósito (dos módulos que no pueden depender entre sí): --update-baseline y explica la fila.\n');
  process.exit(1);
}
console.log('  ✓ Sin cuerpos gemelos nuevos (' + Object.keys(baseline).length + ' grupos conocidos en baseline).\n');

#!/usr/bin/env node
/**
 * GUARDIÁN: FILAS QUE NADIE PUEDE ALCANZAR (código que no llega a sonar)
 * ============================================================================
 * El patrón más caro del repo no es el código roto: es el código PERFECTO que nunca se
 * ejecuta. Una tabla indexada por género con una clave que no es ningún género —un typo,
 * un género renombrado, un subgénero que se llamó de otra forma— se lee como trabajo hecho
 * y jamás suena. Ya pasó con las filas de órbita/sueño, con los perfiles sin lector y con
 * las claves de sección que no llegaban.
 *
 * Detecta tablas POR GÉNERO por su propia forma: un objeto literal cuyas claves son en su
 * mayoría géneros del catálogo canónico (AUTO_COMPOSER_GENRE_TEMPOS). En una tabla así, la
 * clave que NO es un género es sospechosa: o es un alias vivo, o es una fila muerta.
 *
 * Uso: node scripts/audit/check-filas-inalcanzables.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'filas-inalcanzables-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

// ── Catálogo canónico de géneros ──────────────────────────────────────────────
// EL CENSO ES `AUTO_COMPOSER_ALL_GENRES` (core/auto-composer-config.js), NO
// AUTO_COMPOSER_GENRE_TEMPOS (2026-08-29). La primera versión usó la tabla de tempos, que
// es PARCIAL: no lista celtic ni disco ni country. Resultado: 89 acusaciones, todas
// falsas, contra géneros que existen perfectamente. Un guardián con un censo incompleto no
// avisa de nada: inventa. Por eso abajo se exige un mínimo y se aborta si no llega.
const fuenteCatalogo = fs.readFileSync(path.join(RAIZ, 'src/core/auto-composer-config.js'), 'utf8');
const iC = fuenteCatalogo.indexOf('const AUTO_COMPOSER_ALL_GENRES = [');
const bloqueC = fuenteCatalogo.slice(iC, fuenteCatalogo.indexOf('];', iC));
const GENEROS = new Set([...bloqueC.matchAll(/["']([a-z0-9_]+)["']/g)].map((m) => m[1]));
if (GENEROS.size < 40) {
  console.error(`  Catálogo de géneros no cargado (${GENEROS.size}). Guardián ABORTADO — no apruebo sin comparar.`);
  process.exit(2);
}

// TRES FUENTES DE FALSO POSITIVO, aprendidas a base de acusar en falso (2026-08-29). Con
// el censo bueno salían 71 claves "inalcanzables" y NINGUNA lo era:
//   1. ALIAS DEFENSIVOS: la tabla trae el canónico Y la variante (`celta: -1, celtic: -1`).
//   2. GÉNEROS FUERA DE ALL_GENRES: los hubo (`middleeastern`, copia de arabic que no se podía elegir
//      y solo sonaba en las pruebas; retirado el 2026-12-26).
//   3. TRADUCCIÓN ANTES DE CONSULTAR: el motor mapea `drumandbass → "dnb"` (autodj-subsystem,
//      hook-helpers) y luego indexa por "dnb", así que esas filas SÍ se alcanzan.
// Por eso esto vive con BASELINE y su valor es que NO CREZCA: una clave nueva que no sea
// género, ni alias del canónico presente en la misma tabla, ni destino de una traducción,
// sí es trabajo que no va a sonar. Comprobar esas tres cosas ANTES de tocar nada.
//
// Claves que aparecen en tablas por género y NO son géneros a propósito: familias, modos,
// valores por defecto y los géneros virtuales (que se resuelven por otra vía).
const NO_SON_GENEROS_A_PROPOSITO = new Set([
  'default', 'defaults', 'fallback', 'generic', 'generico', 'base', 'all', 'any', 'otros',
  'band', 'banda', 'electronic', 'electronica', 'acoustic', 'acustico', 'world', 'urban',
  'orbita', 'sueno', 'palimpsesto', 'ingravidez', 'mixed', 'auto', 'none', 'off',
  // Visibles desde que las claves entre comillas se leen enteras (2026-10-05; antes eran 'palimpsesto' y
  // 'celtic', cortadas en el guion): el género virtual palimpsesto-hard y los subcorpus melódicos.
  'palimpsesto-hard', 'celtic-irlandes', 'celtic-jig', 'celtic-vasco', 'medieval-cantiga', 'medieval-monodia',
]);

function listarJs(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listarJs(p, acc);
    else if (e.name.endsWith('.js')) acc.push(p);
  }
  return acc;
}

const hallazgos = [];
const detalle = [];
for (const fichero of listarJs(path.join(RAIZ, 'src'))) {
  const texto = fs.readFileSync(fichero, 'utf8');
  const relativo = path.relative(RAIZ, fichero);
  // Objetos literales asignados a una constante/propiedad: `NOMBRE = {` … `}`
  for (const m of texto.matchAll(/([A-Za-z_$][\w$]*)\s*=\s*\{\n([\s\S]{80,20000}?)\n(\s*)\};/g)) {
    const nombreTabla = m[1];
    const cuerpo = m[2];
    const indent = m[3].length + 2;
    // Claves de primer nivel de esa tabla
    // Una clave entre comillas se lee ENTERA (2026-10-05): 'techno:hipnotico' (tablas por género:cara)
    // se leía como "techno" —corte en los dos puntos— y convertía KIT_POR_RECETA en tabla por género.
    const claves = [...cuerpo.matchAll(new RegExp(`^\\s{${indent}}(?:"([^"\\n]+)"|'([^'\\n]+)'|([a-z0-9_]+))\\s*:`, 'gm'))]
      .map((k) => k[1] || k[2] || k[3]);
    if (claves.length < 8) continue;
    const sonGenero = claves.filter((k) => GENEROS.has(k));
    // Es "tabla por género" si la mayoría clara de sus claves son géneros reales.
    if (sonGenero.length < Math.max(6, claves.length * 0.6)) continue;
    const intrusas = claves.filter((k) => !GENEROS.has(k) && !NO_SON_GENEROS_A_PROPOSITO.has(k));
    if (!intrusas.length) continue;
    const linea = texto.slice(0, m.index).split('\n').length;
    for (const intrusa of intrusas) {
      hallazgos.push(`${relativo} · ${nombreTabla}.${intrusa}`);
      detalle.push({ relativo, linea, nombreTabla, intrusa, total: claves.length, generos: sonGenero.length });
    }
  }
}

hallazgos.sort();

if (VERBOSE) {
  console.log(`\n  CLAVES QUE NO SON GÉNEROS, EN TABLAS POR GÉNERO (${detalle.length}):`);
  for (const d of detalle) {
    console.log(`    ${d.relativo}:${d.linea}  ${d.nombreTabla} (${d.generos}/${d.total} géneros reales)  →  "${d.intrusa}"`);
  }
  console.log('');
}

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Claves que NO son generos del catalogo dentro de tablas indexadas por '
      + 'genero. Cada una es una fila que probablemente NUNCA se alcanza (typo, genero '
      + 'renombrado, alias que no existe). Las que sean alias vivos a proposito se quedan '
      + 'aqui como deuda conocida; lo que importa es que no aparezcan NUEVAS.',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} claves sospechosas.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} clave(s) NUEVA(s) que no son géneros, en tablas por género:`);
  for (const h of nuevos) console.log(`      ${h}`);
  console.log('\n  Esa fila no la alcanza nadie: el trabajo que contiene NO SUENA. Corrige el');
  console.log('  nombre, o documenta por qué es un alias legítimo y actualiza el baseline.\n');
  process.exit(1);
}

console.log(`  ✓ Sin claves nuevas inalcanzables (${hallazgos.length} conocidas en baseline).`);

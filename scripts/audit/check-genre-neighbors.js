#!/usr/bin/env node
/**
 * GUARDIÁN DE VECINDAD ENTRE GÉNEROS — "¿a qué se parece este género?", y que todos
 * contesten lo mismo cuando deban.
 * ============================================================================
 * Cuando un módulo no encuentra datos propios de un género, cae en un VECINO
 * (`*_ALIAS`, `*_BACKOFF`). El problema medido el 2026-07-29: hay OCHO tablas de esas,
 * cada una escrita por el autor de su módulo, sin que nada las cruce. Resultado: 21
 * géneros con vecino contradictorio. `edm` se parece a `trance` para los hooks, a
 * `house` para los acordes y la batería, a `techno` para los fills y a `pop` para la
 * melodía. `drumandbass` toma su melodía del banco de `metal`.
 *
 * Esto NO es "todos los vecinos deben coincidir": que el fill de batería de un dnb
 * mire a drill y su melodía no, puede ser una decisión correcta. Lo que no puede ser es
 * que sea un ACCIDENTE. Por eso el guardián agrupa por EJE (rítmico / melódico /
 * armónico): dentro de un eje, discrepar es sospechoso; entre ejes, es legítimo.
 *
 * Comprueba tres cosas:
 *   1. ROTO   — el vecino no existe como clave en la tabla que ese módulo consulta.
 *               Es un bug objetivo: el fallback no cae en nada y se va al genérico.
 *   2. TYPO   — el origen del alias no es un género canónico (el caso `dnb` frente a
 *               `drumandbass`, que ya ha costado tres bugs en este repo).
 *   3. DISCREPA — dos módulos del MISMO eje dan vecinos distintos al mismo género.
 *
 * Uso:  node scripts/audit/check-genre-neighbors.js  (npm run check:neighbors)
 *       --verbose  muestra también las discrepancias ya conocidas.
 * Sale 1 si aparece un ROTO/TYPO nuevo, o una tabla de alias sin registrar abajo.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const VERBOSE = process.argv.includes('--verbose');

// Registro de las tablas de vecindad conocidas. `eje` agrupa a las que deberían
// coincidir; `destino` es la tabla cuyas claves tienen que existir (si se sabe).
const TABLAS = [
  { archivo: 'src/autocomposer/hook-helpers.js', variable: 'HOOK_GENRE_ALIAS', eje: 'melodia', destino: { archivo: 'src/config/pattern-configs.js', variable: 'AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS_MULTI' } },
  { archivo: 'src/autodj/director-musical.js', variable: 'ALIAS', eje: 'direccion' },
  { archivo: 'src/config/chord-ngram-sampler.js', variable: 'CHORD_GENRE_BACKOFF', eje: 'armonia' },
  { archivo: 'src/autocomposer/run-bar.js', variable: 'DRUM_PATTERN_GENRE_ALIAS', eje: 'ritmo' },
  { archivo: 'src/autocomposer/phrase-bank.js', variable: 'ALIAS', eje: 'melodia', normaliza: true },
  { archivo: 'src/autocomposer/apply-genre-drum-fill.js', variable: 'FILL_GENRE_ALIAS', eje: 'ritmo' },
  { archivo: 'src/autocomposer/bass-ngram-sampler.js', variable: 'BASS_GENRE_BACKOFF', eje: 'bajo' },
  { archivo: 'src/config/melody-ngram-sampler.js', variable: 'MELODY_GENRE_BACKOFF', eje: 'melodia', normaliza: true },
  { archivo: 'src/config/drums-positional-sampler.js', variable: 'MODEL_GENRE_ALIAS', eje: 'ritmo' },
];

// Discrepancias YA EXISTENTES el día que se escribió esto. No se arreglan aquí: cambiar
// de dónde saca material un género altera su sonido y eso se decide escuchando. El
// guardián impide que la lista CREZCA. Para bendecir una nueva: añadirla aquí a mano,
// que es justo el momento de preguntarse si es deliberada.
const BASELINE_DISCREPANCIAS = new Set([
  // MELODÍA — el patrón salta a la vista una vez juntas: melody-ngram manda casi toda la
  // electrónica a `pop` (y el dnb a `metal`), no por criterio musical sino por qué géneros
  // tienen corpus. Los hooks eligen parientes de estilo; el n-gram elige por datos.
  'melodia:drumandbass', 'melodia:techhouse', 'melodia:deephouse', 'melodia:edm',
  'melodia:hardcore', 'melodia:funkrock',
  // RITMO
  'ritmo:hiphop', 'ritmo:dark', 'ritmo:edm', 'ritmo:chillout', 'ritmo:salsa',
]);

function leerObjeto(rutaRel, variable) {
  const ruta = path.join(RAIZ, rutaRel);
  if (!fs.existsSync(ruta)) return null;
  const codigo = fs.readFileSync(ruta, 'utf8');
  // Equilibrado de llaves: los objetos de este repo aparecen en una línea y en varias,
  // y un regex perezoso corta los anidados por la mitad.
  const inicio = codigo.search(new RegExp(`(?:const|let|var)\\s+${variable}\\s*=\\s*\\{`));
  if (inicio < 0) return null;
  const abre = codigo.indexOf('{', inicio);
  let profundidad = 0;
  for (let i = abre; i < codigo.length; i += 1) {
    if (codigo[i] === '{') profundidad += 1;
    else if (codigo[i] === '}') {
      profundidad -= 1;
      if (profundidad === 0) {
        try {
          return { objeto: vm.runInNewContext(`(${codigo.slice(abre, i + 1)})`), linea: codigo.slice(0, inicio).split('\n').length };
        } catch (e) { return null; }
      }
    }
  }
  return null;
}

// ── Catálogo canónico ────────────────────────────────────────────────────────
const cfg = fs.readFileSync(path.join(RAIZ, 'src/core/auto-composer-config.js'), 'utf8');
const listaCanon = cfg.match(/const AUTO_COMPOSER_ALL_GENRES = (\[[\s\S]*?\]);/);
const CANONICOS = new Set(vm.runInNewContext(`(${listaCanon[1]})`).map((g) => String(g).toLowerCase()));

// ── Tablas de alias que existen en el repo pero NO están registradas arriba ───
function recorrer(dir, salida = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) recorrer(p, salida);
    else if (e.name.endsWith('.js')) salida.push(p);
  }
  return salida;
}
const registradas = new Set(TABLAS.map((t) => `${t.archivo}::${t.variable}`));
const sinRegistrar = [];
for (const f of recorrer(path.join(RAIZ, 'src'))) {
  const rel = path.relative(RAIZ, f);
  const codigo = fs.readFileSync(f, 'utf8');
  for (const m of codigo.matchAll(/(?:const|let|var)\s+([A-Z][A-Z0-9_]*(?:_ALIAS|_BACKOFF))\s*=\s*\{/g)) {
    if (!registradas.has(`${rel}::${m[1]}`)) sinRegistrar.push(`${rel} → ${m[1]}`);
  }
}

// ── Recolección ──────────────────────────────────────────────────────────────
const porEje = new Map();      // eje → genero → [{modulo, vecino}]
const rotos = [];
const typos = [];

for (const tabla of TABLAS) {
  const leido = leerObjeto(tabla.archivo, tabla.variable);
  if (!leido) { console.warn(`  ⚠ no se pudo leer ${tabla.variable} en ${tabla.archivo}`); continue; }
  const destino = tabla.destino ? leerObjeto(tabla.destino.archivo, tabla.destino.variable) : null;
  const modulo = path.basename(tabla.archivo, '.js');

  for (const [origen, vecino] of Object.entries(leido.objeto)) {
    if (typeof vecino !== 'string') continue;
    // En las tablas de NORMALIZACIÓN la clave de entrada es un alias A PROPÓSITO
    // (`dnb` → `drumandbass`): ahí una clave no canónica es la función, no el fallo.
    // Y `celtic-irlandes` o `medieval-cantiga` son SUB-géneros con modelo propio, no typos.
    const esSubgenero = origen.includes('-') && CANONICOS.has(origen.split('-')[0]);
    if (!tabla.normaliza && !esSubgenero && !CANONICOS.has(origen)) {
      typos.push({ modulo, archivo: tabla.archivo, linea: leido.linea, origen, vecino });
    }
    if (destino && !(vecino in destino.objeto)) {
      rotos.push({ modulo, archivo: tabla.archivo, linea: leido.linea, origen, vecino, destino: tabla.destino.variable });
    }
    if (!porEje.has(tabla.eje)) porEje.set(tabla.eje, new Map());
    const delEje = porEje.get(tabla.eje);
    if (!delEje.has(origen)) delEje.set(origen, []);
    delEje.get(origen).push({ modulo, vecino });
  }
}

// ── Informe ──────────────────────────────────────────────────────────────────
let fallos = 0;

if (rotos.length) {
  console.log('\n  ROTO — el vecino no existe en la tabla destino (el fallback no cae en nada):');
  for (const r of rotos) console.log(`    ${r.archivo}:${r.linea}  ${r.origen} → "${r.vecino}" no está en ${r.destino}`);
  fallos += rotos.length;
}

if (typos.length) {
  console.log('\n  CLAVE NO CANÓNICA — el lookup recibe el nombre canónico, así que esta entrada');
  console.log('  solo se usa si alguien la busca por ese alias (revisar que no sea un `dnb`):');
  for (const t of typos) console.log(`    ${t.archivo}:${t.linea}  "${t.origen}" → ${t.vecino}   (¿género canónico?)`);
  // La cabecera promete "sale 1 si aparece un ROTO/TYPO nuevo" y el TYPO no sumaba (lo cazó
  // check:guardianes el 2026-09-22). Hoy hay 0, así que contarlo no rompe nada.
  fallos += typos.length;
}

const discrepanciasNuevas = [];
const discrepanciasConocidas = [];
for (const [eje, generos] of porEje) {
  for (const [genero, entradas] of generos) {
    const destinos = new Set(entradas.map((e) => e.vecino));
    if (destinos.size < 2) continue;
    const clave = `${eje}:${genero}`;
    const linea = `    [${eje}] ${genero} → ${[...destinos].join(' / ')}   (${entradas.map((e) => `${e.modulo}→${e.vecino}`).join(', ')})`;
    (BASELINE_DISCREPANCIAS.has(clave) ? discrepanciasConocidas : discrepanciasNuevas).push(linea);
  }
}

if (discrepanciasNuevas.length) {
  console.log('\n  DISCREPA (NUEVO) — dos módulos del mismo eje no se ponen de acuerdo:');
  discrepanciasNuevas.forEach((l) => console.log(l));
  fallos += discrepanciasNuevas.length;
}
if (VERBOSE && discrepanciasConocidas.length) {
  console.log('\n  DISCREPA (conocidas, en baseline):');
  discrepanciasConocidas.forEach((l) => console.log(l));
}

if (sinRegistrar.length) {
  console.log('\n  TABLA DE VECINDAD SIN REGISTRAR — añádela a TABLAS en este script (con su eje):');
  sinRegistrar.forEach((s) => console.log(`    ${s}`));
  fallos += sinRegistrar.length;
}

if (fallos) {
  console.error(`\n✗ ${fallos} problema(s) de vecindad entre géneros.`);
  process.exit(1);
}
console.log(`✓ Vecindad entre géneros sin problemas nuevos (${discrepanciasConocidas.length} discrepancias conocidas en baseline; --verbose para verlas).`);

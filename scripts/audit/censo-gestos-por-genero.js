#!/usr/bin/env node
/**
 * CENSO DE GESTOS EXPRESIVOS POR GÉNERO — ¿a quién le hemos apagado la creatividad?
 * ============================================================================
 * (2026-09-01, del oído del usuario: "¿caemos mucho en los tópicos de género sin dejar
 * demasiado espacio a la evolución y la creatividad de género?".)
 *
 * Cada vez que se construye un gesto expresivo —la submediante del clímax, el motivo que
 * vuelve, la cadencia que cierra, la resolución engañosa, el bend, la modulación, la
 * agógica— nace con una lista de géneros excluidos "por respeto a su idioma". Cada
 * exclusión es defendible por separado. El problema es el ACUMULADO, que nadie miraba:
 * los géneros con más personalidad acaban siendo los que MENOS ideas reciben, y la
 * creatividad se concentra en rock y pop. Este censo lo hace visible.
 *
 * NO es un guardián: no falla ni bloquea nada. Es una FOTO para decidir dónde traducir
 * un gesto al idioma del género en vez de apagarlo (la cadencia engañosa en un maqam no
 * es "no aplicar": es resolver a otro grado).
 *
 * Método: lee las listas REALES del código fuente (no una copia aquí, que divergiría —
 * es la clase de bug más repetida del repo) y aborta si alguna no se encuentra: un censo
 * con la vara incompleta no informa, inventa.
 *
 * Uso: node scripts/audit/censo-gestos-por-genero.js [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const VERBOSE = process.argv.includes('--verbose');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// ── Catálogo canónico (mismo criterio que check-filas-inalcanzables) ─────────────────
const fuenteCatalogo = leer('src/core/auto-composer-config.js');
const iCat = fuenteCatalogo.indexOf('const AUTO_COMPOSER_ALL_GENRES = [');
const bloqueCat = fuenteCatalogo.slice(iCat, fuenteCatalogo.indexOf('];', iCat));
const GENEROS = [...new Set([...bloqueCat.matchAll(/["']([a-z0-9_]+)["']/g)].map((m) => m[1]))];
if (GENEROS.length < 40) {
  console.error(`  Catálogo de géneros no cargado (${GENEROS.length}). ABORTADO: no informo sin censo.`);
  process.exit(2);
}

// Extractores. `tipo` dice cómo se lee la lista encontrada:
//   'excluye'  — los que aparecen NO reciben el gesto
//   'incluye'  — solo los que aparecen lo reciben (la ausencia es la exclusión)
const GESTOS = [
  {
    nombre: 'momento armónico', archivo: 'src/autocomposer/chord-moment.js',
    ancla: 'const GENEROS_SIN_MOMENTO = new Set([', fin: ']);', tipo: 'excluye',
    que: 'la submediante que pisa el bucle en el clímax',
  },
  {
    nombre: 'cadencia final', archivo: 'src/autocomposer/chord-moment.js',
    ancla: 'const esHipnoticoFinal = /^(', fin: ')$/', tipo: 'excluye',
    que: 'los dos últimos compases cierran V→I en vez de morir en fade',
  },
  {
    nombre: 'motivo que vuelve', archivo: 'src/autocomposer/song-theme.js',
    ancla: 'const GENEROS_SIN_TEMA = new Set([', fin: ']);', tipo: 'excluye',
    que: 'el tema se captura y reaparece (la memorabilidad)',
  },
  {
    nombre: 'cadencia formal', archivo: 'src/autodj/band-composer.js',
    ancla: 'const GENEROS_SIN_CADENCIA_FORMAL = new Set([', fin: ']);', tipo: 'excluye',
    que: 'el verso queda abierto en V y el estribillo cierra',
  },
  {
    nombre: 'transgresión', archivo: 'src/autocomposer/transgresion.js',
    ancla: 'const GENEROS_SIN_TRANSGRESION = new Set([', fin: ']);', tipo: 'excluye',
    que: 'la resolución engañosa en la llegada del estribillo',
  },
  {
    // El bend salió del monolito con las guitarras por género (troceo 2026-09-14).
    nombre: 'bend', archivo: 'src/autodj/guitarras-de-clip.js',
    ancla: 'const GENEROS_SIN_BEND = /^(', fin: ')$/', tipo: 'excluye',
    que: 'la nota que se dobla (expresión del solista)',
  },
  {
    nombre: 'modulación', archivo: 'src/autocomposer/tonal-plan.js',
    ancla: 'const FAMILIAS = {', fin: '\n  };', tipo: 'incluye',
    que: 'la canción viaja a otra tonalidad y vuelve',
  },
  {
    nombre: 'agógica', archivo: 'src/autocomposer/melodic-agogics.js',
    ancla: 'const DEFAULT_AGOGIC_GENRES = new Set([', fin: ']);', tipo: 'incluye',
    que: 'el tiempo se estira y encoge (rubato)',
  },
  {
    // La lista pasó a ternario con el knob GESTOS_EN_HOUSE (09-07): el ancla mira la rama por
    // DEFECTO (la de después de los dos puntos), que es la que corre salvo que se apague el knob.
    nombre: 'gestos hipnóticos', archivo: 'src/autocomposer/gestos-hipnoticos.js',
    ancla: '    : /^(', fin: ')$/', tipo: 'incluye',
    que: 'bombo fuera / redoble / tartamudeo: la sorpresa rítmica del machaque',
  },
];

const nombresEn = (texto) => new Set(
  [...texto.matchAll(/["']([a-z0-9_]+)["']/g)].map((m) => m[1])
    .concat([...texto.matchAll(/[(|]([a-z0-9_]+)(?=[|)])/g)].map((m) => m[1]))
    .filter((g) => GENEROS.includes(g)),
);

const apagadosPorGenero = new Map(GENEROS.map((g) => [g, []]));
const resumenGestos = [];
for (const gesto of GESTOS) {
  const fuente = leer(gesto.archivo);
  const desde = fuente.indexOf(gesto.ancla);
  if (desde < 0) {
    console.error(`  No encuentro la lista de "${gesto.nombre}" en ${gesto.archivo}.`);
    console.error('  ABORTADO: un censo con la vara incompleta inventa. Actualiza el ancla.');
    process.exit(2);
  }
  const hasta = fuente.indexOf(gesto.fin, desde + gesto.ancla.length);
  const bloque = fuente.slice(desde, hasta);
  const listados = nombresEn(bloque);
  const sinGesto = gesto.tipo === 'excluye'
    ? GENEROS.filter((g) => listados.has(g))
    : GENEROS.filter((g) => !listados.has(g));
  for (const g of sinGesto) apagadosPorGenero.get(g).push(gesto.nombre);
  resumenGestos.push({ ...gesto, sinGesto: sinGesto.length, conGesto: GENEROS.length - sinGesto.length });
}

console.log(`\n  CENSO DE GESTOS EXPRESIVOS · ${GENEROS.length} géneros × ${GESTOS.length} gestos\n`);
console.log('  Gesto                  llega a   apagado en   qué es');
console.log('  ' + '-'.repeat(94));
for (const r of resumenGestos) {
  console.log(`  ${r.nombre.padEnd(22)} ${String(r.conGesto).padStart(3)}/${GENEROS.length}   ${String(r.sinGesto).padStart(6)}       ${r.que}`);
}

const ranking = [...apagadosPorGenero.entries()]
  .map(([genero, apagados]) => ({ genero, n: apagados.length, apagados }))
  .sort((a, b) => b.n - a.n || a.genero.localeCompare(b.genero));

console.log(`\n  LOS MÁS CONGELADOS (gestos apagados de ${GESTOS.length})\n`);
for (const fila of ranking.slice(0, 18)) {
  console.log(`  ${String(fila.n).padStart(2)}/${GESTOS.length}  ${fila.genero.padEnd(16)} ${fila.apagados.join(', ')}`);
}
console.log(`\n  LOS MÁS ATENDIDOS\n`);
for (const fila of ranking.slice(-8).reverse()) {
  console.log(`  ${String(fila.n).padStart(2)}/${GESTOS.length}  ${fila.genero.padEnd(16)} ${fila.apagados.join(', ') || '— recibe todos'}`);
}

const media = ranking.reduce((s, f) => s + f.n, 0) / ranking.length;
const congelados = ranking.filter((f) => f.n >= GESTOS.length / 2).length;
console.log(`\n  → media de ${media.toFixed(1)} gestos apagados por género · ${congelados} géneros con la mitad o más apagados`);
console.log('  → cada exclusión es defendible por separado; el problema es el ACUMULADO.');
console.log('    Donde el número es alto, la pregunta no es "¿aplicamos el gesto?" sino');
console.log('    "¿cuál es la versión de este gesto EN ESTE idioma?".\n');

if (VERBOSE) {
  console.log('  DETALLE POR GÉNERO\n');
  for (const fila of ranking) console.log(`  ${fila.genero.padEnd(18)} ${fila.n}  ${fila.apagados.join(', ') || '—'}`);
}

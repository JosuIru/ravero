#!/usr/bin/env node
/**
 * GUARDIÁN DE CLAVES DE FAMILIA.
 * ============================================================================
 * `GENRE_FAMILY` (src/config/genre-taxonomy.js) define CUATRO familias y solo cuatro:
 * electronic, urban, band y world. Varios módulos indexan tablas por esa familia, y si
 * una tabla usa nombres que no existen, no falla: cae a su valor por defecto **en
 * silencio**, que es la peor forma de equivocarse en este motor.
 *
 * Pasó de verdad (07-27, continuous-automation.js): la tabla de profundidades se escribió
 * con siete claves inventadas —atmosfera, etnico, jazz-latin, orquestal— que no existen
 * en la taxonomía, y le FALTABA `world`. Como `world` es la familia de los VEINTE géneros
 * acústicos (flamenco, classical, orchestral, celtic, arabic, gypsyswing, ambient...),
 * todos ellos caían al fallback, que además era `electronic`: el perfil más agresivo.
 * Resultado audible: "flamenco se escucha sucio, como con algo que lo mancha" y "en los
 * géneros de banda la música no suena muy nítida". Cuatro claves muertas y una que
 * faltaba, sin un solo error en consola.
 *
 * Uso: node scripts/audit/check-family-keys.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');

// Tablas que se indexan por familia. Añadir aquí las nuevas.
const TABLAS = [
  { fichero: 'src/audio/continuous-automation.js', constante: 'PROFUNDIDAD_POR_FAMILIA' },
];

function cuerpoDe(texto, nombre) {
  const i = texto.indexOf(nombre);
  if (i < 0) return null;
  const inicio = texto.indexOf('{', i);
  let nivel = 0;
  for (let k = inicio; k < texto.length; k += 1) {
    if (texto[k] === '{') nivel += 1;
    else if (texto[k] === '}') { nivel -= 1; if (nivel === 0) return texto.slice(inicio + 1, k); }
  }
  return null;
}

// ── familias reales ──
const taxonomia = fs.readFileSync(path.join(repo, 'src', 'config', 'genre-taxonomy.js'), 'utf8');
const cuerpoFamilias = cuerpoDe(taxonomia, 'const GENRE_FAMILY');
if (!cuerpoFamilias) {
  console.error('✗ No se encontró GENRE_FAMILY en src/config/genre-taxonomy.js');
  process.exit(1);
}
const familiasReales = new Set();
for (const m of cuerpoFamilias.matchAll(/:\s*["']([a-z-]+)["']/g)) familiasReales.add(m[1]);

const problemas = [];
for (const { fichero, constante } of TABLAS) {
  const ruta = path.join(repo, fichero);
  if (!fs.existsSync(ruta)) continue;
  const cuerpo = cuerpoDe(fs.readFileSync(ruta, 'utf8'), `const ${constante}`);
  if (!cuerpo) { problemas.push(`${fichero}: no se encontró ${constante}`); continue; }
  const claves = new Set();
  for (const m of cuerpo.matchAll(/(?:^|\n)\s*["']?([a-z][a-z0-9-]*)["']?\s*:\s*\{/g)) claves.add(m[1]);

  const inventadas = [...claves].filter((c) => !familiasReales.has(c));
  const ausentes = [...familiasReales].filter((f) => !claves.has(f));
  if (inventadas.length) problemas.push(`${fichero} · ${constante}: claves que NO son familias → ${inventadas.join(', ')}  (nunca se usan)`);
  if (ausentes.length) problemas.push(`${fichero} · ${constante}: FALTAN familias → ${ausentes.join(', ')}  (esos géneros caen al valor por defecto, en silencio)`);
}

if (problemas.length) {
  console.error(`\n✗ ${problemas.length} desajuste(s) de claves de familia:\n`);
  for (const p of problemas) console.error(`  ${p}`);
  console.error(`\n  Familias válidas (GENRE_FAMILY): ${[...familiasReales].sort().join(', ')}`);
  console.error('  Una clave que no existe no da error: cae al valor por defecto sin avisar.\n');
  process.exit(1);
}
console.log(`✓ Claves de familia coherentes (${familiasReales.size} familias, ${TABLAS.length} tabla(s) indexada(s)).`);

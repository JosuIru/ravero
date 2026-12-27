#!/usr/bin/env node
/**
 * GUARDIÁN: todo estilo DESTACADO en la portada se puede sortear en "Aleatorio".
 *
 * Hermano de generos-en-el-selector.js, invariante inversa. Aquél vigila que nada
 * del motor sea inalcanzable desde la UI; éste vigila que nada de lo que la UI
 * ANUNCIA sea imposible de obtener.
 *
 * El caso (2026-09-04, medido abriendo la app como usuario nuevo): la portada del
 * modo sencillo destacaba 13 estilos agrupados por intención, y el pool del sorteo
 * "Aleatorio" (AUTO_COMPOSER_RANDOM_GENRES, app.js) sólo contenía 6 de ellos. Pulsar
 * el Play grande tenía PROHIBIDO devolver flamenco, celta, salsa, balcánica, órbita,
 * sueño y chillout — siete estilos anunciados en la primera pantalla, entre ellos dos
 * de las identidades más trabajadas del motor. El usuario pulsaba Play sobre una
 * portada que ofrecía gaita y compás andaluz, y le salía metal.
 *
 * Es la misma familia que "dos tablas correctas por separado que nadie cruzaba": la
 * portada estaba bien, el pool estaba bien, y el par estaba roto. La promesa de la
 * primera pantalla es una tabla más, y hay que cruzarla.
 *
 * Lo que NO comprueba a propósito: que el pool se limite a los destacados. El sorteo
 * puede ofrecer más de lo que la portada destaca (rock, jazz, hiphop…); lo que no
 * puede es ofrecer MENOS. La inclusión va en un solo sentido: portada ⊆ sorteo.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const FICHERO_PORTADA = 'src/ui/simple-mode.js';
const FICHERO_SORTEO = 'app.js';

// Los destacados de la portada: { genero: 'house', nombre: 'House', …, grupo: 'PARA BAILAR' }
function destacadosDeLaPortada() {
  const fuente = fs.readFileSync(path.join(RAIZ, FICHERO_PORTADA), 'utf8');
  const filas = [...fuente.matchAll(/\{\s*genero:\s*'([a-z0-9]+)'[^}]*?grupo:\s*'([^']+)'/g)];
  return filas.map((m) => ({ genero: m[1], grupo: m[2] }));
}

// El pool del sorteo "auto"/Aleatorio.
function poolDelSorteo() {
  const fuente = fs.readFileSync(path.join(RAIZ, FICHERO_SORTEO), 'utf8');
  const inicio = fuente.indexOf('const AUTO_COMPOSER_RANDOM_GENRES = [');
  if (inicio < 0) return null;
  const fin = fuente.indexOf('];', inicio);
  if (fin < 0) return null;
  const cuerpo = fuente.slice(inicio, fin);
  // Sólo cadenas entre comillas: los comentarios del bloque no aportan claves.
  return [...cuerpo.matchAll(/"([a-z0-9]+)"/g)].map((m) => m[1]);
}

const destacados = destacadosDeLaPortada();
const pool = poolDelSorteo();

if (!destacados.length) {
  console.log('  No se pudieron leer los destacados de la portada. Guardián omitido.');
  process.exit(0);
}
if (!pool) {
  console.error('  ✗ No se encontró AUTO_COMPOSER_RANDOM_GENRES en app.js.');
  process.exit(1);
}

const inalcanzables = destacados.filter((d) => !pool.includes(d.genero));

if (inalcanzables.length) {
  console.error('\n  ✗ Estilos DESTACADOS en la portada que el sorteo "Aleatorio" no puede dar:');
  for (const d of inalcanzables) {
    console.error(`      ${d.genero.padEnd(12)} (destacado en «${d.grupo}»)`);
  }
  console.error(`\n  La primera pantalla ofrece ${destacados.length} estilos y el sorteo alcanza`);
  console.error(`  ${destacados.length - inalcanzables.length}. Un usuario que pulse el Play grande no puede recibir lo que`);
  console.error(`  la portada le acaba de prometer.`);
  console.error(`\n  Arréglalo añadiéndolos a AUTO_COMPOSER_RANDOM_GENRES (${FICHERO_SORTEO}) —`);
  console.error(`  o quitándolos de los destacados (${FICHERO_PORTADA}) si no están listos.`);
  process.exit(1);
}

const extra = pool.filter((g) => !destacados.some((d) => d.genero === g)).length;
console.log(`✓ Los ${destacados.length} estilos destacados en la portada son sorteables (el pool ofrece ${extra} más).`);

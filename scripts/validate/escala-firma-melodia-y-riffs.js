#!/usr/bin/env node
/**
 * GUARDIÁN: LA MELODÍA Y LOS RIFFS TIENEN QUE ESTAR EN LA MISMA ESCALA.
 *
 * Hay DOS tablas `GENRE_SIGNATURE_SCALE`, una para cada mitad de la música:
 *   · src/core/symbolic-composer.js  → la escala a la que se cuantiza la MELODÍA
 *   · src/autodj/riff-to-notes.js    → la escala a la que se cuantizan los RIFFS
 * Cuando divergen, la melodía y el riff suenan a la vez en modos distintos. Y como suelen
 * diferir en UN SEMITONO en un solo grado, no se percibe como "otro modo": se percibe como
 * DESAFINADO. Es literalmente la queja que el usuario ha traído dos veces.
 *
 * Historial de esta misma grieta:
 *   · 2026-07-30 (r364) — balkan: la melodía en húngara y los riffs en frigia. Frigio y
 *     húngaro difieren en TRES grados de siete, todos por un semitono (2ª, 4ª y 7ª). El
 *     usuario lo reportó como "la balcánica siempre suena desafinada". Se arregló… solo en
 *     una de las dos tablas primero, y luego en la otra.
 *   · 2026-08-03 (auditoría) — seis géneros más se habían quedado atrás en el mismo sitio:
 *     goa, psytrance, psy, darkpsy y acid tenían frigio en la melodía (para preservar el b2
 *     de la 303) y caían al fallback 'minor' en los riffs; funk tenía dorio y caía a 'minor'
 *     (6ª mayor contra 6ª menor). Cinco de los seis son electrónicos de repertorio.
 *
 * Dos veces es patrón, no casualidad: son dos tablas que hay que mantener a mano y nadie
 * las cruzaba. Este guardián las cruza.
 *
 * NO exige que las tablas sean idénticas: exige que no se CONTRADIGAN. Un género presente
 * solo en una cae al fallback de la otra, y eso es justo el fallo — así que también se
 * reporta, salvo que el fallback coincida con lo declarado.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

// El fallback de cada lado cuando el género no tiene entrada.
const FALLBACK_MELODIA = 'minor';
const FALLBACK_RIFFS = 'minor';

function extraerTabla(rutaRelativa) {
  const fuente = fs.readFileSync(path.join(RAIZ, rutaRelativa), 'utf8');
  // Se ancla en la ASIGNACIÓN, no en la primera mención: el nombre aparece antes en usos
  // como GENRE_SIGNATURE_SCALE[genre] y el `{` siguiente sería el de otro bloque.
  const asignacion = /GENRE_SIGNATURE_SCALE\s*=\s*\{/.exec(fuente);
  if (!asignacion) throw new Error(`no se encontró la asignación de GENRE_SIGNATURE_SCALE en ${rutaRelativa}`);
  const abre = asignacion.index + asignacion[0].length - 1;
  // Se equilibran llaves en vez de buscar un cierre con regex: en riff-to-notes.js el `};`
  // va pegado a la última entrada y cualquier patrón anclado a fin de línea se lo pierde.
  // Se ignoran las llaves que aparezcan dentro de comentarios o de cadenas.
  let profundidad = 0;
  let fin = -1;
  let enCadena = null;
  let enComentarioDeLinea = false;
  let enComentarioDeBloque = false;
  for (let i = abre; i < fuente.length; i += 1) {
    const caracter = fuente[i];
    const siguiente = fuente[i + 1];
    if (enComentarioDeLinea) { if (caracter === '\n') enComentarioDeLinea = false; continue; }
    if (enComentarioDeBloque) { if (caracter === '*' && siguiente === '/') { enComentarioDeBloque = false; i += 1; } continue; }
    if (enCadena) {
      if (caracter === '\\') { i += 1; continue; }
      if (caracter === enCadena) enCadena = null;
      continue;
    }
    if (caracter === '/' && siguiente === '/') { enComentarioDeLinea = true; i += 1; continue; }
    if (caracter === '/' && siguiente === '*') { enComentarioDeBloque = true; i += 1; continue; }
    if (caracter === '"' || caracter === "'" || caracter === '`') { enCadena = caracter; continue; }
    if (caracter === '{') profundidad += 1;
    else if (caracter === '}') {
      profundidad -= 1;
      if (profundidad === 0) { fin = i; break; }
    }
  }
  if (fin === -1) throw new Error(`GENRE_SIGNATURE_SCALE sin cierre en ${rutaRelativa}`);
  const cuerpo = fuente.slice(abre, fin + 1);
  const caja = {};
  vm.createContext(caja);
  vm.runInContext(`this.__T = ${cuerpo};`, caja, { filename: rutaRelativa });
  return caja.__T;
}

const escalaDeMelodia = extraerTabla('src/core/symbolic-composer.js');
const escalaDeRiffs = extraerTabla('src/autodj/riff-to-notes.js');

const generos = new Set([...Object.keys(escalaDeMelodia), ...Object.keys(escalaDeRiffs)]);
const contradicciones = [];

for (const genero of [...generos].sort()) {
  const enMelodia = escalaDeMelodia[genero] || FALLBACK_MELODIA;
  const enRiffs = escalaDeRiffs[genero] || FALLBACK_RIFFS;
  if (enMelodia === enRiffs) continue;
  contradicciones.push({
    genero,
    melodia: escalaDeMelodia[genero] ? enMelodia : `${enMelodia} (por fallback: no está en la tabla)`,
    riffs: escalaDeRiffs[genero] ? enRiffs : `${enRiffs} (por fallback: no está en la tabla)`,
  });
}

console.log('ESCALA FIRMA — ¿melodía y riffs en el mismo modo?\n');
console.log(`  Géneros con escala firma declarada: ${generos.size}`);
console.log(`  symbolic-composer.js (melodía): ${Object.keys(escalaDeMelodia).length} entradas`);
console.log(`  riff-to-notes.js (riffs):       ${Object.keys(escalaDeRiffs).length} entradas\n`);

if (contradicciones.length) {
  for (const caso of contradicciones) {
    console.error(`  ✗ ${caso.genero.padEnd(14)} melodía: ${String(caso.melodia).padEnd(38)} riffs: ${caso.riffs}`);
  }
  console.error(`\n✗ ${contradicciones.length} género(s) con la melodía y los riffs en escalas distintas.`);
  console.error('  Suenan a la vez: una diferencia de un semitono en un grado NO se oye como "otro modo",');
  console.error('  se oye como DESAFINADO. Alinear las dos tablas (o declararlo en las dos si el fallback vale).');
  process.exit(1);
}

console.log(`  ✓ los ${generos.size} géneros declarados coinciden en las dos tablas.`);

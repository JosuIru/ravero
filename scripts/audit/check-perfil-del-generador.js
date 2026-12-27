#!/usr/bin/env node
/**
 * GUARDIÁN — géneros enrutados a un generador de melodía SIN perfil propio en él.
 * ============================================================================
 * El bug que lo motiva (2026-08-30): `afrobeats` y `world` estaban en
 * PENTATONIC_MELODY_GENRES, así que su melodía la escribía el generador pentatónico…
 * y como no tenían entrada en PENTATONIC_PROFILES, `getPerfil` los mandaba al perfil
 * POR DEFECTO, que es el de BLUES: pentatónica menor, blue note b5 y feel de shuffle.
 * Un afrobeats tocando un lick de blues, en silencio, sin que nada fallara.
 *
 * Es la misma familia de fallo que el repo ya tiene catalogada ("sistema bien hecho,
 * mal poblado"): el enrutado dice que un género pertenece aquí y la tabla de carácter
 * no se entera. No hay error, no hay aviso: hay un género sonando como otro.
 *
 * Este guardián cruza las dos listas de forma ESTÁTICA (sin navegador) y falla si
 * aparece un género nuevo enrutado y sin perfil. El baseline no existe a propósito:
 * hoy la cuenta es cero y debe seguir siéndolo.
 *
 * Uso: node scripts/audit/check-perfil-del-generador.js   (npm run check:perfilgen)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const repo = path.resolve(__dirname, '..', '..');

const leer = (rel) => fs.readFileSync(path.join(repo, rel), 'utf8');

/** Extrae la lista de géneros de un `const X = window.Y || ['a', 'b', …];` */
function listaDeGeneros(fuente, nombreConst) {
  const re = new RegExp(`const ${nombreConst}\\s*=\\s*window\\.[A-Z_]+\\s*\\|\\|\\s*(\\[[\\s\\S]*?\\]);`);
  const m = fuente.match(re);
  if (!m) return null;
  // Quita comentarios de línea antes de leer los literales.
  const cuerpo = m[1].replace(/\/\/[^\n]*/g, '');
  return [...new Set((cuerpo.match(/'[a-z0-9_-]+'/g) || []).map((s) => s.replace(/'/g, '')))];
}

/** Claves de primer nivel de un objeto literal `const TABLA = { clave: {…}, … }`. */
function clavesDeTabla(fuente, nombreConst) {
  const inicio = fuente.indexOf(`const ${nombreConst} = {`);
  if (inicio < 0) return null;
  let profundidad = 0;
  let fin = inicio;
  for (let i = fuente.indexOf('{', inicio); i < fuente.length; i += 1) {
    if (fuente[i] === '{') profundidad += 1;
    else if (fuente[i] === '}') { profundidad -= 1; if (profundidad === 0) { fin = i; break; } }
  }
  const cuerpo = fuente.slice(inicio, fin);
  return [...new Set((cuerpo.match(/^\s{4}'?([a-z0-9_-]+)'?:\s*\{/gm) || [])
    .map((s) => s.trim().replace(/'/g, '').replace(/:\s*\{$/, '')))];
}

const symbolic = leer('src/core/symbolic-composer.js');

const CASOS = [
  {
    generador: 'PentatonicMelodyGenerator',
    listaEnrutado: 'pentatonicGenres',
    archivoPerfiles: 'src/autocomposer/pentatonic-melody.js',
    tablaPerfiles: 'PENTATONIC_PROFILES',
    caeEn: 'blues (pentatónica menor + blue note, feel shuffle)',
  },
  {
    generador: 'ElectronicMelodyGenerator',
    listaEnrutado: 'electronicGenres',
    archivoPerfiles: 'src/autocomposer/electronic-melody.js',
    tablaPerfiles: 'CARACTER_POR_GENERO',
    caeEn: 'carácter neutro (densidad/celda/salto medios: el lead suena igual que el vecino)',
  },
];

let fallos = 0;
console.log('\n  PERFIL DEL GENERADOR — géneros enrutados que caen al perfil por defecto\n');

for (const caso of CASOS) {
  const enrutados = listaDeGeneros(symbolic, caso.listaEnrutado);
  const conPerfil = clavesDeTabla(leer(caso.archivoPerfiles), caso.tablaPerfiles);
  if (!enrutados || !conPerfil) {
    console.log(`  ✗ ${caso.generador}: no se pudo leer ${!enrutados ? caso.listaEnrutado : caso.tablaPerfiles}`
      + ' — ¿cambió el nombre o la forma de la tabla? Este guardián deja de vigilar si no se arregla.');
    fallos += 1;
    continue;
  }
  const huerfanos = enrutados.filter((g) => !conPerfil.includes(g));
  if (huerfanos.length === 0) {
    console.log(`  ✓ ${caso.generador}: los ${enrutados.length} géneros enrutados tienen perfil propio.`);
  } else {
    console.log(`  ✗ ${caso.generador}: ${huerfanos.length} sin perfil → caen a ${caso.caeEn}`);
    for (const g of huerfanos) console.log(`      · ${g}`);
    console.log(`    Arréglalo añadiéndoles entrada en ${caso.tablaPerfiles} (${caso.archivoPerfiles}).`);
    fallos += huerfanos.length;
  }
}

console.log('');
process.exit(fallos === 0 ? 0 : 1);

#!/usr/bin/env node
/**
 * GUARDIÁN: el generador que RECIBE la progresión por compás debe LEERLA.
 *
 * Tres veces el mismo bug en refresh-managed-clip-midi.js: el caller pasa
 * `chordRootPerBarForClip` en el contexto y la función no lo destructura — el
 * voice-leading queda muerto con el cable a un metro del enchufe (pad de trance
 * 07-22, colchón gitano 08-04, sostenidos de ingravidez 08-05; síntoma medido:
 * capas del MISMO colchón sosteniendo acordes distintos, 9ªs menores sostenidas).
 *
 * Chequeo estático sobre el archivo: para cada llamada `generarX(midiClip, {...
 * chordRootPerBarForClip ...})`, el CUERPO de `function generarX(` debe mencionar
 * `chordRootPerBarForClip`. Si no, FALLA con el nombre de la función.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ_SRC = path.resolve(__dirname, '..', '..', 'src');
const FICHERO = path.join(RAIZ_SRC, 'autodj', 'refresh-managed-clip-midi.js');
const src = fs.readFileSync(FICHERO, 'utf8');

// Desde que las familias salen del monolito a su propio archivo (ingravidez, 2026-09-14),
// el caller y el CUERPO ya no viven juntos: en el monolito queda un wrapper que delega y
// que, lógicamente, no menciona el campo. Buscar solo aquí daba falso positivo justo en las
// funciones que SÍ lo leen. El cuerpo se busca en todo `src/`.
function todosLosFuentes(dir) {
  const salida = [];
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) salida.push(...todosLosFuentes(ruta));
    else if (entrada.name.endsWith('.js')) salida.push(ruta);
  }
  return salida;
}
const FUENTES = todosLosFuentes(RAIZ_SRC).map((ruta) => fs.readFileSync(ruta, 'utf8'));

// ¿Alguna definición de `nombre` en todo src/ menciona el campo? Basta una: el wrapper del
// monolito y el cuerpo real son la misma función a ojos de quien llama.
function algunCuerpoLoLee(nombre, campo) {
  for (const fuente of FUENTES) {
    let desde = 0;
    for (;;) {
      const inicio = fuente.indexOf(`function ${nombre}(`, desde);
      if (inicio < 0) break;
      const fin = fuente.indexOf('\n  function ', inicio + 10);
      const cuerpo = fuente.slice(inicio, fin > inicio ? fin : inicio + 20000);
      if (cuerpo.includes(campo)) return true;
      desde = inicio + 10;
    }
  }
  return false;
}

// Llamadas que pasan la progresión: generarX(midiClip, { ..., chordRootPerBarForClip, ... })
const llamadas = new Set();
const reLlamada = /(generar[A-Za-z0-9_]+)\s*\(\s*midiClip\s*,\s*\{[^}]*chordRootPerBarForClip[^}]*\}/g;
let m;
while ((m = reLlamada.exec(src)) !== null) llamadas.add(m[1]);

const sordas = [];
for (const nombre of llamadas) {
  if (!algunCuerpoLoLee(nombre, 'chordRootPerBarForClip')) sordas.push(nombre);
}

if (sordas.length) {
  console.error(`\n  ✗ ${sordas.length} generador(es) RECIBEN chordRootPerBarForClip y NO lo leen:`);
  for (const nombre of sordas) console.error(`      ${nombre} — el caller pasa la progresión por compás y el cuerpo no la menciona`);
  console.error(`\n  Es el bug del voice-leading muerto (3 casos ya): destructura el campo en el`);
  console.error(`  contexto y usa la raíz POR COMPÁS, o deja de pasarlo en la llamada si es a propósito.`);
  process.exit(1);
}
console.log(`✓ Progresión por compás: ${llamadas.size} generadores la reciben y todos la leen.`);

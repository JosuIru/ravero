#!/usr/bin/env node
/**
 * GUARDIÁN: FILAS DE SECCIÓN QUE NADIE PUEDE ALCANZAR.
 * ============================================================================
 * Hermano de check-filas-inalcanzables.js, que vigila el primer nivel (las filas por
 * GÉNERO). Este vigila el segundo: las filas por SECCIÓN dentro de esas tablas.
 *
 * EL BUG QUE LO MOTIVA (2026-08-30). `normalizeSectionLayerPlanSection` mapea verse→groove
 * y chorus→peak ANTES de buscar la fila, así que la tabla solo se consulta por las claves
 * que ese normalizador produce. Los seis géneros de banda tenían sus filas escritas con los
 * nombres de banda —`verse:` y `chorus:`— y por tanto NUNCA se leían: doce filas, el verso
 * y el estribillo de rock, pop, funk, soul, reggae y ska, es decir el cuerpo de la canción,
 * sin plan de capas y con todo sonando a la vez. El plan se había escrito el día anterior
 * para arreglar exactamente ese síntoma.
 *
 * Es el fallo más caro de todos porque es INVISIBLE: una tabla con la clave equivocada no
 * peta, no avisa y no aparece en ningún log. Simplemente no hace nada, y se lee como
 * trabajo hecho.
 *
 * MÉTODO: no se cablea ninguna lista de secciones. Se leen del propio normalizador las
 * claves que PUEDE devolver (sus `return "..."`), y se compara con las claves que la tabla
 * tiene escritas. Si el normalizador cambia, el guardián se entera solo.
 *
 * Uso: node scripts/audit/check-secciones-inalcanzables.js   (npm run check:secciones2)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');

// (archivo, normalizador, tabla) — pares "quien resuelve la clave" ↔ "tabla que la usa".
// La tabla puede estar REPARTIDA en varios archivos (troceo del 2026-09-19): `archivosTabla`
// lista dónde están sus filas. Si solo se leyera el monolito, este guardián dejaría de
// vigilar la mitad de la tabla EN SILENCIO, que es justo el fallo contra el que existe.
const CASOS = [
  {
    archivo: 'src/autodj/section-layer-plan.js',
    archivosTabla: ['src/autodj/section-layer-plans-data.js', 'src/autodj/section-layer-plans-data-2.js'],
    normalizador: 'normalizeSectionLayerPlanSection',
    // Delante del normalizador: el género que declara su fila `bridge` la lee en el puente (12-17).
    resuelveAntes: 'seccionDeLaFila',
    tabla: 'GENRE_SECTION_LAYER_PLANS',
    queEs: 'el plan de capas por sección (qué instrumentos callan)',
  },
  {
    archivo: 'src/autocomposer/apply-section-automix.js',
    // OJO: el normalizador NO vive aquí, sino en autocomposer-song-plan-helpers.js
    // (apply-section-automix solo lo toma de window). Y produce claves DISTINTAS de las
    // del plan de capas: aquí chorus/peak→drop, groove→verse e intro/outro→break, mientras
    // que allí chorus→peak y verse→groove. Dos convenciones opuestas conviviendo: por eso
    // este guardián lee cada normalizador donde de verdad está y no asume ninguna lista.
    archivoNormalizador: 'src/autocomposer/autocomposer-song-plan-helpers.js',
    normalizador: 'getAutoComposerSectionKey',
    tabla: 'SECTION_AUTOMIX',
    queEs: 'el automix por sección (buses, compresión, EQ)',
  },
];

/** Claves que el normalizador puede devolver: sus `return "..."` literales. */
function clavesQueProduce(fuente, nombreFuncion) {
  const i = fuente.indexOf(`function ${nombreFuncion}(`);
  if (i < 0) return null;
  // Hasta el cierre de la función (primer `\n  }` a su nivel).
  const fin = fuente.indexOf('\n  }', i);
  const cuerpo = fuente.slice(i, fin < 0 ? fuente.length : fin);
  const claves = [...cuerpo.matchAll(/return\s+["']([a-z0-9_]+)["']/g)].map((m) => m[1]);
  return claves.length ? new Set(claves) : null;
}

/**
 * Claves de segundo nivel de una tabla `const T = { genero: { seccion: {...} } }`.
 * Las filas se buscan en TODAS las fuentes que declaren la tabla, ya sea con
 * `const T = {` o continuándola con `Object.assign(window.T, {` — el troceo parte la
 * tabla en dos sin cambiar su forma. Devuelve null si no hay ninguna declaración.
 */
function clavesDeSeccion(fuentes, nombreTabla) {
  const filas = [];
  let declarada = false;
  for (const fuente of fuentes) {
    for (const ancla of [`const ${nombreTabla} = {`, `Object.assign(window.${nombreTabla}, {`]) {
      const i = fuente.indexOf(ancla);
      if (i < 0) continue;
      declarada = true;
      let prof = 0;
      let fin = i;
      for (let k = fuente.indexOf('{', i); k < fuente.length; k += 1) {
        if (fuente[k] === '{') prof += 1;
        else if (fuente[k] === '}') { prof -= 1; if (prof === 0) { fin = k; break; } }
      }
      const cuerpo = fuente.slice(i, fin);
      const filasAqui = [];
      let generoActual = null;
      for (const linea of cuerpo.split('\n')) {
        const mGenero = linea.match(/^ {4}([a-z0-9_]+):\s*\{/);
        if (mGenero) { generoActual = mGenero[1]; continue; }
        const mSeccion = linea.match(/^ {6}([a-z0-9_]+):\s*\{/);
        if (mSeccion && generoActual) filasAqui.push({ genero: generoActual, seccion: mSeccion[1] });
      }
      // Tabla de un solo nivel (SECTION_AUTOMIX): las secciones están a 4 espacios.
      if (!filasAqui.length) {
        for (const linea of cuerpo.split('\n')) {
          const m = linea.match(/^ {4}([a-z0-9_]+):\s*\{/);
          if (m) filasAqui.push({ genero: '(global)', seccion: m[1] });
        }
      }
      filas.push(...filasAqui);
    }
  }
  return declarada ? filas : null;
}

let fallos = 0;
console.log('\n  SECCIONES INALCANZABLES — filas escritas con una clave que nadie pide\n');

for (const caso of CASOS) {
  const fuente = fs.readFileSync(path.join(RAIZ, caso.archivo), 'utf8');
  const fuentesTabla = (caso.archivosTabla || [caso.archivo])
    .map((rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
  const fuenteNorm = caso.archivoNormalizador
    ? fs.readFileSync(path.join(RAIZ, caso.archivoNormalizador), 'utf8') : fuente;
  const producidas = clavesQueProduce(fuenteNorm, caso.normalizador);
  if (producidas && caso.resuelveAntes) for (const clave of clavesQueProduce(fuenteNorm, caso.resuelveAntes) || []) producidas.add(clave);
  const filas = clavesDeSeccion(fuentesTabla, caso.tabla);
  if (!producidas || !filas || !filas.length) {
    console.log(`  ✗ ${caso.tabla}: no se pudo leer ${!producidas ? caso.normalizador : caso.tabla}`
      + ' — ¿cambió de nombre o de forma? Este guardián deja de vigilar si no se arregla.');
    fallos += 1;
    continue;
  }
  const muertas = filas.filter((f) => !producidas.has(f.seccion));
  if (!muertas.length) {
    console.log(`  ✓ ${caso.tabla}: las ${filas.length} filas usan claves que ${caso.normalizador} produce`
      + ` (${[...producidas].sort().join(', ')}).`);
  } else {
    console.log(`  ✗ ${caso.tabla} — ${caso.queEs}`);
    console.log(`    ${muertas.length} fila(s) que NUNCA se consultan:`);
    for (const f of muertas) console.log(`      · ${f.genero}.${f.seccion}`);
    console.log(`    ${caso.normalizador} solo produce: ${[...producidas].sort().join(', ')}.`);
    console.log('    Renombra la fila a una de esas claves, o enseña al normalizador a producirla.');
    fallos += muertas.length;
  }
}

console.log('');
process.exit(fallos === 0 ? 0 : 1);

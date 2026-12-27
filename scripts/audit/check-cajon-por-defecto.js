#!/usr/bin/env node
/**
 * GUARDIÁN DEL CAJÓN POR DEFECTO — a este género le está tocando una regla ajena.
 * ============================================================================
 * EL PATRÓN QUE CAZA (día entero del 2026-09-09, y los tres los encontró el usuario de oído,
 * con los otros 135 guardianes en verde):
 *   · el rubato narrativo asumía que todo lo que no es electrónica RESPIRA → metió 19 ms de
 *     desvío en el metal, que vive de atacar junto: "un tumulto de gente ensayando";
 *   · la partitura asume que todo lo que no es club, urbano ni lento es POP → 33 de 70 géneros
 *     componían su tema con síncopa de pop, gabber y hardrock incluidos: "melodías feas";
 *   · el filtro de mezcla de géneros puntúa por TEMPO → techno con disco pasaba el corte,
 *     y la deriva lo cruzaba en cada pico: "se han atiborrado de pasteles".
 * Los tres son el mismo error: un clasificador con cajón por defecto ancho, y un género que cae
 * ahí sin que nadie lo haya decidido. No es un bug de código —no hay excepción, ni global
 * pisado, ni función muerta— así que ningún guardián de los que había podía verlo.
 *
 * QUÉ COMPRUEBA. Dos cosas, ninguna de ellas "sabe música":
 *   1. CENSO CONGELADO del cajón. Para cada clasificador, qué géneros caen en su valor por
 *      defecto. Si cae uno NUEVO (género nuevo, o reclasificación) → falla y hay que mirarlo y
 *      consolidar con --update. El cajón no puede crecer en silencio.
 *   2. INCOHERENCIA ENTRE TAXONOMÍAS. El motor clasifica los géneros por varios sitios a la vez;
 *      cuando uno dice que un género es de máquina dura y otro lo mete en el saco melódico, uno
 *      de los dos está mintiendo. Esta es la regla que habría cazado hardrock, grunge y gabber
 *      sola, sin que nadie escuchara.
 *
 * Uso:  node scripts/audit/check-cajon-por-defecto.js [--update]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'cajon-por-defecto-baseline.json');
const actualizar = process.argv.includes('--update');

// ── Carga de los módulos del motor en node, con el window mínimo que necesitan.
global.window = global;
global.state = {};
function cargar(rel) {
  try { require(path.join(RAIZ, rel)); return true; }
  catch (e) { console.error('  no se pudo cargar ' + rel + ': ' + e.message); return false; }
}
const silencioso = console.log;
console.log = () => {};   // los módulos saludan al cargarse; aquí estorba
['src/core/auto-composer-config.js',
  'src/autocomposer/partitura-de-cancion.js',
  'src/autodj/caracter-de-genero.js',
  'src/autodj/colchon-por-excepcion.js'].forEach(cargar);
console.log = silencioso;

const GENEROS = (window.AUTO_COMPOSER_ALL_GENRES || [])
  .filter((g) => g && g !== 'mixed' && g !== 'auto');

if (!GENEROS.length) {
  console.error('✗ No se pudo leer la lista de géneros: el guardián no puede juzgar nada.');
  process.exit(1);
}

// ── Los clasificadores vigilados. `defecto` es el valor del cajón: lo que devuelven cuando el
//    género no está declarado en ninguna de sus listas.
const CLASIFICADORES = [
  {
    nombre: 'partitura/ritmo-del-tema',
    defecto: 'pop',
    de: (g) => (window.PartituraDeCancion ? window.PartituraDeCancion.familiaDe(g) : null),
    porque: 'decide el arquetipo RÍTMICO del tema de la canción: en muchos géneros el ritmo ES la identidad',
  },
  {
    nombre: 'caracter/mundo',
    defecto: 'calido',
    de: (g) => (window.CaracterDeGenero ? window.CaracterDeGenero.mundoDe(g) : null),
    porque: 'decide con qué se puede mezclar y si admite humanización de tiempo',
  },
];

// ── Regla 2: pares de taxonomías que NO pueden contradecirse.
//    Un género de máquina (mundo duro o metal) no puede componer con arquetipo de pop o de
//    balada: eso es exactamente lo que le pasaba a gabber, hardrock y grunge.
const INCOHERENCIAS = [
  {
    nombre: 'lo que machaca no compone como una balada',
    comprueba(g) {
      const mundo = window.CaracterDeGenero && window.CaracterDeGenero.mundoDe(g);
      const ritmo = window.PartituraDeCancion && window.PartituraDeCancion.familiaDe(g);
      if (mundo !== 'duro' && mundo !== 'metal') return null;
      if (ritmo === 'pop' || ritmo === 'lento') {
        return 'es del mundo ' + mundo + ' pero su tema se compone con arquetipo "' + ritmo + '"';
      }
      return null;
    },
  },
];

function censo() {
  const salida = {};
  for (const c of CLASIFICADORES) {
    salida[c.nombre] = GENEROS.filter((g) => c.de(g) === c.defecto).sort();
  }
  return salida;
}

const ahora = censo();
const incoherentes = [];
for (const regla of INCOHERENCIAS) {
  for (const g of GENEROS) {
    const fallo = regla.comprueba(g);
    if (fallo) incoherentes.push({ genero: g, regla: regla.nombre, fallo });
  }
}

if (actualizar) {
  fs.writeFileSync(BASELINE, JSON.stringify(ahora, null, 2) + '\n');
  const total = Object.values(ahora).reduce((n, v) => n + v.length, 0);
  console.log('✓ Baseline del cajón por defecto actualizado (' + total + ' entradas).');
  process.exit(0);
}

let previo = null;
try { previo = JSON.parse(fs.readFileSync(BASELINE, 'utf8')); }
catch (e) {
  console.error('✗ Falta el baseline. Créalo con --update tras revisar el reparto actual.');
  process.exit(1);
}

let fallos = 0;

for (const c of CLASIFICADORES) {
  const antes = new Set(previo[c.nombre] || []);
  const nuevos = (ahora[c.nombre] || []).filter((g) => !antes.has(g));
  const salidos = [...antes].filter((g) => !(ahora[c.nombre] || []).includes(g));
  if (nuevos.length) {
    fallos += 1;
    console.error('\n✗ CAJÓN POR DEFECTO de ' + c.nombre + ': ' + nuevos.length + ' género(s) nuevos caen en "' + c.defecto + '"');
    nuevos.forEach((g) => console.error('    ' + g));
    console.error('  Ese clasificador ' + c.porque + '.');
    console.error('  Caer en el cajón no es una decisión: es lo que pasa cuando nadie decidió.');
    console.error('  Declara el género en su familia, o consolida con --update si de verdad le toca el defecto.');
  }
  if (salidos.length) {
    console.log('  ✂ ' + c.nombre + ': ' + salidos.length + ' género(s) SALEN del cajón (' + salidos.join(', ') + ') — consolida con --update.');
  }
}

if (incoherentes.length) {
  fallos += 1;
  console.error('\n✗ TAXONOMÍAS QUE SE CONTRADICEN: ' + incoherentes.length + ' género(s)');
  incoherentes.forEach((i) => console.error('    ' + i.genero + ' — ' + i.fallo));
  console.error('  Dos clasificadores del motor dicen cosas incompatibles del mismo género:');
  console.error('  uno de los dos le está aplicando reglas de otra música.');
}

if (fallos) process.exit(1);

const total = Object.values(ahora).reduce((n, v) => n + v.length, 0);
console.log('  ✓ Cajón por defecto sin crecer (' + total + ' géneros en un defecto, conocidos) y taxonomías coherentes.');

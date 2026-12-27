#!/usr/bin/env node
/**
 * GUARDIÁN DEL TAMAÑO DE FUNCIÓN (el monolito, un piso más abajo)
 * ============================================================================
 * check-tamano-archivos.js frena la re-monolitización del ARCHIVO. Pero el monolito se
 * reproduce también dentro de un archivo sano: medido el 2026-09-04, hay 42 funciones de
 * más de 300 líneas, encabezadas por runAutoComposerBar (3.327), refreshAutoDjManagedClip
 * Midi (2.338) y reproducirVozSample (2.327). Dentro de una función así, un `catch` mudo
 * es una aguja en un pajar y un cambio de una línea es imposible de razonar.
 *
 * Mismo idioma que sus hermanos, y por las mismas razones:
 *   · Baseline con el tamaño actual de cada función → la deuda se CONGELA, no se exige
 *     limpiarla de golpe (partir runAutoComposerBar hoy sería un refactor sin red).
 *   · Una función existente puede crecer hasta baseline + MARGEN (10 %, acotado entre 20 y 40 líneas).
 *     Pasarse → exit 1: toca extraer un trozo, no subir el baseline a ciegas.
 *   · Una función NUEVA nace con un tope de TOPE_NUEVA (150). Nacer ya monolito es lo
 *     que se quiere impedir.
 *   · Si una función adelgaza, se avisa y se sugiere --update (premia el progreso).
 *
 * Mide solo `function nombre(...)` de nivel superior dentro del archivo — que es donde
 * están las gigantes. Las llaves de cadenas, comentarios y expresiones regulares no
 * cuentan: contarlas daba cierres falsos y tamaños inventados.
 *
 * Uso:  node scripts/audit/check-tamano-funciones.js [--update] [--peores]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const acorn = require('acorn');   // ya viene con ESLint; parser de verdad, no contar llaves

const RAIZ = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'tamano-funciones-baseline.json');
const MARGEN_RELATIVO = 0.10;
const MARGEN_MINIMO = 20;
// Margen ACOTADO (2026-10-16, PLAN-DIEZ F9.3): con el 10 % a secas, a una función de 2.956 líneas se le
// dejaban 295 de holgura por pasada —el guardián premiaba a la gorda, el mismo fallo que se corrigió en
// check:tamano el 09-14. Ahora el margen vale entre 20 y 40 líneas, mida lo que mida la función.
const MARGEN_MAXIMO = 40;
const MONSTRUO = 500;   // por encima, --update exige --forzar: engordar un monstruo se cuenta en el commit
const TOPE_NUEVA = 150;

function listarArchivos() {
  const encontrados = ['app.js'];
  const recorrer = (dir) => {
    for (const entrada of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      const relativo = path.posix.join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(relativo);
      else if (entrada.name.endsWith('.js')) encontrados.push(relativo);
    }
  };
  recorrer('src');
  return encontrados.sort();
}

/**
 * Las funciones del archivo, con su tamaño en líneas.
 *
 * Con acorn, no a mano. La primera versión contaba llaves con un tokenizador propio y se
 * desincronizaba: daba 1.813 líneas a `familiaDeGenero`, que tiene 200. Un guardián que
 * miente sobre lo que mide es peor que no tenerlo — y acorn ya está aquí, viene con ESLint.
 *
 * Se miden las funciones NOMBRADAS de cualquier profundidad (declaraciones, expresiones
 * asignadas a un nombre y métodos), porque las gigantes de este motor están dentro de
 * IIFEs. Una función anidada se mide aparte y también cuenta para su contenedora: si
 * extraes un trozo a otra función del mismo archivo, la contenedora adelgaza y se ve.
 */
function funcionesDe(rutaRelativa) {
  const codigo = fs.readFileSync(path.join(RAIZ, rutaRelativa), 'utf8');
  let arbol;
  try {
    arbol = acorn.parse(codigo, { ecmaVersion: 'latest', locations: true, allowReturnOutsideFunction: true });
  } catch (error) {
    return { error: error.message };
  }
  const encontradas = [];
  const nombreDe = (nodo, padre) => {
    if (nodo.id && nodo.id.name) return nodo.id.name;
    if (!padre) return null;
    if (padre.type === 'VariableDeclarator' && padre.id && padre.id.name) return padre.id.name;
    if (padre.type === 'Property' && padre.key) return padre.key.name || padre.key.value;
    if (padre.type === 'MethodDefinition' && padre.key) return padre.key.name;
    if (padre.type === 'AssignmentExpression' && padre.left && padre.left.property) return padre.left.property.name;
    return null;
  };
  const ES_FUNCION = /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/;
  (function recorrer(nodo, padre) {
    if (!nodo || typeof nodo.type !== 'string') return;
    if (ES_FUNCION.test(nodo.type)) {
      const nombre = nombreDe(nodo, padre);
      // Las anónimas (callbacks sueltos) no se pueden seguir entre commits: sin nombre
      // estable, el baseline no sabría de quién habla.
      if (nombre) encontradas.push({ nombre, lineas: nodo.loc.end.line - nodo.loc.start.line + 1, linea: nodo.loc.start.line });
    }
    for (const clave of Object.keys(nodo)) {
      if (clave === 'loc' || clave === 'start' || clave === 'end') continue;
      const hijo = nodo[clave];
      if (Array.isArray(hijo)) { for (const x of hijo) if (x && typeof x.type === 'string') recorrer(x, nodo); }
      else if (hijo && typeof hijo.type === 'string') recorrer(hijo, nodo);
    }
  })(arbol, null);
  return { funciones: encontradas };
}

function censar() {
  const actuales = {};
  const detalle = [];
  const ilegibles = [];
  for (const rutaRelativa of listarArchivos()) {
    const resultado = funcionesDe(rutaRelativa);
    if (resultado.error) { ilegibles.push(rutaRelativa + ': ' + resultado.error); continue; }
    for (const funcion of resultado.funciones) {
      const clave = rutaRelativa + '::' + funcion.nombre;
      // Mismo nombre dos veces en un archivo: se queda la mayor (la que más duele).
      if (!actuales[clave] || funcion.lineas > actuales[clave]) actuales[clave] = funcion.lineas;
      detalle.push({ clave, lineas: funcion.lineas, linea: funcion.linea });
    }
  }
  return { actuales, detalle, ilegibles };
}

function main() {
  const { actuales, detalle, ilegibles } = censar();
  for (const aviso of ilegibles) console.error('  ⚠ no se pudo parsear ' + aviso);

  if (process.argv.includes('--update')) {
    // Un monstruo (≥ MONSTRUO líneas) que CRECE no se consolida sin --forzar: partirlo es lo que toca.
    const previo = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
    const monstruosQueCrecen = Object.entries(actuales).filter(([clave, lineas]) => lineas >= MONSTRUO && previo[clave] !== undefined && lineas > previo[clave]);
    if (monstruosQueCrecen.length && !process.argv.includes('--forzar')) {
      console.error('✗ Monstruos que crecen (≥ ' + MONSTRUO + ' líneas): ' + monstruosQueCrecen.map(([c, l]) => `${c} ${previo[c]} → ${l}`).join(' · '));
      console.error('  Parte la función; si el crecimiento es consciente: --update --forzar y el motivo en el commit.');
      process.exit(1);
    }
    fs.writeFileSync(BASELINE, JSON.stringify(actuales, null, 2) + '\n');
    console.log(`Baseline de tamaño de función actualizado: ${Object.keys(actuales).length} funciones.`);
    return;
  }
  if (process.argv.includes('--peores')) {
    console.log('\n  FUNCIONES MÁS LARGAS\n');
    for (const f of detalle.sort((a, b) => b.lineas - a.lineas).slice(0, 20)) {
      console.log('  ' + String(f.lineas).padStart(5) + '  ' + f.clave + ':' + f.linea);
    }
    const grandes = detalle.filter((f) => f.lineas > 300).length;
    console.log(`\n  ${grandes} funciones de más de 300 líneas · ${detalle.filter((f) => f.lineas > TOPE_NUEVA).length} de más de ${TOPE_NUEVA}\n`);
    return;
  }

  if (!fs.existsSync(BASELINE)) {
    console.error('✗ No hay baseline. Revisa el censo (--peores) y créalo con --update.');
    process.exit(1);
  }
  const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
  const crecidas = [];
  const nacidasGrandes = [];
  const adelgazadas = [];

  for (const [clave, lineas] of Object.entries(actuales)) {
    const previo = baseline[clave];
    if (previo === undefined) {
      if (lineas > TOPE_NUEVA) nacidasGrandes.push({ clave, lineas });
      continue;
    }
    const tope = previo + Math.min(MARGEN_MAXIMO, Math.max(MARGEN_MINIMO, Math.round(previo * MARGEN_RELATIVO)));
    if (lineas > tope) crecidas.push({ clave, previo, lineas, tope });
    else if (lineas < previo) adelgazadas.push({ clave, previo, lineas });
  }

  if (crecidas.length || nacidasGrandes.length) {
    console.error('\n✗ GUARDIÁN DE TAMAÑO DE FUNCIÓN\n');
    for (const c of crecidas) console.error(`    crece:  ${c.clave}: ${c.previo} → ${c.lineas} líneas (tope ${c.tope})`);
    for (const n of nacidasGrandes) console.error(`    nace grande:  ${n.clave}: ${n.lineas} líneas (tope para nuevas: ${TOPE_NUEVA})`);
    console.error('\n  Extrae un trozo con nombre propio en vez de seguir apilando. Si el crecimiento');
    console.error('  es consciente, dilo en el commit y: node scripts/audit/check-tamano-funciones.js --update\n');
    process.exit(1);
  }

  if (adelgazadas.length) {
    console.log(`\n✓ Sin funciones desbocadas — y ADELGAZAN ${adelgazadas.length}:`);
    for (const a of adelgazadas.slice(0, 6)) console.log(`    ${a.clave}: ${a.previo} → ${a.lineas}`);
    console.log('  Congela la mejora: node scripts/audit/check-tamano-funciones.js --update\n');
    return;
  }
  console.log(`✓ Sin funciones desbocadas (${Object.keys(actuales).length} medidas; tope para nuevas: ${TOPE_NUEVA}).`);
}

main();

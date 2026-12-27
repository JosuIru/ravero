#!/usr/bin/env node
/**
 * TROCEAR UNA FAMILIA FUERA DE UN MONOLITO — la herramienta, con sus cicatrices dentro
 * ============================================================================
 * Escrita el 2026-09-14, después de sacar 21 familias de `refresh-managed-clip-midi.js`
 * (15.604 → 5.606 líneas, un 64 %). No es una utilidad genérica de refactor: hace UNA cosa
 * concreta y la hace con las tres trampas que me costaron una tarde ya resueltas.
 *
 * QUÉ HACE: saca del monolito las definiciones que le pidas (por NOMBRE, no por líneas),
 * las escribe en un archivo nuevo bajo un namespace propio, y deja en su sitio un wrapper
 * de tres líneas por función — así ningún punto de llamada se toca.
 *
 * ── LAS TRES TRAMPAS, porque volverán ──────────────────────────────────────────────────
 *
 *  1. `typeof ayudante === 'function'` NO lleva paréntesis. Si solo reemplazas `nombre(`,
 *     esas guardas se quedan mirando un nombre que en el módulo nuevo ya no existe: typeof
 *     devuelve "undefined" —no lanza, no hay error, no hay nada en consola— y la guarda se
 *     va a la rama alternativa. El skank de reggae perdió su semilla estable así.
 *  2. Un nombre REPETIDO en la lista de ayudantes aplica el reemplazo dos veces y deja
 *     `window.NS.window.NS.x`. Sintaxis válida, `node --check` contento, y el boom bap
 *     componiendo otra cosa. Aquí hay un assert.
 *  3. El reemplazo no debe tocar ni la DECLARACIÓN (`function nombre(`) ni los COMENTARIOS.
 *     Lo primero rompe el archivo y se ve enseguida; lo segundo no se ve: ensucia la prosa
 *     y hace divergir el cuerpo respecto al original, que es lo que valida el guardián.
 *
 * ── Y LA CUARTA, que esta herramienta NO puede detectar ────────────────────────────────
 *     Apuntar al namespace EQUIVOCADO (una función que vive en el archivo nuevo llamada
 *     como `window.UtilesDeClipMidi.x`) es `undefined(...)` en runtime: un TypeError que se
 *     traga el try/catch de turno. Para eso está `npm run check:cuerposextraidos`, que
 *     comprueba que cada `window.<Namespace>.<clave>` exista de verdad. CÓRRELO SIEMPRE.
 *
 * ── Y LA QUINTA (2026-09-29, troceo de la radio) ─────────────────────────────────────────
 *     Un ayudante que NO es función ni va en MAYÚSCULAS (`RadioEstado`, un objeto de estado)
 *     no se portaba: solo se reemplazaban las llamadas `x(`, las guardas typeof y las
 *     constantes en mayúsculas. En el módulo nuevo quedaba un nombre suelto → ReferenceError
 *     tragado por un try/catch. Ahora todo ayudante declarado const/let/var se porta entero.
 *
 *     Y dentro de las plantillas: lo que va en `${…}` es código y ahora se porta (TRAMPA 6).
 *
 * ── EL MÉTODO COMPLETO, del que esto es solo el paso 3 ─────────────────────────────────
 *   1. Medir el acoplamiento REAL del bloque, distinguiendo código de comentario. Ojo con
 *      medir de más: "cada función hasta la siguiente" se traga lo que venga detrás y hace
 *      parecer inextraíble lo que no lo es (me pasó dos veces, y las dos me equivoqué).
 *   2. Comprobar quién llama a cada función desde FUERA del bloque, y las llamadas CRUZADAS
 *      si el bloque sale en varios archivos.
 *   3. Esta herramienta.
 *   4. `npm run check:cuerposextraidos` y `npm run check` (varios guardianes pedirán
 *      --update: legítimo cuando el tamaño coincide EXACTO con el baseline, porque entonces
 *      no creció, se mudó).
 *   5. `node scripts/eval/clip-midi-fingerprint.js --genres=…` antes y después. La lista de
 *      géneros debe ser IDÉNTICA en los dos lados (siembra con seed+índiceGénero). Y el
 *      bootstrap no es determinista del todo: ALTERNA los lados (A-B-A-B) y comprueba que
 *      cada lado concuerda consigo mismo antes de creerte una divergencia.
 *
 * ── USO ────────────────────────────────────────────────────────────────────────────────
 *   node scripts/refactor/trocear-familia.js plan.json [--dry-run]
 *
 *   plan.json: { "monolito": "src/…/x.js",
 *                "ayudantes": ["nombreQueSeQueda", …],       // → window.<namespaceUtiles>
 *                "namespaceUtiles": "UtilesDeClipMidi",
 *                "alias": { "stableClipVariantSeed": "semillaEstableDeVariante" },
 *                "enOtroNamespace": { "aplicarEcoDeToasting": "IdiomasDeMundo.aplicarEcoDeToasting" },
 *                "grupos": [ { "archivo": "src/…/familia.js", "ns": "FamiliaDeClip",
 *                              "titulo": "/** … *␘/", "nombres": ["fn1","CONSTANTE_1"] } ] }
 *
 *   Las CONSTANTES viajan enteras y sin wrapper (comprueba antes que nadie las use fuera).
 *   Las FUNCIONES dejan wrapper. El orden de `nombres` no importa.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const planPath = process.argv[2];
const DRY = process.argv.includes('--dry-run');
if (!planPath) {
  console.error('uso: node scripts/refactor/trocear-familia.js plan.json [--dry-run]');
  process.exit(1);
}
const plan = JSON.parse(fs.readFileSync(path.resolve(planPath), 'utf8'));
const RUTA_MONOLITO = path.join(RAIZ, plan.monolito);
const AYUDANTES = plan.ayudantes || [];
const ALIAS = plan.alias || {};
const EN_OTRO_NS = plan.enOtroNamespace || {};
const NS_UTILES = plan.namespaceUtiles || 'UtilesDeClipMidi';
const NO_SON_FUNCIONES = new Set();

// TRAMPA 2: un nombre repetido aplicaría el reemplazo dos veces.
if (new Set(AYUDANTES).size !== AYUDANTES.length) {
  console.error('✗ hay un nombre REPETIDO en "ayudantes": el reemplazo se aplicaría dos veces');
  process.exit(1);
}

// Trocea el texto en tramos de código y tramos de comentario/cadena, para no reemplazar
// nunca dentro de prosa (TRAMPA 3). Sin parsear JS: basta con seguir el estado.
function porTramos(texto, transformaCodigo) {
  let salida = '';
  let i = 0;
  let modo = 'codigo';
  let buffer = '';
  const volcar = () => { salida += (modo === 'codigo' ? transformaCodigo(buffer) : buffer); buffer = ''; };
  while (i < texto.length) {
    const dos = texto.slice(i, i + 2);
    if (modo === 'codigo') {
      if (dos === '//' || dos === '/*') { volcar(); modo = dos === '//' ? 'linea' : 'bloque'; buffer = dos; i += 2; continue; }
      if (texto[i] === '"' || texto[i] === "'" || texto[i] === '`') { volcar(); modo = 'cadena'; buffer = texto[i]; i += 1; continue; }
    } else if (modo === 'linea' && texto[i] === '\n') { volcar(); modo = 'codigo'; }
    else if (modo === 'bloque' && dos === '*/') { buffer += dos; volcar(); modo = 'codigo'; i += 2; continue; }
    else if (modo === 'cadena') {
      if (texto[i] === '\\') { buffer += texto.slice(i, i + 2); i += 2; continue; }
      if (texto[i] === buffer[0]) { buffer += texto[i]; volcar(); modo = 'codigo'; i += 1; continue; }
    }
    buffer += texto[i];
    i += 1;
  }
  volcar();
  return salida;
}

function portar(texto) {
  const portado = porTramos(texto, portarCodigo);
  // TRAMPA 6 (2026-09-29): porTramos trata una plantilla `…` entera como cadena, pero lo que va
  // dentro de ${…} es CÓDIGO. `${RadioEstado.nivelCalidad}` se quedaba sin portar.
  return portado.replace(/\$\{([^{}`]*)\}/g, (entera, dentro) => `\${${portarCodigo(dentro)}}`);
}

function portarCodigo(codigo) {
  {
    let t = codigo;
    const cambia = (nombre, destino) => {
      // (?<!function\s) — TRAMPA 3: nunca la declaración.
      t = t.replace(new RegExp(`(?<!function\\s)(?<![\\w.$])${nombre}\\s*\\(`, 'g'), `${destino}(`);
      // TRAMPA 1: las guardas typeof, que no llevan paréntesis.
      t = t.replace(new RegExp(`typeof\\s+(?<![\\w.$])${nombre}\\b`, 'g'), `typeof ${destino}`);
      // Tablas y constantes: identificador suelto. No solo las de MAYÚSCULAS (TRAMPA 5, 2026-09-29):
      // `RadioEstado`, un objeto de estado en PascalCase, se quedaba sin portar y en el módulo nuevo
      // era un ReferenceError que se tragaba el try/catch — la radio sin exciter ni puerta, en silencio.
      if (nombre === nombre.toUpperCase() || NO_SON_FUNCIONES.has(nombre)) {
        t = t.replace(new RegExp(`(?<![\\w.$])${nombre}(?![\\w(])`, 'g'), destino);
      }
    };
    for (const n of AYUDANTES) cambia(n, `window.${NS_UTILES}.${ALIAS[n] || n}`);
    for (const [n, destino] of Object.entries(EN_OTRO_NS)) cambia(n, `window.${destino}`);
    if (t.includes(`${NS_UTILES}.window.`)) throw new Error('doble prefijo de namespace (¿nombre repetido?)');
    return t;
  }
}

// Límites de una definición top-level (indentación 2), con su bloque de comentarios previo.
// Los ARGUMENTOS del wrapper son los nombres de los parámetros, sin su valor por defecto.
// Copiar la firma tal cual (`motivo = ''`) pasaba una ASIGNACIÓN: el wrapper pisaba lo que le
// llegaba y mandaba siempre el valor por defecto (tres wrappers de la radio, 2026-10-01).
function argumentosDeLaFirma(parametros, nombreDeLaFuncion) {
  if (/[{}[\]()]/.test(parametros)) {
    throw new Error(`parámetros desestructurados o con llamada por defecto en ${nombreDeLaFuncion}: el wrapper no sabe pasarlos, hazlo a mano`);
  }
  return parametros.split(',').map((parametro) => parametro.split('=')[0].trim()).filter(Boolean).join(', ');
}

function localizar(lineas, nombre) {
  // `async function` (2026-09-21): la herramienta nació para un monolito que no tenía
  // asíncronas y su regex no las reconocía — `censoNodosVivo` y `reproducirBufferDirecto` del
  // modo Radio no se localizaban y el troceo abortaba.
  const reDef = new RegExp(`^  (?:(?:async )?function ${nombre}\\(|(?:const|let|var) ${nombre}\\b)`);
  const def = lineas.findIndex((l) => reDef.test(l));
  if (def < 0) throw new Error(`no encontrada en el monolito: ${nombre}`);
  let ini = def;
  while (ini > 0 && /^ {2}(\/\/|\*|\/\*)/.test(lineas[ini - 1])) ini -= 1;
  let fin;
  if (lineas[def].includes('function ')) {
    fin = lineas.findIndex((l, i) => i > def && l === '  }');
  } else {
    fin = /;\s*$/.test(lineas[def]) ? def : lineas.findIndex((l, i) => i > def && /^ {2}\};?$/.test(l));
  }
  if (fin < 0) throw new Error(`sin cierre claro: ${nombre}`);
  return { ini, def, fin };
}

let lineas = fs.readFileSync(RUTA_MONOLITO, 'utf8').split('\n');
// Los ayudantes que en el monolito son const/let/var (estado, tablas) se portan como identificador
// suelto; los que son funciones, por sus llamadas y guardas typeof.
for (const nombre of AYUDANTES) {
  if (lineas.some((l) => new RegExp(`^ {2}(?:const|let|var) ${nombre}\\b`).test(l))) NO_SON_FUNCIONES.add(nombre);
}
const hoy = new Date().toISOString().slice(0, 10);
const resumen = [];

for (const grupo of plan.grupos) {
  const cortes = grupo.nombres.map((n) => ({ n, ...localizar(lineas, n) })).sort((a, b) => b.ini - a.ini);
  const piezas = [];
  const exporta = [];
  for (const c of cortes) {
    piezas.unshift(portar(lineas.slice(c.ini, c.fin + 1).join('\n')));
    if (lineas[c.def].includes('function ')) {
      const firma = lineas[c.def].match(/function\s+[A-Za-z_$][\w$]*\(([^)]*)\)/);
      if (!firma) throw new Error(`firma multilínea en ${c.n}: el wrapper perdería parámetros, hazlo a mano`);
      exporta.unshift(c.n);
      // El wrapper conserva el `async` del original. Devolver la promesa bastaría, pero una
      // función que era async y deja de serlo cambia lo que ve quien la inspecciona.
      const esAsincrona = /^\s*async function/.test(lineas[c.def]);
      lineas.splice(c.ini, c.fin - c.ini + 1, ...[
        `  // Vive en ${grupo.archivo} (extraída del monolito el ${hoy}).`,
        `  ${esAsincrona ? 'async ' : ''}function ${c.n}(${firma[1]}) {`,
        `    return window.${grupo.ns}.${c.n}(${argumentosDeLaFirma(firma[1], c.n)});`,
        '  }',
      ]);
    } else {
      lineas.splice(c.ini, c.fin - c.ini + 1, `  // ${c.n} vive en ${grupo.archivo} (${hoy}).`);
    }
  }
  const cuerpo = `${grupo.titulo}\n(function() {\n  'use strict';\n\n${piezas.join('\n\n')}\n\n`
    + `  window.${grupo.ns} = {\n${exporta.map((n) => `    ${n},`).join('\n')}\n  };\n})();\n`;
  if (!DRY) fs.writeFileSync(path.join(RAIZ, grupo.archivo), cuerpo);
  resumen.push(`  ${grupo.archivo}: ${exporta.length} función(es), ${cuerpo.split('\n').length} líneas`);
}

if (!DRY) fs.writeFileSync(RUTA_MONOLITO, lineas.join('\n'));
console.log(DRY ? 'DRY-RUN (no se ha escrito nada):' : 'Troceado:');
console.log(resumen.join('\n'));
console.log(`  ${plan.monolito}: ${lineas.length} líneas`);
console.log('\nAHORA, sin saltarte ninguno:');
console.log('  1) node --check de cada archivo nuevo y del monolito');
console.log('  2) añade los archivos al manifest y `npm run scripts:gen` (index.html se GENERA)');
console.log('  3) npm run check:cuerposextraidos   ← lo único que ve un namespace equivocado');
console.log('  4) npm run check                    ← varios pedirán --update: legítimo si el tamaño coincide exacto');
console.log('  5) la huella, con la MISMA lista de géneros y ALTERNANDO lados (A-B-A-B)');

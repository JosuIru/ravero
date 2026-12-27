#!/usr/bin/env node
/**
 * GUARDIÁN ANTI-COLISIONES GLOBALES (app.js ↔ src/)
 * =================================================================
 * `app.js` es el ÚLTIMO <script> de index.html → su definición de una función
 * global PISA la de cualquier archivo de src/. Cuando una función está definida
 * en AMBOS, editar la de src/ no tiene efecto (no-op silencioso). Ver
 * AUDITORIA-MONOLITO-app-js.md.
 *
 * Este guardián detecta esas colisiones CROSS-FILE (algo que eslint no hace con
 * globales de usuario). Compara contra un baseline de colisiones ya conocidas:
 *   - Si aparece una colisión NUEVA (no en baseline)  → exit 1 (falla CI/commit).
 *   - Si se ELIMINA una colisión del baseline          → avisa y sugiere bajar el
 *     baseline con --update (premia el progreso, nunca lo bloquea).
 *
 * AUDITADO EL BASELINE COMPLETO (2026-07-28, RE-VERIFICADO 2026-08-17). Ninguna es
 * un no-op silencioso, pero NO todas son benignas: tres afirmaciones de la auditoría
 * de julio eran inexactas y están corregidas abajo. Queda escrito para no repetirlo:
 *
 *   app.js ↔ src/ (3)
 *     GENRE_GROOVE_MAP        app.js hace `window.GENRE_GROOVE_MAP || {…}`: puente
 *                             explícito a src/config/drums-rhythm.js, no un duplicado.
 *     patternsExplicitlyCleared  app.js la declara con `var` A PROPÓSITO (comentado en
 *                             app.js:553): así el nombre léxico y window.X son lo MISMO
 *                             y los `window.X = false` de src/ sí llegan.
 *     channels                RESUELTO 08-17. La nota de julio ("son variables LOCALES
 *                             dentro de funciones") era falsa: create-audio-graph.js:435 hace
 *                             `window.channels = channels` explícito, y con el `let` de app.js
 *                             el nombre bare y window.channels eran DOS slots sincronizados a
 *                             mano — frágil ante cualquier reasignación futura, con ~20
 *                             módulos de src/ leyendo window.channels y app.js el léxico.
 *                             Ahora app.js lo declara con `var` (mismo idioma deliberado que
 *                             patternsExplicitlyCleared): un solo almacén, imposible divergir.
 *                             Verificado con validate:bounce, que monta el motor entero.
 *
 *   src/ ↔ src/ (11)
 *     scheduleNote, runAutoComposerBar, applyBandComposition, applyAutoComposerGenreImmediate
 *                             WRAPPERS deliberados: el dueño define y otro archivo envuelve
 *                             (professional-systems-integration, band-phrase-integration).
 *                             Matiz 08-17: el de applyAutoComposerGenreImmediate NO está en
 *                             band-phrase-integration sino en core/genre-transition.js:513, y
 *                             CAMBIA LA SEMÁNTICA: (knob inlineado el 10-19)
 *                             no llama al original — encola la petición para el orquestador.
 *                             Pese al nombre, NO es inmediato: al volver de la llamada el
 *                             género puede no estar aplicado aún; hay que mirar
 *                             state.autoComposerGenre. Queda avisado en el propio wrapper.
 *                             (El original devuelve undefined, así que no se perdía nada suyo;
 *                             lo que sí se tiraba era el {applied, reason} de request() —
 *                             corregido, ahora se devuelve.)
 *                             VERIFICADO EN EL MANIFEST que el wrapper carga DESPUÉS del
 *                             dueño (928 vs 311, 928 vs 262, 433 vs 166) — si se invirtiera,
 *                             el dueño pisaría el wrapper y moriría en silencio. Es la
 *                             comprobación que hay que rehacer si se toca el orden de carga.
 *     FreeverbReverb, MultibandCompressor, ProfessionalMeter, TransientShaper
 *                             legacy-systems-subsystem REEXPORTA (`window.X = X`) clases que
 *                             definen effects/reverb.js, effects/dynamics.js y core/metering.js.
 *                             RESUELTO 08-17: legacy-systems-subsystem llevaba una SEGUNDA
 *                             implementación inline completa de las cuatro (840 líneas,
 *                             `var X = window.X || class {…}`) que ya había DIVERGIDO del
 *                             módulo real. Nunca se activaba —el `||` cortocircuitaba— pero
 *                             de hacerlo habría dado otro sonido sin avisar. Ahora son alias
 *                             puros (`var X = window.X`) con console.error si el módulo falta,
 *                             así que la colisión que queda es solo el alias: ya no puede
 *                             divergir.
 *     riffSequencerInstance   instancia perezosa: TODAS las creaciones van tras un guard
 *                             `if (!window.X)`, así que no se pisa ni se duplica el estado.
 *     _patternClipboard       NO tiene guard (corregido 08-17): los dos escritores
 *                             (sequencer/pattern-bank.js:321 y subsystems/
 *                             pattern-system-subsystem.js:802) lo pisan sin condición. En
 *                             julio escribían ESQUEMAS DISTINTOS y sus pegadores divergían
 *                             (uno copiaba `length`, el otro no → arrays largos con longitud
 *                             corta). Alineados el 08-17; si tocas uno, toca el otro.
 *     state                   src/ solo hace `if (!window.state) window.state = {}` defensivo.
 *
 * Así el problema deja de crecer hoy y solo puede MENGUAR. Uso:
 *   node scripts/audit/check-global-collisions.js            # comprobar
 *   node scripts/audit/check-global-collisions.js --update   # regenerar baseline
 *   node scripts/audit/check-global-collisions.js --list     # listar colisiones
 */
'use strict';
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const baselinePath = path.join(__dirname, 'global-collisions-baseline.json');

// --- recolectar archivos de src/ ---
function walk(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (entry.isFile() && entry.name.endsWith('.js')) acc.push(full);
  }
  return acc;
}

// Quita comentarios (bloque y línea) antes de escanear: un patrón mencionado en un comentario
// como EJEMPLO (la propia regex en una doc, un nombre placeholder) NO debe contar como
// definición real. Sin esto, un comentario que cite el patrón crea colisiones fantasma.
function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

// Nombres globales DEFINIDOS en app.js: `function NAME(` a inicio de línea,
// `window.NAME =`, y `const|let|var NAME =` a nivel raíz (sin indentación).
function globalsDefinidosEnApp(code) {
  const nombres = new Set();
  const reFuncTop = /^function\s+([A-Za-z_$][\w$]*)\s*\(/gm;
  const reWindow = /\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g;
  const reVarTop = /^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/gm;
  let m;
  while ((m = reFuncTop.exec(code))) nombres.add(m[1]);
  while ((m = reWindow.exec(code))) nombres.add(m[1]);
  while ((m = reVarTop.exec(code))) nombres.add(m[1]);
  return nombres;
}

// Nombres EXPORTADOS al global desde un archivo de src/: `window.NAME =` Y TAMBIÉN
// `function NAME(` a NIVEL RAÍZ (columna 0 = fuera de IIFE). Una función declarada a nivel
// raíz en un <script> clásico crea window.NAME global; si app.js también la define, la de
// app.js PISA (mismo no-op silencioso que con window.NAME=). Así se coló `getTransitionProfile`
// (app.js redefinía la de src/ con un cuerpo roto). Las funciones INDENTADAS (dentro de un IIFE)
// quedan EXCLUIDAS por el ancla `^`: son locales del módulo, no globales, no colisionan.
function globalsExportadosEnSrc(code) {
  const nombres = new Set();
  const reWindow = /\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g;
  const reFuncTop = /^function\s+([A-Za-z_$][\w$]*)\s*\(/gm;
  let m;
  while ((m = reWindow.exec(code))) nombres.add(m[1]);
  while ((m = reFuncTop.exec(code))) nombres.add(m[1]);
  return nombres;
}

const appCode = stripComments(fs.readFileSync(path.join(repo, 'app.js'), 'utf8'));
const appGlobals = globalsDefinidosEnApp(appCode);

const srcFiles = walk(path.join(repo, 'src'), []);
const colisiones = {}; // nombre -> [archivos src que también lo exportan]
for (const file of srcFiles) {
  const rel = path.relative(repo, file);
  const exportados = globalsExportadosEnSrc(stripComments(fs.readFileSync(file, 'utf8')));
  for (const nombre of exportados) {
    if (appGlobals.has(nombre)) {
      (colisiones[nombre] = colisiones[nombre] || []).push(rel);
    }
  }
}
const actuales = Object.keys(colisiones).sort();

const args = process.argv.slice(2);
if (args.includes('--list')) {
  console.log(`Colisiones globales app.js ↔ src/ (${actuales.length}):`);
  for (const n of actuales) console.log(`  ${n}  →  ${colisiones[n].join(', ')}`);
  process.exit(0);
}
if (args.includes('--update')) {
  fs.writeFileSync(baselinePath, JSON.stringify(actuales, null, 2) + '\n');
  console.log(`Baseline actualizado: ${actuales.length} colisiones conocidas → ${path.relative(repo, baselinePath)}`);
  process.exit(0);
}

// --- comprobar contra baseline ---
let baseline = [];
if (fs.existsSync(baselinePath)) {
  baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
} else {
  console.error('No hay baseline. Genera uno con: node scripts/audit/check-global-collisions.js --update');
  process.exit(2);
}
const baseSet = new Set(baseline);
const nuevas = actuales.filter((n) => !baseSet.has(n));
const resueltas = baseline.filter((n) => !colisiones[n]);

if (resueltas.length) {
  console.log(`✓ ${resueltas.length} colisión(es) RESUELTA(s): ${resueltas.join(', ')}`);
  console.log('  Baja el baseline para fijar el progreso: node scripts/audit/check-global-collisions.js --update');
}
if (nuevas.length) {
  console.error(`\n✗ ${nuevas.length} colisión(es) GLOBAL(es) NUEVA(s) (app.js redefine algo ya definido en src/):`);
  for (const n of nuevas) console.error(`    ${n}  →  ${colisiones[n].join(', ')}`);
  console.error('\n  app.js es el último script y PISA src/. Define la función en UN solo sitio (src/),');
  console.error('  no en app.js. Ver AUDITORIA-MONOLITO-app-js.md.');
  process.exit(1);
}
// ============================================================================
// SECCIÓN 2 — COLISIONES src ↔ src (auditoría 2026-07-08)
// El guardián original solo vigilaba la frontera app.js↔src; dentro de src/
// dos archivos pueden exportar el MISMO window.X y el que carga después PISA
// al otro EXACTAMENTE igual (cazado en vivo: initiate-transition.js pos. 590
// pisaba al initiateTransition rico de transitions.js pos. 52). Solo cuentan
// asignaciones con FORMA DE DEFINICIÓN (window.X = X | function | ( | { | new)
// — las escrituras de ESTADO (window.FLAG = true/0.5) son legítimas multi-sitio
// y quedan fuera. Baseline propio: src-collisions-baseline.json.
// ============================================================================
const srcBaselinePath = path.join(__dirname, 'src-collisions-baseline.json');
const definicionesPorNombre = {};
// OJO: true/false/null/undefined parecen identificadores — sin excluirlos, una
// escritura de ESTADO (window.FLAG = false) contaba como definición y flags
// legítimos multi-sitio (ATMOSPHERE_ENABLED) inflaban el baseline.
const reDefinicion = /window\.([A-Za-z_$][\w$]*)\s*=\s*(?:function\b|\(|\{|new\s|(?!true\b|false\b|null\b|undefined\b)[A-Za-z_$][\w$]*\s*;)/g;
for (const file of srcFiles) {
  const rel = path.relative(repo, file);
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  const vistos = new Set();
  let m;
  while ((m = reDefinicion.exec(code))) {
    if (vistos.has(m[1])) continue;
    // ACUMULADOR, no definición (2026-09-14): `window.X = (window.X || 0) + n` no PISA a
    // nadie — suma sobre lo que haya. Las sondas de diagnóstico lo usan desde varios
    // sitios a propósito, y mientras vivieron todas en el mismo archivo este guardián no
    // las veía; al trocear el monolito quedaron repartidas y salieron como colisión falsa
    // (__anticiposStats). Lo que hace daño es una DEFINICIÓN duplicada, no una suma.
    if (new RegExp('^window\\.' + m[1] + '\\s*=\\s*\\(\\s*window\\.' + m[1] + '\\b').test(code.slice(m.index))) continue;
    vistos.add(m[1]);
    (definicionesPorNombre[m[1]] = definicionesPorNombre[m[1]] || []).push(rel);
  }
}
const colisionesSrc = Object.fromEntries(
  Object.entries(definicionesPorNombre).filter(([, files]) => files.length > 1),
);
const actualesSrc = Object.keys(colisionesSrc).sort();

if (args.includes('--list-src')) {
  console.log(`Colisiones src ↔ src (${actualesSrc.length}):`);
  for (const n of actualesSrc) console.log(`  ${n}  →  ${colisionesSrc[n].join(', ')}`);
  process.exit(0);
}
if (args.includes('--update-src')) {
  fs.writeFileSync(srcBaselinePath, JSON.stringify(actualesSrc, null, 2) + '\n');
  console.log(`Baseline src↔src actualizado: ${actualesSrc.length} → ${path.relative(repo, srcBaselinePath)}`);
  process.exit(0);
}
let baselineSrc = null;
if (fs.existsSync(srcBaselinePath)) {
  baselineSrc = JSON.parse(fs.readFileSync(srcBaselinePath, 'utf8'));
}
if (baselineSrc) {
  const baseSrcSet = new Set(baselineSrc);
  const nuevasSrc = actualesSrc.filter((n) => !baseSrcSet.has(n));
  const resueltasSrc = baselineSrc.filter((n) => !colisionesSrc[n]);
  if (resueltasSrc.length) {
    console.log(`✓ ${resueltasSrc.length} colisión(es) src↔src RESUELTA(s): ${resueltasSrc.join(', ')}`);
    console.log('  Fija el progreso: node scripts/audit/check-global-collisions.js --update-src');
  }
  if (nuevasSrc.length) {
    console.error(`\n✗ ${nuevasSrc.length} colisión(es) src↔src NUEVA(s) (dos archivos de src exportan la misma definición):`);
    for (const n of nuevasSrc) console.error(`    ${n}  →  ${colisionesSrc[n].join(', ')}`);
    console.error('\n  El que carga después PISA al otro. Define cada símbolo en UN archivo.');
    process.exit(1);
  }
  // El veredicto va EN LA SALIDA, no solo en la cabecera (2026-08-03): el baseline se
  // auditó entero el 07-28 y las conocidas son benignas, pero al leer solo "11 conocidas"
  // parecen deuda pendiente — y hoy me puse a re-auditarlas una por una antes de leer el
  // comentario de arriba. Decir el veredicto donde se lee ahorra esa hora.
  console.log(`✓ Sin colisiones src↔src nuevas (${actualesSrc.length} conocidas, AUDITADAS: wrappers, reexports e instancias perezosas; OJO a las frágiles (channels, _patternClipboard, genre-immediate) — ver cabecera).`);
}

console.log(`✓ Sin colisiones nuevas (${actuales.length} conocidas y auditadas, el problema no crece).`);
process.exit(0);

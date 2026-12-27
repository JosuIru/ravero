#!/usr/bin/env node
/**
 * GUARDIÁN "MOTOR PURO" (fase B1 del plan docs/PLAN-MOTOR-LIBRERIA-2026-09-16.md).
 *
 * Cuenta, entre los archivos del perfil `motor` (los que van al bundle), cuántos tocan cosas que
 * un compositor simbólico no debería tocar: `document`, el AudioContext, localStorage, y los
 * relojes de pared. Es el acoplamiento que separa la fachada (fase A) de la librería de verdad
 * (fase B). Como check:tamano pero al revés: el número SOLO PUEDE BAJAR.
 *
 *   - Baseline en scripts/audit/motor-puro-baseline.json (archivo → categorías).
 *   - Un archivo del perfil que toque una categoría que en el baseline no tocaba → exit 1.
 *   - Un archivo que deje de tocar algo → aviso "puedes bajar el baseline" (--update lo hace).
 *   - --list imprime el censo entero ordenado por categorías.
 *
 * Solo cuenta CÓDIGO: se quitan comentarios de línea y de bloque antes de buscar. Las guardas
 * `typeof document !== 'undefined'` cuentan igual (tocan document, aunque sea con red).
 *
 *   node scripts/audit/check-motor-puro.js            # comprobar
 *   node scripts/audit/check-motor-puro.js --update   # regenerar baseline (solo si BAJA o es consciente)
 *   node scripts/audit/check-motor-puro.js --list
 */
'use strict';
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'motor-puro-baseline.json');

const CATEGORIAS = {
  document: /(?<![\w$.])document\s*\./,
  audio: /(?<![\w$.])(audioCtx|AudioContext|OfflineAudioContext|createGain|createOscillator|createBufferSource)\b/,
  localStorage: /(?<![\w$.])(localStorage|sessionStorage|indexedDB)\b/,
  reloj: /(?<![\w$.])(Date\.now\(\)|performance\.now\(\)|new Date\(\))/,
};

// El perfil se calcula SIEMPRE del manifest con la lista del build (scripts/motor/perfiles-motor.js).
// Antes leía dist/motor/perfil-motor.json si existía y, si no, una copia propia de las carpetas sin los
// archivos excluidos: un worktree sin dist/ daba cien acoplamientos falsos, y un dist/ viejo no veía
// los scripts nuevos.
function archivosDelPerfil() {
  const { PERFILES, rutasDelPerfil } = require(path.join(repo, 'scripts/motor/perfiles-motor.js'));
  const manifest = require(path.join(repo, 'scripts/script-manifest.json'));
  return rutasDelPerfil(PERFILES.motor, manifest).filter((r) => r !== 'app.js' && r !== 'src/ui/ui-config.js');
}

function censo() {
  const resultado = {};
  for (const ruta of archivosDelPerfil()) {
    const completa = path.join(repo, ruta);
    if (!fs.existsSync(completa)) continue;
    const codigo = fs.readFileSync(completa, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
    const toca = Object.keys(CATEGORIAS).filter((c) => CATEGORIAS[c].test(codigo));
    if (toca.length) resultado[ruta] = toca;
  }
  return resultado;
}

const actual = censo();
const resumen = (c) => {
  const porCategoria = {};
  for (const cats of Object.values(c)) for (const cat of cats) porCategoria[cat] = (porCategoria[cat] || 0) + 1;
  return porCategoria;
};

if (process.argv.includes('--list')) {
  for (const [ruta, cats] of Object.entries(actual).sort()) console.log(`${cats.join(',').padEnd(34)} ${ruta}`);
  console.log(`\n${Object.keys(actual).length} archivos del perfil motor tocan algo:`, resumen(actual));
  process.exit(0);
}
if (process.argv.includes('--update') || !fs.existsSync(RUTA_BASELINE)) {
  fs.writeFileSync(RUTA_BASELINE, JSON.stringify(actual, null, 1) + '\n');
  console.log(`Baseline de motor puro escrito: ${Object.keys(actual).length} archivos`, resumen(actual));
  process.exit(0);
}
const baseline = require(RUTA_BASELINE);
const nuevos = [];
for (const [ruta, cats] of Object.entries(actual)) {
  const antes = baseline[ruta] || [];
  for (const cat of cats) if (!antes.includes(cat)) nuevos.push(`${ruta} → ${cat}`);
}
let bajadas = 0;
for (const [ruta, cats] of Object.entries(baseline)) {
  const ahora = actual[ruta] || [];
  for (const cat of cats) if (!ahora.includes(cat)) bajadas += 1;
}
const rb = resumen(baseline); const ra = resumen(actual);
const linea = Object.keys(CATEGORIAS).map((c) => `${c} ${rb[c] || 0}→${ra[c] || 0}`).join(' · ');
if (nuevos.length) {
  console.log(`✗ MOTOR PURO: ${nuevos.length} acoplamiento(s) NUEVO(s) en el perfil motor (${linea}):`);
  for (const n of nuevos) console.log(`    ${n}`);
  console.log('  Un archivo del compositor no toca document/audio/localStorage/reloj: recibe el dato por parámetro o por contexto.');
  process.exit(1);
}
console.log(`✓ Motor puro: sin acoplamientos nuevos (${linea})${bajadas ? ` — ${bajadas} han desaparecido: node scripts/audit/check-motor-puro.js --update para bajar el baseline` : ''}.`);

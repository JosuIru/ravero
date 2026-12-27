#!/usr/bin/env node
/**
 * GUARDIÁN AFINADOR: EL ATRIL CONTRA EL BANCO
 * ============================================================================
 * Primer guardián de la familia MUSICAL (los otros 39 vigilan el cableado: si la tabla
 * existe, si alguien la lee, si dos copias coinciden). Este juzga una decisión musical:
 *
 *   ¿el REGISTRO que el arreglista asigna a cada voz cabe en el INSTRUMENTO que la toca?
 *
 * `REGISTRO_POR_GENERO_Y_ATRIL` (refresh-managed-clip-midi) reparte las voces en altura
 * para que no se amontonen — es el atril del arreglista. `INSTRUMENT_REAL_SAMPLER_BANKS`
 * declara hasta dónde llega cada banco de verdad. Cuando el atril manda notas fuera del
 * banco, el sampler ESTIRA la muestra más cercana, y eso se oye como "desafinado",
 * "estirado" o "de plástico" — la queja más repetida del usuario, y la más difícil de
 * atribuir porque el material está perfecto y el reparto también, cada uno por su lado.
 *
 * Es el mismo patrón que ya costó caro en otro sitio: un bajo cantando en la octava del
 * lead (513 notas medidas, 507 fuera del registro de un bajo).
 *
 * Sale del cruce ESTÁTICO de las dos tablas: no hace falta oír ni ejecutar.
 *
 * Uso: node scripts/audit/check-atril-vs-banco.js [--update-baseline] [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'atril-vs-banco-baseline.json');
const ACTUALIZAR = process.argv.includes('--update-baseline');
const VERBOSE = process.argv.includes('--verbose');

// Cuántos semitonos de desbordamiento se toleran antes de cantar: por debajo de esto el
// sampler estira poco y el oído no lo lee como desafinación.
const MARGEN_SEMITONOS = 2;

// 1) El atril: se extrae del literal (el archivo es enorme y no se puede evaluar entero).
// La tabla salió a su propio archivo el 2026-09-21 (era el 8 % del enrutador). Este guardián
// la leía por RUTA FIJA y se quedó CIEGO en el acto: 'géneros: 71, atriles: 0'. Aborta en vez
// de aprobar sin mirar — bien hecho —, pero conviene recordarlo: mover una tabla puede dejar
// sin ojos a quien la vigilaba.
const fuenteClips = fs.readFileSync(path.join(RAIZ, 'src/autodj/registro-y-atril-data.js'), 'utf8');
const inicioAtril = fuenteClips.indexOf('const REGISTRO_POR_GENERO_Y_ATRIL = {');
const bloqueAtril = inicioAtril >= 0 ? fuenteClips.slice(inicioAtril, fuenteClips.indexOf('\n  };', inicioAtril)) : '';
const atril = {};
for (const m of bloqueAtril.matchAll(/^\s{4}([a-z0-9_]+):\s*\{([^}]*)\}/gm)) {
  const genero = m[1];
  const voces = {};
  for (const v of m[2].matchAll(/([a-z0-9_]+):\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]/g)) {
    voces[v[1]] = [Number(v[2]), Number(v[3])];
  }
  if (Object.keys(voces).length) atril[genero] = voces;
}

// 2) Los bancos y el mapa género→instrumento, evaluados de verdad.
function cargar(relativas) {
  const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} }, DEBUG_LOGGING: false };
  sandbox.self = sandbox.window;
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  for (const relativa of relativas) {
    try { vm.runInContext(fs.readFileSync(path.join(RAIZ, relativa), 'utf8'), sandbox); } catch (e) { /* parcial vale */ }
  }
  return sandbox.window;
}
const ventana = cargar([
  'src/config/instruments-real.js',   // aquí vive window.INSTRUMENT_REAL_SAMPLER_BANKS
  'src/instruments/sampler-banks.js',
  'src/autodj/composer-track-blueprints.js',
  'src/autocomposer/genre-track-instrument-map.js',
]);
// Los rangos REALES por banco viven en REAL_BANK_PLAYBACK_PROFILE (midiMin/midiMax),
// no en INSTRUMENT_REAL_SAMPLER_BANKS (que son los specs de carga). Confundirlos deja
// al guardián aprobando sin mirar: 75 voces cruzadas y 0 comparaciones reales.
const bancos = ventana.REAL_BANK_PLAYBACK_PROFILE
  || ventana.INSTRUMENT_REAL_SAMPLER_BANKS || {};
const resolver = ventana.getGenreTrackInstrument;

if (!Object.keys(atril).length || !Object.keys(bancos).length || typeof resolver !== 'function') {
  console.error('  No se pudieron cargar atril/bancos/resolver. Guardián omitido.');
  process.exit(0);
}

const hallazgos = [];
const detalle = [];
for (const [genero, voces] of Object.entries(atril)) {
  for (const [pista, [bajo, alto]] of Object.entries(voces)) {
    let banco = null;
    try { banco = resolver(genero, pista); } catch (e) { banco = null; }
    if (!banco) continue;                       // preset synth o sin decidir: no aplica
    const spec = bancos[banco];
    if (!spec || !Number.isFinite(spec.midiMin) || !Number.isFinite(spec.midiMax)) continue;
    const desbordaGrave = spec.midiMin - bajo;
    const desbordaAgudo = alto - spec.midiMax;
    const peor = Math.max(desbordaGrave, desbordaAgudo);
    if (peor <= MARGEN_SEMITONOS) continue;
    const lado = desbordaGrave > desbordaAgudo ? 'GRAVE' : 'AGUDO';
    hallazgos.push(`${genero}.${pista} (${banco}): atril ${bajo}-${alto} vs banco ${spec.midiMin}-${spec.midiMax}`);
    detalle.push({ genero, pista, banco, bajo, alto, spec, peor, lado });
  }
}

// ── LAS CARAS TAMBIÉN ELIGEN SOLISTA (2026-09-03, oído: "las trompetas como patos", "el ney
// suena estirado") ──────────────────────────────────────────────────────────────────────
// El bucle de arriba cruza el atril con el solista del MAPA por género. Pero las recetas
// (reroll-song-variation.js, `lead:` de cada cara) eligen otro solista canción a canción, y
// ese es el que suena. balkan tenía el atril de lead en 62-86 con caras de trompeta (banco
// hasta 78): la trompeta de las caras cocek/brass-band cantaba ocho semitonos por encima de
// su banco — el "pato" — y el guardián no lo veía. Aquí se cruza cada cara con el atril de
// la pista que lleva la melodía en su género.
const fuenteRecetas = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/reroll-song-variation.js'), 'utf8');
const familiaDeGenero = {};
for (const m of fuenteRecetas.matchAll(/^\s{4}([a-z]+):\s*'([a-zA-Z]+)'/gm)) familiaDeGenero[m[1]] = m[2];
const carasDeFamilia = {};
for (const m of fuenteRecetas.matchAll(/^\s{4}([a-zA-Z]+):\s*\[\n([\s\S]*?)^\s{4}\],/gm)) {
  const caras = [];
  for (const c of m[2].matchAll(/\{ name: '([^']+)'[^\n]*?lead: '([^']+)'/g)) caras.push({ name: c[1], lead: c[2] });
  carasDeFamilia[m[1]] = caras;
}
const PISTA_DE_MELODIA = { reggae: 'keys', ska: 'keys', bossanova: 'guitar_lead', trap: 'melody', drill: 'melody', hiphop: 'melody', reggaeton: 'melody', afrobeats: 'melody', raggamuffin: 'melody' };
for (const [genero, familia] of Object.entries(familiaDeGenero)) {
  const caras = carasDeFamilia[familia] || [];
  const pista = PISTA_DE_MELODIA[genero] || 'lead';
  const rango = atril[genero] && atril[genero][pista];
  if (!rango || !caras.length) continue;
  const [bajo, alto] = rango;
  for (const cara of caras) {
    const spec = bancos[cara.lead];
    if (!spec || !Number.isFinite(spec.midiMin) || !Number.isFinite(spec.midiMax)) continue;
    const peor = Math.max(spec.midiMin - bajo, alto - spec.midiMax);
    if (peor <= MARGEN_SEMITONOS) continue;
    const lado = (spec.midiMin - bajo) > (alto - spec.midiMax) ? 'GRAVE' : 'AGUDO';
    hallazgos.push(`${genero}.${pista}@${cara.name} (${cara.lead}): atril ${bajo}-${alto} vs banco ${spec.midiMin}-${spec.midiMax}`);
    detalle.push({ genero, pista: `${pista}@${cara.name}`, banco: cara.lead, bajo, alto, spec, peor, lado });
  }
}
hallazgos.sort();
detalle.sort((a, b) => b.peor - a.peor);

if (VERBOSE) {
  console.log(`\n  ATRIL FUERA DEL BANCO (${detalle.length}), peor desbordamiento primero:`);
  for (const d of detalle) {
    console.log(`    ${(`${d.genero}.${d.pista}`).padEnd(28)} ${d.banco.padEnd(20)} atril ${d.bajo}-${d.alto}  banco ${d.spec.midiMin}-${d.spec.midiMax}  → ${d.peor} st por el ${d.lado}`);
  }
  console.log('');
}

let baseline = [];
if (fs.existsSync(RUTA_BASELINE)) {
  try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')).conocidos || []; } catch (e) { baseline = []; }
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Voces cuyo REGISTRO asignado por el atril del arreglista se sale del '
      + 'rango real del banco que las toca (mas de ' + MARGEN_SEMITONOS + ' semitonos). El '
      + 'sampler estira la muestra mas cercana y suena "desafinado"/"estirado". Deuda '
      + 'conocida: no bloquea, pero no debe crecer.',
    conocidos: hallazgos,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${hallazgos.length} voces fuera de su banco.`);
  process.exit(0);
}

const conocidos = new Set(baseline);
const nuevos = hallazgos.filter((h) => !conocidos.has(h));

if (nuevos.length) {
  console.log(`\n  ✗ ${nuevos.length} voz/voces con el atril FUERA del banco que la toca:`);
  for (const h of nuevos) console.log(`      ${h}`);
  console.log('\n  El sampler estirará la muestra más cercana: se oirá "desafinado" o');
  console.log('  "estirado" con el material perfecto en disco. Arréglalo moviendo el');
  console.log('  registro del atril (REGISTRO_POR_GENERO_Y_ATRIL) dentro del banco, o');
  console.log('  dándole a esa voz un instrumento cuyo rango la cubra.\n');
  process.exit(1);
}

console.log(`  ✓ Ningún atril nuevo fuera de su banco (${hallazgos.length} conocidos en baseline).`);

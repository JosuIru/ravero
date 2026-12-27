#!/usr/bin/env node
/**
 * VALIDACIÓN FUNCIONAL (headless): "cambio de género no deja pistas principales sin
 * instrumento RESOLUBLE".
 * ============================================================================
 * Bug histórico que cubre (memoria del proyecto): un género caía a un fallback que
 * NO tenía banco ni preset → su lead se quedaba MUDO o arrastraba el timbre del
 * género anterior. Esta validación recorre, para CADA género, cada track que su
 * blueprint crea de verdad (getAutoDjComposerTrackBlueprints) y comprueba que su
 * instrumento es RESOLUBLE por la MISMA cadena que el runtime usa:
 *
 *   1. getGenreTrackInstrument(genre, trackId)  → instrumento explícito de la tabla.
 *   2. Si null/none: AUTO_COMPOSER_GENRE_BANKS[genre]  → lista de bancos del género.
 *   3. Si vacía: AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[genre] (primaryBank | fallbackPreset).
 *   4. Para géneros ELECTRÓNICOS la lista de bancos vacía es INTENCIONAL (usan el
 *      preset synth del pool) → resoluble si la identidad trae fallbackPreset synth.
 *
 * Una pista LEAD/MELODY/SOLO que no resuelve por NINGUNA de las vías = FALLO (sería
 * mudo). El resto de tracks (chords/pad/perc) también se comprueban pero como WARN.
 *
 * Es config PURA (no AudioContext, no audio): carga las tablas de src/ con un shim de
 * window vía vm (mismo patrón que symbolic-composer-tests.js). NO suena nada, NO muta.
 *
 * Uso:  node scripts/validate/genre-instrument-resolvability.js
 * Exit 0 si todo resoluble; 1 si alguna pista principal queda sin instrumento.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

const SRC_FILES = [
  'src/core/auto-composer-config.js',          // AUTO_COMPOSER_ALL_GENRES
  'src/config/auto-composer-advanced.js',      // GENRE_BANKS + INSTRUMENT_IDENTITY
  'src/autocomposer/genre-track-instrument-map.js', // getGenreTrackInstrument
  'src/autodj/composer-track-blueprints.js',   // getAutoDjComposerTrackBlueprints
];

let passed = 0;
let failed = 0;
let warnings = 0;
const failures = [];
const warns = [];

function ok(condition, label, detail = '') {
  if (condition) { passed += 1; return; }
  failed += 1;
  failures.push(detail ? `${label}: ${detail}` : label);
}
function warn(condition, label, detail = '') {
  if (condition) return;
  warnings += 1;
  warns.push(detail ? `${label}: ${detail}` : label);
}

function loadSrc() {
  const sandbox = {
    window: {},
    console: { log: () => {}, warn: () => {}, error: () => {} },
    state: {},
    DEBUG_LOGGING: false,
  };
  vm.createContext(sandbox);
  for (const rel of SRC_FILES) {
    vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'), sandbox, { filename: path.basename(rel) });
  }
  return sandbox.window;
}

// ¿El instrumento explícito de la tabla es concreto (no null/none/undefined)?
function isConcrete(instrument) {
  return typeof instrument === 'string' && instrument && instrument !== 'none';
}

function isLeadMelodyTrack(trackId) {
  return /^(lead|melody|solo|instrument|guitar_lead|ney|winds)$/.test(String(trackId || '').toLowerCase());
}

// Resuelve un track por la cadena completa. Devuelve { resolved, via, instrument }.
// GÉNEROS VIRTUALES → SU TRONCO (2026-08-25). sueno/orbita se reescriben a `ingravidez`
// y palimpsesto-hard a `palimpsesto` en el setter, así que en runtime las tablas POR
// GÉNERO (GENRE_BANKS, identidad) nunca se consultan con la clave virtual: cuando alguna
// ruta la usa, pasa antes por claveGeneroVirtual, que solo devuelve la clave dura si esa
// tabla le dedica una fila. Este validador preguntaba con 'palimpsesto-hard' a pelo y
// contaba su lead como huérfano — un hueco que en el directo no existe.
function generoDeTablas(genre) {
  const g = String(genre || '').toLowerCase();
  if (g === 'sueno' || g === 'orbita') return 'ingravidez';
  if (g === 'palimpsesto-hard') return 'palimpsesto';
  return g;
}

function resolveTrack(win, genre, trackId) {
  const explicit = win.getGenreTrackInstrument(genre, trackId);
  if (isConcrete(explicit)) return { resolved: true, via: 'map', instrument: explicit };

  genre = generoDeTablas(genre);
  const banks = (win.AUTO_COMPOSER_GENRE_BANKS || {})[genre] || [];
  if (Array.isArray(banks) && banks.length) return { resolved: true, via: 'genreBanks', instrument: banks[0] };

  const identity = (win.AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY || {})[genre] || null;
  if (identity && (isConcrete(identity.primaryBank) || isConcrete(identity.fallbackPreset))) {
    return { resolved: true, via: 'identity', instrument: identity.primaryBank || identity.fallbackPreset };
  }

  // Géneros electrónicos: banco vacío es intencional (usan preset synth del pool).
  // Si además NO hay identidad con fallbackPreset, es un orphan REAL (mudo posible).
  return { resolved: false, via: 'none', instrument: null };
}

function main() {
  console.log('=== genre-instrument-resolvability ===');
  const win = loadSrc();
  const allGenres = (win.AUTO_COMPOSER_ALL_GENRES || []).filter((g) => g && g !== 'mixed');
  ok(allGenres.length >= 40, 'AUTO_COMPOSER_ALL_GENRES cargado', `${allGenres.length} géneros`);
  ok(typeof win.getGenreTrackInstrument === 'function', 'getGenreTrackInstrument cargado');
  ok(typeof win.getAutoDjComposerTrackBlueprints === 'function', 'getAutoDjComposerTrackBlueprints cargado');

  const orphanLead = [];
  const orphanOther = [];
  let leadTracksChecked = 0;

  for (const genre of allGenres) {
    let tracks = [];
    try { tracks = win.getAutoDjComposerTrackBlueprints(genre) || []; } catch (e) { tracks = []; }
    for (const track of tracks) {
      const trackId = track && track.id;
      if (!trackId) continue;
      const res = resolveTrack(win, genre, trackId);
      if (isLeadMelodyTrack(trackId)) leadTracksChecked += 1;
      if (!res.resolved) {
        if (isLeadMelodyTrack(trackId)) orphanLead.push(`${genre}/${trackId}`);
        else orphanOther.push(`${genre}/${trackId}`);
      }
    }
  }

  // PRECARGA (clase-tuba, 2026-07-10 — aviso RETIRADO 2026-07-31): la versión vieja de
  // este check solo contaba GENRE_BANKS + identidad como "vías de carga" y acumulaba 48
  // falsos positivos. La vía REAL que faltaba modelar: syncGenreInstrumentsToMelodicTracks
  // precarga getGenreTrackInstrument(género, trackId) para TODOS los tracks del
  // arrangement — que en ese punto son los del blueprint, porque apply-genre-immediate
  // (paso 18a) los crea ANTES de llamar al sync. Verificado en vivo con probe:traza
  // (2026-07-31): indian/flute→transverse-flute y blues/guitar_rhythm→guitar-electric-jazz
  // suenan por ruta SAMPLE con su banco del mapa. Como el validador pregunta exactamente
  // getGenreTrackInstrument sobre los tracks del blueprint, esa vía cubre por construcción
  // todos los pares → lo que hay que vigilar es que el MECANISMO siga cableado:
  // OJO CON MEDIR POR DISTANCIA DE CARACTERES (2026-08-12). Este aserto era
  // `/arrangementState\.tracks[\s\S]{0,600}?getGenreTrackInstrument/` y llevaba en ROJO
  // desde el 05-08 sin que hubiera ningún bug: alguien arregló de verdad la lista de tracks
  // (faltaban chords/instrument/melody/arp/winds) y DOCUMENTÓ el arreglo con un comentario
  // de seis líneas justo en medio — con eso la distancia pasó de <600 a 739 caracteres y el
  // regex dejó de casar. Un guardián que se pone rojo porque alguien comenta su código deja
  // de proteger: se ignora, y el día que haya un fallo de verdad nadie lo mira.
  // Ahora se comprueba el MECANISMO por sus piezas, no por lo juntas que estén: que la lista
  // de tracks a precargar se construya con los del arreglo, que el banco salga del mapa por
  // (género, track), y que se pidan de verdad a la precarga.
  const syncSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/autocomposer/sync-genre-instruments.js'), 'utf8');
  const sinComentarios = syncSrc
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
  const usaTracksDelArreglo = /arrangementState\s*\.\s*tracks/.test(sinComentarios);
  const pideElBancoDelMapa = /getGenreTrackInstrument\s*\(/.test(sinComentarios);
  const precarga = /preloadInstrumentBanks\s*\(/.test(sinComentarios);
  ok(usaTracksDelArreglo && pideElBancoDelMapa && precarga,
    'el sync precarga el banco del mapa de cada track del arrangement (vía clase-tuba)',
    `tracks-del-arreglo:${usaTracksDelArreglo} banco-del-mapa:${pideElBancoDelMapa} precarga:${precarga}`);
  const applySrc = fs.readFileSync(path.join(REPO_ROOT, 'src/autocomposer/apply-genre-immediate.js'), 'utf8');
  const idxCreaBlueprint = applySrc.indexOf('ensureAutoDjArrangementComposerTracks');
  const idxLlamaSync = applySrc.indexOf('syncGenreInstrumentsToMelodicTracks(genreKey)');
  ok(idxCreaBlueprint >= 0 && idxLlamaSync > idxCreaBlueprint,
    'los tracks del blueprint se crean ANTES del sync (si se invierte, la precarga por track pierde los tracks nuevos)');

  // TOPE DE CACHÉ: la precarga completa de un género (GENRE_BANKS + bancos del mapa por
  // track) no debe desbordar MAX_CACHED_INSTRUMENT_BANKS (16 en desktop) — si lo desborda,
  // la evicción LRU expulsa bancos AÚN EN USO y la pista cae a synth ("todo suena
  // sintético", medido 2026-07). Los bancos de GESTO (spic/trem/pizz/sord/swell/trill)
  // están exentos del tope. Real vs preset synth se decide por EXISTENCIA de manifest.
  const manifestDir = path.join(REPO_ROOT, 'assets', 'multisamples');
  const bancosReales = new Set(fs.readdirSync(manifestDir)
    .filter((f) => f.endsWith('-manifest.json'))
    .map((f) => f.replace(/-manifest\.json$/, '')));
  const TOPE_CACHE_DESKTOP = 16;
  const esBancoDeGesto = (clave) => /-(spic|trem|pizz|sord|swell|trill)$/.test(String(clave || ''));
  const generosQueDesbordan = [];
  for (const genre of allGenres) {
    let tracks = [];
    try { tracks = win.getAutoDjComposerTrackBlueprints(genre) || []; } catch (e) { tracks = []; }
    const bancosDelGenero = new Set(((win.AUTO_COMPOSER_GENRE_BANKS || {})[genre] || []).map(String));
    for (const track of tracks) {
      const trackId = track && track.id;
      if (!trackId) continue;
      const declarado = win.getGenreTrackInstrument(genre, trackId);
      if (isConcrete(declarado)) bancosDelGenero.add(declarado);
    }
    const realesNoGesto = [...bancosDelGenero].filter((b) => bancosReales.has(b) && !esBancoDeGesto(b));
    if (realesNoGesto.length > TOPE_CACHE_DESKTOP) {
      generosQueDesbordan.push(`${genre} (${realesNoGesto.length})`);
    }
  }
  warn(generosQueDesbordan.length === 0,
    `la precarga de algún género desborda el tope de caché (${TOPE_CACHE_DESKTOP} bancos no-gesto) → riesgo de evicción de bancos en uso`,
    generosQueDesbordan.join(', '));

  ok(leadTracksChecked > 0, 'se evaluaron pistas lead/melódicas', `${leadTracksChecked} pistas`);
  // INVARIANTE PRINCIPAL: ninguna pista lead/melódica queda sin instrumento resoluble.
  ok(orphanLead.length === 0, 'toda pista lead/melódica resuelve a un instrumento', orphanLead.join(', '));
  // Otros tracks: WARN (pads/perc tienen su propio synth nativo si no resuelven banco).
  warn(orphanOther.length === 0, 'tracks no-melódicos resolubles', orphanOther.join(', '));

  console.log(`  géneros=${allGenres.length} pistas-lead=${leadTracksChecked} huérfanas-lead=${orphanLead.length} huérfanas-otras=${orphanOther.length}`);
  console.log('\n=== RESUMEN ===');
  console.log(`  Pasaron:  ${passed}`);
  console.log(`  Warnings: ${warnings}`);
  console.log(`  Fallos:   ${failed}`);
  if (warns.length) console.log(warns.map((m) => `  ⚠ ${m}`).join('\n'));
  if (failures.length) {
    console.error(failures.map((m) => `  ✗ ${m}`).join('\n'));
    process.exit(1);
  }
  console.log('\n✓ PASS');
}

main();

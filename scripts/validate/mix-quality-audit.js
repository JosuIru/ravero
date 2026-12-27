#!/usr/bin/env node
/**
 * Static mix-quality audit.
 *
 * This does not replace listening tests. It catches structural mix risks before
 * rendering audio: missing genre profiles, unsafe mastering, too many active
 * roles in the same frequency band, and genres whose dense arrangements have
 * excessive global space/fuzz.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
let passed = 0;
let warnings = 0;
let failed = 0;
const warnRows = [];
const failRows = [];

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function ok(cond, label, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    const msg = detail ? `${label}: ${detail}` : label;
    failRows.push(msg);
    console.log(`  ✗ ${msg}`);
  }
}

function warn(cond, label, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    warnings += 1;
    const msg = detail ? `${label}: ${detail}` : label;
    warnRows.push(msg);
    console.log(`  ⚠ ${msg}`);
  }
}

function loadSandbox() {
  const sandbox = {
    console: { log: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
    state: {},
    DEBUG_LOGGING: false,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  sandbox.safeCall = (fn, ...args) => (typeof fn === 'function' ? fn(...args) : undefined);
  sandbox.document = { getElementById: () => null, createElement: () => ({ style: {} }), addEventListener: () => {} };
  [
    'AUTO_COMPOSER_STYLE_POOLS',
    'AUTO_COMPOSER_GENRE_PROFILES',
    'AUTO_COMPOSER_GENRE_PATTERNS',
    'AUTO_COMPOSER_GENRE_INSTRUMENTS',
    'AUTO_COMPOSER_GENRE_TEMPOS',
    'AUTO_COMPOSER_MELODY_PROFILES',
    'AUTO_COMPOSER_TONE_PROFILES',
    'AUTO_COMPOSER_GENRE_BANKS',
    'AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY',
    'AUTO_COMPOSER_GROOVE_TEMPLATES',
    'AUTO_COMPOSER_REAL_STYLE_POOLS',
    'AUTO_COMPOSER_REAL_BAND_SECTION_ROLES',
  ].forEach((key) => { sandbox[key] = sandbox[key] || {}; });
  [
    'src/core/auto-composer-config.js',
    'src/config/auto-composer-profiles.js',
    'src/config/pattern-configs.js',
    'src/config/auto-composer-genre-extensions.js',
    'src/config/auto-composer-extras.js',
    'src/config/instruments-real.js',
    'src/config/auto-composer-advanced.js',
    'src/autocomposer/genre-track-instrument-map.js',
    'src/autodj/composer-track-blueprints.js',
    'src/autodj/mastering-chain.js',
  ].forEach((rel) => {
    vm.runInNewContext(read(rel), sandbox, { filename: rel });
  });
  return sandbox.window;
}

const BAND_BY_INSTRUMENT = [
  [/kick|808|sub|bass|upright|tuba|rumble|infernalbass|reese|wobble/, 'low'],
  [/guitar|oud|qanun|piano|rhodes|organ|accordion|cello|violin|brass|sax|trumpet|trombone|clarinet|ney|flute|harp|kalimba|vibraphone|xylophone|marimba|dantranh/, 'mid'],
  [/hihat|hat|shaker|cymbal|ride|crash|bell|glass|pluck|supersaw|lead|acid|stab|arp|pad|darkpad|fm/, 'high'],
  [/snare|clap|rim|darbuka|conga|bongo|djembe|perc|metal/, 'transient'],
];

const DEFAULT_TRACKS = [
  'kick', 'snare', 'hihat', 'clap', 'bass', 'lead', 'instrument', 'pad', 'chords',
  'arp', 'synth_stab', 'guitar_lead', 'guitar_rhythm', 'keys', 'brass', 'strings',
  'ney', 'oud', 'perc',
];

const BUSY_GENRES = new Set([
  'hardrock', 'rock', 'metal', 'punk', 'grunge', 'funkrock',
  'hardtechno', 'industrial', 'gabber', 'hardcore', 'dubstep', 'drumandbass',
  'salsa', 'latin', 'funk', 'soul', 'jazz',
]);
const LOW_HEAVY_GENRES = new Set([
  'hardtechno', 'techno', 'industrial', 'gabber', 'hardcore', 'drumandbass',
  'dubstep', 'trap', 'drill', 'reggaeton', 'hiphop', 'house', 'techhouse',
]);
const ENGINE_BASS_GENRES = new Set([
  ...LOW_HEAVY_GENRES,
  'trance', 'goa', 'psytrance', 'breakbeat', 'minimal', 'deephouse', 'acid',
  // orbita: género virtual sobre ingravidez; su bajo lo genera el motor con el
  // idioma deephouse (refresh-managed-clip-midi), no la tabla de instrumentos.
  'edm', 'dark', 'ambient', 'chillout', 'newage', 'ingravidez', 'sueno', 'orbita', 'mixed',
]);
const SPACIOUS_GENRES = new Set(['ambient', 'newage', 'ingravidez', 'sueno', 'chillout', 'lofi', 'cinematic']);

function classifyBand(instrumentName, trackId) {
  const haystack = `${instrumentName || ''} ${trackId || ''}`.toLowerCase();
  const match = BAND_BY_INSTRUMENT.find(([re]) => re.test(haystack));
  return match ? match[1] : 'mid';
}

function extractAllGenres(W) {
  if (Array.isArray(W.AUTO_COMPOSER_ALL_GENRES)) return W.AUTO_COMPOSER_ALL_GENRES;
  const txt = read('src/core/auto-composer-config.js');
  const match = txt.match(/AUTO_COMPOSER_ALL_GENRES\s*=\s*\[([\s\S]*?)\];/);
  return match ? [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [];
}

function getTrackRefs(W, genre) {
  const get = W.getGenreTrackInstrument;
  // El mapa de instrumentos contiene rutas posibles y fallbacks que no siempre
  // se crean. Para no denunciar falsos positivos de enmascaramiento (por ejemplo
  // Bossa Nova contando arp/pad/chords aunque su blueprint no los instancie),
  // limitar el recuento a la formación activa cuando está disponible.
  let activeTracks = null;
  try {
    if (typeof W.getAutoDjComposerTrackBlueprints === 'function') {
      activeTracks = new Set((W.getAutoDjComposerTrackBlueprints(genre) || [])
        .map((entry) => String(entry?.id || '').toLowerCase())
        .filter(Boolean));
    }
  } catch (_e) { activeTracks = null; }
  const refs = [];
  for (const track of DEFAULT_TRACKS) {
    if (activeTracks && !activeTracks.has(String(track).toLowerCase())) continue;
    let inst = '';
    try {
      inst = typeof get === 'function' ? String(get(genre, track) || '') : '';
    } catch (_e) {
      inst = '';
    }
    if (!inst || inst === 'none') continue;
    refs.push({ track, instrument: inst, band: classifyBand(inst, track) });
  }
  return refs;
}

function runCoverageAudit(W, genres) {
  console.log('\n[profile coverage]');
  const tone = W.AUTO_COMPOSER_TONE_PROFILES || {};
  const returns = W.AUTO_COMPOSER_RETURN_PROFILES || {};
  const masterFx = W.AUTO_COMPOSER_MASTER_FX_PROFILES || {};
  const mastering = W._autoDjMasteringChain?.GENRE_MASTERING || {};
  // taller y asia no tienen perfil propio a propósito (12-07): son modos que suenan con el perfil de otro género
  // (taller → industrial, asia → world; set-auto-composer-genre.js), como órbita sobre ingravidez.
  const SUENAN_CON_EL_PERFIL_DE_OTRO = new Set(['taller', 'asia']);
  const missingTone = genres.filter((g) => !tone[g] && !SUENAN_CON_EL_PERFIL_DE_OTRO.has(g));
  const missingReturns = genres.filter((g) => !returns[g] && !returns.mixed);
  const missingMasterFx = genres.filter((g) => !masterFx[g] && !masterFx.mixed);
  const missingMastering = genres.filter((g) => !mastering[g] && !mastering.default);
  ok(missingTone.length === 0, 'every genre has tone profile', missingTone.join(', '));
  ok(missingReturns.length === 0, 'every genre has return/reverb fallback', missingReturns.join(', '));
  ok(missingMasterFx.length === 0, 'every genre has master-fx fallback', missingMasterFx.join(', '));
  ok(missingMastering.length === 0, 'every genre has mastering fallback', missingMastering.join(', '));
}

function runHeadroomAudit(W, genres) {
  console.log('\n[headroom and space]');
  const tone = W.AUTO_COMPOSER_TONE_PROFILES || {};
  const returns = W.AUTO_COMPOSER_RETURN_PROFILES || {};
  const masterFx = W.AUTO_COMPOSER_MASTER_FX_PROFILES || {};
  const mastering = W._autoDjMasteringChain?.GENRE_MASTERING || {};
  for (const genre of genres) {
    const t = tone[genre] || tone.mixed || {};
    const r = returns[genre] || returns.mixed || {};
    const mfx = masterFx[genre] || masterFx.mixed || {};
    const mst = mastering[genre] || mastering.default || {};
    const ceiling = Number(mst.ceiling ?? mfx.ceiling ?? 0.93);
    const soft = Number(mst.softClipBase ?? 0.3);
    const comp = Number(mst.compBase ?? mfx.comp ?? t.comp ?? 0.45);
    const reverb = Number(r.reverb ?? 0.4);
    const delay = Number(r.delay ?? t.delayMix ?? 0.25);
    const fuzz = Number(mfx.fuzz ?? t.fuzz ?? 0.12);
    const lowBoost = Number(mst.eqBands?.[0] ?? t.eqLow ?? 0);
    const busy = BUSY_GENRES.has(genre);
    const lowHeavy = LOW_HEAVY_GENRES.has(genre);
    const spacious = SPACIOUS_GENRES.has(genre);

    warn(ceiling <= 0.95, `${genre} has limiter headroom`, `ceiling=${ceiling}`);
    warn(!(busy && reverb > 0.48), `${genre} avoids excessive reverb for dense arrangement`, `reverb=${reverb}`);
    warn(!(busy && delay > 0.48), `${genre} avoids excessive delay for dense arrangement`, `delay=${delay}`);
    warn(!(lowHeavy && lowBoost > 3.4), `${genre} low-end boost is controlled`, `lowBoost=${lowBoost}`);
    warn(!(lowHeavy && soft > 0.68), `${genre} soft clip amount is controlled`, `softClip=${soft}`);
    warn(!(busy && fuzz > 0.48 && comp < 0.42), `${genre} fuzz has enough compression/control`, `fuzz=${fuzz}, comp=${comp}`);
    warn(!(spacious && reverb < 0.45), `${genre} has enough space for ambient identity`, `reverb=${reverb}`);
  }
}

function runMaskingAudit(W, genres) {
  console.log('\n[role masking risk]');
  for (const genre of genres) {
    const refs = getTrackRefs(W, genre);
    const byBand = refs.reduce((acc, ref) => {
      acc[ref.band] = acc[ref.band] || [];
      acc[ref.band].push(`${ref.track}:${ref.instrument}`);
      return acc;
    }, {});
    const low = byBand.low || [];
    const mid = byBand.mid || [];
    const high = byBand.high || [];
    const transient = byBand.transient || [];
    const busy = BUSY_GENRES.has(genre);
    const lowHeavy = LOW_HEAVY_GENRES.has(genre);

    warn(low.length <= (lowHeavy ? 4 : 3), `${genre} low-band role count is manageable`, low.join(', '));
    warn(mid.length <= (busy ? 9 : 7), `${genre} mid-band role count is manageable`, mid.join(', '));
    const highLimit = lowHeavy ? 8 : (busy ? 6 : 5);
    warn(high.length <= highLimit, `${genre} high-band role count is manageable`, high.join(', '));
    warn(transient.length <= 5, `${genre} transient/percussion role count is manageable`, transient.join(', '));

    const hasBass = ENGINE_BASS_GENRES.has(genre)
      || refs.some((r) => r.track === 'bass' || /bass|sub|808|reese/.test(r.instrument));
    const hasLeadOrPad = refs.some((r) => /lead|instrument|pad|chords|keys|brass|strings|arp|stab/.test(r.track));
    warn(hasBass, `${genre} has an audible low anchor`);
    warn(hasLeadOrPad, `${genre} has audible melodic/harmonic content`);
  }
}

function main() {
  const W = loadSandbox();
  const genres = extractAllGenres(W).filter((g) => g && g !== 'auto');
  console.log('=== mix-quality-audit ===');
  ok(genres.length >= 45, 'genre list loaded', `${genres.length} genres`);
  runCoverageAudit(W, genres);
  runHeadroomAudit(W, genres);
  runMaskingAudit(W, genres);
  console.log('\n=== RESUMEN ===');
  console.log(`  Pasaron:  ${passed}`);
  console.log(`  Warnings: ${warnings}`);
  console.log(`  Fallos:   ${failed}`);
  if (warnRows.length) warnRows.slice(0, 20).forEach((row) => console.log(`  ⚠ ${row}`));
  if (warnRows.length > 20) console.log(`  ... ${warnRows.length - 20} warnings más`);
  if (failRows.length) failRows.forEach((row) => console.log(`  ✗ ${row}`));
  if (failed > 0) process.exitCode = 1;
  else console.log('\n✓ PASS');
}

main();

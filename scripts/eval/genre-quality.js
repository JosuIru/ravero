#!/usr/bin/env node
/**
 * VALIDADOR DE CALIDAD POR GÉNERO (headless).
 *
 * Carga los MÓDULOS REALES del motor en un sandbox de navegador (vm) y, para cada
 * género, comprueba dos cosas:
 *
 *  1) RUBRIC DE CONFIG — dónde falla cada género SISTEMÁTICAMENTE en su configuración:
 *     timbre (¿synth o sample acústico para electrónica?), carácter del bajo (¿tiene
 *     perfil de voz o cae al genérico?), patrón de bajo/kick (¿rolling? ¿4/4?),
 *     sidechain, mastering, escala firma, y a qué GENERADOR melódico se rutea.
 *
 *  2) SONDA DE GENERACIÓN — ejecuta el generador melódico procedural y mide la SALIDA
 *     simbólica: nº de notas por frase, rango (saltos de octava), repetición, adherencia
 *     a la escala. Aquí se ve el "caos de 214 notas / 4 octavas" o la falta de motivo.
 *     (La ruta n-gram carga su modelo por fetch → no disponible en node; se marca SKIP.
 *      La parte de audio/loudness sigue siendo window.probeGenreSound en el navegador.)
 *
 * Uso:  node scripts/eval/genre-quality.js [genero]
 *       node scripts/eval/genre-quality.js goa     # detalle de un género
 *       npm run eval:quality
 *
 * Sale != 0 si hay algún FAIL.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const ONLY = process.argv[2] && !process.argv[2].startsWith('-') ? process.argv[2].toLowerCase() : null;

// ---- Sandbox de navegador permisivo (mismo patrón que genre-coherence.js) ----
const sandbox = { console: { log: () => {}, warn: () => {}, error: () => {}, debug: () => {} } };
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
sandbox.lerp = (a, b, t) => a + (b - a) * t;
sandbox.window.clamp = sandbox.clamp;
sandbox.window.lerp = sandbox.lerp;
sandbox.document = { getElementById: () => null, createElement: () => ({ style: {} }), addEventListener: () => {}, querySelectorAll: () => [] };
sandbox.fetch = () => Promise.reject(new Error('no fetch in test'));
sandbox.window.fetch = sandbox.fetch;
sandbox.DEBUG_LOGGING = false;
sandbox.state = { autoComposerGenre: 'mixed' };
sandbox.navigator = { userAgent: 'node' };

// SEMILLA (auditoría 07-29): los generadores del sandbox usan Math.random y el WARN
// flapeaba entre corridas (tres ejecuciones seguidas = tres listas distintas; solo
// medieval era estable) → este validador no servía para comparar antes/después, y la
// columna "calidad" de audit:generos heredaba el ruido y regalaba regresiones
// inexistentes. Mismo PRNG determinista que perplexity.js (mulberry32). La semilla fija
// convierte la corrida en grupo de control; --seed N explora otras tiradas.
function makeRandom(seed) {
  let prngState = seed >>> 0;
  return function random() {
    prngState |= 0; prngState = (prngState + 0x6D2B79F5) | 0;
    let t = Math.imul(prngState ^ (prngState >>> 15), 1 | prngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedFlagIndex = process.argv.indexOf('--seed');
const SEED = seedFlagIndex !== -1 ? (parseInt(process.argv[seedFlagIndex + 1], 10) || 42) : 42;
sandbox.__semillaEval = makeRandom(SEED);
// Se muta el Math DEL CONTEXTO (cada contexto vm tiene sus built-ins propios): así la
// siembra alcanza a todo el código de src/ cargado dentro, sin tocar el Math de node.
vm.runInNewContext('Math.random = __semillaEval;', sandbox);

function tryLoad(relPath) {
  try {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, relPath), 'utf8'), sandbox, { filename: relPath });
    return true;
  } catch (e) {
    return false;
  }
}

const loaded = {};
for (const m of [
  'src/core/auto-composer-config.js',
  'src/config/auto-composer-advanced.js',
  'src/config/pattern-configs.js',
  'src/config/auto-composer-profiles.js',
  'src/autodj/edm-engine.js',
  'src/autodj/mastering-chain.js',
  'src/autocomposer/electronic-melody.js',
  // La taxonomía real, para no depender de la copia a mano de FAMILY (que se desincronizó
  // y dejaba a medieval/flamenco/jungle/raggamuffin/acustico como `familia: ?`, saltándose
  // los checks que dependen de la familia justo en esos géneros).
  'src/config/genre-taxonomy.js',
]) loaded[m] = tryLoad(m);

const W = sandbox.window;
const IDENTITY = W.AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY || {};
const BANKS = W.AUTO_COMPOSER_GENRE_BANKS || {};
const VOICE = W.AUTO_COMPOSER_RHYTHM_VOICE_PROFILES || {};
const PATTERNS = W.AUTO_COMPOSER_GENRE_PATTERNS || {};
const EDM = (W.EdmEngine && W.EdmEngine.EDM_GENRE_PROFILES) || W.EDM_GENRE_PROFILES || {};
const MASTERING = (W._autoDjMasteringChain && W._autoDjMasteringChain.GENRE_MASTERING) || W.GENRE_MASTERING || {};
// Aliases de género → clave de perfil EDM (de edm-engine.js); un género aliaseado SÍ tiene sidechain.
const EDM_ALIAS = { drumandbass: 'dnb', dnb: 'dnb', psytrance: 'trance', hardtechno: 'hardtechno', deephouse: 'deephouse', techhouse: 'techhouse' };
function edmProfile(g) { return EDM[g] || EDM[EDM_ALIAS[g]] || null; }
const ELE = W.ElectronicMelodyGenerator || null;

// ---- Familias y escalas de referencia ----
const FAMILY = {};
const setFam = (fam, list) => list.forEach((g) => (FAMILY[g] = fam));
setFam('electronic', ['techno', 'hardtechno', 'house', 'deephouse', 'techhouse', 'trance', 'psytrance', 'goa', 'acid', 'minimal', 'gabber', 'hardcore', 'industrial', 'edm', 'synthwave', 'drumandbass', 'dnb', 'dubstep', 'breakbeat', 'dark']);
setFam('urban', ['trap', 'hiphop', 'drill', 'reggaeton', 'afrobeats']);
setFam('band', ['rock', 'punk', 'metal', 'hardrock', 'funkrock', 'grunge', 'blues', 'jazz', 'pop', 'reggae', 'ska', 'funk', 'soul', 'salsa', 'latin', 'bossanova']);
setFam('world', ['ambient', 'lofi', 'chillout', 'arabic', 'indian', 'nativeamerican', 'classical', 'orchestral', 'cinematic', 'newage', 'ingravidez', 'sueno', 'orbita', 'world', 'celtic', 'balkan', 'balkanbeats', 'asiandub', 'gypsyswing']);
setFam('general', ['mixed']);

// Géneros hipnóticos/repetitivos: la melodía debe ser un motivo corto, NO una frase larga.
const HYPNOTIC = new Set(['techno', 'hardtechno', 'minimal', 'psytrance', 'goa', 'acid', 'industrial', 'gabber', 'hardcore', 'dark']);
// ROLLING: bajo rodante denso (firma de psy/goa/acid). Otros electrónicos pueden ser más escasos.
const ROLLING = new Set(['psytrance', 'goa', 'acid', 'hardtechno']);
// FOUR_ON_FLOOR: kick a negras. dnb/dubstep/breakbeat NO lo son (breaks/half-time) → no exigir 4/4.
const FOUR_ON_FLOOR = new Set(['techno', 'hardtechno', 'house', 'deephouse', 'techhouse', 'trance', 'psytrance', 'goa', 'acid', 'minimal', 'gabber', 'hardcore', 'edm', 'industrial']);

// HÍBRIDOS DECLARADOS: géneros de familia electronic cuyo banco acústico es la seña de
// identidad, no un accidente (fusion = banda electro-funk: trompeta sobre kit 909). Sin
// esta lista el check de timbre los marcaba FAIL por serlo a propósito. El contrato
// humano vive en GENRE_EXPECTED_FEATURES (genre-expected-features.js).
const HIBRIDOS_DECLARADOS = new Set(['fusion']);

// Bancos ACÚSTICOS (no deben ser el primaryBank de un género electrónico).
const ACOUSTIC_BANK = /^(violin|cello|viola|flute|clarinet|oboe|glass|tubular-bells|accordion|accordion-real|piano-acoustic|harp|kalimba|vibraphone|choir|guitar-classical|guitar-spanish|trumpet|sax|trombone|upright-bass|oud|ney|qanun|dantranh|bagpipe)$/;

// Routing del generador melódico (replica pickMelodySampler de symbolic-composer.js).
const MAQAM = new Set(['arabic', 'indian']);
const JAZZ = new Set(W.JAZZ_MELODY_GENRES || ['lofi', 'jazz']);
const PENT = new Set(W.PENTATONIC_MELODY_GENRES || ['blues', 'funk', 'funkrock', 'reggae', 'rock', 'hardrock', 'punk', 'grunge', 'metal']);
const POP = new Set(W.POP_MELODY_GENRES || ['pop']);
const ELECTRONIC_MEL = new Set(W.ELECTRONIC_MELODY_GENRES || ['techno', 'hardtechno', 'minimal', 'industrial', 'dark', 'gabber', 'hardcore', 'dubstep', 'drumandbass', 'breakbeat', 'drill', 'trance', 'house', 'deephouse', 'techhouse', 'synthwave', 'edm', 'psytrance', 'goa', 'acid', 'trap', 'hiphop', 'reggaeton', 'afrobeats', 'salsa', 'latin', 'world']);
const ACID = new Set(W.ACID_SEQUENCE_GENRES || ['goa', 'psytrance', 'acid', 'psy', 'darkpsy']);
function melodyGen(g) {
  if (MAQAM.has(g)) return 'maqam';
  if (ACID.has(g)) return 'acid';        // goa/psy/acid → AcidSequenceGenerator (secuencia 303)
  if (JAZZ.has(g)) return 'jazz';
  if (PENT.has(g)) return 'pentatonic';
  if (POP.has(g)) return 'pop';
  if (ELECTRONIC_MEL.has(g)) return 'electronic';
  return 'ngram';
}

// ---- Sonda de generación (solo generadores cargables en node) ----
function probeGeneration(g) {
  if (!ELE || melodyGen(g) !== 'electronic') return null;
  try {
    const phrases = [];
    for (let i = 0; i < 6; i++) {
      const r = ELE.generateRhythmicPhrase(g, 'i', { barDuration: 8, temperature: 0.9, development: i / 5 });
      const degs = (r && Array.isArray(r.degrees)) ? r.degrees : [];
      const midis = degs.map((d) => (ELE.toMidi ? ELE.toMidi(d, 'i', 60) : null)).filter((n) => Number.isFinite(n));
      if (midis.length) phrases.push(midis);
    }
    if (!phrases.length) return null;
    const all = phrases.flat();
    const counts = phrases.map((p) => p.length);
    const avgNotes = counts.reduce((a, b) => a + b, 0) / counts.length;
    const maxNotes = Math.max(...counts);
    const span = Math.max(...all) - Math.min(...all); // semitonos
    const distinct = new Set(all).size;
    // repetición inmediata (nota igual a la anterior) = monotonía
    let rep = 0; for (let i = 1; i < all.length; i++) if (all[i] === all[i - 1]) rep++;
    const repRatio = rep / all.length;
    return { avgNotes: +avgNotes.toFixed(1), maxNotes, spanSemis: span, spanOct: +(span / 12).toFixed(1), distinct, repRatio: +repRatio.toFixed(2) };
  } catch (e) {
    return { error: e.message };
  }
}

// ---- Rubric por género ----
function isFourOnFloor(kick) {
  if (!Array.isArray(kick) || kick.length < 16) return false;
  return [0, 4, 8, 12].every((s) => kick[s]);
}
function bassDensity(bass) {
  if (!Array.isArray(bass)) return 0;
  return bass.filter(Boolean).length;
}

const PUBLIC_GENRES = Array.isArray(W.AUTO_COMPOSER_ALL_GENRES) ? W.AUTO_COMPOSER_ALL_GENRES : [];
const ALL_GENRES = (PUBLIC_GENRES.length
  ? PUBLIC_GENRES
  : [...new Set([...Object.keys(FAMILY), ...Object.keys(IDENTITY), ...Object.keys(PATTERNS)])].sort()
);
const genres = ONLY ? [ONLY] : ALL_GENRES;

function evalGenre(g) {
  // LA TAXONOMÍA REAL MANDA. La tabla FAMILY de aquí arriba es una COPIA a mano y se
  // desincronizó: medieval, flamenco, jungle, raggamuffin y acustico salían como `familia: ?`
  // aunque getGenreFamily los resuelve sin problema — y un `?` SALTA los checks que dependen
  // de la familia (timbre, escala), así que el validador se callaba justo en esos géneros.
  // Se consulta el runtime y la copia local queda como respaldo si no está cargado.
  const familiaDelRuntime = (typeof sandbox.getGenreFamily === 'function')
    ? String(sandbox.getGenreFamily(g) || '') : '';
  const fam = familiaDelRuntime || FAMILY[g] || '?';
  const dims = {};
  const id = IDENTITY[g] || {};
  const isElectronic = fam === 'electronic';

  // 1. TIMBRE (electrónica/urban no deben tener banco acústico de primaryBank)
  if (isElectronic || fam === 'urban') {
    const pb = id.primaryBank;
    if (pb && ACOUSTIC_BANK.test(String(pb)) && HIBRIDOS_DECLARADOS.has(g)) dims.timbre = ['ok', `híbrido declarado: ${pb}`];
    else if (pb && ACOUSTIC_BANK.test(String(pb))) dims.timbre = ['fail', `primaryBank acústico: ${pb}`];
    else dims.timbre = ['ok', pb ? `bank:${pb}` : `synth:${id.fallbackPreset || '?'}`];
  } else dims.timbre = ['skip', '—'];

  // 2. CARÁCTER DE BAJO (¿tiene perfil propio o cae a 'mixed'?)
  if (VOICE[g]) dims.bassChar = ['ok', `decay:${VOICE[g].bassDecayMul} wave:${VOICE[g].bassWave}`];
  else dims.bassChar = [fam === 'world' ? 'skip' : 'warn', 'cae a perfil genérico (mixed)'];

  // 3. PATRÓN DE BAJO (rolling en familias hipnóticas)
  const pat = PATTERNS[g] || {};
  const bd = bassDensity(pat.bass);
  if (isElectronic && !pat.bass) dims.bassPat = ['warn', 'sin patrón de bajo propio'];
  else if (ROLLING.has(g) && bd < 6) dims.bassPat = ['warn', `densidad baja (${bd}/16) para rolling`];
  else if (!pat.bass) dims.bassPat = ['skip', '—'];
  else dims.bassPat = ['ok', `${bd}/16 hits`];

  // 4. KICK 4/4 (solo géneros four-on-floor; dnb/dubstep/breakbeat NO lo son)
  if (FOUR_ON_FLOOR.has(g)) dims.kick = isFourOnFloor(pat.kick) ? ['ok', '4-on-floor'] : ['warn', 'kick NO 4/4'];
  else dims.kick = ['skip', '—'];

  // 5. SIDECHAIN (electrónica)
  if (isElectronic) {
    const e = edmProfile(g);
    dims.sidechain = (e && e.sidechain) ? ['ok', `amt:${e.sidechain.amount}`] : ['warn', 'sin perfil EDM/sidechain'];
  } else dims.sidechain = ['skip', '—'];

  // 6. MASTERING
  dims.master = MASTERING[g] ? ['ok', 'perfil propio'] : ['warn', 'sin perfil de mastering'];

  // 7. GENERADOR MELÓDICO (routing) + chaos-risk
  const mg = melodyGen(g);
  if (HYPNOTIC.has(g) && mg === 'ngram') dims.melodyGen = ['fail', 'n-gram en género hipnótico (riesgo de caos)'];
  else dims.melodyGen = ['ok', mg];

  // 8. SONDA DE GENERACIÓN (electrónica procedural)
  const gen = probeGeneration(g);
  if (gen && !gen.error) {
    const issues = [];
    if (gen.maxNotes > 40) issues.push(`frases largas (max ${gen.maxNotes})`);
    if (gen.spanOct > 2.5) issues.push(`rango ${gen.spanOct}oct (saltos)`);
    // LOS HIPNÓTICOS REPITEN A PROPÓSITO. En techno/minimal/hardtechno/gabber/dark/industrial
    // el motor LOOPEA el riff (esGeneroRiffHipnotico en electronic-melody.js; industrial hasta
    // declara `repite: 0.42`), así que medirlos con la vara de "poca variedad" los dejaba en
    // WARN PERMANENTE, por construcción: no podían salir nunca. Esta rúbrica ya definía el
    // conjunto HYPNOTIC arriba y no lo consultaba aquí. Avisar de algo que es la firma del
    // género entrena a ignorar el validador, que es peor que no tenerlo.
    const repiteAProposito = HYPNOTIC.has(g);
    if (gen.repRatio > 0.4 && !repiteAProposito) issues.push(`repetición ${gen.repRatio}`);
    if (gen.distinct < 4 && !repiteAProposito) issues.push(`solo ${gen.distinct} notas distintas`);
    dims.genOutput = [issues.length ? 'warn' : 'ok', issues.length ? issues.join('; ') : `avg ${gen.avgNotes}n, ${gen.spanOct}oct, ${gen.distinct} distintas`];
  } else dims.genOutput = ['skip', gen && gen.error ? `err: ${gen.error}` : 'no procedural/no cargable'];

  const statuses = Object.values(dims).map((d) => d[0]);
  const overall = statuses.includes('fail') ? 'fail' : statuses.includes('warn') ? 'warn' : 'ok';
  return { genre: g, family: fam, overall, dims };
}

const results = genres.map(evalGenre);
const ICON = { ok: '✓', warn: '⚠', fail: '✗', skip: '·' };

if (ONLY) {
  const r = results[0];
  console.log(`\n[genre-quality] ${r.genre}  (familia: ${r.family})  →  ${r.overall.toUpperCase()}\n`);
  for (const [dim, [st, msg]] of Object.entries(r.dims)) {
    console.log(`  ${ICON[st]} ${dim.padEnd(11)} ${msg}`);
  }
  console.log('');
} else {
  const DIMS = ['timbre', 'bassChar', 'bassPat', 'kick', 'sidechain', 'master', 'melodyGen', 'genOutput'];
  console.log('\n[genre-quality] Matriz de calidad por género  (✓ ok  ⚠ warn  ✗ fail  · n/a)\n');
  console.log('  ' + 'género'.padEnd(13) + 'fam'.padEnd(6) + ' ' + DIMS.map((d) => d.slice(0, 4)).join('  ') + '   overall');
  for (const r of results) {
    const row = DIMS.map((d) => ' ' + (ICON[r.dims[d] ? r.dims[d][0] : 'skip']) + '  ').join('');
    console.log('  ' + r.genre.padEnd(13) + r.family.slice(0, 4).padEnd(6) + ' ' + row + '   ' + ICON[r.overall] + ' ' + r.overall);
  }
  const fails = results.filter((r) => r.overall === 'fail');
  const warns = results.filter((r) => r.overall === 'warn');
  console.log(`\n  FAIL (${fails.length}): ${fails.map((r) => r.genre).join(', ') || '—'}`);
  console.log(`  WARN (${warns.length}): ${warns.map((r) => r.genre).join(', ') || '—'}`);
  console.log(`\n  Detalle de un género:  node scripts/eval/genre-quality.js <genero>\n`);
  console.log(`  Módulos cargados: ${Object.entries(loaded).filter(([, v]) => v).length}/${Object.keys(loaded).length}` +
    (Object.entries(loaded).filter(([, v]) => !v).map(([k]) => ' · FALLÓ ' + k.split('/').pop()).join('') || ''));
  if (fails.length) process.exitCode = 1;
}

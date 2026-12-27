#!/usr/bin/env node
/**
 * Static audit for real-instrument routes.
 *
 * It checks the layer that "instrument-firing" does not cover: whether genres
 * that need acoustic identity resolve to real banks, whether those banks have a
 * usable sampled range, and whether the playback code contains the safeguards
 * that keep wind/brass from falling back to synth or sounding over-processed.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
let passed = 0;
let warnings = 0;
let failed = 0;
const failures = [];
const warns = [];

function ok(cond, label, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    const msg = detail ? `${label}: ${detail}` : label;
    failures.push(msg);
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
    warns.push(msg);
    console.log(`  ⚠ ${msg}`);
  }
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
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
  sandbox.document = { getElementById: () => null, createElement: () => ({ style: {} }), addEventListener: () => {} };
  [
    'src/config/instruments-real.js',
    'src/config/auto-composer-advanced.js',
    'src/autocomposer/genre-track-instrument-map.js',
  ].forEach((rel) => {
    vm.runInNewContext(read(rel), sandbox, { filename: rel });
  });
  return sandbox.window;
}

function extractZones(manifest) {
  const zones = manifest.files || manifest.zones || manifest.samples || manifest.regions || [];
  return Array.isArray(zones) ? zones : Object.values(zones || {});
}

function midiOf(zone) {
  return Number(zone.midi ?? zone.rootMidi ?? zone.note ?? zone.key);
}

let __clampsCache = null;
function leerClampDelBanco(bankKey) {
  if (!__clampsCache) {
    __clampsCache = {};
    try {
      const txt = read('src/instruments/sampler-banks.js');
      const re = /"?([\w-]+)"?:\s*\{[^}]*?midiMin:\s*(\d+)[^}]*?midiMax:\s*(\d+)/g;
      let m;
      while ((m = re.exec(txt)) !== null) {
        __clampsCache[m[1]] = { min: Number(m[2]), max: Number(m[3]) };
      }
    } catch (_e) { /* sin clamps: se mide el declarado, como antes */ }
  }
  return __clampsCache[bankKey] || null;
}

function midiHighOf(zone) {
  const midi = midiOf(zone);
  return Number(zone.midiHigh ?? zone.high ?? zone.highMidi ?? midi);
}

function bankStats(bankKey, banks) {
  const spec = banks[bankKey];
  if (!spec || !spec.manifestUrl) return null;
  const manifestPath = path.join(ROOT, spec.manifestUrl);
  if (!fs.existsSync(manifestPath)) return null;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const zones = extractZones(manifest);
  const midis = zones.map(midiOf).filter(Number.isFinite);
  const highs = zones.map(midiHighOf).filter(Number.isFinite);
  const lows = zones.map((z) => Number(z.midiLow ?? z.low ?? midiOf(z))).filter(Number.isFinite);
  const velocityLayers = zones.some((z) => Number(z.velHigh || 127) < 127 || Number(z.velLow || 1) > 1)
    || manifest.velocityLayers === true;
  // EL SPAN QUE SE TOCA, NO EL DECLARADO (2026-08-25). La última zona de casi todos los
  // bancos declara midiHigh hasta el techo MIDI (96, 108, 127) como red defensiva, y
  // medirla tal cual daba avisos de 16-23 semitonos en ney, oud y qanun — bancos con zonas
  // cada 2-3 st. El clamp por banco (sampler-banks: midiMin/midiMax) impide que esas notas
  // se pidan, y `npm run check:clamp` ya certifica que ningún clamp se sale de sus
  // muestras. Se recorta el span al clamp: así el aviso vuelve a significar "aquí se oye
  // el estiramiento" en vez de "aquí hay una declaración amplia".
  const clamp = leerClampDelBanco(bankKey);
  const maxZoneSpan = zones.reduce((max, z) => {
    let lo = Number(z.midiLow ?? z.low ?? midiOf(z));
    let hi = Number(z.midiHigh ?? z.high ?? z.highMidi ?? midiOf(z));
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return max;
    if (clamp) {
      lo = Math.max(lo, clamp.min);
      hi = Math.min(hi, clamp.max);
      if (hi < lo) return max;   // la zona queda entera fuera del registro tocable
    }
    return Math.max(max, hi - lo + 1);
  }, 0);
  return {
    zones: zones.length,
    low: lows.length ? Math.min(...lows) : null,
    high: highs.length ? Math.max(...highs) : null,
    roots: midis.length ? new Set(midis).size : 0,
    maxZoneSpan,
    velocityLayers,
  };
}

// Presets de MODELO FÍSICO (cuerda pulsada por síntesis, no muestreada): son instrumentos
// legítimos de una paleta aunque no tengan banco de samples ni preset sintético clásico.
const presetsDeModeloFisico = (() => {
  const conjunto = new Set();
  try {
    const fuente = fs.readFileSync(path.join(ROOT, 'src', 'audio', 'cuerda-fisica.js'), 'utf8');
    for (const m of fuente.matchAll(/'([a-z0-9-]+)':\s*\{\s*motor:/g)) conjunto.add(m[1]);
  } catch (e) { /* si no se puede leer, la lista queda vacía y el check se comporta como antes */ }
  return conjunto;
})();

function extractLeadPalette() {
  // La tabla se mudó a recetas-y-paletas-data.js; leyendo el archivo viejo la paleta salía VACÍA y las cuatro
  // comprobaciones de «identidad acústica» llevaban en rojo sin mirar nada (12-07).
  const txt = read('src/autocomposer/recetas-y-paletas-data.js');
  const block = txt.match(/GENRE_LEAD_PALETTE\s*=\s*\{([\s\S]*?)\n\s*\};/);
  const out = {};
  if (!block) return out;
  const re = /^\s*([a-z0-9_]+)\s*:\s*\[([^\]]*)\]/gim;
  let match;
  while ((match = re.exec(block[1]))) {
    out[match[1]] = match[2].split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  }
  return out;
}

function extractAllGenres() {
  const txt = read('src/core/auto-composer-config.js');
  const match = txt.match(/AUTO_COMPOSER_ALL_GENRES\s*=\s*\[([\s\S]*?)\];/);
  if (!match) return [];
  // SIN COMENTARIOS (2026-08-25): la lista lleva comentarios que CITAN al usuario entre
  // comillas, y el barrido de strings los tomaba por nombres de género. El auditor
  // reclamaba familia para «haz que aparezca palimpsesto hard para poder seleccionar en el
  // autodj» — una frase, no un género. Un falso positivo así gasta el crédito del auditor:
  // quien lo lee aprende a ignorar la línea de "géneros sin familia", y ahí iban dos
  // géneros de verdad (acustico y palimpsesto-hard).
  const sinComentarios = match[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  return [...sinComentarios.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

function extractValidPresets() {
  const txt = read('app.js');
  const match = txt.match(/VALID_INSTRUMENT_PRESETS\s*=\s*\[([^\]]*)\]/);
  if (!match) return new Set();
  return new Set(match[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean));
}

const ALIAS_CON_BANCO = { choir: 'violin' };
function classifyInstrument(name, banks, validPresets) {
  const key = String(name ?? '').trim();
  if (!key || key === 'null' || key === 'none' || key === 'mic-sample') return 'skip';
  if (/^(808|sub|wobble|subbass|808bass)$/.test(key)) return 'engine';
  if (banks[key]) return 'bank';
  if (validPresets.has(key)) return 'preset';
  // Alias con banco (12-07): «choir» suena con el banco de violín (normalizers.js); el motor lo resuelve y el auditor no.
  if (ALIAS_CON_BANCO[key] && banks[ALIAS_CON_BANCO[key]]) return 'bank';
  return 'unknown';
}

function runBankAudit(W) {
  console.log('\n[real bank quality]');
  const banks = W.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  const required = {
    trumpet: { minZones: 8, minLow: 53, minHigh: 72, maxZoneSpan: 7 },
    'trumpet-stac': { minZones: 8, minLow: 53, minHigh: 72, maxZoneSpan: 7 },
    // sax 2026-07-09: tenor 1-capa (44-88) → ALTO Philharmonia 3 capas (50-91; respaldo
    // en sax-tenor-manifest.json). Lo grave <50 lo pliega el registro del motor.
    sax: { minZones: 12, minLow: 50, minHigh: 72, maxZoneSpan: 4 },
    trombone: { minZones: 8, minLow: 41, minHigh: 55, maxZoneSpan: 6 },
    clarinet: { minZones: 8, minLow: 50, minHigh: 74, maxZoneSpan: 6 },
    'transverse-flute': { minZones: 8, minLow: 60, minHigh: 84, maxZoneSpan: 7 },
    // NEY 71-90 y no 52-84 (2026-08-25): el 52 pedía a una flauta de caña un registro que
    // no es suyo, y contradecía una decisión MEDIDA (commit 3ea25c2d, 08-08): su primera
    // muestra real es la 71 y por debajo se pliega la octava — eso bajó su estirón de 1,12
    // a 0,67 st en asiandub. El manifest sí lista zonas 62/65/68, pero son DERIVADAS
    // (rubberband desde la 71); ampliar la ventana hasta ahí es una decisión de OÍDO
    // —¿nota correcta con timbre derivado, o salto de octava?— y no la toma un validador.
    ney: { minZones: 8, minLow: 71, minHigh: 84, maxZoneSpan: 12 },
    oud: { minZones: 8, minLow: 48, minHigh: 68, maxZoneSpan: 8 },   // techo 72 → 68 (12-07): el banco recortado por cupo (11-14) acaba en el Sol#4
    // qanun: expectativa alineada con el banco REAL post-corrección de octavas
    // (98dcf4b, validada a oído): las muestras cubren 70-90; el registro 60-69 se
    // sirve por pitch-shift hacia abajo (perfil midiMin 60 en sampler-banks). La
    // expectativa vieja (minLow 60) validaba el etiquetado ERRÓNEO pre-corrección.
    // Si algún día se añaden muestras graves reales, volver a bajar minLow.
    qanun: { minZones: 8, minLow: 70, minHigh: 84, maxZoneSpan: 8 },
    'upright-bass': { minZones: 8, minLow: 28, minHigh: 52, maxZoneSpan: 8 },
  };
  for (const [bank, req] of Object.entries(required)) {
    const stats = bankStats(bank, banks);
    ok(Boolean(stats), `${bank} manifest is present`);
    if (!stats) continue;
    ok(stats.zones >= req.minZones, `${bank} has enough sample zones`, `${stats.zones}/${req.minZones}`);
    ok(stats.low <= req.minLow && stats.high >= req.minHigh, `${bank} covers expected register`, `${stats.low}-${stats.high}, expected at least ${req.minLow}-${req.minHigh}`);
    warn(stats.maxZoneSpan <= req.maxZoneSpan, `${bank} avoids excessive pitch-stretch`, `max zone span ${stats.maxZoneSpan}`);
    if (/^(trumpet|sax|trombone|clarinet|transverse-flute|ney)$/.test(bank)) {
      warn(stats.velocityLayers, `${bank} has velocity layers`, 'single dynamic layer limits realism; playback must compensate');
    }
  }
}

function runGenreRouteAudit(W) {
  console.log('\n[genre instrument routes]');
  const banks = W.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  const get = W.getGenreTrackInstrument;
  ok(typeof get === 'function', 'getGenreTrackInstrument is available');
  if (typeof get !== 'function') return;
  const requiredRoutes = [
    ['jazz', 'guitar_lead', ['sax']],
    // TROMPETA además del sax (2026-08-25): esta regla se escribió antes de la decisión
    // del 08-10 —"jazz declaraba `sax` en lead, brass Y guitar_lead; con la trompeta el
    // combo tiene los dos vientos del hard bop, que exponen el tema juntos"—, así que el
    // auditor llevaba desde entonces suspendiendo al catálogo por hacerle caso al oído.
    ['jazz', 'brass', ['trumpet', 'sax']],
    ['jazz', 'bass', ['upright-bass']],
    ['salsa', 'guitar_lead', ['trumpet']],
    ['salsa', 'brass', ['trombone']],
    ['latin', 'guitar_lead', ['trumpet']],
    ['latin', 'brass', ['sax']],
    ['soul', 'guitar_lead', ['sax']],
    ['soul', 'brass', ['trombone']],
    ['ska', 'keys', ['trumpet', 'trombone']],
    ['ska', 'bass', ['bass-electric']],
    ['reggae', 'keys', ['trumpet', 'trombone']],
    ['arabic', 'lead', ['oud']],
    ['arabic', 'ney', ['ney']],
    ['arabic', 'strings', ['violin', 'strings-ensemble']],
    ['arabic', 'pad', ['accordion']],
    ['arabic', 'bass', ['upright-bass', 'bass-electric']],
    ['bossanova', 'guitar_lead', ['sax']],
    ['bossanova', 'keys', ['piano-acoustic']],
  ];
  for (const [genre, track, allowed] of requiredRoutes) {
    const actual = get(genre, track);
    ok(allowed.includes(actual), `${genre}.${track} resolves to idiomatic real bank`, `${actual || 'null'} not in ${allowed.join('|')}`);
    ok(Boolean(banks[actual]), `${genre}.${track} bank is real sampler`, actual || 'null');
  }
  const palette = extractLeadPalette();
  const paletteReq = {
    jazz: ['trumpet', 'sax', 'clarinet', 'transverse-flute'],
    arabic: ['oud', 'ney', 'bagpipe', 'violin', 'accordion', 'qanun'],
    salsa: ['trumpet', 'sax'],
    bossanova: ['guitar-spanish', 'transverse-flute', 'sax'],
  };
  for (const [genre, expectedAny] of Object.entries(paletteReq)) {
    const p = palette[genre] || [];
    ok(expectedAny.some((bank) => p.includes(bank)), `${genre} lead palette includes acoustic identity`, p.join(', '));
    // Un instrumento puede llegar por TRES rutas, no dos: banco de sampler, preset sintético
    // de la lista blanca, o MODELO FÍSICO (src/audio/cuerda-fisica.js). La tercera faltaba
    // aquí, así que `cuerda-oud` —el laúd por modelo físico de la paleta árabe— se acusaba de
    // banco desconocido llevando meses funcionando. Los presets físicos se leen del archivo en
    // vez de copiarlos, para que añadir uno nuevo no vuelva a dar un fallo fantasma.
    const unknown = p.filter((bank) => banks[bank]
      || /^(lead|pad|pluck|bell|organ|fm|rhodes|piano-acoustic)$/.test(bank)
      || presetsDeModeloFisico.has(bank) ? false : true);
    ok(unknown.length === 0, `${genre} lead palette has no unknown banks`, unknown.join(', '));
  }
}

function runAllGenreCoverageAudit(W) {
  console.log('\n[all genre coverage]');
  const banks = W.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  const identity = W.AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY || {};
  const genreBanks = W.AUTO_COMPOSER_GENRE_BANKS || {};
  const trackMap = W.GENRE_TRACK_INSTRUMENTS || {};
  const get = W.getGenreTrackInstrument;
  const palette = extractLeadPalette();
  const validPresets = extractValidPresets();
  const allGenres = extractAllGenres();
  ok(allGenres.length >= 45, 'AUTO_COMPOSER_ALL_GENRES parsed', `${allGenres.length} genres`);

  const families = {
    // country con la banda de guitarra (2026-09-15): se quedó sin familia desde que se añadió y
    // por tanto NADIE lo auditaba — justo el género al que se le había quedado el fiddle mudo.
    // Su identidad es de banda acústica (guitarra, fiddle, steel, banjo), el mismo contrato que
    // blues, que ya estaba aquí.
    guitarBand: new Set(['rock', 'hardrock', 'punk', 'metal', 'grunge', 'funkrock', 'blues', 'pop', 'country']),
    // gospel y rnb (2026-09-15): tampoco tenían familia. Van con soul, que es su vecino directo
    // — órgano, piano y voz sobre sección rítmica: identidad acústica real, no synth.
    grooveBand: new Set(['reggae', 'ska', 'jazz', 'funk', 'soul', 'salsa', 'latin', 'bossanova', 'raggamuffin', 'gospel', 'rnb', 'disco']),
    // 'dark' es electrónico por diseño (GENRE_BANKS vacío a propósito, _base:'electronic',
    // presets darkpad/infernalbass/reese) → va con los synth, no en chill (que exige banco acústico).
    electronicSynth: new Set(['techno', 'hardtechno', 'trance', 'goa', 'psytrance', 'industrial', 'synthwave', 'edm', 'dark']),
    electronicHybrid: new Set(['house', 'deephouse', 'techhouse', 'minimal', 'acid', 'gabber', 'hardcore', 'drumandbass', 'breakbeat', 'dubstep', 'jungle']),
    urban: new Set(['trap', 'drill', 'hiphop', 'reggaeton', 'afrobeats']),
    // fusion (2026-08-25): banda electro-funk — instrumentos reales (metales/clavinet/
    // guitarra) sobre kit 909, el mismo híbrido que balkanbeats/asiandub. grooveBand le
    // exige identidad acústica real, que es justo su contrato.
    grooveBandElectronic: new Set(['fusion']),
    chill: new Set(['lofi', 'ambient', 'chillout', 'newage', 'ingravidez', 'sueno']),
    // 'nativeamerican' es étnico (flauta pentatónica + tambor de marco + drone) → familia world.
    // 'celtic', 'balkan', 'balkanbeats', 'asiandub' y 'gypsyswing' también exigen identidad acústica/folk.
    // 'acustico' entra en world y no en chill: su identidad ES el banco acústico (guitarra
    // y contrabajo), que es justo lo que esta familia exige — chill agrupa atmosféricos.
    world: new Set(['arabic', 'indian', 'world', 'nativeamerican', 'celtic', 'medieval', 'balkan', 'balkanbeats', 'asiandub', 'gypsyswing', 'flamenco', 'palimpsesto', 'acustico']),
    orchestral: new Set(['classical', 'orchestral', 'cinematic']),
    meta: new Set(['mixed']),
    // Géneros VIRTUALES: reescriben a otro en runtime (orbita→ingravidez) y su timbre
    // real lo deciden consumidores puntuales (leadPool orbita-* 100% synth,
    // ORBITA_TRACK_INSTRUMENTS), NO la config estática que heredan. No se les exige
    // identidad acústica (su lead es synth) ni se les prohíbe (heredan la de ingravidez).
    // sueno queda en chill: SU lead SÍ es acústico (cello/flauta/arpa del modo dormir).
    // palimpsesto-hard: mismo caso que orbita — el setter lo reescribe a `palimpsesto` y
    // enciende autoComposerPalimpsestoDuro, así que no tiene config estática propia y no
    // se le puede exigir identidad acústica: la suya es la del base.
    // taller y asia (12-07): tampoco tienen instrumentos propios en la config estática. El taller suena DENTRO de otro
    // género (su alma) y asia se reescribe a world en el mapa de pistas; sus timbres los ponen las caras.
    virtual: new Set(['orbita', 'palimpsesto-hard', 'taller', 'asia']),
  };
  const covered = new Set(Object.values(families).flatMap((set) => [...set]));
  const uncovered = allGenres.filter((g) => !covered.has(g));
  ok(uncovered.length === 0, 'every genre is assigned to an instrument audit family', uncovered.join(', '));

  for (const genre of allGenres) {
    const refs = new Map();
    const add = (name, src) => {
      if (name !== null && name !== undefined && !refs.has(String(name))) refs.set(String(name), src);
    };
    const id = identity[genre] || {};
    add(id.primaryBank, 'identity.primaryBank');
    add(id.fallbackPreset, 'identity.fallbackPreset');
    (id.altPresets || []).forEach((p) => add(p, 'identity.altPresets'));
    (genreBanks[genre] || []).forEach((b) => add(b, 'GENRE_BANKS'));
    (palette[genre] || []).forEach((b) => add(b, 'leadPalette'));
    Object.entries(trackMap[genre] || {}).forEach(([track, inst]) => add(inst, `track:${track}`));

    const unknown = [];
    let realBankCount = 0;
    let presetCount = 0;
    for (const [name, src] of refs) {
      const cls = classifyInstrument(name, banks, validPresets);
      if (cls === 'bank') realBankCount += 1;
      if (cls === 'preset') presetCount += 1;
      if (cls === 'unknown') unknown.push(`${name} (${src})`);
    }
    ok(unknown.length === 0, `${genre} instrument refs resolve`, unknown.join(', '));

    if (families.electronicSynth.has(genre)) {
      const primary = id.primaryBank;
      warn(!primary || !banks[primary], `${genre} does not force acoustic primary bank`, `primaryBank=${primary}`);
      ok((genreBanks[genre] || []).every((b) => !/(violin|cello|flute|trumpet|sax|clarinet|accordion|harp|guitar)/.test(String(b))),
        `${genre} genre bank pool avoids acoustic lead takeover`, (genreBanks[genre] || []).join(', '));
    } else if (families.virtual.has(genre)) {
      // Virtual: NO tiene config estática propia — reescribe a su género BASE en runtime
      // (orbita→ingravidez) y su lead lo fija leadPool orbita-* (presets synth siderales,
      // en get-config.js). Basta con que las refs que SÍ tenga resuelvan (verificado
      // arriba). La ruta tocable es la del base, comprobada en la familia del base.
      ok(unknown.length === 0, `${genre} (virtual) refs resolve; playable via runtime base genre`);
    } else if (families.electronicHybrid.has(genre) || families.urban.has(genre) || families.meta.has(genre)) {
      ok(realBankCount + presetCount > 0, `${genre} has at least one playable instrument route`);
    } else {
      ok(realBankCount > 0, `${genre} has real-bank acoustic identity`);
    }
  }
}

function runPlaybackSourceAudit() {
  console.log('\n[playback safeguards]');
  // El nivel por banco (isLoudWindBrass) se sacó a nivel-del-banco.js: se leen los dos (12-07).
  const trigger = read('src/instruments/trigger-one-shot.js') + read('src/instruments/nivel-del-banco.js');
  ok(trigger.includes('requestSpecificRealBankPreload'), 'specific real bank preload path exists');
  ok(trigger.includes('getCachedBankSampleMap(activeRealBank)'), 'requested bank can play from cache without global-bank substitution');
  ok(trigger.includes("sampleBankLower === 'trumpet'") && trigger.includes("getCachedBankSampleMap('trumpet-stac')"), 'short trumpet notes use staccato bank when available');
  ok(trigger.includes('rootMidi = Number.isFinite(zone.midi)'), 'sample playback uses native zone rootMidi');
  // GESTOS DE ALIENTO (07-28). Antes esto exigía el literal "activeGenreLower === 'jazz'",
  // que ataba el guardián a una implementación que solo cubría la trompeta EN JAZZ y dejaba
  // fuera al sax — el instrumento del que se quejó el usuario. Ahora se comprueba el contrato
  // real y más fuerte: el scoop existe, cubre los bancos de aliento (sax incluido) y hay
  // caída de cierre. Si alguien vuelve a estrechar el gate, esto lo caza.
  ok(trigger.includes('scoopCents') && trigger.includes('gestosDeAliento'),
    'wind/brass entries have breath scoop gesture');
  ok(/esBancoDeAliento\s*=\s*\/\([^/]*sax/.test(trigger),
    'breath gestures cover sax, not just trumpet');
  ok(trigger.includes('entradaDeFrase') && trigger.includes('caidaCents'),
    'breath gestures are phrase-scoped (scoop on entry, fall on release)');
  // LIGADO DE VIENTO (07-31): dentro de frase, las notas contiguas entran por el
  // cuerpo del sample (sin re-atacar la lengua grabada) y la nota repetida se
  // re-articula siempre. Si el salto de offset o el guard del midi desaparecen,
  // los pasajes vuelven al "ta-ta-ta" de sampler.
  ok(trigger.includes('ligadoDeViento') && trigger.includes('saltoLigado')
    && trigger.includes('midiAnteriorDelBanco !== midi'),
    'contiguous in-phrase wind notes slur (attack-skip) and repeated notes re-articulate');
  ok(trigger.includes('breathyWindBank') && trigger.includes('brassBank'), 'wind/brass vibrato branches exist');
  ok(trigger.includes('isLoudWindBrass') && trigger.includes('isLoudWindBrass ? 1.25'), 'loud wind/brass avoids excessive real-bank makeup');
  ok(trigger.includes('isRealTrumpetSample') && trigger.includes('!isRealTrumpetSample') && trigger.includes('useBrassSaturation'), 'real trumpet path avoids synthetic brass saturation');
  ok(trigger.includes('__voiceTrace') && trigger.includes("ruta: 'sample'") && trigger.includes("ruta: 'SYNTH'"), 'voice trace can distinguish sample vs synth route');
}

function main() {
  console.log('=== instrument-realism-audit ===');
  const W = loadSandbox();
  runBankAudit(W);
  runGenreRouteAudit(W);
  runAllGenreCoverageAudit(W);
  runPlaybackSourceAudit();
  console.log('\n=== RESUMEN ===');
  console.log(`  Pasaron:  ${passed}`);
  console.log(`  Warnings: ${warnings}`);
  console.log(`  Fallos:   ${failed}`);
  if (warns.length) console.log(warns.map((msg) => `  ⚠ ${msg}`).join('\n'));
  if (failures.length) {
    console.error(failures.map((msg) => `  ✗ ${msg}`).join('\n'));
    process.exit(1);
  }
  console.log('\n✓ PASS');
}

main();

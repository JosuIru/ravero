#!/usr/bin/env node
/**
 * AUDITORÍA DE RIQUEZA POR GÉNERO (read-only, headless).
 *
 * Cruza la matriz declarativa GENRE_EXPECTED_FEATURES (src/config/genre-expected-features.js)
 * — qué DEBE tener cada género — contra lo que realmente ocurre, y emite los tres reportes que
 * faltaban:
 *   1. IMPLEMENTADO-NO-USADO (eclipsado): generador idiomático esperado que NO se dispara, o rol
 *      esperado que sale MUDO en el snapshot.
 *   2. USADO-PERO-REPETIDO: mismo noteHash en un rol > umbral (patrón machacado).
 *   3. USADO-PERO-SOLAPADO: roles compitiendo en la misma posición o saturando una banda de
 *      frecuencia (low/mid/high/transient).
 *
 * DOS MODOS:
 *   - ESTÁTICO (por defecto, sin Chrome): valida que la TABLA no miente — cada signatureGenerator
 *     existe de verdad en el vocabulario de traceComposition de src/, y cada rol esperado lo crea
 *     el blueprint del género (getAutoDjComposerTrackBlueprints). Útil ya, sin snapshot.
 *   - SNAPSHOT (--snapshot a.json [b.json ...]): cruza contra el snapshot REAL que produce
 *     `npm run validate:autodj:browser` (mismo formato: clips/midiClips/__compositionTrace).
 *
 * Uso:
 *   node scripts/eval/genre-richness-audit.js                 # modo estático (valida la tabla)
 *   node scripts/eval/genre-richness-audit.js --snapshot s.json [s2.json ...]
 *   node scripts/eval/genre-richness-audit.js --strict        # exit 1 si hay FAILs (typos de la tabla)
 *
 * Exit 0 (informe). Con --strict, exit 1 si el modo estático encuentra una referencia INVÁLIDA
 * (un signatureGenerator que no existe, o un rol que el blueprint no crea = la tabla está rota).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SRC_DIR = path.join(REPO_ROOT, 'src');
const CONFIG_PATH = path.join(REPO_ROOT, 'src/core/auto-composer-config.js');
const INSTRUMENT_MAP_PATH = path.join(REPO_ROOT, 'src/autocomposer/genre-track-instrument-map.js');
const BLUEPRINTS_PATH = path.join(REPO_ROOT, 'src/autodj/composer-track-blueprints.js');

const GENRE_EXPECTED_FEATURES = require(path.join(REPO_ROOT, 'src/config/genre-expected-features.js'));

// ── Colores mínimos ─────────────────────────────────────────────────────────
const C = { reset: '\x1b[0m', dim: '\x1b[2m', red: '\x1b[31m', grn: '\x1b[32m', yel: '\x1b[33m', cyn: '\x1b[36m', bold: '\x1b[1m' };
const tick = (s) => `${C.grn}✓${C.reset} ${s}`;
const warnMark = (s) => `${C.yel}⚠${C.reset} ${s}`;
const failMark = (s) => `${C.red}✗${C.reset} ${s}`;

let failCount = 0;
let warnCount = 0;

// ── Carga de módulos src/ (mismo patrón que genre-track-assignment-audit.js) ──
function loadSrcModules() {
  const sandbox = {
    window: {},
    console: { log: () => {}, warn: () => {}, error: () => {} },
    state: {},
    DEBUG_LOGGING: false,
  };
  vm.createContext(sandbox);
  for (const filePath of [CONFIG_PATH, INSTRUMENT_MAP_PATH, BLUEPRINTS_PATH]) {
    vm.runInContext(fs.readFileSync(filePath, 'utf8'), sandbox, { filename: path.basename(filePath) });
  }
  return sandbox.window;
}

// ── Vocabulario REAL de generadores: escanea src/ por `generator: "Nombre"` ───
function collectGeneratorVocabulary() {
  const vocab = new Set();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!entry.name.endsWith('.js')) continue;
      const code = fs.readFileSync(full, 'utf8');
      const re = /generator:\s*["']([^"']+)["']/g;
      let m;
      while ((m = re.exec(code)) !== null) vocab.add(m[1]);
    }
  };
  walk(SRC_DIR);
  return vocab;
}

function blueprintRoleIds(window, genre) {
  if (typeof window.getAutoDjComposerTrackBlueprints !== 'function') return null;
  try {
    const tracks = window.getAutoDjComposerTrackBlueprints(genre) || [];
    return new Set(tracks.map((t) => String(t.id || '').toLowerCase()));
  } catch (e) {
    return null;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// MODO ESTÁTICO — ¿miente la tabla?
// ════════════════════════════════════════════════════════════════════════════
function runStaticAudit() {
  console.log(`${C.bold}[genre-richness-audit] modo estático — validando GENRE_EXPECTED_FEATURES${C.reset}\n`);
  const window = loadSrcModules();
  const vocab = collectGeneratorVocabulary();
  const genres = Object.keys(GENRE_EXPECTED_FEATURES);

  console.log(`  ${genres.length} géneros con contrato de identidad; ${vocab.size} generadores en el vocabulario de traces.\n`);

  for (const genre of genres) {
    const spec = GENRE_EXPECTED_FEATURES[genre];
    const blueprintRoles = blueprintRoleIds(window, genre);
    const lines = [];

    // (a) signatureGenerators DEBEN existir en el vocabulario (si no, es un typo = tabla rota)
    for (const gen of spec.signatureGenerators || []) {
      if (vocab.has(gen)) {
        lines.push(tick(`generador "${gen}" existe`));
      } else {
        lines.push(failMark(`generador "${gen}" NO existe en ningún traceComposition de src/ (¿typo?)`));
        failCount += 1;
      }
    }

    // (b) cada rol esperado DEBE crearlo el blueprint del género
    if (blueprintRoles) {
      for (const role of spec.roles || []) {
        if (blueprintRoles.has(String(role).toLowerCase())) {
          lines.push(tick(`rol "${role}" lo crea el blueprint`));
        } else {
          lines.push(failMark(`rol "${role}" NO está en el blueprint de ${genre} [${[...blueprintRoles].join(', ') || '∅'}]`));
          failCount += 1;
        }
      }
    } else {
      lines.push(warnMark(`sin blueprint resoluble para "${genre}" (no se validan roles)`));
      warnCount += 1;
    }

    const bad = lines.some((l) => l.includes('✗'));
    console.log(`${bad ? C.red : C.cyn}● ${genre}${C.reset} ${C.dim}— ${spec.identity}${C.reset}`);
    for (const l of lines) console.log(`    ${l}`);
  }

  // Cobertura: géneros del proyecto SIN contrato de identidad.
  // ANTES era "informativo, no fallo" y por eso esta auditoría IMPRIMÍA el hueco y acto
  // seguido remataba con "0 fail, 0 warn": descubría su propio punto ciego y se aprobaba.
  // Un género sin contrato no es que pase la revisión, es que NADIE LO REVISA — todas las
  // comprobaciones de riqueza se saltan. Ahora cuenta como warn, que es lo que es.
  const allGenres = listAllGenres(window);
  if (allGenres) {
    const sinContrato = allGenres.filter((g) => !GENRE_EXPECTED_FEATURES[g]);
    console.log(`\n  ${C.dim}Cobertura de la tabla: ${genres.length}/${allGenres.length} géneros.${C.reset}`);
    if (sinContrato.length) {
      console.log(`  ${warnMark(`${sinContrato.length} géneros SIN contrato de identidad (pendiente):`)}`);
      console.log(`    ${C.dim}${sinContrato.join(', ')}${C.reset}`);
      console.log(`    ${C.dim}(sin contrato no se les aplica NINGUNA comprobación de riqueza)${C.reset}`);
      warnCount += sinContrato.length;
    }
  }
}

function listAllGenres(window) {
  // intenta varias fuentes habituales sin asumir una sola
  const candidates = [
    window.AUTO_COMPOSER_ALL_GENRES,
    window.AUTO_COMPOSER_GENRES,
    window.AUTO_DJ_GENRES,
    window.AUTODJ_GENRES,
  ];
  for (const c of candidates) {
    if (Array.isArray(c) && c.length) return c.map((g) => String(g).toLowerCase());
  }
  return null;
}

// ════════════════════════════════════════════════════════════════════════════
// MODO SNAPSHOT — cruce contra datos reales
// ════════════════════════════════════════════════════════════════════════════
const BAND_BY_INSTRUMENT = [
  [/kick|808|sub|bass|upright|tuba|rumble|infernalbass|reese|wobble/, 'low'],
  [/guitar|oud|qanun|piano|rhodes|organ|accordion|cello|violin|brass|sax|trumpet|trombone|clarinet|ney|flute|harp|kalimba|vibraphone|xylophone|marimba|dantranh/, 'mid'],
  [/hihat|hat|shaker|cymbal|ride|crash|bell|glass|pluck|supersaw|lead|acid|stab|arp|pad|darkpad|fm/, 'high'],
  [/snare|clap|rim|darbuka|conga|bongo|djembe|perc|metal/, 'transient'],
];
const BAND_LIMIT = { low: 4, mid: 8, high: 6, transient: 5 };

// Suelo de patrones ÚNICOS por debajo del cual una pista se considera "loop sin variación".
// La métrica buena NO es "cuántas veces se repite un hash" (la electrónica es música de loop:
// una frase de 4-8 compases repite mucho y es IDIOMÁTICA), sino "cuántos patrones distintos
// hay". Estático real = 1 patrón. Frase = 4+. El suelo depende de familia Y rol: los drones
// (tampura árabe, pad ambient, bordón) repiten a propósito → suelo 0 (no se marcan nunca);
// el bajo/lead de banda/electrónica SÍ deben variar. Devuelve el nº máx de únicos que marca.
function loopUniqueFloor(track, family) {
  const t = String(track).toLowerCase();
  if (/pad|string|drone|chord/.test(t)) return 0;                 // sostenidos: repetir es idiomático
  if (family === 'atmos' || family === 'downtempo') return 0;     // textura: la repetición ES el género
  if (family === 'world') return /bass/.test(t) ? 0 : 1;          // drone de bajo étnico OK; melódico flag si ≤1
  if (family === 'electronic' || family === 'urban') return 1;    // frase-loop (≥2 únicos) OK; ≤1 = estático
  return 2;                                                       // band/latin/orchestral: melódico flag si ≤2
}

function classifyBand(haystack) {
  const h = String(haystack || '').toLowerCase();
  const found = BAND_BY_INSTRUMENT.find(([re]) => re.test(h));
  return found ? found[1] : 'mid';
}

function normalizeRole(role, trackId) {
  const raw = String(role || '').toLowerCase();
  const track = String(trackId || '').toLowerCase();
  if (raw && raw !== 'pattern' && raw !== 'melodic' && raw !== 'rhythm') return raw;
  if (/bass|sub|808/.test(track)) return 'bass';
  if (/arp/.test(track)) return 'arp';
  if (/stab/.test(track)) return 'stab';
  if (/pad|string|choir|drone/.test(track)) return 'pad';
  if (/key|piano|rhodes|organ|chord/.test(track)) return 'chords';
  if (/lead|solo|melody|ney|sax|trumpet|brass/.test(track)) return 'lead';
  return raw || 'melodic';
}

const isDrumTrack = (id) => /(kick|snare|hat|clap|perc|drum|tom|ride|crash|cymbal)/.test(String(id));

// Analiza UN snapshot y devuelve un resumen estructurado (NO imprime). La repetición y el
// solapamiento son propiedades POR CANCIÓN (un loop dentro de un mismo tema); el agregador
// las combina luego "en N/M canciones". Eclipsado/densidad se juzgan tras unir todas.
function analyzeSnapshot(snapshotPath) {
  const raw = JSON.parse(fs.readFileSync(path.resolve(snapshotPath), 'utf8'));
  const genre = String(raw.auditGenre || raw.state?.autoComposerGenre || '').toLowerCase();
  // OJO: algunos snapshots traen `clips: []` (vacío) y los clips REALES en
  // `arrangementState.clips`. Un `Array.isArray(raw.clips)` se quedaba con el [] vacío y
  // reportaba TODO mudo (falsos "eclipsados"). Prefiere el array NO vacío.
  const arrClips = (raw.arrangementState && Array.isArray(raw.arrangementState.clips)) ? raw.arrangementState.clips : [];
  const clips = (Array.isArray(raw.clips) && raw.clips.length) ? raw.clips : arrClips;
  const midiClips = raw.midiClips || raw.midi || {};
  const managed = clips.filter((c) => c && c.__autoDjManaged);

  const generators = new Map();      // generador → count
  const trackEvents = new Map();     // trackId → note events
  const trackClips = new Map();      // trackId → nº clips
  const byHash = new Map();          // trackId:hash → count
  const hashEntries = new Map();
  const trackHashes = new Map();     // trackId → Set(hash) — nº de patrones ÚNICOS
  const trackNoteClips = new Map();  // trackId → nº de clips CON notas
  const byPositionTrack = new Map(); // startBar:trackId → count
  const bandTracks = new Map();      // banda → Set(trackId)
  let spanBars = 0;

  for (const clip of managed) {
    const midi = midiClips[clip.midiClipId] || null;
    const notes = Array.isArray(midi?.notes) ? midi.notes : [];
    const trace = midi?.__compositionTrace || clip.__compositionTrace || null;
    const trackKey = String(clip.trackId || '').toLowerCase();
    const role = normalizeRole(trace?.role, clip.trackId); // solo para clasificar banda
    const generator = String(trace?.generator || 'unknown');
    const startBar = Math.round(Number(clip.startBar) || 0);
    spanBars = Math.max(spanBars, startBar + (Number(clip.durationBars) || 0));

    generators.set(generator, (generators.get(generator) || 0) + 1);
    trackClips.set(trackKey, (trackClips.get(trackKey) || 0) + 1);
    trackEvents.set(trackKey, (trackEvents.get(trackKey) || 0) + notes.length);

    const band = classifyBand(`${trackKey} ${role} ${generator}`);
    if (!bandTracks.has(band)) bandTracks.set(band, new Set());
    bandTracks.get(band).add(trackKey);

    const posKey = `${startBar}:${trackKey}`;
    byPositionTrack.set(posKey, (byPositionTrack.get(posKey) || 0) + 1);

    if (notes.length > 0) {
      const hash = trace?.noteHash || `n${notes.length}`;
      const hashKey = `${trackKey}:${hash}`;
      byHash.set(hashKey, (byHash.get(hashKey) || 0) + 1);
      if (!hashEntries.has(hashKey)) hashEntries.set(hashKey, []);
      hashEntries.get(hashKey).push(startBar);
      if (!trackHashes.has(trackKey)) trackHashes.set(trackKey, new Set());
      trackHashes.get(trackKey).add(hash);
      trackNoteClips.set(trackKey, (trackNoteClips.get(trackKey) || 0) + 1);
    }
  }

  const scale = spanBars > 0 ? 64 / spanBars : 1;
  // densidad/64 por pista melódica
  const density = new Map();
  for (const [t, ev] of trackEvents.entries()) if (!isDrumTrack(t)) density.set(t, Math.round(ev * scale));
  // loops dentro de ESTA canción: pista con ≥4 clips pero MUY POCOS patrones únicos (≤ suelo
  // por familia/rol). Mide variedad, no repetición bruta → no penaliza el loop de frase idiomático.
  const family = GENRE_EXPECTED_FEATURES[genre] && GENRE_EXPECTED_FEATURES[genre].family;
  const loops = [];
  for (const [track, hashes] of trackHashes.entries()) {
    const clipsConNotas = trackNoteClips.get(track) || 0;
    const unique = hashes.size;
    if (clipsConNotas >= 4 && unique <= loopUniqueFloor(track, family)) {
      loops.push({ track, unique, clips: clipsConNotas });
    }
  }
  // solapamientos en ESTA canción
  const dupPositions = [...byPositionTrack.entries()].filter(([, n]) => n > 1).map(([key, n]) => ({ key, n }));
  const saturatedBands = [...bandTracks.entries()].filter(([b, set]) => set.size > (BAND_LIMIT[b] || 99))
    .map(([band, set]) => ({ band, tracks: [...set] }));

  // Capas de DECORACIÓN (counterline/vocal-hook/signature-layers): NO crean clip propio
  // (mutan state.clipNotes in situ → se funden en el clip "ClipNotes"). El trace las expone
  // aparte en raw.layerEvents (canal auxiliar). Sin esto el reporte era CIEGO a ellas — justo
  // el item 1 (cobertura real). Snapshots viejos no traen layerEvents → mapa vacío (degradación
  // limpia). Acumulamos eventos por generador, filtrando por el género de este snapshot.
  const layerEvents = new Map(); // generador → eventos totales
  const rawLayer = Array.isArray(raw.layerEvents) ? raw.layerEvents : [];
  for (const ev of rawLayer) {
    if (!ev || (genre && String(ev.genre || '').toLowerCase() !== genre)) continue;
    const gen = String(ev.generator || 'unknown');
    layerEvents.set(gen, (layerEvents.get(gen) || 0) + (Number(ev.events) || 0));
  }

  // BATERÍA por compás (Nivel C): la batería no usa midi-clips → invisible al trace de clips.
  // raw.drumBars trae {hash, totalHits, section, fill} por compás. Resumimos variación (hashes
  // únicos / compases), densidad media de golpes y nº de fills. Snapshots viejos → vacío.
  const rawDrum = (Array.isArray(raw.drumBars) ? raw.drumBars : [])
    .filter((d) => d && (!genre || String(d.genre || '').toLowerCase() === genre));
  const drumHashes = new Set(rawDrum.map((d) => d.hash));
  const drum = {
    bars: rawDrum.length,
    unique: drumHashes.size,
    fills: rawDrum.filter((d) => d.fill).length,
    avgHits: rawDrum.length ? Math.round(rawDrum.reduce((a, d) => a + (Number(d.totalHits) || 0), 0) / rawDrum.length) : 0,
  };

  // #6 MEZCLA / ENMASCARAMIENTO: ocupación de cada banda de frecuencia por EVENTOS de nota
  // (contenido pitched que compite en esa región). El máster se mide aparte (probe-genre-sound);
  // esto agrega por ROL→banda para detectar "low/mid sobrecargado" (varias voces peleando en la
  // misma franja = enmascaramiento). Las pistas de batería no llevan notas MIDI → no inflan aquí.
  const bandOccupancy = {};
  for (const [band, set] of bandTracks.entries()) {
    let bandEvents = 0;
    const bandTrackList = [];
    for (const t of set) {
      const ev = trackEvents.get(t) || 0;
      if (ev > 0) { bandEvents += ev; bandTrackList.push(t); }
    }
    if (bandEvents > 0) bandOccupancy[band] = { events: Math.round(bandEvents * scale), tracks: bandTrackList };
  }

  // #7 COSTE MÓVIL: aproxima la carga de scheduler/CPU. Voces simultáneas (capas con notas) +
  // densidad de eventos + golpes de batería por compás. No mide audio real; se cruza con el
  // densityBudget de runtimePolicy (que atenúa las palancas en móvil/estrés).
  const totalEvents = [...trackEvents.values()].reduce((a, b) => a + b, 0);
  const cost = {
    layers: trackNoteClips.size,
    eventsPerBar: spanBars > 0 ? Math.round(totalEvents / spanBars) : 0,
    drumHitsPerBar: drum.avgHits || 0,
  };

  return {
    file: path.basename(snapshotPath), genre, spanBars, managed: managed.length,
    generators, trackEvents, trackClips, density, loops, dupPositions, saturatedBands, layerEvents, drum,
    bandOccupancy, cost,
  };
}

// Combina los análisis de TODAS las canciones de un género y emite el veredicto JUSTO:
// algo solo es "eclipsado" si está ausente en TODAS; la repetición/solapamiento se reporta
// como "en N/M canciones".
function reportGenreAggregate(genre, songs) {
  const spec = GENRE_EXPECTED_FEATURES[genre];
  const M = songs.length;
  console.log(`\n${C.bold}● ${genre}${C.reset} ${C.dim}(${M} ${M === 1 ? 'canción' : 'canciones'})${C.reset}`);
  if (!spec) {
    console.log(`  ${warnMark(`sin contrato en GENRE_EXPECTED_FEATURES → solo observado (cobertura pendiente)`)}`);
    warnCount += 1;
    return;
  }
  console.log(`  ${C.dim}${spec.identity}${C.reset}`);

  // ── 1) Implementado-no-usado (eclipsado) — unión sobre las M canciones ──
  console.log(`\n  ${C.bold}1) Implementado-no-usado (eclipsado)${C.reset}`);
  // Con M≥2 canciones, ausente en TODAS = eclipsado REAL (FAIL). Con M=1 no hay prueba
  // suficiente (puede ser por receta) → WARN "o fuera de esta ventana".
  const eclipseSevere = M >= 2;
  for (const gen of spec.signatureGenerators || []) {
    const songsWith = songs.filter((s) => s.generators.has(gen));
    if (!songsWith.length) {
      if (eclipseSevere) {
        console.log(`    ${failMark(`generador idiomático "${gen}" NO aparece en NINGUNA de las ${M} canciones → ECLIPSADO`)}`);
        failCount += 1;
      } else {
        console.log(`    ${warnMark(`generador idiomático "${gen}" no aparece → eclipsado o fuera de esta ventana (solo 1 canción)`)}`);
        warnCount += 1;
      }
    } else {
      const total = songsWith.reduce((a, s) => a + s.generators.get(gen), 0);
      console.log(`    ${tick(`generador idiomático "${gen}" en ${songsWith.length}/${M} canciones (×${total})`)}`);
    }
  }
  for (const role of spec.roles || []) {
    const key = String(role).toLowerCase();
    const songsWith = songs.filter((s) => (s.trackEvents.get(key) || 0) > 0);
    if (!songsWith.length) {
      if (eclipseSevere) {
        console.log(`    ${failMark(`pista esperada "${role}" MUDA en las ${M} canciones → ECLIPSADA`)}`);
        failCount += 1;
      } else {
        console.log(`    ${warnMark(`pista esperada "${role}" sale MUDA (solo 1 canción; puede ser por receta)`)}`);
        warnCount += 1;
      }
    } else if (songsWith.length < M) {
      console.log(`    ${warnMark(`pista "${role}" suena solo en ${songsWith.length}/${M} canciones (intermitente)`)}`);
      warnCount += 1;
    }
  }
  const noGen = !(spec.signatureGenerators || []).length;
  const allRolesAlways = (spec.roles || []).every((r) => songs.every((s) => (s.trackEvents.get(String(r).toLowerCase()) || 0) > 0));
  if (noGen && allRolesAlways) console.log(`    ${tick('todas las pistas esperadas suenan en todas las canciones')}`);

  // ── Capas de decoración (counterline/vocal-hook/signature) — antes INVISIBLES ──
  // Estas capas no crean clip propio; el trace las expone en layerEvents. Aquí solo se
  // OBSERVAN (informativo): hacen medible el item 1 para la decoración. Si el snapshot es
  // viejo (sin layerEvents) no aparece nada — no es un fallo, es que falta re-snapshot.
  const decoTotals = new Map();
  for (const s of songs) {
    if (!s.layerEvents) continue;
    for (const [gen, n] of s.layerEvents.entries()) decoTotals.set(gen, (decoTotals.get(gen) || 0) + n);
  }
  if (decoTotals.size) {
    const resumen = [...decoTotals.entries()].sort((a, b) => b[1] - a[1])
      .map(([gen, n]) => `${gen} ×${n}`).join(', ');
    console.log(`  ${C.dim}capas de decoración disparadas: ${resumen}${C.reset}`);
  }

  // ── Batería (Nivel C) — variación de groove, densidad y fills, antes INVISIBLE ──
  const drumBars = songs.reduce((a, s) => a + (s.drum ? s.drum.bars : 0), 0);
  if (drumBars > 0) {
    const drumUnique = songs.reduce((a, s) => a + (s.drum ? s.drum.unique : 0), 0);
    const drumFills = songs.reduce((a, s) => a + (s.drum ? s.drum.fills : 0), 0);
    const avgHitsVals = songs.map((s) => s.drum && s.drum.avgHits).filter((v) => v > 0);
    const avgHits = avgHitsVals.length ? Math.round(avgHitsVals.reduce((a, b) => a + b, 0) / avgHitsVals.length) : 0;
    // Groove monótono = muchos compases con MUY pocos patrones únicos (loop crudo). WARN suave.
    const ratio = drumBars > 0 ? drumUnique / drumBars : 1;
    const monotono = drumBars >= 6 && ratio <= 0.25;
    const txt = `batería: ${drumUnique} grooves únicos en ${drumBars} compases · ${avgHits} golpes/compás · ${drumFills} fills`;
    if (monotono) { console.log(`  ${warnMark(`${txt} → groove muy repetido`)}`); warnCount += 1; }
    else console.log(`  ${C.dim}${txt}${C.reset}`);
  }

  // ── Densidad media por pista (promedio /64 sobre las canciones donde suena) ──
  console.log(`\n  ${C.bold}Densidad media por pista${C.reset} ${C.dim}(note events /64 bars, promedio)${C.reset}`);
  const tracks = new Set();
  for (const s of songs) for (const t of s.density.keys()) tracks.add(t);
  const avg = [...tracks].map((t) => {
    const vals = songs.map((s) => s.density.get(t)).filter((v) => v != null && v > 0);
    const mean = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
    return { track: t, mean, songs: vals.length };
  }).sort((a, b) => b.mean - a.mean);
  for (const { track, mean, songs: ns } of avg) {
    const range = spec.density && spec.density[track];
    let verdict = '';
    if (range) {
      const [min, max] = range;
      if (mean < min) { verdict = ` ${C.yel}(bajo el mínimo ${min})${C.reset}`; warnCount += 1; }
      else if (max != null && mean > max) { verdict = ` ${C.yel}(sobre el máximo ${max})${C.reset}`; warnCount += 1; }
      else verdict = ` ${C.grn}(en rango ${min}-${max == null ? '∞' : max})${C.reset}`;
    }
    console.log(`    ${track.padEnd(16)} ${String(mean).padStart(4)}  ${C.dim}(en ${ns}/${M})${C.reset}${verdict}`);
  }

  // ── 2) Usado-pero-repetido — pistas con MUY pocos patrones únicos, agregado "en N/M" ──
  console.log(`\n  ${C.bold}2) Usado-pero-repetido${C.reset} ${C.dim}(pocos patrones únicos para su familia/rol)${C.reset}`);
  const loopByTrack = new Map(); // track → {songs, minUnique} — cuenta canciones DISTINTAS
  for (const s of songs) {
    for (const lp of s.loops) {
      const e = loopByTrack.get(lp.track) || { songs: 0, minUnique: Infinity };
      e.songs += 1; e.minUnique = Math.min(e.minUnique, lp.unique);
      loopByTrack.set(lp.track, e);
    }
  }
  if (!loopByTrack.size) {
    console.log(`    ${tick('ninguna pista por debajo del suelo de variedad de su familia')}`);
  } else {
    // La repetición es WARN (calidad), no FAIL (estructura). En TODAS las canciones (M≥2) =
    // "mecánico crónico" — WARN destacado, pero no rompe el contrato de identidad.
    for (const [track, e] of [...loopByTrack.entries()].sort((a, b) => b[1].songs - a[1].songs)) {
      warnCount += 1;
      const chronic = e.songs === M && M >= 2;
      const cuantos = e.minUnique <= 1 ? 'UN solo patrón' : `solo ${e.minUnique} patrones`;
      console.log(`    ${warnMark(`${track}: ${cuantos} en ${chronic ? `TODAS (${e.songs}/${M})` : `${e.songs}/${M}`} las canciones${chronic ? ' → mecánico crónico' : ''}`)}`);
    }
  }

  // ── 3) Usado-pero-solapado — agregado "en N/M" ──
  console.log(`\n  ${C.bold}3) Usado-pero-solapado${C.reset}`);
  const dupByTrack = new Map();  // trackId (de la posición) → songs
  const satByBand = new Map();   // banda → {songs, maxTracks}
  for (const s of songs) {
    const seenTracks = new Set(s.dupPositions.map((d) => d.key.split(':')[1]));
    for (const t of seenTracks) dupByTrack.set(t, (dupByTrack.get(t) || 0) + 1);
    for (const sb of s.saturatedBands) {
      const e = satByBand.get(sb.band) || { songs: 0, tracks: [] };
      e.songs += 1; e.tracks = sb.tracks;
      satByBand.set(sb.band, e);
    }
  }
  let overlapFlagged = false;
  for (const [track, n] of dupByTrack.entries()) {
    overlapFlagged = true; warnCount += 1;
    console.log(`    ${warnMark(`"${track}": ≥2 clips en el mismo compás en ${n}/${M} canciones`)}`);
  }
  for (const [band, e] of satByBand.entries()) {
    overlapFlagged = true; warnCount += 1;
    console.log(`    ${warnMark(`banda "${band}" saturada en ${e.songs}/${M} canciones [${e.tracks.join(', ')}] (límite ${BAND_LIMIT[band]})`)}`);
  }
  if (!overlapFlagged) console.log(`    ${tick('sin solapamiento de pistas ni saturación de banda')}`);

  // ── 6) Mezcla por bandas de frecuencia — ocupación por rol (enmascaramiento) ──
  console.log(`\n  ${C.bold}6) Mezcla por bandas${C.reset} ${C.dim}(eventos pitched /64 por banda, promedio)${C.reset}`);
  const bandAgg = {};
  for (const s of songs) {
    if (!s.bandOccupancy) continue;
    for (const [band, info] of Object.entries(s.bandOccupancy)) {
      if (!bandAgg[band]) bandAgg[band] = { events: [], tracks: new Set() };
      bandAgg[band].events.push(info.events);
      info.tracks.forEach((t) => bandAgg[band].tracks.add(t));
    }
  }
  // Umbrales de sobrecarga por banda (eventos pitched /64). HEURÍSTICOS y tunables: la baja
  // tolera menos voces (bajo+sub+kick ya la llenan); la media es la más ancha. Solo marcamos
  // si además compiten ≥3 pistas (una sola pista densa no es enmascaramiento, es su línea).
  const BAND_OVERLOAD = { low: 200, mid: 360, high: 320, transient: 160 };
  let anyBand = false;
  for (const band of ['low', 'mid', 'high', 'transient']) {
    const a = bandAgg[band];
    if (!a || !a.events.length) continue;
    anyBand = true;
    const mean = Math.round(a.events.reduce((x, y) => x + y, 0) / a.events.length);
    const nTracks = a.tracks.size;
    const overloaded = nTracks >= 3 && mean > (BAND_OVERLOAD[band] || 99999);
    const line = `${band.padEnd(10)} ${String(mean).padStart(4)} ev · ${nTracks} pistas [${[...a.tracks].join(', ')}]`;
    if (overloaded) { console.log(`    ${warnMark(`${line} → posible enmascaramiento`)}`); warnCount += 1; }
    else console.log(`    ${C.dim}${line}${C.reset}`);
  }
  if (!anyBand) console.log(`    ${C.dim}(sin datos de banda en estos snapshots)${C.reset}`);

  // ── 7) Coste móvil — perfil de carga por género ──
  const meanOf = (vals) => (vals.length ? Math.round(vals.reduce((x, y) => x + y, 0) / vals.length) : 0);
  const layers = meanOf(songs.map((s) => s.cost && s.cost.layers).filter((v) => v > 0));
  const eventsPerBar = meanOf(songs.map((s) => s.cost && s.cost.eventsPerBar).filter((v) => v > 0));
  const drumHitsPerBar = meanOf(songs.map((s) => s.cost && s.cost.drumHitsPerBar).filter((v) => v > 0));
  if (layers > 0) {
    console.log(`\n  ${C.bold}7) Coste móvil${C.reset} ${C.dim}(perfil de carga; el densityBudget de runtimePolicy lo atenúa)${C.reset}`);
    // Las voces SIMULTÁNEAS pesan más que la densidad de eventos para el scheduler móvil.
    // Umbrales pragmáticos/tunables; coste alto = vigilar voces o apoyarse en densityBudget.
    const heavy = layers >= 7 || eventsPerBar > 130;
    const txt = `${layers} capas simultáneas · ${eventsPerBar} eventos/compás · ${drumHitsPerBar} golpes batería/compás`;
    if (heavy) { console.log(`    ${warnMark(`${txt} → coste ALTO`)}`); warnCount += 1; }
    else console.log(`    ${C.dim}${txt} → coste moderado${C.reset}`);
  }
}

// Recolecta snapshots de un directorio agrupados por género (el más nuevo primero por el
// timestamp del NOMBRE, no por mtime — el reloj del sandbox confunde el mtime).
function collectFromDir(dir, perGenre) {
  const files = fs.readdirSync(dir).filter((f) => /^autodj-.+-\d+\.json$/.test(f));
  const byGenre = new Map();
  for (const f of files) {
    const m = f.match(/^autodj-(.+)-(\d+)\.json$/);
    if (!m) continue;
    const g = m[1].toLowerCase();
    if (!byGenre.has(g)) byGenre.set(g, []);
    byGenre.get(g).push({ ts: Number(m[2]), path: path.join(dir, f) });
  }
  const out = [];
  for (const [, list] of byGenre.entries()) {
    list.sort((a, b) => b.ts - a.ts);
    const keep = perGenre > 0 ? list.slice(0, perGenre) : list;
    for (const e of keep) out.push(e.path);
  }
  return out;
}

// ════════════════════════════════════════════════════════════════════════════
function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const snapIdx = args.indexOf('--snapshot');
  const dirIdx = args.indexOf('--dir');
  const perGenreIdx = args.indexOf('--per-genre');
  const perGenre = perGenreIdx !== -1 ? Math.max(0, Math.round(Number(args[perGenreIdx + 1]) || 0)) : 0;

  let snapshots = [];
  if (snapIdx !== -1) snapshots = args.slice(snapIdx + 1).filter((a) => !a.startsWith('--'));
  if (dirIdx !== -1) {
    const dir = args[dirIdx + 1];
    if (!dir || !fs.existsSync(dir)) { console.error(`--dir inválido: ${dir}`); process.exit(2); }
    snapshots = snapshots.concat(collectFromDir(dir, perGenre));
  }

  if (!snapshots.length) {
    // MODO ESTÁTICO: mira la CONFIGURACIÓN, no lo que sonó. Se dice en voz alta porque
    // npm run eval:richness invoca sin --snapshot ni --dir y caía aquí SIEMPRE (2026-08-17):
    // toda la detección de loops, eclipsado y bandas saturadas (analyzeSnapshot) quedaba
    // sin ejercitar mientras el resumen final salía igual de verde.
    console.log(`${C.bold}[genre-richness-audit] MODO ESTÁTICO: sin snapshots no se mide lo que SONÓ.${C.reset}`);
    console.log('  Para el análisis real: --snapshot <fichero> o --dir <carpeta de snapshots>.');
    runStaticAudit();
  } else {
    // Agrupa por género y emite el veredicto JUSTO por género (eclipsado solo si ausente en TODAS).
    const byGenre = new Map();
    for (const snap of snapshots) {
      let res;
      try { res = analyzeSnapshot(snap); } catch (e) { console.error(`  ${failMark(`no se pudo leer ${snap}: ${e.message}`)}`); continue; }
      if (!byGenre.has(res.genre)) byGenre.set(res.genre, []);
      byGenre.get(res.genre).push(res);
    }
    console.log(`${C.bold}[genre-richness-audit] ${snapshots.length} snapshots → ${byGenre.size} géneros${C.reset}`);
    for (const [genre, songs] of [...byGenre.entries()].sort()) reportGenreAggregate(genre, songs);
  }

  console.log(`\n${C.bold}Resumen:${C.reset} ${failCount === 0 ? C.grn : C.red}${failCount} fail${C.reset}, ${warnCount === 0 ? C.grn : C.yel}${warnCount} warn${C.reset}.`);
  if (strict && failCount > 0) process.exit(1);
  process.exit(0);
}

main();

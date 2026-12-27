#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

let passed = 0;
let failed = 0;
let warnings = 0;
const failures = [];
const warns = [];

function read(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function ok(condition, label, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    const msg = detail ? `${label}: ${detail}` : label;
    failures.push(msg);
    console.log(`  ✗ ${msg}`);
  }
}

function warn(condition, label, detail = '') {
  if (condition) return;
  warnings += 1;
  const msg = detail ? `${label}: ${detail}` : label;
  warns.push(msg);
  console.log(`  ⚠ ${msg}`);
}

function countMatches(text, pattern) {
  const matches = text.match(pattern);
  return matches ? matches.length : 0;
}

function hashMidiNotes(notes = []) {
  let hash = 2166136261 >>> 0;
  const sorted = (Array.isArray(notes) ? notes : [])
    .filter(Boolean)
    .slice()
    .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0)
      || (Number(a.pitch ?? a.note) || 0) - (Number(b.pitch ?? b.note) || 0));
  for (const note of sorted) {
    const pitch = Math.max(0, Math.min(127, Math.round(Number(note.note ?? note.pitch) || 60)));
    const start = Math.max(0, Math.round(Number(note.startStep) || 0));
    const duration = Math.max(1, Math.round(Number(note.durationSteps ?? note.duration ?? note.length) || 1));
    const velocity = Math.max(1, Math.min(127, Math.round(Number(note.velocity) || 96)));
    hash ^= (pitch + (start << 1) + (duration << 2) + (velocity << 3)) >>> 0;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function runSourceAudit() {
  console.log('\n[source invariants]');
  const index = read('index.html');
  const trace = read('src/core/autodj-composition-trace.js');
  const symbolic = read('src/core/symbolic-composer.js');
  const sampler = read('src/config/melody-ngram-sampler.js');
  const refresh = read('src/autodj/registro-y-atril-data.js') + read('src/autodj/refresh-managed-clip-midi.js');

  const tracePos = index.indexOf('src/core/autodj-composition-trace.js');
  const refreshPos = index.indexOf('src/autodj/refresh-managed-clip-midi.js');

  ok(tracePos > 0, 'trace module loaded in index.html');
  // UNIFICACIÓN fase 4: el escritor legacy sync-melodic-clips fue RETIRADO; no debe
  // quedar ni el archivo ni su script tag (un solo escritor = refresh-managed-clip-midi).
  ok(index.indexOf('src/arrangement/sync-melodic-clips.js') < 0, 'legacy sync-melodic-clips NOT loaded (retired)');
  ok(tracePos > 0 && refreshPos > tracePos, 'trace loads before refresh-managed-clip-midi');
  ok(/hashMidiNotes/.test(trace) && /writeTrace/.test(trace), 'trace helper exposes hash/write');

  ok(/ctx\?\.chordSymbol/.test(symbolic), 'SymbolicComposer accepts explicit chordSymbol');
  ok(/!Number\.isFinite\(ctx\.chordRootMidi\)/.test(symbolic), 'global chord symbol only used without clip chord root');
  ok(/samplerUsesChordRootAsTonic/.test(symbolic), 'procedural generators can use clip chord root');
  ok(/generator: getSamplerName\(sampler\)/.test(symbolic), 'melody meta includes generator name');

  ok(/normalizeRomanSymbol/.test(sampler), 'MelodyNgramSampler normalizes roman symbols');
  ok(/accidental\[1\] \+ accidental\[2\]\.toUpperCase/.test(sampler), 'lowercase accidental roman symbols are normalized');

  const refreshTraceCalls = countMatches(refresh, /traceComposition\(/g);
  ok(refreshTraceCalls >= 8, 'refresh writer traces main composition routes', `${refreshTraceCalls} trace calls`);
}

// Checks de COBERTURA y ELEGIBILIDAD entre tablas (los bugs reales de 2026-06:
// "ingravidez caía al fallback techno del subsistema" y "claves de progresión
// sin <option> en el select = inertes"). Parsing por regex sobre las fuentes.
function extractStringArray(text, anchor) {
  const start = text.indexOf(anchor);
  if (start < 0) return null;
  const open = text.indexOf('[', start);
  const close = text.indexOf(']', open);
  if (open < 0 || close < 0) return null;
  return (text.slice(open, close).match(/["']([^"']+)["']/g) || [])
    .map((s) => s.slice(1, -1));
}

function runCrossTableAudit() {
  console.log('\n[cross-table coverage]');
  const allGenres = extractStringArray(read('src/core/auto-composer-config.js'), 'AUTO_COMPOSER_ALL_GENRES = [') || [];
  ok(allGenres.length >= 40, 'ALL_GENRES parsed', `${allGenres.length} genres`);

  // 1) Mapa género→subsistema: ningún género debe caer al último recurso "techno".
  // La lista de géneros SERVIBLES ya no se escribe a mano en el monitor: se DERIVA de
  // GENRE_PROFILES (autodj-subsystem.js). La lista a mano se quedó 19 perfiles corta y los
  // hacía inalcanzables, así que este check debe mirar los perfiles reales — si volviera a
  // leer una constante literal, un perfil nuevo pasaría por "no cubierto".
  const monitor = read('src/core/autodj-runtime-monitor.js');
  const mapBlock = monitor.slice(monitor.indexOf('const fallbackMap'), monitor.indexOf('const soportados'));
  const mappedKeys = new Set((mapBlock.match(/["']?([\w-]+)["']?\s*:/g) || []).map((m) => m.replace(/["':\s]/g, '')));
  const subsistema = read('src/subsystems/autodj-subsystem.js');
  const perfilesInicio = subsistema.indexOf('const GENRE_PROFILES');
  const perfilesBloque = subsistema.slice(perfilesInicio, subsistema.indexOf('\n  };', perfilesInicio));
  const supported = new Set((perfilesBloque.match(/^ {4}([a-z_]+): \{/gm) || [])
    .map((m) => m.replace(/[:\s{]/g, '')));
  // Red de seguridad del monitor (se usa si el subsistema aún no ha cargado).
  for (const g of extractStringArray(monitor, 'const SUBSISTEMA_SOPORTADO_MINIMO = new Set([') || []) supported.add(g);
  ok(supported.size >= 12, 'subsystem profiles parsed', `${supported.size} profiles`);
  const fallthrough = allGenres.filter((g) => !mappedKeys.has(g) && !supported.has(g));
  ok(fallthrough.length === 0, 'every genre covered by subsystem map (no techno fallback)',
    fallthrough.join(', '));

  // 2) Recetas de canción: todo género tiene familia de recetas.
  const reroll = read('src/autocomposer/recetas-y-paletas-data.js') + read('src/autocomposer/reroll-song-variation.js');
  const familyBlock = reroll.slice(reroll.indexOf('const GENRE_RECIPE_FAMILY'), reroll.indexOf('function pickSongRecipe'));
  const recipeKeys = new Set((familyBlock.match(/([\w-]+)\s*:/g) || []).map((m) => m.replace(/[:\s]/g, '')));
  const recipeless = allGenres.filter((g) => !recipeKeys.has(g));
  ok(recipeless.length === 0, 'every genre has a recipe family', recipeless.join(', '));

  // 3) Claves de progresión ELEGIBLES: cada progression/maqamProgression de receta
  // debe tener <option> en el select Y entrada en HarmonyEngine.progressions
  // (sin option, apply-harmony las salta en silencio = receta inerte).
  const index = read('index.html');
  const selStart = index.indexOf('id="harmonyProgression"');
  const selEnd = index.indexOf('</select>', selStart);
  const optionValues = new Set((index.slice(selStart, selEnd).match(/option value="([^"]+)"/g) || [])
    .map((m) => m.replace(/option value="|"/g, '')));
  const engine = read('src/music/harmony-engine.js');
  // El bloque se delimita CONTANDO LLAVES hasta el cierre real, no recortando N caracteres.
  // El recorte anterior (6000, o hasta un comentario "// Análisis" que ya no existe en el
  // archivo) se quedó corto cuando el objeto creció: afroOne vive en el carácter 8745, fuera
  // del corte, así que el validador denunciaba como "no seleccionables" dos progresiones que
  // SÍ están declaradas. Y lo grave es la otra cara: todo lo que hubiera pasado ese límite era
  // invisible para la comprobación — un validador ciego que además acusa en falso.
  const engBlock = (() => {
    const inicio = engine.indexOf('progressions: {');
    if (inicio < 0) return '';
    let profundidad = 0;
    for (let i = engine.indexOf('{', inicio); i < engine.length; i += 1) {
      if (engine[i] === '{') profundidad += 1;
      else if (engine[i] === '}') {
        profundidad -= 1;
        if (profundidad === 0) return engine.slice(inicio, i + 1);
      }
    }
    return engine.slice(inicio);
  })();
  const engineKeys = new Set((engBlock.match(/^\s{8}(\w+):\s*\[/gm) || []).map((m) => m.trim().replace(/:.*$/, '')));
  const usedKeys = new Set((reroll.match(/(?:progression|maqamProgression):\s*'(\w+)'/g) || [])
    .map((m) => m.replace(/^.*'(\w+)'$/, '$1')));
  const notEligible = [...usedKeys].filter((k) => !optionValues.has(k) || !engineKeys.has(k));
  ok(notEligible.length === 0, 'all recipe progression keys are selectable (option + engine)',
    notEligible.join(', '));
}

function normalizeSnapshot(raw) {
  const root = raw && typeof raw === 'object' ? raw : {};
  const clips = Array.isArray(root.clips)
    ? root.clips
    : (Array.isArray(root.arrangementState?.clips) ? root.arrangementState.clips : []);
  const midiClips = root.midiClips || root.midi || root.pianoRoll?.midiClips || {};
  return { clips, midiClips };
}

function isMelodicTrack(trackId) {
  const id = String(trackId || '').toLowerCase();
  if (/(kick|snare|hat|clap|perc|drum|tom)/.test(id)) return false;
  if (/(bass|sub|808)/.test(id)) return false;
  return true;
}

function normalizeRoleForClip(role, trackId) {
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

const BAND_BY_INSTRUMENT = [
  [/kick|808|sub|bass|upright|tuba|rumble|infernalbass|reese|wobble/, 'low'],
  [/guitar|oud|qanun|piano|rhodes|organ|accordion|cello|violin|brass|sax|trumpet|trombone|clarinet|ney|flute|harp|kalimba|vibraphone|xylophone|marimba|dantranh/, 'mid'],
  [/hihat|hat|shaker|cymbal|ride|crash|bell|glass|pluck|supersaw|lead|acid|stab|arp|pad|darkpad|fm/, 'high'],
  [/snare|clap|rim|darbuka|conga|bongo|djembe|perc|metal/, 'transient'],
];

function classifyMixBand(instrumentName, trackId, role) {
  const haystack = `${instrumentName || ''} ${trackId || ''} ${role || ''}`.toLowerCase();
  const match = BAND_BY_INSTRUMENT.find(([re]) => re.test(haystack));
  return match ? match[1] : 'mid';
}

function isAudibleClipForMix(clip, raw) {
  if (!clip || clip.muted) return false;
  const trackId = String(clip.trackId || '');
  const channel = raw.playbackTrace?.channelState?.[trackId] || raw.state?.channels?.[trackId] || null;
  if (!channel) return true;
  if (channel.muted) return false;
  const volume = Number(channel.volume);
  return !Number.isFinite(volume) || volume > 0.001;
}

function auditActualMixOverlap(raw, clips, midiClips) {
  const byBar = new Map();
  const managed = clips.filter((clip) => clip && clip.__autoDjManaged && isAudibleClipForMix(clip, raw));
  for (const clip of managed) {
    const midi = clip.midiClipId ? midiClips[clip.midiClipId] : null;
    const trace = midi?.__compositionTrace || clip.__compositionTrace || null;
    const role = normalizeRoleForClip(trace?.role || '', clip.trackId);
    const band = classifyMixBand(clip.instrument || trace?.instrument || '', clip.trackId, role);
    const start = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const end = start + Math.max(1, Math.round(Number(clip.durationBars) || 1));
    for (let bar = start; bar < end; bar += 1) {
      if (!byBar.has(bar)) byBar.set(bar, { low: [], mid: [], high: [], transient: [] });
      const bucket = byBar.get(bar)[band] || byBar.get(bar).mid;
      bucket.push(`${clip.trackId}/${role}`);
    }
  }
  const limits = { low: 4, mid: 8, high: 6, transient: 6 };
  const offenders = [];
  const peak = {
    low: { count: 0, bar: 0, refs: [] },
    mid: { count: 0, bar: 0, refs: [] },
    high: { count: 0, bar: 0, refs: [] },
    transient: { count: 0, bar: 0, refs: [] },
  };
  for (const [bar, bands] of byBar.entries()) {
    for (const [band, refs] of Object.entries(bands)) {
      if (refs.length > peak[band].count) {
        peak[band] = { count: refs.length, bar, refs: refs.slice(0, 10) };
      }
      if (refs.length > limits[band]) {
        offenders.push({ bar, band, count: refs.length, refs: refs.slice(0, 10) });
      }
    }
  }
  console.log(`  actual band peaks: low x${peak.low.count}@${peak.low.bar}, mid x${peak.mid.count}@${peak.mid.bar}, high x${peak.high.count}@${peak.high.bar}, transient x${peak.transient.count}@${peak.transient.bar}`);
  warn(offenders.length === 0, 'actual snapshot has manageable band overlap',
    offenders.slice(0, 5).map((o) => `bar ${o.bar} ${o.band} x${o.count} [${o.refs.join(', ')}]`).join(' | '));
}

function runSnapshotAudit(snapshotPath) {
  console.log('\n[snapshot audit]');
  const raw = JSON.parse(fs.readFileSync(path.resolve(snapshotPath), 'utf8'));
  const { clips, midiClips } = normalizeSnapshot(raw);
  const snapshotGenre = String(raw.auditGenre || raw.state?.autoComposerGenre || '').toLowerCase();
  // Géneros que EXIGEN una voz lead-like en la ventana. reggae/dub quedan FUERA:
  // son rhythm/groove-first (suenan por skank/organ/bajo/groove), no por un solista
  // melódico protagonista. Marcarlos era un falso positivo. ska SÍ sigue dentro:
  // el ska clásico lleva sección de metales melódica además del skank.
  const requireLeadGenres = new Set([
    'rock', 'hardrock', 'punk', 'metal', 'grunge', 'funkrock', 'blues',
    'jazz', 'funk', 'soul', 'ska', 'arabic', 'pop', 'bossanova',
  ]);
  const managed = clips.filter((clip) => clip && clip.__autoDjManaged);
  const melodic = managed.filter((clip) => isMelodicTrack(clip.trackId));
  const byPositionRole = new Map();
  const byHash = new Map();
  const positionRoleEntries = new Map();
  const hashEntries = new Map();
  const generatorCounts = new Map();
  const roleCounts = new Map();
  let missingTrace = 0;
  let emptyMelodic = 0;
  let leadLike = 0;
  const expectedAudibleRoles = new Set();
  const channelState = raw.playbackTrace?.channelState || raw.state?.channels || {};
  const isAudibleChannel = (trackId) => {
    const track = String(trackId || '');
    const channel = channelState[track] || raw.state?.channels?.[track] || null;
    if (!channel) return true;
    if (channel.muted) return false;
    const volume = Number(channel.volume);
    return !Number.isFinite(volume) || volume > 0.001;
  };

  for (const clip of melodic) {
    const midi = midiClips[clip.midiClipId] || null;
    const notes = Array.isArray(midi?.notes) ? midi.notes : [];
    const trace = midi?.__compositionTrace || clip.__compositionTrace || null;
    if (!trace) missingTrace += 1;
    // Silencio INTENCIONAL: gates de sección, y el GhostPhrase del modo sueño/ingravidez (clip
    // vacío A PROPÓSITO — el silencio es parte del diseño para dormir). El "silencio" del ghost
    // vive en el generator ("GhostPhrase") y el meta ("silencio"), no en el role (que sigue siendo
    // "lead") → antes se contaba como fallo de "notas vacías". Ahora se reconocen las tres señales.
    // +TURNOS DE SOLO (2026-08-03): en el combo de jazz, cuando el viento solea la guitarra
    // ESCUCHA — su clip se vacía a propósito (ComboSoloTurns, rol "viento-escucha"). Es la
    // cortesía que hace que el solista se luzca, y la auditoría la contaba como clip roto:
    // jazz salía FAIL con "1 empty clips" por hacer justo lo que debe.
    // 'reposo': el rol con que TechnoWarehouseSinVoz firma su silencio (techno salía FAIL con
    // "9 empty clips" por callar a propósito — el firmante hizo lo correcto, el lector no
    // conocía la palabra, 2026-08-22).
    const intentionalSilence = /off|mute|rest|reposo|silence|escucha/i.test(String(trace?.role || ''))
      || /SectionGate|GhostPhrase|GhostComposer|Sleep|ComboSoloTurns/i.test(String(trace?.generator || ''))
      || /silenc|rest|breath|aire|dormir/i.test(String(trace?.meta || ''));
    if (notes.length === 0 && !intentionalSilence) emptyMelodic += 1;
    const role = normalizeRoleForClip(
      trace?.role || (/(lead|solo|melody|instrument|ney)/i.test(clip.trackId) ? 'lead' : 'melodic'),
      clip.trackId
    );
    if (/lead/.test(role)) leadLike += 1;
    if (notes.length > 0 && isAudibleChannel(clip.trackId) && (/lead/.test(role) || /pad/.test(role))) {
      expectedAudibleRoles.add(/pad/.test(role) ? 'pad' : 'lead');
    }
    const generator = String(trace?.generator || 'unknown');
    generatorCounts.set(generator, (generatorCounts.get(generator) || 0) + 1);
    roleCounts.set(role, (roleCounts.get(role) || 0) + 1);
    const posKey = `${Math.round(Number(clip.startBar) || 0)}:${role}`;
    byPositionRole.set(posKey, (byPositionRole.get(posKey) || 0) + 1);
    if (!positionRoleEntries.has(posKey)) positionRoleEntries.set(posKey, []);
    positionRoleEntries.get(posKey).push({
      track: String(clip.trackId || ''),
      startBar: Number(clip.startBar) || 0,
      generator,
      hash: trace?.noteHash || hashMidiNotes(notes),
      notes: notes.length,
    });
    const hash = trace?.noteHash || hashMidiNotes(notes);
    if (notes.length > 0) {
      const hashKey = `${role}:${hash}`;
      byHash.set(hashKey, (byHash.get(hashKey) || 0) + 1);
      if (!hashEntries.has(hashKey)) hashEntries.set(hashKey, []);
      hashEntries.get(hashKey).push({
        track: String(clip.trackId || ''),
        startBar: Number(clip.startBar) || 0,
        generator,
        notes: notes.length,
      });
    }
  }

  const duplicatedRolePositions = [...byPositionRole.entries()].filter(([, count]) => count > 1);
  const repeatedHashes = [...byHash.entries()].filter(([, count]) => count > 3);

  ok(clips.length > 0, 'snapshot has clips');
  ok(managed.length > 0, 'snapshot has managed AutoDJ clips');
  ok(melodic.length > 0, 'snapshot has melodic managed clips');
  ok(emptyMelodic === 0, 'no empty melodic managed clips', `${emptyMelodic} empty clips`);
  ok(missingTrace === 0, 'all melodic clips have compositionTrace', `${missingTrace} missing traces`);
  if (requireLeadGenres.has(snapshotGenre)) {
    warn(leadLike > 0, 'snapshot has at least one lead-like role');
  }
  auditPlaybackTrace(raw.playbackTrace, expectedAudibleRoles);
  auditActualMixOverlap(raw, clips, midiClips);
  warn(duplicatedRolePositions.length <= Math.max(2, Math.ceil(melodic.length * 0.08)), 'few duplicate roles at same bar', `${duplicatedRolePositions.length} collisions`);
  warn(repeatedHashes.length === 0, 'no noteHash repeated more than 3 times per role', `${repeatedHashes.length} repeated hashes`);

  console.log(`  clips=${clips.length} managed=${managed.length} melodic=${melodic.length} leadLike=${leadLike}`);
  printSnapshotBreakdown({ generatorCounts, roleCounts, duplicatedRolePositions, repeatedHashes, positionRoleEntries, hashEntries });
}

function roleFromTrack(trackId) {
  return normalizeRoleForClip('', trackId);
}

function auditPlaybackTrace(playbackTrace, expectedAudibleRoles) {
  if (!playbackTrace) return;
  ok(playbackTrace.available !== false, 'browser playback smoke can access audio scheduler', playbackTrace.reason || '');
  const voices = Array.isArray(playbackTrace.voices) ? playbackTrace.voices : [];
  const audibleVoices = voices.filter((voice) => voice?.ruta === 'sample' || voice?.ruta === 'SYNTH');
  const audibleRoles = new Set(audibleVoices.map((voice) => roleFromTrack(voice?.track)));
  const triggerableRoles = new Set();
  const triggerableStarts = playbackTrace.triggerableStarts || {};
  const channelState = playbackTrace.channelState || {};
  for (const [track, count] of Object.entries(triggerableStarts)) {
    const channel = channelState[track] || null;
    const volume = Number(channel?.volume);
    const channelAudible = !channel || (!channel.muted && (!Number.isFinite(volume) || volume > 0.001));
    if (channelAudible && Number(count) > 0) triggerableRoles.add(roleFromTrack(track));
  }
  ok(audibleVoices.length > 0, 'browser playback smoke triggered instrument voices', `${audibleVoices.length} audible voices`);
  if (expectedAudibleRoles.has('lead') && triggerableRoles.has('lead')) {
    ok(audibleRoles.has('lead'), 'browser playback smoke triggered lead voice', JSON.stringify(voices.slice(0, 8)));
  }
  if (expectedAudibleRoles.has('pad') && triggerableRoles.has('pad')) {
    // Los pads/chords pueden quedar fuera en una ventana corta por escenas A/B,
    // gobernador de densidad o prioridad de lead/arp. Eso es diagnóstico útil, pero
    // no debe tumbar la auditoría si el scheduler sí disparó voces instrumentales.
    warn(audibleRoles.has('pad'), 'browser playback smoke triggered pad voice', JSON.stringify(voices.slice(0, 8)));
  }
}

function printTopMap(title, map, limit = 8) {
  const rows = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
  if (!rows.length) return;
  console.log(`  ${title}: ${rows.map(([key, count]) => `${key}=${count}`).join(', ')}`);
}

function printSnapshotBreakdown({ generatorCounts, roleCounts, duplicatedRolePositions, repeatedHashes, positionRoleEntries, hashEntries }) {
  printTopMap('generators', generatorCounts);
  printTopMap('roles', roleCounts);
  if (duplicatedRolePositions.length) {
    const details = duplicatedRolePositions
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key, count]) => {
        const entries = (positionRoleEntries.get(key) || []).slice(0, 4)
          .map((e) => `${e.track}@${e.startBar}/${e.generator}/${e.notes}n`)
          .join(' ');
        return `${key} x${count} [${entries}]`;
      });
    console.log(`  duplicate role positions: ${details.join(' | ')}`);
  }
  if (repeatedHashes.length) {
    const details = repeatedHashes
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key, count]) => {
        const entries = (hashEntries.get(key) || []).slice(0, 4)
          .map((e) => `${e.track}@${e.startBar}/${e.generator}/${e.notes}n`)
          .join(' ');
        return `${key} x${count} [${entries}]`;
      });
    console.log(`  repeated hashes: ${details.join(' | ')}`);
  }
}

function parseArgs(argv) {
  const args = { snapshot: null };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--snapshot') {
      args.snapshot = argv[i + 1] || null;
      i += 1;
    }
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv);
  console.log('=== autodj-composition-audit ===');
  runSourceAudit();
  runCrossTableAudit();
  if (args.snapshot) runSnapshotAudit(args.snapshot);

  console.log('\n=== RESUMEN ===');
  console.log(`  Pasaron:  ${passed}`);
  console.log(`  Warnings: ${warnings}`);
  console.log(`  Fallos:   ${failed}`);
  if (warns.length) console.log(warns.map((msg) => `  ⚠ ${msg}`).join('\n'));
  if (failures.length) {
    console.error(failures.map((msg) => `  ✗ ${msg}`).join('\n'));
    process.exit(1);
  }
  // NO decir "PASS" a secas cuando la mitad viva no se ha ejecutado (2026-08-17):
  // npm run validate:autodj llama sin --snapshot, así que runSnapshotAudit —el único
  // que mira clips REALMENTE producidos— queda fuera y solo corren los greps sobre
  // fuentes. Un ✓ PASS ahí hacía creer que se había comprobado la composición.
  if (args.snapshot) {
    console.log('\n✓ PASS (fuentes + tablas cruzadas + snapshot)');
  } else {
    console.log('\n✓ PASS PARCIAL — solo fuentes y tablas cruzadas.');
    console.log('  La auditoría de clips producidos NO se ha ejecutado: pásale --snapshot <fichero.json>.');
  }
}

main();

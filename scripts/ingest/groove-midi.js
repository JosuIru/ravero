#!/usr/bin/env node
/**
 * Ingesta Groove MIDI Dataset (GMD) o Expanded Groove MIDI Dataset (E-GMD),
 * ambos de Google Magenta y CC BY 4.0 → formato drums-corpus.
 *
 * Fuentes (mismo formato info.csv + estructura drummerN/, drop-in intercambiables):
 *   - GMD   (~3 MB):  https://magenta.tensorflow.org/datasets/groove   → data-raw/groove/
 *   - E-GMD (444 h):  https://g.co/magenta/e-gmd (usa el archivo solo-MIDI) → data-raw/e-gmd/
 *   Batería tocada por humanos, anotada por estilo/bpm/compás.
 *
 * Flujo:
 *   1. Lee info.csv; filtra time_signature 4-4 y beat_type "beat" (grooves).
 *   2. Mapea cada estilo Groove a género(s) del app (acústicos/banda; NO
 *      contamina los electrónicos programados como house/techno).
 *   3. Parsea cada MIDI y cuantiza los hits a una rejilla de 16 pasos por bar,
 *      colapsando articulaciones a kick/snare/hihat (mapeo Roland del dataset).
 *   4. Emite assets/training/ingested/groove-drums.json (shape drums-corpus).
 *
 * Uso:  node scripts/ingest/groove-midi.js [--limit-per-genre 400] [--dir data-raw/e-gmd]
 *       (--dir default data-raw/groove; la etiqueta de fuente se autodetecta)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { parseMidi } = require('./lib/midi-parser.js');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_GROOVE_DIR = 'data-raw/groove';
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/ingested/groove-drums.json');
const STEPS_PER_BAR = 16;
const VELOCITY_FLOOR = 8; // ignora ghost notes casi inaudibles

// Mapeo Roland TD-11 del dataset → tracks del corpus (kick/snare/hihat).
// El resto (toms, crash, ride) se ignora: el entrenador solo usa estos 3.
const NOTE_TO_TRACK = {};
[35, 36].forEach((n) => { NOTE_TO_TRACK[n] = 'kick'; });
[37, 38, 39, 40].forEach((n) => { NOTE_TO_TRACK[n] = 'snare'; });
[22, 26, 42, 44, 46].forEach((n) => { NOTE_TO_TRACK[n] = 'hihat'; });

// Estilo Groove (parte antes de "/") → género(s) del app. Solo acústico/banda.
const STYLE_TO_GENRES = {
  rock: ['rock'],
  punk: ['punk'],
  pop: ['pop'],
  reggae: ['reggae'],
  hiphop: ['hiphop', 'lofi'],
  funk: ['funk'],
  soul: ['funk'],
  neworleans: ['funk'],
  gospel: ['funk'],
  afrobeat: ['funk'],
  jazz: ['jazz'],
  latin: ['latin'],
  afrocuban: ['latin'],
  blues: ['blues'],
  country: ['rock'],
  // dance/highlife/middleeastern/world → omitidos (pocos o no encajan)
};

function parseArgs(argv) {
  const args = { limitPerGenre: 400, dir: null, sourceLabel: null };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--limit-per-genre') args.limitPerGenre = parseInt(argv[++i], 10) || 400;
    else if (argv[i] === '--dir') args.dir = argv[++i];
    else if (argv[i] === '--source-label') args.sourceLabel = argv[++i];
  }
  return args;
}

// Autodetecta la etiqueta de atribución (CC BY 4.0 exige citar la fuente) por el
// nombre del directorio; --source-label la sobreescribe.
function defaultSourceLabel(grooveDir) {
  const base = path.basename(grooveDir).toLowerCase();
  if (base.includes('e-gmd') || base.includes('egmd') || base.includes('expanded')) {
    return 'Expanded Groove MIDI Dataset (E-GMD, Google Magenta), CC BY 4.0';
  }
  return 'Groove MIDI Dataset (Google Magenta), CC BY 4.0';
}

function readInfoRows(grooveDir) {
  const csv = fs.readFileSync(path.join(grooveDir, 'info.csv'), 'utf8').trim().split('\n');
  const header = csv[0].split(',');
  const idx = (name) => header.indexOf(name);
  return csv.slice(1).map((line) => {
    const c = line.split(',');
    return {
      style: c[idx('style')] || '',
      beatType: c[idx('beat_type')] || '',
      timeSig: c[idx('time_signature')] || '',
      midiFile: c[idx('midi_filename')] || '',
    };
  });
}

// Convierte las notas de un MIDI a patrones de 16 pasos por bar y track.
function midiToBarPatterns(midiPath) {
  let parsed;
  try { parsed = parseMidi(fs.readFileSync(midiPath)); } catch (e) { return []; }
  const { ticksPerQuarter, notes } = parsed;
  if (!ticksPerQuarter || notes.length === 0) return [];

  const barTicks = ticksPerQuarter * 4; // 4/4
  const stepTicks = barTicks / STEPS_PER_BAR;
  const bars = new Map(); // barIndex → { kick:[16], snare:[16], hihat:[16] }

  for (const ev of notes) {
    if (ev.velocity < VELOCITY_FLOOR) continue;
    const track = NOTE_TO_TRACK[ev.note];
    if (!track) continue;
    // Redondear al 16avo más cercano (no floor): Groove captura micro-timing
    // humano (golpes adelantados/atrasados); floor sesgaría el backbeat un paso.
    const absStep = Math.round(ev.tick / stepTicks);
    const barIndex = Math.floor(absStep / STEPS_PER_BAR);
    const step = absStep % STEPS_PER_BAR;
    if (!bars.has(barIndex)) {
      bars.set(barIndex, {
        kick: new Array(STEPS_PER_BAR).fill(0),
        snare: new Array(STEPS_PER_BAR).fill(0),
        hihat: new Array(STEPS_PER_BAR).fill(0),
      });
    }
    bars.get(barIndex)[track][step] = 1;
  }

  // Descartar el primer y último bar (cuenta/cola incompletas) y bars vacíos.
  const indices = [...bars.keys()].sort((a, b) => a - b);
  const usable = indices.slice(1, Math.max(1, indices.length - 1));
  const out = [];
  for (const bi of usable) {
    const b = bars.get(bi);
    const total = b.kick.reduce((s, v) => s + v, 0) + b.snare.reduce((s, v) => s + v, 0) + b.hihat.reduce((s, v) => s + v, 0);
    if (total >= 2) out.push(b); // descarta bars casi vacíos
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv);
  const grooveDir = path.resolve(REPO_ROOT, args.dir || DEFAULT_GROOVE_DIR);
  const sourceLabel = args.sourceLabel || defaultSourceLabel(grooveDir);
  if (!fs.existsSync(grooveDir)) {
    console.error(`[groove] No existe ${grooveDir}. Descarga el dataset solo-MIDI primero (GMD o E-GMD).`);
    process.exit(1);
  }
  console.log(`[groove] Fuente: ${grooveDir}`);

  const rows = readInfoRows(grooveDir).filter((r) => r.timeSig === '4-4' && r.beatType === 'beat');
  console.log(`[groove] Filas 4-4 beat: ${rows.length}`);

  // genero → { kick:[], snare:[], hihat:[] }
  const byGenre = Object.create(null);
  const ensure = (g) => (byGenre[g] || (byGenre[g] = { kick: [], snare: [], hihat: [] }));
  let filesUsed = 0;

  for (const row of rows) {
    const style = row.style.split('/')[0];
    const genres = STYLE_TO_GENRES[style];
    if (!genres) continue;
    const patterns = midiToBarPatterns(path.join(grooveDir, row.midiFile));
    if (patterns.length === 0) continue;
    filesUsed += 1;
    for (const g of genres) {
      const bucket = ensure(g);
      for (const b of patterns) {
        bucket.kick.push(b.kick);
        bucket.snare.push(b.snare);
        bucket.hihat.push(b.hihat);
      }
    }
  }

  // Cap por género+track (muestreo aleatorio para no inflar el corpus).
  const sample = (arr, n) => {
    if (arr.length <= n) return arr;
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, n);
  };

  const genresOut = Object.create(null);
  const summary = {};
  for (const g of Object.keys(byGenre)) {
    genresOut[g] = {
      kick: sample(byGenre[g].kick, args.limitPerGenre),
      snare: sample(byGenre[g].snare, args.limitPerGenre),
      hihat: sample(byGenre[g].hihat, args.limitPerGenre),
    };
    summary[g] = genresOut[g].kick.length;
  }

  const output = {
    _meta: {
      source: sourceLabel,
      sourceDir: path.relative(REPO_ROOT, grooveDir),
      description: 'Patrones de batería de 16 pasos por (genero, track) ingestados de grooves 4/4.',
      stepsPerBar: STEPS_PER_BAR,
      filesUsed,
      createdAt: new Date().toISOString(),
    },
    genres: genresOut,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[groove] Archivos usados: ${filesUsed}`);
  console.log(`[groove] Patrones por género:`, summary);
  console.log(`[groove] Salida: ${OUT_PATH}`);
}

main();

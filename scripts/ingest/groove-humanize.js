#!/usr/bin/env node
/**
 * Extrae plantillas de HUMANIZACIÓN (velocity + micro-timing por paso) del
 * Groove MIDI Dataset → formato GROOVE_TEMPLATES (velocity[16] + timing[16]).
 *
 * Para cada género, agrega sobre todos los hits (kick/snare/hihat) de los
 * grooves 4/4:
 *   - velocity[step] = velocity media en ese paso / velocity media global
 *     → multiplicador (acentos > 1, ghost notes < 1). Lo que aplica
 *       applyGrooveToVelocities().
 *   - timing[step]   = desviación media respecto a la rejilla, en FRACCIÓN de
 *     paso (humanos adelantan/atrasan). Lo que devuelve getTimingOffsetsForGenre().
 *
 * Fuente: Groove MIDI (GMD) o Expanded Groove MIDI (E-GMD), ambos Magenta CC BY 4.0
 * y drop-in intercambiables (mismo info.csv + estructura de carpetas).
 *
 * Salida: assets/models/groove-templates-v1.json
 * Uso:  node scripts/ingest/groove-humanize.js [--dir data-raw/e-gmd]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { parseMidi } = require('./lib/midi-parser.js');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_GROOVE_DIR = 'data-raw/groove';
const OUT_PATH = path.join(REPO_ROOT, 'assets/models/groove-templates-v1.json');
const STEPS_PER_BAR = 16;

function parseArgs(argv) {
  const args = { dir: null, sourceLabel: null };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--dir') args.dir = argv[++i];
    else if (argv[i] === '--source-label') args.sourceLabel = argv[++i];
  }
  return args;
}

// CC BY 4.0 exige citar la fuente; se autodetecta por el nombre del directorio.
function defaultSourceLabel(grooveDir) {
  const base = path.basename(grooveDir).toLowerCase();
  if (base.includes('e-gmd') || base.includes('egmd') || base.includes('expanded')) {
    return 'Expanded Groove MIDI Dataset (E-GMD, Google Magenta), CC BY 4.0';
  }
  return 'Groove MIDI Dataset (Google Magenta), CC BY 4.0';
}

const DRUM_NOTES = new Set([35, 36, 37, 38, 39, 40, 22, 26, 42, 44, 46]);
const STYLE_TO_GENRES = {
  rock: ['rock'], punk: ['punk'], pop: ['pop'], reggae: ['reggae'],
  hiphop: ['hiphop', 'lofi'], funk: ['funk'], soul: ['funk'], neworleans: ['funk'],
  gospel: ['funk'], afrobeat: ['funk'], jazz: ['jazz'], latin: ['latin'],
  afrocuban: ['latin'], blues: ['blues'], country: ['rock'],
};

function readInfoRows(grooveDir) {
  const csv = fs.readFileSync(path.join(grooveDir, 'info.csv'), 'utf8').trim().split('\n');
  const header = csv[0].split(',');
  const idx = (n) => header.indexOf(n);
  return csv.slice(1).map((line) => {
    const c = line.split(',');
    return { style: c[idx('style')] || '', beatType: c[idx('beat_type')] || '', timeSig: c[idx('time_signature')] || '', midiFile: c[idx('midi_filename')] || '' };
  });
}

function main() {
  const args = parseArgs(process.argv);
  const grooveDir = path.resolve(REPO_ROOT, args.dir || DEFAULT_GROOVE_DIR);
  const sourceLabel = args.sourceLabel || defaultSourceLabel(grooveDir);
  if (!fs.existsSync(grooveDir)) { console.error(`[humanize] No existe ${grooveDir} (GMD o E-GMD)`); process.exit(1); }
  console.log(`[humanize] Fuente: ${grooveDir}`);
  const rows = readInfoRows(grooveDir).filter((r) => r.timeSig === '4-4' && r.beatType === 'beat');

  // Acumuladores por género: por paso, suma de velocity y de desviación de timing.
  const acc = Object.create(null);
  const ensure = (g) => acc[g] || (acc[g] = {
    velSum: new Array(STEPS_PER_BAR).fill(0),
    velCount: new Array(STEPS_PER_BAR).fill(0),
    devSum: new Array(STEPS_PER_BAR).fill(0),
    devCount: new Array(STEPS_PER_BAR).fill(0),
  });

  for (const row of rows) {
    const style = row.style.split('/')[0];
    const genres = STYLE_TO_GENRES[style];
    if (!genres) continue;
    let parsed;
    try { parsed = parseMidi(fs.readFileSync(path.join(grooveDir, row.midiFile))); } catch (e) { continue; }
    const { ticksPerQuarter, notes } = parsed;
    if (!ticksPerQuarter) continue;
    const stepTicks = (ticksPerQuarter * 4) / STEPS_PER_BAR;

    for (const ev of notes) {
      if (ev.velocity < 8 || !DRUM_NOTES.has(ev.note)) continue;
      const exact = ev.tick / stepTicks;       // posición en pasos (real)
      const nearest = Math.round(exact);
      const step = ((nearest % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
      const dev = exact - nearest;              // desviación en fracción de paso
      // descartar outliers de timing (fills/errores de cuantización)
      if (Math.abs(dev) > 0.5) continue;
      for (const g of genres) {
        const a = ensure(g);
        a.velSum[step] += ev.velocity / 127;
        a.velCount[step] += 1;
        a.devSum[step] += dev;
        a.devCount[step] += 1;
      }
    }
  }

  const genres = Object.create(null);
  const summary = {};
  for (const g of Object.keys(acc)) {
    const a = acc[g];
    const totalVel = a.velSum.reduce((s, v) => s + v, 0);
    const totalCount = a.velCount.reduce((s, v) => s + v, 0);
    const globalMeanVel = totalCount > 0 ? totalVel / totalCount : 0.7;
    const velocity = a.velSum.map((sum, i) => {
      if (a.velCount[i] === 0) return 1;
      const mean = sum / a.velCount[i];
      return Math.max(0.55, Math.min(1.3, mean / globalMeanVel)); // multiplicador
    });
    const timing = a.devSum.map((sum, i) => {
      if (a.devCount[i] === 0) return 0;
      return Math.max(-0.15, Math.min(0.4, sum / a.devCount[i])); // fracción de paso
    });
    genres[g] = {
      velocity: velocity.map((v) => +v.toFixed(3)),
      timing: timing.map((v) => +v.toFixed(3)),
    };
    summary[g] = totalCount;
  }

  const output = {
    _meta: {
      source: sourceLabel,
      sourceDir: path.relative(REPO_ROOT, grooveDir),
      description: 'Plantillas de humanización (velocity multiplicador + micro-timing en fracción de paso) aprendidas de grooves 4/4 reales.',
      stepsPerBar: STEPS_PER_BAR,
      createdAt: new Date().toISOString(),
    },
    genres,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2));
  console.log(`[humanize] Hits agregados por género:`, summary);
  console.log(`[humanize] Salida: ${OUT_PATH}`);
}

main();

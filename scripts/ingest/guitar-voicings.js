#!/usr/bin/env node
/**
 * Ingesta GuitarSet (CC BY 4.0) → voicings de guitarra + feel de rasgueo APRENDIDOS.
 *
 * Hoy los voicings y el strumming de la guitarra del AutoDJ son AUTORADOS a mano
 * (apply-voicing.js / clip-strum-profile.js). Esto los extrae de guitarra real:
 *   - GuitarSet graba 6 cuerdas por separado (pickup hexafónico) y anota, por
 *     archivo .jams: 6× note_midi (una por cuerda, data_source 0..5) + chord (Harte).
 *   - Para cada acorde tocado, junta las notas que suenan en las 6 cuerdas → el
 *     VOICING real (offsets en semitonos desde el bajo) y el SPREAD del rasgueo
 *     (Δt entre la primera y la última cuerda) + su dirección (down/up).
 *   - Agrega por CALIDAD de acorde (maj/min/7/min7/maj7/…) y emite los voicings más
 *     frecuentes + el feel medio de strum.
 *
 * Fuente: anotaciones JAMS de https://zenodo.org/records/3371780 (CC BY 4.0),
 *   descomprimidas en data-raw/guitarset/ (el extractor las busca recursivamente).
 *   Mismo formato JAMS que parsea choco-billboard.js (annotations[].data[]).
 *
 * Salida: assets/training/guitar-voicings.json
 * Uso:  node scripts/ingest/guitar-voicings.js [--dir data-raw/guitarset]
 *         [--top 6] [--strum-window 0.06]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_DIR = 'data-raw/guitarset';
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/guitar-voicings.json');
const SOURCE_LABEL = 'GuitarSet (Xi, Bittner, Pauwels, Ye, Bello — NYU MARL), CC BY 4.0';

// Pitch class de la nota raíz (Harte: "C", "A#", "Bb"...).
const NOTE_TO_PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

function parseArgs(argv) {
  const args = { dir: null, top: 6, strumWindow: 0.06 };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--dir') args.dir = argv[++i];
    else if (argv[i] === '--top') args.top = parseInt(argv[++i], 10) || 6;
    else if (argv[i] === '--strum-window') args.strumWindow = parseFloat(argv[++i]) || 0.06;
  }
  return args;
}

function findJamsFiles(rootDir) {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.toLowerCase().endsWith('.jams')) found.push(full);
    }
  };
  walk(rootDir);
  return found;
}

// "C:maj", "A:min7", "F#:7" → { pc, quality }. Acordes sin sentido (N/X) → null.
function parseChord(value) {
  if (!value || value === 'N' || value === 'X') return null;
  const colon = value.indexOf(':');
  const rootPart = colon === -1 ? value : value.slice(0, colon);
  let quality = colon === -1 ? 'maj' : value.slice(colon + 1).split('/')[0]; // ignora inversión "/3"
  // Power chord en notación de intervalos explícitos de Harte: "(1,5)".
  if (quality === '(1,5)') {
    quality = '5';
  } else if (quality.includes('(')) {
    // Extensiones/omisiones entre paréntesis ("maj7(*1)", "7(#9,*5)", "sus2(b7)")
    // → agregar con su calidad BASE; antes cada variante era una calidad aparte
    // que el sampler nunca consumía.
    const baseQuality = quality.slice(0, quality.indexOf('('));
    if (!baseQuality) return null; // intervalos puros sin calidad nombrada ("(1,5,6)")
    quality = baseQuality;
  }
  const pc = NOTE_TO_PC[rootPart];
  if (pc == null) return null;
  return { pc, quality };
}

const annotationsByNamespace = (jams, namespace) => (jams.annotations || []).filter((a) => a.namespace === namespace);
const stringIndexOf = (annotation) => {
  const ds = annotation.annotation_metadata && annotation.annotation_metadata.data_source;
  return ds != null ? parseInt(ds, 10) : null;
};

function main() {
  const args = parseArgs(process.argv);
  const rootDir = path.resolve(REPO_ROOT, args.dir || DEFAULT_DIR);
  if (!fs.existsSync(rootDir)) {
    console.error(`[guitar] No existe ${rootDir}. Descarga las anotaciones de GuitarSet:`);
    console.error('         https://zenodo.org/records/3371780  → descomprime en data-raw/guitarset/');
    process.exit(1);
  }
  const files = findJamsFiles(rootDir);
  console.log(`[guitar] Archivos .jams: ${files.length}`);

  // Por calidad: Map fingerprint(offsets) → { offsets, bassIsRoot, count }; + acumuladores de strum.
  const byQuality = Object.create(null);
  const strum = { spreadSum: 0, spreadCount: 0, downCount: 0, dirCount: 0 };
  let chordsUsed = 0;

  for (const file of files) {
    let jams;
    try { jams = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { continue; }

    // 6 voces note_midi por cuerda (data_source 0..5).
    const strings = new Array(6).fill(null);
    for (const ann of annotationsByNamespace(jams, 'note_midi')) {
      const idx = stringIndexOf(ann);
      if (idx != null && idx >= 0 && idx < 6) strings[idx] = ann.data || [];
    }
    if (strings.every((s) => !s)) continue;

    // Acorde "performed" (index 1) = lo que el guitarrista TOCÓ de verdad
    // (incluye maj7/min7/9/sus/power...); la "instructed" (index 0) solo tiene las
    // 4 calidades del guion del experimento. Fallback a instructed si falta.
    const chordAnns = annotationsByNamespace(jams, 'chord');
    const chordData = (chordAnns[1] && chordAnns[1].data) || (chordAnns[0] && chordAnns[0].data) || [];

    for (const chord of chordData) {
      const parsed = parseChord(chord.value);
      if (!parsed) continue;
      const start = Number(chord.time) || 0;
      const duration = Number(chord.duration) || 0;
      // Segmento COMPLETO del acorde. Antes solo se miraba el primer rasgueo
      // (ventana de 150ms desde el inicio del segmento) → se perdía ~90% de los
      // rasgueos y calidades enteras (min7/maj7) quedaban sin datos.
      const segmentEnd = duration > 0 ? start + duration : start + 0.15;

      // Todas las notas del segmento (6 cuerdas), ordenadas por onset.
      const segmentNotes = [];
      for (let stringIdx = 0; stringIdx < 6; stringIdx += 1) {
        if (!strings[stringIdx]) continue;
        for (const note of strings[stringIdx]) {
          const onset = Number(note.time) || 0;
          if (onset >= start && onset < segmentEnd) {
            segmentNotes.push({ onset, midi: Math.round(Number(note.value) || 0), stringIdx });
          }
        }
      }
      segmentNotes.sort((a, b) => a.onset - b.onset);

      // Clusterizar por onset: un rasgueo = notas encadenadas a <80ms de la
      // anterior (el spread medio de un strum real ronda 20ms).
      const strumClusters = [];
      let currentCluster = null;
      for (const note of segmentNotes) {
        if (!currentCluster || note.onset - currentCluster[currentCluster.length - 1].onset > 0.08) {
          currentCluster = [];
          strumClusters.push(currentCluster);
        }
        currentCluster.push(note);
      }

      for (const cluster of strumClusters) {
        // Una nota por cuerda (la primera del rasgueo).
        const noteByString = new Map();
        for (const note of cluster) {
          if (!noteByString.has(note.stringIdx)) noteByString.set(note.stringIdx, note);
        }
        const voiced = [...noteByString.values()];
        if (voiced.length < 3) continue; // necesitamos un acorde, no una nota suelta

        voiced.sort((a, b) => a.midi - b.midi);
        const bass = voiced[0].midi;
        const offsets = voiced.map((v) => v.midi - bass);
        const bassIsRoot = ((bass % 12) + 12) % 12 === parsed.pc;

        const quality = byQuality[parsed.quality] || (byQuality[parsed.quality] = new Map());
        const fingerprint = offsets.join(',') + (bassIsRoot ? '|R' : '|i');
        const entry = quality.get(fingerprint) || { offsets, bassIsRoot, count: 0 };
        entry.count += 1;
        quality.set(fingerprint, entry);
        chordsUsed += 1;

        // Strum: spread (Δt grave→agudo) y dirección.
        const onsets = voiced.map((v) => v.onset);
        const spread = Math.max(...onsets) - Math.min(...onsets);
        if (spread <= args.strumWindow) {
          strum.spreadSum += spread; strum.spreadCount += 1;
          // downstroke = la cuerda grave (menor midi) suena ANTES que la aguda.
          const bassOnset = voiced[0].onset, trebleOnset = voiced[voiced.length - 1].onset;
          if (bassOnset !== trebleOnset) { strum.dirCount += 1; if (bassOnset < trebleOnset) strum.downCount += 1; }
        }
      }
    }
  }

  // Top-K voicings por calidad.
  const outByQuality = Object.create(null);
  for (const quality of Object.keys(byQuality)) {
    const sorted = [...byQuality[quality].values()].sort((a, b) => b.count - a.count).slice(0, args.top);
    if (sorted.length) outByQuality[quality] = sorted;
  }

  const output = {
    _meta: {
      source: SOURCE_LABEL,
      sourceDir: path.relative(REPO_ROOT, rootDir),
      description: 'Voicings de guitarra (offsets en semitonos desde el bajo) por calidad de acorde + feel de rasgueo, aprendidos de GuitarSet.',
      filesUsed: files.length,
      chordsUsed,
      createdAt: new Date().toISOString(),
    },
    strum: {
      spreadMsMean: strum.spreadCount ? +((strum.spreadSum / strum.spreadCount) * 1000).toFixed(1) : null,
      downRatio: strum.dirCount ? +(strum.downCount / strum.dirCount).toFixed(3) : null,
    },
    byQuality: outByQuality,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[guitar] Acordes usados: ${chordsUsed} · calidades: ${Object.keys(outByQuality).length} · strum spread medio: ${output.strum.spreadMsMean} ms (down ${output.strum.downRatio})`);
  console.log(`[guitar] Salida: ${path.relative(REPO_ROOT, OUT_PATH)}`);
}

main();

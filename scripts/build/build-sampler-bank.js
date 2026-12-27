#!/usr/bin/env node
/**
 * Construye un banco de sampler simple (un dir de WAVs con nota en el nombre) → mp3 + manifest.
 * Genérico: parsea la nota del nombre (C3, A#2/Asharp2…), convierte a mp3 (peso) y genera el
 * manifest con zonas contiguas (midi..midiHigh) sin huecos.
 *
 * Uso: node scripts/build/build-sampler-bank.js <rawDir> <outName> "<Label>"
 *   rawDir  = carpeta con los .wav (relativa al repo)
 *   outName = id del banco (carpeta ready-lite/<outName> + <outName>-manifest.json)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const repo = path.resolve(__dirname, '..', '..');
const rawDir = path.join(repo, process.argv[2] || '');
const outName = process.argv[3];
const label = process.argv[4] || outName;
if (!fs.existsSync(rawDir) || !outName) { console.error('Uso: build-sampler-bank.js <rawDir> <outName> "<Label>"'); process.exit(2); }

const outDir = path.join(repo, 'assets/multisamples/ready-lite', outName);
const manifestPath = path.join(repo, 'assets/multisamples', `${outName}-manifest.json`);
fs.mkdirSync(outDir, { recursive: true });

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function notaAMidi(nombre) {
  const m = nombre.match(/_([A-G])(sharp|b)?(\d)_/);
  if (!m) return null;
  let midi = (Number(m[3]) + 1) * 12 + PC[m[1]];
  if (m[2] === 'sharp') midi += 1;
  if (m[2] === 'b') midi -= 1;
  return midi;
}

const porMidi = {};
for (const f of fs.readdirSync(rawDir)) {
  if (!f.endsWith('.wav')) continue;
  const midi = notaAMidi(f);
  if (midi == null) { console.warn('  (sin nota)', f); continue; }
  if (!porMidi[midi]) porMidi[midi] = path.join(rawDir, f);
}
const orden = Object.keys(porMidi).map(Number).sort((a, b) => a - b);
if (!orden.length) { console.error('Sin muestras parseables en', rawDir); process.exit(1); }

const files = [];
orden.forEach((midi, i) => {
  const out = `${outName}-${midi}.mp3`;
  execSync(`ffmpeg -y -loglevel error -i "${porMidi[midi]}" -ac 1 -ar 44100 -b:a 128k "${path.join(outDir, out)}"`);
  const midiHigh = i < orden.length - 1 ? orden[i + 1] - 1 : 127;
  files.push({ file: `assets/multisamples/ready-lite/${outName}/${out}`, midi, midiLow: i === 0 ? 0 : midi, midiHigh, velLow: 1, velHigh: 127 });
});

const rootMidi = orden[Math.floor(orden.length / 2)];
fs.writeFileSync(manifestPath, JSON.stringify({ name: label, rootMidi, files }, null, 2) + '\n');
console.log(`✓ ${outName}: ${files.length} zonas (MIDI ${orden[0]}-${orden[orden.length - 1]}) → ${path.relative(repo, manifestPath)}`);

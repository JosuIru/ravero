#!/usr/bin/env node
/**
 * Construye el banco "strings-ensemble" combinando las secciones susVib de VSCO-2 CE
 * (CC0): cello (grave) → viola (medio) → violin (agudo) = un sampler de cuerda de rango
 * completo para el pad sinfónico de classical/orchestral/cinematic.
 *
 * v2 (2026-08-23): el banco salía con 15 notas porque cada sección se recortaba a un
 * registro fijo y se tiraba el resto. Ahora entran TODAS las notas de las tres secciones
 * (~37 distintas, paso 2-3 st): por cada MIDI se prefiere la sección de su registro
 * (cello ≤52, viola 53-66, violín ≥67) y si esa no la tiene, la que la tenga. Y los
 * sufijos `_v1/_v2/_v3` de VSCO son CAPAS DE DINÁMICA, no round-robins: v1 → capa suave
 * (1-63), v2/v3 → fuerte (64-127). FLAC mono normalizado a RMS −17,5 (patrón Philharmonia).
 *
 * OCTAVA: los nombres de VSCO van una octava BAJO la altura real (medido por HPS en las
 * 37 notas: offset +12 uniforme; "violin G2" suena G3 = 196 Hz). Se suma 12.
 *
 * Uso: node scripts/build/build-strings-ensemble.js   (requiere ffmpeg;
 *      raw en assets/multisamples/raw/vsco-strings/{violin,viola,cello}/)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const repo = path.resolve(__dirname, '..', '..');
const rawDir = path.join(repo, 'assets/multisamples/raw/vsco-strings');
const outDir = path.join(repo, 'assets/multisamples/ready-lite/strings-ensemble');
const manifestPath = path.join(repo, 'assets/multisamples/strings-ensemble-manifest.json');
const TARGET_RMS_DB = -17.5;
const OCTAVA_VSCO = 12;
fs.mkdirSync(outDir, { recursive: true });
for (const viejo of fs.readdirSync(outDir)) fs.unlinkSync(path.join(outDir, viejo));

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function notaAMidi(nombreArchivo) {
  const m = nombreArchivo.match(/_([A-G])(#|b|sharp)?(\d)_v(\d)/);
  if (!m) return null;
  let midi = (Number(m[3]) + 1) * 12 + PC[m[1]];
  if (m[2] === '#' || m[2] === 'sharp') midi += 1;
  if (m[2] === 'b') midi -= 1;
  return { midi: midi + OCTAVA_VSCO, capa: Number(m[4]) === 1 ? 'soft' : 'loud' };
}
// Sección preferida por registro; las demás entran si la preferida no tiene la nota.
function preferencia(midi) {
  if (midi <= 52) return ['cello', 'viola', 'violin'];
  if (midi <= 66) return ['viola', 'cello', 'violin'];
  return ['violin', 'viola', 'cello'];
}
function rmsDb(wav) {
  const salida = execSync(`ffmpeg -v info -i "${wav}" -af astats=measure_overall=RMS_level:measure_perchannel=none -f null - 2>&1 || true`).toString();
  const linea = salida.split('\n').find((l) => l.includes('RMS level dB'));
  const valor = linea ? Number(linea.trim().split(/\s+/).pop()) : NaN;
  return Number.isFinite(valor) ? valor : null;
}

// catálogo: midi → capa → {sec, wav}
const catalogo = new Map();
for (const sec of ['cello', 'viola', 'violin']) {
  const dir = path.join(rawDir, sec);
  if (!fs.existsSync(dir)) continue;
  for (const archivo of fs.readdirSync(dir)) {
    if (!archivo.endsWith('.wav')) continue;
    const nota = notaAMidi(archivo);
    if (!nota) continue;
    if (!catalogo.has(nota.midi)) catalogo.set(nota.midi, { soft: [], loud: [] });
    catalogo.get(nota.midi)[nota.capa].push({ sec, wav: path.join(dir, archivo) });
  }
}
if (!catalogo.size) { console.error('Sin muestras. ¿Descargaste vsco-strings?'); process.exit(1); }

const CAPAS = [['soft', 1, 63], ['loud', 64, 127]];
const files = [];
const porSeccion = {};
const midis = [...catalogo.keys()].sort((a, b) => a - b);
for (const midi of midis) {
  const candidatos = catalogo.get(midi);
  for (const [capa, velLow, velHigh] of CAPAS) {
    const lista = candidatos[capa].length ? candidatos[capa] : candidatos[capa === 'soft' ? 'loud' : 'soft'];
    if (!lista.length) continue;
    const orden = preferencia(midi);
    const elegido = lista.slice().sort((a, b) => orden.indexOf(a.sec) - orden.indexOf(b.sec))[0];
    const nombre = `strings-${midi}-${capa}.flac`;
    const destino = path.join(outDir, nombre);
    const rms = rmsDb(elegido.wav);
    const ganancia = rms === null ? 0 : TARGET_RMS_DB - rms;
    execSync(`ffmpeg -y -loglevel error -i "${elegido.wav}" -ac 1 -ar 44100 -af "volume=${ganancia.toFixed(2)}dB" -c:a flac "${destino}"`);
    files.push({ file: `assets/multisamples/ready-lite/strings-ensemble/${nombre}`, midi, midiHigh: midi, velLow, velHigh });
    porSeccion[elegido.sec] = (porSeccion[elegido.sec] || 0) + 1;
  }
}

const rootMidi = midis[Math.floor(midis.length / 2)];
fs.writeFileSync(manifestPath, JSON.stringify({
  name: 'Strings Ensemble (VSCO-2 CE, CC0 — 2 capas)',
  rootMidi,
  velocityLayers: true,
  license: 'CC0 1.0 (VSCO-2 Community Edition, github.com/sgossner/VSCO-2-CE)',
  source: 'scripts/build/build-strings-ensemble.js v2 (raw/vsco-strings, gitignored); nombres VSCO +12 (medido HPS)',
  files,
}, null, 1) + '\n');
console.log(`✓ ${midis.length} notas (MIDI ${midis[0]}-${midis[midis.length - 1]}), ${files.length} archivos → ${path.relative(repo, manifestPath)}`);
console.log('  archivos por sección:', porSeccion);

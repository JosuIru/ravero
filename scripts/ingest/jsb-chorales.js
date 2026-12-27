#!/usr/bin/env node
/**
 * Ingesta JSB Chorales (corales de Bach, dominio público) → melody-corpus.
 *
 * Fuente: jsb-chorales-16th.json (czhuang/JSB-Chorales-dataset). Cada coral es
 *   una lista de pasos en rejilla de 16avos; cada paso = [S, A, T, B] (4 voces
 *   MIDI). El soprano (S) es la melodía; las 4 voces dan el acorde.
 *
 * Produce frases "grado:duración" por (género, acorde-romano): el soprano
 * relativo a la tónica (grados), segmentado en bares de 16 pasos, etiquetado
 * con el acorde detectado por tríada. Material clásico/coral → géneros ambient
 * y dark (melodía estable y armónica, no ritmo moderno).
 *
 * Uso:  node scripts/ingest/jsb-chorales.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(REPO_ROOT, 'data-raw/jsb/jsb-chorales-16th.json');
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/ingested/jsb-melody.json');
const STEPS_PER_BAR = 16;
const TARGET_GENRES = ['ambient', 'dark'];

const SEMI_TO_DEGREE = ['1', 'b9', '2', 'b3', '3', '4', '#4', '5', '#5', '6', 'b7', '7'];
const SEMI_TO_ROMAN = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'];

// Detecta el acorde (root pc + calidad) de un conjunto de pitch-classes probando
// cada pc como raíz y puntuando cuántas notas de la tríada están presentes.
function detectChord(pcs) {
  const set = new Set(pcs);
  let best = null;
  for (const root of set) {
    const hasMajor3 = set.has((root + 4) % 12);
    const hasMinor3 = set.has((root + 3) % 12);
    const hasFifth = set.has((root + 7) % 12);
    let score = 0;
    if (hasMajor3 || hasMinor3) score += 2;
    if (hasFifth) score += 1;
    if (set.has(root)) score += 1;
    const minor = hasMinor3 && !hasMajor3;
    if (!best || score > best.score) best = { root, minor, score };
  }
  return best;
}

function romanFor(rootPc, tonicPc, minor) {
  const semi = (((rootPc - tonicPc) % 12) + 12) % 12;
  let roman = SEMI_TO_ROMAN[semi];
  if (minor) roman = roman.toLowerCase();
  return roman;
}

// Estima la tónica: pitch-class del bajo en el último paso (los corales cadencian
// en la tónica). Fallback: bajo más frecuente.
function estimateTonic(chorale) {
  const last = chorale[chorale.length - 1];
  if (last && Number.isFinite(last[3])) return ((last[3] % 12) + 12) % 12;
  const counts = new Array(12).fill(0);
  for (const step of chorale) if (Number.isFinite(step[3])) counts[step[3] % 12] += 1;
  return counts.indexOf(Math.max(...counts));
}

function normalizePhrase(tokens) {
  const parsed = tokens.map((t) => { const [d, dur] = t.split(':'); return { d, dur: Number(dur) }; });
  const sum = parsed.reduce((s, x) => s + x.dur, 0);
  if (sum === 0) return null;
  parsed[parsed.length - 1].dur += STEPS_PER_BAR - sum;
  if (parsed[parsed.length - 1].dur < 1) return null;
  if (parsed.reduce((s, x) => s + x.dur, 0) !== STEPS_PER_BAR) return null;
  return parsed.map((x) => `${x.d}:${x.dur}`);
}

function choraleToPhrases(chorale, tonicPc) {
  const phrases = [];
  const nBars = Math.floor(chorale.length / STEPS_PER_BAR);
  for (let bar = 0; bar < nBars; bar++) {
    const base = bar * STEPS_PER_BAR;
    // Acorde del bar: detectado en el downbeat.
    const downbeatPcs = chorale[base].filter(Number.isFinite).map((p) => ((p % 12) + 12) % 12);
    const chord = detectChord(downbeatPcs);
    if (!chord) continue;
    const roman = romanFor(chord.root, tonicPc, chord.minor);
    // Soprano → runs de nota igual (duración).
    const tokens = [];
    let prevPitch = null, runLen = 0;
    const flush = () => {
      if (prevPitch !== null && runLen > 0) {
        const semi = (((prevPitch - tonicPc) % 12) + 12) % 12;
        tokens.push(`${SEMI_TO_DEGREE[semi]}:${runLen}`);
      }
    };
    for (let i = 0; i < STEPS_PER_BAR; i++) {
      const sop = chorale[base + i] && chorale[base + i][0];
      if (!Number.isFinite(sop)) { runLen += 1; continue; }
      if (sop === prevPitch) { runLen += 1; }
      else { flush(); prevPitch = sop; runLen = 1; }
    }
    flush();
    if (tokens.length >= 2) {
      const fixed = normalizePhrase(tokens);
      if (fixed) phrases.push({ chord: roman, phrase: fixed });
    }
  }
  return phrases;
}

function main() {
  if (!fs.existsSync(SRC)) { console.error(`[jsb] No existe ${SRC}`); process.exit(1); }
  const data = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const chorales = [].concat(data.train || [], data.valid || [], data.test || []);

  const byChord = Object.create(null);
  let used = 0;
  for (const chorale of chorales) {
    if (!Array.isArray(chorale) || chorale.length < STEPS_PER_BAR) continue;
    const tonicPc = estimateTonic(chorale);
    const phrases = choraleToPhrases(chorale, tonicPc);
    if (phrases.length) used += 1;
    for (const { chord, phrase } of phrases) (byChord[chord] || (byChord[chord] = [])).push(phrase);
  }

  const genres = Object.create(null);
  const summary = {};
  for (const g of TARGET_GENRES) {
    genres[g] = {};
    for (const chord of Object.keys(byChord)) genres[g][chord] = byChord[chord];
  }
  for (const chord of Object.keys(byChord)) summary[chord] = byChord[chord].length;

  const output = {
    _meta: {
      source: 'JSB Chorales (J.S. Bach, dominio público) — czhuang/JSB-Chorales-dataset',
      description: 'Frases melódicas (soprano) "grado:duración" por acorde, de corales en rejilla 16avo.',
      tokenFormat: 'degree:duration', stepsPerBar: STEPS_PER_BAR,
      choralesUsed: used, targetGenres: TARGET_GENRES, createdAt: new Date().toISOString(),
    },
    genres,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[jsb] Corales usados: ${used}/${chorales.length}`);
  console.log(`[jsb] Frases por acorde:`, summary);
  console.log(`[jsb] Salida: ${OUT_PATH}`);
}

main();

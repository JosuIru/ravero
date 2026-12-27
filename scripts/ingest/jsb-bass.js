#!/usr/bin/env node
/**
 * Ingesta la VOZ DE BAJO de los corales de Bach (JSB, dominio público) →
 * bass-corpus. Igual que jsb-chorales.js pero usando la voz B (índice 3): la
 * línea de bajo funcional de Bach (fundamentales, quintas, notas de paso).
 *
 * Produce frases "grado:duración" por (género, acorde-romano), grados relativos
 * a la tónica. Material clásico → bajo aprendido para ambient y dark (lento,
 * funcional). Salida: assets/training/bass-corpus.json (formato melody-corpus).
 *
 * Uso:  node scripts/ingest/jsb-bass.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(REPO_ROOT, 'data-raw/jsb/jsb-chorales-16th.json');
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/bass-corpus.json');
const STEPS = 16;
// El bajo de Bach es funcional/voice-led (walking tonal). Encaja en géneros
// acústicos/tonales de bajo "real": ambient/dark (lento), blues (walking 12-bar)
// y lofi (jazzy/walking). NO se extiende a reggae/ska/funk/electrónica: su bajo
// es idiomáticamente muy distinto (offbeat/sincopado/synth) y lo cubre mejor el
// bajo procedural (bass-movement).
const TARGET_GENRES = ['ambient', 'dark', 'blues', 'lofi'];
const SEMI_TO_DEGREE = ['1', 'b9', '2', 'b3', '3', '4', '#4', '5', '#5', '6', 'b7', '7'];
const SEMI_TO_ROMAN = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'];

function detectChord(pcs) {
  const set = new Set(pcs);
  let best = null;
  for (const root of set) {
    const hasMaj3 = set.has((root + 4) % 12), hasMin3 = set.has((root + 3) % 12), has5 = set.has((root + 7) % 12);
    let score = 0;
    if (hasMaj3 || hasMin3) score += 2;
    if (has5) score += 1;
    if (set.has(root)) score += 1;
    if (!best || score > best.score) best = { root, minor: hasMin3 && !hasMaj3, score };
  }
  return best;
}
function romanFor(rootPc, tonicPc, minor) {
  const semi = (((rootPc - tonicPc) % 12) + 12) % 12;
  const r = SEMI_TO_ROMAN[semi];
  return minor ? r.toLowerCase() : r;
}
function estimateTonic(ch) {
  const last = ch[ch.length - 1];
  if (last && Number.isFinite(last[3])) return ((last[3] % 12) + 12) % 12;
  return 0;
}
function normalizePhrase(tokens) {
  const p = tokens.map((t) => { const [d, dur] = t.split(':'); return { d, dur: Number(dur) }; });
  const sum = p.reduce((s, x) => s + x.dur, 0);
  if (sum === 0) return null;
  p[p.length - 1].dur += STEPS - sum;
  if (p[p.length - 1].dur < 1) return null;
  if (p.reduce((s, x) => s + x.dur, 0) !== STEPS) return null;
  return p.map((x) => `${x.d}:${x.dur}`);
}

function choraleToBassPhrases(ch, tonicPc) {
  const phrases = [];
  const nBars = Math.floor(ch.length / STEPS);
  for (let bar = 0; bar < nBars; bar++) {
    const base = bar * STEPS;
    const chord = detectChord(ch[base].filter(Number.isFinite).map((p) => ((p % 12) + 12) % 12));
    if (!chord) continue;
    const roman = romanFor(chord.root, tonicPc, chord.minor);
    const tokens = [];
    let prev = null, run = 0;
    const flush = () => { if (prev !== null && run > 0) { const semi = (((prev - tonicPc) % 12) + 12) % 12; tokens.push(`${SEMI_TO_DEGREE[semi]}:${run}`); } };
    for (let i = 0; i < STEPS; i++) {
      const bass = ch[base + i] && ch[base + i][3]; // voz B (índice 3)
      if (!Number.isFinite(bass)) { run += 1; continue; }
      if (bass === prev) { run += 1; } else { flush(); prev = bass; run = 1; }
    }
    flush();
    if (tokens.length >= 2) { const fixed = normalizePhrase(tokens); if (fixed) phrases.push({ chord: roman, phrase: fixed }); }
  }
  return phrases;
}

function main() {
  if (!fs.existsSync(SRC)) { console.error(`[jsb-bass] No existe ${SRC}`); process.exit(1); }
  const data = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const chorales = [].concat(data.train || [], data.valid || [], data.test || []);
  const byChord = Object.create(null);
  let used = 0;
  for (const ch of chorales) {
    if (!Array.isArray(ch) || ch.length < STEPS) continue;
    const tonicPc = estimateTonic(ch);
    const phrases = choraleToBassPhrases(ch, tonicPc);
    if (phrases.length) used += 1;
    for (const { chord, phrase } of phrases) (byChord[chord] || (byChord[chord] = [])).push(phrase);
  }
  const genres = Object.create(null);
  const summary = {};
  for (const g of TARGET_GENRES) { genres[g] = {}; for (const chord of Object.keys(byChord)) genres[g][chord] = byChord[chord]; }
  for (const chord of Object.keys(byChord)) summary[chord] = byChord[chord].length;
  const output = {
    _meta: { source: 'JSB Chorales bass voice (J.S. Bach, dominio público)', description: 'Frases de bajo "grado:duración" por acorde de la voz B de los corales.', tokenFormat: 'degree:duration', stepsPerBar: STEPS, choralesUsed: used, targetGenres: TARGET_GENRES, createdAt: new Date().toISOString() },
    genres,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[jsb-bass] Corales usados: ${used}/${chorales.length}`);
  console.log(`[jsb-bass] Frases de bajo por acorde:`, summary);
  console.log(`[jsb-bass] Salida: ${OUT_PATH}`);
}
main();

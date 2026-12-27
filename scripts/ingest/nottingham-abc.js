#!/usr/bin/env node
/**
 * Ingesta Nottingham Music Database (ABC con acordes) → formato melody-corpus.
 *
 * Fuente: tonadas folk tradicionales (dominio público) en notación ABC, con
 *   símbolos de acorde ("G", "Em", "D7") sobre la melodía y tonalidad (K:).
 *   data-raw/nottingham/*.abc
 *
 * Produce frases melódicas "grado:duración" por (género, acorde-romano), donde
 * el grado es relativo a la tónica de la tonalidad y la duración va en pasos de
 * 16avos (bar 4/4 = 16 pasos). Solo procesa compases 4/4.
 *
 * Caveat: el material es folk; aporta CONTORNO melódico diatónico, no timbre/
 * estilo moderno. Se mapea a géneros diatónicos/acústicos.
 *
 * Uso:  node scripts/ingest/nottingham-abc.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SRC_DIR = path.join(REPO_ROOT, 'data-raw/nottingham');
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/ingested/nottingham-melody.json');
const STEPS_PER_BAR = 16;

// Géneros del app a los que aporta melodía folk (diatónicos/acústicos).
const TARGET_GENRES = ['pop', 'rock', 'reggae', 'ska', 'lofi', 'blues'];

const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// semitono desde tónica → token de grado del corpus.
const SEMI_TO_DEGREE = ['1', 'b9', '2', 'b3', '3', '4', '#4', '5', '#5', '6', 'b7', '7'];
// semitono desde tónica → grado romano (mayúscula; la calidad se ajusta luego).
const SEMI_TO_ROMAN = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'];

function keyToTonicPc(keyField) {
  // K:A, K:Gm, K:F#, K:Bb, K:Ddor ...
  const m = /^([A-G])([#b]?)/.exec(keyField.trim());
  if (!m) return null;
  let pc = NOTE_PC[m[1]];
  if (m[2] === '#') pc += 1;
  if (m[2] === 'b') pc -= 1;
  return ((pc % 12) + 12) % 12;
}

// Convierte un símbolo de acorde ("Em", "D7", "Bb") a romano relativo a tónica.
function chordToRoman(chordSym, tonicPc) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(chordSym);
  if (!m) return null;
  let pc = NOTE_PC[m[1]];
  if (m[2] === '#') pc += 1;
  if (m[2] === 'b') pc -= 1;
  const semi = (((pc - tonicPc) % 12) + 12) % 12;
  let roman = SEMI_TO_ROMAN[semi];
  const quality = m[3] || '';
  // minor / dim → minúscula
  if (/^m(?!aj)/.test(quality) || /dim|°/.test(quality)) roman = roman.toLowerCase();
  return roman;
}

// Parsea una tonada ABC ya separada en {headers, body}. Devuelve eventos
// [{chord, degree, dur}] o null si no es 4/4.
function parseTune(headers, body) {
  if (!/^4\/4$/.test((headers.M || '').trim())) return null;
  const tonicPc = keyToTonicPc(headers.K || '');
  if (tonicPc === null) return null;

  // Default note length: L: o, si falta, 1/8 para M>=0.75 (4/4=1.0).
  let unitSteps = 2; // 1/8 = 2 pasos de 16avo
  if (headers.L) {
    const lm = /^(\d+)\/(\d+)$/.exec(headers.L.trim());
    if (lm) unitSteps = (Number(lm[1]) / Number(lm[2])) * STEPS_PER_BAR; // fracción de bar
  }

  // Limpiar el cuerpo de cosas que no son notas/acordes/duración.
  let s = body
    .replace(/%.*$/gm, '')          // comentarios
    .replace(/\{[^}]*\}/g, '')       // grace notes
    .replace(/![^!]*!/g, '')         // decoraciones !trill!
    .replace(/\+[^+]*\+/g, '')       // decoraciones +...+
    .replace(/\[[A-Za-z]:[^\]]*\]/g, '') // campos inline [K:...]
    .replace(/[\(\)]/g, '')          // slurs / tuplet open (3 → el 3 queda, lo ignoramos abajo)
    .replace(/-/g, '');              // ligaduras

  const events = [];
  let currentChord = null;
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '"') { // símbolo de acorde
      const end = s.indexOf('"', i + 1);
      if (end === -1) break;
      const sym = s.slice(i + 1, end);
      const roman = chordToRoman(sym, tonicPc);
      if (roman) currentChord = roman;
      i = end + 1;
      continue;
    }
    // chord-grupo [CEG]: tomar la nota superior (última) como melodía
    if (ch === '[') {
      const end = s.indexOf(']', i + 1);
      if (end !== -1) { i = end + 1; continue; } // simplificación: saltar grupo
    }
    // nota: [acc]?[A-Ga-g][octave marks]?[dur]?
    const noteMatch = /^([\^_=]*)([A-Ga-g])([',]*)(\d*)(\/?)(\d*)/.exec(s.slice(i));
    if (noteMatch && /[A-Ga-g]/.test(noteMatch[2])) {
      const acc = noteMatch[1];
      const letter = noteMatch[2];
      const num = noteMatch[4] ? Number(noteMatch[4]) : 1;
      const slash = noteMatch[5];
      const den = noteMatch[6] ? Number(noteMatch[6]) : (slash ? 2 : 1);
      let pc = NOTE_PC[letter.toUpperCase()];
      if (acc.includes('^')) pc += acc.split('^').length - 1;
      if (acc.includes('_')) pc -= acc.split('_').length - 1;
      pc = ((pc % 12) + 12) % 12;
      const semi = (((pc - tonicPc) % 12) + 12) % 12;
      const degree = SEMI_TO_DEGREE[semi];
      const dur = Math.max(1, Math.round(unitSteps * num / den));
      events.push({ chord: currentChord, degree, dur });
      i += noteMatch[0].length;
      continue;
    }
    // rest: z/x con duración → avanza el tiempo pero sin nota
    const restMatch = /^([zx])(\d*)(\/?)(\d*)/.exec(s.slice(i));
    if (restMatch) {
      const num = restMatch[2] ? Number(restMatch[2]) : 1;
      const den = restMatch[4] ? Number(restMatch[4]) : (restMatch[3] ? 2 : 1);
      const dur = Math.max(1, Math.round(unitSteps * num / den));
      events.push({ chord: currentChord, degree: null, dur }); // silencio
      i += restMatch[0].length;
      continue;
    }
    i += 1; // bar lines, espacios, números de tuplet sueltos, etc.
  }
  return events;
}

// Agrupa eventos en frases de 16 pasos, etiquetadas por el acorde al inicio.
function eventsToPhrases(events) {
  const phrases = [];
  let cur = [];
  let acc = 0;
  let phraseChord = null;
  for (const ev of events) {
    if (cur.length === 0) phraseChord = ev.chord;
    if (ev.degree) cur.push(`${ev.degree}:${ev.dur}`);
    acc += ev.dur;
    if (acc >= STEPS_PER_BAR) {
      // normalizar a exactamente 16 ajustando el último token
      if (cur.length >= 3 && phraseChord) {
        const fixed = normalizePhrase(cur);
        if (fixed) phrases.push({ chord: phraseChord, phrase: fixed });
      }
      cur = []; acc = 0; phraseChord = null;
    }
  }
  return phrases;
}

// Ajusta una frase para que las duraciones sumen exactamente 16.
function normalizePhrase(tokens) {
  const parsed = tokens.map((t) => { const [d, dur] = t.split(':'); return { d, dur: Number(dur) }; });
  let sum = parsed.reduce((s, x) => s + x.dur, 0);
  if (sum === 0) return null;
  // recortar/extender el último token
  const diff = STEPS_PER_BAR - sum;
  parsed[parsed.length - 1].dur += diff;
  if (parsed[parsed.length - 1].dur < 1) return null;
  if (parsed.reduce((s, x) => s + x.dur, 0) !== STEPS_PER_BAR) return null;
  return parsed.map((x) => `${x.d}:${x.dur}`);
}

function splitTunes(text) {
  const tunes = [];
  let cur = null;
  for (const line of text.split('\n')) {
    if (/^X:/.test(line)) { if (cur) tunes.push(cur); cur = { headers: {}, bodyLines: [] }; continue; }
    if (!cur) continue;
    const h = /^([A-Za-z]):(.*)$/.exec(line);
    if (h && 'XTMLKPSRZNOGHWdinfo'.includes(h[1])) {
      // línea de cabecera (campo). K: marca fin de cabecera pero puede repetirse.
      cur.headers[h[1]] = cur.headers[h[1]] || h[2];
      if (h[1] !== 'K' && h[1] !== 'P') { /* meta */ }
      else cur.bodyLines.push(''); // K/P: separador, el resto es cuerpo
    } else {
      cur.bodyLines.push(line);
    }
  }
  if (cur) tunes.push(cur);
  return tunes;
}

function main() {
  if (!fs.existsSync(SRC_DIR)) { console.error(`[nottingham] No existe ${SRC_DIR}`); process.exit(1); }
  const files = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith('.abc'));
  let allPhrases = [];
  let tuneCount = 0, used = 0;

  for (const file of files) {
    const text = fs.readFileSync(path.join(SRC_DIR, file), 'utf8');
    for (const tune of splitTunes(text)) {
      tuneCount += 1;
      const events = parseTune(tune.headers, tune.bodyLines.join('\n'));
      if (!events) continue;
      const phrases = eventsToPhrases(events);
      if (phrases.length) { used += 1; allPhrases = allPhrases.concat(phrases); }
    }
  }

  // Agrupar phrases por acorde y repartir a los géneros objetivo.
  const byChord = Object.create(null);
  for (const { chord, phrase } of allPhrases) {
    (byChord[chord] || (byChord[chord] = [])).push(phrase);
  }

  const genres = Object.create(null);
  const summary = {};
  for (const g of TARGET_GENRES) {
    genres[g] = {};
    for (const chord of Object.keys(byChord)) {
      genres[g][chord] = byChord[chord];
    }
  }
  for (const chord of Object.keys(byChord)) summary[chord] = byChord[chord].length;

  const output = {
    _meta: {
      source: 'Nottingham Music Database (folk, dominio público)',
      description: 'Frases "grado:duración" por acorde extraídas de tonadas folk 4/4.',
      tokenFormat: 'degree:duration', stepsPerBar: STEPS_PER_BAR,
      tunesUsed: used, tunesTotal: tuneCount, targetGenres: TARGET_GENRES,
      createdAt: new Date().toISOString(),
    },
    genres,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[nottingham] Tunes 4/4 usadas: ${used}/${tuneCount}`);
  console.log(`[nottingham] Frases por acorde:`, summary);
  console.log(`[nottingham] Total frases: ${allPhrases.length}`);
  console.log(`[nottingham] Salida: ${OUT_PATH}`);
}

// Se puede requerir sin ingerir: la vara de no-acordes (scripts/eval/referencia-no-acordes.js) reutiliza el parser.
if (require.main === module) main();
module.exports = { parseTune, splitTunes, keyToTonicPc, SEMI_TO_DEGREE, SEMI_TO_ROMAN };

'use strict';
/**
 * Parsing compartido de melodía ABC → frases "grado:duración" por acorde.
 * Usado por los ingesters de Nottingham y The Session. Extrae, del cuerpo ABC,
 * la secuencia de notas (grado relativo a la tónica) y el acorde activo
 * (símbolos "C","Em"…), segmentado en bares de 16 pasos.
 */

const STEPS_PER_BAR = 16;
const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SEMI_TO_DEGREE = ['1', 'b9', '2', 'b3', '3', '4', '#4', '5', '#5', '6', 'b7', '7'];
const SEMI_TO_ROMAN = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'];

// "Gmajor" / "Edorian" / "Bb" / "F#" → pitch-class de la tónica.
function keyToTonicPc(keyField) {
  const m = /^([A-G])([#b]?)/.exec(String(keyField).trim());
  if (!m) return null;
  let pc = NOTE_PC[m[1]];
  if (m[2] === '#') pc += 1;
  if (m[2] === 'b') pc -= 1;
  return ((pc % 12) + 12) % 12;
}

function chordToRoman(chordSym, tonicPc) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(chordSym);
  if (!m) return null;
  let pc = NOTE_PC[m[1]];
  if (m[2] === '#') pc += 1;
  if (m[2] === 'b') pc -= 1;
  const semi = (((pc - tonicPc) % 12) + 12) % 12;
  let roman = SEMI_TO_ROMAN[semi];
  const quality = m[3] || '';
  if (/^m(?!aj)/.test(quality) || /dim|°/.test(quality)) roman = roman.toLowerCase();
  return roman;
}

// Tokeniza el cuerpo ABC en eventos [{chord, degree, dur}]. unitSteps = pasos de
// 16avo por unidad de longitud por defecto (1/8 → 2). El cuerpo se une con '\n'.
function parseAbcBody(body, tonicPc, unitSteps) {
  let s = String(body)
    .replace(/%.*$/gm, '')
    .replace(/\{[^}]*\}/g, '')
    .replace(/![^!]*!/g, '')
    .replace(/\+[^+]*\+/g, '')
    .replace(/\[[A-Za-z]:[^\]]*\]/g, '')
    .replace(/[\(\)]/g, '')
    .replace(/[-<>]/g, ''); // ligaduras y ritmo roto (>,<) → ignorados

  const events = [];
  let currentChord = null;
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '"') {
      const end = s.indexOf('"', i + 1);
      if (end === -1) break;
      const roman = chordToRoman(s.slice(i + 1, end), tonicPc);
      if (roman) currentChord = roman;
      i = end + 1;
      continue;
    }
    if (ch === '[') { const end = s.indexOf(']', i + 1); if (end !== -1) { i = end + 1; continue; } }
    const nm = /^([\^_=]*)([A-Ga-g])([',]*)(\d*)(\/?)(\d*)/.exec(s.slice(i));
    if (nm && /[A-Ga-g]/.test(nm[2])) {
      const acc = nm[1];
      const num = nm[4] ? Number(nm[4]) : 1;
      const den = nm[6] ? Number(nm[6]) : (nm[5] ? 2 : 1);
      let pc = NOTE_PC[nm[2].toUpperCase()];
      if (acc.includes('^')) pc += acc.split('^').length - 1;
      if (acc.includes('_')) pc -= acc.split('_').length - 1;
      pc = ((pc % 12) + 12) % 12;
      const semi = (((pc - tonicPc) % 12) + 12) % 12;
      events.push({ chord: currentChord, degree: SEMI_TO_DEGREE[semi], dur: Math.max(1, Math.round(unitSteps * num / den)) });
      i += nm[0].length;
      continue;
    }
    const rm = /^([zx])(\d*)(\/?)(\d*)/.exec(s.slice(i));
    if (rm) {
      const num = rm[2] ? Number(rm[2]) : 1;
      const den = rm[4] ? Number(rm[4]) : (rm[3] ? 2 : 1);
      events.push({ chord: currentChord, degree: null, dur: Math.max(1, Math.round(unitSteps * num / den)) });
      i += rm[0].length;
      continue;
    }
    i += 1;
  }
  return events;
}

// Cuadra la suma de duraciones de la frase EXACTAMENTE a barSteps (la última nota absorbe
// el desajuste). barSteps por defecto 16 (compás simple); 12 = 6/8, 18 = 9/8 (compuestos).
function normalizePhrase(tokens, barSteps) {
  const target = Number(barSteps) || STEPS_PER_BAR;
  const parsed = tokens.map((t) => { const [d, dur] = t.split(':'); return { d, dur: Number(dur) }; });
  const sum = parsed.reduce((s, x) => s + x.dur, 0);
  if (sum === 0) return null;
  parsed[parsed.length - 1].dur += target - sum;
  if (parsed[parsed.length - 1].dur < 1) return null;
  if (parsed.reduce((s, x) => s + x.dur, 0) !== target) return null;
  return parsed.map((x) => `${x.d}:${x.dur}`);
}

// Eventos → frases de `barSteps` pasos (default 16) etiquetadas por el acorde al inicio.
// Segmentar a la longitud REAL del compás es lo que distingue un jig 6/8 (12 pasos) de
// trocearlo a la fuerza en 16 (lo que manglaba el contorno de los compuestos).
function eventsToPhrasesMeter(events, barSteps) {
  const target = Number(barSteps) || STEPS_PER_BAR;
  const phrases = [];
  let cur = [];
  let acc = 0;
  let phraseChord = null;
  for (const ev of events) {
    if (cur.length === 0) phraseChord = ev.chord;
    if (ev.degree) cur.push(`${ev.degree}:${ev.dur}`);
    acc += ev.dur;
    if (acc >= target) {
      if (cur.length >= 3 && phraseChord) {
        const fixed = normalizePhrase(cur, target);
        if (fixed) phrases.push({ chord: phraseChord, phrase: fixed });
      }
      cur = []; acc = 0; phraseChord = null;
    }
  }
  return phrases;
}

// Compat: segmentación clásica a 16 pasos (compás simple).
function eventsToPhrases(events) { return eventsToPhrasesMeter(events, STEPS_PER_BAR); }

module.exports = { STEPS_PER_BAR, keyToTonicPc, parseAbcBody, eventsToPhrases, eventsToPhrasesMeter };

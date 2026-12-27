#!/usr/bin/env node
/**
 * Ingesta de tonadas CELTAS reales (jigs/reels/hornpipes…) → melody-corpus, por SUB-GÉNERO.
 *
 * Problema que arregla: los ingesters thesession.js/nottingham-abc.js enrutaban estas
 * tonadas a pop/rock/metal y NO a celtic, y además rechazaban 6/8 (solo 4/4) → el modelo
 * de melodía de celta solo tenía 176 frases teóricas hand-crafted, sin jigs/reels reales.
 *
 * Fuentes (ya en el repo, dominio público):
 *   - data-raw/thesession/tunes.json  (~54k; type/mode/meter/abc; ~4.1k celtas con acordes)
 *   - data-raw/nottingham/{jigs,slip,hpps,reels*}.abc  (folk con acordes)
 *
 * Salida: assets/training/ingested/celtic-melody.json con TRES claves de "género":
 *   - celtic           = TODAS las tonadas celtas (pool genérico: vasco/gaélico/gallego).
 *   - celtic-irlandes  = jig/slip jig/slide/reel/hornpipe/polka/barndance.
 *   - celtic-escoces   = strathspey/march.
 * Formato idéntico al resto del corpus: genres[clave][acordeRomano] = [["1:2","b3:2",…], …].
 *
 * El compás NO se filtra: el corpus guarda CONTORNO (degree:duration a 16 pasos vía
 * eventsToPhrases); el ritmo de jig/zortziko lo re-impone en playback celta-idiom.js.
 * Solo se usan tonadas CON acordes (frase etiquetada por acorde; sin inferencia).
 *
 * Uso:  node scripts/ingest/celtic-tunes.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { keyToTonicPc, parseAbcBody, eventsToPhrases, eventsToPhrasesMeter, STEPS_PER_BAR } = require('./lib/abc-melody.js');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SESSION_SRC = path.join(REPO_ROOT, 'data-raw/thesession/tunes.json');
const NOTT_DIR = path.join(REPO_ROOT, 'data-raw/nottingham');
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/ingested/celtic-melody.json');

// tune type → sub-género. Todas van también a la clave genérica 'celtic'.
const IRISH_TYPES = new Set(['reel', 'jig', 'slip jig', 'slide', 'hornpipe', 'polka', 'barndance', 'single jig', 'hop jig']);
const SCOTTISH_TYPES = new Set(['strathspey', 'march']);
const CELTIC_TYPES = new Set([...IRISH_TYPES, ...SCOTTISH_TYPES]);

function pushPhrase(genres, genre, chord, phrase) {
  const g = genres[genre] || (genres[genre] = Object.create(null));
  (g[chord] || (g[chord] = [])).push(phrase);
}

// Reparte una frase a la clave genérica + la(s) de sub-género según el tipo de tonada.
function routePhrase(genres, type, chord, phrase) {
  pushPhrase(genres, 'celtic', chord, phrase);
  if (IRISH_TYPES.has(type)) pushPhrase(genres, 'celtic-irlandes', chord, phrase);
  if (SCOTTISH_TYPES.has(type)) pushPhrase(genres, 'celtic-escoces', chord, phrase);
}

// COMPÁS COMPUESTO REAL: además del contorno a 16 pasos (arriba), los jigs/slip jigs se
// extraen a su LONGITUD DE COMPÁS NATIVA (6/8 = 12 pasos, 9/8 = 18) en claves propias. Son
// las que alimentan el compás impar REAL (no la aproximación en 16). Independiente de L:
// barSteps = numerador·(16/denominador). Solo compuestos; los simples (4/4,2/4) ya van a 16.
const METER_TO_BARSTEPS = { '6/8': 12, '9/8': 18 };
const BARSTEPS_TO_KEY = { 12: 'celtic-jig', 18: 'celtic-slipjig' };
function routeCompound(genres, meter, events, stats) {
  const barSteps = METER_TO_BARSTEPS[String(meter || '').trim()];
  if (!barSteps) return;
  const key = BARSTEPS_TO_KEY[barSteps];
  const phrases = eventsToPhrasesMeter(events, barSteps);
  if (!phrases.length) return;
  for (const { chord, phrase } of phrases) pushPhrase(genres, key, chord, phrase);
  stats.compound[key] = (stats.compound[key] || 0) + 1;
}

function ingestSession(genres, stats) {
  if (!fs.existsSync(SESSION_SRC)) { console.warn(`[celtic] sin ${SESSION_SRC}`); return; }
  const tunes = JSON.parse(fs.readFileSync(SESSION_SRC, 'utf8'));
  for (const t of tunes) {
    stats.sessionTotal += 1;
    const type = String(t.type || '').toLowerCase();
    if (!CELTIC_TYPES.has(type)) continue;
    if (!/"[A-G]/.test(String(t.abc))) continue; // solo con acordes
    const tonicPc = keyToTonicPc(t.mode);
    if (tonicPc === null) continue;
    // The Session: longitud por defecto 1/8 → 2 pasos de 16avo por unidad (igual 4/4 y 6/8).
    const events = parseAbcBody(t.abc, tonicPc, 2);
    const phrases = eventsToPhrases(events);
    if (!phrases.length) continue;
    stats.sessionUsed += 1;
    stats.byType[type] = (stats.byType[type] || 0) + 1;
    for (const { chord, phrase } of phrases) routePhrase(genres, type, chord, phrase);
    routeCompound(genres, t.meter, events, stats);
  }
}

// Separa un .abc multi-tonada en {headers, bodyLines} por cada X:. (Espejo de nottingham-abc.)
function splitTunes(text) {
  const tunes = [];
  let cur = null;
  for (const line of text.split('\n')) {
    if (/^X:/.test(line)) { if (cur) tunes.push(cur); cur = { headers: {}, bodyLines: [] }; continue; }
    if (!cur) continue;
    const h = /^([A-Za-z]):(.*)$/.exec(line);
    if (h && 'XTMLKPSRZNOGHWdinfo'.includes(h[1])) {
      cur.headers[h[1]] = cur.headers[h[1]] || h[2];
      if (h[1] === 'K' || h[1] === 'P') cur.bodyLines.push('');
    } else {
      cur.bodyLines.push(line);
    }
  }
  if (cur) tunes.push(cur);
  return tunes;
}

function ingestNottingham(genres, stats) {
  if (!fs.existsSync(NOTT_DIR)) return;
  // Tonadas celtas/Irish-style de Nottingham (con acordes). Reels + jigs + slip + hornpipes.
  const files = fs.readdirSync(NOTT_DIR).filter((f) =>
    /^reels.*\.abc$/.test(f) || f === 'jigs.abc' || f === 'slip.abc' || f === 'hpps.abc');
  for (const file of files) {
    const type = file.startsWith('reels') ? 'reel' : (file === 'jigs.abc' ? 'jig' : (file === 'slip.abc' ? 'slip jig' : 'hornpipe'));
    const text = fs.readFileSync(path.join(NOTT_DIR, file), 'utf8');
    for (const tune of splitTunes(text)) {
      stats.nottTotal += 1;
      const tonicPc = keyToTonicPc(tune.headers.K || '');
      if (tonicPc === null) continue;
      let unitSteps = 2;
      if (tune.headers.L) {
        const lm = /^(\d+)\/(\d+)$/.exec(tune.headers.L.trim());
        if (lm) unitSteps = (Number(lm[1]) / Number(lm[2])) * STEPS_PER_BAR;
      }
      const events = parseAbcBody(tune.bodyLines.join('\n'), tonicPc, unitSteps);
      const phrases = eventsToPhrases(events);
      if (!phrases.length) continue;
      stats.nottUsed += 1;
      for (const { chord, phrase } of phrases) routePhrase(genres, type, chord, phrase);
      routeCompound(genres, tune.headers.M, events, stats);
    }
  }
}

function main() {
  const genres = Object.create(null);
  const stats = { sessionTotal: 0, sessionUsed: 0, nottTotal: 0, nottUsed: 0, byType: {}, compound: {} };
  ingestSession(genres, stats);
  ingestNottingham(genres, stats);

  const summary = {};
  for (const g of Object.keys(genres)) {
    let phrases = 0; const chords = Object.keys(genres[g]);
    for (const c of chords) phrases += genres[g][c].length;
    summary[g] = { chords: chords.length, phrases };
  }

  const output = {
    _meta: {
      source: 'Celtic tunes (The Session + Nottingham, dominio público) — por sub-género',
      description: 'Frases "grado:duración" por acorde de jigs/reels/hornpipes/strathspeys reales.',
      tokenFormat: 'degree:duration', stepsPerBar: STEPS_PER_BAR,
      // Claves de compás compuesto REAL → pasos por compás (el resto de claves = 16).
      compoundBarSteps: { 'celtic-jig': 12, 'celtic-slipjig': 18 },
      compoundTunes: stats.compound,
      sessionUsed: stats.sessionUsed, sessionTotal: stats.sessionTotal,
      nottinghamUsed: stats.nottUsed, byType: stats.byType,
      createdAt: new Date().toISOString(),
    },
    genres,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[celtic] The Session usadas: ${stats.sessionUsed}/${stats.sessionTotal} | Nottingham: ${stats.nottUsed}/${stats.nottTotal}`);
  console.log('[celtic] tonadas por tipo:', stats.byType);
  console.log('[celtic] compuestos (compás real):', stats.compound);
  console.log('[celtic] resumen por clave:', summary);
  console.log(`[celtic] Salida: ${OUT_PATH}`);
}

main();

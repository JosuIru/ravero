#!/usr/bin/env node
/**
 * Patrones de batería electrónica por RITMOS EUCLIDIANOS (Bjorklund) → drums-corpus.
 *
 * No es un dataset: es un MÉTODO libre (sin licencia). El ritmo euclidiano E(k,n)
 * reparte k golpes en n pasos lo más uniformemente posible; genera patrones
 * idiomáticos de electrónica/world (E(4,16)=four-on-the-floor, E(5,16)/E(3,16)=
 * kicks sincopados, E(7..13,16)=hi-hats densos). Es el motor de las cajas de ritmo
 * modernas (Elektron, etc.). Para electrónica NO hay corpus simbólico CC limpio
 * (los MIDI "free" son royalty-free, no redistribuibles), así que la palanca de
 * variedad correcta es algorítmica, no más datos. Ver [[cc-learning-pipeline]].
 *
 * Estrategia (no rompe la identidad de género):
 *   - hi-hat: euclidianos de varias densidades en TODOS los géneros electrónicos
 *     (es donde la variedad euclidiana aporta sin alterar la firma).
 *   - kick:  euclidianos sincopados SOLO en géneros de kick no-recto (trap, dnb,
 *     dubstep, breakbeat, drill, hiphop). El four-on-the-floor de house/techno se
 *     deja intacto (y las GENRE_SIGNATURES lo blindan igualmente en runtime).
 *   - snare: se omite (electronic-patterns.js ya aporta backbeats canónicos; el
 *     modelo posicional calcula hitProbability por track de forma independiente).
 *
 * Salida: assets/training/ingested/euclidean-drums.json (formato drums-corpus).
 * Merge:  node scripts/ingest/merge-drums-corpus.js --source assets/training/ingested/euclidean-drums.json
 *         npm run train:drums
 *
 * Uso:  node scripts/ingest/euclidean-patterns.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/ingested/euclidean-drums.json');
const STEPS = 16;

// Ritmo euclidiano E(pulses, steps): reparte pulses golpes uniformemente, con el
// primer golpe rotado al paso 0 (downbeat). Acumulador estilo Bresenham.
function euclid(pulses, steps) {
  if (pulses <= 0) return new Array(steps).fill(0);
  if (pulses >= steps) return new Array(steps).fill(1);
  const pattern = [];
  let bucket = 0;
  for (let i = 0; i < steps; i += 1) {
    bucket += pulses;
    if (bucket >= steps) { bucket -= steps; pattern.push(1); } else { pattern.push(0); }
  }
  const firstHit = pattern.indexOf(1);
  return pattern.slice(firstHit).concat(pattern.slice(0, firstHit)); // golpe inicial en el paso 0
}

// Rota a la derecha (desplaza los golpes hacia pasos posteriores) para dar variedad.
function rotateRight(pattern, amount) {
  const steps = pattern.length;
  const shift = ((amount % steps) + steps) % steps;
  return pattern.slice(steps - shift).concat(pattern.slice(0, steps - shift));
}

// Géneros de kick recto (four-on-the-floor): el euclidiano solo enriquece el hi-hat.
const FOUR_FLOOR = [
  'house', 'deephouse', 'techhouse', 'techno', 'hardtechno', 'minimal', 'acid',
  'trance', 'goa', 'psytrance', 'industrial', 'gabber', 'hardcore', 'edm', 'dark',
];
// Géneros de kick sincopado: el euclidiano también genera kicks idiomáticos.
const SYNCOPATED = ['trap', 'drill', 'hiphop', 'drumandbass', 'breakbeat', 'dubstep'];

const HIHAT_PULSES_FOUR_FLOOR = [6, 7, 9, 11, 13];
const HIHAT_PULSES_SYNCOPATED = [9, 11, 13, 15];
const KICK_PULSES_SYNCOPATED = [3, 5];

function buildGenre(genre) {
  const isSyncopated = SYNCOPATED.includes(genre);
  const hihatPulses = isSyncopated ? HIHAT_PULSES_SYNCOPATED : HIHAT_PULSES_FOUR_FLOOR;

  const hihat = hihatPulses.map((pulses) => euclid(pulses, STEPS));
  // Una variante rotada media corchea para textura (no en el paso 0, da swing-feel).
  hihat.push(rotateRight(euclid(hihatPulses[1], STEPS), 1));

  const kick = isSyncopated
    ? KICK_PULSES_SYNCOPATED.map((pulses) => euclid(pulses, STEPS))
    : []; // four-on-the-floor se conserva canónico (electronic-patterns.js)

  return { kick, snare: [], hihat };
}

function main() {
  const allGenres = [...FOUR_FLOOR, ...SYNCOPATED];
  const genres = Object.create(null);
  const summary = {};
  for (const genre of allGenres) {
    genres[genre] = buildGenre(genre);
    summary[genre] = `${genres[genre].kick.length}k/${genres[genre].hihat.length}h`;
  }

  const output = {
    _meta: {
      source: 'Ritmos euclidianos (algoritmo de Bjorklund) — método generativo, sin licencia',
      description: 'Patrones 16 pasos por género electrónico generados con E(k,16). Enriquece hi-hat (todos) y kick (sincopados); snare omitido.',
      stepsPerBar: STEPS,
      createdAt: new Date().toISOString(),
    },
    genres,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[euclidean] Géneros: ${allGenres.length}`);
  console.log(`[euclidean] Patrones (kick/hihat):`, summary);
  console.log(`[euclidean] Salida: ${OUT_PATH}`);
}

main();

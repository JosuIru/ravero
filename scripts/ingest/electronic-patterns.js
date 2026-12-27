#!/usr/bin/env node
/**
 * Patrones de batería electrónica CANÓNICOS (hechos a mano) → drums-corpus.
 *
 * No es "aprender de un dataset": no existe un corpus CC limpio de patrones
 * 808/909 parseable, y los patrones electrónicos son canónicos/definicionales
 * (house = 4-on-the-floor, techno = hihat a contratiempo, trap = 808 + rolls).
 * Aquí se autorea un set correcto por género, con variaciones, para rellenar el
 * hueco (los géneros electrónicos solo tenían ~4 patrones). Mismo formato que
 * el corpus de Groove → entra por merge-drums-corpus.js.
 *
 * Uso:  node scripts/ingest/electronic-patterns.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const OUT_PATH = path.join(REPO_ROOT, 'assets/training/ingested/electronic-drums.json');
const STEPS = 16;

// Construye un patrón de 16 pasos a partir de los índices de hit.
const p = (...steps) => { const a = new Array(STEPS).fill(0); steps.forEach((s) => { if (s >= 0 && s < STEPS) a[s] = 1; }); return a; };

const FOUR = [0, 4, 8, 12];                 // 4-on-the-floor
const OFFBEAT = [2, 6, 10, 14];             // contratiempo (8ths "&")
const EIGHTHS = [0, 2, 4, 6, 8, 10, 12, 14];
const SIXTEENTHS = [...Array(16).keys()];
const BACKBEAT = [4, 12];                    // 2 y 4

// Definición compacta: por género, listas de patrones (variaciones) por track.
const GENRES = {
  house: {
    kick: [p(...FOUR), p(...FOUR), p(0, 4, 8, 12, 14), p(0, 4, 8, 10, 12)],
    snare: [p(...BACKBEAT), p(...BACKBEAT), p(4, 12, 15)],
    hihat: [p(...OFFBEAT), p(...OFFBEAT, ...[]), p(...EIGHTHS), p(2, 6, 10, 14, 15)],
  },
  deephouse: {
    kick: [p(...FOUR), p(...FOUR)],
    snare: [p(...BACKBEAT)],
    hihat: [p(...OFFBEAT), p(2, 6, 10, 14, 7)],
  },
  techhouse: {
    kick: [p(...FOUR), p(0, 4, 8, 12, 14)],
    snare: [p(...BACKBEAT)],
    hihat: [p(...OFFBEAT), p(...EIGHTHS)],
  },
  techno: {
    kick: [p(...FOUR), p(...FOUR)],
    snare: [p(...BACKBEAT), p(12)],
    hihat: [p(...OFFBEAT), p(...SIXTEENTHS), p(2, 6, 10, 14, 3, 11)],
  },
  hardtechno: {
    kick: [p(...FOUR), p(...EIGHTHS)],
    snare: [p(...BACKBEAT), p(12)],
    hihat: [p(...OFFBEAT), p(...SIXTEENTHS)],
  },
  minimal: {
    kick: [p(...FOUR), p(0, 4, 8, 12)],
    snare: [p(12), p(...BACKBEAT)],
    hihat: [p(...OFFBEAT), p(2, 10)],
  },
  acid: {
    kick: [p(...FOUR)],
    snare: [p(...BACKBEAT)],
    hihat: [p(...OFFBEAT), p(...SIXTEENTHS)],
  },
  trance: {
    kick: [p(...FOUR), p(...FOUR)],
    snare: [p(...BACKBEAT), p(12)],
    hihat: [p(...OFFBEAT), p(2, 6, 10, 14, 3, 7, 11, 15)],
  },
  goa: {
    kick: [p(...FOUR)],
    snare: [p(12)],
    hihat: [p(...OFFBEAT), p(...SIXTEENTHS)],
  },
  psytrance: {
    kick: [p(...FOUR)],
    snare: [p(12)],
    hihat: [p(2, 6, 10, 14, 3, 7, 11, 15), p(...SIXTEENTHS)],
  },
  trap: {
    kick: [p(0, 6, 10), p(0, 3, 8, 11), p(0, 7, 10), p(0, 6, 8, 14)],
    snare: [p(8), p(8), p(4, 12)],
    hihat: [p(...SIXTEENTHS), p(...SIXTEENTHS), p(0, 2, 4, 6, 8, 9, 10, 12, 14), p(0, 1, 2, 4, 6, 8, 10, 12, 13, 14)],
  },
  drill: {
    kick: [p(0, 3, 7, 10), p(0, 6, 10)],
    snare: [p(8), p(7, 8)],
    hihat: [p(...SIXTEENTHS), p(0, 2, 4, 6, 8, 10, 11, 12, 14)],
  },
  hiphop: {
    kick: [p(0, 7, 10), p(0, 10), p(0, 6, 10)],
    snare: [p(...BACKBEAT)],
    hihat: [p(...EIGHTHS), p(...SIXTEENTHS)],
  },
  drumandbass: {
    kick: [p(0, 10), p(0, 6), p(0, 10, 11)],
    snare: [p(4, 12), p(4, 10, 12)],
    hihat: [p(...OFFBEAT), p(...EIGHTHS), p(...SIXTEENTHS)],
  },
  breakbeat: {
    kick: [p(0, 10), p(0, 6, 10)],
    snare: [p(4, 12), p(4, 12, 14)],
    hihat: [p(...EIGHTHS), p(...OFFBEAT)],
  },
  dubstep: {
    kick: [p(0), p(0, 14), p(0, 11)],
    snare: [p(8), p(8)],
    hihat: [p(...OFFBEAT), p(4, 12, 14)],
  },
  industrial: {
    kick: [p(...FOUR), p(...EIGHTHS)],
    snare: [p(...BACKBEAT), p(12)],
    hihat: [p(...OFFBEAT), p(...SIXTEENTHS)],
  },
  gabber: {
    kick: [p(...EIGHTHS), p(...FOUR)],
    snare: [p(...BACKBEAT)],
    hihat: [p(...OFFBEAT)],
  },
  hardcore: {
    kick: [p(...EIGHTHS), p(...FOUR)],
    snare: [p(...BACKBEAT)],
    hihat: [p(...OFFBEAT), p(...SIXTEENTHS)],
  },
  dark: {
    kick: [p(...FOUR), p(0, 8)],
    snare: [p(12), p(...BACKBEAT)],
    hihat: [p(...OFFBEAT)],
  },
  edm: {
    kick: [p(...FOUR), p(0, 4, 8, 12, 14)],
    snare: [p(...BACKBEAT)],
    hihat: [p(...OFFBEAT), p(...EIGHTHS)],
  },
};

function main() {
  const genres = Object.create(null);
  const summary = {};
  for (const g of Object.keys(GENRES)) {
    genres[g] = {
      kick: GENRES[g].kick,
      snare: GENRES[g].snare,
      hihat: GENRES[g].hihat,
    };
    summary[g] = `${genres[g].kick.length}k/${genres[g].snare.length}s/${genres[g].hihat.length}h`;
  }
  const output = {
    _meta: {
      source: 'Patrones electrónicos canónicos (autorados a mano)',
      description: 'Patrones 16 pasos kick/snare/hihat por género electrónico. No de dataset; canónicos/definicionales.',
      stepsPerBar: STEPS, createdAt: new Date().toISOString(),
    },
    genres,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(`[electronic] Géneros: ${Object.keys(genres).length}`);
  console.log(`[electronic] Patrones (k/s/h):`, summary);
  console.log(`[electronic] Salida: ${OUT_PATH}`);
}

main();

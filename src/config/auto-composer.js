/**
 * Auto-generated module: AUTO_COMPOSER
 * Extracted from app.js
 */
(function() {
  'use strict';

  const AUTO_COMPOSER_DRUM_FILL_PROFILES = {
  industrial: {
    steps: [12, 13, 14, 15],
    // Industrial: mecánico, repetitivo, kicks agresivos, snares metálicos
    steady: { snare: [1, 0, 1, 1], hihat: [1, 1, 0, 1], clap: [0, 1, 0, 0], kick: [1, 1, 1, 0] },
    build: { snare: [1, 1, 1, 1], hihat: [0, 1, 1, 1], clap: [1, 0, 1, 0], kick: [1, 1, 1, 1] },
    drop: { snare: [1, 0, 0, 1], hihat: [1, 0, 1, 0], clap: [0, 0, 0, 1], kick: [1, 1, 0, 1] },
  },
  gabber: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 0, 1, 0], clap: [0, 0, 0, 0], kick: [1, 1, 1, 1] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 1, 1, 1] },
    drop: { snare: [0, 0, 1, 1], hihat: [0, 1, 0, 1], clap: [0, 0, 0, 0], kick: [1, 1, 1, 1] },
  },
  hardtechno: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 0], clap: [0, 0, 1, 0], kick: [1, 0, 1, 1] },
    build: { snare: [1, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 1], kick: [1, 1, 1, 1] },
    drop: { snare: [0, 1, 0, 0], hihat: [0, 1, 1, 1], clap: [0, 0, 1, 0], kick: [1, 1, 0, 1] },
  },
  techno: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 0], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 0, 1] },
    build: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 1, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 1, 1, 0], clap: [0, 0, 0, 0], kick: [1, 0, 0, 1] },
  },
  rock: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 0], kick: [1, 0, 1, 0] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 1, 0], kick: [1, 1, 0, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 1, 1, 1], clap: [0, 0, 0, 1], kick: [1, 0, 0, 1] },
  },
  // funkrock: el fill es SÍNCOPA, no redoble — huecos y golpes a contratiempo (funk rock californiano).
  funkrock: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 0], kick: [1, 0, 1, 1] },
    build: { snare: [1, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 1], kick: [1, 1, 0, 1] },
    drop: { snare: [0, 1, 0, 0], hihat: [1, 0, 1, 1], clap: [0, 0, 1, 0], kick: [1, 0, 1, 0] },
  },
  // grunge: el fill CAE encima, pesado y con toms; menos charles, más golpe.
  grunge: {
    steps: [12, 13, 14, 15],
    steady: { snare: [1, 0, 1, 1], hihat: [1, 0, 1, 0], clap: [0, 0, 0, 0], kick: [1, 0, 1, 0] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 0, 1, 0], clap: [0, 0, 1, 0], kick: [1, 1, 1, 1] },
    drop: { snare: [1, 0, 0, 1], hihat: [0, 0, 1, 0], clap: [0, 0, 0, 1], kick: [1, 1, 0, 1] },
  },
  punk: {
    steps: [12, 13, 14, 15],
    steady: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 1], kick: [1, 1, 0, 1] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [1, 1, 1, 1], kick: [1, 1, 1, 1] },
    drop: { snare: [0, 1, 0, 1], hihat: [1, 0, 1, 1], clap: [0, 1, 0, 1], kick: [1, 0, 1, 0] },
  },
  reggae: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 1], hihat: [0, 1, 1, 1], clap: [0, 0, 1, 0], kick: [0, 0, 1, 0] },
    build: { snare: [0, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 1], kick: [0, 1, 0, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 0, 1, 1], clap: [0, 0, 0, 1], kick: [0, 0, 1, 0] },
  },
  ska: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 0], kick: [1, 0, 1, 0] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 1, 1], kick: [1, 0, 1, 1] },
    drop: { snare: [0, 0, 1, 1], hihat: [1, 0, 1, 1], clap: [0, 0, 1, 0], kick: [1, 0, 0, 1] },
  },
  pop: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 1], kick: [1, 0, 0, 1] },
    build: { snare: [0, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 1, 1], kick: [1, 0, 1, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 1, 1, 1], clap: [0, 0, 0, 1], kick: [1, 0, 0, 1] },
  },
  reggaeton: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 1], kick: [1, 0, 1, 0] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 1, 1], kick: [1, 1, 0, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [1, 0, 1, 1], clap: [0, 0, 0, 1], kick: [1, 0, 1, 0] },
  },
  afrobeats: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 1], kick: [1, 0, 0, 1] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 1, 1], kick: [1, 0, 1, 1] },
    drop: { snare: [0, 0, 1, 1], hihat: [0, 1, 1, 1], clap: [0, 0, 1, 1], kick: [1, 0, 0, 1] },
  },
  metal: {
    steps: [12, 13, 14, 15],
    steady: { snare: [1, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 1, 0, 1] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 1, 1, 1] },
    drop: { snare: [0, 0, 1, 1], hihat: [1, 0, 1, 1], clap: [0, 0, 0, 0], kick: [1, 1, 0, 1] },
  },
  hardrock: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 0], kick: [1, 0, 1, 1] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 1, 0], kick: [1, 1, 1, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [1, 0, 1, 1], clap: [0, 0, 0, 1], kick: [1, 0, 0, 1] },
  },
  funk: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 0], kick: [1, 0, 1, 0] },
    build: { snare: [1, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 1], kick: [1, 1, 0, 1] },
    drop: { snare: [0, 0, 1, 0], hihat: [1, 0, 1, 1], clap: [0, 0, 1, 0], kick: [1, 0, 0, 1] },
  },
  blues: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 0], hihat: [1, 0, 1, 0], clap: [0, 0, 1, 0], kick: [1, 0, 0, 1] },
    build: { snare: [0, 1, 0, 1], hihat: [1, 0, 1, 1], clap: [0, 0, 1, 1], kick: [1, 0, 1, 0] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 0, 1, 1], clap: [0, 0, 0, 1], kick: [0, 0, 0, 1] },
  },
  jazz: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 0], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [0, 0, 1, 0] },
    build: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [0, 1, 0, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 1, 1, 1], clap: [0, 0, 0, 0], kick: [0, 0, 0, 1] },
  },
  // ACUSTICO (2026-09-03, cola del informe): caía al fill `mixed` (snare+hihat en
  // corcheas, el redoble genérico de media app) sobre un cajón con escobillas. El fill
  // de cantautor es OTRA cosa: dos escobillazos ligeros al final del compás, sin
  // hi-hat; en el build una palma de anacrusa; en el drop, HUECO (silencio y una sola
  // palma) para que el estribillo entre con la guitarra sola.
  acustico: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [0, 0, 0, 0], clap: [0, 0, 0, 0], kick: [1, 0, 0, 0] },
    build: { snare: [1, 0, 1, 1], hihat: [0, 0, 0, 0], clap: [0, 0, 1, 0], kick: [1, 0, 1, 0] },
    drop: { snare: [0, 0, 0, 0], hihat: [0, 0, 0, 0], clap: [0, 0, 0, 1], kick: [0, 0, 0, 0] },
  },
  synthwave: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 1], kick: [1, 0, 0, 1] },
    build: { snare: [0, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 1, 1], kick: [1, 0, 1, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 1, 1, 1], clap: [0, 0, 0, 1], kick: [1, 0, 0, 1] },
  },
  drill: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 1, 0] },
    build: { snare: [0, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 1, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [1, 0, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 1, 0] },
  },
  // FILLS IDIOMÁTICOS NUEVOS (2026-07-31, plan de referentes H1): 12 electrónicos
  // compartían el fill de un hermano vía FILL_GENRE_ALIAS — el mismo redoble para
  // identidades opuestas. El gesto de cada uno, sacado de los referentes y del propio
  // idioma del género (no del gusto): el trance REDOBLA con el kick FUERA (la tensión
  // pre-drop clásica); el deep/minimal RESTAN (el fill es quitar, no meter); el dubstep
  // deja el compás HUECO con la caja tardía; dnb/jungle RE-PICAN el break (desplazan,
  // no redoblan); dark es un golpe aislado en el vacío; edm es el redoble total de
  // festival; el big beat sincopa con todo el aparato encima.
  trance: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 0, 0] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 1], kick: [0, 0, 0, 0] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 0, 1, 1], clap: [0, 0, 0, 1], kick: [1, 0, 0, 1] },
  },
  edm: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 1], kick: [1, 0, 0, 0] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [1, 1, 1, 1], kick: [0, 0, 0, 0] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 1, 0, 1], clap: [0, 0, 0, 1], kick: [1, 0, 0, 1] },
  },
  deephouse: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 0, 0], hihat: [0, 1, 0, 1], clap: [0, 0, 0, 1], kick: [0, 0, 0, 0] },
    build: { snare: [0, 0, 1, 0], hihat: [1, 0, 1, 0], clap: [0, 0, 1, 1], kick: [0, 0, 0, 0] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 0, 1, 0], clap: [0, 0, 0, 0], kick: [1, 0, 0, 0] },
  },
  techhouse: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 0], hihat: [1, 0, 1, 0], clap: [0, 0, 0, 1], kick: [1, 0, 0, 0] },
    build: { snare: [0, 1, 0, 1], hihat: [1, 1, 0, 1], clap: [0, 0, 1, 1], kick: [1, 0, 0, 0] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 1, 0, 1], clap: [0, 0, 1, 0], kick: [1, 0, 0, 1] },
  },
  minimal: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 0, 0], hihat: [0, 0, 1, 0], clap: [0, 0, 0, 1], kick: [0, 0, 0, 0] },
    build: { snare: [0, 0, 1, 0], hihat: [0, 1, 0, 1], clap: [0, 0, 0, 1], kick: [1, 0, 0, 0] },
    drop: { snare: [0, 0, 0, 0], hihat: [0, 0, 0, 1], clap: [0, 0, 0, 0], kick: [1, 0, 0, 0] },
  },
  psytrance: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 0, 0], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 1, 1, 1] },
    build: { snare: [0, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 1, 1, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [1, 0, 1, 0], clap: [0, 0, 0, 0], kick: [1, 0, 1, 0] },
  },
  dubstep: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 0, 1], hihat: [0, 0, 1, 0], clap: [0, 0, 0, 0], kick: [0, 0, 0, 0] },
    build: { snare: [1, 0, 0, 1], hihat: [0, 1, 0, 1], clap: [0, 0, 0, 0], kick: [1, 0, 0, 0] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 0, 0, 0], clap: [0, 0, 0, 0], kick: [1, 0, 0, 1] },
  },
  drumandbass: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 1, 0], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 0, 1] },
    build: { snare: [1, 0, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 1, 0] },
    drop: { snare: [0, 1, 0, 1], hihat: [1, 0, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 0, 0] },
  },
  jungle: {
    steps: [12, 13, 14, 15],
    steady: { snare: [1, 0, 1, 1], hihat: [1, 1, 0, 1], clap: [0, 0, 0, 0], kick: [0, 0, 1, 0] },
    build: { snare: [1, 1, 0, 1], hihat: [1, 1, 1, 1], clap: [0, 0, 0, 0], kick: [1, 0, 0, 1] },
    drop: { snare: [0, 1, 1, 0], hihat: [1, 0, 1, 0], clap: [0, 0, 0, 0], kick: [0, 0, 1, 0] },
  },
  dark: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 0, 0], hihat: [0, 0, 0, 0], clap: [0, 0, 1, 0], kick: [1, 0, 0, 0] },
    build: { snare: [0, 0, 1, 0], hihat: [0, 1, 0, 0], clap: [0, 0, 0, 0], kick: [1, 0, 0, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 0, 0, 0], clap: [0, 0, 0, 0], kick: [1, 0, 0, 0] },
  },
  breakbeat: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 0, 1], hihat: [1, 0, 1, 1], clap: [0, 1, 0, 0], kick: [1, 0, 1, 0] },
    build: { snare: [1, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 0, 1], kick: [1, 1, 0, 1] },
    drop: { snare: [0, 1, 1, 0], hihat: [1, 0, 1, 0], clap: [0, 0, 1, 0], kick: [1, 0, 0, 1] },
  },
  asiandub: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 0, 1, 0], hihat: [0, 1, 0, 1], clap: [0, 0, 0, 0], kick: [0, 0, 1, 0] },
    build: { snare: [0, 1, 0, 1], hihat: [1, 0, 1, 0], clap: [0, 0, 0, 0], kick: [0, 1, 0, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 0, 1, 0], clap: [0, 0, 0, 0], kick: [0, 0, 1, 0] },
  },
  mixed: {
    steps: [12, 13, 14, 15],
    steady: { snare: [0, 1, 1, 0], hihat: [1, 1, 1, 1], clap: [0, 0, 1, 0], kick: [1, 0, 1, 0] },
    build: { snare: [0, 1, 1, 1], hihat: [1, 1, 1, 1], clap: [0, 1, 1, 0], kick: [1, 1, 0, 1] },
    drop: { snare: [0, 0, 0, 1], hihat: [0, 1, 1, 1], clap: [0, 0, 0, 1], kick: [1, 0, 0, 1] },
  },
};

  const AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS = {
  rock: [0, 5, 7, 5, 3, 0, -2, 0],  hardrock: [0, 7, 5, 3, 5, 7, 0, -5],     // riff de cuartas/quintas que baja al bajo
  funkrock: [0, 3, 5, 3, 0, 3, 5, 7],      // célula corta repetida: el hook ES el groove
  grunge: [0, 3, 0, -2, 0, 3, 5, 3],       // gira sobre sí mismo, sin brillo
  punk: [0, 7, 5, 7, 5, 3, 0, -2],
  reggae: [0, 7, 5, 7, 9, 7, 5, 0],
  ska: [0, 5, 9, 7, 5, 3, 0, 3],
  pop: [0, 4, 7, 5, 4, 2, 0, -2],
  reggaeton: [0, 3, 5, 3, 0, -2, 0, 3],
  afrobeats: [0, 4, 7, 5, 4, 0, -2, 0],
  metal: [0, 3, 5, 7, 5, 3, 0, -3],
  synthwave: [0, 3, 7, 5, 3, 0, -2, 3],
  drill: [0, 1, 3, 1, 0, -2, 0, 1],
  techno: [0, 5, 3, 7, 5, 0, 3, 5],
  house: [0, 3, 5, 7, 5, 3, 0, -2],
  trance: [0, 5, 7, 12, 7, 5, 3, 0],
  dnb: [0, 3, 7, 5, 3, 0, -3, 0],
  dubstep: [0, 5, 7, 5, 0, -3, -5, 0],
  lofi: [0, 4, 7, 5, 2, 0, -2, 0],
  jazz: [0, 4, 7, 9, 7, 4, 2, 0],
  blues: [0, 3, 5, 6, 5, 3, 0, -3],
  ambient: [0, 5, 7, 12, 7, 5, 0, -5],
  mixed: [0, 3, 7, 5, 3, 0, -2, 0],
};

  const AUTO_COMPOSER_BASS_ROLE_WEIGHTS = {
  rock: { root: 0.35, octave: 0.2, walk: 0.2, syncopated: 0.1, arpeggio: 0.1, pedal: 0.05 },
  // ── COBERTURA DE BAJO 2026-07-25 ──────────────────────────────────────────────
  // Faltaban 38 de 63 géneros: sin entrada, pickAutoComposerBassRole caía al pool de
  // 'mixed' y el papel del grave se sorteaba igual para un bordón árabe que para un
  // walking de jazz. El REPARTO es la decisión musical: qué hace el bajo en ese idioma.
  // Étnicos de bordón/maqam: la tónica no se mueve — pedal manda, nada de walking.
  arabic: { root: 0.25, octave: 0.05, walk: 0.0, syncopated: 0.05, arpeggio: 0.0, pedal: 0.65 },
  indian: { root: 0.25, octave: 0.05, walk: 0.0, syncopated: 0.05, arpeggio: 0.0, pedal: 0.65 },
  nativeamerican: { root: 0.45, octave: 0.1, walk: 0.0, syncopated: 0.1, arpeggio: 0.0, pedal: 0.35 },
  // Celta: raíz-quinta de bordón con algo de octava; el movimiento es de la tonada.
  celtic: { root: 0.45, octave: 0.2, walk: 0.05, syncopated: 0.05, arpeggio: 0.05, pedal: 0.2 },
  // Contrabajo de canción: fundamento y paseo suave, sin síncopa de club.
  acustico: { root: 0.42, octave: 0.14, walk: 0.24, syncopated: 0.04, arpeggio: 0.10, pedal: 0.06 },
  // El 'bajo' medieval es un BORDÓN: nota tenida bajo la melodía (zanfona, gaita).
  // De ahí pedal 0.62 — el valor más alto del motor — y nada de walking ni síncopa,
  // que son lenguaje de siglos posteriores.
  medieval: { root: 0.28, octave: 0.06, walk: 0, syncopated: 0, arpeggio: 0.04, pedal: 0.62 },
  // Balcánico: oom-pah de tuba = raíz y octava marcando; nada de arpegios.
  balkan: { root: 0.4, octave: 0.3, walk: 0.1, syncopated: 0.1, arpeggio: 0.05, pedal: 0.05 },
  balkanbeats: { root: 0.35, octave: 0.25, walk: 0.1, syncopated: 0.2, arpeggio: 0.05, pedal: 0.05 },
  fusion: { root: 0.2, octave: 0.2, walk: 0.05, syncopated: 0.4, arpeggio: 0.1, pedal: 0.05 },   // el push sincopado del funk manda
  // Manouche: la pompe camina (raíz-quinta a negras) → walk alto.
  gypsyswing: { root: 0.3, octave: 0.15, walk: 0.35, syncopated: 0.1, arpeggio: 0.05, pedal: 0.05 },
  flamenco: { root: 0.4, octave: 0.15, walk: 0.1, syncopated: 0.2, arpeggio: 0.1, pedal: 0.05 },
  // Riddim digital: el hueco en el uno y la síncopa son el género.
  raggamuffin: { root: 0.2, octave: 0.1, walk: 0.15, syncopated: 0.45, arpeggio: 0.05, pedal: 0.05 },
  jungle: { root: 0.2, octave: 0.15, walk: 0.1, syncopated: 0.45, arpeggio: 0.05, pedal: 0.05 },
  asiandub: { root: 0.22, octave: 0.12, walk: 0.12, syncopated: 0.42, arpeggio: 0.07, pedal: 0.05 },
  world: { root: 0.4, octave: 0.15, walk: 0.1, syncopated: 0.15, arpeggio: 0.05, pedal: 0.15 },
  // Urbanos: el 808 es nota larga, no patrón — pedal y raíz por encima de todo.
  trap: { root: 0.35, octave: 0.08, walk: 0.02, syncopated: 0.2, arpeggio: 0.05, pedal: 0.3 },
  hiphop: { root: 0.35, octave: 0.1, walk: 0.1, syncopated: 0.25, arpeggio: 0.05, pedal: 0.15 },
  // Orquestal: fundamental sostenida y grados en la cadencia.
  classical: { root: 0.4, octave: 0.1, walk: 0.25, syncopated: 0.0, arpeggio: 0.05, pedal: 0.2 },
  orchestral: { root: 0.4, octave: 0.1, walk: 0.25, syncopated: 0.0, arpeggio: 0.05, pedal: 0.2 },
  cinematic: { root: 0.35, octave: 0.1, walk: 0.1, syncopated: 0.05, arpeggio: 0.05, pedal: 0.35 },
  // Atmósfera: el grave es una capa. Pedal casi siempre.
  ambient: { root: 0.25, octave: 0.05, walk: 0.0, syncopated: 0.0, arpeggio: 0.05, pedal: 0.65 },
  newage: { root: 0.3, octave: 0.05, walk: 0.05, syncopated: 0.0, arpeggio: 0.1, pedal: 0.5 },
  chillout: { root: 0.3, octave: 0.1, walk: 0.1, syncopated: 0.1, arpeggio: 0.1, pedal: 0.3 },
  lofi: { root: 0.3, octave: 0.1, walk: 0.25, syncopated: 0.15, arpeggio: 0.1, pedal: 0.1 },
  ingravidez: { root: 0.2, octave: 0.05, walk: 0.0, syncopated: 0.0, arpeggio: 0.05, pedal: 0.7 },
  // Electrónicos que faltaban: cada familia con su relación raíz/octava/arpegio.
  goa: { root: 0.25, octave: 0.3, walk: 0.02, syncopated: 0.13, arpeggio: 0.25, pedal: 0.05 },
  psytrance: { root: 0.28, octave: 0.32, walk: 0.02, syncopated: 0.12, arpeggio: 0.21, pedal: 0.05 },
  acid: { root: 0.3, octave: 0.15, walk: 0.05, syncopated: 0.2, arpeggio: 0.25, pedal: 0.05 },
  hardtechno: { root: 0.4, octave: 0.15, walk: 0.02, syncopated: 0.2, arpeggio: 0.08, pedal: 0.15 },
  industrial: { root: 0.4, octave: 0.12, walk: 0.03, syncopated: 0.15, arpeggio: 0.05, pedal: 0.25 },
  // La seña del tech house moderno es el bajo REBOTANDO entre los bombos (salto de
  // octava + síncopa), no la raíz sostenida — que es lo que hacía el house. 2026-08-30.
  techhouse: { root: 0.18, octave: 0.28, walk: 0.05, syncopated: 0.34, arpeggio: 0.10, pedal: 0.05 },
  deephouse: { root: 0.25, octave: 0.15, walk: 0.18, syncopated: 0.22, arpeggio: 0.15, pedal: 0.05 },
  minimal: { root: 0.35, octave: 0.15, walk: 0.05, syncopated: 0.2, arpeggio: 0.1, pedal: 0.15 },
  breakbeat: { root: 0.25, octave: 0.15, walk: 0.1, syncopated: 0.35, arpeggio: 0.1, pedal: 0.05 },
  dubstep: { root: 0.3, octave: 0.15, walk: 0.02, syncopated: 0.28, arpeggio: 0.05, pedal: 0.2 },
  gabber: { root: 0.45, octave: 0.2, walk: 0.0, syncopated: 0.2, arpeggio: 0.05, pedal: 0.1 },
  // HARDCORE: tenía el reparto de gabber CLAVADO. El bajo del gabber es un martillo sobre la
  // tónica; el del happy hardcore acompaña al riff, así que baja root y sube octava/arpeggio
  // (el bajo rebotado de octavas es su marca). Suma 1.0, como el resto de la tabla.
  hardcore: { root: 0.3, octave: 0.25, walk: 0.05, syncopated: 0.2, arpeggio: 0.15, pedal: 0.05 },
  edm: { root: 0.25, octave: 0.22, walk: 0.05, syncopated: 0.18, arpeggio: 0.25, pedal: 0.05 },
  dark: { root: 0.35, octave: 0.12, walk: 0.03, syncopated: 0.15, arpeggio: 0.1, pedal: 0.25 },
  punk: { root: 0.25, octave: 0.15, walk: 0.08, syncopated: 0.4, arpeggio: 0.07, pedal: 0.05 },
  reggae: { root: 0.2, octave: 0.1, walk: 0.2, syncopated: 0.35, arpeggio: 0.1, pedal: 0.05 },
  ska: { root: 0.18, octave: 0.18, walk: 0.2, syncopated: 0.3, arpeggio: 0.09, pedal: 0.05 },
  pop: { root: 0.3, octave: 0.2, walk: 0.15, syncopated: 0.15, arpeggio: 0.15, pedal: 0.05 },
  reggaeton: { root: 0.2, octave: 0.1, walk: 0.1, syncopated: 0.45, arpeggio: 0.1, pedal: 0.05 },
  afrobeats: { root: 0.22, octave: 0.12, walk: 0.15, syncopated: 0.35, arpeggio: 0.11, pedal: 0.05 },
  metal: { root: 0.35, octave: 0.3, walk: 0.05, syncopated: 0.15, arpeggio: 0.05, pedal: 0.1 },
  synthwave: { root: 0.25, octave: 0.25, walk: 0.1, syncopated: 0.15, arpeggio: 0.2, pedal: 0.05 },
  drill: { root: 0.2, octave: 0.08, walk: 0.08, syncopated: 0.5, arpeggio: 0.09, pedal: 0.05 },
  house: { root: 0.25, octave: 0.2, walk: 0.1, syncopated: 0.2, arpeggio: 0.2, pedal: 0.05 },
  techno: { root: 0.3, octave: 0.15, walk: 0.05, syncopated: 0.25, arpeggio: 0.15, pedal: 0.1 },
  trance: { root: 0.2, octave: 0.25, walk: 0.05, syncopated: 0.15, arpeggio: 0.3, pedal: 0.05 },
  drumandbass: { root: 0.2, octave: 0.15, walk: 0.15, syncopated: 0.35, arpeggio: 0.1, pedal: 0.05 }, // clave canónica (no 'dnb': el lookup recibe 'drumandbass' → caía a 'mixed')
  jazz: { walk: 0.7, syncopated: 0.18, arpeggio: 0.12 }, // SIEMPRE camina: el role se fija 1 vez por plan (toda la canción); con root/octave en el pool, una tirada de "root" dejaba el bajo ESTÁTICO el tema entero ("no varía"). El walking es LA firma del bajo de jazz.
  blues: { walk: 0.45, syncopated: 0.18, arpeggio: 0.12, octave: 0.1, root: 0.1, pedal: 0.05 },
  funk: { root: 0.2, octave: 0.15, walk: 0.15, syncopated: 0.35, arpeggio: 0.1, pedal: 0.05 },
  soul: { walk: 0.28, syncopated: 0.32, octave: 0.16, arpeggio: 0.12, root: 0.08, pedal: 0.04 },
  gospel: { walk: 0.34, syncopated: 0.24, octave: 0.12, arpeggio: 0.12, root: 0.08, pedal: 0.10 },
  // Country: raíz-quinta del contrabajo, que es literalmente el motor del género.
  // country (2026-09-07): el papel casi siempre 'root' — el idioma a dos (raíz/quinta) vive en
  // applyGenreBassIdiom; el walking queda para el paso de conducción, no para todo el compás.
  country: { walk: 0.08, syncopated: 0.02, octave: 0.12, arpeggio: 0.04, root: 0.72, pedal: 0.02 },
  // R&B: sincopado y melódico, con silencios — el bajo respira con la voz.
  rnb: { walk: 0.22, syncopated: 0.38, octave: 0.12, arpeggio: 0.14, root: 0.10, pedal: 0.04 },
  funkrock: { syncopated: 0.38, octave: 0.22, walk: 0.14, root: 0.12, arpeggio: 0.09, pedal: 0.05 },
  hardrock: { root: 0.32, octave: 0.28, syncopated: 0.18, pedal: 0.1, walk: 0.07, arpeggio: 0.05 },
  grunge: { root: 0.36, octave: 0.22, syncopated: 0.18, pedal: 0.12, walk: 0.07, arpeggio: 0.05 },
  salsa: { syncopated: 0.38, walk: 0.24, octave: 0.14, arpeggio: 0.12, root: 0.08, pedal: 0.04 },
  latin: { syncopated: 0.34, walk: 0.24, octave: 0.14, arpeggio: 0.14, root: 0.1, pedal: 0.04 },
  bossanova: { walk: 0.34, syncopated: 0.24, arpeggio: 0.2, octave: 0.1, root: 0.08, pedal: 0.04 },
  mixed: { root: 0.28, octave: 0.18, walk: 0.18, syncopated: 0.2, arpeggio: 0.11, pedal: 0.05 },
};

  const AUTO_COMPOSER_CLIP_PROFILES = {
  industrial: { clipChance: 0.35, clearChance: 0.15 },
  house: { clipChance: 0.25, clearChance: 0.1 },
  techno: { clipChance: 0.3, clearChance: 0.12 },
  trance: { clipChance: 0.2, clearChance: 0.08 },
  goa: { clipChance: 0.28, clearChance: 0.1 },
  drumandbass: { clipChance: 0.4, clearChance: 0.18 },
  trap: { clipChance: 0.3, clearChance: 0.12 },
  dubstep: { clipChance: 0.35, clearChance: 0.15 },
  lofi: { clipChance: 0.15, clearChance: 0.05 },
  ambient: { clipChance: 0.08, clearChance: 0.03 },
  rock: { clipChance: 0.25, clearChance: 0.1 },
  punk: { clipChance: 0.4, clearChance: 0.2 },
  reggae: { clipChance: 0.18, clearChance: 0.06 },
  ska: { clipChance: 0.22, clearChance: 0.08 },
  // raggamuffin no tenía fila (2026-09-01) → caía al default y evolucionaba menos que
  // sus hermanos; el ragga digital VIVE de versionar el riddim, más churn que el reggae.
  raggamuffin: { clipChance: 0.24, clearChance: 0.08 },
  dark: { clipChance: 0.2, clearChance: 0.08 },
  mixed: { clipChance: 0.25, clearChance: 0.1 }
};

  const AUTO_COMPOSER_MARKOV_PROFILES = {
  industrial: { density: 0.7, temperature: 0.8, similarity: 0.3, order: 2 },
  house: { density: 0.55, temperature: 0.5, similarity: 0.6, order: 2 },
  techno: { density: 0.65, temperature: 0.6, similarity: 0.5, order: 3 },
  trance: { density: 0.5, temperature: 0.45, similarity: 0.7, order: 2 },
  goa: { density: 0.6, temperature: 0.7, similarity: 0.5, order: 3 },
  drumandbass: { density: 0.75, temperature: 0.75, similarity: 0.35, order: 3 },
  trap: { density: 0.6, temperature: 0.65, similarity: 0.45, order: 2 },
  dubstep: { density: 0.55, temperature: 0.7, similarity: 0.4, order: 2 },
  lofi: { density: 0.4, temperature: 0.35, similarity: 0.75, order: 2 },
  ambient: { density: 0.25, temperature: 0.3, similarity: 0.85, order: 1 },
  rock: { density: 0.6, temperature: 0.5, similarity: 0.55, order: 2 },
  punk: { density: 0.8, temperature: 0.85, similarity: 0.25, order: 2 },
  reggae: { density: 0.45, temperature: 0.4, similarity: 0.7, order: 2 },
  ska: { density: 0.55, temperature: 0.5, similarity: 0.6, order: 2 },
  // raggamuffin sin fila (2026-09-01): heredaba el perfil genérico. Toasting = denso y
  // repetitivo (similarity alta mantiene el riddim reconocible, temperatura moderada).
  raggamuffin: { density: 0.55, temperature: 0.55, similarity: 0.65, order: 2 },
  dark: { density: 0.5, temperature: 0.6, similarity: 0.5, order: 2 },
  mixed: { density: 0.55, temperature: 0.55, similarity: 0.55, order: 2 }
};

  const AUTO_COMPOSER_HARMONY_PROFILES = {
  industrial: { progressions: ["i-VII-VI-VII", "i-iv-VII-III"], autoAdvance: true, style: "dark" },
  house: { progressions: ["I-V-vi-IV", "I-vi-IV-V"], autoAdvance: true, style: "uplifting" },
  techno: { progressions: ["i-VII-VI-v", "i-iv-v-iv"], autoAdvance: true, style: "minimal" },
  trance: { progressions: ["vi-IV-I-V", "I-V-vi-iii-IV"], autoAdvance: true, style: "epic" },
  goa: { progressions: ["i-VII-VI-III", "i-III-VII-IV"], autoAdvance: true, style: "psychedelic" },
  drumandbass: { progressions: ["i-iv-VII-III", "i-VII-iv-v"], autoAdvance: true, style: "dark" },
  trap: { progressions: ["i-VI-III-VII", "i-iv-VI-VII"], autoAdvance: true, style: "dark" },
  dubstep: { progressions: ["i-iv-VII-VI", "i-VII-VI-iv"], autoAdvance: true, style: "heavy" },
  lofi: { progressions: ["ii-V-I-vi", "I-vi-ii-V"], autoAdvance: true, style: "jazzy" },
  ambient: { progressions: ["I-iii-vi-IV", "vi-I-V-IV"], autoAdvance: false, style: "ethereal" },
  rock: { progressions: ["I-IV-V-IV", "I-V-vi-IV"], autoAdvance: true, style: "power" },
  punk: { progressions: ["I-IV-V-I", "I-V-IV-V"], autoAdvance: true, style: "raw" },
  // reggae/ska (armonía 07-20): el I-V-vi-IV (Axis POP) y el I-vi-IV-V (doo-wop) eran
  // justo lo que los hacía "sonar a pop" — sustituidos por su idioma: vamp rasta
  // i-bVII / i-iv y 2-tone i-bVII-bVI-V. (En la ruta de banda además ganan la tabla
  // idiomática por sección vía FIXED_FORM_GENRES; esto cubre al resto de consumidores.)
  reggae: { progressions: ["i-bVII-i-bVII", "i-iv-i-bVII", "I-IV-I-V"], autoAdvance: true, style: "roots" },
  // ska ampliado 2026-09-01: el I-ii-IV-V jazzy de vientos (skaMajor) y el doo-wop
  // I-vi-IV-V del rocksteady que ya declaran sus recetas, para la vía sin receta.
  ska: { progressions: ["I-IV-V-IV", "I-ii-IV-V", "I-vi-IV-V", "i-bVII-bVI-V"], autoAdvance: true, style: "upbeat" },
  dark: { progressions: ["i-VI-III-VII", "i-iv-VI-VII"], autoAdvance: true, style: "dark" },
  mixed: { progressions: ["I-V-vi-IV", "i-VII-VI-VII"], autoAdvance: true, style: "balanced" },
  // === Puente para los generos nuevos: sin entrada aqui, la inyeccion del chord-ngram los SALTA
  // (chord-ngram-sampler.js: "if (!harmonyProfiles[genre]) continue") y suenan I-vi-IV-V generico. ===
  arabic: { progressions: ["i-bII-III-iv", "i-bII-bVI-V"], autoAdvance: true, style: "phrygian" },
  // Celtic: progresiones MODALES con bordón (dórico/mixolidio). Sin esta entrada caía a
  // genérico (I-vi-IV-V) → acorde fijo y bajo CLAVADO en una nota ("el bass no cambia").
  // Estas MUEVEN la raíz cada compás (i-bVII-IV…) → el bajo sigue el acorde y se mueve.
  celtic: { progressions: ["i-bVII-IV-i", "i-bVII-i-bVII", "I-bVII-IV-I"], autoAdvance: true, style: "modal" },
  // Cantautor: cadencias de canción (vi-IV-I-V, la andaluza suavizada, ii-V-I). Nada de
  // vamps de dos acordes: la letra necesita que la armonía CUENTE algo.
  acustico: { progressions: ["vi-IV-I-V", "i-bVII-bVI-V", "I-vi-ii-V", "i-iv-bVII-bIII"], autoAdvance: true, style: "song" },
  // PALIMPSESTO (2026-08-06, armonía propia por fin — antes tomaba prestadas familias
  // genéricas y el informe lo daba en 13/100 de armonía). Su lengua es el DÓRICO, y su
  // firma armónica es el IV MAYOR (la 6ª alzada del dórico): el acorde "imposible" en
  // menor natural = la tinta nueva brillando sobre el texto viejo. Las cuatro escrituras:
  //   i-IV-i-bVII    la enmienda (el IV corrige, el bVII cede al texto viejo)
  //   i-bIII-IV-i    la cita (sube al relativo, la tinta nueva, vuelta a casa)
  //   i-v-IV-bVII    la raspadura (el v MENOR = dominante sin fuerza, erosionada)
  //   i-IV-bVII-bIII la biblioteca (círculo de cuartas dórico: todos los estratos)
  palimpsesto: { progressions: ["i-IV-i-bVII", "i-bIII-IV-i", "i-v-IV-bVII", "i-IV-bVII-bIII"], autoAdvance: true, style: "song" },
  medieval: { progressions: ["i-i-i-i", "i-bVII-i-i", "i-bVII-bVI-bVII"], autoAdvance: true, style: "modal" },
  // INDIAN y NATIVEAMERICAN no tenían perfil (auditoría 2026-08-12) y el propio comentario
  // de esta tabla avisa de lo que eso significa: sin entrada aquí, chord-ngram-sampler los
  // SALTA (`if (!harmonyProfiles[genre]) continue`) y acaban sonando con el I-vi-IV-V
  // genérico. Es una contradicción de bulto contra lo que ellos mismos declaran: indian pide
  // escalas `arabic/phrygian/harmonicMinor` (con 2ª bemol) y nativeamerican `minorPentatonic`
  // — ponerles encima una progresión pop tonal choca con su propia escala. Sus hermanos
  // (arabic, celtic, world, balkan) sí tenían perfil modal; estos dos se quedaron atrás.
  //
  // Se les da armonía DE BORDÓN, que es lo idiomático: ni el raga ni el canto de pow-wow son
  // músicas de progresión. En el raga el tampura sostiene la tónica y todo el interés está en
  // la melodía y el ritmo; el "i-i-i-i" ya se usa en medieval con ese mismo sentido.
  // autoAdvance:false — el bordón no avanza; si avanzara dejaría de ser un bordón.
  indian: { progressions: ["i-i-i-i", "i-bII-i-i", "i-i-bVII-i"], autoAdvance: false, style: "modal" },
  nativeamerican: { progressions: ["i-i-i-i", "i-bIII-i-i", "i-bVII-i-i"], autoAdvance: false, style: "modal" },
  // Balcánico: vamps modales menores (la 2ª aumentada de la escala da el color); el bajo
  // sigue la raíz cada compás (oom-pah) y no se clava en una nota.
  balkan: { progressions: ["i-bVII-i-bVII", "i-iv-i-V", "i-bVI-bVII-i"], autoAdvance: true, style: "modal" },
  balkanbeats: { progressions: ["i-bVI-V-i", "i-iv-i-V", "i-bII-i-V"], autoAdvance: true, style: "modal" },   // 2026-09-03: acordes dentro de la escala
  fusion: { progressions: ["i-iv-bVII-i", "i-bVII-iv-i", "i-bVI-bVII-i"], autoAdvance: true, style: "modal" },   // vamps dóricos de electro-funk
  asiandub: { progressions: ["i-bVII-i", "i-iv-i-V", "i-i-i-i"], autoAdvance: true, style: "modal" },
  // jungle/ragga: armonía de RIDDIM — pocos acordes, mucho groove (el bajo es el rey).
  jungle: { progressions: ["i-bVII-i", "i-iv-i-i", "i-bVI-bVII-i"], autoAdvance: true, style: "modal" },
  // raggamuffin ampliado 2026-09-01 ("arcaico/simple"): entran el vamp del riddim digital
  // (i-bVII-i-iv), el bounce de bashment (i-iv-bVII-i) y el descenso oscuro de gunman.
  raggamuffin: { progressions: ["i-bVII-i-iv", "i-iv-bVII-i", "i-iv-i-V", "i-bVI-bVII-i", "i-i-bVII-i"], autoAdvance: true, style: "modal" },
  gypsyswing: { progressions: ["i-iv-V-i", "i-bVI-V-i", "i-V-i-V"], autoAdvance: true, style: "modal" },
  flamenco: { progressions: ["i-bVII-bVI-V", "i-bVI-bVII-i", "i-V-i-V"], autoAdvance: true, style: "modal" }, // cadencia andaluza (Am-G-F-E)
  jazz: { progressions: ["ii-V-I-vi", "I-vi-ii-V"], autoAdvance: true, style: "jazzy" },
  funk: { progressions: ["i-iv-i-iv", "I-IV-I-V"], autoAdvance: true, style: "funky" },
  blues: { progressions: ["I-IV-I-V", "i-iv-i-V"], autoAdvance: true, style: "blues" },
  afrobeats: { progressions: ["I-IV-I-IV", "I-V-IV-I"], autoAdvance: true, style: "bright" },
  reggaeton: { progressions: ["i-bVI-bVII-i", "i-VI-III-VII"], autoAdvance: true, style: "dembow" },
  synthwave: { progressions: ["vi-IV-I-V", "i-bVI-bIII-bVII"], autoAdvance: true, style: "retro" },
  hiphop: { progressions: ["i-iv-i-iv", "ii-V-i-i"], autoAdvance: true, style: "boombap" },
  drill: { progressions: ["i-bII-i-bII", "i-v-bVI-V"], autoAdvance: true, style: "dark" },
  chillout: { progressions: ["I-V-vi-IV", "IV-I-V-vi"], autoAdvance: false, style: "mellow" },
  deephouse: { progressions: ["i-iv-i-iv", "ii-V-i-i"], autoAdvance: true, style: "warm" },
  techhouse: { progressions: ["i-bVII-i-bVII", "i-v-i-v"], autoAdvance: true, style: "minimal" },
  acid: { progressions: ["i-bVI-i-bVII", "i-bVII-bVI-bVII"], autoAdvance: true, style: "hypnotic" },
  psytrance: { progressions: ["i-bII-i-bII", "i-bVI-bVII-i"], autoAdvance: true, style: "psychedelic" },
  hardcore: { progressions: ["i-bVI-V-i", "i-iv-V-i"], autoAdvance: true, style: "aggressive" },
  hardtechno: { progressions: ["i-bII-i-bII", "i-bVI-V-i"], autoAdvance: true, style: "industrial" },
  // LOS 4 QUE CAÍAN A `mixed` (2026-07-31, plan de referentes H4): sin entrada propia,
  // edm/minimal/gabber/breakbeat armonizaban con el perfil genérico "balanced" — cuatro
  // identidades distintas con la misma armonía. La intención de cada uno:
  // edm = himno de festival (el vi-IV-I-V de manos arriba, no el pop plano de mixed).
  edm: { progressions: ["vi-IV-I-V", "I-V-vi-IV", "vi-I-V-IV"], autoAdvance: true, style: "anthem" },
  // minimal = casi-estático (minimal de Detroit de los 90): un grado que apenas se mueve; el interés
  // está en el timbre y la resta, no en el ciclo de acordes. autoAdvance false = se queda.
  minimal: { progressions: ["i-i-i-i", "i-i-i-bVII", "i-i-bVII-i"], autoAdvance: false, style: "static" },
  // gabber = martillo menor de 1-2 grados (Rotterdam): agresivo por insistencia, no por
  // recorrido. Distinto del hardcore (i-bVI-V-i, con cadencia) — llevaban familia compartida.
  gabber: { progressions: ["i-i-i-i", "i-bII-i-i", "i-v-i-v"], autoAdvance: true, style: "hammer" },
  // breakbeat = vamp con pedal (big beat): 1-2 acordes que se repiten como loop;
  // el interés armónico lo pone el break, no la progresión.
  breakbeat: { progressions: ["i-i-bVII-i", "i-iv-i-i", "I-I-IV-I"], autoAdvance: true, style: "vamp" },
  metal: { progressions: ["i-bVI-bVII-bVI", "i-bII-bVI-V"], autoAdvance: true, style: "dark" },
  hardrock: { progressions: ["I-bVII-IV-I", "i-bVI-bIII-bVII"], autoAdvance: true, style: "power" },
  funkrock: { progressions: ["i-iv-i-iv", "I-bIII-IV-I", "i-i-iv-V"], autoAdvance: true, style: "funky" },
  grunge: { progressions: ["i-bIII-bII-bIII", "I-bIII-IV-I", "i-iv-bVI-bVII"], autoAdvance: true, style: "dirty" },
  pop: { progressions: ["I-V-vi-IV", "vi-IV-I-V"], autoAdvance: true, style: "uplifting" },
  bossanova: { progressions: ["ii-V-I-vi", "I-vi-ii-V", "I-IV-ii-V", "vi-ii-V-I"], autoAdvance: true, style: "jazzy" },
  // soul/latin/salsa: tienen MILES de progresiones reales en el modelo n-gram
  // (Chordonomicon) pero sin entrada aqui la inyeccion los SALTABA → sonaban con
  // la armonia generica pese a los datos. Semillas minimas de su idioma + puente.
  soul: { progressions: ["I-vi-IV-V", "ii-V-I-vi"], autoAdvance: true, style: "smooth" },
  // El gospel es MAYOR y luminoso —ahí se separa del soul, que tira a dórico— y su firma es
  // la dominante secundaria: el III7 que empuja al vi, y el I-IV con la 7ª de paso.
  gospel: { progressions: ["I-IV-I-V", "I-III7-vi-IV", "IV-I-V-I", "ii-V-I-IV"], autoAdvance: true, style: "smooth" },
  // Country: I-IV-V puro y el I-V-vi-IV de la canción moderna. Nada de préstamos raros:
  // su riqueza está en la melodía y el fraseo, no en la armonía.
  country: { progressions: ["I-IV-V-I", "I-V-vi-IV", "I-IV-I-V"], autoAdvance: true, style: "smooth" },
  // R&B: acordes con tensiones y el ii-V que resuelve tarde; ahí vive su terciopelo.
  rnb: { progressions: ["ii-V-I-vi", "I-vi-ii-V", "vi-IV-I-V"], autoAdvance: true, style: "smooth" },
  latin: { progressions: ["i-iv-V-i", "I-IV-V-IV"], autoAdvance: true, style: "latin" },
  salsa: { progressions: ["i-iv-V-i", "i-V-i-V"], autoAdvance: true, style: "latin" },
  // === Huerfanos orquestales / cinematicos / meditativos ===
  // REPERTORIO AMPLIADO (2026-08-11, oído del usuario: "al cabo de un rato suenan monótonos").
  // Estos CINCO estaban en DOS progresiones y además son los únicos que no reciben inyección
  // del modelo n-gram de acordes (chord-ngram cubre 39 géneros y a ellos no) → las dos
  // autoradas eran, literalmente, toda su vida armónica: a la cuarta canción ya te la sabes.
  // Y classical y orchestral tenían LAS MISMAS DOS, así que ni siquiera se distinguían entre sí.
  // Se sube a 5 con progresiones idiomáticas, no de relleno; cada una dice de dónde sale.
  classical: {
    progressions: [
      "I-IV-V-I",        // cadencia perfecta: la frase clásica de manual
      "vi-ii-V-I",       // círculo de quintas, el motor del período clásico
      "I-V-vi-iii",      // marcha armónica de Pachelbel (su descenso característico)
      "i-iv-V-i",        // el mismo esqueleto en menor (movimiento lento)
      "I-vi-ii-V",       // círculo completo, la vuelta a casa por el ii-V
    ], autoAdvance: true, style: "classical",
  },
  // orchestral se separa de classical: comparte la gramática funcional pero tira a lo ÉPICO
  // (modal mixolidio y menor natural), que es lo que lo distingue de un cuarteto de cámara.
  orchestral: {
    progressions: [
      "I-IV-V-I",
      "vi-ii-V-I",
      "i-VI-III-VII",    // épica menor: el arco de tensión sin resolver
      "I-bVII-IV-I",     // heroico mixolidio (el bVII que suena a fanfarria)
      "vi-IV-I-V",       // arco moderno de banda sonora
    ], autoAdvance: true, style: "epic",
  },
  cinematic: {
    progressions: [
      "i-bVI-bVII-i",
      "i-bVII-bVI-V",
      "i-v-bVI-bVII",    // ascenso de tensión sin dominante: suspense
      "bVI-bVII-i",      // cadencia épica (la que resuelve un clímax)
      "i-iv-i-V",        // lamento con dominante: drama contenido
    ], autoAdvance: true, style: "cinematic",
  },
  newage: {
    progressions: [
      "I-V-IV-I",
      "I-IV-V-IV",
      "I-II-I-bVII",     // color LIDIO: el brillo flotante del género
      "I-iii-IV-I",      // mediante suave, sin tensión de dominante
      "I-vi-IV-I",       // vuelta serena, evita la cadencia tajante
    ], autoAdvance: false, style: "ethereal",
  },
  ingravidez: { progressions: ["I-IV", "I-V-IV", "vi-IV-I-V", "I-iii-IV"], autoAdvance: false, style: "ethereal" },
  world: {
    progressions: [
      "i-bVII-i-bVII",
      "i-bVII-iv-i",
      "i-iv-bVII-i",     // vamp modal con subdominante
      "i-bIII-bVII-iv",  // giro eólico, más movimiento sin salir del modo
      "i-bVI-bVII-i",    // cadencia frigia suavizada
    ], autoAdvance: true, style: "modal",
  }
};

  // === Config para chord-ngram-sampler ===
  // temperature: <1 sesga hacia transiciones mas probables (estable, predecible),
  //              >1 aplana la distribucion (mas variedad, menos "firma").
  // samples: cuantas progresiones aprendidas inyectar por genero en el pool del auto-composer.
  const AUTO_COMPOSER_LEARNED_HARMONY = {
  industrial:  { temperature: 1.20, samples: 5 },
  house:       { temperature: 0.90, samples: 5 },
  techno:      { temperature: 0.80, samples: 5 },
  trance:      { temperature: 0.85, samples: 6 },
  goa:         { temperature: 1.20, samples: 6 },
  drumandbass: { temperature: 1.05, samples: 5 },
  trap:        { temperature: 1.10, samples: 5 },
  dubstep:     { temperature: 1.10, samples: 5 },
  lofi:        { temperature: 0.70, samples: 5 },
  ambient:     { temperature: 0.65, samples: 4 },
  rock:        { temperature: 0.85, samples: 3 },
  funkrock:    { temperature: 0.95, samples: 3 },
  grunge:      { temperature: 1.05, samples: 3 },
  hardrock:    { temperature: 0.90, samples: 3 },
  metal:       { temperature: 1.05, samples: 4 },
  punk:        { temperature: 1.20, samples: 3 },
  reggae:      { temperature: 0.75, samples: 3 },
  ska:         { temperature: 0.80, samples: 3 },
  pop:         { temperature: 0.75, samples: 3 },
  dark:        { temperature: 1.05, samples: 5 },
  mixed:       { temperature: 1.00, samples: 3 },
  arabic:      { temperature: 0.85, samples: 5 },
  jazz:        { temperature: 0.80, samples: 5 },
  funk:        { temperature: 0.90, samples: 4 },
  blues:       { temperature: 0.80, samples: 4 },
  afrobeats:   { temperature: 0.85, samples: 4 },
  reggaeton:   { temperature: 0.85, samples: 4 },
  synthwave:   { temperature: 0.85, samples: 5 },
  hiphop:      { temperature: 0.90, samples: 4 },
  drill:       { temperature: 1.00, samples: 4 },
  chillout:    { temperature: 0.70, samples: 4 },
  deephouse:   { temperature: 0.80, samples: 5 },
  techhouse:   { temperature: 0.85, samples: 5 },
  acid:        { temperature: 1.00, samples: 5 },
  psytrance:   { temperature: 1.10, samples: 5 },
  hardcore:    { temperature: 1.05, samples: 4 },
  hardtechno:  { temperature: 1.00, samples: 5 },
  // fusion: variedad moderada — el electro-funk vive del vamp, pero un pelín de sorpresa
  // armónica (nivel funk/house) evita que las canciones del género se calquen.
  fusion:      { temperature: 0.90, samples: 4 },
  // newage: lo más estable del catálogo junto a ambient — la contemplación no admite
  // transiciones improbables; pocas muestras y muy predecibles.
  newage:      { temperature: 0.65, samples: 4 }
};

  // === Config para melody por seccion ===
  // centerPitch: registro tipico (MIDI); al cambiar de seccion con resetOnTransition=true,
  //   la memoria lastPitch se setea a este valor para que la melodia "despegue" en nuevo registro.
  // temperature: multiplicador sobre la temperature del genero. >1 mas activa (chorus, bridge),
  //   <1 mas estable (intro, outro).
  // pitchRangeMax: tope duro de pitch tras voice-leading (cap en alto).
  // resetOnTransition: forzar salto de registro al entrar en esta seccion.
  const AUTO_COMPOSER_SECTION_MELODY_PROFILES = {
  intro:  { centerPitch: 60, temperature: 0.80, pitchRangeMax: 72, resetOnTransition: true },
  verse:  { centerPitch: 62, temperature: 0.95, pitchRangeMax: 76, resetOnTransition: false },
  build:  { centerPitch: 67, temperature: 1.10, pitchRangeMax: 80, resetOnTransition: false },
  chorus: { centerPitch: 70, temperature: 1.10, pitchRangeMax: 84, resetOnTransition: true },
  drop:   { centerPitch: 65, temperature: 1.00, pitchRangeMax: 80, resetOnTransition: false },
  bridge: { centerPitch: 65, temperature: 1.20, pitchRangeMax: 80, resetOnTransition: true },
  // SOLO: la sección de solo (p.ej. blues) caía a defaults y sonaba igual que el verso.
  // Registro más AGUDO e INTENSO (improvisación) — sube el techo de pitch y la temperatura.
  solo:   { centerPitch: 68, temperature: 1.25, pitchRangeMax: 84, resetOnTransition: true },
  outro:  { centerPitch: 58, temperature: 0.75, pitchRangeMax: 72, resetOnTransition: true },
  loop:   { centerPitch: 62, temperature: 1.00, pitchRangeMax: 76, resetOnTransition: false },
  break:  { centerPitch: 58, temperature: 0.85, pitchRangeMax: 76, resetOnTransition: true }
};

  // === Section-aware drums ===
  // density: multiplicador sobre hitProbability (1.0 = sin cambio).
  // temperature: multiplicador sobre la temperature del genero (>1 mas variedad).
  // Tapered: antes chorus=1.15 / drop=1.20 densificaban demasiado y rock empezaba a
  // sentirse 4-on-floor. Ahora maximo 1.10 para no diluir firmas de genero.
  // velocityBoost: multiplicador sobre velocities cuando la seccion lo pide.
  // drop/chorus pegan mas fuerte; verse/intro/outro suenan mas suaves.
  // density/temperature/velocityBoost modulan INTENSIDAD; `character` cambia el
  // CARÁCTER del patrón por sección (drums-positional-sampler.applySectionDrumCharacter),
  // respetando siempre la firma del género:
  //   snare: 'backbeat' (solo 4/12) | 'drop' (sin caja)
  //   hihatThin (solo negras) | hihatDouble (semicorcheas, sensación de subida)
  //   kickThin (solo el 1) | kickFour (refuerza 0/4/8/12, empuje)
  // Así intro/break suenan pelados, build/chorus/drop empujan, breakdown se vacía →
  // "se NOTA el cambio de sección", no solo más/menos denso.
  const AUTO_COMPOSER_SECTION_DRUMS_PROFILES = {
  intro:     { density: 0.80, temperature: 0.90, velocityBoost: 0.85, character: { snare: 'backbeat', hihatThin: true, kickThin: true } },
  verse:     { density: 0.95, temperature: 0.95, velocityBoost: 0.92, character: {} },
  groove:    { density: 1.00, temperature: 1.00, velocityBoost: 1.00, character: {} },
  prechorus: { density: 1.02, temperature: 1.12, velocityBoost: 1.10, character: { hihatDouble: true } },
  build:     { density: 1.00, temperature: 1.15, velocityBoost: 1.08, character: { hihatDouble: true } },
  chorus:    { density: 1.05, temperature: 1.05, velocityBoost: 1.15, character: { hihatDouble: true } },
  peak:      { density: 1.10, temperature: 1.00, velocityBoost: 1.25, character: { hihatDouble: true, kickFour: true } },
  drop:      { density: 1.10, temperature: 1.00, velocityBoost: 1.28, character: { hihatDouble: true, kickFour: true } },
  bridge:    { density: 1.00, temperature: 1.15, velocityBoost: 1.00, character: { snare: 'backbeat' } },
  outro:     { density: 0.85, temperature: 0.90, velocityBoost: 0.88, character: { hihatThin: true, kickThin: true } },
  final:     { density: 1.05, temperature: 1.00, velocityBoost: 1.18, character: { hihatDouble: true } },
  loop:      { density: 1.00, temperature: 1.00, velocityBoost: 1.00, character: {} },
  break:     { density: 0.65, temperature: 1.05, velocityBoost: 0.82, character: { snare: 'drop', hihatThin: true } },
  breakdown: { density: 0.60, temperature: 1.05, velocityBoost: 0.80, character: { snare: 'drop', hihatThin: true, kickThin: true } }
};

  // === Firmas de genero para drums ===
  // required: steps que DEBEN tener hit (se fuerzan tras Bernoulli sampling).
  // forbidden: steps que DEBEN estar vacios (se limpian tras Bernoulli).
  // Proposito: preservar la identidad sonora del genero incluso cuando el sampler
  // produce variantes. Sin esto, techno se diluye hacia "drums genericos densos"
  // y rock pierde backbeat claro.
  const AUTO_COMPOSER_GENRE_SIGNATURES = {
  rock:        { kick: { required: [0, 8] },          snare: { required: [4, 12] } },
  // hardrock SIN PALMAS (2026-10-29): las capas de variación (variación infinita, fills) volvían a meter la palmada de la
  // semilla genérica; la firma la prohíbe en todo el compás, como hace con lo que tropieza en los four-on-the-floor.
  hardrock:    { kick: { required: [0, 8] },          snare: { required: [4, 12] }, clap: { forbidden: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] } },
  metal:       { snare: { required: [4, 12] } },
  funkrock:    { kick: { required: [0] },             snare: { required: [4, 12] } },
  grunge:      { kick: { required: [0, 8] },          snare: { required: [4, 12] } },
  punk:        { kick: { required: [0, 4, 8, 12] },   snare: { required: [4, 12] } },
  // POP Y FUNK TAMBIÉN TIENEN UNO (2026-12-17, visto en pop synthpop 8: estribillo entero con el bombo en ........X.X.X...).
  // Eran los únicos con batería aprendida y backbeat sin firma, y el modelo pierde el uno el 20 % de las veces en pop y el 12 %
  // en funk, y la caja del 2 o del 4 alrededor del 35 %; como el groove se sostiene toda la sección, la tirada mala también.
  // Lo que se fija es lo que piden sus cartas (pop radio y synthpop: bombo en 1 y 3; funk: the One); el resto sigue libre.
  pop:         { kick: { required: [0, 8] },          snare: { required: [4, 12] } },
  funk:        { kick: { required: [0] },             snare: { required: [4, 12] } },
  // Electronicos four-on-the-floor: kick en [0,4,8,12] obligatorio, ademas
  // forbidden en [3,5,11,13] (bits que tropiezan el pulso 4/4). Se
  // permiten kicks extra en [2,6,10,14] para groove; [1,7,9,15] pueden
  // usarse ocasionalmente para ghost/fills.
  house:       { kick: { required: [0, 4, 8, 12], forbidden: [3, 5, 11, 13] }, snare: { forbidden: [0, 8] } },
  // techno con HAT EN CONTRATIEMPO (2026-09-17, oído: "aplatanado, sin furia, parece techno ambient"): el mismo
  // "sin gas" que ya se arregló en trance/goa. El tss entre bombos es el motor del género.
  techno:      { kick: { required: [0, 4, 8, 12], forbidden: [3, 5, 11, 13] }, snare: { forbidden: [0, 8] }, hihat: { required: [2, 6, 10, 14] } },
  hardtechno:  { kick: { required: [0, 4, 8, 12], forbidden: [3, 5, 11, 13] }, snare: { forbidden: [0, 8] } },
  // HARDCORE de rave (2026-10-29, caras propias): bombo distorsionado a negras y el charles en el contratiempo —medido, las
  // capas de variación lo rotaban a 3-7-11-15, la semicorchea que pisa el bombo siguiente—.
  hardcore:    { kick: { required: [0, 4, 8, 12], forbidden: [3, 5, 11, 13] }, hihat: { required: [2, 6, 10, 14] } },
  // Trance/goa: además del 4-on-floor, el HAT OFF-BEAT [2,6,10,14] es la seña del
  // empuje — el modelo aprendido lo dejaba VACÍO la mitad de los compases ("sin gas").
  trance:      { kick: { required: [0, 4, 8, 12], forbidden: [3, 5, 11, 13] }, snare: { forbidden: [0, 8] }, hihat: { required: [2, 6, 10, 14] } },
  goa:         { kick: { required: [0, 4, 8, 12], forbidden: [3, 5, 11, 13] }, snare: { forbidden: [0, 8] }, hihat: { required: [2, 6, 10, 14] } },
  industrial:  { kick: { required: [0, 4, 8, 12], forbidden: [3, 5, 11, 13] }, snare: { forbidden: [0, 8] } },
  dubstep:     { kick: { required: [0, 10] },         snare: { required: [8] } },
  trap:        {                                       snare: { required: [8] } },
  drumandbass: { kick: { required: [0, 10] },         snare: { required: [4, 12] } },
  // jungle: el 2-step del amen — kick NUNCA sobre el backbeat (ahí vive la caja),
  // hats a contratiempo para el shuffle; los ghosts los pone el modelo/variante.
  jungle:      { kick: { required: [0, 10], forbidden: [4, 12] }, snare: { required: [4, 12] }, hihat: { required: [2, 6, 10, 14] } },
  // raggamuffin: el riddim lo escribe reggae-idiom (escalera one drop → 3+3+2 → dembow → steppers por sección).
  // 2026-11-19, juez de caras: la firma de antes (bombo 0 y 10 obligatorios, caja 4 y 12 obligatoria y prohibida en 0 y 8)
  // era el esqueleto del dnb, anterior al riddim; cinco escritores la imponían en cada compás y convertían todos los
  // riddims en X.......X.X...X. con backbeat: el steppers de soundsystem sonaba el 11 % de los compases y el one drop
  // (caja en el 8) estaba prohibido. Ningún riddim pone caja en el 1: es lo único que todos comparten.
  raggamuffin: { snare: { forbidden: [0] } },
  reggae:      { kick: { required: [8] },             snare: { forbidden: [0] } },
  ska:         { snare: { required: [4, 12] } },
  dark:        { snare: { forbidden: [0] } },
  // Ingravidez FLOTA: cualquier rejilla regular (clap backbeat, hihat marcando) la
  // ancla al suelo — "demasiada base de percusión". Caja y clap prohibidos del todo;
  // hihat solo un soplo posible (step 6); kick a lo sumo el latido del 0.
  // CERO percusión (ronda 2): incluso el "soplo" de hihat permitido y el latido de
  // kick eran CÍCLICOS ("cascabeles que suenan cíclicamente... da continuidad y no
  // quiero eso"). En ingravidez la percusión entera está prohibida.
  ingravidez:  {
    snare: { forbidden: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15] },
    clap:  { forbidden: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15] },
    hihat: { forbidden: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15] },
    kick:  { forbidden: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15] },
  },
  // SALSA/LATIN: el snare lleva la CLAVE 3-2 — esqueleto [0,6,12] obligatorio para
  // que el patrón aprendido (modelo 'latin' por alias) nunca borre la seña; el
  // kick conserva el ponche del tumbao en el 6.
  // (2026-10-15: con SALSA_A_SU_TEMPO=true —apagado por defecto— salsa-idiom escribe la batería en el ciclo de
  // clave de dos compases y esta firma de un compás le re-impone la clave comprimida en algunos compases.)
  salsa:       { kick: { required: [6] },             snare: { required: [0, 6, 12] } },
  latin:       { kick: { required: [6] },             snare: { required: [0, 6, 12] } },
  mixed:       {}
};

  // === Config para drums-positional-sampler ===
  // temperature <1 polariza hacia hit/rest segun datos; >1 aplana hacia 0.5 (mas variedad).
  const AUTO_COMPOSER_LEARNED_DRUMS = {
  rock:        { temperature: 1.00 },
  funkrock:    { temperature: 1.10 },   // más exploración: el groove vive de la variación
  grunge:      { temperature: 1.05 },
  // Electronicos: temperature < 0.75 polariza mas hacia los datos aprendidos
  // (menos exploracion, mas 4/4 solido). techno/hardtechno queremos muy
  // polarizados; house puede respirar algo mas.
  house:       { temperature: 0.75 },
  techno:      { temperature: 0.65 },
  hardtechno:  { temperature: 0.60 },
  trap:        { temperature: 1.10 },
  reggae:      { temperature: 0.85 },
  ambient:     { temperature: 1.20 },
  punk:        { temperature: 1.15 },
  industrial:  { temperature: 1.10 },
  goa:         { temperature: 1.15 },
  dubstep:     { temperature: 1.10 },
  drumandbass: { temperature: 1.15 },
  lofi:        { temperature: 0.75 },
  metal:       { temperature: 1.20 },
  ska:         { temperature: 0.85 },
  hardrock:    { temperature: 1.05 },
  pop:         { temperature: 0.80 },
  dark:        { temperature: 1.25 },
  trance:      { temperature: 0.85 },
  mixed:       { temperature: 1.00 }
};

  const AUTO_COMPOSER_GENRE_TEMPOS = {
  // MEDIEVAL: rango muy ancho porque el género cubre desde el canto llano (casi sin
  // pulso) hasta el saltarello (danza rápida). Cada receta se queda con su tramo.
  medieval: { min: 60, max: 132 },
  // PALIMPSESTO: lento y estable — el material es el ataque y la cola de cada nota, y por
  // debajo de ~70 las colas se solapan y emborronan la cita; por encima de ~92 no da tiempo
  // a oír la decadencia (velocity/huecos) que distingue un motivo sano de uno olvidado.
  // PALIMPSESTO MÁS DURO (2026-08-05, encargo del usuario: "más marchoso, más hard").
  // El suelo se queda donde estaba —las recetas contemplativas siguen existiendo— pero
  // el techo sube para que las nuevas (raspado y sobrescritura) puedan EMPUJAR. Un
  // palimpsesto es un texto RASPADO: la erosión también puede ser violenta.
  palimpsesto: { min: 70, max: 124 },
  // PALIMPSESTO HARD con tempo PROPIO (2026-09-01, el usuario: "¿podemos hacerlo más
  // hard?"): heredaba el rango contemplativo (70-124) del tronco — una sesión dura podía
  // salir a 70 bpm. La fila solo se alcanza vía claveGeneroVirtual (el setter reescribe el
  // género a 'palimpsesto'); rango entre industrial (130-150) y el techo raspado del tronco.
  // REALMENTE HARD (2026-11-19): 126-148 → 142-156. Medido, sonaba a 126-128 (el sorteo duro no aplicaba el tempo de la
  // cara) y aun con él, la parte alta de 126-148 era un techno; con 142-156 raspado cae en 148-152 y sobrescritura, en
  // 150-156: el pulso de la nave sin pisar a hard techno en su techo.
  'palimpsesto-hard': { min: 142, max: 156 },
  // === ELECTRONICA HARD ===
  // INDUSTRIAL MÁS ARRIBA (11-04 noche, «que suene más como hard techno o gabber»): 130-150 → 140-160. A 144 el
  // martillo cae como un EBM; a 150-160 empuja como la escena dura sin pisar a hard techno (145-170) en su techo.
  industrial: { min: 140, max: 160 },
  hardtechno: { min: 145, max: 170 },
  // GABBER vs HARDCORE (07-30): 170-200 y 155-200 se solapaban en TODO el rango de gabber,
  // así que el sorteo los sacaba al mismo tempo (medido: 188 vs 185) y sonaban al mismo
  // género. El tempo es de lo poco que ya los separaba y se estaba perdiendo por azar.
  // Rotterdam va por encima de 175; el happy hardcore de los 90 (Scooter, Force & Styles)
  // vive en 160-175. Ambos siguen dentro de su rango canónico en audit:referentes.
  gabber: { min: 175, max: 200 },
  hardcore: { min: 155, max: 175 },
  hardstyle: { min: 148, max: 160 },
  // === ELECTRONICA ESTANDAR ===
  // SOLAPE DE FAMILIA (2026-08-30): house 118-128 / deephouse 118-126 / techhouse
  // 122-130 se pisaban casi enteros — el sorteo sacaba a los tres a 124 y el tempo,
  // que es de lo poco que ya los separaba, se perdía por azar. Se reparten sin
  // solapar y dentro de su rango canónico (audit:referentes): el deep es el lento (117-120),
  // el house el de en medio, el tech house el que empuja.
  // ABIERTO A 118-128 (2026-10-03, decisión del usuario: «sí, aunque se solape con deep y tech house»). Con 120-124
  // las caras duras que la bolsa saca primero salían todas a 122-123; ahora reparten su franja (ver houseFamily).
  house: { min: 118, max: 128 },
  // edm faltaba en TODAS las capas → caía a mixed (BPM/perfil/identidad rhodes/bancos
  // acústicos para un género electrónico). Big-room/festival: 124-132.
  edm: { min: 124, max: 132 },
  // DEEP Y TECH HOUSE CON SITIO PARA SUS CARAS (2026-10-03, el usuario: "¿es posible que suenen todas las
  // canciones parecidas?"). Con 117-120 las ocho caras de deep caían en 118-119 y, con el umbral de 2 BPM
  // del salto de tempo, se quedaban en el 120 de la canción anterior: `npm run variedad` las daba TODAS a
  // 120. Se abren a su rango real (deep 118-124, tech house 124-130) aunque pisen el house de en medio: lo
  // que los separa ahora es la cara, que reparte su franja (ver deephouseFamily).
  deephouse: { min: 118, max: 124 },
  techhouse: { min: 124, max: 130 },
  minimal: { min: 120, max: 130 },
  techno: { min: 130, max: 150 },
  // 128-140 → 118-145 (2026-11-03, referencias medidas: acid de Chicago 120, acid alemán 125, minimal de 303 126, acid de Filadelfia 134). El acid
  // house de Chicago no cabía; la franja la reparte cada cara (acidFamily).
  acid: { min: 118, max: 145 },
  // 135-145 → 128-148 (2026-11-03, tempos-a-revisar): progressive y balearic viven a 128-134 y el hard trance a 145-150;
  // con el suelo en 135 no cabían. Las referencias medidas (docs/referencias-sonido/medidas/trance.json) van a 134-137.
  // La franja de cada canción la reparte su cara (tranceFamily).
  trance: { min: 128, max: 148 },
  // 140-150 → 130-165 (2026-11-03, referencias medidas: progressive 130, full-on 138, darkpsy 150-180). Con diez pulsaciones de
  // rango todas las caras iban a 144-148; ahora la franja la reparte cada cara (psytranceFamily).
  psytrance: { min: 130, max: 165 },
  // 138-150 → 130-150 (2026-11-03, referencias: goa orquestal 131, goa francés y británico 136, goa melódico 138,
  // psy británico de los 90 142 y 143; solo el full-on 147-150). Por encima de 150 ya es psytrance moderno.
  goa: { min: 130, max: 150 },
  breakbeat: { min: 130, max: 150 },
  balkanbeats: { min: 136, max: 170 },   // 09-03 'lento'   // breakbeat con swing gitano, bailable
  fusion: { min: 110, max: 142 },        // 'más caña y más electro' (2026-08-27): suelo 104→110 y techo 142 — el pulso de club como defecto; las caras lentas siguen en la fracción baja
  // BALKAN NO TENÍA ENTRADA (2026-08-23) y era un agujero con cuatro salidas: arrancaba con
  // el rango de `mixed` (100-140, genérico de electrónica), derivaba al de perfil en run-bar,
  // el default simple devolvía 120 fijo y —lo peor— RECIPE_BPM_SNAP no se ejecutaba sin
  // tabla, así que las fracciones de BPM de cada receta NUNCA se aplicaban: un pravo-horo
  // pesado, una račenica de baile y un saz-semai íntimo salían todos al mismo tempo.
  // 100-152 reparte las SIETE danzas por la fracción de su receta: pravo-horo ~110 (el horo
  // lento y pesado), čoček ~123, brass-band ~129, kopanica/gankino ~136, račenica ~145-147
  // (la rápida de baile). Todas son danzas: por eso el suelo no baja de 100.
  balkan: { min: 112, max: 162 },   // 09-03 'lento'
  // ASIANDUB 145-172 → 92-115 (2026-08-23, oído: "suena muy rápido y los instrumentos
  // estirados"). Estaba a velocidad JUNGLE, pero sus recetas son dub (meditación, templo,
  // steppers, bazar) y su lead es sitar/ney tocando FRASES: a 160 BPM un sitar de 8 muestras
  // para 39 st va a toda pastilla y cada estirón se oye el doble. El break de 16 pasos a
  // ~100 BPM es el dub de soundsystem (medio tiempo), que es lo que piden las recetas.
  asiandub: { min: 92, max: 115 },
  jungle: { min: 160, max: 172 },        // breaks troceados; el sub camina a MEDIO tiempo
  raggamuffin: { min: 94, max: 114 },    // riddim dancehall digital (~100)
  gypsyswing: { min: 100, max: 220 },   // el manouche es música RÁPIDA: el estándar manouche en menor va a ~200 contando la negra.
  // CANTAUTOR: pausado y respirable — el tempo de alguien CANTANDO, no de bailar. Aquí
  // sí manda (hay tres tablas de BPM en el proyecto y solo esta se consume: la lección
  // de quien-manda-en-el-bpm-por-genero, que casi me muerde otra vez).
  acustico: { min: 72, max: 104 },
                                        // Con 110-135 las seis recetas caían todas en 111-135 — indistinguibles entre sí y
                                        // el género entero arrastrado. Con este rango las fracciones YA existentes reparten:
                                        // ballade 106 (la balada manouche de referencia, ~100), pompe-menor 158-189, bebop 184-220, csardas 179-218.    // electro-swing manouche
  flamenco: { min: 64, max: 104 },       // bajado 76-116→64-104 (oído 07-18 "muy aceleradas TODAS"): la densidad de semicorcheas del rasgueo+palmas ya da la viveza; el BPM alto lo volvía atropellado
  // === BASS MUSIC ===
  drumandbass: { min: 170, max: 180 },
  dubstep: { min: 138, max: 142 },
  // === URBAN ===
  trap: { min: 130, max: 150 },     // 130-150 BPM es el rango real trap moderno (half-time feel)
  hiphop: { min: 85, max: 100 },
  drill: { min: 138, max: 150 },
  reggaeton: { min: 88, max: 98 },
  afrobeats: { min: 100, max: 116 },
  // === BANDA ===
  rock: { min: 96, max: 124 },
  hardrock: { min: 110, max: 140 },
  punk: { min: 150, max: 195 },         // punk de tres acordes 170-180; el hardcore punk pasa de 200. A 138 es power pop.
  // METAL: 120-180 → 60-200 (2026-10-06, oído: "el compositor de metal parece que tiene prisa
  // por terminar… el metal no es solo velocidad, de hecho muchas veces no es velocidad").
  // Con el suelo en 120 el DOOM —heavy primitivo y doom épico: 55-80— sonaba a 120-141, el doble
  // de rápido, y el GROOVE metal de los 90 (100-120) a 144-162. El género va del doom al blast del
  // black metal, así que el rango es ancho como el del blues; las franjas de las nueve caras se
  // recolocaron a la vez (recetas-y-paletas-data.js, metalFamily) para caer en su tempo real.
  metal: { min: 60, max: 200 },
  grunge: { min: 96, max: 128 },
  funkrock: { min: 100, max: 120 },
  pop: { min: 90, max: 120 },
  // BLUES: el techo estaba en 120 y dejaba al JUMP-BLUES sonando a 106 —el blues de big band
  // de big band de los 40 va a 150-180: con ese tope no podía sonar nunca a lo que es, y el panel lo
  // enseñaba crudo ("jump-blues · 103 BPM", una balada con nombre de baile). El género abarca
  // desde el slow blues eléctrico (60-70) hasta el shuffle rápido, así que el rango tiene que ser
  // ancho como el de medieval o gypsyswing. Las franjas de las cuatro recetas se recolocaron a
  // la vez (reroll-song-variation) para que las lentas se queden donde estaban: slow-blues 71,
  // soul-blues 88, delta 101 (el delta de los 30 es rápido), jump-blues 164.
  // Oído del usuario, 2026-09-09: "las recetas de 69 suenan muy lentas".
  blues: { min: 65, max: 180 },
  // === CHILL / WORLD ===
  lofi: { min: 70, max: 90 },
  ambient: { min: 60, max: 90 },
  chillout: { min: 70, max: 110 },
  reggae: { min: 76, max: 96 },   // 65-90→70-96 (2026-09-03, 'muy lento'); 70→76 (2026-09-11, tercera vez 'muy lento': roots/dub/nyabinghi quedaban en 70-79 con one-drop = medio tiempo; ahora 76-84)
  ska: { min: 125, max: 175 },          // el ska va rápido: jamaicano 130-150, 2 Tone 150-180. A 102 no es
                                        // ska, es rocksteady — el mismo skank a la mitad de velocidad es otro género.
  dark: { min: 128, max: 138 },   // 90-120 → 128-138 (2026-12-12): el usuario, tras oírlo, define dark como «techno oscuro de nave» + «terror de película»: rápido y con el bombo mandando. Antes era ritual lento
  arabic: { min: 90, max: 130 },
  synthwave: { min: 95, max: 118 },
  jazz: { min: 100, max: 160 },
  funk: { min: 100, max: 120 },
  // SIN FILA HASTA EL 2026-10-27 (espía de rampas): disco caía al fallback 110-145 del perfil, la cara no
  // podía fijar su tempo (rangoTempoDelGenero devolvía null) y el ciclo subía de 124 a 135 en una canción.
  // Disco clásico 110-130; la franja de cada cara reparte dentro.
  disco: { min: 112, max: 128 },
  indusjungle: { min: 160, max: 172 },   // jungle industrial: el mismo tiempo que jungle
  latin: { min: 92, max: 116 },
  salsa: { min: 92, max: 106 },    // tempo SENTIDO (el motor toca el BPM literal; 180-220 = "tempo salsero" sonaba al doble, frenético). La clave/cáscara dan la energía.
  bossanova: { min: 115, max: 140 },    // el estándar de bossa ~130 contando la negra.
  soul: { min: 86, max: 106 },
  // Gospel: más lento que el soul en la mayor parte del tema (la balada de coro manda) pero
  // con techo alto, porque el shout del final acelera de verdad.
  gospel: { min: 72, max: 112 },
  // Country: del vals lento al honky-tonk rápido; el bluegrass se va aún más arriba.
  country: { min: 88, max: 132 },
  // R&B: lento y con groove — el tempo bajo es lo que deja sitio al fraseo de la voz.
  rnb: { min: 62, max: 96 },
  indian: { min: 85, max: 110 },
  nativeamerican: { min: 72, max: 96 },
  classical: { min: 88, max: 120 },
  orchestral: { min: 88, max: 120 },
  cinematic: { min: 70, max: 96 },
  newage: { min: 64, max: 88 },
  ingravidez: { min: 48, max: 66 },
  world: { min: 96, max: 116 },
  mixed: { min: 100, max: 140 }
};

  // AUTO_COMPOSER_SECTION_REAL_BANKS: definicion unica consolidada en src/config/instrument-configs.js (copia eliminada; la pisaba el orden de carga).

  // MULTIBANDA POR GÉNERO: BORRADA (triaje F0, 2026-08-13). 40 géneros × 12
  // parámetros que NUNCA sonaron (triple rotura: botón con otro id, flag que nadie
  // asigna, entrada sin conectar) y REDUNDANTE con el MultibandCompressor de
  // mastering-chain (la vía buena, tras PRO_MASTERING). La historia completa quedó
  // en la memoria multibanda-por-genero-muerto y en el git log de este archivo.

  const AUTO_COMPOSER_SONG_FORM_ORDER = [
  "auto",
  "classic",
  "festival-edm",
  "deep-house-journey",
  "cinematic-drop",
  "techno-peak-time",
  "lofi-tape",
  "dnb-roller",
  "warmup-set",
  "prime-time-set",
  "closing-set",
  "rock-anthem",
  "metal-breakdown",
  "pop-radio",
  "punk-fast",
  "ska-party",
  "reggae-dub",
  "reggae-roots",
  "arabic-journey",
];

  // Exports
  window.AUTO_COMPOSER_DRUM_FILL_PROFILES = AUTO_COMPOSER_DRUM_FILL_PROFILES;
  window.AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS = AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS;
  window.AUTO_COMPOSER_BASS_ROLE_WEIGHTS = AUTO_COMPOSER_BASS_ROLE_WEIGHTS;
  window.AUTO_COMPOSER_CLIP_PROFILES = AUTO_COMPOSER_CLIP_PROFILES;
  window.AUTO_COMPOSER_MARKOV_PROFILES = AUTO_COMPOSER_MARKOV_PROFILES;
  window.AUTO_COMPOSER_HARMONY_PROFILES = AUTO_COMPOSER_HARMONY_PROFILES;
  window.AUTO_COMPOSER_LEARNED_HARMONY = AUTO_COMPOSER_LEARNED_HARMONY;
  window.AUTO_COMPOSER_LEARNED_DRUMS = AUTO_COMPOSER_LEARNED_DRUMS;
  window.AUTO_COMPOSER_SECTION_MELODY_PROFILES = AUTO_COMPOSER_SECTION_MELODY_PROFILES;
  window.AUTO_COMPOSER_SECTION_DRUMS_PROFILES = AUTO_COMPOSER_SECTION_DRUMS_PROFILES;
  window.AUTO_COMPOSER_GENRE_SIGNATURES = AUTO_COMPOSER_GENRE_SIGNATURES;
  window.AUTO_COMPOSER_GENRE_TEMPOS = AUTO_COMPOSER_GENRE_TEMPOS;

  // ACCESOR ÚNICO del rango de tempo (revisión 2026-09-01). La tabla se leía a pelo en
  // seis sitios y cada uno tenía que acordarse de dos cosas: normalizar la clave a
  // minúsculas y pasar por claveGeneroVirtual (sin eso, las filas de los géneros
  // virtuales —palimpsesto-hard, sueño, órbita— son inalcanzables: el setter reescribe
  // state.autoComposerGenre al tronco). Tres sitios se envolvieron y otros tres se
  // quedaron sin envolver en la misma tanda: la clase se cierra con un solo lector.
  function rangoTempoDelGenero(genero) {
    const claveNormalizada = String(genero || '').toLowerCase();
    const claveConVirtuales = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(AUTO_COMPOSER_GENRE_TEMPOS, claveNormalizada)
      : claveNormalizada;
    return tempoPropioDeLaCara(claveNormalizada) || rangoDeOrbita(claveNormalizada)
      || AUTO_COMPOSER_GENRE_TEMPOS[claveConVirtuales] || null;
  }
  // ÓRBITA A 56 BPM (2026-09-27, oído: "órbita al principio le cuesta sonar bien y luego se
  // ralentiza"). Órbita se reescribe a 'ingravidez' y su rango vive en ORBITA_TEMPO_RANGE
  // (orbita-mode.js, 128-144), no en esta tabla: el accesor devolvía el de ingravidez (48-66).
  // run-bar sí usaba el del modo, pero el cambio de género (apply-genre-immediate) fijaba el
  // tempo al CENTRO de 48-66 y el ancla de tempo iba hacia allí: medido en vivo, arranca a 120,
  // cae a 56 a los 10 s y en cuatro minutos solo remonta a 66. El rango del modo tiene un dueño.
  function rangoDeOrbita(generoNormalizado) {
    if (generoNormalizado !== 'ingravidez' && generoNormalizado !== 'orbita') return null;
    const enOrbita = generoNormalizado === 'orbita'
      || (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode());
    const rango = window.ORBITA_TEMPO_RANGE;
    return (enOrbita && rango && Number.isFinite(rango.min) && Number.isFinite(rango.max)) ? rango : null;
  }
  // LA CARA QUE VIVE FUERA DEL RANGO DEL GÉNERO (2026-09-25, las caras de art-pop en fusión: el riff pesado,
  // la cuerda en bloques). Fusión va de 110 a 142 y esas canciones son medios tiempos lentos: con la franja
  // `bpm` en fracciones del rango, ninguna cara podía bajar de 110, y cuatro lectores (el
  // sorteo, run-bar dos veces, el render de Node) acotan al rango. Una cara puede declarar
  // `tempoPropio: { min, max }` y ENTONCES su franja `bpm` se lee dentro de ese rango, no del
  // género. Va aquí, en el accesor único, para que ningún lector vuelva a tirar del tempo
  // hacia el género. Solo la receta viva del MISMO género (la de la canción anterior no vale).
  function tempoPropioDeLaCara(generoNormalizado) {
    if (window.TEMPO_PROPIO_DE_CARA === false || typeof window.getActiveSongRecipe !== 'function') return null;
    const receta = window.getActiveSongRecipe();
    return rangoValidoDeReceta(receta, generoNormalizado);
  }
  function rangoValidoDeReceta(receta, generoNormalizado) {
    if (!receta || !receta.tempoPropio) return null;
    if (generoNormalizado && receta.genre && String(receta.genre).toLowerCase() !== generoNormalizado) return null;
    // Un tempo propio puede depender de un knob de su cambio (la salsa: SALSA_A_SU_TEMPO).
    // El knob ENCIENDE (2026-10-15): el tempo propio con knob solo vale si se pide (la salsa, apagada tras medirla).
    // A MEDIO TEMPO (2026-11-14, juez de caras: salsa romántica a 100 BPM, su carta pide 150-180 o 75-90). Con el knob
    // apagado la salsa se escribe a medio tempo y la cara caía en la franja del género, que no es ninguna de las dos:
    // `aMedioTempo` es el rango de su carta en esa notación.
    if (receta.tempoPropio.knob && window[receta.tempoPropio.knob] !== true) {
      const medio = receta.tempoPropio.aMedioTempo;
      return (medio && Number.isFinite(medio.min) && Number.isFinite(medio.max) && medio.max > medio.min) ? { min: medio.min, max: medio.max } : null;
    }
    const { min, max } = receta.tempoPropio;
    return (Number.isFinite(min) && Number.isFinite(max) && max > min) ? { min, max } : null;
  }
  window.rangoTempoDelGenero = rangoTempoDelGenero;
  // Para los que tienen la receta en la mano antes de que sea la viva (el sorteo de la canción).
  // Colgado del accesor, no suelto en window: es la misma pregunta con un dato más.
  rangoTempoDelGenero.deLaReceta = function rangoTempoDeLaReceta(genero, receta) {
    if (window.TEMPO_PROPIO_DE_CARA === false) return rangoTempoDelGenero(genero);
    return rangoValidoDeReceta(receta, null) || rangoTempoDelGenero(genero);
  };
  // EL TECHO DE TEMPO (2026-10-11, el usuario: «¿no lo podemos quitar solo para los casos requeridos?»). El motor
  // acotaba el tempo a 60-200 en una veintena de sitios —transporte, reloj del autocompositor, arranque, ancla,
  // interfaz—, cada uno con su 200 a mano. El reel y el jig se cuentan a la blanca (~110-120) y el breakdown de
  // bluegrass también: pedían 216-256 de negra y sonaban siempre a 200. Aquí UN techo: 200, salvo que la CARA viva
  // declare un tempoPropio por encima (hasta 260). Todo lo demás del catálogo sigue igual.
  // Knob: window.TECHO_DE_TEMPO_POR_CARA = false (200 para todos, como antes).
  const TECHO_DE_TEMPO = 200;
  const TECHO_DE_TEMPO_DE_CARA = 260;
  rangoTempoDelGenero.techo = function techoDeTempo() {
    if (window.TECHO_DE_TEMPO_POR_CARA === false || window.TEMPO_PROPIO_DE_CARA === false) return TECHO_DE_TEMPO;
    const propio = tempoPropioDeLaCara(String((window.state || {}).autoComposerGenre || '').toLowerCase());
    return propio && propio.max > TECHO_DE_TEMPO ? Math.min(TECHO_DE_TEMPO_DE_CARA, propio.max) : TECHO_DE_TEMPO;
  };
  // EL SUELO, COMO EL TECHO (2026-11-07, censo completo con las cartas de idioma): ingravidez declara 48-66 y sus
  // cartas piden 49-56 BPM, pero sonaba SIEMPRE a 60: el tempo de la cara y el ciclo de tempo de run-bar acotaban
  // con un 60 a mano. Aquí UN suelo: 60, salvo que el género vivo (o su cara) declare un rango por debajo, hasta 40.
  const SUELO_DE_TEMPO = 60;
  const SUELO_MINIMO_DE_TEMPO = 40;
  rangoTempoDelGenero.suelo = function sueloDeTempo() {
    const rango = rangoTempoDelGenero(String((window.state || {}).autoComposerGenre || '').toLowerCase());
    // Sin rango (género desconocido o tabla sin cargar) se queda en 60: Number(null) es 0 y lo bajaba a 40.
    const minimoDelRango = rango && rango.min != null ? Number(rango.min) : NaN;
    return Number.isFinite(minimoDelRango) && minimoDelRango > 0 && minimoDelRango < SUELO_DE_TEMPO
      ? Math.max(SUELO_MINIMO_DE_TEMPO, minimoDelRango) : SUELO_DE_TEMPO;
  };

  // EL SWING TAMBIÉN ES DE LA CARA (2026-10-11, crítica de "productor de house"): el swing salía
  // del perfil de tono del GÉNERO (house 0,18) y el paseo de variation-system orbitaba ese valor,
  // así que el jackin de Chicago y el progressive sueco mecían igual. Una cara puede declarar
  // `swing` y entonces es SU ancla. Accesor único para los tres escritores (entrada al género,
  // mezcla de tono y el paseo): si cada uno leyera por su lado, el paseo devolvería la cara al
  // valor del género a los pocos compases. Solo la receta viva del MISMO género.
  // Knob: window.SWING_DE_CARA = false (el del género, el de antes).
  function swingIdiomaticoDelGenero(genero) {
    const generoNormalizado = String(genero || '').toLowerCase();
    if (window.SWING_DE_CARA !== false && typeof window.getActiveSongRecipe === 'function') {
      const receta = window.getActiveSongRecipe();
      const swingDeLaCara = Number(receta && receta.swing);
      const mismoGenero = receta && (!receta.genre || String(receta.genre).toLowerCase() === generoNormalizado);
      if (mismoGenero && Number.isFinite(swingDeLaCara)) return swingDeLaCara;
    }
    const tono = (window.AUTO_COMPOSER_TONE_PROFILES || {})[generoNormalizado];
    const swingDelGenero = Number(tono && tono.swing);
    return Number.isFinite(swingDelGenero) ? swingDelGenero : null;
  }
  window.swingIdiomaticoDelGenero = swingIdiomaticoDelGenero;
  window.AUTO_COMPOSER_SONG_FORM_ORDER = AUTO_COMPOSER_SONG_FORM_ORDER;

  console.log('[AUTO_COMPOSER] Módulo cargado (336 líneas)');
})();

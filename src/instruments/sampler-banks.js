/**
 * ============================================================================
 *  NEON GRID MIXER - Sampler Banks
 * ============================================================================
 *  Bancos de instrumentos sampler (síntesis y samples reales).
 *
 *  Responsabilidades:
 *  - INSTRUMENT_SAMPLER_BANKS: Instrumentos sintetizados
 *  - INSTRUMENT_REAL_SAMPLER_BANKS: Instrumentos con samples reales
 *  - REAL_BANK_PLAYBACK_PROFILE: Perfiles de reproducción
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // INSTRUMENT SAMPLER BANKS (Síntesis)
  // ============================================

  /**
   * Bancos de instrumentos sintetizados
   * Cada instrumento define parámetros de síntesis:
   * - rootMidi: Nota MIDI de referencia
   * - grain: Tamaño de grano para granular
   * - duration: Duración base de nota
   * - attack/decay/sustain/release: Envolvente ADSR
   * - brightness: Brillo del filtro
   * - vibratoRate/Depth: Parámetros de vibrato
   * - noise: Cantidad de ruido
   * - drive: Ganancia/saturación
   * - partials: Parciales armónicos
   */
  const INSTRUMENT_SAMPLER_BANKS = {
    "guitar-electric": {
      label: "Guitarra Electrica",
      rootMidi: 52,
      grain: 0.16,
      duration: 2.1,
      attack: 0.004,
      decay: 0.34,
      sustain: 0.22,
      release: 0.42,
      brightness: 0.32,
      vibratoRate: 4.6,
      vibratoDepth: 0.0025,
      noise: 0.06,
      drive: 0.65, // Reducido de 1.35
      partials: [1, 0.72, 0.44, 0.3, 0.18, 0.1],
    },
    "guitar-spanish": {
      label: "Guitarra Espanola",
      rootMidi: 55,
      grain: 0.2,
      duration: 2.4,
      attack: 0.003,
      decay: 0.5,
      sustain: 0.14,
      release: 0.48,
      brightness: 0.2,
      vibratoRate: 5.1,
      vibratoDepth: 0.002,
      noise: 0.09,
      drive: 0.60, // Reducido de 1.18
      partials: [1, 0.62, 0.34, 0.22, 0.13, 0.08],
    },
    "bass-electric": {
      label: "Bajo Electrico",
      rootMidi: 40,
      grain: 0.14,
      duration: 2.2,
      attack: 0.005,
      decay: 0.28,
      sustain: 0.5,
      release: 0.46,
      brightness: 0.12,
      vibratoRate: 2.6,
      vibratoDepth: 0.0016,
      noise: 0.03,
      drive: 0.85, // Reducido de 1.4 - bajo necesita presencia
      partials: [1, 0.48, 0.24, 0.12, 0.06],
    },
    trumpet: {
      label: "Trompeta",
      rootMidi: 62,
      grain: 0.36,
      duration: 2.5,
      attack: 0.025,
      decay: 0.3,
      sustain: 0.6,
      release: 0.45,
      brightness: 0.34,
      vibratoRate: 5.5,
      vibratoDepth: 0.004,
      noise: 0.02,
      drive: 0.55, // Reducido de 1.22 - vientos penetrantes
      inharmonic: 0.02,
      partials: [1, 0.92, 0.61, 0.38, 0.22, 0.12],
    },
    accordion: {
      label: "Acordeon",
      rootMidi: 60,
      grain: 0.42,
      duration: 2.7,
      attack: 0.03,
      decay: 0.24,
      sustain: 0.68,
      release: 0.5,
      brightness: 0.26,
      vibratoRate: 5.2,
      vibratoDepth: 0.0038,
      noise: 0.02,
      drive: 0.55, // Reducido de 1.12
      partials: [1, 0.7, 0.52, 0.31, 0.17],
    },
    violin: {
      label: "Violin",
      rootMidi: 67,
      grain: 0.46,
      duration: 2.8,
      attack: 0.035,
      decay: 0.3,
      sustain: 0.72,
      release: 0.65,
      brightness: 0.3,
      vibratoRate: 6.1,
      vibratoDepth: 0.0055,
      noise: 0.015,
      drive: 0.55, // Reducido de 1.1
      inharmonic: 0.015,
      partials: [1, 0.78, 0.57, 0.4, 0.24, 0.14, 0.08],
    },
    "string-ensemble": {
      label: "Cuerdas Ensemble",
      rootMidi: 60,
      grain: 0.52,
      duration: 3.1,
      attack: 0.06,
      decay: 0.42,
      sustain: 0.7,
      release: 0.72,
      brightness: 0.24,
      vibratoRate: 4.8,
      vibratoDepth: 0.003,
      noise: 0.01,
      drive: 0.55, // Reducido de 1.08
      inharmonic: 0.01,
      partials: [1, 0.72, 0.5, 0.33, 0.2, 0.12],
    },
    "piano-grand": {
      label: "Piano Grand",
      rootMidi: 60,
      grain: 0.18,
      duration: 2.9,
      attack: 0.003,
      decay: 0.45,
      sustain: 0.18,
      release: 0.65,
      brightness: 0.23,
      vibratoRate: 0,
      vibratoDepth: 0,
      noise: 0.03,
      drive: 0.60, // Reducido de 1.16
      partials: [1, 0.62, 0.37, 0.24, 0.15, 0.1, 0.06],
    },
    cello: {
      label: "Cello",
      rootMidi: 48,
      grain: 0.34,
      duration: 3.2,
      attack: 0.04,
      decay: 0.3,
      sustain: 0.66,
      release: 0.72,
      brightness: 0.16,
      vibratoRate: 4.3,
      vibratoDepth: 0.0038,
      noise: 0.01,
      drive: 0.55, // Reducido de 1.08
      inharmonic: 0.01,
      partials: [1, 0.73, 0.5, 0.31, 0.18, 0.11],
    },
    "sax-tenor": {
      label: "Sax Tenor",
      rootMidi: 56,
      grain: 0.32,
      duration: 2.7,
      attack: 0.025,
      decay: 0.28,
      sustain: 0.62,
      release: 0.52,
      brightness: 0.3,
      vibratoRate: 5.7,
      vibratoDepth: 0.0045,
      noise: 0.04,
      drive: 0.55, // Reducido de 1.24 - sax penetrante
      inharmonic: 0.02,
      partials: [1, 0.88, 0.59, 0.34, 0.22, 0.14],
    },
    "brass-section": {
      label: "Brass Section",
      rootMidi: 58,
      grain: 0.38,
      duration: 2.8,
      attack: 0.022,
      decay: 0.24,
      sustain: 0.64,
      release: 0.5,
      brightness: 0.31,
      vibratoRate: 5.1,
      vibratoDepth: 0.0032,
      noise: 0.015,
      drive: 0.50, // Reducido de 1.2 - metales penetrantes
      inharmonic: 0.018,
      partials: [1, 0.91, 0.66, 0.41, 0.24, 0.13],
    },
    // === ELECTRIC PIANOS ===
    rhodes: {
      label: "Piano eléctrico",
      rootMidi: 60,
      grain: 0.14,
      duration: 3.2,
      attack: 0.002,
      decay: 0.52,
      sustain: 0.15,
      release: 0.68,
      brightness: 0.18,
      vibratoRate: 4.8,
      vibratoDepth: 0.0018,
      noise: 0.008,
      drive: 0.55, // Reducido de 1.08
      inharmonic: 0.008,
      partials: [1, 0.42, 0.18, 0.08, 0.03],
    },
    wurlitzer: {
      label: "Piano eléctrico de lengüetas",
      rootMidi: 60,
      grain: 0.12,
      duration: 2.6,
      attack: 0.002,
      decay: 0.38,
      sustain: 0.12,
      release: 0.52,
      brightness: 0.24,
      vibratoRate: 5.2,
      vibratoDepth: 0.002,
      noise: 0.012,
      drive: 0.58, // Reducido de 1.18
      inharmonic: 0.012,
      partials: [1, 0.55, 0.28, 0.14, 0.07],
    },
    // === CUERDAS ADICIONALES ===
    viola: {
      label: "Viola",
      rootMidi: 60,
      grain: 0.42,
      duration: 3.0,
      attack: 0.038,
      decay: 0.32,
      sustain: 0.68,
      release: 0.62,
      brightness: 0.24,
      vibratoRate: 5.6,
      vibratoDepth: 0.0048,
      noise: 0.012,
      drive: 0.55, // Reducido de 1.08
      inharmonic: 0.014,
      partials: [1, 0.74, 0.52, 0.36, 0.22, 0.12, 0.06],
    },
    "upright-bass": {
      label: "Contrabajo Acustico",
      rootMidi: 33,
      grain: 0.28,
      duration: 2.8,
      attack: 0.018,
      decay: 0.42,
      sustain: 0.38,
      release: 0.58,
      brightness: 0.1,
      vibratoRate: 3.2,
      vibratoDepth: 0.0022,
      noise: 0.025,
      drive: 0.70, // Reducido de 1.12 - bajo necesita presencia
      inharmonic: 0.02,
      partials: [1, 0.58, 0.32, 0.18, 0.1, 0.05],
    },
    // === VIENTOS MADERA ===
    flute: {
      label: "Flauta Traversa",
      rootMidi: 72,
      grain: 0.48,
      duration: 2.4,
      attack: 0.035,
      decay: 0.2,
      sustain: 0.75,
      release: 0.42,
      brightness: 0.42,
      vibratoRate: 5.8,
      vibratoDepth: 0.0065,
      noise: 0.045,
      drive: 0.50, // Reducido de 1.02 - flauta penetrante
      inharmonic: 0.005,
      partials: [1, 0.28, 0.08, 0.02],
    },
    clarinet: {
      label: "Clarinete",
      rootMidi: 58,
      grain: 0.38,
      duration: 2.6,
      attack: 0.028,
      decay: 0.26,
      sustain: 0.68,
      release: 0.48,
      brightness: 0.28,
      vibratoRate: 5.2,
      vibratoDepth: 0.0035,
      noise: 0.025,
      drive: 0.55, // Reducido de 1.14
      inharmonic: 0.018,
      partials: [1, 0.05, 0.72, 0.04, 0.48, 0.03, 0.28],
    },
    oboe: {
      label: "Oboe",
      rootMidi: 70,
      grain: 0.44,
      duration: 2.5,
      attack: 0.032,
      decay: 0.24,
      sustain: 0.7,
      release: 0.45,
      brightness: 0.35,
      vibratoRate: 5.5,
      vibratoDepth: 0.0042,
      noise: 0.018,
      drive: 0.55, // Reducido de 1.16
      inharmonic: 0.022,
      partials: [1, 0.88, 0.68, 0.48, 0.32, 0.18, 0.1],
    },
    // === PERCUSION MUNDIAL ===
    conga: {
      label: "Conga",
      rootMidi: 64,
      grain: 0.08,
      duration: 0.8,
      attack: 0.001,
      decay: 0.35,
      sustain: 0.05,
      release: 0.28,
      brightness: 0.28,
      vibratoRate: 0,
      vibratoDepth: 0,
      noise: 0.15,
      drive: 1.32,
      inharmonic: 0.18,
      partials: [1, 0.42, 0.18, 0.08],
    },
    bongo: {
      label: "Bongo",
      rootMidi: 72,
      grain: 0.06,
      duration: 0.5,
      attack: 0.001,
      decay: 0.22,
      sustain: 0.03,
      release: 0.18,
      brightness: 0.35,
      vibratoRate: 0,
      vibratoDepth: 0,
      noise: 0.12,
      drive: 1.28,
      inharmonic: 0.22,
      partials: [1, 0.38, 0.15, 0.06],
    },
    djembe: {
      label: "Djembe",
      rootMidi: 58,
      grain: 0.1,
      duration: 1.2,
      attack: 0.001,
      decay: 0.48,
      sustain: 0.08,
      release: 0.38,
      brightness: 0.32,
      vibratoRate: 0,
      vibratoDepth: 0,
      noise: 0.18,
      drive: 1.35,
      inharmonic: 0.15,
      partials: [1, 0.52, 0.28, 0.14, 0.06],
    },
    tabla: {
      label: "Tabla",
      rootMidi: 68,
      grain: 0.07,
      duration: 0.9,
      attack: 0.001,
      decay: 0.38,
      sustain: 0.04,
      release: 0.32,
      brightness: 0.38,
      vibratoRate: 0,
      vibratoDepth: 0,
      noise: 0.08,
      drive: 1.22,
      inharmonic: 0.25,
      partials: [1, 0.65, 0.35, 0.18, 0.08],
    },
    timpani: {
      label: "Timpani",
      rootMidi: 48,
      grain: 0.15,
      duration: 2.2,
      attack: 0.002,
      decay: 0.65,
      sustain: 0.12,
      release: 0.72,
      brightness: 0.16,
      vibratoRate: 0,
      vibratoDepth: 0,
      noise: 0.06,
      drive: 1.18,
      inharmonic: 0.08,
      partials: [1, 0.48, 0.22, 0.1, 0.04],
    },
    // === COROS ===
    choir: {
      label: "Coro Voces",
      rootMidi: 60,
      grain: 0.55,
      duration: 3.5,
      attack: 0.08,
      decay: 0.35,
      sustain: 0.72,
      release: 0.85,
      brightness: 0.22,
      vibratoRate: 5.0,
      vibratoDepth: 0.0055,
      noise: 0.008,
      drive: 1.04,
      inharmonic: 0.006,
      partials: [1, 0.68, 0.42, 0.26, 0.14, 0.08],
    },
  };

  // ============================================
  // INSTRUMENT REAL SAMPLER BANKS
  // ============================================
  // NOTA: La definición canónica está en src/config/instruments-real.js
  // Este módulo usa window.INSTRUMENT_REAL_SAMPLER_BANKS dinámicamente
  // para evitar duplicación y garantizar consistencia.

  /**
   * Getter para acceder al banco de instrumentos reales global.
   * @returns {Object} INSTRUMENT_REAL_SAMPLER_BANKS
   */
  function getRealSamplerBanksGlobal() {
    return window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  }

  // ============================================
  // REAL BANK PLAYBACK PROFILE
  // ============================================

  /**
   * Perfiles de reproducción para samples reales
   * Define rangos MIDI válidos y multiplicador de ganancia
   */
  // FUENTE ÚNICA VIVA (unificación 2026-07-04): tabla trasplantada desde app.js
  // (que la sombreaba); la const de app.js fue eliminada, así que la referencia bare
  // de trigger-one-shot resuelve ahora a window.REAL_BANK_PLAYBACK_PROFILE = ESTA.
  // TUNEAR AQUÍ. Pendiente de revalidar A OÍDO: la copia muerta anterior tenía
  // "strings-ensemble" { midiMin: 36, midiMax: 86, gainMul: 1.30 } que la viva no
  // incluía (ese banco sonaba sin clamp de rango); no se añade para no cambiar
  // comportamiento sin oírlo.
  const REAL_BANK_PLAYBACK_PROFILE = {
    // gainMul: ±1.5 dB varianza inter-banco (normalizada) con media global ~1.42.
    // Anterior media 1.22 sonaba ~1.5 dB bajo; restaurada presencia manteniendo
    // coherencia entre instrumentos del mismo tipo.
    "guitar-classical": { midiMin: 43, midiMax: 77, gainMul: 0.43 }, // NORMALIZADA por pico −2dB 07-23 (antes pico −15..−6, +10.5dB medio, UNA nota pedía +29.5) → 1.42×0.30 conserva el nivel afinado; zonas reales 40-72
    "guitar-spanish": { midiMin: 45, midiMax: 77, gainMul: 0.55 }, // NORMALIZADA por pico −2dB 07-23 (¡24 dB de dispersión entre notas!, +10.8dB medio) → 1.9×0.29 conserva nivel; // 1.42→1.9 (barrido 2026-07-09: nylon enterrada en bossanova −50/salsa −37/flamenco; NO pasa por el amp — realGuitarMode es solo eléctricas — así que el gainMul sí es la palanca)
    "guitar-flamenca": { midiMin: 40, midiMax: 72, gainMul: 1.72 }, // FreePats casi cromática G1-C6. Techo C5 (oído 07-18 "parece piano/arpa en agudas"): con 76 el plegado aterrizaba la falseta en C5-E5, ya zona cristalina; 72 la manda al registro leñoso — coherente con el clamp 72 del idiom y del rasgueo.
    "guitar-electric": { midiMin: 35, midiMax: 76, gainMul: 1.74 }, // 40→35 (11-06): metal afinado en Si (guitarra-del-riff.js); la Emily baja a Re♭2 (37), 35-36 se estiran ≤2 st · 84→76: Karoryfer recortado en el agudo (audit) · norm. pico −2dB 07-23
    // Faltaba aquí (solo estaba en sampler-banks.js) → caía a gain por defecto. Lo usa
    // ska/reggae para el skank limpio.
    "guitar-electric-clean": { midiMin: 40, midiMax: 76, gainMul: 1.5 }, // ídem Karoryfer green
    // Jazz (FSBS bridge-jazz CC0): amp cálido grabado, sin el preGain del ampli por voz.
    "guitar-acoustic-steel": { midiMin: 37, midiMax: 84, gainMul: 1.1 }, // RMS −17,5 normalizado (pipeline sfz), mismo trato que bass-*-kar
    "guitar-electric-jazz": { midiMin: 36, midiMax: 84, gainMul: 2.1 }, // norm. pico −2dB 07-23 (picos a 0.0 + 11dB dispersión) → 1.7×1.26
    // midiMin 36→28 (2026-08-05, EVIDENCIA CADUCADA — oído del usuario: "el bajo
    // machaca todo, parece que no saben tocar, y esto ya lo arreglaste hace días").
    // El 36 se puso cuando el banco NO TENÍA muestras graves: pedir 28 estiraba -8 st
    // desde la zona 36 hacia el sub inaudible. El banco de hoy (bass-electric-real,
    // 105 zonas) SÍ las tiene: 28,29,31,33,35 medidas en el manifest. Con el clamp en
    // 36, TODA la octava grave del bajo se plegaba una octava ARRIBA — el bajo vivía en
    // el registro medio (medido: suena min 38 aunque los clips escriben desde la 26),
    // machacando a guitarras y teclado, y saltando de octava a mitad de frase cuando la
    // línea cruzaba el 36 (eso es lo que se oye como "no sabe tocar"). Arreglar la
    // DINÁMICA y las LÍNEAS del bajo (agosto) hizo que el bug mordiera MÁS, porque las
    // líneas idiomáticas nuevas sí bajan al grave. midiMax 48→60 (Growlybass llega a 63).
    // gainMul 1.62→1.15 (−3 dB, MEDIDO 2026-07-11 eval:balance): tras normalizar
    // los bancos melódicos a −17.5 el bajo quedó excluido → atronaba en 3/3
    // géneros medidos (reggae −21.8 dB vs drums −28.5). El reggae conserva
    // prominencia idiomática; el techo por rol sigue por encima.
    "bass-finger-kar": { midiMin: 28, midiMax: 63, gainMul: 1.1 }, // RMS −17.5 normalizado; mismo suelo 28 que bass-electric (23-27 es sub inaudible en altavoz)
    "bass-pick-kar": { midiMin: 28, midiMax: 63, gainMul: 1.1 },
    "bass-ghost-kar": { midiMin: 28, midiMax: 62, gainMul: 1.0 },
    "bass-stac-kar": { midiMin: 28, midiMax: 62, gainMul: 1.1 },
    "bass-electric": { midiMin: 28, midiMax: 60, gainMul: 1.1 }, // norm. pico −2dB 07-23 (notas inconsistentes −25..−33 de media) → 1.15×0.95
    // SLAP: solo 5 zonas (36-48), así que el techo baja a 52 — con midiMax 60 las notas
    // altas se estirarían +12 st desde la muestra de 48 y perderían el chasquido. Las
    // líneas de bajo apenas suben de 52, así que el recorte no se nota.
    "bass-electric-slap": { midiMin: 36, midiMax: 48, gainMul: 1.1 },   // 52→48: el material acaba en 48 (2026-09-16)
    // MUTED: 13 zonas hasta 73, cubre el rango entero sin estirar.
    "bass-electric-muted": { midiMin: 36, midiMax: 60, gainMul: 1.1 },
    // FluidR3 GM (MIT): los topes son los del banco real, para no estirar fuera de él.
    // gainMul 1.0 de salida — todos van normalizados a −2 dBFS de pico, igual que el
    // resto; queda pendiente afinarlo de oído contra la mezcla.
    sitar: { midiMin: 52, midiMax: 91, gainMul: 1.0 },
    clavinet: { midiMin: 31, midiMax: 91, gainMul: 1.0 },
    panflute: { midiMin: 54, midiMax: 96, gainMul: 1.0 },
    // OJO, NO bajar el techo a 72 (probado el 2026-09-16 y revertido): el material acaba
    // ahí, sí, pero los atriles de celtic.lead@banjo-jig/reel (62-84) y country.instrument
    // (60-76) están POR ENCIMA, y ajustar el clamp los deja fuera de su banco —
    // check:atril lo canta. El techo melódico real ya lo pone la ventana de pliegue
    // (50-68); bajar esto solo mueve el problema de guardián. Decisión pendiente: o se
    // bajan esos tres atriles (cambia dónde canta el banjo en celta y country) o se
    // densifica el banco por arriba.
    banjo: { midiMin: 50, midiMax: 76, gainMul: 1.0 }, // zonas 50-74 con HUECO 66→74: el techo melódico real lo pone la ventana de pliegue (50-68)
    celesta: { midiMin: 54, midiMax: 96, gainMul: 1.0 },
    musicbox: { midiMin: 44, midiMax: 90, gainMul: 1.0 },
    // gainMul 1.56→0.88 (−5 dB, MEDIDO 2026-07-11): salsa −15.7 dB (¡4 dB sobre la
    // referencia!) y celtic −23.5 con el resto normalizado a −17.5. Compromiso
    // salsa/celtic → salsa ≈ −20.7 (junto a drums), celtic ≈ −28.5 (bajo el lead).
    "upright-bass": { midiMin: 28, midiMax: 61, gainMul: 0.88 }, // zonas 27-59 (+2): a +5 el agudo del walking sonaba estirado
    trumpet: { midiMin: 52, midiMax: 86, gainMul: 1.25 }, // U Iowa MIS MASTERIZADO 07-23 (media −17.5 como sax, shelf +7@2.6k anti-nasal): el 1.85 compensaba las muestras a −22.5; con la normalización atronaría — 1.25 = patrón sax
    sax: { midiMin: 49, midiMax: 80, gainMul: 1.25 }, // 2026-09-16: Weresax CC0, 2 capas, rango REAL del alto (49-80); antes Philharmonia alto 3 capas NORMALIZADAS a −17.5 (2026-07-10): el 1.65 compensaba el tenor viejo y bajo → con la normalización ATRONABA en jazz (−32.7); 1.25 medido
    trombone: { midiMin: 40, midiMax: 72, gainMul: 1.55 }, // U Iowa MIS 2026-07-05: cromático real 40-72, 3 capas pp/mf/ff (antes VSCO 41-67)
    "piano-acoustic": { midiMin: 21, midiMax: 108, gainMul: 1.40 },
    organ: { midiMin: 24, midiMax: 86, gainMul: 1.42 }, // zonas reales 24-84 (+5); 108 estiraba +24 // C2R..C7R real (afinación corregida 2026-06-24: el manifest estaba ~10 semitonos alto)
    // LEADS ETÉREOS con samples grabados suaves: gainMul subido para que el lead de
    // ingravidez/ambient no quede enmascarado bajo el colchón ("la oí baja" incluso
    // en solo a velocity 0.95). El harp era el peor (samples VCSL muy suaves).
    harp: { midiMin: 28, midiMax: 102, gainMul: 2.95 }, // lead de ingravidez: subido 2.7→2.95 ("subir el arpa")
    glass: { midiMin: 69, midiMax: 89, gainMul: 1.38 },   // 93→89: el material acaba en 89 (2026-09-16)
    "tubular-bells": { midiMin: 60, midiMax: 77, gainMul: 0.9 },  // ceñido a las muestras 60-76 (2026-08-26: fuera la isla 82; una campana no perdona estirones >1 st)
    kalimba: { midiMin: 53, midiMax: 75, gainMul: 1.97 } /* pico −0.1→−1.5 anti-clip 07-23; 1.7×1.16 */, // zonas reales 48-73 (+5)
    clarinet: { midiMin: 50, midiMax: 96, gainMul: 1.38 }, // U Iowa MIS 2026-07-05: cromático real 50-96, 3 capas (banco viejo tenía 9 notas)
    bagpipe: { midiMin: 65, midiMax: 81, gainMul: 0.3 }, // chanter 67-79 (±2): viento SOSTENIDO, a ±5 el soplo se estira (lección ney 2026-08-07) // zonas reales del chanter 67-79 (−5): min 50 servía gaita turbia una octava abajo // 1.55→0.8→0.4→0.3: en ingravidez "según como suena" molesta; apagada/lejana (el velo de niebla del viaje en space-motion la oscurece más en la fase Tierra). Solo se usa en ingravidez; quitada de arabic por sonar a acordeón
    // RESTAURADO 2026-07-09 (barrido: strings-ensemble ENTERRADA −15..−29 dB bajo
    // drums en arabic/salsa/soul/indian/orchestral): la entrada se perdió en la
    // deduplicación de configs (la copia muerta tenía 1.30, ver comentario arriba)
    // → caía al default 1.02 SIN plegado de registro. gainMul 2.0 por lo medido.
    // gainMul 0,35 → 0,73 (2026-12-19, lote 2 del suelo a la nota, nivel-del-banco.js). ESTE BANCO VA POR EL gainMul Y NO
    // POR LA FILA DE MEZCLA, como los demás del lote: las cuerdas están en 41 caras de ~25 géneros y TODAS tocan suave
    // (f 0,31-0,56 en 13 trazas; salsa, 0,77-0,78, y soul, 0,56, llevan fila en mix-target-table; el suelo deja de morder a f 0,80), así que la nota fuerte que
    // movería subir el gainMul casi no existe, y devolver lo suave por filas pedía ~20 filas. 0,73 = 0,28 / mediana 0,385:
    // la nota típica queda donde estaba y la dinámica vuelve. NO «unificar» con los otros bancos bajando a 0,35.
    "strings-ensemble": { midiMin: 36, midiMax: 86, gainMul: 0.73 }, // gainMul 0.22→0.35 (+4 dB, MEDIDO 2026-07-30): 0.22 era el único valor de toda la tabla fuera de la banda 1.1-2.1, quince dB por debajo de sus vecinos, y ni el trim 1.8 lo compensaba (0,22×1,8 = 0,40 efectivo). Medida: −8,5 dB bajo la batería en salsa, orchestral y classical, en las tres pasadas. La nota de arriba ya sospechaba de este número — la copia muerta de app.js declaraba 1.30 y se dejó "para no cambiar comportamiento sin oírlo"; ahora hay medida, pero se sube solo 4 dB, no los 15 /* norm. media −17.5 07-23 (+19.5dB!! picos −22, el pad estaba enterradísimo); 2.0×0.11 */,
    violin: { midiMin: 55, midiMax: 96, gainMul: 1.42 },
    // VCSL CC0, 44.1 kHz. Rangos REALES medidos del manifest tras corregir la octava
    // (+12: el nombre del fichero no coincidía con el f0, verificado con sample-pitch.py).
    psaltery: { midiMin: 70, midiMax: 90, gainMul: 1.35 },
    "pipe-organ": { midiMin: 36, midiMax: 96, gainMul: 1.0 }, // normalizado a RMS -17.5; 1.0 por debajo del renacentista (1.15) porque el pleno es MUCHO mas denso. SIN VALIDAR A OIDO: si el colchon de classical/orchestral queda corto o se come la cuerda, este es el numero.
    "renaissance-organ": { midiMin: 36, midiMax: 88, gainMul: 1.15 },
    cello: { midiMin: 36, midiMax: 77, gainMul: 1.42 }, // 2026-09-16: VSCO-2 CE Cello Section CC0 (36-77); antes Philharmonia arco 3 capas
    // V3 articulaciones: perfil = pliegue de registro activado (lección del acordeón).
    // midiMin 55→62 (2026-07-30): la muestra más grave es la 62; por debajo se estiraba −7,
    // y un spiccato estirado pierde justo el ataque que lo define.
    "violin-spic": { midiMin: 62, midiMax: 88, gainMul: 1.42 },
    viola: { midiMin: 48, midiMax: 88, gainMul: 1.42 },
    "double-bass": { midiMin: 30, midiMax: 59, gainMul: 1.1 }, // 1.5→1.1 medido (ATRONABA −20 en classical)
    "violin-lead-phil": { midiMin: 55, midiMax: 96, gainMul: 1.38 }, // Philharmonia 1 s normalizado a RMS −17.5, mismo patrón que violin-sord
    "violin-sord": { midiMin: 55, midiMax: 88, gainMul: 1.38 },
    // midiMax 77→69 (2026-07-30): la muestra más aguda es la 69; hasta 77 se estiraba +8.
    "french-horn-swell": { midiMin: 34, midiMax: 69, gainMul: 1.3 },
    // SOLISTAS SIN RED (2026-09-11, check:instrumentos SIN-RED): ocarina, hang, erhu y arpa de boca salen en
    // los sorteos de solista de celtic, medieval, world, nativeamerican, newage, chillout y balkan, y los dos
    // pianos eléctricos en pop, synthwave y chillout. Sin perfil ni ventana, nadie plegaba sus notas: la
    // ocarina (muestras 66-92) recibía el lead de medieval en 55-72 y el sampler la estiraba hasta 11
    // semitonos. Rango = el REAL del manifest (medido en FichasDeInstrumento) y gainMul 1.02, el MISMO que
    // aplicaban sin perfil (trigger-one-shot, `gainMul || 1.02`): se añade la red, no se cambia el nivel.
    ocarina: { midiMin: 66, midiMax: 88, gainMul: 1.02 },   // 92→88: el material acaba en 88 (2026-09-16)
    hang: { midiMin: 57, midiMax: 74, gainMul: 1.02 },
    // gainMul 1.02 → 3.2 (2026-10-26, el usuario: «el erhu se oye muy bajo y queda tapado»): sus archivos están grabados
    // ~12 dB por debajo del resto (cuerpo de la nota −29,5 dBFS frente a −17,6 la travesera y −16 el violín); como lead
    // de asiandub tabla-step salía a −11,6 dB de la mezcla, 4 dB bajo la flauta que le contesta.
    erhu: { midiMin: 62, midiMax: 81, gainMul: 3.2 },   // 96→81: las dos muestras Do7 eran Do5 y salieron (53dd0e7d); por encima de La5 estiraba 15 st (2026-10-22)
    "jaw-harp": { midiMin: 36, midiMax: 83, gainMul: 1.02 },
    "epiano-cp80": { midiMin: 28, midiMax: 103, gainMul: 1.02 },
    "epiano-pianet": { midiMin: 29, midiMax: 88, gainMul: 1.02 },
    "juno-stab": { midiMin: 48, midiMax: 85, gainMul: 1.02 },
    // FALTABAN (registro 07-20): bancos melódicos con manifest pero SIN perfil → la red
    // universal de pliegue por octava (trigger-one-shot) se los saltaba y una nota fuera
    // del rango muestreado se pitch-shifteaba sin techo (chipmunk agudo / sub grave).
    // folk-harp es lead de celta (harp-air/planxty/alala), saz de arabic/turco, harmonium
    // de indian. Rango = el REAL del manifest (pliega exactamente al borde muestreado).
    "folk-harp": { midiMin: 48, midiMax: 92, gainMul: 1.3 },
    // saz 0.17 → 0.9 (2026-08-11). El 0.17 venía de la normalización por pico del 07-23:
    // se subieron los samples +17,7 dB y se recortó el gainMul para "conservar nivel"…
    // conservando el nivel de cuando estaba ENTERRADO. Hoy, medido en vivo: el lead·saz de
    // balkan a −18,7 dB de su objetivo con 227 notas inaudibles, siendo el gainMul más
    // bajo del catálogo con diferencia (su fila va de 0,61 a 1,45). Y el MATERIAL lo
    // explica solo a medias: mean_volume −22,2 dB frente a −17,7 de clarinet/violin (un
    // punteado decae) — o sea que el saz necesita MÁS ganancia que sus vecinos, no 15 dB
    // menos. A 0,9 queda +14,5 dB y aún por debajo de violin (1,35).
    saz: { midiMin: 43, midiMax: 64, gainMul: 1.35 },
    harmonium: { midiMin: 36, midiMax: 74, gainMul: 0.61 } /* norm. media −17.5 07-23 (+5.9dB); 1.2×0.51 */,
    "french-horn": { midiMin: 34, midiMax: 77, gainMul: 1.3 },
    // tuba Philharmonia 3 capas (2026-07-10): el banco viejo de 9 muestras era el
    // último estirón de los orquestales; perfil = pliegue activado.
    // 22→29 (2026-09-16): el banco CC0 de VSCO-2 empieza en 29 y el clamp viejo pedía
    // siete semitonos por debajo de la muestra más grave — se servían estirando.
    // 62→55 (2026-09-16): la War Tuba de Karoryfer es un banco denso (27 notas cromáticas
    // frente a las 9 de VSCO-2) pero acaba en 55 — G3, que es donde acaba la tuba de
    // orquesta cuando no se le pide registro de solista. Pedir 62 eran siete semitonos
    // estirados desde la última muestra.
    tuba: { midiMin: 29, midiMax: 55, gainMul: 1.2 },
    "cello-spic": { midiMin: 41, midiMax: 73, gainMul: 1.42 }, // midis REMAPEADOS 2026-08-07:
    // los golpes troceados de Philharmonia llevaban midis inventados (hasta 6 st de
    // desvio, dos pares sonando la MISMA nota). Zonas reales medidas: 41-71.
    "violin-trem": { midiMin: 55, midiMax: 88, gainMul: 1.35 },
    "violin-pizz": { midiMin: 55, midiMax: 93, gainMul: 1.45 },
    "violin-trill": { midiMin: 55, midiMax: 93, gainMul: 1.38 }, // zonas reales 55-93, mezzo-piano

    "accordion-real": { midiMin: 47, midiMax: 76, gainMul: 1.38 }, // rango REAL de muestras (medido f0 07-21: roots 47-76, afinados). Antes 31-78 = notas graves estiradas -11st desde la muestra 47 ("MUY estirado" real en el pad grave del celta); ahora se PLIEGAN a octava en zona. El manifest ya etiqueta bien (sin -12; ver OCTAVA_COMPENSADA vaciado)
    // "accordion" SIN perfil = SIN plegado de registro (el pliegue universal de
    // trigger-one-shot solo actúa con bankProfile) → el pad de balkanbeats/gypsyswing
    // le pedía notas ~24 y sonaba a 17 Hz (MUDA real, criba 2026-07-10). Rango del
    // manifest 47-76 con margen de estiramiento; gainMul 1.0 = nivel intacto.
    accordion: { midiMin: 45, midiMax: 76, gainMul: 1.0 },
  
    // rhodes 29→43 (A OÍDO 2026-07-11, "el bajo toma el control"): el comping de
    // teclas llegaba VOICEADO en Fa1/Si1 (MIDI 31-36, medido en quienSono cada
    // beat) y DUPLICABA el registro del bajo → barro grave constante. Con suelo
    // en Sol2 el pliegue sube esos voicings una octava (conserva la nota) y el
    // sótano queda solo para el bajo. El rhodes real comping vive de E2 arriba.
    // midiMin 43→29 (2026-08-05, mismo barrido que el bajo): el banco cubre 29-96 y el
    // clamp descartaba CATORCE semitonos graves — el Rhodes de jazz/blues/hiphop/house/
    // chillout/minimal tocaba sus graves una octava arriba, amontonado en el registro
    // medio con el resto ("los instrumentos compiten entre sí"). Zonas reales: 29→32,
    // 35→39, 40→44 (estiramiento máximo 4 st, dentro del umbral del detector).
    rhodes: { midiMin: 33, midiMax: 92, gainMul: 1.40 },   // 29-96→33-92: el Wurlitzer va de 33 a 92 (2026-09-16)
    "drums-808": { midiMin: 36, midiMax: 72, gainMul: 1.32, type: "drums" },
    bongo: { midiMin: 48, midiMax: 72, gainMul: 1.51, type: "percussion" } /* pico 0dB→−1.5 anti-clip 07-23; 1.28×1.18 */,
    conga: { midiMin: 60, midiMax: 72, gainMul: 1.55, type: "percussion" } /* pico 0dB→−1.5 anti-clip 07-23; 1.30×1.19 */,
    djembe: { midiMin: 48, midiMax: 72, gainMul: 1.56, type: "percussion" } /* pico 0dB→−1.5 anti-clip 07-23; 1.32×1.18 */,
    "drums-acoustic": { midiMin: 36, midiMax: 72, gainMul: 1.35, type: "drums" },
    darbuka: { midiMin: 36, midiMax: 72, gainMul: 0.63, type: "drums" } /* norm. pico −2dB 07-23 (+6.6dB); 1.35×0.47 */,
    // FLAUTA DULCE (recorder soprano). midiMin llega por fin a su SUELO REAL, 72
    // (2026-08-03, oído en medieval + traza con "⚠ MUY estirado"): las muestras
    // empiezan en C5 y el clamp en 67 dejaba estirar CINCO semitonos por debajo de la
    // más grave — muy pasado del ±2 st donde un banco deja de sonar a su instrumento.
    // Es seguro porque el rango (24) sigue por encima de 19, así que el motor PLIEGA
    // por octavas en vez de aplastar: la melodía conserva su contorno y sus clases de
    // altura, y suena una octava arriba. Que es exactamente lo que hace un músico: una
    // soprano no puede dar por debajo de su C5. Historial del número: 60 (−12 st,
    // medido en balkan) → 67 (−5) → 72 (0).
    flute: { midiMin: 72, midiMax: 96, gainMul: 1.7 }, // afinación corregida 2026-06-24: recorder soprano sonaba 1 octava ALTA (+12); roots reales C5..C7
    // midiMax 79→72 (2026-07-30): el comentario de al lado YA decía "zonas reales 48-72
    // (+5≈+7)" — estaba diagnosticado y sin aplicar.
    "fm-piano": { midiMin: 48, midiMax: 72, gainMul: 1.40 }, // zonas reales 48-72 // afinación corregida 2026-06-24: roots reales C3/C4/C5 (48/60/72), manifest los declaraba bajos
    // midiMax 72→54 (2026-07-30): el banco solo tiene CUATRO muestras (36,42,48,54) y el
    // clamp dejaba pedir hasta 72 → una nota ahí estiraba la muestra de 54 DIECIOCHO
    // semitonos. El timpani es percusión AFINADA: a esa distancia no es un timpani, es un
    // golpe grave irreconocible. Ahora las notas altas se pliegan por octavas dentro de lo
    // sampleado. Con 4 muestras y huecos de 6, sigue siendo un banco pobre: esto evita el
    // caso peor, no lo arregla (ver validate:cobertura-bancos).
    // Y PEOR AÚN (medido 2026-08-07, npm run audit:notareal): esas "4 muestras" no eran 4
    // alturas. El espectro dice que Low, C2 y C3 suenan LAS TRES a 66 Hz (C2=36) y solo
    // High está una octava arriba (130 Hz, C3=48) — los nombres mentían. O sea: pedirle un
    // C3 al timpani devolvía una muestra que sonaba una OCTAVA por debajo, contra la
    // armonía. Manifest corregido a 36/36/36/48 (las tres de 36 son round-robin de golpe,
    // variedad gratis) y el techo baja 54→52 para no pedir 6 st por encima de la última
    // muestra real, que es justo lo que canta check:clamp.
    // 36→41 (2026-09-16): el timpani-vcsl empieza en 41; pedir cinco semitonos por debajo
    // era estirar la muestra más grave hasta perder el parche.
    timpani: { midiMin: 41, midiMax: 52, gainMul: 1.61, type: "percussion" } /* pico 0dB→−1.5 anti-clip 07-23; 1.35×1.19 */,
    // Árabes: sin entrada, oud/ney caían a gainMul 1.02 (más bajo que el resto de
    // melódicos ~1.42) → arabic se oía por debajo. gainMul propio para igualarlos.
    // Re-extraído 2026-08-07 (PCM crudo de ArabTurk.sf2): 23 muestras casi por tonos
    // 38-74 — antes el render cada 4 st tiraba densidad que el SF2 sí tiene.
    // oud 2,40 → 1,20 y techo 76 → 74 (2026-08-12, oído: "árabe suena raro… notas
    // estiradas artificiales"). Medido en vivo: el lead·oud picaba a +6,0 dB LINEAL (2,0)
    // — saturando la cadena entera, el "raro" — y tocaba hasta MIDI 80 cuando su última
    // muestra real es 74: +6 semitonos de pitch-up sobre una cuerda pulsada = el ardilla
    // artificial. El gainMul era el MÁS ALTO del catálogo (la fila va 0,6-1,45): el
    // péndulo de un rescate antiguo, como guitar-spanish. A 1,20 pica ~0 dB; el techo en
    // la última zona real hace que el pliegue universal trabaje donde hay madera.
    // 38-74 → 43-64 (2026-09-16): el oud de ArabTurk se retiró por licencia y el nombre
    // "oud" lo sirve ahora el SAZ (CC0), que va de 43 a 64. El clamp viejo pedía cinco
    // semitonos por debajo y diez por encima de lo muestreado: puro estirado.
    oud: { midiMin: 43, midiMax: 64, gainMul: 1.20 },
    // ney BAJADO 2.80→1.70: como SEGUNDA voz fija del takht dominaba ("siempre flauta, tapa
    // al resto, satura") y a 2.80 sumaba demasiado al musicBus. A 1.70 sigue audible pero
    // por DEBAJO del lead (oud/sessionLeadBank) → el solista rotado se oye. (El oud, lead
    // principal, también bajado 2.80→2.40 para dar headroom sin perder presencia.)
    // ney re-extraído 2026-08-07: el SF2 solo tiene 4 muestras REALES (71/77/83/93) —
    // el banco anterior "52-88" era el sample B2 estirado hasta −19 st (oído: "la
    // flauta estira notas" en asiandub). Rango jugable acotado a ±3 st de estirón;
    // por debajo de 68 el motor pliega la octava.
    // 68→71: la primera muestra REAL es 71; con el suelo en 68 las notas 68-70 se
    // servían estiradas −3 st. Y el techo sube a 90 a propósito: con menos de 19
    // semitonos de rango trigger-one-shot deja de plegar por octavas y CLAMPA, que
    // aplastaría los graves contra el 71 en vez de subirlos una octava.
    ney: { midiMin: 71, midiMax: 90, gainMul: 0.71 } /* norm. media −17.5 07-23; 1.70×0.42 */,
    // Espejos que faltaban respecto a sampler-banks.js (sin entrada aquí caían a gain
    // por defecto 1.02 según la ruta): pools de reroll por género + nuevos 2026-06.
    qanun: { midiMin: 68, midiMax: 92, gainMul: 0.76 } /* norm. pico −2dB 07-23 (+5.3dB, ±11 dispersión); 1.4×0.54 */, // zonas reales 70-90 (±5) // afinación corregida 2026-06-24: manifest 1 octava ALTA (+12)
    // 2026-11-09, bancos de Asia: el rango es el de las muestras (dizi 67-91, gayageum 36-74, saron/demung 62-84,
    // gangsa 63-98). El gamelan no se estira: la escala del género solo pide sus ranuras.
    dizi: { midiMin: 67, midiMax: 93, gainMul: 1.0 },
    gayageum: { midiMin: 36, midiMax: 76, gainMul: 1.0 },
    "saron-pelog": { midiMin: 62, midiMax: 84, gainMul: 1.0 },
    gangsa: { midiMin: 63, midiMax: 98, gainMul: 1.0 },
    "percusion-asia": { midiMin: 36, midiMax: 71, gainMul: 1.0 },
    dantranh: { midiMin: 60, midiMax: 85, gainMul: 1.4 }, // zonas reales 47-83 (+5) // afinación corregida 2026-06-24: manifest 1 octava ALTA (+12)
    vibraphone: { midiMin: 53, midiMax: 90, gainMul: 0.44 } /* norm. pico −2dB 07-23 (+12.9dB; el 1.9 compensaba el entierro); 1.9×0.23 */, // 1.6→1.9 (barrido 2026-07-09: enterrado en lofi −44 y bossanova −49) // zonas reales 48-88 (+5) // afinación corregida 2026-06-24: manifest 1 octava ALTA (+12)
    marimba: { midiMin: 41, midiMax: 96, gainMul: 1.4 }, // afinación corregida 2026-06-24: manifest 1 octava ALTA (+12)
    // Tope 60 → 115 (11-04): el banco tiene el cencerro en 97 y las chapas y tics de 102-115 (31-10), y con el tope en 60
    // todo lo que se pedía por encima sonaba como ihit-6 — el cencerro, los tics y la mitad de los golpes fuertes de industrial.
    "metal-perc": { midiMin: 24, midiMax: 115, gainMul: 1.3 },
    ukulele: { midiMin: 58, midiMax: 74, gainMul: 0.64 } /* norm. pico −2dB 07-23 (+6.9dB); 1.42×0.45 */, // zonas reales 60-72 (+5)
    // gainMul 0,30 → 0,64 (2026-12-19, lote 5 del suelo a la nota, nivel-del-banco.js), POR EL gainMul como las cuerdas: sus tres
    // usos tocan suave (cinematic pulso-ostinato f 0,39, asiandub pagoda/oan 0,47; el suelo mordía hasta f 0,93) y con 0,30
    // bajaban 6-7,6 dB. 0,64 = 0,28 / 0,44: ostinato −1,0, asiandub +0,6, y vuelve la dinámica.
    xylophone: { midiMin: 67, midiMax: 96, gainMul: 0.64 } /* norm. pico −2dB 07-23 (+13.2dB, ±23 dispersión); 1.35×0.22 */, // afinación corregida 2026-06-24: manifest 1 octava ALTA (+12)
    "transverse-flute": { midiMin: 59, midiMax: 97, gainMul: 1.40 }, // U Iowa MIS vib 2026-07-05: cromático real 59-97, 2 capas mf/ff (pp introceable por respiración)
    "transverse-flute-recta": { midiMin: 59, midiMax: 97, gainMul: 1.40 }, // las mismas muestras, sin bucle (2026-10-22)
    "trumpet-stab-phil": { midiMin: 53, midiMax: 84, gainMul: 1.25 }, // Philharmonia 025 f/ff normalizado a RMS −17.5 como trumpet (U Iowa): mismo patrón de ganancia
    "trumpet-stac": { midiMin: 53, midiMax: 84, gainMul: 1.0 }, // NORMALIZADO por pico a −2 dB 07-23 (antes −13..−35 dB, ¡los stabs de salsa/ska eran casi inaudibles!); afinación corregida 2026-06-24 (+12)
  };

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================

  /**
   * Obtiene un banco de sampler sintetizado
   * @param {string} instrumentId - ID del instrumento
   * @returns {Object|null} Configuración del banco
   */
  function getSynthSamplerBank(instrumentId) {
    return INSTRUMENT_SAMPLER_BANKS[instrumentId] || null;
  }

  /**
   * Obtiene un banco de sampler real
   * @param {string} instrumentId - ID del instrumento
   * @returns {Object|null} Configuración del banco
   */
  function getRealSamplerBank(instrumentId) {
    return getRealSamplerBanksGlobal()[instrumentId] || null;
  }

  /**
   * Obtiene el perfil de reproducción de un banco real
   * @param {string} instrumentId - ID del instrumento
   * @returns {Object|null} Perfil de reproducción
   */
  function getPlaybackProfile(instrumentId) {
    return REAL_BANK_PLAYBACK_PROFILE[instrumentId] || null;
  }

  /**
   * Lista todos los instrumentos sintetizados disponibles
   * @returns {string[]} IDs de instrumentos
   */
  function getAvailableSynthInstruments() {
    return Object.keys(INSTRUMENT_SAMPLER_BANKS);
  }

  /**
   * Lista todos los instrumentos reales disponibles
   * @returns {string[]} IDs de instrumentos
   */
  function getAvailableRealInstruments() {
    return Object.keys(getRealSamplerBanksGlobal());
  }

  /**
   * Verifica si una nota MIDI está en rango para un instrumento real
   * @param {string} instrumentId - ID del instrumento
   * @param {number} midiNote - Nota MIDI
   * @returns {boolean} True si está en rango
   */
  function isNoteInRange(instrumentId, midiNote) {
    const profile = REAL_BANK_PLAYBACK_PROFILE[instrumentId];
    if (!profile) return true;
    return midiNote >= profile.midiMin && midiNote <= profile.midiMax;
  }

  /**
   * Obtiene la etiqueta de un instrumento
   * @param {string} instrumentId - ID del instrumento
   * @returns {string} Etiqueta del instrumento
   */
  function getInstrumentLabel(instrumentId) {
    const synth = INSTRUMENT_SAMPLER_BANKS[instrumentId];
    if (synth) return synth.label;

    const realBanks = getRealSamplerBanksGlobal();
    const real = realBanks[instrumentId];
    if (real) return real.label;

    return instrumentId;
  }

  /**
   * Información de diagnóstico
   * @returns {Object} Estadísticas
   */
  function getSamplerBanksInfo() {
    return {
      synthInstruments: Object.keys(INSTRUMENT_SAMPLER_BANKS).length,
      realInstruments: Object.keys(getRealSamplerBanksGlobal()).length,
      playbackProfiles: Object.keys(REAL_BANK_PLAYBACK_PROFILE).length,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const SamplerBanks = {
    // Constantes (INSTRUMENT_REAL_SAMPLER_BANKS viene de instruments-real.js)
    INSTRUMENT_SAMPLER_BANKS,
    REAL_BANK_PLAYBACK_PROFILE,
    // Getter para acceder a los bancos reales (definidos en instruments-real.js)
    get INSTRUMENT_REAL_SAMPLER_BANKS() {
      return getRealSamplerBanksGlobal();
    },

    // Funciones de utilidad
    getSynthSamplerBank,
    getRealSamplerBank,
    getPlaybackProfile,
    getAvailableSynthInstruments,
    getAvailableRealInstruments,
    isNoteInRange,
    getInstrumentLabel,
    getSamplerBanksInfo,
  };

  // Exportación dual
  window.SamplerBanks = SamplerBanks;

  // Compatibilidad con constantes globales
  // NOTA: INSTRUMENT_REAL_SAMPLER_BANKS se define en instruments-real.js (no sobreescribir aquí)
  // export retirado (consolidación duplicados): fuente única gana por orden de carga; const local se conserva para uso interno. Ver scripts/audit/find-duplicate-globals.js
  window.REAL_BANK_PLAYBACK_PROFILE = REAL_BANK_PLAYBACK_PROFILE;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SamplerBanks;
  }

  console.log('[SamplerBanks] Módulo cargado (INSTRUMENT_REAL_SAMPLER_BANKS delegado a instruments-real.js)');

})();

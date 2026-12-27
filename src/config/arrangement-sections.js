/**
 * ============================================================================
 * ARRANGEMENT SECTIONS CONFIGURATION
 * Configuración de secciones de arreglo por género musical
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // ARRANGEMENT SECTIONS BY GENRE
  // ============================================

  // Estructura de secciones base (EDM)
  const ARRANGEMENT_SECTIONS = [
    { name: "Intro", bars: 8, gain: { kick: 0.82, snare: 0.55, hihat: 0.65, bass: 0.65, clap: 0.45 } },
    { name: "Build", bars: 8, gain: { kick: 0.95, snare: 0.75, hihat: 0.85, bass: 0.8, clap: 0.55 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 1, hihat: 1, bass: 1, clap: 0.9 } },
    { name: "Break", bars: 8, gain: { kick: 0.75, snare: 0.72, hihat: 0.7, bass: 0.72, clap: 0.55 } },
  ];

  // Estructura para géneros de banda
  const ARRANGEMENT_SECTIONS_BAND = [
    { name: "Intro", bars: 8, gain: { kick: 0.78, snare: 0.6, hihat: 0.68, bass: 0.72, clap: 0.4 } },
    { name: "Verse", bars: 16, gain: { kick: 0.92, snare: 0.88, hihat: 0.78, bass: 0.92, clap: 0.5 } },
    { name: "Chorus", bars: 16, gain: { kick: 1, snare: 1, hihat: 0.9, bass: 1, clap: 0.6 } },
    { name: "Verse", bars: 16, gain: { kick: 0.92, snare: 0.88, hihat: 0.78, bass: 0.92, clap: 0.5 } },
    { name: "Chorus", bars: 16, gain: { kick: 1, snare: 1, hihat: 0.92, bass: 1, clap: 0.62 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.82, snare: 0.8, hihat: 0.72, bass: 0.85, clap: 0.45 } },
    { name: "Chorus", bars: 16, gain: { kick: 1, snare: 1, hihat: 0.95, bass: 1, clap: 0.65 } },
    { name: "Outro", bars: 8, gain: { kick: 0.75, snare: 0.65, hihat: 0.65, bass: 0.75, clap: 0.35 } },
  ];

  const ARRANGEMENT_SECTIONS_PUNK_FAST = [
    { name: "Intro", bars: 4, gain: { kick: 0.8, snare: 0.72, hihat: 0.72, bass: 0.8, clap: 0.4 } },
    { name: "Verse", bars: 8, gain: { kick: 0.95, snare: 0.92, hihat: 0.85, bass: 0.95, clap: 0.5 } },
    { name: "Chorus", bars: 8, gain: { kick: 1, snare: 1, hihat: 0.92, bass: 1, clap: 0.58 } },
    { name: "Verse", bars: 8, gain: { kick: 0.95, snare: 0.92, hihat: 0.85, bass: 0.95, clap: 0.5 } },
    { name: "Chorus", bars: 8, gain: { kick: 1, snare: 1, hihat: 0.95, bass: 1, clap: 0.62 } },
    { name: "Bridge", bars: 4, gain: { kick: 0.85, snare: 0.82, hihat: 0.78, bass: 0.88, clap: 0.45 } },
    { name: "Chorus", bars: 8, gain: { kick: 1, snare: 1, hihat: 0.96, bass: 1, clap: 0.65 } },
    { name: "Outro", bars: 4, gain: { kick: 0.78, snare: 0.68, hihat: 0.65, bass: 0.78, clap: 0.35 } },
  ];

  const ARRANGEMENT_SECTIONS_REGGAE_DUB = [
    { name: "Intro", bars: 8, gain: { kick: 0.75, snare: 0.55, hihat: 0.6, bass: 0.8, clap: 0.35 } },
    { name: "Verse", bars: 16, gain: { kick: 0.88, snare: 0.72, hihat: 0.72, bass: 0.96, clap: 0.45 } },
    { name: "Chorus", bars: 16, gain: { kick: 0.95, snare: 0.82, hihat: 0.78, bass: 1, clap: 0.52 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.78, snare: 0.62, hihat: 0.65, bass: 0.9, clap: 0.4 } },
    { name: "Verse", bars: 16, gain: { kick: 0.88, snare: 0.72, hihat: 0.72, bass: 0.96, clap: 0.45 } },
    { name: "Chorus", bars: 16, gain: { kick: 0.95, snare: 0.85, hihat: 0.8, bass: 1, clap: 0.55 } },
    { name: "Outro", bars: 8, gain: { kick: 0.72, snare: 0.52, hihat: 0.58, bass: 0.82, clap: 0.32 } },
  ];

  // ============================================
  // REAL64 GENRE-SPECIFIC SECTIONS
  // ============================================

  const ARRANGEMENT_SECTIONS_ROCK_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.78, snare: 0.58, hihat: 0.65, bass: 0.72, clap: 0.35 } },
    { name: "Verse", bars: 12, gain: { kick: 0.92, snare: 0.86, hihat: 0.78, bass: 0.92, clap: 0.48 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.9, bass: 1, clap: 0.6 } },
    { name: "Verse", bars: 8, gain: { kick: 0.92, snare: 0.86, hihat: 0.78, bass: 0.92, clap: 0.48 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.82, snare: 0.8, hihat: 0.72, bass: 0.85, clap: 0.42 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.92, bass: 1, clap: 0.62 } },
    { name: "Outro", bars: 4, gain: { kick: 0.75, snare: 0.6, hihat: 0.62, bass: 0.75, clap: 0.32 } },
  ];

  const ARRANGEMENT_SECTIONS_PUNK_REAL64 = [
    { name: "Intro", bars: 4, gain: { kick: 0.8, snare: 0.72, hihat: 0.72, bass: 0.8, clap: 0.38 } },
    { name: "Verse", bars: 8, gain: { kick: 0.95, snare: 0.92, hihat: 0.85, bass: 0.95, clap: 0.5 } },
    { name: "Chorus", bars: 8, gain: { kick: 1, snare: 1, hihat: 0.92, bass: 1, clap: 0.58 } },
    { name: "Verse", bars: 8, gain: { kick: 0.95, snare: 0.92, hihat: 0.85, bass: 0.95, clap: 0.5 } },
    { name: "Chorus", bars: 8, gain: { kick: 1, snare: 1, hihat: 0.94, bass: 1, clap: 0.6 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.88, snare: 0.85, hihat: 0.8, bass: 0.9, clap: 0.45 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.96, bass: 1, clap: 0.65 } },
    { name: "Outro", bars: 8, gain: { kick: 0.78, snare: 0.68, hihat: 0.68, bass: 0.8, clap: 0.35 } },
  ];

  const ARRANGEMENT_SECTIONS_REGGAE_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.74, snare: 0.52, hihat: 0.58, bass: 0.8, clap: 0.32 } },
    { name: "Verse", bars: 12, gain: { kick: 0.88, snare: 0.72, hihat: 0.72, bass: 0.96, clap: 0.45 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.94, snare: 0.82, hihat: 0.78, bass: 1, clap: 0.52 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.78, snare: 0.62, hihat: 0.65, bass: 0.9, clap: 0.38 } },
    { name: "Verse", bars: 8, gain: { kick: 0.88, snare: 0.72, hihat: 0.72, bass: 0.96, clap: 0.45 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.95, snare: 0.84, hihat: 0.8, bass: 1, clap: 0.55 } },
    { name: "Outro", bars: 4, gain: { kick: 0.72, snare: 0.52, hihat: 0.56, bass: 0.82, clap: 0.3 } },
  ];

  const ARRANGEMENT_SECTIONS_SKA_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.6, snare: 0.5, hihat: 0.56, bass: 0.7, clap: 0.2 } },
    { name: "Verse", bars: 12, gain: { kick: 0.88, snare: 0.8, hihat: 0.76, bass: 0.9, clap: 0.36 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.96, snare: 0.94, hihat: 0.86, bass: 0.98, clap: 0.52 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.72, snare: 0.7, hihat: 0.62, bass: 0.82, clap: 0.26 } },
    { name: "Verse", bars: 8, gain: { kick: 0.88, snare: 0.8, hihat: 0.76, bass: 0.9, clap: 0.36 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.98, snare: 0.96, hihat: 0.9, bass: 1, clap: 0.56 } },
    { name: "Outro", bars: 4, gain: { kick: 0.52, snare: 0.42, hihat: 0.46, bass: 0.62, clap: 0.14 } },
  ];

  const ARRANGEMENT_SECTIONS_POP_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.72, snare: 0.58, hihat: 0.62, bass: 0.62, clap: 0.32 } },
    { name: "Verse", bars: 16, gain: { kick: 0.88, snare: 0.84, hihat: 0.74, bass: 0.86, clap: 0.42 } },
    { name: "Pre-Chorus", bars: 8, gain: { kick: 0.92, snare: 0.9, hihat: 0.8, bass: 0.9, clap: 0.5 } },
    { name: "Chorus", bars: 16, gain: { kick: 1, snare: 1, hihat: 0.9, bass: 1, clap: 0.62 } },
    { name: "Verse", bars: 8, gain: { kick: 0.88, snare: 0.84, hihat: 0.74, bass: 0.86, clap: 0.42 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.76, snare: 0.78, hihat: 0.68, bass: 0.78, clap: 0.34 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.94, bass: 1, clap: 0.66 } },
    { name: "Outro", bars: 4, gain: { kick: 0.58, snare: 0.48, hihat: 0.5, bass: 0.62, clap: 0.2 } },
  ];

  const ARRANGEMENT_SECTIONS_REGGAETON_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.7, snare: 0.62, hihat: 0.72, bass: 0.72, clap: 0.62 } },
    { name: "Verse", bars: 12, gain: { kick: 0.92, snare: 0.82, hihat: 0.86, bass: 0.9, clap: 0.82 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 0.9, hihat: 0.92, bass: 1, clap: 0.9 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.78, snare: 0.72, hihat: 0.78, bass: 0.82, clap: 0.72 } },
    { name: "Verse", bars: 8, gain: { kick: 0.9, snare: 0.8, hihat: 0.84, bass: 0.9, clap: 0.8 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 0.92, hihat: 0.94, bass: 1, clap: 0.92 } },
    { name: "Outro", bars: 4, gain: { kick: 0.62, snare: 0.54, hihat: 0.62, bass: 0.7, clap: 0.58 } },
  ];

  const ARRANGEMENT_SECTIONS_AFROBEATS_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.64, snare: 0.56, hihat: 0.66, bass: 0.72, clap: 0.58 } },
    { name: "Verse", bars: 12, gain: { kick: 0.86, snare: 0.78, hihat: 0.82, bass: 0.88, clap: 0.76 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.94, snare: 0.84, hihat: 0.88, bass: 0.94, clap: 0.82 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.74, snare: 0.68, hihat: 0.74, bass: 0.8, clap: 0.66 } },
    { name: "Verse", bars: 8, gain: { kick: 0.86, snare: 0.78, hihat: 0.82, bass: 0.88, clap: 0.76 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.96, snare: 0.88, hihat: 0.9, bass: 0.96, clap: 0.86 } },
    { name: "Outro", bars: 4, gain: { kick: 0.52, snare: 0.46, hihat: 0.54, bass: 0.62, clap: 0.48 } },
  ];

  const ARRANGEMENT_SECTIONS_METAL_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.82, snare: 0.72, hihat: 0.86, bass: 0.78, clap: 0.14 } },
    { name: "Verse", bars: 12, gain: { kick: 0.96, snare: 0.9, hihat: 0.92, bass: 0.92, clap: 0.2 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 0.98, hihat: 0.96, bass: 1, clap: 0.24 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.84, snare: 0.82, hihat: 0.82, bass: 0.86, clap: 0.14 } },
    { name: "Verse", bars: 8, gain: { kick: 0.96, snare: 0.9, hihat: 0.92, bass: 0.92, clap: 0.2 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.98, bass: 1, clap: 0.26 } },
    { name: "Outro", bars: 4, gain: { kick: 0.64, snare: 0.56, hihat: 0.62, bass: 0.62, clap: 0.08 } },
  ];

  // EL CLÍMAX SE PREPARA (2026-09-24, el usuario con El hombre y la Tierra y El coche fantástico de
  // referencia: "no quiero que todo suene como el coche fantástico, pero esas referencias tienen
  // INTENCIÓN"). Medido en tres canciones: la forma iba de verso a estribillo sin subida —la fase
  // build no existía—, así que el lead cantaba sin parar desde el compás 8 y el estribillo no LLEGABA.
  // El Pre-Chorus (tipo "subida" → fase build en forma-por-secciones) activa lo que el plan de capas
  // ya tenía escrito para el build y nunca sonaba: el arp manda, el pad crece y el lead calla para volver.
  const ARRANGEMENT_SECTIONS_SYNTHWAVE_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.62, snare: 0.52, hihat: 0.58, bass: 0.68, clap: 0.42 } },
    { name: "Verse", bars: 8, gain: { kick: 0.84, snare: 0.78, hihat: 0.76, bass: 0.86, clap: 0.52 } },
    { name: "Pre-Chorus", bars: 4, gain: { kick: 0.88, snare: 0.86, hihat: 0.8, bass: 0.9, clap: 0.58 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.92, snare: 0.88, hihat: 0.82, bass: 0.94, clap: 0.6 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.72, snare: 0.68, hihat: 0.66, bass: 0.78, clap: 0.46 } },
    { name: "Verse", bars: 8, gain: { kick: 0.84, snare: 0.78, hihat: 0.76, bass: 0.86, clap: 0.52 } },
    { name: "Pre-Chorus", bars: 4, gain: { kick: 0.9, snare: 0.88, hihat: 0.82, bass: 0.92, clap: 0.6 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.94, snare: 0.9, hihat: 0.84, bass: 0.96, clap: 0.62 } },
    { name: "Outro", bars: 4, gain: { kick: 0.46, snare: 0.4, hihat: 0.42, bass: 0.56, clap: 0.32 } },
  ];

  const ARRANGEMENT_SECTIONS_DRILL_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.72, snare: 0.56, hihat: 0.72, bass: 0.72, clap: 0.2 } },
    { name: "Verse", bars: 12, gain: { kick: 0.94, snare: 0.82, hihat: 0.9, bass: 0.94, clap: 0.24 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 0.88, hihat: 0.96, bass: 1, clap: 0.26 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.78, snare: 0.68, hihat: 0.8, bass: 0.84, clap: 0.16 } },
    { name: "Verse", bars: 8, gain: { kick: 0.94, snare: 0.82, hihat: 0.9, bass: 0.94, clap: 0.24 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 0.9, hihat: 0.98, bass: 1, clap: 0.28 } },
    { name: "Outro", bars: 4, gain: { kick: 0.62, snare: 0.5, hihat: 0.62, bass: 0.68, clap: 0.12 } },
  ];

  const ARRANGEMENT_SECTIONS_HARDCORE_REAL64 = [
    { name: "Intro", bars: 4, gain: { kick: 0.82, snare: 0.74, hihat: 0.78, bass: 0.82, clap: 0.18 } },
    { name: "Verse", bars: 8, gain: { kick: 0.98, snare: 0.94, hihat: 0.92, bass: 0.96, clap: 0.24 } },
    { name: "Chorus", bars: 8, gain: { kick: 1, snare: 1, hihat: 0.98, bass: 1, clap: 0.28 } },
    { name: "Verse", bars: 8, gain: { kick: 0.98, snare: 0.94, hihat: 0.92, bass: 0.96, clap: 0.24 } },
    { name: "Breakdown", bars: 4, gain: { kick: 0.72, snare: 0.68, hihat: 0.62, bass: 0.78, clap: 0.12 } },
    { name: "Chorus", bars: 8, gain: { kick: 1, snare: 1, hihat: 1, bass: 1, clap: 0.32 } },
    { name: "Outro", bars: 4, gain: { kick: 0.76, snare: 0.68, hihat: 0.64, bass: 0.72, clap: 0.14 } },
  ];

  // ============================================
  // ELECTRONIC GENRES
  // ============================================

  const ARRANGEMENT_SECTIONS_TECHNO_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.72, snare: 0, hihat: 0.45, bass: 0.35, clap: 0 } },
    { name: "Build", bars: 8, gain: { kick: 0.88, snare: 0.35, hihat: 0.72, bass: 0.65, clap: 0.25 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.65, hihat: 0.92, bass: 1, clap: 0.55 } },
    { name: "Break", bars: 8, gain: { kick: 0.42, snare: 0.25, hihat: 0.55, bass: 0.45, clap: 0.15 } },
    { name: "Build", bars: 8, gain: { kick: 0.9, snare: 0.45, hihat: 0.82, bass: 0.75, clap: 0.35 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.72, hihat: 0.96, bass: 1, clap: 0.62 } },
    { name: "Outro", bars: 8, gain: { kick: 0.65, snare: 0.18, hihat: 0.42, bass: 0.38, clap: 0.08 } },
  ];

  const ARRANGEMENT_SECTIONS_HOUSE_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.75, snare: 0.15, hihat: 0.55, bass: 0.42, clap: 0.35 } },
    { name: "Verse", bars: 16, gain: { kick: 0.92, snare: 0.45, hihat: 0.78, bass: 0.82, clap: 0.58 } },
    { name: "Build", bars: 8, gain: { kick: 0.95, snare: 0.55, hihat: 0.85, bass: 0.88, clap: 0.68 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.72, hihat: 0.95, bass: 1, clap: 0.82 } },
    { name: "Break", bars: 8, gain: { kick: 0.55, snare: 0.28, hihat: 0.58, bass: 0.52, clap: 0.42 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.75, hihat: 0.98, bass: 1, clap: 0.85 } },
    { name: "Outro", bars: 8, gain: { kick: 0.62, snare: 0.22, hihat: 0.48, bass: 0.45, clap: 0.28 } },
  ];

  const ARRANGEMENT_SECTIONS_TRANCE_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.52, snare: 0, hihat: 0.38, bass: 0.32, clap: 0.15 } },
    { name: "Build", bars: 16, gain: { kick: 0.78, snare: 0.35, hihat: 0.65, bass: 0.62, clap: 0.42 } },
    { name: "Breakdown", bars: 8, gain: { kick: 0.25, snare: 0.15, hihat: 0.42, bass: 0.48, clap: 0.25 } },
    { name: "Build", bars: 8, gain: { kick: 0.85, snare: 0.52, hihat: 0.82, bass: 0.78, clap: 0.58 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.72, hihat: 0.95, bass: 1, clap: 0.75 } },
    { name: "Break", bars: 8, gain: { kick: 0.35, snare: 0.18, hihat: 0.48, bass: 0.45, clap: 0.22 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.78, hihat: 0.98, bass: 1, clap: 0.82 } },
    { name: "Outro", bars: 8, gain: { kick: 0.45, snare: 0.12, hihat: 0.35, bass: 0.38, clap: 0.12 } },
  ];

  const ARRANGEMENT_SECTIONS_DNB_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.68, snare: 0.55, hihat: 0.62, bass: 0.58, clap: 0.12 } },
    { name: "Build", bars: 8, gain: { kick: 0.85, snare: 0.78, hihat: 0.82, bass: 0.78, clap: 0.22 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 1, hihat: 0.98, bass: 1, clap: 0.28 } },
    { name: "Break", bars: 8, gain: { kick: 0.42, snare: 0.45, hihat: 0.52, bass: 0.55, clap: 0.08 } },
    { name: "Build", bars: 8, gain: { kick: 0.88, snare: 0.85, hihat: 0.88, bass: 0.82, clap: 0.25 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 1, hihat: 1, bass: 1, clap: 0.32 } },
    { name: "Outro", bars: 8, gain: { kick: 0.55, snare: 0.48, hihat: 0.52, bass: 0.52, clap: 0.08 } },
  ];

  const ARRANGEMENT_SECTIONS_DUBSTEP_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.55, snare: 0.35, hihat: 0.45, bass: 0.42, clap: 0.18 } },
    { name: "Build", bars: 8, gain: { kick: 0.78, snare: 0.58, hihat: 0.65, bass: 0.68, clap: 0.35 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.88, hihat: 0.82, bass: 1, clap: 0.65 } },
    { name: "Break", bars: 8, gain: { kick: 0.28, snare: 0.22, hihat: 0.38, bass: 0.35, clap: 0.12 } },
    { name: "Build", bars: 8, gain: { kick: 0.82, snare: 0.65, hihat: 0.72, bass: 0.75, clap: 0.42 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.92, hihat: 0.88, bass: 1, clap: 0.72 } },
    { name: "Outro", bars: 8, gain: { kick: 0.48, snare: 0.32, hihat: 0.42, bass: 0.45, clap: 0.15 } },
  ];

  const ARRANGEMENT_SECTIONS_TRAP_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.62, snare: 0.42, hihat: 0.75, bass: 0.58, clap: 0.28 } },
    { name: "Verse", bars: 16, gain: { kick: 0.88, snare: 0.72, hihat: 0.92, bass: 0.85, clap: 0.55 } },
    { name: "Build", bars: 8, gain: { kick: 0.92, snare: 0.82, hihat: 0.98, bass: 0.9, clap: 0.68 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.9, hihat: 1, bass: 1, clap: 0.78 } },
    { name: "Break", bars: 8, gain: { kick: 0.45, snare: 0.35, hihat: 0.65, bass: 0.52, clap: 0.25 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.92, hihat: 1, bass: 1, clap: 0.82 } },
    { name: "Outro", bars: 8, gain: { kick: 0.52, snare: 0.38, hihat: 0.62, bass: 0.48, clap: 0.22 } },
  ];

  const ARRANGEMENT_SECTIONS_AMBIENT_REAL64 = [
    { name: "Intro", bars: 16, gain: { kick: 0.22, snare: 0, hihat: 0.18, bass: 0.35, clap: 0 } },
    { name: "Verse", bars: 16, gain: { kick: 0.35, snare: 0.12, hihat: 0.28, bass: 0.52, clap: 0.08 } },
    { name: "Build", bars: 8, gain: { kick: 0.45, snare: 0.22, hihat: 0.38, bass: 0.62, clap: 0.15 } },
    { name: "Chorus", bars: 16, gain: { kick: 0.55, snare: 0.32, hihat: 0.45, bass: 0.75, clap: 0.22 } },
    { name: "Break", bars: 8, gain: { kick: 0.28, snare: 0.08, hihat: 0.22, bass: 0.42, clap: 0.05 } },
    { name: "Outro", bars: 16, gain: { kick: 0.18, snare: 0, hihat: 0.15, bass: 0.32, clap: 0 } },
  ];

  const ARRANGEMENT_SECTIONS_LOFI_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.55, snare: 0.38, hihat: 0.52, bass: 0.48, clap: 0.18 } },
    { name: "Verse", bars: 16, gain: { kick: 0.72, snare: 0.58, hihat: 0.68, bass: 0.72, clap: 0.35 } },
    { name: "Chorus", bars: 16, gain: { kick: 0.78, snare: 0.65, hihat: 0.75, bass: 0.82, clap: 0.45 } },
    { name: "Verse", bars: 16, gain: { kick: 0.72, snare: 0.58, hihat: 0.68, bass: 0.72, clap: 0.35 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.58, snare: 0.42, hihat: 0.55, bass: 0.62, clap: 0.25 } },
    { name: "Chorus", bars: 16, gain: { kick: 0.8, snare: 0.68, hihat: 0.78, bass: 0.85, clap: 0.48 } },
    { name: "Outro", bars: 8, gain: { kick: 0.45, snare: 0.28, hihat: 0.42, bass: 0.45, clap: 0.12 } },
  ];

  const ARRANGEMENT_SECTIONS_GOA_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.55, snare: 0.18, hihat: 0.42, bass: 0.38, clap: 0.12 } },
    { name: "Build", bars: 16, gain: { kick: 0.82, snare: 0.42, hihat: 0.72, bass: 0.68, clap: 0.35 } },
    { name: "Breakdown", bars: 8, gain: { kick: 0.32, snare: 0.15, hihat: 0.45, bass: 0.52, clap: 0.18 } },
    { name: "Build", bars: 8, gain: { kick: 0.88, snare: 0.55, hihat: 0.85, bass: 0.82, clap: 0.48 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.72, hihat: 0.95, bass: 1, clap: 0.62 } },
    { name: "Break", bars: 8, gain: { kick: 0.38, snare: 0.22, hihat: 0.52, bass: 0.55, clap: 0.22 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.78, hihat: 0.98, bass: 1, clap: 0.68 } },
    { name: "Outro", bars: 8, gain: { kick: 0.48, snare: 0.15, hihat: 0.38, bass: 0.42, clap: 0.1 } },
  ];

  const ARRANGEMENT_SECTIONS_HARDTECHNO_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.82, snare: 0.25, hihat: 0.55, bass: 0.52, clap: 0.15 } },
    { name: "Build", bars: 8, gain: { kick: 0.95, snare: 0.52, hihat: 0.82, bass: 0.78, clap: 0.35 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.75, hihat: 0.98, bass: 1, clap: 0.55 } },
    { name: "Break", bars: 4, gain: { kick: 0.52, snare: 0.28, hihat: 0.55, bass: 0.52, clap: 0.18 } },
    { name: "Build", bars: 4, gain: { kick: 0.92, snare: 0.58, hihat: 0.88, bass: 0.85, clap: 0.42 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.82, hihat: 1, bass: 1, clap: 0.62 } },
    { name: "Outro", bars: 8, gain: { kick: 0.72, snare: 0.22, hihat: 0.48, bass: 0.48, clap: 0.12 } },
  ];

  const ARRANGEMENT_SECTIONS_INDUSTRIAL_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.78, snare: 0.42, hihat: 0.62, bass: 0.65, clap: 0.22 } },
    { name: "Build", bars: 8, gain: { kick: 0.92, snare: 0.65, hihat: 0.78, bass: 0.82, clap: 0.38 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.85, hihat: 0.92, bass: 1, clap: 0.55 } },
    { name: "Break", bars: 8, gain: { kick: 0.55, snare: 0.38, hihat: 0.52, bass: 0.58, clap: 0.22 } },
    { name: "Build", bars: 8, gain: { kick: 0.95, snare: 0.72, hihat: 0.85, bass: 0.88, clap: 0.45 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.92, hihat: 0.98, bass: 1, clap: 0.62 } },
    { name: "Outro", bars: 8, gain: { kick: 0.62, snare: 0.35, hihat: 0.48, bass: 0.55, clap: 0.18 } },
  ];

  // ============================================
  // ELECTRONIC SUB-GENRES (dedicated plans)
  // ============================================

  // PSYTRANCE — long hypnotic ride, no chorus, psychedelic break
  const ARRANGEMENT_SECTIONS_PSYTRANCE_REAL64 = [
    { name: "Intro", bars: 16, gain: { kick: 0.58, snare: 0, hihat: 0.35, bass: 0.32, clap: 0 } },
    { name: "Build", bars: 16, gain: { kick: 0.88, snare: 0.3, hihat: 0.62, bass: 0.72, clap: 0.22 } },
    { name: "Drop", bars: 32, gain: { kick: 1, snare: 0.58, hihat: 0.92, bass: 1, clap: 0.48 } },
    { name: "Break", bars: 8, gain: { kick: 0.25, snare: 0.12, hihat: 0.45, bass: 0.52, clap: 0.2 } },
    { name: "Build", bars: 8, gain: { kick: 0.92, snare: 0.52, hihat: 0.85, bass: 0.88, clap: 0.42 } },
    { name: "Drop", bars: 32, gain: { kick: 1, snare: 0.68, hihat: 0.98, bass: 1, clap: 0.58 } },
    { name: "Outro", bars: 16, gain: { kick: 0.45, snare: 0.1, hihat: 0.3, bass: 0.38, clap: 0.08 } },
  ];

  // MINIMAL — sparse, patient, slow-evolving
  const ARRANGEMENT_SECTIONS_MINIMAL_REAL64 = [
    { name: "Intro", bars: 16, gain: { kick: 0.55, snare: 0, hihat: 0.32, bass: 0.28, clap: 0 } },
    { name: "Loop", bars: 32, gain: { kick: 0.82, snare: 0.18, hihat: 0.55, bass: 0.62, clap: 0.15 } },
    { name: "Variation", bars: 16, gain: { kick: 0.88, snare: 0.28, hihat: 0.68, bass: 0.72, clap: 0.25 } },
    { name: "Loop", bars: 32, gain: { kick: 0.92, snare: 0.32, hihat: 0.72, bass: 0.78, clap: 0.3 } },
    { name: "Break", bars: 8, gain: { kick: 0.25, snare: 0.08, hihat: 0.35, bass: 0.42, clap: 0.1 } },
    { name: "Loop", bars: 32, gain: { kick: 0.95, snare: 0.38, hihat: 0.78, bass: 0.85, clap: 0.35 } },
    { name: "Outro", bars: 16, gain: { kick: 0.5, snare: 0.1, hihat: 0.28, bass: 0.32, clap: 0.08 } },
  ];

  // TECHHOUSE — percussive groove, funky
  const ARRANGEMENT_SECTIONS_TECHHOUSE_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.72, snare: 0.15, hihat: 0.6, bass: 0.5, clap: 0.3 } },
    { name: "Groove", bars: 16, gain: { kick: 0.92, snare: 0.48, hihat: 0.82, bass: 0.85, clap: 0.6 } },
    { name: "Build", bars: 8, gain: { kick: 0.95, snare: 0.62, hihat: 0.88, bass: 0.9, clap: 0.7 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.75, hihat: 0.95, bass: 1, clap: 0.82 } },
    { name: "Break", bars: 8, gain: { kick: 0.52, snare: 0.3, hihat: 0.58, bass: 0.55, clap: 0.4 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.8, hihat: 0.98, bass: 1, clap: 0.88 } },
    { name: "Outro", bars: 8, gain: { kick: 0.6, snare: 0.22, hihat: 0.5, bass: 0.45, clap: 0.3 } },
  ];

  // DEEPHOUSE — vocal-led, jazzy chorus
  const ARRANGEMENT_SECTIONS_DEEPHOUSE_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.65, snare: 0.2, hihat: 0.52, bass: 0.48, clap: 0.3 } },
    { name: "Verse", bars: 16, gain: { kick: 0.85, snare: 0.42, hihat: 0.72, bass: 0.82, clap: 0.55 } },
    { name: "Chorus", bars: 16, gain: { kick: 0.95, snare: 0.6, hihat: 0.85, bass: 0.95, clap: 0.7 } },
    { name: "Break", bars: 8, gain: { kick: 0.5, snare: 0.25, hihat: 0.55, bass: 0.58, clap: 0.38 } },
    { name: "Verse", bars: 12, gain: { kick: 0.88, snare: 0.48, hihat: 0.75, bass: 0.85, clap: 0.58 } },
    { name: "Chorus", bars: 16, gain: { kick: 1, snare: 0.68, hihat: 0.92, bass: 1, clap: 0.78 } },
    { name: "Outro", bars: 8, gain: { kick: 0.55, snare: 0.22, hihat: 0.48, bass: 0.5, clap: 0.28 } },
  ];

  // ACID — slow 303 burnoff
  const ARRANGEMENT_SECTIONS_ACID_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.7, snare: 0, hihat: 0.42, bass: 0.4, clap: 0 } },
    { name: "Build", bars: 16, gain: { kick: 0.88, snare: 0.3, hihat: 0.7, bass: 0.7, clap: 0.2 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.55, hihat: 0.9, bass: 1, clap: 0.45 } },
    { name: "Break", bars: 8, gain: { kick: 0.42, snare: 0.2, hihat: 0.55, bass: 0.55, clap: 0.18 } },
    { name: "Build", bars: 8, gain: { kick: 0.92, snare: 0.5, hihat: 0.85, bass: 0.85, clap: 0.4 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.65, hihat: 0.95, bass: 1, clap: 0.55 } },
    { name: "Outro", bars: 8, gain: { kick: 0.62, snare: 0.15, hihat: 0.4, bass: 0.4, clap: 0.1 } },
  ];

  // GABBER — ultra-fast, short sections
  const ARRANGEMENT_SECTIONS_GABBER_REAL64 = [
    { name: "Intro", bars: 4, gain: { kick: 0.88, snare: 0.28, hihat: 0.6, bass: 0.6, clap: 0.18 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.7, hihat: 0.95, bass: 1, clap: 0.52 } },
    { name: "Break", bars: 4, gain: { kick: 0.55, snare: 0.32, hihat: 0.6, bass: 0.58, clap: 0.22 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.8, hihat: 1, bass: 1, clap: 0.6 } },
    { name: "Break", bars: 4, gain: { kick: 0.58, snare: 0.35, hihat: 0.62, bass: 0.58, clap: 0.25 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.85, hihat: 1, bass: 1, clap: 0.68 } },
    { name: "Outro", bars: 4, gain: { kick: 0.72, snare: 0.22, hihat: 0.5, bass: 0.5, clap: 0.15 } },
  ];

  // EDM — festival peak-time
  const ARRANGEMENT_SECTIONS_EDM_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.68, snare: 0.12, hihat: 0.5, bass: 0.4, clap: 0.3 } },
    { name: "Build", bars: 16, gain: { kick: 0.9, snare: 0.52, hihat: 0.82, bass: 0.82, clap: 0.65 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.78, hihat: 0.98, bass: 1, clap: 0.85 } },
    { name: "Break", bars: 8, gain: { kick: 0.3, snare: 0.15, hihat: 0.42, bass: 0.45, clap: 0.25 } },
    { name: "Build", bars: 8, gain: { kick: 0.92, snare: 0.62, hihat: 0.9, bass: 0.88, clap: 0.72 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.82, hihat: 1, bass: 1, clap: 0.92 } },
    { name: "Outro", bars: 8, gain: { kick: 0.58, snare: 0.2, hihat: 0.45, bass: 0.42, clap: 0.28 } },
  ];

  // HIPHOP — verse-heavy, hook repeating
  const ARRANGEMENT_SECTIONS_HIPHOP_REAL64 = [
    { name: "Intro", bars: 4, gain: { kick: 0.65, snare: 0.45, hihat: 0.7, bass: 0.6, clap: 0.35 } },
    { name: "Verse", bars: 16, gain: { kick: 0.92, snare: 0.82, hihat: 0.88, bass: 0.9, clap: 0.62 } },
    { name: "Hook", bars: 8, gain: { kick: 1, snare: 0.92, hihat: 0.95, bass: 1, clap: 0.78 } },
    { name: "Verse", bars: 16, gain: { kick: 0.92, snare: 0.82, hihat: 0.88, bass: 0.9, clap: 0.62 } },
    { name: "Hook", bars: 8, gain: { kick: 1, snare: 0.94, hihat: 0.96, bass: 1, clap: 0.82 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.72, snare: 0.65, hihat: 0.75, bass: 0.78, clap: 0.48 } },
    { name: "Hook", bars: 12, gain: { kick: 1, snare: 0.96, hihat: 0.98, bass: 1, clap: 0.86 } },
    { name: "Outro", bars: 4, gain: { kick: 0.55, snare: 0.4, hihat: 0.55, bass: 0.52, clap: 0.3 } },
  ];

  // BREAKBEAT — breaks & atmosphere
  const ARRANGEMENT_SECTIONS_BREAKBEAT_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.62, snare: 0.48, hihat: 0.58, bass: 0.52, clap: 0.2 } },
    { name: "Build", bars: 8, gain: { kick: 0.82, snare: 0.72, hihat: 0.78, bass: 0.72, clap: 0.32 } },
    { name: "Drop", bars: 16, gain: { kick: 0.98, snare: 0.95, hihat: 0.92, bass: 0.98, clap: 0.48 } },
    { name: "Break", bars: 8, gain: { kick: 0.38, snare: 0.4, hihat: 0.5, bass: 0.55, clap: 0.15 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 1, hihat: 0.98, bass: 1, clap: 0.55 } },
    { name: "Outro", bars: 8, gain: { kick: 0.5, snare: 0.42, hihat: 0.48, bass: 0.48, clap: 0.15 } },
  ];

  // DARK — doom atmosphere + industrial heavy
  const ARRANGEMENT_SECTIONS_DARK_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.55, snare: 0.2, hihat: 0.38, bass: 0.72, clap: 0.1 } },
    { name: "Build", bars: 8, gain: { kick: 0.82, snare: 0.48, hihat: 0.58, bass: 0.88, clap: 0.25 } },
    { name: "Drop", bars: 16, gain: { kick: 0.98, snare: 0.7, hihat: 0.78, bass: 1, clap: 0.4 } },
    { name: "Break", bars: 8, gain: { kick: 0.38, snare: 0.25, hihat: 0.4, bass: 0.62, clap: 0.15 } },
    { name: "Build", bars: 8, gain: { kick: 0.88, snare: 0.58, hihat: 0.68, bass: 0.92, clap: 0.32 } },
    { name: "Drop", bars: 16, gain: { kick: 1, snare: 0.82, hihat: 0.88, bass: 1, clap: 0.48 } },
    { name: "Outro", bars: 8, gain: { kick: 0.45, snare: 0.22, hihat: 0.32, bass: 0.6, clap: 0.1 } },
  ];

  // ============================================
  // BAND SUB-GENRES (dedicated plans)
  // ============================================

  // HARDROCK — heavier bridges than rock
  const ARRANGEMENT_SECTIONS_HARDROCK_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.82, snare: 0.62, hihat: 0.7, bass: 0.78, clap: 0.32 } },
    { name: "Verse", bars: 8, gain: { kick: 0.94, snare: 0.88, hihat: 0.82, bass: 0.94, clap: 0.48 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.92, bass: 1, clap: 0.62 } },
    { name: "Verse", bars: 8, gain: { kick: 0.94, snare: 0.88, hihat: 0.82, bass: 0.94, clap: 0.48 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.94, bass: 1, clap: 0.65 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.88, snare: 0.85, hihat: 0.78, bass: 0.9, clap: 0.5 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.98, bass: 1, clap: 0.7 } },
    { name: "Outro", bars: 8, gain: { kick: 0.78, snare: 0.62, hihat: 0.65, bass: 0.78, clap: 0.35 } },
  ];

  // GRUNGE — soft/loud dynamics
  const ARRANGEMENT_SECTIONS_GRUNGE_REAL64 = [
    { name: "Intro", bars: 4, gain: { kick: 0.55, snare: 0.42, hihat: 0.5, bass: 0.6, clap: 0.22 } },
    { name: "Verse", bars: 12, gain: { kick: 0.75, snare: 0.62, hihat: 0.62, bass: 0.78, clap: 0.32 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.92, bass: 1, clap: 0.65 } },
    { name: "Verse", bars: 8, gain: { kick: 0.72, snare: 0.58, hihat: 0.6, bass: 0.75, clap: 0.3 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.94, bass: 1, clap: 0.68 } },
    { name: "Break", bars: 8, gain: { kick: 0.52, snare: 0.38, hihat: 0.45, bass: 0.62, clap: 0.2 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 1, hihat: 0.98, bass: 1, clap: 0.72 } },
    { name: "Outro", bars: 4, gain: { kick: 0.58, snare: 0.42, hihat: 0.5, bass: 0.6, clap: 0.22 } },
  ];

  // FUNKROCK — funk verse, rock chorus
  const ARRANGEMENT_SECTIONS_FUNKROCK_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.72, snare: 0.58, hihat: 0.72, bass: 0.82, clap: 0.42 } },
    { name: "Verse", bars: 12, gain: { kick: 0.85, snare: 0.78, hihat: 0.85, bass: 0.92, clap: 0.58 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 0.98, hihat: 0.88, bass: 1, clap: 0.7 } },
    { name: "Verse", bars: 8, gain: { kick: 0.85, snare: 0.78, hihat: 0.85, bass: 0.92, clap: 0.58 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.78, snare: 0.72, hihat: 0.82, bass: 0.88, clap: 0.52 } },
    { name: "Chorus", bars: 16, gain: { kick: 1, snare: 1, hihat: 0.92, bass: 1, clap: 0.75 } },
    { name: "Outro", bars: 4, gain: { kick: 0.62, snare: 0.5, hihat: 0.6, bass: 0.72, clap: 0.32 } },
  ];

  // BLUES — 12-bar derived
  const ARRANGEMENT_SECTIONS_BLUES_REAL64 = [
    { name: "Intro", bars: 4, gain: { kick: 0.55, snare: 0.45, hihat: 0.55, bass: 0.7, clap: 0.2 } },
    { name: "Verse", bars: 12, gain: { kick: 0.8, snare: 0.72, hihat: 0.72, bass: 0.88, clap: 0.4 } },
    { name: "Verse", bars: 12, gain: { kick: 0.85, snare: 0.78, hihat: 0.78, bass: 0.92, clap: 0.45 } },
    // "Solo", no "Bridge" (2026-09-11): el blues no tiene puente; el tercer coro es el del solista
    // (SONG_STRUCTURES.blues lo llama solo). Con "Bridge" la forma lo trataba como respiro de 4 en 4.
    { name: "Solo", bars: 12, gain: { kick: 0.92, snare: 0.88, hihat: 0.85, bass: 0.98, clap: 0.55 } },
    { name: "Verse", bars: 12, gain: { kick: 0.88, snare: 0.82, hihat: 0.8, bass: 0.95, clap: 0.5 } },
    { name: "Outro", bars: 4, gain: { kick: 0.5, snare: 0.4, hihat: 0.5, bass: 0.68, clap: 0.18 } },
  ];

  // JAZZ — theme + solos
  const ARRANGEMENT_SECTIONS_JAZZ_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.45, snare: 0.42, hihat: 0.68, bass: 0.75, clap: 0.15 } },
    { name: "Theme", bars: 16, gain: { kick: 0.65, snare: 0.6, hihat: 0.82, bass: 0.88, clap: 0.25 } },
    { name: "Solo", bars: 16, gain: { kick: 0.72, snare: 0.7, hihat: 0.88, bass: 0.92, clap: 0.3 } },
    { name: "Solo", bars: 16, gain: { kick: 0.78, snare: 0.75, hihat: 0.92, bass: 0.94, clap: 0.35 } },
    { name: "Theme", bars: 16, gain: { kick: 0.7, snare: 0.65, hihat: 0.85, bass: 0.9, clap: 0.28 } },
    { name: "Outro", bars: 8, gain: { kick: 0.42, snare: 0.38, hihat: 0.62, bass: 0.72, clap: 0.12 } },
  ];

  // FUNK — extended groove
  const ARRANGEMENT_SECTIONS_FUNK_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.72, snare: 0.55, hihat: 0.72, bass: 0.85, clap: 0.4 } },
    { name: "Groove", bars: 16, gain: { kick: 0.9, snare: 0.78, hihat: 0.88, bass: 0.95, clap: 0.6 } },
    { name: "Chorus", bars: 12, gain: { kick: 0.98, snare: 0.88, hihat: 0.92, bass: 1, clap: 0.72 } },
    { name: "Groove", bars: 16, gain: { kick: 0.9, snare: 0.78, hihat: 0.88, bass: 0.95, clap: 0.6 } },
    { name: "Bridge", bars: 8, gain: { kick: 0.8, snare: 0.7, hihat: 0.82, bass: 0.88, clap: 0.5 } },
    { name: "Chorus", bars: 12, gain: { kick: 1, snare: 0.92, hihat: 0.95, bass: 1, clap: 0.78 } },
    { name: "Outro", bars: 4, gain: { kick: 0.6, snare: 0.48, hihat: 0.6, bass: 0.72, clap: 0.3 } },
  ];

  // CHILLOUT — gentle ambient-adjacent
  const ARRANGEMENT_SECTIONS_CHILLOUT_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.42, snare: 0.15, hihat: 0.38, bass: 0.55, clap: 0.12 } },
    { name: "Theme", bars: 16, gain: { kick: 0.62, snare: 0.35, hihat: 0.55, bass: 0.72, clap: 0.25 } },
    { name: "Variation", bars: 16, gain: { kick: 0.68, snare: 0.42, hihat: 0.6, bass: 0.75, clap: 0.3 } },
    { name: "Break", bars: 8, gain: { kick: 0.32, snare: 0.12, hihat: 0.32, bass: 0.48, clap: 0.08 } },
    { name: "Theme", bars: 16, gain: { kick: 0.72, snare: 0.48, hihat: 0.65, bass: 0.8, clap: 0.35 } },
    { name: "Outro", bars: 8, gain: { kick: 0.35, snare: 0.1, hihat: 0.3, bass: 0.5, clap: 0.1 } },
  ];

  // ARABIC — taqsim (free intro) + rhythmic body
  const ARRANGEMENT_SECTIONS_ARABIC_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.35, snare: 0.2, hihat: 0.42, bass: 0.55, clap: 0.18 } },
    { name: "Groove", bars: 16, gain: { kick: 0.82, snare: 0.7, hihat: 0.78, bass: 0.88, clap: 0.55 } },
    { name: "Variation", bars: 16, gain: { kick: 0.88, snare: 0.78, hihat: 0.82, bass: 0.92, clap: 0.62 } },
    { name: "Break", bars: 8, gain: { kick: 0.45, snare: 0.32, hihat: 0.5, bass: 0.62, clap: 0.28 } },
    { name: "Groove", bars: 16, gain: { kick: 0.92, snare: 0.82, hihat: 0.88, bass: 0.95, clap: 0.68 } },
    { name: "Outro", bars: 4, gain: { kick: 0.42, snare: 0.25, hihat: 0.45, bass: 0.58, clap: 0.2 } },
  ];

  // ── FORMAS WORLD/CLÁSICA (plan dirección artística 08-26, punto 2): sin plan
  // propio caían a la energía por sección genérica — texturas largas, no piezas. ──

  // CELTIC — el modelo del set de sesión: tune A → tune B → el SET completo a todo trapo.
  const ARRANGEMENT_SECTIONS_CELTIC_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.3, snare: 0.25, hihat: 0.4, bass: 0.5, clap: 0.15 } },
    { name: "Verse", bars: 16, gain: { kick: 0.7, snare: 0.6, hihat: 0.68, bass: 0.78, clap: 0.35 } },     // tune A
    { name: "Chorus", bars: 16, gain: { kick: 0.82, snare: 0.72, hihat: 0.78, bass: 0.85, clap: 0.45 } },  // tune B
    { name: "Break", bars: 8, gain: { kick: 0.35, snare: 0.3, hihat: 0.45, bass: 0.55, clap: 0.2 } },      // el aire entre tunes
    { name: "Chorus", bars: 12, gain: { kick: 0.95, snare: 0.85, hihat: 0.9, bass: 0.95, clap: 0.6 } },    // el set completo
    { name: "Outro", bars: 4, gain: { kick: 0.4, snare: 0.3, hihat: 0.45, bass: 0.55, clap: 0.2 } },
  ];
  // FLAMENCO — el arco de tercios del cante: salida → tercios que suben → remate por bulerías.
  const ARRANGEMENT_SECTIONS_FLAMENCO_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.25, snare: 0.3, hihat: 0.35, bass: 0.45, clap: 0.3 } },      // temple/salida
    { name: "Verse", bars: 16, gain: { kick: 0.6, snare: 0.55, hihat: 0.6, bass: 0.7, clap: 0.55 } },      // primer tercio
    { name: "Verse", bars: 12, gain: { kick: 0.7, snare: 0.65, hihat: 0.68, bass: 0.78, clap: 0.65 } },    // tercio que sube
    { name: "Break", bars: 8, gain: { kick: 0.3, snare: 0.35, hihat: 0.4, bass: 0.5, clap: 0.4 } },        // el silencio del cante
    { name: "Chorus", bars: 16, gain: { kick: 0.9, snare: 0.85, hihat: 0.85, bass: 0.92, clap: 0.9 } },    // remate por bulerías
    { name: "Outro", bars: 4, gain: { kick: 0.35, snare: 0.35, hihat: 0.4, bass: 0.5, clap: 0.4 } },
  ];
  // SALSA — la arquitectura del son montuno: cuerpo → MONTUNO (coro) → mambo (metales) → moña.
  const ARRANGEMENT_SECTIONS_SALSA_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.45, snare: 0.4, hihat: 0.5, bass: 0.6, clap: 0.3 } },
    { name: "Verse", bars: 16, gain: { kick: 0.72, snare: 0.65, hihat: 0.7, bass: 0.8, clap: 0.45 } },     // el cuerpo (largo)
    { name: "Chorus", bars: 16, gain: { kick: 0.85, snare: 0.78, hihat: 0.82, bass: 0.9, clap: 0.6 } },    // montuno
    { name: "Build", bars: 8, gain: { kick: 0.92, snare: 0.85, hihat: 0.88, bass: 0.95, clap: 0.7 } },     // mambo (metales)
    { name: "Chorus", bars: 12, gain: { kick: 0.95, snare: 0.88, hihat: 0.9, bass: 0.98, clap: 0.75 } },   // moña/coro final
    { name: "Outro", bars: 4, gain: { kick: 0.5, snare: 0.4, hihat: 0.5, bass: 0.6, clap: 0.3 } },
  ];
  // CLÁSICA — sonata en miniatura: exposición → desarrollo (inestable) → reexposición → coda.
  const ARRANGEMENT_SECTIONS_CLASSICAL_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.2, snare: 0.15, hihat: 0.25, bass: 0.45, clap: 0.1 } },
    { name: "Verse", bars: 16, gain: { kick: 0.5, snare: 0.4, hihat: 0.45, bass: 0.65, clap: 0.2 } },      // exposición
    { name: "Build", bars: 16, gain: { kick: 0.65, snare: 0.55, hihat: 0.55, bass: 0.75, clap: 0.3 } },    // desarrollo
    { name: "Break", bars: 8, gain: { kick: 0.25, snare: 0.2, hihat: 0.3, bass: 0.5, clap: 0.12 } },       // la calma previa
    { name: "Chorus", bars: 12, gain: { kick: 0.75, snare: 0.65, hihat: 0.62, bass: 0.85, clap: 0.35 } },  // reexposición plena
    { name: "Outro", bars: 4, gain: { kick: 0.3, snare: 0.2, hihat: 0.3, bass: 0.5, clap: 0.12 } },        // coda
  ];
  // BOSSA/GYPSY — tema → solos por turnos → tema (la forma de combo de jazz relajado).
  const ARRANGEMENT_SECTIONS_BOSSA_REAL64 = [
    { name: "Intro", bars: 8, gain: { kick: 0.4, snare: 0.35, hihat: 0.45, bass: 0.55, clap: 0.2 } },
    { name: "Verse", bars: 16, gain: { kick: 0.65, snare: 0.55, hihat: 0.62, bass: 0.75, clap: 0.3 } },    // el tema
    { name: "Chorus", bars: 16, gain: { kick: 0.72, snare: 0.62, hihat: 0.68, bass: 0.8, clap: 0.35 } },   // solos
    { name: "Break", bars: 8, gain: { kick: 0.35, snare: 0.3, hihat: 0.4, bass: 0.5, clap: 0.18 } },
    { name: "Verse", bars: 12, gain: { kick: 0.75, snare: 0.65, hihat: 0.7, bass: 0.82, clap: 0.38 } },    // el tema vuelve
    { name: "Outro", bars: 4, gain: { kick: 0.4, snare: 0.3, hihat: 0.42, bass: 0.52, clap: 0.2 } },
  ];

  // ============================================
  // ARRANGEMENT META BUILDER
  // ============================================

  /**
   * Construye metadatos de arreglo a partir de secciones
   * @param {Array} sections - Array de secciones con name, bars, gain
   * @returns {Object} { sections, totalBars, offsets }
   */
  function buildArrangementMeta(sections) {
    const safeSections = Array.isArray(sections) && sections.length
      ? sections
      : [{ name: "Loop", bars: 1, gain: null }];
    const totalBars = safeSections.reduce((sum, s) => sum + Math.max(1, Number(s?.bars) || 1), 0);
    const offsets = safeSections.reduce((acc, s, i) => {
      acc.push(i === 0 ? 0 : acc[i - 1] + Math.max(1, Number(safeSections[i - 1]?.bars) || 1));
      return acc;
    }, []);
    return { sections: safeSections, totalBars, offsets };
  }

  // ============================================
  // PRE-BUILT ARRANGEMENT PLANS
  // ============================================

  const ARRANGEMENT_PLAN_DEFAULT = buildArrangementMeta(ARRANGEMENT_SECTIONS);
  const ARRANGEMENT_PLAN_BAND = buildArrangementMeta(ARRANGEMENT_SECTIONS_BAND);
  const ARRANGEMENT_PLAN_PUNK_FAST = buildArrangementMeta(ARRANGEMENT_SECTIONS_PUNK_FAST);
  const ARRANGEMENT_PLAN_REGGAE_DUB = buildArrangementMeta(ARRANGEMENT_SECTIONS_REGGAE_DUB);
  const ARRANGEMENT_PLAN_ROCK_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_ROCK_REAL64);
  const ARRANGEMENT_PLAN_PUNK_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_PUNK_REAL64);
  const ARRANGEMENT_PLAN_REGGAE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_REGGAE_REAL64);
  const ARRANGEMENT_PLAN_SKA_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_SKA_REAL64);
  const ARRANGEMENT_PLAN_POP_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_POP_REAL64);
  const ARRANGEMENT_PLAN_REGGAETON_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_REGGAETON_REAL64);
  const ARRANGEMENT_PLAN_AFROBEATS_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_AFROBEATS_REAL64);
  const ARRANGEMENT_PLAN_METAL_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_METAL_REAL64);
  const ARRANGEMENT_PLAN_SYNTHWAVE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_SYNTHWAVE_REAL64);
  const ARRANGEMENT_PLAN_TECHNO_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_TECHNO_REAL64);
  const ARRANGEMENT_PLAN_HOUSE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_HOUSE_REAL64);
  const ARRANGEMENT_PLAN_TRANCE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_TRANCE_REAL64);
  const ARRANGEMENT_PLAN_DNB_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_DNB_REAL64);
  const ARRANGEMENT_PLAN_DUBSTEP_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_DUBSTEP_REAL64);
  const ARRANGEMENT_PLAN_TRAP_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_TRAP_REAL64);
  const ARRANGEMENT_PLAN_AMBIENT_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_AMBIENT_REAL64);
  const ARRANGEMENT_PLAN_LOFI_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_LOFI_REAL64);
  const ARRANGEMENT_PLAN_GOA_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_GOA_REAL64);
  const ARRANGEMENT_PLAN_HARDTECHNO_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_HARDTECHNO_REAL64);
  const ARRANGEMENT_PLAN_INDUSTRIAL_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_INDUSTRIAL_REAL64);
  const ARRANGEMENT_PLAN_DRILL_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_DRILL_REAL64);
  const ARRANGEMENT_PLAN_HARDCORE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_HARDCORE_REAL64);
  // Electrónicos dedicados
  const ARRANGEMENT_PLAN_PSYTRANCE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_PSYTRANCE_REAL64);
  const ARRANGEMENT_PLAN_MINIMAL_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_MINIMAL_REAL64);
  const ARRANGEMENT_PLAN_TECHHOUSE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_TECHHOUSE_REAL64);
  const ARRANGEMENT_PLAN_DEEPHOUSE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_DEEPHOUSE_REAL64);
  const ARRANGEMENT_PLAN_ACID_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_ACID_REAL64);
  const ARRANGEMENT_PLAN_GABBER_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_GABBER_REAL64);
  const ARRANGEMENT_PLAN_EDM_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_EDM_REAL64);
  const ARRANGEMENT_PLAN_HIPHOP_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_HIPHOP_REAL64);
  const ARRANGEMENT_PLAN_BREAKBEAT_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_BREAKBEAT_REAL64);
  const ARRANGEMENT_PLAN_DARK_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_DARK_REAL64);
  // Band dedicados
  const ARRANGEMENT_PLAN_HARDROCK_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_HARDROCK_REAL64);
  const ARRANGEMENT_PLAN_GRUNGE_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_GRUNGE_REAL64);
  const ARRANGEMENT_PLAN_FUNKROCK_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_FUNKROCK_REAL64);
  const ARRANGEMENT_PLAN_BLUES_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_BLUES_REAL64);
  const ARRANGEMENT_PLAN_JAZZ_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_JAZZ_REAL64);
  const ARRANGEMENT_PLAN_FUNK_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_FUNK_REAL64);
  const ARRANGEMENT_PLAN_CHILLOUT_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_CHILLOUT_REAL64);
  const ARRANGEMENT_PLAN_ARABIC_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_ARABIC_REAL64);
  const ARRANGEMENT_PLAN_CELTIC_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_CELTIC_REAL64);
  const ARRANGEMENT_PLAN_FLAMENCO_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_FLAMENCO_REAL64);
  const ARRANGEMENT_PLAN_SALSA_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_SALSA_REAL64);
  const ARRANGEMENT_PLAN_CLASSICAL_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_CLASSICAL_REAL64);
  const ARRANGEMENT_PLAN_BOSSA_REAL64 = buildArrangementMeta(ARRANGEMENT_SECTIONS_BOSSA_REAL64);

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const ArrangementSections = {
    // Secciones base
    ARRANGEMENT_SECTIONS,
    ARRANGEMENT_SECTIONS_BAND,
    ARRANGEMENT_SECTIONS_PUNK_FAST,
    ARRANGEMENT_SECTIONS_REGGAE_DUB,
    // Secciones REAL64
    ARRANGEMENT_SECTIONS_ROCK_REAL64,
    ARRANGEMENT_SECTIONS_PUNK_REAL64,
    ARRANGEMENT_SECTIONS_REGGAE_REAL64,
    ARRANGEMENT_SECTIONS_SKA_REAL64,
    ARRANGEMENT_SECTIONS_POP_REAL64,
    ARRANGEMENT_SECTIONS_REGGAETON_REAL64,
    ARRANGEMENT_SECTIONS_AFROBEATS_REAL64,
    ARRANGEMENT_SECTIONS_METAL_REAL64,
    ARRANGEMENT_SECTIONS_SYNTHWAVE_REAL64,
    ARRANGEMENT_SECTIONS_DRILL_REAL64,
    ARRANGEMENT_SECTIONS_HARDCORE_REAL64,
    // Electrónicos
    ARRANGEMENT_SECTIONS_TECHNO_REAL64,
    ARRANGEMENT_SECTIONS_HOUSE_REAL64,
    ARRANGEMENT_SECTIONS_TRANCE_REAL64,
    ARRANGEMENT_SECTIONS_DNB_REAL64,
    ARRANGEMENT_SECTIONS_DUBSTEP_REAL64,
    ARRANGEMENT_SECTIONS_TRAP_REAL64,
    ARRANGEMENT_SECTIONS_AMBIENT_REAL64,
    ARRANGEMENT_SECTIONS_LOFI_REAL64,
    ARRANGEMENT_SECTIONS_GOA_REAL64,
    ARRANGEMENT_SECTIONS_HARDTECHNO_REAL64,
    ARRANGEMENT_SECTIONS_INDUSTRIAL_REAL64,
    // Función builder
    buildArrangementMeta,
    // Plans pre-construidos
    ARRANGEMENT_PLAN_DEFAULT,
    ARRANGEMENT_PLAN_BAND,
    ARRANGEMENT_PLAN_PUNK_FAST,
    ARRANGEMENT_PLAN_REGGAE_DUB,
    ARRANGEMENT_PLAN_ROCK_REAL64,
    ARRANGEMENT_PLAN_PUNK_REAL64,
    ARRANGEMENT_PLAN_REGGAE_REAL64,
    ARRANGEMENT_PLAN_SKA_REAL64,
    ARRANGEMENT_PLAN_POP_REAL64,
    ARRANGEMENT_PLAN_REGGAETON_REAL64,
    ARRANGEMENT_PLAN_AFROBEATS_REAL64,
    ARRANGEMENT_PLAN_METAL_REAL64,
    ARRANGEMENT_PLAN_SYNTHWAVE_REAL64,
    ARRANGEMENT_PLAN_TECHNO_REAL64,
    ARRANGEMENT_PLAN_HOUSE_REAL64,
    ARRANGEMENT_PLAN_TRANCE_REAL64,
    ARRANGEMENT_PLAN_DNB_REAL64,
    ARRANGEMENT_PLAN_DUBSTEP_REAL64,
    ARRANGEMENT_PLAN_TRAP_REAL64,
    ARRANGEMENT_PLAN_AMBIENT_REAL64,
    ARRANGEMENT_PLAN_LOFI_REAL64,
    ARRANGEMENT_PLAN_GOA_REAL64,
    ARRANGEMENT_PLAN_HARDTECHNO_REAL64,
    ARRANGEMENT_PLAN_INDUSTRIAL_REAL64,
    ARRANGEMENT_PLAN_DRILL_REAL64,
    ARRANGEMENT_PLAN_HARDCORE_REAL64,
  };

  // Export al namespace global

  // Exports individuales para compatibilidad
  window.ARRANGEMENT_SECTIONS = ARRANGEMENT_SECTIONS;
  window.ARRANGEMENT_SECTIONS_BAND = ARRANGEMENT_SECTIONS_BAND;
  window.ARRANGEMENT_SECTIONS_PUNK_FAST = ARRANGEMENT_SECTIONS_PUNK_FAST;
  window.ARRANGEMENT_SECTIONS_REGGAE_DUB = ARRANGEMENT_SECTIONS_REGGAE_DUB;
  window.ARRANGEMENT_SECTIONS_ROCK_REAL64 = ARRANGEMENT_SECTIONS_ROCK_REAL64;
  window.ARRANGEMENT_SECTIONS_PUNK_REAL64 = ARRANGEMENT_SECTIONS_PUNK_REAL64;
  window.ARRANGEMENT_SECTIONS_REGGAE_REAL64 = ARRANGEMENT_SECTIONS_REGGAE_REAL64;
  window.ARRANGEMENT_SECTIONS_SKA_REAL64 = ARRANGEMENT_SECTIONS_SKA_REAL64;
  window.ARRANGEMENT_SECTIONS_POP_REAL64 = ARRANGEMENT_SECTIONS_POP_REAL64;
  window.ARRANGEMENT_SECTIONS_REGGAETON_REAL64 = ARRANGEMENT_SECTIONS_REGGAETON_REAL64;
  window.ARRANGEMENT_SECTIONS_AFROBEATS_REAL64 = ARRANGEMENT_SECTIONS_AFROBEATS_REAL64;
  window.ARRANGEMENT_SECTIONS_METAL_REAL64 = ARRANGEMENT_SECTIONS_METAL_REAL64;
  window.ARRANGEMENT_SECTIONS_SYNTHWAVE_REAL64 = ARRANGEMENT_SECTIONS_SYNTHWAVE_REAL64;
  window.ARRANGEMENT_SECTIONS_DRILL_REAL64 = ARRANGEMENT_SECTIONS_DRILL_REAL64;
  window.ARRANGEMENT_SECTIONS_HARDCORE_REAL64 = ARRANGEMENT_SECTIONS_HARDCORE_REAL64;
  window.ARRANGEMENT_SECTIONS_TECHNO_REAL64 = ARRANGEMENT_SECTIONS_TECHNO_REAL64;
  window.ARRANGEMENT_SECTIONS_HOUSE_REAL64 = ARRANGEMENT_SECTIONS_HOUSE_REAL64;
  window.ARRANGEMENT_SECTIONS_TRANCE_REAL64 = ARRANGEMENT_SECTIONS_TRANCE_REAL64;
  window.ARRANGEMENT_SECTIONS_DNB_REAL64 = ARRANGEMENT_SECTIONS_DNB_REAL64;
  window.ARRANGEMENT_SECTIONS_DUBSTEP_REAL64 = ARRANGEMENT_SECTIONS_DUBSTEP_REAL64;
  window.ARRANGEMENT_SECTIONS_TRAP_REAL64 = ARRANGEMENT_SECTIONS_TRAP_REAL64;
  window.ARRANGEMENT_SECTIONS_AMBIENT_REAL64 = ARRANGEMENT_SECTIONS_AMBIENT_REAL64;
  window.ARRANGEMENT_SECTIONS_LOFI_REAL64 = ARRANGEMENT_SECTIONS_LOFI_REAL64;
  window.ARRANGEMENT_SECTIONS_GOA_REAL64 = ARRANGEMENT_SECTIONS_GOA_REAL64;
  window.ARRANGEMENT_SECTIONS_HARDTECHNO_REAL64 = ARRANGEMENT_SECTIONS_HARDTECHNO_REAL64;
  window.ARRANGEMENT_SECTIONS_INDUSTRIAL_REAL64 = ARRANGEMENT_SECTIONS_INDUSTRIAL_REAL64;
  window.buildArrangementMeta = buildArrangementMeta;
  window.ARRANGEMENT_PLAN_DEFAULT = ARRANGEMENT_PLAN_DEFAULT;
  window.ARRANGEMENT_PLAN_BAND = ARRANGEMENT_PLAN_BAND;
  window.ARRANGEMENT_PLAN_PUNK_FAST = ARRANGEMENT_PLAN_PUNK_FAST;
  window.ARRANGEMENT_PLAN_REGGAE_DUB = ARRANGEMENT_PLAN_REGGAE_DUB;
  window.ARRANGEMENT_PLAN_ROCK_REAL64 = ARRANGEMENT_PLAN_ROCK_REAL64;
  window.ARRANGEMENT_PLAN_PUNK_REAL64 = ARRANGEMENT_PLAN_PUNK_REAL64;
  window.ARRANGEMENT_PLAN_REGGAE_REAL64 = ARRANGEMENT_PLAN_REGGAE_REAL64;
  window.ARRANGEMENT_PLAN_SKA_REAL64 = ARRANGEMENT_PLAN_SKA_REAL64;
  window.ARRANGEMENT_PLAN_POP_REAL64 = ARRANGEMENT_PLAN_POP_REAL64;
  window.ARRANGEMENT_PLAN_REGGAETON_REAL64 = ARRANGEMENT_PLAN_REGGAETON_REAL64;
  window.ARRANGEMENT_PLAN_AFROBEATS_REAL64 = ARRANGEMENT_PLAN_AFROBEATS_REAL64;
  window.ARRANGEMENT_PLAN_METAL_REAL64 = ARRANGEMENT_PLAN_METAL_REAL64;
  window.ARRANGEMENT_PLAN_SYNTHWAVE_REAL64 = ARRANGEMENT_PLAN_SYNTHWAVE_REAL64;
  window.ARRANGEMENT_PLAN_TECHNO_REAL64 = ARRANGEMENT_PLAN_TECHNO_REAL64;
  window.ARRANGEMENT_PLAN_HOUSE_REAL64 = ARRANGEMENT_PLAN_HOUSE_REAL64;
  window.ARRANGEMENT_PLAN_TRANCE_REAL64 = ARRANGEMENT_PLAN_TRANCE_REAL64;
  window.ARRANGEMENT_PLAN_DNB_REAL64 = ARRANGEMENT_PLAN_DNB_REAL64;
  window.ARRANGEMENT_PLAN_DUBSTEP_REAL64 = ARRANGEMENT_PLAN_DUBSTEP_REAL64;
  window.ARRANGEMENT_PLAN_TRAP_REAL64 = ARRANGEMENT_PLAN_TRAP_REAL64;
  window.ARRANGEMENT_PLAN_AMBIENT_REAL64 = ARRANGEMENT_PLAN_AMBIENT_REAL64;
  window.ARRANGEMENT_PLAN_LOFI_REAL64 = ARRANGEMENT_PLAN_LOFI_REAL64;
  window.ARRANGEMENT_PLAN_GOA_REAL64 = ARRANGEMENT_PLAN_GOA_REAL64;
  window.ARRANGEMENT_PLAN_HARDTECHNO_REAL64 = ARRANGEMENT_PLAN_HARDTECHNO_REAL64;
  window.ARRANGEMENT_PLAN_INDUSTRIAL_REAL64 = ARRANGEMENT_PLAN_INDUSTRIAL_REAL64;
  window.ARRANGEMENT_PLAN_DRILL_REAL64 = ARRANGEMENT_PLAN_DRILL_REAL64;
  window.ARRANGEMENT_PLAN_HARDCORE_REAL64 = ARRANGEMENT_PLAN_HARDCORE_REAL64;
  // Electrónicos dedicados
  window.ARRANGEMENT_PLAN_PSYTRANCE_REAL64 = ARRANGEMENT_PLAN_PSYTRANCE_REAL64;
  window.ARRANGEMENT_PLAN_MINIMAL_REAL64 = ARRANGEMENT_PLAN_MINIMAL_REAL64;
  window.ARRANGEMENT_PLAN_TECHHOUSE_REAL64 = ARRANGEMENT_PLAN_TECHHOUSE_REAL64;
  window.ARRANGEMENT_PLAN_DEEPHOUSE_REAL64 = ARRANGEMENT_PLAN_DEEPHOUSE_REAL64;
  window.ARRANGEMENT_PLAN_ACID_REAL64 = ARRANGEMENT_PLAN_ACID_REAL64;
  window.ARRANGEMENT_PLAN_GABBER_REAL64 = ARRANGEMENT_PLAN_GABBER_REAL64;
  window.ARRANGEMENT_PLAN_EDM_REAL64 = ARRANGEMENT_PLAN_EDM_REAL64;
  window.ARRANGEMENT_PLAN_HIPHOP_REAL64 = ARRANGEMENT_PLAN_HIPHOP_REAL64;
  window.ARRANGEMENT_PLAN_BREAKBEAT_REAL64 = ARRANGEMENT_PLAN_BREAKBEAT_REAL64;
  window.ARRANGEMENT_PLAN_DARK_REAL64 = ARRANGEMENT_PLAN_DARK_REAL64;
  // Band dedicados
  window.ARRANGEMENT_PLAN_HARDROCK_REAL64 = ARRANGEMENT_PLAN_HARDROCK_REAL64;
  window.ARRANGEMENT_PLAN_GRUNGE_REAL64 = ARRANGEMENT_PLAN_GRUNGE_REAL64;
  window.ARRANGEMENT_PLAN_FUNKROCK_REAL64 = ARRANGEMENT_PLAN_FUNKROCK_REAL64;
  window.ARRANGEMENT_PLAN_BLUES_REAL64 = ARRANGEMENT_PLAN_BLUES_REAL64;
  window.ARRANGEMENT_PLAN_JAZZ_REAL64 = ARRANGEMENT_PLAN_JAZZ_REAL64;
  window.ARRANGEMENT_PLAN_FUNK_REAL64 = ARRANGEMENT_PLAN_FUNK_REAL64;
  window.ARRANGEMENT_PLAN_CHILLOUT_REAL64 = ARRANGEMENT_PLAN_CHILLOUT_REAL64;
  window.ARRANGEMENT_PLAN_ARABIC_REAL64 = ARRANGEMENT_PLAN_ARABIC_REAL64;
  window.ARRANGEMENT_PLAN_CELTIC_REAL64 = ARRANGEMENT_PLAN_CELTIC_REAL64;
  window.ARRANGEMENT_PLAN_FLAMENCO_REAL64 = ARRANGEMENT_PLAN_FLAMENCO_REAL64;
  window.ARRANGEMENT_PLAN_SALSA_REAL64 = ARRANGEMENT_PLAN_SALSA_REAL64;
  window.ARRANGEMENT_PLAN_CLASSICAL_REAL64 = ARRANGEMENT_PLAN_CLASSICAL_REAL64;
  window.ARRANGEMENT_PLAN_BOSSA_REAL64 = ARRANGEMENT_PLAN_BOSSA_REAL64;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ArrangementSections] Módulo cargado');

})();

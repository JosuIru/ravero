/**
 * ============================================================================
 *  NEON GRID MIXER - Pattern Variation System
 * ============================================================================
 *  Sistema de variación infinita para patrones de batería y melodía.
 *  Añade humanización, fills automáticos, ghost notes y variaciones
 *  para que la música nunca suene exactamente igual.
 * ============================================================================
 */
(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN DE VARIACIÓN POR GÉNERO
  // ============================================

  /**
   * Perfiles de variación por género
   * Cada género tiene diferentes niveles de variación
   */
  const VARIATION_PROFILES = {
    // === Electrónica - Variación controlada ===
    house: {
      drumVariation: 0.15,      // 15% probabilidad de variar
      ghostNoteChance: 0.1,     // Ghost notes en snare
      hihatVariation: 0.25,     // Hi-hats varían más
      fillFrequency: 8,         // Fill cada 8 compases
      velocityRange: 0.15,      // ±15% variación de velocity
      timingJitter: 5,          // ±5ms de timing
      melodicVariation: 0.2,    // Variación melódica
    },
    techno: {
      drumVariation: 0.08,      // Muy consistente
      ghostNoteChance: 0.05,
      hihatVariation: 0.15,
      fillFrequency: 16,
      velocityRange: 0.1,
      timingJitter: 2,          // Muy tight
      melodicVariation: 0.15,
    },
    hardtechno: {
      drumVariation: 0.05,      // Máquina
      ghostNoteChance: 0.02,
      hihatVariation: 0.1,
      fillFrequency: 16,
      velocityRange: 0.05,
      timingJitter: 1,
      melodicVariation: 0.1,
    },
    trance: {
      drumVariation: 0.12,
      ghostNoteChance: 0.08,
      hihatVariation: 0.2,
      fillFrequency: 8,
      velocityRange: 0.12,
      timingJitter: 3,
      melodicVariation: 0.25,
    },
    drumandbass: {
      drumVariation: 0.35,      // Mucha variación (breaks)
      ghostNoteChance: 0.25,    // Muchos ghost notes
      hihatVariation: 0.4,
      fillFrequency: 4,         // Fills frecuentes
      velocityRange: 0.25,
      timingJitter: 8,          // Loose timing
      melodicVariation: 0.3,
    },
    dubstep: {
      drumVariation: 0.2,
      ghostNoteChance: 0.1,
      hihatVariation: 0.3,
      fillFrequency: 8,
      velocityRange: 0.2,
      timingJitter: 10,         // Half-time loose
      melodicVariation: 0.25,
    },
    trap: {
      drumVariation: 0.25,
      ghostNoteChance: 0.15,
      hihatVariation: 0.5,      // Hi-hats muy variados (rolls)
      fillFrequency: 4,
      velocityRange: 0.3,
      timingJitter: 12,         // Lazy/drunk
      melodicVariation: 0.2,
    },

    // === Banda - Más variación humana ===
    rock: {
      drumVariation: 0.3,
      ghostNoteChance: 0.2,
      hihatVariation: 0.35,
      fillFrequency: 4,
      velocityRange: 0.25,
      timingJitter: 10,
      melodicVariation: 0.35,
    },
    punk: {
      drumVariation: 0.2,
      ghostNoteChance: 0.1,
      hihatVariation: 0.2,
      fillFrequency: 8,
      velocityRange: 0.2,
      timingJitter: 8,
      melodicVariation: 0.25,
    },
    reggae: {
      drumVariation: 0.25,
      ghostNoteChance: 0.3,     // Muchos ghost notes
      hihatVariation: 0.35,
      fillFrequency: 8,
      velocityRange: 0.2,
      timingJitter: 15,         // Laid back
      melodicVariation: 0.3,
    },
    ska: {
      drumVariation: 0.25,
      ghostNoteChance: 0.2,
      hihatVariation: 0.3,
      fillFrequency: 4,
      velocityRange: 0.2,
      timingJitter: 8,
      melodicVariation: 0.3,
    },

    // === Jazz/Soul - Máxima variación ===
    lofi: {
      drumVariation: 0.35,
      ghostNoteChance: 0.35,
      hihatVariation: 0.4,
      fillFrequency: 4,
      velocityRange: 0.35,
      timingJitter: 20,         // Muy loose
      melodicVariation: 0.4,
    },
    jazz: {
      drumVariation: 0.5,
      ghostNoteChance: 0.4,
      hihatVariation: 0.5,
      fillFrequency: 2,
      velocityRange: 0.4,
      timingJitter: 25,
      melodicVariation: 0.5,
    },

    // === Ambient - Variación sutil ===
    ambient: {
      drumVariation: 0.4,
      ghostNoteChance: 0.1,
      hihatVariation: 0.3,
      fillFrequency: 16,
      velocityRange: 0.3,
      timingJitter: 30,         // Muy libre
      melodicVariation: 0.45,
    },

    // === Default ===
    mixed: {
      drumVariation: 0.2,
      ghostNoteChance: 0.15,
      hihatVariation: 0.25,
      fillFrequency: 8,
      velocityRange: 0.2,
      timingJitter: 10,
      melodicVariation: 0.25,
    }
  };

  // Añadir alias
  VARIATION_PROFILES.dnb = VARIATION_PROFILES.drumandbass;
  VARIATION_PROFILES.jungle = VARIATION_PROFILES.drumandbass;
  VARIATION_PROFILES.goa = VARIATION_PROFILES.trance;
  VARIATION_PROFILES.psytrance = VARIATION_PROFILES.trance;
  VARIATION_PROFILES.hardstyle = VARIATION_PROFILES.hardtechno;
  VARIATION_PROFILES.gabber = VARIATION_PROFILES.hardtechno;
  VARIATION_PROFILES.frenchcore = VARIATION_PROFILES.hardtechno;
  VARIATION_PROFILES.industrial = VARIATION_PROFILES.techno;
  VARIATION_PROFILES.deephouse = VARIATION_PROFILES.house;
  VARIATION_PROFILES.techhouse = VARIATION_PROFILES.house;
  VARIATION_PROFILES.minimal = VARIATION_PROFILES.techno;
  VARIATION_PROFILES.progressive = VARIATION_PROFILES.house;
  VARIATION_PROFILES.futurebass = VARIATION_PROFILES.dubstep;
  VARIATION_PROFILES.ukgarage = VARIATION_PROFILES.house;
  VARIATION_PROFILES.footwork = VARIATION_PROFILES.trap;
  VARIATION_PROFILES.jerseyclub = VARIATION_PROFILES.trap;

  // ============================================
  // DRUM VARIATION ENGINE
  // ============================================

  /**
   * Motor de variación de patrones de batería
   */
  class DrumVariationEngine {
    constructor() {
      this.currentBar = 0;
      this.lastFillBar = 0;
      this.motifMemory = {}; // Recordar motivos para no repetir
      this.variationSeed = Math.random() * 1000;
    }

    /**
     * Genera un número pseudo-aleatorio basado en seed y posición
     */
    seededRandom(step, layer) {
      const x = Math.sin(this.variationSeed + step * 12.9898 + layer * 78.233) * 43758.5453;
      return x - Math.floor(x);
    }

    /**
     * Aplica variación a un patrón de batería
     * @param {Object} patterns - Objeto con arrays de kick, snare, hihat, etc.
     * @param {Object} velocities - Velocidades por step
     * @param {string} genre - Género actual
     * @param {number} bar - Número de compás actual
     * @returns {Object} Patrones y velocidades modificados
     */
    applyVariation(patterns, velocities, genre, bar) {
      const profile = VARIATION_PROFILES[genre] || VARIATION_PROFILES.mixed;
      this.currentBar = bar;

      const variedPatterns = {};
      const variedVelocities = {};

      // Clonar patrones originales
      for (const track in patterns) {
        variedPatterns[track] = [...patterns[track]];
        variedVelocities[track] = velocities[track] ? [...velocities[track]] : new Array(16).fill(1);
      }

      // Aplicar variaciones por track
      if (variedPatterns.kick) {
        this._varyKick(variedPatterns.kick, variedVelocities.kick, profile, bar);
      }
      if (variedPatterns.snare) {
        this._varySnare(variedPatterns.snare, variedVelocities.snare, profile, bar);
      }
      if (variedPatterns.hihat) {
        this._varyHihat(variedPatterns.hihat, variedVelocities.hihat, profile, bar);
      }
      if (variedPatterns.clap) {
        this._varyClap(variedPatterns.clap, variedVelocities.clap, profile, bar);
      }

      // Aplicar fill si corresponde
      if (this._shouldApplyFill(profile, bar)) {
        this._applyFill(variedPatterns, variedVelocities, genre);
        this.lastFillBar = bar;
      }

      return { patterns: variedPatterns, velocities: variedVelocities };
    }

    /**
     * Varía el patrón de kick
     */
    _varyKick(pattern, velocities, profile, bar) {
      for (let i = 0; i < pattern.length; i++) {
        // No quitar kicks en beats fuertes (0, 4, 8, 12)
        if (i % 4 === 0) continue;

        if (pattern[i] && this.seededRandom(i + bar, 0) < profile.drumVariation * 0.5) {
          // Pequeña probabilidad de quitar kick
          pattern[i] = 0;
        } else if (!pattern[i] && this.seededRandom(i + bar, 1) < profile.drumVariation * 0.3) {
          // Pequeña probabilidad de añadir kick
          pattern[i] = 1;
          velocities[i] = 0.6 + this.seededRandom(i, 2) * 0.3;
        }

        // Variación de velocity
        if (pattern[i]) {
          const baseVel = velocities[i] || 1;
          const variation = (this.seededRandom(i, 3) - 0.5) * 2 * profile.velocityRange;
          velocities[i] = Math.max(0.4, Math.min(1, baseVel + variation));
        }
      }
    }

    /**
     * Varía el patrón de snare con ghost notes
     */
    _varySnare(pattern, velocities, profile, bar) {
      for (let i = 0; i < pattern.length; i++) {
        // Mantener snares principales (beats 2 y 4)
        const isMainBeat = (i === 4 || i === 12);

        if (pattern[i]) {
          // Variación de velocity
          const baseVel = velocities[i] || 1;
          const variation = (this.seededRandom(i + bar, 4) - 0.5) * 2 * profile.velocityRange;
          velocities[i] = Math.max(0.5, Math.min(1, baseVel + variation));
        } else if (!isMainBeat && this.seededRandom(i + bar, 5) < profile.ghostNoteChance) {
          // Añadir ghost note
          pattern[i] = 1;
          velocities[i] = 0.2 + this.seededRandom(i, 6) * 0.25; // Ghost = 20-45% velocity
        }
      }
    }

    /**
     * Varía el patrón de hi-hat
     */
    _varyHihat(pattern, velocities, profile, bar) {
      for (let i = 0; i < pattern.length; i++) {
        const rand = this.seededRandom(i + bar * 2, 7);

        if (pattern[i]) {
          // Posible quitar hi-hat
          if (rand < profile.hihatVariation * 0.3) {
            pattern[i] = 0;
          } else {
            // Variación de velocity
            const baseVel = velocities[i] || 0.7;
            const variation = (this.seededRandom(i, 8) - 0.5) * 2 * profile.velocityRange;
            velocities[i] = Math.max(0.3, Math.min(1, baseVel + variation));
          }
        } else if (rand < profile.hihatVariation * 0.4) {
          // Añadir hi-hat
          pattern[i] = 1;
          velocities[i] = 0.4 + this.seededRandom(i, 9) * 0.4;
        }
      }
    }

    /**
     * Varía el patrón de clap
     */
    _varyClap(pattern, velocities, profile, bar) {
      for (let i = 0; i < pattern.length; i++) {
        if (pattern[i]) {
          const baseVel = velocities[i] || 0.8;
          const variation = (this.seededRandom(i + bar, 10) - 0.5) * 2 * profile.velocityRange;
          velocities[i] = Math.max(0.5, Math.min(1, baseVel + variation));
        }
      }
    }

    /**
     * Determina si debe aplicar un fill
     */
    _shouldApplyFill(profile, bar) {
      // Fill cada N compases
      const barsSinceLastFill = bar - this.lastFillBar;
      return barsSinceLastFill >= profile.fillFrequency;
    }

    /**
     * Aplica un fill automático
     */
    _applyFill(patterns, velocities, genre) {
      // Los últimos 4 steps del patrón
      const fillStart = 12;

      // Diferentes fills según género
      const fills = this._getFillsForGenre(genre);
      const selectedFill = fills[Math.floor(this.seededRandom(this.currentBar, 11) * fills.length)];

      for (let i = 0; i < 4; i++) {
        const step = fillStart + i;

        if (selectedFill.kick && selectedFill.kick[i]) {
          patterns.kick[step] = 1;
          velocities.kick[step] = selectedFill.kickVel ? selectedFill.kickVel[i] : 0.9;
        }
        if (selectedFill.snare && selectedFill.snare[i]) {
          patterns.snare[step] = 1;
          velocities.snare[step] = selectedFill.snareVel ? selectedFill.snareVel[i] : 0.8 + i * 0.05;
        }
        if (selectedFill.hihat && selectedFill.hihat[i]) {
          patterns.hihat[step] = 1;
          velocities.hihat[step] = selectedFill.hihatVel ? selectedFill.hihatVel[i] : 0.7;
        }
      }
    }

    /**
     * Obtiene fills apropiados para el género
     */
    _getFillsForGenre(genre) {
      // Fills específicos por género
      const genreFills = {
        reggae: [
          // One drop fill — snare en el 3
          { snare: [0,0,1,0], snareVel: [0,0,1.0,0], kick: [1,0,0,0], kickVel: [0.85,0,0,0] },
          // Skank roll final
          { hihat: [1,1,1,1], kick: [0,0,1,0], snare: [0,1,0,1], hihatVel: [0.5,0.65,0.8,1.0] },
        ],
        ska: [
          // Militar ascendente
          { snare: [1,0,1,0], snareVel: [0.7,0,0.9,0], hihat: [1,1,1,1], hihatVel: [0.6,0.6,0.7,0.9] },
          // Upstroke fill
          { hihat: [0,1,0,1], hihatVel: [0,0.9,0,1.0], snare: [0,0,0,1], snareVel: [0,0,0,1.0] },
        ],
        rock: [
          // Tom fill clásico
          { snare: [0,1,0,1], snareVel: [0,0.7,0,0.95], kick: [1,0,1,0], kickVel: [0.9,0,0.8,0] },
          // Crash into chorus
          { snare: [1,1,1,1], snareVel: [0.6,0.7,0.85,1.0], kick: [1,0,0,1], kickVel: [1.0,0,0,0.9] },
          // Half-time fill
          { snare: [0,0,1,0], snareVel: [0,0,1.0,0], kick: [1,0,0,1], kickVel: [0.9,0,0,0.8], hihat: [1,0,1,0] },
        ],
        punk: [
          // Simple y directo
          { snare: [1,1,0,1], snareVel: [0.8,0.8,0,1.0], kick: [1,0,1,0], kickVel: [0.9,0,0.8,0] },
        ],
        metal: [
          // Double kick fill
          { kick: [1,1,1,1], kickVel: [0.8,0.7,0.9,1.0], snare: [0,0,1,0], snareVel: [0,0,1.0,0] },
          // Blast beat fill
          { kick: [1,0,1,0], snare: [0,1,0,1], snareVel: [0,0.9,0,1.0], hihat: [1,1,1,1], hihatVel: [0.7,0.7,0.8,0.9] },
        ],
        blues: [
          // Shuffle fill
          { snare: [0,1,0,1], snareVel: [0,0.75,0,0.95], hihat: [1,0,1,0], hihatVel: [0.8,0,0.9,0] },
        ],
        afrobeats: [
          // Clave fill
          { kick: [1,0,1,0], snare: [0,1,0,0], hihat: [1,1,0,1], snareVel: [0,0.85,0,0], kickVel: [0.9,0,0.8,0] },
        ],
      };

      // Fallback a fills genéricos
      const genericFills = [
        { snare: [0, 1, 0, 1], snareVel: [0, 0.7, 0, 0.9] },
        { snare: [1, 0, 1, 1], snareVel: [0.6, 0, 0.8, 1] },
        { snare: [0, 0, 1, 1], hihat: [1, 1, 0, 0], snareVel: [0, 0, 0.85, 1] },
        { kick: [1, 0, 1, 0], snare: [0, 1, 0, 1], kickVel: [0.9, 0, 0.8, 0], snareVel: [0, 0.7, 0, 1] },
      ];

      const buildUpFills = [
        { snare: [1, 1, 1, 1], snareVel: [0.5, 0.65, 0.8, 1] }, // Snare roll
        { kick: [1, 1, 1, 1], snare: [0, 0, 1, 1], kickVel: [0.6, 0.75, 0.9, 1] }, // Build up
      ];

      const breaksFills = [
        { kick: [1, 0, 0, 1], snare: [0, 1, 0, 0], hihat: [1, 0, 1, 1] },
        { kick: [1, 0, 1, 0], snare: [0, 1, 1, 0], hihat: [0, 1, 0, 1] },
      ];

      // Seleccionar según género
      if (['techno', 'hardtechno', 'trance', 'hardstyle'].includes(genre)) {
        return buildUpFills;
      } else if (['drumandbass', 'jungle', 'breakbeat'].includes(genre)) {
        return breaksFills;
      }

      return genreFills[genre] || genericFills;
    }

    /**
     * Resetea el estado
     */
    reset() {
      this.currentBar = 0;
      this.lastFillBar = 0;
      this.variationSeed = Math.random() * 1000;
    }
  }

  // ============================================
  // MELODY VARIATION ENGINE
  // ============================================

  /**
   * Motor de variación melódica usando cadenas de Markov simplificadas
   */
  class MelodyVariationEngine {
    constructor() {
      this.noteHistory = [];
      this.maxHistory = 8;
      this.motifLibrary = [];
      this.currentMotif = null;
    }

    /**
     * Genera una variación de una melodía
     * @param {number[]} melody - Array de notas MIDI
     * @param {string} genre - Género actual
     * @param {string} section - Sección (intro, verse, chorus, etc.)
     * @returns {number[]} Melodía variada
     */
    varyMelody(melody, genre, section) {
      const profile = VARIATION_PROFILES[genre] || VARIATION_PROFILES.mixed;
      const sectionMod = this._getSectionModifier(section);

      const variedMelody = [...melody];

      for (let i = 0; i < variedMelody.length; i++) {
        if (variedMelody[i] === 0) continue; // Skip silencios

        const variationChance = profile.melodicVariation * sectionMod.variationMultiplier;

        if (Math.random() < variationChance) {
          variedMelody[i] = this._varyNote(variedMelody[i], i, profile, sectionMod);
        }
      }

      // Guardar en historial para influenciar futuras variaciones
      this.noteHistory.push(...variedMelody.filter(n => n > 0));
      while (this.noteHistory.length > this.maxHistory) {
        this.noteHistory.shift();
      }

      return variedMelody;
    }

    /**
     * Varía una nota individual
     */
    _varyNote(note, position, profile, sectionMod) {
      const variations = [
        0,  // Sin cambio
        -1, // Semitono abajo
        1,  // Semitono arriba
        -2, // Tono abajo
        2,  // Tono arriba
        -12, // Octava abajo
        12, // Octava arriba
      ];

      // Pesos basados en sección
      let weights;
      if (sectionMod.allowHighNotes) {
        weights = [0.3, 0.15, 0.2, 0.1, 0.1, 0.05, 0.1]; // Más notas altas
      } else {
        weights = [0.4, 0.15, 0.15, 0.1, 0.1, 0.05, 0.05]; // Más conservador
      }

      // Seleccionar variación basada en pesos
      const rand = Math.random();
      let cumulative = 0;
      let selectedVariation = 0;

      for (let i = 0; i < weights.length; i++) {
        cumulative += weights[i];
        if (rand < cumulative) {
          selectedVariation = variations[i];
          break;
        }
      }

      // Aplicar offset de octava de la sección
      const newNote = note + selectedVariation + (sectionMod.octaveOffset || 0) * 12;

      // Mantener en rango razonable (MIDI 36-96)
      return Math.max(36, Math.min(96, newNote));
    }

    /**
     * Obtiene modificadores según la sección
     */
    _getSectionModifier(section) {
      const modifiers = {
        intro: { variationMultiplier: 0.5, octaveOffset: 0, allowHighNotes: false },
        verse: { variationMultiplier: 0.8, octaveOffset: 0, allowHighNotes: false },
        build: { variationMultiplier: 0.6, octaveOffset: 0, allowHighNotes: true },
        chorus: { variationMultiplier: 1.2, octaveOffset: 1, allowHighNotes: true },
        drop: { variationMultiplier: 0.9, octaveOffset: 0, allowHighNotes: true },
        break: { variationMultiplier: 0.7, octaveOffset: 1, allowHighNotes: true },
        bridge: { variationMultiplier: 1.0, octaveOffset: 0, allowHighNotes: true },
        outro: { variationMultiplier: 0.4, octaveOffset: 0, allowHighNotes: false },
      };

      return modifiers[section] || modifiers.verse;
    }

    /**
     * Genera un motivo melódico
     * @param {number} length - Longitud en notas
     * @param {number} rootNote - Nota raíz
     * @param {number[]} scaleIntervals - Intervalos de la escala
     * @returns {number[]} Motivo generado
     */
    generateMotif(length, rootNote, scaleIntervals) {
      const motif = [];
      let currentNote = rootNote;

      for (let i = 0; i < length; i++) {
        // Decidir movimiento
        const movement = Math.random();

        if (movement < 0.3) {
          // Repetir nota
          motif.push(currentNote);
        } else if (movement < 0.6) {
          // Paso hacia arriba
          const scalePos = this._getNearestScalePosition(currentNote, rootNote, scaleIntervals);
          const nextPos = Math.min(scalePos + 1, scaleIntervals.length - 1);
          currentNote = rootNote + scaleIntervals[nextPos];
          motif.push(currentNote);
        } else if (movement < 0.9) {
          // Paso hacia abajo
          const scalePos = this._getNearestScalePosition(currentNote, rootNote, scaleIntervals);
          const nextPos = Math.max(scalePos - 1, 0);
          currentNote = rootNote + scaleIntervals[nextPos];
          motif.push(currentNote);
        } else {
          // Salto
          const randomPos = Math.floor(Math.random() * scaleIntervals.length);
          currentNote = rootNote + scaleIntervals[randomPos];
          motif.push(currentNote);
        }
      }

      this.currentMotif = motif;
      this.motifLibrary.push(motif);

      return motif;
    }

    /**
     * Encuentra la posición más cercana en la escala
     */
    _getNearestScalePosition(note, rootNote, scaleIntervals) {
      const interval = (note - rootNote) % 12;
      let nearest = 0;
      let minDiff = 12;

      for (let i = 0; i < scaleIntervals.length; i++) {
        const diff = Math.abs(interval - scaleIntervals[i]);
        if (diff < minDiff) {
          minDiff = diff;
          nearest = i;
        }
      }

      return nearest;
    }

    /**
     * Resetea el motor
     */
    reset() {
      this.noteHistory = [];
      this.motifLibrary = [];
      this.currentMotif = null;
    }
  }

  // ============================================
  // TIMING HUMANIZER
  // ============================================

  /**
   * Humaniza el timing de las notas
   */
  class TimingHumanizer {
    /**
     * Aplica humanización al timing
     * @param {number} baseTime - Tiempo base en segundos
     * @param {string} genre - Género
     * @param {number} step - Step en el patrón
     * @returns {number} Tiempo humanizado
     */
    humanize(baseTime, genre, step) {
      const profile = VARIATION_PROFILES[genre] || VARIATION_PROFILES.mixed;
      const jitterMs = profile.timingJitter;

      // Jitter aleatorio
      const randomJitter = (Math.random() - 0.5) * 2 * jitterMs;

      // Algunos géneros tienen "groove" específico
      const grooveOffset = this._getGrooveOffset(genre, step);

      // Convertir ms a segundos
      const totalOffset = (randomJitter + grooveOffset) / 1000;

      return baseTime + totalOffset;
    }

    /**
     * Obtiene el offset de groove para ciertos géneros
     */
    _getGrooveOffset(genre, step) {
      // Swing para ciertos géneros
      const swingGenres = ['lofi', 'jazz', 'reggae', 'ska', 'house'];
      const isSwingGenre = swingGenres.includes(genre);

      if (isSwingGenre && step % 2 === 1) {
        // Offbeats atrasados (swing feel)
        return 10 + Math.random() * 10; // 10-20ms tarde
      }

      // Laid back para reggae
      if (genre === 'reggae' && step % 4 === 2) {
        return 15 + Math.random() * 10;
      }

      // Push para punk/metal
      if (['punk', 'metal', 'hardcore'].includes(genre)) {
        return -2 + Math.random() * 4; // Ligeramente adelante
      }

      return 0;
    }
  }

  // ============================================
  // PATTERN VARIATION MANAGER
  // ============================================

  /**
   * Manager principal que coordina todas las variaciones
   */
  class PatternVariationManager {
    constructor() {
      this.drumEngine = new DrumVariationEngine();
      this.melodyEngine = new MelodyVariationEngine();
      this.humanizer = new TimingHumanizer();

      this.isEnabled = true;
      this.currentGenre = 'mixed';
      this.currentSection = 'verse';
      this.currentBar = 0;
    }

    /**
     * Configura el género actual
     */
    setGenre(genre) {
      this.currentGenre = genre;
    }

    /**
     * Configura la sección actual
     */
    setSection(section) {
      this.currentSection = section;
    }

    /**
     * Incrementa el contador de compás
     */
    advanceBar() {
      this.currentBar++;
    }

    /**
     * Aplica variación a patrones de batería
     */
    varyDrums(patterns, velocities) {
      if (!this.isEnabled) return { patterns, velocities };

      return this.drumEngine.applyVariation(
        patterns,
        velocities,
        this.currentGenre,
        this.currentBar
      );
    }

    /**
     * Aplica variación a melodía
     */
    varyMelody(melody) {
      if (!this.isEnabled) return melody;

      return this.melodyEngine.varyMelody(
        melody,
        this.currentGenre,
        this.currentSection
      );
    }

    /**
     * Humaniza el timing de una nota
     */
    humanizeTiming(baseTime, step) {
      if (!this.isEnabled) return baseTime;

      return this.humanizer.humanize(baseTime, this.currentGenre, step);
    }

    /**
     * Genera un motivo melódico
     */
    generateMotif(length, rootNote, scaleIntervals) {
      return this.melodyEngine.generateMotif(length, rootNote, scaleIntervals);
    }

    /**
     * Habilita/deshabilita la variación
     */
    setEnabled(enabled) {
      this.isEnabled = enabled;
    }

    /**
     * Obtiene el perfil de variación actual
     */
    getCurrentProfile() {
      return VARIATION_PROFILES[this.currentGenre] || VARIATION_PROFILES.mixed;
    }

    /**
     * Resetea todo
     */
    reset() {
      this.drumEngine.reset();
      this.melodyEngine.reset();
      this.currentBar = 0;
    }
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      VARIATION_PROFILES,
      DrumVariationEngine,
      MelodyVariationEngine,
      TimingHumanizer,
      PatternVariationManager
    };
  }

  if (typeof window !== 'undefined') {
    window.VARIATION_PROFILES = VARIATION_PROFILES;
    window.DrumVariationEngine = DrumVariationEngine;
    window.MelodyVariationEngine = MelodyVariationEngine;
    window.TimingHumanizer = TimingHumanizer;
    window.PatternVariationManager = PatternVariationManager;
  }

  console.log('[PatternVariation] Módulo cargado - Variación infinita disponible');

})();

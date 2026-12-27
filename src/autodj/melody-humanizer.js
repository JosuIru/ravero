/**
 * ============================================================================
 * MELODY HUMANIZER
 * Sistema de humanización expresiva para melodías instrumentales
 * ============================================================================
 *
 * Proporciona variaciones naturales en:
 * - Timing (micro-variaciones rítmicas)
 * - Velocity (dinámicas expresivas)
 * - Articulación (legato/staccato)
 * - Fraseo (respiraciones naturales)
 * ============================================================================
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 13 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('melody-humanizer') : Math.random());

  // ============================================
  // PERFILES DE HUMANIZACIÓN POR GÉNERO
  // ============================================

  const HUMANIZATION_PROFILES = {
    // Géneros instrumentales con mucha expresión
    jazz: {
      timingSwing: 0.5,       // Swing FUERTE de tresillo (la corchea larga-corta del jazz; 0.18 era casi recto)
      timingJitter: 0.025,    // Variación aleatoria de timing (segundos)
      timingPush: 0.008,      // Tendencia a adelantarse
      velocityCurve: 'expressive', // Curva dinámica
      velocityRange: [0.55, 1.15], // Rango de velocity
      velocityAccentBeats: [1, 3], // Acentuar beats 1 y 3
      accentStrength: 0.18,
      articulationLegato: 0.65, // Probabilidad de notas conectadas
      breathEveryNotes: 6,    // Respiro cada N notas
      breathProbability: 0.35,
      vibratoDepth: 0.04,     // Profundidad de vibrato (semitonos)
      vibratoRate: 5.5,       // Velocidad de vibrato (Hz)
      vibratoDelay: 0.15,     // Delay antes de empezar vibrato
    },

    soul: {
      timingSwing: 0.14,
      timingJitter: 0.02,
      timingPush: 0.005,
      velocityCurve: 'expressive',
      velocityRange: [0.5, 1.1],
      velocityAccentBeats: [2, 4], // Backbeat
      accentStrength: 0.22,
      articulationLegato: 0.7,
      breathEveryNotes: 5,
      breathProbability: 0.3,
      vibratoDepth: 0.05,
      vibratoRate: 5,
      vibratoDelay: 0.12,
    },

    funk: {
      timingSwing: 0.08,
      timingJitter: 0.012,
      timingPush: 0.004, // Ligeramente adelantado (feel urgente)
      velocityCurve: 'punchy',
      velocityRange: [0.6, 1.2],
      velocityAccentBeats: [1], // Acento en el 1
      accentStrength: 0.25,
      articulationLegato: 0.35, // Más staccato/funky
      breathEveryNotes: 8,
      breathProbability: 0.2,
      vibratoDepth: 0.02,
      vibratoRate: 6,
      vibratoDelay: 0.2,
    },

    reggae: {
      timingSwing: 0.16,
      timingJitter: 0.022,
      timingPush: -0.008, // Ligeramente retrasado (feel relajado)
      velocityCurve: 'relaxed',
      velocityRange: [0.5, 1.0],
      velocityAccentBeats: [2, 4], // Offbeat
      accentStrength: 0.2,
      articulationLegato: 0.55,
      breathEveryNotes: 4,
      breathProbability: 0.4,
      vibratoDepth: 0.03,
      vibratoRate: 4.5,
      vibratoDelay: 0.18,
    },

    ska: {
      timingSwing: 0.1,
      timingJitter: 0.015,
      timingPush: 0.003,
      velocityCurve: 'punchy',
      velocityRange: [0.6, 1.15],
      velocityAccentBeats: [2, 4], // Offbeat fuerte
      accentStrength: 0.28,
      articulationLegato: 0.4,
      breathEveryNotes: 6,
      breathProbability: 0.25,
      vibratoDepth: 0.02,
      vibratoRate: 5.5,
      vibratoDelay: 0.15,
    },

    rock: {
      timingSwing: 0.06,
      timingJitter: 0.015,
      timingPush: 0.005,
      velocityCurve: 'driving',
      velocityRange: [0.65, 1.2],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.2,
      articulationLegato: 0.5,
      breathEveryNotes: 8,
      breathProbability: 0.15,
      vibratoDepth: 0.035,
      vibratoRate: 5,
      vibratoDelay: 0.1,
    },

    // Hermanos del rock, que caían al perfil 'default' (auditoría de cobertura 07-25).
    // hardrock: mismo empuje pero con más aire entre notas (el riff respira, hard rock de estadio).
    hardrock: {
      timingSwing: 0.08,
      timingJitter: 0.018,
      timingPush: 0.004,
      velocityCurve: 'driving',
      velocityRange: [0.68, 1.22],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.22,
      articulationLegato: 0.45,
      breathEveryNotes: 6,
      breathProbability: 0.22,
      vibratoDepth: 0.05,
      vibratoRate: 5.2,
      vibratoDelay: 0.09,
    },

    // funkrock: el groove va ADELANTADO y muy picado — las 16avos mandan y el legato
    // baja (nota corta = funk); el acento cae en el 1 y el 3 con fuerza.
    funkrock: {
      timingSwing: 0.11,
      timingJitter: 0.014,
      timingPush: 0.010,
      velocityCurve: 'driving',
      velocityRange: [0.60, 1.25],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.28,
      articulationLegato: 0.22,
      breathEveryNotes: 4,
      breathProbability: 0.30,
      vibratoDepth: 0.03,
      vibratoRate: 5.5,
      vibratoDelay: 0.12,
    },

    // grunge: lo contrario del tight — timing sucio, dinámica ancha (susurro→grito) y
    // notas largas arrastradas. El jitter alto ES el género, no un defecto.
    grunge: {
      timingSwing: 0.05,
      timingJitter: 0.032,
      timingPush: -0.004,
      velocityCurve: 'expressive',
      velocityRange: [0.45, 1.28],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.26,
      articulationLegato: 0.62,
      breathEveryNotes: 7,
      breathProbability: 0.20,
      vibratoDepth: 0.06,
      vibratoRate: 4.6,
      vibratoDelay: 0.14,
    },

    punk: {
      timingSwing: 0.03,
      timingJitter: 0.01,
      timingPush: 0.008, // Adelantado (urgente)
      velocityCurve: 'aggressive',
      velocityRange: [0.75, 1.25],
      velocityAccentBeats: [1, 2, 3, 4], // Todos los beats fuertes
      accentStrength: 0.15,
      articulationLegato: 0.25, // Muy staccato
      breathEveryNotes: 12,
      breathProbability: 0.1,
      vibratoDepth: 0.015,
      vibratoRate: 6,
      vibratoDelay: 0.25,
    },

    metal: {
      timingSwing: 0.02,
      timingJitter: 0.008,
      timingPush: 0.003,
      velocityCurve: 'aggressive',
      velocityRange: [0.8, 1.3],
      velocityAccentBeats: [1],
      accentStrength: 0.22,
      articulationLegato: 0.3,
      breathEveryNotes: 16,
      breathProbability: 0.08,
      vibratoDepth: 0.04,
      vibratoRate: 5.5,
      vibratoDelay: 0.08,
    },

    latin: {
      timingSwing: 0.12,
      timingJitter: 0.018,
      timingPush: 0.002,
      velocityCurve: 'expressive',
      velocityRange: [0.55, 1.15],
      velocityAccentBeats: [1, 4], // Clave pattern influence
      accentStrength: 0.2,
      articulationLegato: 0.6,
      breathEveryNotes: 5,
      breathProbability: 0.3,
      vibratoDepth: 0.045,
      vibratoRate: 5.2,
      vibratoDelay: 0.12,
    },

    bossanova: {
      timingSwing: 0.15,
      timingJitter: 0.025,
      timingPush: -0.01, // Muy relajado
      velocityCurve: 'soft',
      velocityRange: [0.4, 0.9],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.12,
      articulationLegato: 0.75,
      breathEveryNotes: 4,
      breathProbability: 0.45,
      vibratoDepth: 0.03,
      vibratoRate: 4,
      vibratoDelay: 0.2,
    },

    acustico: {
      timingSwing: 0.08,       // casi recto: el vaivén es de rubato, no de swing
      timingJitter: 0.022,
      timingPush: -0.008,      // se recuesta un pelo (canta detrás del pulso)
      velocityCurve: 'soft',
      velocityRange: [0.42, 0.95],
      velocityAccentBeats: [1],
      accentStrength: 0.14,
      articulationLegato: 0.8, // la frase se liga como una voz
      breathEveryNotes: 5,     // y respira como una voz
      breathProbability: 0.45,
      vibratoDepth: 0.04,
      vibratoRate: 4.5,
      vibratoDelay: 0.25,
    },

    classical: {
      timingSwing: 0.02,
      timingJitter: 0.012,
      timingPush: 0,
      velocityCurve: 'classical',
      velocityRange: [0.35, 1.1],
      velocityAccentBeats: [1],
      accentStrength: 0.18,
      articulationLegato: 0.7,
      breathEveryNotes: 4,
      breathProbability: 0.35,
      vibratoDepth: 0.05,
      vibratoRate: 5.5,
      vibratoDelay: 0.1,
    },

    // Perfil por defecto (géneros electrónicos). Antes era plano A PROPÓSITO
    // (curva 'flat'=0.85 constante + rango estrechísimo [0.7,1.05]) → APLASTABA la
    // dinámica del compositor y sonaba "sin vida". Ahora: arco de frase real, rango
    // ANCHO (los ghosts respiran, los acentos pegan), acento en 1 y 3, y algo de
    // swing/jitter para que no caiga clavado en la rejilla. Tunable por género abajo.
    // ── GÉNEROS QUE CAÍAN AL DEFAULT SIN DEBER (2026-07-28, fase F1 del plan) ──
    //
    // El default es swing 0.07: casi recto. Es lo correcto para la electrónica de rejilla
    // (acid, edm, gabber, hardcore, minimal, psytrance, breakbeat siguen ahí A PROPÓSITO;
    // en esos géneros la cuadrícula ES el estilo y humanizarlos los estropea).
    //
    // Pero arrastraba también a géneros cuyo feel es lo contrario de recto. El caso
    // sangrante: GYPSYSWING —jazz manouche— tocando con swing 0.07. El género
    // lleva "swing" en el nombre.
    gypsyswing: {
      timingSwing: 0.46,      // Tresillo de manouche, casi como jazz (0.5)
      timingJitter: 0.022,
      timingPush: 0.010,      // "La pompe" empuja hacia delante, no se sienta en el pulso
      velocityCurve: 'expressive',
      velocityRange: [0.55, 1.18],
      velocityAccentBeats: [2, 4],  // la pompe acentúa 2 y 4, secos
      accentStrength: 0.24,
      articulationLegato: 0.55,     // más picado que el jazz americano
      breathEveryNotes: 7,
      breathProbability: 0.3,
      vibratoDepth: 0.06,     // el vibrato manouche es más ancho y rápido que el de jazz
      vibratoRate: 6.2,
      vibratoDelay: 0.1,
    },
    // El celta NUNCA es recto: el jig (6/8) tiene lilt y el reel empuja hacia delante.
    // Poco vibrato a propósito — el fiddle tradicional irlandés apenas lo usa (a
    // diferencia del clásico), y las tonadas van encadenadas, con pocas respiraciones.
    celtic: {
      timingSwing: 0.12,
      timingJitter: 0.018,
      timingPush: 0.006,
      velocityCurve: 'expressive',
      velocityRange: [0.55, 1.12],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.20,
      articulationLegato: 0.60,     // los slurs del arco
      breathEveryNotes: 9,
      breathProbability: 0.2,
      vibratoDepth: 0.02,
      vibratoRate: 5,
      vibratoDelay: 0.35,
    },
    // Base reggae/dub: heredan su swing, no el recto de la electrónica.
    asiandub: {
      timingSwing: 0.15,
      timingJitter: 0.02,
      timingPush: -0.004,     // detrás del pulso, como el reggae
      velocityCurve: 'expressive',
      velocityRange: [0.5, 1.1],
      velocityAccentBeats: [2, 4],
      accentStrength: 0.22,
      articulationLegato: 0.55,
      breathEveryNotes: 8,
      breathProbability: 0.25,
      vibratoDepth: 0.03,
      vibratoRate: 5,
      vibratoDelay: 0.2,
    },
    jungle: {
      timingSwing: 0.14,
      timingJitter: 0.016,
      timingPush: 0.004,
      velocityCurve: 'punchy',
      velocityRange: [0.5, 1.15],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.24,
      articulationLegato: 0.4,
      breathEveryNotes: 10,
      breathProbability: 0.15,
      vibratoDepth: 0.015,
      vibratoRate: 5,
      vibratoDelay: 0.3,
    },
    // El shuffle de house es sutil pero es SU rasgo: sin él, deep/tech house se vuelven
    // techno. No llega al tresillo, se queda en el empujón.
    deephouse: {
      timingSwing: 0.11,
      timingJitter: 0.010,
      timingPush: 0,
      velocityCurve: 'electronicArc',
      velocityRange: [0.5, 1.1],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.16,
      articulationLegato: 0.55,
      breathEveryNotes: 12,
      breathProbability: 0.12,
      vibratoDepth: 0.012,
      vibratoRate: 5,
      vibratoDelay: 0.3,
    },
    techhouse: {
      timingSwing: 0.10,
      timingJitter: 0.010,
      timingPush: 0.002,
      velocityCurve: 'electronicArc',
      velocityRange: [0.5, 1.12],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.18,
      articulationLegato: 0.45,
      breathEveryNotes: 12,
      breathProbability: 0.1,
      vibratoDepth: 0.01,
      vibratoRate: 5,
      vibratoDelay: 0.3,
    },
    // Balcánica: el swing uniforme NO aplica —lo desigual ya está en el compás aksak
    // (7/8, 9/8), no en el reparto de la corchea— pero sí la soltura de banda en vivo:
    // más jitter y acentos fuertes, que es lo que hace que suene a fanfarria y no a MIDI.
    balkanbeats: {
      timingSwing: 0.05,
      timingJitter: 0.024,
      timingPush: 0.006,
      velocityCurve: 'punchy',
      velocityRange: [0.55, 1.2],
      // Faltaban estos campos: sin articulationLegato, humanizeDuration hacía
      // `Math.random() < undefined` = false SIEMPRE → todas las notas al 60-85 %.
      velocityAccentBeats: [1],
      accentStrength: 0.1,
      articulationLegato: 0.6,
      breathEveryNotes: 10,
      breathProbability: 0.1,
      vibratoDepth: 0.012,
      vibratoRate: 5.5,
      vibratoDelay: 0.25,
    },
    // BALKAN (2026-08-23): no existía y caía al default de electrónica — acentos en los
    // beats 1 y 3 de un 4/4 que no hay, y la mitad de las notas recortadas al 60-85 % sobre
    // un material que ya viene de 1-2 pasos ("todo a golpes"). Aquí el ACENTO LO PONE EL
    // IDIOMA (balkanAcentosDelAksak, el cojo del aksak): este perfil no añade ninguno. Y el
    // fuelle y el metal ligan: la duración escrita por el idioma es la buena.
    balkan: {
      timingSwing: 0.05,
      timingJitter: 0.024,
      timingPush: 0.006,
      velocityCurve: 'punchy',
      velocityRange: [0.55, 1.2],
      velocityAccentBeats: [],
      accentStrength: 0,
      articulationLegato: 0.85,
      breathEveryNotes: 10,
      breathProbability: 0.1,
      vibratoDepth: 0.012,
      vibratoRate: 5.5,
      vibratoDelay: 0.25,
    },
    // Medieval: sin swing (la notación mensural no lo tiene) pero MUY poco cuantizado.
    // Voz recta a propósito: el vibrato continuo es una práctica moderna, no medieval.
    medieval: {
      timingSwing: 0.06,
      timingJitter: 0.022,
      timingPush: 0,
      velocityCurve: 'expressive',
      velocityRange: [0.55, 1.05],   // rango estrecho: dinámica de órgano/voz, sin golpes
      velocityAccentBeats: [1],
      accentStrength: 0.14,
      articulationLegato: 0.70,      // canto ligado
      breathEveryNotes: 7,
      breathProbability: 0.35,
      vibratoDepth: 0.012,
      vibratoRate: 4.5,
      vibratoDelay: 0.4,
    },

    default: {
      timingSwing: 0.07,
      timingJitter: 0.012,
      timingPush: 0,
      velocityCurve: 'electronicArc',
      velocityRange: [0.48, 1.12],
      velocityAccentBeats: [1, 3],
      accentStrength: 0.16,
      articulationLegato: 0.5,
      breathEveryNotes: 12,
      breathProbability: 0.12,
      vibratoDepth: 0.01,
      vibratoRate: 5,
      vibratoDelay: 0.3,
    }
  };

  // Aliases para géneros similares
  const GENRE_ALIASES = {
    afrobeats: 'funk',
    salsa: 'latin',
    cumbia: 'latin',
    reggaeton: 'latin',
    rnb: 'soul',
    hiphop: 'funk',
    blues: 'jazz',
    country: 'rock',
    folk: 'classical',
    world: 'latin',
    indian: 'classical',
    nativeamerican: 'classical',
    cinematic: 'classical',
    newage: 'bossanova',
    lofi: 'jazz',
    chillout: 'bossanova',
    ambient: 'bossanova',
    // Géneros de banda adicionales
    grunge: 'rock',       // Grunge similar a rock pero más suelto
    funkrock: 'funk',     // Funk rock con feel funk
    hardrock: 'rock',     // Hard rock similar a rock
    // fusión (2026-08-26): caía al default de rejilla electrónica y su base es
    // electro-FUNK — picado, acento en el 1, empuje. Las caras no-funk (art-pop,
    // rave melódico…) las matiza la capa de intérprete por cara, no el alias.
    fusion: 'funk',
  };

  // ============================================
  // CURVAS DE VELOCITY
  // ============================================

  const VELOCITY_CURVES = {
    // Expresivo: crescendo/decrescendo natural
    expressive: (position, phraseLength) => {
      const normalizedPos = position / Math.max(1, phraseLength);
      // Forma de arco: sube hasta el 60%, luego baja
      if (normalizedPos < 0.6) {
        return 0.7 + (normalizedPos / 0.6) * 0.3;
      }
      return 1.0 - ((normalizedPos - 0.6) / 0.4) * 0.25;
    },

    // Punchy: acentos fuertes, resto moderado
    punchy: (position, phraseLength) => {
      const mod = position % 4;
      if (mod === 0) return 1.0;
      if (mod === 2) return 0.85;
      return 0.7;
    },

    // Relajado: suave con ligeras variaciones
    relaxed: (position, phraseLength) => {
      return 0.75 + Math.sin(position * 0.5) * 0.15;
    },

    // Driving: constante con empuje
    driving: (position, phraseLength) => {
      return 0.85 + (tiradaDelCompas() * 0.15);
    },

    // Agresivo: fuerte y consistente
    aggressive: (position, phraseLength) => {
      return 0.9 + (tiradaDelCompas() * 0.1);
    },

    // Suave: bajo y delicado
    soft: (position, phraseLength) => {
      return 0.55 + Math.sin(position * 0.3) * 0.15;
    },

    // Clásico: dinámicas amplias con fraseo
    classical: (position, phraseLength) => {
      const normalizedPos = position / Math.max(1, phraseLength);
      // Múltiples frases pequeñas
      const microPhrase = (position % 4) / 4;
      const macroArc = Math.sin(normalizedPos * Math.PI);
      return 0.5 + macroArc * 0.35 + Math.sin(microPhrase * Math.PI) * 0.15;
    },

    // Plano: mínima variación
    flat: () => 0.85,

    // Electrónica: NO es un muro plano. Arco de frase suave (respira: sube hacia el
    // centro y baja) → da macro-dinámica sin doble-acentuar los tiempos (el acento
    // por-tiempo ya viene en la velocity del compositor). Esto es lo que separa
    // "loop sin vida" de "frase que respira".
    electronicArc: (position, phraseLength) => {
      const t = position / Math.max(1, phraseLength);
      return 0.84 + Math.sin(t * Math.PI) * 0.18; // 0.84 → 1.02 → 0.84
    }
  };

  // ============================================
  // RETRASO DEL SOLISTA (lead lay-back) — 2026-08-25
  // ============================================
  // timingPush mueve a TODA la banda por igual: la base y el solista comparten empuje,
  // y eso borra el gesto de solista real — el lead se RECUESTA sobre la base (canta
  // unos ms detrás del pocket, jazz/soul/reggae sobre todo) mientras la sección rítmica
  // sostiene el pulso. Es un retraso DETERMINISTA (no decorrelaciona: siempre el mismo
  // sentido) que se aplica SOLO a pistas con papel de solista (lead/solo/melody), nunca
  // al bajo ni a los acordes. Cero en la electrónica de rejilla: ahí el lead clavado ES
  // el estilo. Knobs: window.LEAD_LAYBACK=false (off) · window.LEAD_LAYBACK_SCALE (mul).
  const LEAD_LAYBACK_POR_GENERO = {
    jazz: 0.016, blues: 0.018, soul: 0.012, rnb: 0.012, lofi: 0.014,
    reggae: 0.010, asiandub: 0.010, dub: 0.012, raggamuffin: 0.010,
    bossanova: 0.014, acustico: 0.012, classical: 0.010, medieval: 0.008,
    latin: 0.008, salsa: 0.008, cumbia: 0.008, world: 0.008,
    rock: 0.006, hardrock: 0.006, grunge: 0.008, country: 0.008, folk: 0.010,
    celtic: 0.006, gypsyswing: 0.008, flamenco: 0.010, arabic: 0.010,
    funk: 0.005, funkrock: 0.004, ska: 0.004, hiphop: 0.008, trap: 0.006, fusion: 0.005,
    metal: 0.002, punk: 0,
    // Plan 08-26 punto 5 — urbanos y orquestales sin fila caían a 0 (fraseo de máquina):
    drill: 0.008, reggaeton: 0.006, afrobeats: 0.008, drumandbass: 0.004,
    orchestral: 0.010, cinematic: 0.012, indian: 0.012,
    // nativeamerican: el fraseo de flauta más recostado del catálogo — el canto va
    // detrás del tambor a propósito, nunca clavado en él.
    nativeamerican: 0.014,
  };
  const ES_PISTA_SOLISTA = /(^|[-_])(lead|solo|melody)([-_]|$)|guitar_lead/;

  function getLeadLaybackSec(genre, trackId) {
    if (!ES_PISTA_SOLISTA.test(String(trackId || '').toLowerCase())) return 0;
    const base = LEAD_LAYBACK_POR_GENERO[String(genre || '').toLowerCase()] || 0;
    const scale = Number.isFinite(Number(window.LEAD_LAYBACK_SCALE))
      ? Math.max(0, Number(window.LEAD_LAYBACK_SCALE)) : 1;
    return Math.min(0.03, base * scale);
  }

  // ============================================
  // AGÓGICA DE CADENCIA (rubato de fin de frase) — 2026-08-25
  // ============================================
  // La demora de fin de frase solo la escribía el idiom celta (note.microShift); el resto
  // de géneros con rubato cerraban la frase CLAVADOS en la rejilla — la frase no "aterriza",
  // se corta. Aquí, en la zona de cadencia de la frase de 4 compases (últimos 4 pasos del
  // compás 4), las notas melódicas se demoran progresivamente (hasta ~18 ms), se ensanchan
  // un poco y relajan la dinámica: el gesto de cerrar frase de cualquier intérprete.
  // Cuánto rubato admite cada género lo decide su CURVA de velocity (proxy honesto del
  // carácter: expressive/classical/soft respiran; electronicArc/flat son rejilla y quedan
  // a 0 — humanizar la cuadrícula la estropea). El bajo queda FUERA: ancla el pocket con
  // el kick y demorarlo afloja a toda la banda.
  // Knob: window.PHRASE_CADENCE_RUBATO (0..1 fuerza global; =0 off).
  const RUBATO_POR_CURVA = {
    expressive: 0.6, classical: 0.8, soft: 0.7, relaxed: 0.5,
    punchy: 0.25, driving: 0.25, aggressive: 0.1,
    electronicArc: 0, flat: 0,
  };

  function getCadenceAdjust(profile, trackId) {
    const fuerzaRaw = Number(window.PHRASE_CADENCE_RUBATO);
    const fuerzaGlobal = Number.isFinite(fuerzaRaw) ? Math.max(0, Math.min(1, fuerzaRaw)) : 1;
    if (fuerzaGlobal === 0) return null;
    const track = String(trackId || '').toLowerCase();
    if (/bass|sub|808|kick/.test(track)) return null;
    const rubato = (RUBATO_POR_CURVA[profile.velocityCurve] || 0) * fuerzaGlobal;
    if (rubato <= 0) return null;
    // Posición dentro de la frase macro de 4 compases (64 pasos), del reloj de REPRODUCCIÓN.
    const absoluteStep = Number(window.state?.playbackStepCounter) || 0;
    const posEnFrase = ((absoluteStep % 64) + 64) % 64;
    if (posEnFrase < 60) return null;
    const progreso = (posEnFrase - 59) / 5;   // 0.2 → 1.0 hacia el último paso
    return {
      demoraSec: 0.018 * rubato * progreso,          // ritardando progresivo, ≤18 ms
      duracionMul: 1 + 0.10 * rubato * progreso,     // la última nota se ensancha
      velocityMul: 1 - 0.06 * rubato * progreso,     // y se relaja, no se apaga
    };
  }

  // ============================================
  // ESTADO DE FRASE
  // ============================================

  let phraseState = {
    noteCount: 0,
    phraseStart: 0,
    lastNoteTime: 0,
    breathPending: false,
    currentPhraseDynamic: 0.5, // 0-1, afecta velocity general
  };

  // ============================================
  // FUNCIONES PRINCIPALES
  // ============================================

  /**
   * Obtiene el perfil de humanización para un género
   */
  function getBaseHumanizationProfile(genre) {
    const normalizedGenre = String(genre || 'default').toLowerCase();

    // Buscar perfil directo
    if (HUMANIZATION_PROFILES[normalizedGenre]) {
      return HUMANIZATION_PROFILES[normalizedGenre];
    }

    // LAS CARAS VISCERALES DE FUSIÓN TOCAN COMO METAL (2026-12-21, el usuario: «housero de melodía y flojo; busco algo más
    // contundente, agresivo»). El alias de fusión es funk —swing, picado, velocity desde 0,6—, el feel del electro-funk de
    // agosto, y lo heredaban también digital-hardcore, indus-jungle, industrial-rock, electro-rage, raíz tribal o riff
    // saturado. Esas caras se declaran `intencion: 'visceral'`: recto, fuerte y sin respiro, el perfil de metal.
    if (normalizedGenre === 'fusion') {
      const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
      if (receta && receta.intencion === 'visceral') return HUMANIZATION_PROFILES.metal;
    }

    // Buscar alias
    if (GENRE_ALIASES[normalizedGenre]) {
      return HUMANIZATION_PROFILES[GENRE_ALIASES[normalizedGenre]] || HUMANIZATION_PROFILES.default;
    }

    return HUMANIZATION_PROFILES.default;
  }

  // ============================================
  // INTÉRPRETE POR CARA DE CANCIÓN — 2026-08-25
  // ============================================
  // Los perfiles de arriba son fijos POR GÉNERO: canción tras canción, el mismo
  // intérprete. La cara de la receta ya empuja la melodía (electronic-melody,
  // RECIPE_MELODY_CHARACTER) y el timbre (genre-synth-character): aquí la MISMA cara
  // empuja el FRASEO con movimientos discretos, para que se lea como una sola
  // personalidad artística — la cara íntima susurra, se recuesta y liga; la de peak
  // empuja, pica y no respira; la melódica canta con vibrato y frase ancha.
  // Mismo mecanismo (regex sobre name+subgenre de getActiveSongRecipe) y mismos topes:
  // los empujones son deltas acotados sobre el perfil del género, nunca lo sustituyen.
  // Caché por (género|receta): esto corre POR NOTA y el GC churn es el cuello medido.
  const interpreterProfileCache = { key: '', profile: null };

  function getHumanizationProfile(genre) {
    const base = getBaseHumanizationProfile(genre);
    let receta = null;
    try {
      receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    } catch (e) { receta = null; }
    if (!receta) return base;
    const etiqueta = (String(receta.name || '') + ' ' + String(receta.subgenre || '')).toLowerCase();
    const cacheKey = String(genre || '') + '|' + etiqueta;
    if (interpreterProfileCache.key === cacheKey && interpreterProfileCache.profile) {
      return interpreterProfileCache.profile;
    }
    const perfil = Object.assign({}, base);
    let tocado = false;
    const clamp01 = (v) => Math.max(0.05, Math.min(0.95, v));
    // Íntima/recogida: se recuesta sobre el pulso, liga la frase y respira más.
    if (/hipnot|minimal|micro|click|deep|dub|halftime|liquid|lounge|noir|ballad|balada-que-crece|night|dream|ambient|abismo|nocturno|intim/.test(etiqueta)) {
      perfil.timingPush = (perfil.timingPush || 0) - 0.006;
      perfil.articulationLegato = clamp01((perfil.articulationLegato || 0.5) + 0.15);
      perfil.breathProbability = clamp01((perfil.breathProbability || 0.2) + 0.12);
      perfil.accentStrength = Math.max(0, (perfil.accentStrength || 0.16) - 0.05);
      perfil.vibratoRate = (perfil.vibratoRate || 5) * 0.9;
      tocado = true;
    }
    // Empujada/peak: por delante del pulso, picada, sin aire y con más acento.
    if (/peak|martillo|rave|schranz|neuro|fullon|uptempo|push|warehouse|bounce|jump|arcade|roller|rodante|driving/.test(etiqueta)) {
      perfil.timingPush = (perfil.timingPush || 0) + 0.006;
      perfil.articulationLegato = clamp01((perfil.articulationLegato || 0.5) - 0.15);
      perfil.breathProbability = clamp01((perfil.breathProbability || 0.2) - 0.08);
      perfil.accentStrength = Math.min(0.35, (perfil.accentStrength || 0.16) + 0.06);
      tocado = true;
    }
    // Melódica/cantabile: la frase canta — vibrato más presente, legato ancho.
    if (/anthem|uplift|epic|melod|festival|vocal|soulful|twilight|retro|future|outrun|forest/.test(etiqueta)) {
      perfil.articulationLegato = clamp01((perfil.articulationLegato || 0.5) + 0.12);
      perfil.vibratoDepth = Math.min(0.08, (perfil.vibratoDepth || 0.02) * 1.4);
      perfil.vibratoDelay = Math.max(0.06, (perfil.vibratoDelay || 0.2) * 0.8);
      perfil.timingJitter = (perfil.timingJitter || 0.012) * 1.15;
      tocado = true;
    }
    const resultado = tocado ? perfil : base;
    interpreterProfileCache.key = cacheKey;
    interpreterProfileCache.profile = resultado;
    return resultado;
  }

  /**
   * Humaniza el timing de una nota
   * @param {number} originalTime - Tiempo original de la nota
   * @param {number} step - Paso actual (0-15)
   * @param {string} genre - Género actual
   * @param {number} bpm - BPM actual
   * @returns {number} Tiempo humanizado
   */
  function humanizeTiming(originalTime, step, genre, bpm = 120) {
    const profile = getHumanizationProfile(genre);
    const beatDuration = 60 / bpm;

    // Swing: aplicar en beats pares (offbeats).
    // B#5 — AUTORIDAD ÚNICA DE SWING: este swing se aplicaba en steps IMPARES, mientras que
    // shared-accent-grid aplica el suyo (sincronizado con la batería) en OTROS steps (stepIdx%4===2
    // para jazz/blues/bossa/gypsy) → dos rejillas de swing superpuestas y descoordinadas ("offbeat
    // arrastrado/lurching"). Se deja UNA sola autoridad: shared-accent-grid, que ya lleva el swing
    // de corchea. humanizeTiming aporta solo jitter+push individual.
    //
    // ⚠️ CORREGIDO 2026-07-28: aquí ponía "state.swing 0.4-0.62 en jazz/gypsy/bossa/blues".
    // Es FALSO y costó caro: la tabla real (variation-system.js, genreSwing) tenía jazz
    // 0.34, bossa 0.14, blues 0.18 — y gypsyswing NI SIQUIERA ESTABA, así que el jazz
    // manouche caía al 0.05 del default y tocaba casi recto. El comentario tranquilizaba
    // sobre un bug que llevaba ahí desde siempre.
    //
    // CONSECUENCIA PARA QUIEN EDITE ESTE ARCHIVO: `timingSwing` de los perfiles de abajo
    // NO HACE NADA mientras la autoridad única esté activa (que es lo normal). Si quieres
    // cambiar el swing de un género, la tabla es `genreSwing` en variation-system.js. Los
    // demás campos del perfil (jitter, push, vibrato, acentos, legato, respiración) SÍ se
    // aplican y son la razón de que estos perfiles existan.
    let swingOffset = 0;

    // Jitter aleatorio POR VOZ e INDEPENDIENTE entre capas. Este es el decorrelador del
    // conjunto ("cada uno a su cuento", 07-23): en una misma negra una voz cae +Xms y otra −Xms,
    // así que las capas se DISPERSAN 20-50ms y pelean contra la parte COMPARTIDA del groove
    // (shared-accent-grid, que desplaza a TODAS lo mismo para "ir a una"). Una banda real encaja
    // en ~10ms, no en los ±12-25ms de estos perfiles → se escala fuerte a la baja: queda un
    // "reparto de voz" sutil, no un esparcido que rompe el pulso de conjunto. La variación
    // sistemática (swing, groove, respiración de conjunto) la siguen poniendo shared-accent-grid
    // y el push de abajo. Knob: window.MELODY_JITTER_SCALE (1 = comportamiento previo).
    const jitterScale = Number.isFinite(Number(window.MELODY_JITTER_SCALE)) ? Number(window.MELODY_JITTER_SCALE) : 0.3;
    const jitter = (tiradaDelCompas() - 0.5) * 2 * profile.timingJitter * jitterScale;

    // Push/Lay back (tendencia consistente) — determinista por género, NO decorrelaciona.
    // SIGNO (2026-09-23, "suena desordenado, como ralentizado", medido con oido:sonda --tiempos): la
    // tabla entera está escrita con POSITIVO = SE ADELANTA ("Tendencia a adelantarse", "Adelantado
    // (urgente)", "La pompe empuja hacia delante"; los negativos "retrasado, feel relajado") y las
    // reglas por cara de getHumanizationProfile también ("peak: por delante del pulso" suma). Pero aquí
    // se SUMABA al tiempo, así que todo el catálogo tocaba al revés de su perfil: las caras de peak
    // arrastraban (jackin: todo lo melódico 6-11 ms tarde contra un bombo clavado) y las relajadas se
    // adelantaban. Se resta.
    const push = profile.timingPush;
    const signoDelEmpuje = -1;

    return originalTime + swingOffset + jitter + signoDelEmpuje * push;
  }

  /**
   * Humaniza la velocity de una nota
   * @param {number} originalVelocity - Velocity original (0-1)
   * @param {number} step - Paso actual (0-15)
   * @param {string} genre - Género actual
   * @param {Object} options - Opciones adicionales
   * @returns {number} Velocity humanizada
   */
  function humanizeVelocity(originalVelocity, step, genre, options = {}) {
    const profile = getHumanizationProfile(genre);
    const phrasePosition = options.phrasePosition || phraseState.noteCount;
    const phraseLength = options.phraseLength || 16;

    // Obtener curva de velocity
    const curveFn = VELOCITY_CURVES[profile.velocityCurve] || VELOCITY_CURVES.flat;
    const curveMultiplier = curveFn(phrasePosition, phraseLength);

    // Acentos en beats específicos
    const beat = Math.floor(step / 4) + 1;
    const isAccentBeat = profile.velocityAccentBeats.includes(beat);
    const accentBoost = isAccentBeat ? profile.accentStrength : 0;

    // Variación aleatoria pequeña
    const randomVariation = (tiradaDelCompas() - 0.5) * 0.1;

    // Dinámica de frase (crescendo/decrescendo gradual)
    const phraseDynamic = phraseState.currentPhraseDynamic;

    // Calcular velocity final
    let finalVelocity = originalVelocity * curveMultiplier;
    finalVelocity += accentBoost;
    finalVelocity += randomVariation;
    finalVelocity *= (0.8 + phraseDynamic * 0.4);

    // Clamp al rango del perfil
    const [minVel, maxVel] = profile.velocityRange;
    return Math.max(minVel, Math.min(maxVel, finalVelocity));
  }

  /**
   * Humaniza la duración de una nota (articulación)
   * @param {number} originalDuration - Duración original
   * @param {number} step - Paso actual
   * @param {string} genre - Género actual
   * @param {Object} options - Opciones adicionales
   * @returns {number} Duración humanizada
   */
  function humanizeDuration(originalDuration, step, genre, options = {}) {
    const profile = getHumanizationProfile(genre);
    const nextNoteExists = options.nextNoteExists !== false;

    // Decidir articulación basada en perfil
    const isLegato = tiradaDelCompas() < profile.articulationLegato;

    // Legato: notas más largas, se solapan ligeramente
    // Staccato: notas más cortas
    let durationMultiplier;
    if (isLegato && nextNoteExists) {
      durationMultiplier = 1.05 + tiradaDelCompas() * 0.1; // 105-115%
    } else {
      durationMultiplier = 0.6 + tiradaDelCompas() * 0.25; // 60-85%
    }

    // Variación adicional basada en posición
    const beatPosition = step % 4;
    if (beatPosition === 0 || beatPosition === 2) {
      // Notas en downbeats tienden a ser más largas
      durationMultiplier *= 1.05;
    }

    return Math.max(0.05, originalDuration * durationMultiplier);
  }

  /**
   * Decide si debe haber una "respiración" (pausa) antes de esta nota
   * @param {number} step - Paso actual
   * @param {string} genre - Género actual
   * @returns {Object} { shouldBreath, breathDuration }
   */
  function checkBreath(step, genre) {
    const profile = getHumanizationProfile(genre);

    phraseState.noteCount++;

    // ¿Es momento de respirar? El aire cae donde GIRAN las frases (2026-08-17:
    // `step` se aceptaba y se ignoraba — la respiración caía en cualquier sitio):
    // a final de compás es más probable, en el arranque del compás casi nunca.
    const posEnCompas = ((Math.round(Number(step) || 0) % 16) + 16) % 16;
    const sesgoFinDeFrase = posEnCompas >= 13 ? 1.6 : (posEnCompas <= 3 ? 0.4 : 1);
    if (phraseState.noteCount >= profile.breathEveryNotes) {
      if (tiradaDelCompas() < profile.breathProbability * sesgoFinDeFrase) {
        phraseState.noteCount = 0;
        // Nueva frase = nueva dinámica
        phraseState.currentPhraseDynamic = 0.3 + tiradaDelCompas() * 0.7;
        return {
          shouldBreath: true,
          breathDuration: 0.05 + tiradaDelCompas() * 0.08
        };
      }
    }

    return { shouldBreath: false, breathDuration: 0 };
  }

  /**
   * Obtiene parámetros de vibrato para una nota
   * @param {number} duration - Duración de la nota
   * @param {string} genre - Género actual
   * @returns {Object} Parámetros de vibrato
   */
  function getVibratoParams(duration, genre) {
    const profile = getHumanizationProfile(genre);

    // Solo aplicar vibrato a notas suficientemente largas
    if (duration < profile.vibratoDelay + 0.1) {
      return { enabled: false };
    }

    // EL VIBRATO DEL GUITARRISTA (2026-08-28, lector del campo publicado): la nota que canta
    // ondula ancho (×1.8), «interruptor» apenas (×0.5). Solo pistas de guitarra — el resto
    // de voces conserva el vibrato de su perfil de género.
    let vibratoMulGuitarrista = 1;
    const trackVib = String((arguments.length > 2 && arguments[2]) || '').toLowerCase();
    if (/guitar/.test(trackVib) && window.GuitarristaDeLaCancion) {
      const modeloVib = window.GuitarristaDeLaCancion.modelo();
      if (modeloVib && Number.isFinite(modeloVib.vibratoMul)) vibratoMulGuitarrista = modeloVib.vibratoMul;
    }
    return {
      enabled: true,
      depth: profile.vibratoDepth * (0.8 + tiradaDelCompas() * 0.4) * vibratoMulGuitarrista,
      rate: profile.vibratoRate * (0.9 + tiradaDelCompas() * 0.2),
      delay: profile.vibratoDelay,
    };
  }

  /**
   * Humaniza completamente una nota
   * @param {Object} note - Nota original { midi, time, duration, velocity }
   * @param {number} step - Paso actual
   * @param {string} genre - Género actual
   * @param {Object} options - Opciones adicionales
   * @returns {Object} Nota humanizada
   */
  function esFamiliaDeRejilla(genero) {
    const familia = (window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.familiaDe === 'function')
      ? window.ColchonPorExcepcion.familiaDe(genero) : null;
    return familia === 'club' || familia === 'trance';
  }

  function humanizeNote(note, step, genre, options = {}) {
    const bpm = options.bpm || 120;

    // Verificar respiración
    const breath = checkBreath(step, genre);

    // Retraso del solista + agógica de cadencia (ver tablas arriba). Ambos deterministas.
    const laybackSec = getLeadLaybackSec(genre, options.trackId);
    const cadence = getCadenceAdjust(getHumanizationProfile(genre), options.trackId);

    // LA RESPIRACIÓN NO ES UN TROPIEZO (2026-09-23, mismo informe): el aire de frase se sumaba ENTERO
    // al ataque de la nota siguiente (50-130 ms): medido en house, lead y acordes con golpes sueltos de
    // 91-116 ms tarde. Un intérprete respira acortando la nota de antes, no llegando tarde a la de
    // después: el retraso de ataque se acota a 30 ms en todo el catálogo.
    // Y EN EL CLUB, REJILLA (familias club y trance, las mismas que dosifican el rubato narrativo):
    // las voces melódicas van clavadas como el bombo — ni empuje, ni respiración, ni cadencia. Queda
    // el jitter mínimo del conjunto.
    const enRejilla = esFamiliaDeRejilla(genre);
    // Respira quien canta la melodía, no la sección rítmica: con el aire aplicado a todas las pistas el
    // skank y el bajo de reggae llegaban 44-51 ms tarde (medido tras arreglar el signo).
    const respira = ES_PISTA_SOLISTA.test(String(options.trackId || '').toLowerCase());
    const respiracionSec = (breath.shouldBreath && respira) ? Math.min(0.03, breath.breathDuration) : 0;
    const tiempoBase = enRejilla
      ? humanizeTiming(note.time, step, genre, bpm) + (1) * getHumanizationProfile(genre).timingPush
      : humanizeTiming(note.time, step, genre, bpm);
    const humanizedTime = tiempoBase +
                          (enRejilla ? 0 : respiracionSec + laybackSec + (cadence ? cadence.demoraSec : 0));
    // DINÁMICA, ARTICULACIÓN Y VIBRATO SON DE QUIEN CANTA (2026-10-29): en la mezcla, la voz del alma recibía el perfil
    // del primario — techno + celta tocaba el fiddle con el staccato y el vibrato de un sinte de techno. El TIEMPO
    // (rejilla, respiración, retraso) sigue con la base: la voz del alma se acopla a su pulso (lead-con-modelo.js).
    const generoDeLaVoz = (window.RepartoDePapeles && typeof window.RepartoDePapeles.generoDelInterpreteEn === 'function')
      ? (window.RepartoDePapeles.generoDelInterpreteEn(options.trackId, genre) || genre) : genre;
    const humanizedVelocity = humanizeVelocity(note.velocity || 0.8, step, generoDeLaVoz, options)
      * (cadence ? cadence.velocityMul : 1);
    const humanizedDuration = humanizeDuration(note.duration || 0.2, step, generoDeLaVoz, options)
      * (cadence ? cadence.duracionMul : 1);
    const vibrato = getVibratoParams(humanizedDuration, generoDeLaVoz, options.trackId);

    return {
      midi: note.midi,
      time: humanizedTime,
      duration: humanizedDuration,
      velocity: humanizedVelocity,
      vibrato,
      breath: breath.shouldBreath,
      articulation: humanizedDuration > note.duration ? 'legato' : 'staccato',
    };
  }

  /**
   * Reinicia el estado de frase (llamar al inicio de cada frase/compás)
   */
  function resetPhraseState() {
    phraseState = {
      noteCount: 0,
      phraseStart: performance.now(),
      lastNoteTime: 0,
      breathPending: false,
      currentPhraseDynamic: 0.4 + tiradaDelCompas() * 0.4,
    };
  }

  /**
   * Obtiene información del humanizador para debug
   */
  // ============================================
  // EXPORTACIÓN
  // ============================================

  const MelodyHumanizer = {
    // Funciones principales
    humanizeNote,
    humanizeTiming,
    humanizeVelocity,
    humanizeDuration,
    checkBreath,
    getVibratoParams,

    // Utilidades
    getHumanizationProfile,
    resetPhraseState,

    // Constantes
    HUMANIZATION_PROFILES,
    GENRE_ALIASES,
    VELOCITY_CURVES,
  };

  // Export
  window.MelodyHumanizer = MelodyHumanizer;

  // Exportar funciones individuales para acceso rápido
  window.humanizeMelodyNote = humanizeNote;
  window.humanizeMelodyTiming = humanizeTiming;
  window.humanizeMelodyVelocity = humanizeVelocity;
  window.humanizeMelodyDuration = humanizeDuration;
  window.getHumanizationProfile = getHumanizationProfile;
  window.resetMelodyPhraseState = resetPhraseState;

  console.log('[MelodyHumanizer] Módulo cargado - Humanización expresiva para melodías');

})();

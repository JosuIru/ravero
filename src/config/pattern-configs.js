/**
 * Pattern Configurations - Auto-extracted from app.js
 */
(function() {
  'use strict';

const PATTERN_SECTION_MODIFIERS = {
  // INTRO: Menos elementos, construyendo energia
  intro: {
    kick: { density: 0.5, removeSteps: [4, 8, 12] },      // Solo kicks principales
    snare: { density: 0.25, removeSteps: [4, 12] },       // Muy poco snare
    hihat: { density: 0.5, removeSteps: [1, 3, 5, 7, 9, 11, 13, 15] }, // Offbeat suave
    clap: { density: 0, removeSteps: [] },                 // Sin claps
    bass: { density: 0.5, removeSteps: [2, 6, 10, 14] }   // Bass espaciado
  },

  // BUILDUP: Aumentando densidad, rolls de snare/hihat
  buildup: {
    kick: { density: 0.75, addSteps: [] },
    snare: { density: 1.5, addSteps: [2, 6, 10, 14], roll: true },  // Snare roll
    hihat: { density: 2.0, addSteps: [1, 3, 5, 7, 9, 11, 13, 15] }, // Hihat completo
    clap: { density: 1.5, addSteps: [2, 6, 10, 14] },     // Claps extra
    bass: { density: 0.5, removeSteps: [4, 8, 12] }       // Bass reducido para dar espacio
  },

  // DROP: Maxima energia, todos los elementos
  drop: {
    kick: { density: 1.0, addSteps: [] },                  // Kick completo
    snare: { density: 1.0, addSteps: [] },                 // Snare completo
    hihat: { density: 1.2, addSteps: [] },                 // Hihat intenso
    clap: { density: 1.0, addSteps: [] },                  // Claps completos
    bass: { density: 1.2, addSteps: [2, 6, 10, 14] }      // Bass potente
  },

  // BREAKDOWN: Reduccion dramatica, espacioso
  breakdown: {
    kick: { density: 0.25, removeSteps: [0, 4, 8, 12] },  // Casi sin kick
    snare: { density: 0.5, removeSteps: [4] },             // Snare minimal
    hihat: { density: 0.3, removeSteps: [0, 2, 4, 6, 8, 10, 12, 14] }, // Hihat muy espaciado
    clap: { density: 0.5, removeSteps: [] },               // Claps suaves
    bass: { density: 0.75, removeSteps: [] }               // Bass presente pero suave
  },

  // VERSE: Groove estable pero contenido
  verse: {
    kick: { density: 0.9, removeSteps: [] },
    snare: { density: 0.8, removeSteps: [] },
    hihat: { density: 0.9, removeSteps: [] },
    clap: { density: 0.7, removeSteps: [] },
    bass: { density: 0.9, removeSteps: [] }
  },

  // CHORUS: Energia alta pero no maxima
  chorus: {
    kick: { density: 1.0, addSteps: [] },
    snare: { density: 1.0, addSteps: [] },
    hihat: { density: 1.1, addSteps: [] },
    clap: { density: 1.0, addSteps: [] },
    bass: { density: 1.1, addSteps: [] }
  },

  // PRE-CHORUS: Construyendo tension antes del chorus
  prechorus: {
    kick: { density: 0.85, removeSteps: [8, 12] },
    snare: { density: 1.2, addSteps: [6, 10, 14] },
    hihat: { density: 1.3, addSteps: [1, 3, 5, 7, 9, 11, 13, 15] },
    clap: { density: 1.2, addSteps: [6, 14] },
    bass: { density: 0.7, removeSteps: [4, 8, 12] }
  },

  // BRIDGE: Cambio de textura, elementos diferentes
  bridge: {
    kick: { density: 0.6, removeSteps: [4, 12] },
    snare: { density: 0.5, removeSteps: [4] },
    hihat: { density: 0.7, removeSteps: [0, 4, 8, 12] },
    clap: { density: 0.8, addSteps: [] },
    bass: { density: 1.0, addSteps: [3, 7, 11, 15] }  // Bass mas melodico
  },

  // OUTRO: Deconstruccion gradual
  outro: {
    kick: { density: 0.4, removeSteps: [4, 8, 12, 14, 15] },
    snare: { density: 0.3, removeSteps: [4, 12] },
    hihat: { density: 0.4, removeSteps: [1, 3, 5, 7, 9, 11, 13, 15] },
    clap: { density: 0.2, removeSteps: [4] },
    bass: { density: 0.5, removeSteps: [2, 6, 10, 14] }
  },

  // FILL: Transicion rapida entre secciones (1-2 compases)
  fill: {
    kick: { density: 0.5, removeSteps: [0, 4, 8], addSteps: [14, 15] },
    snare: { density: 2.0, addSteps: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15], roll: true },
    hihat: { density: 0.3, removeSteps: [0, 2, 4, 6, 8, 10, 12, 14] },
    clap: { density: 1.5, addSteps: [7, 11, 15] },
    bass: { density: 0.25, removeSteps: [0, 4, 8, 12] }
  },

  // RISER: Aumento de tension extremo (ultimo compas antes del drop)
  riser: {
    kick: { density: 0.2, removeSteps: [0, 4, 8, 12] },
    snare: { density: 2.5, addSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], roll: true },
    hihat: { density: 2.0, addSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
    clap: { density: 0, removeSteps: [] },
    bass: { density: 0, removeSteps: [] }
  }
};

const GENRE_FILL_PATTERNS = {
  // Fills especificos que suenan bien con cada genero
  techno: {
    snare: [[0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1], [0,0,1,0,0,1,0,1,1,0,1,1,1,1,1,1]],
    hihat: [[1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0], [1,0,1,0,1,0,1,0,1,1,1,1,1,1,1,1]]
  },
  house: {
    snare: [[0,0,0,0,1,0,1,0,1,0,1,0,1,1,1,1], [0,0,0,0,0,0,0,0,1,0,1,0,1,1,1,1]],
    clap: [[0,0,0,0,1,0,0,0,1,0,0,0,1,0,1,1], [0,0,0,0,1,0,1,0,1,0,1,0,1,0,1,0]]
  },
  hardtechno: {
    kick: [[1,0,1,0,1,0,1,0,1,1,1,1,1,1,1,1], [1,0,0,0,1,0,0,0,1,0,1,0,1,1,1,1]],
    snare: [[0,0,0,0,1,0,1,0,1,1,1,1,1,1,1,1], [0,1,0,1,0,1,0,1,1,1,1,1,1,1,1,1]]
  },
  gabber: {
    kick: [[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], [1,0,1,0,1,1,1,1,1,1,1,1,1,1,1,1]],
    snare: [[0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1], [0,0,1,0,1,0,1,0,1,1,1,1,1,1,1,1]]
  },
  psytrance: {
    bass: [[1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0], [1,0,1,0,1,0,1,0,1,1,1,1,1,1,1,1]],
    hihat: [[0,0,1,0,0,0,1,0,1,1,1,1,1,1,1,1], [1,0,1,0,1,0,1,0,0,0,0,0,0,0,0,0]]
  },
  breakbeat: {
    snare: [[0,0,1,0,1,0,0,1,0,1,0,1,1,0,1,1], [0,0,0,1,0,0,1,0,1,0,1,0,1,1,1,1]],
    kick: [[1,0,0,0,0,0,1,0,0,1,0,1,0,1,1,1], [1,0,0,0,1,0,0,0,1,0,1,0,1,0,1,1]]
  },
  drumandbass: {
    snare: [[0,0,0,0,1,0,0,1,0,0,1,0,1,1,1,1], [0,0,1,0,1,0,1,0,1,0,1,0,1,1,1,1]],
    hihat: [[1,1,1,1,1,1,1,1,0,1,0,1,0,1,0,1], [1,0,1,1,0,1,1,0,1,1,1,1,1,1,1,1]]
  },
  minimal: {
    hihat: [[0,0,1,0,0,0,1,0,0,0,1,0,1,0,1,1], [0,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0]],
    clap: [[0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1], [0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1]]
  },
  acid: {
    bass: [[1,0,1,1,0,1,1,0,1,1,1,1,1,1,1,1], [1,1,0,1,1,0,1,1,0,1,0,1,1,1,1,1]],
    snare: [[0,0,0,0,1,0,0,1,0,0,1,0,1,0,1,1], [0,0,0,0,1,0,1,0,1,0,1,0,1,1,1,1]]
  }
};

// GENRE_ENERGY_CURVES (curvas de energía por género) RETIRADA (auditoría 07-29):
// nunca tuvo consumidor real — sus dos lectores (getGenreEnergyAtPosition /
// suggestNextSection en music-utils.js) no tenían un solo llamador en todo el repo,
// y mientras tanto la tabla puntuaba cobertura de "ritmo" en report:excelencia sin
// gobernar nada. La energía por género que SÍ suena vive en GENRE_ENERGY_PROFILES
// (src/autocomposer/get-macro-phase-profile.js). Si algún día hace falta una curva
// de energía por posición de canción, cablearla ahí — no resucitar esta.

const GENRE_PATTERN_VARIATIONS = {
  // ARABIC (2026-12-06, juez de caras: arabic:saba; su carta pide un iqa lento o ninguna percusión, ≤6 golpes por compás, y
  // sonaba el maqsum del género con su pandereta, 12). El masmoudi lento: tres dum y dos tak, sin pandereta. Solo su cara.
  // PALIMPSESTO (2026-12-06, juez de caras: palimpsesto:sobrescritura; su carta, la batería «densa: bombo recto + charles en
  // semicorcheas», 16 golpes o más por compás, y sonaba el charles a contratiempo de la siembra: 14). Solo su cara: el
  // resto del género es atmósfera y no lleva esqueleto propio.
  palimpsesto: {
    tintaDensa: { soloPorCara: true,
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      clap:  [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    },
  },
  // Iqa lento de la cara saba (árabe): solo lo impone su cara.
  arabic: {
    masmoudiLento: { soloPorCara: true,
      kick:  [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  // REGGAETON (2026-08-25, eval:variety BASE-REPETIDA 1/6): el dembow (kick 0-8 +
  // caja 3-6-11-14) es SAGRADO y no se toca — la variedad vive en hats y clap:
  // perreo denso de club, romántica aireada, trapetón entrecortado.
  reggaeton: {
    'perreo-denso': {
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1],
    },
    // DEMBOW SUAVIZADO (2026-11-30, juez de caras: reggaeton:romantico con 8 bombos por compás; su carta pide bombo en 0 y 8,
    // aro en 3-6-11-14 y charles escaso). Solo la impone su cara.
    'dembow-suave': { soloPorCara: true,
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    'romantica-aire': {
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    },
    'trapeton': {
      hihat: [1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1],
      clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    },
    // DEMBOW DOMINICANO (2026-11-19, juez de caras: dembow-crudo, su carta pide bombo a negras, caja en el tresillo 3-3-2 y
    // «redobles de caja constantes», ≥6 golpes en ≥30 % de compases; tocaba la caja de banda en 2 y 10, 2 %). La de lo
    // alto (`drumVariantAlta` de la cara) redobla al final sin soltar el tresillo; en lo bajo, el dembow limpio. Sin la de lo
    // alto el sorteo por sección le ponía la caja genérica 3-7-11-15 en el pico. `soloPorCara`: el perreo no redobla.
    'dembowCrudo': { soloPorCara: true,
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    },
    // CUMBIATÓN (2026-12-06, juez de caras: su carta pide el dembow con bombo a negras; tocaba el bombo suelto del género,
    // 0-6-8-13, y a negras en el 0 % de los compases). La güira a semicorcheas y la palmada son las de `perreo-denso`.
    'cumbiaton-a-negras': { soloPorCara: true,
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1],
    },
    'dembowCrudoRedoble': { soloPorCara: true,
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 1],
      clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    },
  },
  // GYPSYSWING (auditoría 07-17): era el género con la base MÁS congelada — sin entrada
  // aquí, sin DRUM_PATTERNS de banda y sin idiom propio, el kit quedaba como lo sembró
  // applyGenreDrumPresets para SIEMPRE. Tres esqueletos de swing (el shuffle de corchea
  // lo pone get-step-timing; aquí solo cambia la figura): two-beat clásico, aireado con
  // respiro, y charleston a contratiempo.
  gypsyswing: {
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0]
    },
    variantB: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // La pompe manouche: el golpe seco a contratiempo que hace de batería
    // en un grupo que no tiene batería.
    pompeRapida: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Vals de tres tiempos: fuerte-débil-débil. Medio repertorio manouche está
    // en tres, no en cuatro.
    valseMusette: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
    },
    // Balada manouche: casi sin percusión, dejando que la guitarra respire
    // en rubato.
    balada: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // La pompe a doble tiempo para los tramos rápidos: el mismo gesto,
    // el doble de nervio.
    pompeDoble: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    }
  },
  // WORLD (variedad 07-19): base congelada (eval drums=1). Dos esqueletos que conservan
  // el carácter percusivo-sincopado: tresillo abierto (respira la 2ª mitad) y campana
  // densa (más subdivisión, backbeat desplazado).
  world: {
    variantA: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0]
    },
    variantB: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Dos ciclos cruzados (uno de tres, otro de cuatro) que solo coinciden
    // al principio del compás: la base de casi toda la música africana.
    polirritmico: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1]
    },
    // Golpes fuertes y espaciados, de percusión de mano: el pulso lo lleva
    // el cuerpo, no la subdivisión.
    marcado: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Ciclo de seis por ocho: se agrupa de dos en tres, no de cuatro en
    // cuatro, y por eso balancea en vez de marchar.
    ciclo68: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0]
    },
    // Percusión ligera y continua, sin acentos fuertes: para las piezas
    // donde manda la voz o la cuerda.
    suave: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0]
    },
    // ── ASIA 🏯 (2026-11-09, género virtual sobre world). La rejilla calla en todas sus caras (soloPorCara): los parches
    // —taiko, dagu, janggu, kendang— y los gongs los toca AsiaIdioma desde el secuenciador, con acentos y forma, y
    // drumPhaseGate no deja pasar lo que world escriba aquí (asia-idioma.js, «LOS PARCHES»).
    asiaSinPercusion: { soloPorCara: true,
      kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
  },
  // MEDIEVAL. Patrones de LARGA-BREVE (los modos rítmicos de Notre Dame), no de
  // batería: el pandero de marco marca el modo y los atabales refuerzan el primer
  // tiempo. Sin caja moderna, sin hi-hat continuo. `sinPercusion` es tan idiomático
  // como los demás: el canto llano no lleva ninguna.
  medieval: {
    sinPercusion: {
      kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
    },
    panderoSimple: {
      // Larga-breve: golpe grave en el pulso, agudo en la mitad. El patrón más común.
      kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
    },
    panderoDoble: {
      // Modo rítmico en tresillos: la subdivisión ternaria del 6/8 medieval.
      kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0], snare: [0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0]
    },
    atabales: {
      // Nakers: dos parches afinados, golpes fuertes y espaciados. Marcha, no danza.
      kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
    },
    procesion: {
      // Solemne: un golpe por compás y campana. Para el organum y las entradas.
      kick: [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
    },
    estampieRapida: {
      // Danza: el pandero rueda en corcheas con acento en el 1 y el 4 (patrón de saltarello).
      kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,1,0], snare: [0,0,1,0,0,1,0,0,1,0,0,1,0,0,0,1], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0]
    }
  },
  techno: {
    // Variante A: mas espaciada
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Variante B: mas densa
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // AMPLIACIÓN 2026-07-27 (medido: 3 patrones de base distintos en 8 canciones, en 14
    // de 16 géneros — "parece que siempre acaban haciendo la misma canción"). La causa NO
    // era la rotación, que funciona: es que el pool era base+A+B = 3 y se agotaba en tres
    // canciones. Aquí se pasa a 7. Las variantes son idiomáticas del género, no ruido
    // aleatorio: cada una es una manera reconocible de tocar techno.
    // El bombo a negras es innegociable en las cuatro (es el género); lo que cambia es
    // todo lo demás, que es justo donde un productor pone su firma.
    offbeatBerlin: {
      // El techno de Berlín: sin caja, el peso rítmico lo lleva el hat abierto a
      // contratiempo (las "y" de cada tiempo) contra el bombo. Hipnótico y espacioso.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    rolling: {
      // "Rolling techno": el bombo se adelanta al último 16avo del compás, así que el
      // compás siguiente entra empujado y la pista nunca se posa. Hats en semicorcheas.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    tribalSinCaja: {
      // Techno tribal: NADA de caja ni clap, todo el discurso en la percusión y en un
      // hat irregular que evita caer siempre en el mismo sitio.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    cajaFantasma: {
      // Caja en el 2 y el 4 con golpes FANTASMA entre medias (los 16avos débiles): el
      // groove deja de ser una rejilla y empieza a respirar. Hat a corcheas para no
      // competir con los fantasmas.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1]
    }
  },
  // DISCO (2026-08-11): era BASE-REPETIDA — sin variantes, cada canción el mismo esqueleto.
  // Tres caras clásicas: el four-on-the-floor con hat abierto a contratiempo (la seña),
  // el groove con palmas en 2 y 4, y el corrido de hi-hat en semicorcheas (Philly).
  // ACUSTICO (2026-08-11, drums=1 en el barrido): el cajón de cantautor tocaba el mismo
  // patrón toda la vida. Tres manos distintas, todas discretas (el género manda):
  // el clásico a tierra, el fingerpicking-friendly con el golpe seco al 3, y las palmas.
  acustico: {
    variantA: {
      kick:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      bass:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    tierra: {
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
    },
    palmas: {
      kick:  [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      clap:  [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      bass:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    aire: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      bass:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
    }
  },
  disco: {
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
    },
    palmas: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0]
    },
    philly: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0]
    },
    funky: {
      // El disco-funk: el charles partido, la caja que recoge en el 15 y el bajo sincopado — la cara disco-funk del género.
      // El bombo va a negras (2026-12-26, juez: su carta, «Tony Thompson, X...X...X...X... en ≥85 % de compases»): llevaba
      // un empuje en el 14 y la canción a la que le tocaba daba 0 %. El empuje lo hace la caja. SOLO DE SU CARA (2026-10-29, medido): sin la marca entraba en
      // el sorteo del groove de las secciones altas y philadelphia, salsoul, eurodisco y cósmica rompían el four-on-the-
      // floor en cada estribillo (bombo en el 14, caja en el 15). Lo pide funk-chic con su drumVariant.
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      bass: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0]
    },
    // LAS HERMANAS DE CADA CARA DE ORQUESTA (2026-10-30, auditoría de caras: philadelphia, salsoul y funk-chic daban
    // batería 0,00 — su `drumVariant` era UNO y sonaba igual en las tres canciones). `hermanaDe` las ata a la variante
    // de su cara: cada canción toca una de la familia (song-drum-variant, `deLaCara`) y ninguna sale del idioma —el
    // bombo a negras de banda no se rompe; lo que cambia es lo que cambia un batería de sesión de un disco a otro: cómo
    // corre el charles, dónde recoge la caja, si la palmada se dobla—. `soloPorCara`: no entran al sorteo de las demás.
    // El charles de estas variantes SÍ suena (run-bar, volcado de la variante: la cara que trae su groove trae su charles).
    // Philly en corcheas: el «tss» que abre en cada «y» y la caja que recoge al final del compás.
    phillyCorchea: { soloPorCara: true, hermanaDe: 'philly',
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      bass: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0]
    },
    // El galope de semicorcheas (uno-y-a) bajo las cuerdas, con la caja en 2 y 4 sin adornos.
    phillyGalope: { soloPorCara: true, hermanaDe: 'philly',
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0]
    },
    // Salsoul con la palmada doblada en el 4 (el «clap-clap» de la sección de manos) y el charles en semicorcheas.
    palmasDobles: { soloPorCara: true, hermanaDe: 'palmas',
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0]
    },
    // Caja y palmas juntas en 2 y 4 (la orquesta entera tocando) y el «tss-ts» del contratiempo.
    palmasCaja: { soloPorCara: true, hermanaDe: 'palmas',
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0],
      bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0]
    },
    // Funk de disco seco y recto: bombo a negras, caja en 2 y 4 y el charles solo en el «tss» del contratiempo. Sin empuje.
    funkySeco: { soloPorCara: true, hermanaDe: 'funky',
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0]
    },
    // Funk de disco empujado: charles en semicorcheas, nota fantasma de caja antes del 3 y el empuje del bombo al cerrar.
    funkySemis: { soloPorCara: true, hermanaDe: 'funky',
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0]
    }
  },
  house: {
    // Palmada en el 2 y el 4 en las dos variantes base (2026-09-08): sin ella, bombo a negras
    // + charles a contratiempo es una caja de ritmos de juguete, no una pista de club.
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0]
    },
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      hihat: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 — de pool 3 a pool 7 (ver la nota en techno).
    chicagoClasico: {
      // House de Chicago: palmas secas en el 2 y el 4 y hat abierto a contratiempo. El
      // bombo a negras y NADA más en los graves: el hueco es para el bajo.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    garageRoto: {
      // De la familia del UK garage: el bombo ABANDONA las negras (1, 4 y 11 en vez de
      // 1-5-9-13) y la caja sostiene el backbeat. Es lo que más aleja al house de sí
      // mismo sin dejar de ser house.
      // SOLO LA CARA UK-GARAGE (10-29, cartas de idioma): en el sorteo por canción le tocaba a deep, classic,
      // soulful, peak… la segunda canción de cada cara de house salía sin bombo a negras (0 % de compases).
      // Ese bombo roto es el idioma del garage, no una variación del house: lo pide uk-garage con drumVariant.
      // EL 2-STEP DE VERDAD (10-30, carta de uk-garage): el bombo llevaba 1, la «e» del 1, el 3 y la «y» del 3 —
      // cuatro golpes, uno en pleno tiempo 3—, un breakbeat más que un garage. El 2-step de los discos del género
      // pisa el 1, se salta el 3 y cae en la «a» del 2 y la «y» del 3: el compás cojea sin tocar nunca el 2 ni el 4.
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
      soloPorCara: true
    },
    // LO ALTO DEL GARAGE SIGUE SIENDO GARAGE (2026-12-05, juez de caras: uk-garage al 75 % con el bombo a negras en el 39-61 %
    // de los compases). La subida y el pico tomaban el segundo groove SORTEADO del fondo de house (cuatro al suelo): la
    // única cara de house sin bombo a negras lo llevaba justo en su momento más alto. Su pico conserva el bombo cojo y
    // crece por arriba: el charles se llena en parejas con swing y la caja suelta una recogida al final del compás.
    garageRotoAlto: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [0, 0, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1, 1, 0],
      soloPorCara: true
    },
    bajoSaltarin: {
      // Bassline house: el bajo es el protagonista y salta por todo el compás, así que
      // la percusión se aparta — hat solo a corcheas y sin caja.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    hatsShuffle: {
      // Deep house con swing: los hats van en parejas desiguales (fuerte-débil) y el
      // bombo suelta una anticipación al final del compás.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    }
  },
  hardtechno: {
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]
    },
    variantB: {
      kick: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Bombo a corcheas continuas: el "rolling" duro que no deja hueco.
    bomboRodante: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // SCHRANZ (2026-11-30, juez de caras: su carta pide bombo a negras y percusión en bucle a semicorcheas; con golpeSeco
    // el charles daba 4 golpes por compás). El charles corre las 16 con el contratiempo marcado por la palmada. Solo por cara.
    schranz: { soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Bombo a negras y clap enorme en el backbeat: deja aire entre golpes
    // para que el bombo distorsionado se oiga entero.
    golpeSeco: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // El bombo se salta el tercer tiempo y lo recupera medio paso después:
    // cojea a propósito, como una máquina desajustada.
    sincopaDeFabrica: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // Semicorcheas en el bombo solo en la segunda mitad: la primera mitad
    // respira y la segunda arrastra hacia el compás siguiente.
    sinRespiro: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    }
  },
  psytrance: {
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]   // el abierto, en la «y» (12-11)
    },
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      bass: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
      hihat: [0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0], hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]   // el abierto, en la «y» (12-11)
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // LA seña del psy: bombo en el tiempo y bajo en los otros tres 16avos,
    // rodando sin parar. Todo lo demás es decoración.
    bajoRodante: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      bass: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]   // el abierto, en la «y» (12-11)
    },
    // Solo bombo y hat abierto a contratiempo: el hueco hipnótico del
    // trance goa antes de que entre el bajo.
    offbeatPuro: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],   // el abierto, en la «y» (12-11)
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      bass: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Semicorcheas continuas en el hat: la "cortina" que el psy usa para
    // empujar en los tramos largos.
    hatsRapidos: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],   // el abierto, en la «y» (12-11)
      bass: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // El bombo falla en el cuarto tiempo y el bajo llena el hueco: el
    // quiebro que anuncia cambio de sección.
    quiebro: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      bass: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]   // el abierto, en la «y» (12-11)
    }
  },
  fusion: {
    // Las caras piden esqueletos distintos: la base es four-on-the-floor con push; estas
    // tres cubren el resto del mapa de referencias (sin tocar el bajo: la rejilla viva
    // del 08-25 escribe las notas donde el patrón dispara, y estas variantes solo mueven
    // percusión — el groove del bajo lo lleva su propia síncopa).
    // Break de big beat (el de rave): bombo desplazado + caja doblada.
    bigBeatBreak: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0],
      hihat: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1]
    },
    // Raíz-tribal (2026-12-27): la máquina deja sitio a los tambores (tambores-de-la-tribu.js). Bombo roto y aro en 2 y 4,
    // tres manos por canción; `tribuQueCorre` es su estribillo, con el bombo a negras y la palmada.
    tribuQueAnda: { soloPorCara: true, kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    tribuQueCojea: { soloPorCara: true, kick: [1,0,0,1,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    tribuQueEmpuja: { soloPorCara: true, kick: [1,0,0,0,0,0,1,0,0,1,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,1,1,0,0,0,1,0,0,1,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    tribuQueCorre: { soloPorCara: true, kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    // LAS HERMANAS DE CADA CARA (2026-12-27, el usuario: «que se genere música infinita de verdad»). Once de las catorce caras de
    // fusión tenían un solo groove de verso para todas sus canciones. Mismo peso y misma caja que su madre; cambia dónde empuja
    // el bombo y el dibujo del charles. Cada canción saca una de la familia (`hermanaDe`, song-drum-variant.js).
    funkBreakCojo: { soloPorCara: true, hermanaDe: 'funkBreak', kick: [1,0,0,1,0,0,0,0,1,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1] },
    funkBreakHondo: { soloPorCara: true, hermanaDe: 'funkBreak', kick: [1,0,0,0,0,0,1,0,0,1,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,1,0,0,1,0,0,0], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1] },
    funkBreakPicado: { soloPorCara: true, hermanaDe: 'funkBreak', kick: [1,0,0,1,0,0,1,0,0,0,1,0,0,0,1,0], snare: [0,0,0,0,1,0,0,1,0,1,0,0,1,0,1,0], hihat: [1,1,1,0,1,1,1,0,1,1,1,0,1,1,1,0] },
    medioTiempoHondo: { soloPorCara: true, hermanaDe: 'medioTiempoNegro', kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0] },
    medioTiempoAndante: { soloPorCara: true, hermanaDe: 'medioTiempoNegro', kick: [1,0,0,1,0,0,0,0,0,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,1,1,0,1,0,1,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0] },
    medioTiempoSeco: { soloPorCara: true, hermanaDe: 'medioTiempoNegro', kick: [1,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,1,0,1,0,0,0,1,0,1,0], clap: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,1] },
    rectoCortado: { soloPorCara: true, hermanaDe: 'rectoOutrun', kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,1,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    rectoDeGoma: { soloPorCara: true, hermanaDe: 'rectoOutrun', kick: [1,0,0,0,1,0,0,1,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,1,1,0,1,0,1,0,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    rectoConHueco: { soloPorCara: true, hermanaDe: 'rectoOutrun', kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,1,0,0,1,0,0,0,1,1,0,0,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1] },
    bigBeatGordo: { soloPorCara: true, hermanaDe: 'bigBeatBreak', kick: [1,0,0,1,0,0,0,0,0,0,1,0,0,0,1,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,1,1,0,1,0,1,0,1,1] },
    bigBeatRodado: { soloPorCara: true, hermanaDe: 'bigBeatBreak', kick: [1,0,0,0,0,0,1,1,0,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,1,0,1,0,0,1,0,0,1], hihat: [1,0,1,1,0,1,0,1,1,0,1,1,0,1,0,1] },
    bigBeatCortado: { soloPorCara: true, hermanaDe: 'bigBeatBreak', kick: [1,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,0], hihat: [1,1,0,1,1,0,1,0,1,1,0,1,1,0,1,0] },
    amenAlReves: { soloPorCara: true, hermanaDe: 'amenClasico', kick: [1,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0], snare: [0,0,0,0,1,0,0,1,0,1,0,0,0,0,1,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
    amenCorto: { soloPorCara: true, hermanaDe: 'amenClasico', kick: [1,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
    amenCargado: { soloPorCara: true, hermanaDe: 'amenClasico', kick: [1,0,1,0,0,0,1,0,0,0,1,1,0,0,0,0], snare: [0,0,0,0,1,0,0,1,0,1,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,1,1,0,1,0] },
    kickQueTropieza: { soloPorCara: true, hermanaDe: 'kickIncansable', kick: [1,0,0,0,1,0,0,0,1,0,0,1,1,0,0,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    kickDeAmetralladora: { soloPorCara: true, hermanaDe: 'kickIncansable', kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    kickPartido: { soloPorCara: true, hermanaDe: 'kickIncansable', kick: [1,0,0,0,1,0,0,1,1,0,0,0,1,0,0,1], snare: [0,0,0,0,1,0,0,0,0,0,1,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    marchaDePiston: { soloPorCara: true, hermanaDe: 'marchaIndustrial', kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0] },
    marchaQueArrastra: { soloPorCara: true, hermanaDe: 'marchaIndustrial', kick: [1,0,0,1,1,0,0,0,1,0,0,1,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0] },
    marchaDeCadena: { soloPorCara: true, hermanaDe: 'marchaIndustrial', kick: [1,0,0,0,1,0,0,0,1,0,1,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1], clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0] },
    // Rave four-on-the-floor limpio (rave melódico): el pulso recto con hats en corcheas.
    raveRecto: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Medio tiempo con aire (art-pop / synthpop frío): la mitad de golpes, caja seca sola.
    medioTiempo: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0]
    },
    // Funk-break (big beat psicodélico): el push del funk con la caja fantasma del break.
    funkBreak: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1]
    },
    // Cuatro-en-el-suelo con clap desplazado (house británico de los 2000): fiesta, no metrónomo.
    clapRave: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1]
    },
    // (2026-09-25) ESTE BLOQUE VIVÍA EN `breakbeat` desde el 09-02 — pegado tres llaves más abajo.
    // Las caras lo pedían en la tabla de FUSIÓN, no estaba, y la imposición de la cara
    // (FUSION_CARA_MANDA_BATERIA) no hacía nada: diez de dieciocho caras sonaban con una variante
    // sorteada, no con su base; y breakbeat sorteaba bombos de hard techno. check:drumvariants
    // comprueba ahora que toda `drumVariant` de una cara exista en la tabla de su género.
    // BASES DURAS (2026-09-02, "me gustan las bases de industrial, synthwave, hardtechno,
    // dark"): las caras de fusión las piden por `drumVariant`. Son los esqueletos de los
    // patrones base de esos géneros, para que la cara suene a su motor y no al funk.
    // Marcha industrial: four-on-the-floor mecánico con hats densos (patrón industrial).
    marchaIndustrial: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Kick incansable de hard techno: hats en semicorcheas, caja doblada antes del 4.
    kickIncansable: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Medio tiempo negro (dark): el bombo desplazado al 'y' del 2 y el 3, hats en corcheas.
    medioTiempoNegro: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]
    },
    // Recto outrun (synthwave): cuatro al suelo, caja grande con palmada, hats abiertos al contratiempo.
    rectoOutrun: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // ART-POP ISLANDÉS (2026-09-25, el riff pesado y la cuerda en bloques). Las dos caras lentas de fusión: aquí
    // el peso no lo da la cantidad de golpes sino el hueco entre ellos — tres cosas enormes y aire.
    // Marcha pesada (el riff de bajo saturado): bombo en el 1 y empujón antes del 3, caja seca en 2 y 4,
    // charles que deja huecos. Nada en semicorcheas: el riff de bajo es el que se mueve.
    marchaPesada: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      // Sin palmada: si la variante no la declara, se cuela la del patrón base de fusión.
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      // Solo la impone su cara: sin la marca, la segunda batería sorteada de lo alto podía poner
      // este beat en el clímax de otra cara de fusión (y el volcánico en el de industrial-rock).
      soloPorCara: true
    },
    // Volcánico (cuerda en bloques): el beat electrónico crujiente bajo la cuerda — medio tiempo, un solo golpe de caja
    // en el 3 y chasquidos sueltos a destiempo en vez de charles. Deja la cuerda sola casi siempre.
    volcanico: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      soloPorCara: true
    },
    // La balada que crece, el tramo quieto: un bombo blando en el 1 y el 3 y dos chasquidos — el pulso que
    // apenas se oye bajo la cuerda. En lo alto la cara cambia al 4×4 de rave (drumVariantAlta).
    hyperQuieto: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      soloPorCara: true
    },
    // CROSSOVER ELECTRÓNICO (2026-12-28, el usuario: «tiene que ser más electrónica… es un poco sosa»): medio tiempo de máquina. El
    // bombo pisa el uno y se engancha al riff; la caja, sola y grande, en 2 y 4; el charles se
    // sale del contratiempo lo justo para cojear. Tres manos por canción; `rabiaQueAplasta` es su estribillo, con el bombo a negras.
    rabiaQuePisa: { soloPorCara: true, kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,1,0,0,1,0,0,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    rabiaQueArrastra: { soloPorCara: true, kick: [1,0,0,1,0,0,0,0,1,0,0,1,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,0,0,1,0,1,0,1,1,0,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    rabiaQueTropieza: { soloPorCara: true, kick: [1,0,0,0,0,0,0,1,0,1,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,1,0,1,0,0,0,1,0,1,1,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    rabiaQueAplasta: { soloPorCara: true, kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    // Indus-jungle (2026-11-01, el usuario: «me gustaba cuando era más industrial que jungle»; antes solo en lo alto, 10-29):
    // ES su groove, con dos hermanas por canción. A 165 el break de jungle corre; aquí la máquina PISA a medio tiempo — bombo en el 1 y el
    // arrastre antes del 3, una caja de chapa sola en el 3, charles a corcheas como una prensa. El sub de jungle ya
    // va a medio tiempo: bombo y sub se juntan y el drop cae como un martillo en vez de rodar.
    pisadaIndustrial: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], clap: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], soloPorCara: true },
    prensaIndustrial: { soloPorCara: true, hermanaDe: 'pisadaIndustrial', kick: [1,0,0,1,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], clap: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0] },
    engranajeIndustrial: { soloPorCara: true, hermanaDe: 'pisadaIndustrial', kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0], hihat: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0], clap: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0] },
    // Electro-rage (2026-10-30, dnb con guitarras / electro-rock británico): el 2-step del drum and bass a 174 —bombo en el 1 y en la «y»
    // del 3, caja seca en 2 y 4— que deja huecos para que el riff de guitarra y la máquina encajen.
    dosPasosConRiff: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      soloPorCara: true
    },
    // Su estribillo: el bombo se dobla en la «a» del 2 y la caja rueda (fantasmas en 7, 9 y 15) — el «roll» del drop.
    dosPasosConRiffAlto: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      soloPorCara: true
    }
  },
  breakbeat: {
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      hihat: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1]
    },
    variantB: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0],
      hihat: [1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // El esqueleto del Amen: bombo en 1 y en la "y" del 3, caja en 2 y 4.
    // Es el break más sampleado de la historia por algo.
    amenClasico: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Caja con golpes fantasma entre los backbeats: el groove no está en
    // los golpes fuertes, está en los débiles.
    breakDeFunk: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // Bombo doble al principio y caja adelantada: más nervioso y más agudo
    // que el Amen, el break de los temas rápidos.
    thinkBreak: {
      kick: [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]
    },
    // El break se parte por la mitad y la segunda mitad va a doble tiempo:
    // un compás que se acelera solo.
    rotoDoble: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1]
    }
  },
  // CINEMATIC (2026-09-25, la cara de orquesta de cine sobre trip-hop): el género no tenía variantes; su
  // batería es el pulso escaso de tráiler. Esta la pide UNA cara (orquesta-y-beat-lento) y por eso va
  // `soloPorCara`: las demás caras de cinematic siguen sin trip-hop debajo.
  // Trip-hop lento: bombo en el 1 y arrastrado antes del 3, caja seca y pesada en 2 y 4, charles
  // a corcheas con huecos; sin palmada. Es el beat de Bristol bajo la orquesta, no una batería de rock.
  cinematic: {
    tripHopLento: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 1],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      soloPorCara: true
    }
  },
  // BALKANBEATS (2026-09-03): esqueletos de BREAK para la fanfarria — las caras los piden
  // por `drumVariant`. Four-on-the-floor con caja doblada (balkan de club alemán), break 2-step con
  // el chasquido del cocek (balkan de club neoyorquino), 2/4 punk (gypsy punk) y half-time dub.
  balkanbeats: {
    discoPartizani: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    cocekBreak: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0]
    },
    punkBalkan: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    dubCocek: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    }
  },
  // VARIEDAD DE BASE (2026-09-03, eval:variety: 17 géneros con BASE-REPETIDA 1/8): estos
  // seis no tenían variantes, así que ocho canciones seguidas compartían esqueleto. Cada
  // variante es un groove reconocible del género, no una permutación.
  afrobeats: {
    amapiano:  { kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
    highlife:  { kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
    afroswing: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1] },
    // AMAPIANO DE SU CARTA (2026-11-13, juez de caras: pide «kick 4/4 blando + shaker 16 + charles abierto a contratiempo»
    // y la cara tocaba el sorteo del género — 0 % de compases). Shaker a semicorcheas en el charles; la apertura del
    // contratiempo la pone accentSteps de afrobeats. Solo la cara.
    amapianoCuatro: { soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
    // AFRO HOUSE (2026-11-07, censo con su carta): la cara no declaraba esqueleto y caía en el sorteo del género
    // (afroswing: bombo en 0 y 10) — 0 % de compases con el four-on-the-floor que lo hace house. Su carta: bombo
    // {0,4,8,12} y charles abierto a contratiempo {2,6,10,14} (la apertura la pone accentSteps de afrobeats).
    // `soloPorCara`: el 4/4 no entra al sorteo de afroswing, amapiano o alte, que no lo llevan.
    afroHouse: { soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
    // Su hermana: el mismo cuatro, el charles que corre una semicorchea antes de abrir y la palmada solo en el 4,
    // como un DJ que cambia de disco sin salir del idioma.
    afroHouseCorrido: { soloPorCara: true, hermanaDe: 'afroHouse',
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
  },
  asiandub: {
    // EL CHAAL DEL DHOL (2026-11-16, juez de caras: la carta de bhangra-dub pide «golpe grave en el tiempo y agudo en la
    // última corchea del tresillo» y la cara caía por sorteo en el one-drop o el medio tiempo de tabla: 0 % de compases
    // con el grave en los cuatro tiempos). El parche grave (bombo) en cada tiempo y el agudo (caja) en la última
    // semicorchea de cada uno, que el swing de la cara (0,40) retrasa hacia el tresillo: el «dha… ga-dha» del bhangra.
    chaalDhol: { soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    steppersDub:  { kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
    // EL MAQSUM DE LA DARBUKA (2026-12-05, juez de caras: la carta de bazar pide «dum-tek-·-tek-dum-·-tek-·» y la cara caía
    // por sorteo en el one drop, con el grave solo en el 3). En corcheas: el dum (bombo) en el 1 y el 3, el tek (caja)
    // en la segunda, la cuarta y la séptima. `soloPorCara`: es el ritmo de Oriente Medio, no el del resto del género.
    maqsumDarbuka: { soloPorCara: true,
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
    halftimeTabla: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0] },
    dubOneDrop:   { kick: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
    // TABLA Y BREAK A 165 (2026-11-08, el usuario: «asian dub está super bien, pero que algunas canciones salgan más
    // cañeras: es muy lasai»; su carta: el drum and bass con tabla va a 160-175). La cara tabla-jungle: el break troceado
    // (bombo en el 1, el «y» del 1 y el 3½; caja en 2 y 4 con sus golpes de rebote) sobre la percusión de tabla del
    // género. `soloPorCara`: a 92-115 este break sería un big beat cojo; solo lo pide su cara.
    tablaJungle: { soloPorCara: true,
      kick:  [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    // Su hermana, el rodillo: dos pasos limpios (bombo 1 y 3½, caja 2 y 4) y la tabla corriendo en semicorcheas
    // con un hueco por tiempo, que es lo que hace rodar el break cuando el sub ocupa el grave.
    tablaJungleRodillo: { soloPorCara: true, hermanaDe: 'tablaJungle',
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0] },
  },
  jungle: {
    amenChop:      { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    thinkBreak:    { kick: [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
    halfstepJungle: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    // LAS DE SU CARTA (2026-11-12, juez de caras: raggajungle y techstep tocaban el break del sorteo). El Amen clásico de la
    // carta (bombo X.X.......XX...., caja ....X..X.X..X..X) y el two-step programado y frío del techstep.
    amenClasico: { soloPorCara: true, kick: [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    dosPasosFrio: { soloPorCara: true, kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    // MÁS BREAKS DONDE ELEGIR (2026-12-26: raggajungle y techstep tocaban el mismo en todas sus canciones). El Amen con la
    // caja del 4 retrasada, el de cajas corridas, el ligero de los atmosféricos, el dos pasos con el bombo que empuja, y
    // el Amen y el frío con otro charles (su bombo y su caja son la carta de raggajungle y techstep: no se mueven). Gramática, no transcripciones.
    amenVolteado: { soloPorCara: true, kick: [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    funkCorrido: { soloPorCara: true, kick: [1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1] },
    amenLigero: { soloPorCara: true, kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
    amenCorrido: { soloPorCara: true, kick: [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
    amenContra: { soloPorCara: true, kick: [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0] },
    dosPasosEmpujado: { soloPorCara: true, kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0] },
    dosPasosContra: { soloPorCara: true, kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
    dosPasosSemicorcheas: { soloPorCara: true, kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  },
  bossanova: {
    bossaClasica: { kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0], snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    sambaLeve:    { kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
    bossaBalada:  { kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
  },
  chillout: {
    triphopLento:   { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    downtempoBrush: { kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
    lounge:       { kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0] },
    // LA BATERÍA QUE CASI NO ESTÁ (2026-11-26, juez de caras: la carta de nocturno-chill pide «muy escasa o ausente», kick
    // y caja ≤2 por compás, y sonaba a negras). Bombo en el 1 y el 3½, un solo golpe de caja a medio compás y el charles a
    // contratiempo: un latido, no un groove. `soloPorCara`: en las demás caras de chillout sería un hueco.
    nocturnoEscaso: { soloPorCara: true, kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
  },
  // LA FLAUTA NATIVA VA SOLA (2026-11-30): comparte la cara `meditativo` con indian y su carta también pide 0 golpes.
  nativeamerican: {
    sinPercusion: { soloPorCara: true,
      kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
  },
  // LA MÚSICA DE CÁMARA NO LLEVA TIMBAL (2026-12-07, juez de caras: classical:camara, «sin batería de kit»; en el clímax
  // entraba el bombo de clásica —el timbal de la orquesta— con 4-6 golpes por compás bajo un trío con piano).
  classical: {
    sinPercusion: { soloPorCara: true,
      kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
  },
  indian: {
    // EL ALAP NO LLEVA TALA (2026-11-30, juez de caras: indian:meditativo con 18 golpes por compás). Solo la impone su cara.
    sinPercusion: { soloPorCara: true,
      kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    keherwa: { kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
    dadra:   { kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], hihat: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0] },
    rupak:   { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
  },
  minimal: {
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      bass: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Minimal de verdad: bombo y nada más. El silencio es el arreglo.
    pulsoDesnudo: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Un solo click a contratiempo contra el bombo. Con tan poco material,
    // mover un elemento un paso ya cambia la canción entera.
    clickSincopado: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // El bombo se salta el primer tiempo del segundo compás implícito: el
    // hueco donde debería estar el golpe es lo que se oye.
    // SOLO POR CARA (11-17): el hueco del bombo es su firma, y las cartas de minimal piden bombo a negras sin huecos.
    huecoEnElUno: { soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
    },
    // Percusión en semicorcheas muy espaciadas, casi granular, sobre el
    // pulso: el detalle sustituye a la potencia.
    granoFino: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]
    }
  },
  gabber: {
    variantA: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    variantB: {
      kick: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Bombo distorsionado en cada corchea, sin nada más: el gabber no es
    // un ritmo con bombo, es un bombo que hace de ritmo.
    bomboContinuo: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // El bombo se corta en seco tres pasos antes del final: el silencio
    // golpea más que otro bombo.
    paradaSeca: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]
    },
    // Semicorcheas solo en el último tiempo: el rodillo que anuncia el
    // cambio, dentro de la propia base.
    rodilloFinal: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // El bombo se salta un paso a mitad de compás: cojea sin dejar de
    // correr, que es lo que distingue al hardcore del gabber recto.
    sincopaHardcore: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // EL GABBER A NEGRAS (2026-11-12, juez de caras: las seis cartas de gabber piden el bombo a negras —X...X...X...X...,
    // 95 % de compases en martillo— y todas las variantes de aquí, y la base, lo llevan a corcheas: a 190 BPM, 380
    // bombos por minuto, una ametralladora de speedcore). Solo las caras que las declaran (variantesDeBateria).
    negras: {
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // El doomcore: el mismo bombo, casi sin charles (carta: hihat ≤4 por compás) y sin rellenos.
    negrasDoom: {
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    }
  },
  drumandbass: {
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1]
    },

    variantB: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // El two-step: bombo en 1, caja en 5 y 13, y nada más. Es el patrón
    // que define el drum and bass moderno por su ESPACIO, no por su densidad.
    twoStep: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Two-step con hats suaves en semicorcheas: el liquid dnb, donde la
    // percusión acompaña en vez de atacar.
    liquido: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // Bombo doble y caja desplazada: el patrón tenso y mecánico del
    // neurofunk, que suena a máquina persiguiéndote.
    neurofunk: {
      kick: [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]
    },
    // El Amen troceado a 170: bombos y cajas alternando por todo el compás,
    // la jungle de los 90.
    amenRoto: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    }
  },
  // === VARIANTES POR CANCIÓN (auditoría 2026-07-02 "las canciones se parecen") ===
  // Antes de esto, los géneros de abajo tenían UN solo patrón kick/snare para toda la
  // vida del género → dos canciones distintas compartían esqueleto rítmico idéntico.
  // Cada variante conserva la SEÑA del género (backbeat de trap/dubstep en 4 y 12, bajo
  // rodante de goa fuera del kick, four-on-floor donde es identidad) y varía lo que un
  // batería/productor variaría entre temas: pickups de kick, fantasmas de caja, densidad
  // y colocación del hihat. Consumidas por canción vía song-drum-variant.js (el pool es
  // base + variantes; los géneros SIN entrada aquí no cambian: verja idiomática natural).
  trance: {
    // A: uplifting espacioso — sin caja hasta el backbeat tardío, hats offbeat puros
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // B: driving — pickup de kick al final de frase, hats en semicorcheas
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // AMPLIACIÓN 2026-07-27 — de pool 3 a pool 7 (ver la nota en techno).
    bajoOffbeat: {
      // LA seña del trance: el bajo en las corcheas a contratiempo, rebotando contra el
      // bombo. Con el bajo tan ocupado, el hat se retira a marcar solo los tiempos.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      bass: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    respiracion: {
      // Para las partes que abren (post-breakdown): el bombo se salta el tercer tiempo y
      // ese hueco es el que deja entrar al pad. Sin caja, todo aire.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    dobleTiempo: {
      // Trance duro: bombo a corcheas en la segunda mitad del compás — el empuje que
      // pide un drop, sin llegar al gabber.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    palmasAnticipadas: {
      // El clap entra un 16avo ANTES del backbeat: adelanta el tiempo y da esa sensación
      // de urgencia de los cierres de frase del trance clásico.
      // …PERO NO ERA UN CIERRE DE FRASE (2026-09-24, comparando con trance real): la variante se
      // aplica al empezar la canción y applyBandDrumPattern nunca reescribe la palmada, así que
      // quedaba anticipada TODA la canción (grabado: pasos 3 y 11 en cada compás) — no urgencia,
      // descuadre. La palmada vuelve al backbeat; la variante conserva su charles.
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    }
  },
  goa: {
    // EL CHARLES ABIERTO A CONTRATIEMPO (2026-12-11, «no suena a goa… más techno goa que goa»; medido en referencias/goa: el agudo va en la «y» de cada tiempo o en semicorcheas parejas, nunca sobre el bombo). Estas variantes no sonaban (el charles lo ponía la sección) y ninguna abría el charles: ahora traen `hihatOpenness` y las caras las piden con `variantesDeBateria`.
    // A: hipnótico — hats solo offbeat, el roll del bajo lleva el empuje
    variantA: {
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // B: full-on — hats 16 completos, cerrados, y la caja en el 2 y el 4
    variantB: {
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hihatOpenness: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // El de más discos: semicorcheas cerradas y el abierto en cada «y».
    abiertoYCerrado: {
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Goa clásico: bombo a negras con el bajo rellenando los 16avos, más
    // denso y menos seco que el psy moderno.
    rodilloGoa: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      bass: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Hat abierto en cada "y" y sin caja: el sonido de las fiestas de
    // playa de los 90, más aire que golpe.
    trance96: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihatOpenness: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Caja marcando cada dos tiempos: el patrón de las subidas largas del
    // goa, donde la tensión la lleva la percusión.
    subidaLarga: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Percusión mínima y asimétrica: no cae dos veces en el mismo sitio
    // dentro del compás, que es lo que hace que hipnotice.
    hipnotico: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0],
      bass: [0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1]
    }
  },
  acid: {
    // A: seco — hats offbeat, el 303 respira
    variantA: {
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      bass: [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0]
    },
    // B: rodante — 303 más denso y hats con acento de open-hat al final
    variantB: {
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
      bass: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Bombo a negras, nada más en los graves: todo el hueco es para que la
    // 303 resbale. En acid, la batería se aparta.
    bomboSeco: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Caja en el backbeat con un golpe extra antes del cierre: el patrón
    // de caja de la 909 que acompaña a la 303 desde 1987.
    cajaDe909: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Bombo sincopado que se cruza con el bajo: cuando los dos se desplazan,
    // el resbalón de la 303 se oye el doble.
    // SOLO POR CARA (11-17, cartas: squelch-hipnotico, deep-acid y acid-trance al 0 % con ella): el acid va a negras.
    sincopaAcida: { soloPorCara: true,
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Hat abierto en todas las corcheas y palma seca: el acid de nave
    // industrial, más sucio y más plano a propósito.
    warehouse: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    }
  },
  edm: {
    // A: festival limpio — solo kick+clap, hats offbeat
    variantA: {
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // B: big-room cargado — pickup al 15 y claps dobles
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Bombo a negras, palma gorda en el backbeat y hat en corcheas: la
    // fórmula de escenario grande.
    festival: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]
    },
    // El bombo abandona las negras en la segunda mitad: el drop deja de ser
    // un muro y se convierte en un gesto.
    // SOLO POR CARA (11-17): el bombo roto es su firma, y las cartas de edm (salvo future-bass) piden bombo a negras.
    dropRoto: { soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // Caja en cada tiempo: el patrón de subida antes del drop, que aquí
    // funciona como base entera de canción.
    buildConstante: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Bombo a negras con anticipación al último 16avo y hat abierto en las
    // "y": el empuje del big room sin llegar a hardstyle.
    bigroom: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // FUTURE BASS (2026-11-08, su carta): medio tiempo a 145-152 — caja y palmada juntas en el 8, bombo en el 1 y
    // en el «y» del 3 (X.........X.....), nunca a negras: con el cuatro en el suelo era house. `soloPorCara`: el
    // medio tiempo no entra al sorteo de las demás caras de edm, que sí son de bombo a negras.
    futureBass: { soloPorCara: true,
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
    // Su hermana: el charles que se desboca en semicorcheas al final del compás,
    // el redoble de hats que el género usa para entrar en la caja siguiente.
    // EL BOMBO SE QUEDA EN SU SITIO (11-18, juez de electrónicos: 22 % de compases con el bombo de la carta, X.........X.....).
    // Adelantado al 7 sonaba en todo lo alto; el redoble que el género usa para entrar en la caja es el del charles.
    futureBassRedoble: { soloPorCara: true, hermanaDe: 'futureBass',
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1] }
  },
  synthwave: {
    // A: nocturno — hats en corcheas completas (motorik 80s)
    variantA: {
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // B: chase scene — kick con pickup y caja gated doblada por clap
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Caja de reverb compuerta en el 2 y el 4, sola y enorme: EL sonido de
    // los 80. Con eso, el hat sobra casi entero.
    cajaEnorme: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Bombo sincopado de caja de ritmos (LinnDrum): no cae en las negras,
    // cae donde caía una máquina de 1984.
    pulsoElectro: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // ITALO-DISCO (2026-11-14, juez de caras: «cuatro al suelo» en el 67 % de compases y «charles abierto a contratiempo»
    // en el 6 %). Ninguna variante de synthwave tenía las dos cosas: bombo en negras y el charles en los contratiempos.
    italoCuatro: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Balada synthwave: bombo espaciado, caja tardía y hats suaves. El
    // tempo no cambia pero la sensación sí.
    nocturnoOchentas: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // BALADA A MEDIO TIEMPO (2026-12-06, juez de caras: synthwave:vhs-ballad; su carta pide la caja con compuerta sola en el
    // tercer tiempo y el bombo escaso, y sonaba un bombo de cuatro golpes). Solo la impone su cara.
    baladaAMedioTiempo: { soloPorCara: true,
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Toms rodando al final del compás (aquí en la caja): el fill ochentero
    // que cierra cada frase, incorporado a la base.
    tomsDeCierre: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0]
    },
    // DOS MÁS A CUATRO AL SUELO (2026-12-25, auditoría de caras: batería 0,00-0,13 entre las canciones de una cara). Siete
    // de las diez cartas piden el bombo a negras, y con eso solo cabían el charles a contratiempo y el de corcheas: una
    // cara que rota necesita más de dos. El charles de semicorcheas con el acento en la negra es la persecución; la
    // caja que se adelanta una semicorchea al uno, el gesto de caja de ritmos que empuja la frase sin soltar el bombo.
    charlesEnSemis: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    cajaQueSeAdelanta: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    }
  },
  deephouse: {
    // A: shaker — hats offbeat con cola al 15 (rodadito)
    variantA: {
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      bass: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0]
    },
    // B: swing profundo — rimshot desplazado y bajo con más aire
    variantB: {
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0],
      bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Deep house clásico: bombo blando a negras, palma suave y hat cerrado
    // en las "y". Nada compite con el acorde.
    bomboRedondo: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Hats en parejas desiguales (fuerte-débil): el swing que separa al deep
    // house del house recto.
    swingSuave: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Percusión sincopada en tresillos implícitos, herencia latina del house
    // de Nueva York.
    congaImaginaria: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // El bombo se salta un tiempo y deja el hueco al pad: para las partes
    // de madrugada, donde el groove se afloja.
    // SOLO POR CARA (11-17): el hueco del bombo es su firma, y las cartas de deephouse piden bombo a negras sin huecos.
    nocturno: { soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    }
  },
  techhouse: {
    // A: groovy percusivo — hats con doble golpe y bajo sincopado distinto
    variantA: {
      hihat: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0],
      bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
    },
    // B: rodante — kick con pickup, claps al contratiempo
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // La fórmula del tech house: bombo a negras, palma en el backbeat y
    // hat abierto en las "y". Todo lo demás sobra.
    bomboYPalma: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // El bajo rebota entre los bombos (la seña del tech house moderno),
    // así que la percusión se retira a lo mínimo.
    bajoRebote: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      bass: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Hats en semicorcheas con un hueco cada cuatro: rueda pero no es plano.
    hatRodado: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Sin caja ni palma: el backbeat lo insinúa la percusión, que es como
    // suenan las pistas de tech house pensadas para mezclar.
    percusivo: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    }
  },
  industrial: {
    // A: martillo — snare con acento extra al 15 (máquina que tropieza a propósito)
    variantA: {
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1]
    },
    // B: prensa — kick con doble golpe mecánico y hats 16 completos
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Golpes pesados en cada tiempo, sin adornos: una prensa de fundición.
    martillo: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Percusión metálica en semicorcheas irregulares: suena a maquinaria
    // que funciona, no a batería que toca.
    cadenaDeMontaje: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      hihat: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // El patrón se rompe en la segunda mitad, como si la máquina fallara.
    // El desajuste es la idea, no un error.
    averia: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Muy pocos golpes y muy separados: lo que llena el compás es la
    // reverb del golpe anterior, no el siguiente golpe.
    ecoDeNave: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]
    },
    // EBM (2026-11-12, juez de caras: la carta pide bombo a negras y caja en 2 y 4, y tocaba el sorteo de la nave).
    ebm: {
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    }
  },
  hardcore: {
    // A: gabber clásico — kick en corcheas, hats con hueco (respiración del kick)
    variantA: {
      hihat: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0]
    },
    // B: terror — kick doblado al final de frase y caja de refuerzo
    variantB: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Bombo en cada corchea y caja en el backbeat: el muro clásico del
    // hardcore de los 90.
    muroDeBombo: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Caja en semicorcheas contra el bombo: dos capas rápidas cruzadas,
    // la sensación de que acelera sin cambiar de tempo.
    rodilloDeCaja: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Media entrada de bombo y media de vacío: el hardcore también respira,
    // y cuando lo hace pega más fuerte al volver.
    corteYSilencio: {
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0]
    },
    // Bombo en semicorcheas: la referencia al doble pedal del metal, de
    // donde el hardcore sacó media identidad.
    doblePedal: {
      kick: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // LOS GROOVES DE LAS CARAS PROPIAS (2026-10-29, medido: las cinco caras sonaban con el `corteYSilencio` de gabber
    // sorteado, X.X.X.X.....X.XX). Las impone su cara; todas sobre el bombo a negras distorsionado.
    // Happy hardcore (Hixxy, Bang!): charles a contratiempo, palmada en 2 y 4 y el redoble de caja que lanza la frase.
    happy: {
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // UK hardcore: más prieto — charles en semicorcheas y caja fantasma bajo la palmada.
    ukHardcore: {
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Makina (Valencia y Cataluña): el charles ABIERTO en cada contratiempo es el bombeo del género.
    makina: {
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Early rave (1991-93, el rave británico de breaks): el break de caja recortado del breakbeat sobre el bombo a negras.
    breakDeRave: {
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Doomcore: el bombo distorsionado solo, casi sin rejilla encima; lo que pesa es el vacío.
    doomcore: {
      soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // EL SEGUNDO Y TERCER GROOVE DE CADA CARA (2026-10-30, auditoría de caras: batería 0,01-0,07 en las cinco, el MISMO
    // dibujo canción tras canción). La cara declara una lista y cada canción toca uno (reroll-song-variation). El bombo a
    // negras distorsionado no se mueve en ninguno: es el género; cambia lo que lo rodea, como cambia de un DJ a otro.
    happyPalmadaDoble: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1], clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0] },  // Happy: la palmada doblada en el 4 y el redoble de caja que remata cada compás (el «drop» del happy).
    happyCorrido: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },  // Happy en corcheas: charles cerrado en cada corchea y palmada sola en 2 y 4, sin redoble: el happy que corre recto.
    ukHardcoreAbierto: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },  // UK hardcore abierto: el charles se abre al contratiempo (el bombeo del trance) y la caja fantasma se va al final.
    ukHardcoreSubida: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 1], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },  // UK hardcore de subida: semicorcheas de caja en la segunda mitad, el redoble que empuja hacia el estribillo.
    makinaCaja: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1], clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },  // Makina con caja: la palmada se queda y una caja seca cierra la frase en el 15, como en la makina de club.
    makinaMaquina: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hihat: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1], clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },  // Makina de semicorcheas: el charles cerrado en semicorcheas sin abrir, más máquina y menos rebote.
    breakDeRaveAmen: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0], hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1], clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },  // Early rave con el break «amen» recortado: la caja en el 2, el 2-y y el 4, con su eco desplazado (12-26: sin la caja en el 4 no era el break de su carta).
    breakDeRavePalmas: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1], hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },  // Early rave de palmas: la palma dobla a la caja del 2 y el 4 (12-26: sola dejaba el break sin caja) sobre el charles abierto, el piano-house del 91.
    doomcoreCadena: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hihat: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },  // Doomcore de cadena: el bombo solo y un arrastre metálico a contratiempo, sin palmada.
    doomcoreGolpe: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0], hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] }  // Doomcore de golpe: una caja industrial suelta en el 3 de cada compás, el martillo que cae tarde.
  },
  dark: {
    // A: sótano — caja a medio tiempo y charles cada tres semicorcheas (12-13: sin el contratiempo disco ni el 2 y 4)
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]
    },
    // B: acecho — caja en el 3 y en la «y» del 4, charles que se anticipa al bombo (12-13)
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // AMPLIACIÓN 2026-07-27: el pool base+A+B se agotaba en tres canciones. Cuatro maneras más del género.
    // Bombo a negras y caja que llega TARDE (un 16avo después del backbeat): el arrastre es lo que suena oscuro.
    arrastrado: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
      hihat: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]
    },
    // Solo bombo y un hat lejano: el vacío como recurso.
    pulsoOscuro: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // Un golpe de caja fuera de sitio y nada alrededor: pesa el doble (12-13: del 4 al 3 y medio).
    golpesAislados: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    // La densidad sube dentro del propio compás: empieza espaciado y acaba en semicorcheas.
    tensionCreciente: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1],
      hihat: [0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // LAS GEMELAS SE SEPARAN POR LA BATERÍA (2026-10-30, auditoría de caras: ritual ↔ vacío y marcha ↔ industrial a 0,08,
    // unidas por timbre, batería, bajo y melodía). Las cuatro sorteaban del mismo pool del género. Ahora cada una pide los
    // suyos (lista en `drumVariant`, uno por canción); `soloPorCara`: tenso y espectral siguen con el sorteo de siempre.
    ritoDeTambores: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] /* 11-12, carta del ritual: sin charles */, clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },  // Rito: el tambor en 3-3-2 (tresillo largo) sobre el pulso, el golpe de palo en el 4 y cascabeles sueltos.
    ritoProcesion: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] /* 11-12, carta del ritual: sin charles */, clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },  // Procesión: dos tambores graves por mitad de compás y la cadena arrastrada en pares, el paso lento del rito.
    marchaMilitar: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1], hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },  // Marcha militar: bombo a negras y la caja de desfile (ta, ta-ta-ta) en cada medio compás; sin charles.
    // 12-13: marcha, prensa y fábrica, sin caja en 2 y 4 ni charles a contratiempo («suena a música alegre»): caja en el 3.
    marchaRedoble: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1] /* 11-21, juez: la carta pide redobles de ≥6 golpes; el de cuatro sonaba a remate, no a caja de desfile */, hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },  // Marcha de redoble: el paso a negras con la caja en el 2 y el redoble de seis que llama al siguiente compás.
    fabrica: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], clap: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1] },  // Fábrica: el 4×4 de máquina con el charles metálico en semicorcheas y el golpe de chapa desplazado al contratiempo.
    prensa: { soloPorCara: true, kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] /* 12-06, juez de caras: la carta pide el martillo a negras exactas (sonaba X...X...X...X.XX en el 95 % de los compases); el golpe doble del final pasa a la chapa */, snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0] /* 11-12, juez: la carta pide la caja rota en 2 y 4 bajo el clang */, hihat: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0] }  // Prensa: el bombo a negras y el golpe de chapa en 2 y 4, que cae doble al final del compás, como una prensa hidráulica.
  },
  dubstep: {
    // El backbeat en 4 y 12 es LA seña half-time: no se toca. Varía la síncopa del kick.
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1]
    },
    variantB: {
      kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // El half-time canónico: bombo en 1, caja en el 9 y NADA en medio. Ese
    // vacío enorme es donde entra el bajo, que es el género entero.
    halfTime: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Caja en el 9 y otra anticipada al final: el "doble golpe" que cierra
    // frase en el dubstep de garaje.
    dobleCaja: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      hihat: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]
    },
    // El bombo se mueve para dejarle sitio al wobble: en dubstep la
    // batería sirve al bajo y no al revés.
    sincopaDeBajo: {
      kick: [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      bass: [0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1]
    },
    // Semicorcheas en el hat sobre el half-time: la única capa rápida
    // encima de una base lentísima, y ese contraste ES el dubstep.
    hatsRapidos: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    }
  },
  trap: {
    // Backbeat 4/12 intocable; varían la síncopa del 808 y dónde ruedan los hats.
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1]
    },
    variantB: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
      hihat: [1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // La caja SOLO en el tercer tiempo (half-time): el trap se reconoce por
    // esa lentitud aparente sobre hats rapidísimos.
    cajaEnElTres: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Hats agrupados de tres en tres contra un compás de cuatro: el
    // cruce que hace que el trap suene nervioso sin ir rápido.
    hatsEnTresillo: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]
    },
    // El 808 encadena golpes cerca del final: la línea de bajo y el bombo
    // son la misma cosa en este género.
    bomboRodante: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1]
    },
    // Casi nada: bombo, caja y cuatro hats. El trap moderno vive del hueco,
    // y llenarlo es el error típico.
    espaciado: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
    }
  },
  hiphop: {
    // A: boom-bap con kick en el "and" distinto
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // B: cabezeo lento — kick más escaso, hats con hueco
    variantB: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // El boom-bap: bombo en 1 y en la "y" del 2, caja seca en 2 y 4. La
    // fórmula de los 90 y todavía la mejor.
    boomBap: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Dos bombos seguidos antes del backbeat: el empujón que hace que la
    // caja caiga con más peso.
    bombosDobles: {
      kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // EL BOMBO QUE SE RETRASA, NO LA CAJA (2026-11-24, juez: jazzy y soul con la caja en el 2 y el 4 en el 29 % de los
    // compases). Ponía la caja un 16avo tarde para el «laid back», pero ese retraso es de milisegundos: un 16avo a 89 BPM son 170 ms, la caja fuera del tiempo. La caja vuelve al 2 y al 4; lo relajado lo dan el bombo, que deja pasar el 3, y el swing del género.
    atrasado: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // LA NUBE (2026-11-24, juez: la carta de hiphop:cloud pide «batería escasa de trap: kick 1-2 por compás, charles en
    // semicorcheas sin rolls agresivos» y el charles salía en corcheas con huecos, mediana 6). Bombo en el 1 y en el «y» del
    // 3, caja en el 2 y el 4 (a 65-72 BPM es el medio tiempo de su carta) y el charles entero en semicorcheas. Solo su cara.
    nubeEnSemis: { soloPorCara: true,
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // Golpes fantasma de caja entre los backbeats: el groove está en los
    // golpes que casi no se oyen.
    fantasmas: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    }
  },
  drill: {
    // La caja desplazada a 6/12 es LA seña drill: fija. Varía el patrón de kick/hats.
    variantA: {
      kick: [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1]
    },
    variantB: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
      hihat: [0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // El 808 deslizante del drill: golpes graves separados que se unen con
    // glissando. La batería solo marca los extremos.
    deslizante: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1]
    },
    // La caja entra en el 11 en vez del 9: ese retraso es la firma rítmica
    // del drill de UK frente al trap de Atlanta.
    cajaTardia: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1]
    },
    // Bombo sincopado que nunca cae en el tiempo fuerte salvo el primero:
    // la base se tambalea a propósito.
    sincopaUK: {
      kick: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Lo mínimo: un bombo, una caja y hats espaciados. Para las partes
    // donde manda la voz o el sample.
    oscuroLento: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    }
  },
  lofi: {
    // A: cassette — kick más perezoso, hats en corcheas con huecos
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0]
    },
    // B: estudio — boom-bap suave con fantasma de caja
    variantB: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Bombo y caja ligeramente fuera de la rejilla: el lofi suena a humano
    // porque NO cuadra, y cuadrarlo lo mata.
    // …PERO «LIGERAMENTE» NO ES UNA SEMICORCHEA (2026-10-29, medido en jazzhop, la cara que lo pide): con la caja en los
    // pasos 5 y 13 caía ~185 ms tarde a 81 BPM — no detrás del tiempo, en otro tiempo. El arrastre del boom bap de Detroit son 20-40 ms y
    // aquí lo pone el swing de la cara (0,40); la caja vuelve al 2 y al 4 y el fantasma del final empuja la vuelta.
    arrastrado: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Percusión continua y suave en semicorcheas, como escobillas de jazz:
    // el colchón sobre el que el lofi pone el piano.
    escobillas: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // Dos bombos, dos cajas, cuatro hats. Cuando el ambiente lo pone el
    // ruido de vinilo, la batería no tiene que hacer nada más.
    simpleYVago: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
    },
    // El bombo se mueve por el compás sin fijarse a los tiempos: la
    // sensación de sample recortado a mano.
    bomboSuelto: {
      kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0]
    }
  },
  // RAGGAMUFFIN. Los riddims del dancehall digital son PIEZAS CONCRETAS, no estilos
  // vagos: cada uno se reconoce al instante y se ha reutilizado en cientos de temas.
  // El pool era 1 (siempre el mismo patrón) y el género puntuaba 27/100.
  raggamuffin: {
    // EL SIGLO XXI (2026-09-02): dos esqueletos que las caras modernas piden por `drumVariant`.
    // Half-time de dancehall-trap: bombo en el 1 y el 'y' del 3, caja SOLO en el 3, hats
    // en corcheas con el redoble de semicorcheas antes del 3 (dancehall-trap).
    trapHalftime: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1]
    },
    // Rebote afro-dancehall: bombo 3+3+2, caja en el 2 y el 4, hats al contratiempo.
    afroBounce: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    slengTeng: {
      // El riddim de 1985 que inventó el dancehall digital, hecho con una
      // Casiotone. Kick en 1 y 3, caja seca en el 3, hats a corcheas sin adornos.
      kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0]
    },
    diwali: {
      // Diwali (2002): su gracia es el patrón de PALMAS sincopado, que no cae donde el
      // oído espera. Es de los riddims más imitados del dancehall moderno.
      kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0], hihat: [1,0,0,1,0,1,0,0,1,0,0,1,0,1,0,0]
    },
    bamBam: {
      // Bam Bam: más rodado, con el bombo doblando antes del backbeat.
      kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,1]
    },
    steppersDigital: {
      // Steppers pasado por la caja de ritmos: bombo en los cuatro tiempos, que es lo
      // que separa al ragga militante del one drop clásico.
      kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0]
    },
    rockersRagga: {
      // Con el hat abierto a contratiempo: hereda el skank del reggae pero con la
      // percusión digital encima.
      kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1]
    },
    minimalDub: {
      // Casi nada: el hueco es el arreglo, y es donde entra la voz.
      kick: [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0]
    }
  },
  reggae: {
    variantA: {
      kick: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    variantB: {
      kick: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // One drop: el primer tiempo está VACÍO y todo el peso cae en el tercero.
    // Es la esencia del reggae y lo que más lo diferencia de todo lo demás.
    oneDrop: {
      kick: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Steppers: bombo en los cuatro tiempos, el reggae que empuja. El
    // opuesto exacto del one drop.
    steppers: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Rockers: bombo en 1 y 3 con la caja en el 3, a medio camino entre
    // el one drop y el steppers.
    rockers: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Golpe de aro en el tercer tiempo con hats a corcheas: el sonido seco
    // del rocksteady, más ligero que la caja plena.
    rimShot: {
      kick: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]
    }
  },
  ska: {
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0]
    },
    variantB: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Ska jamaicano de los 60: bombo a negras y caja en el backbeat, con
    // el hat marcando las corcheas para el skank.
    traditional: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Two-tone inglés: más rápido y más rockero, el bombo dobla antes del
    // backbeat.
    twoTone: {
      kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // La caja marca las cuatro: el ska de sección de vientos, donde la
    // batería sostiene y no adorna.
    caminante: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Rodillo de caja en el último tiempo: el ska cierra cada frase con un
    // fill, y aquí va incorporado a la base.
    cierreDeFrase: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0]
    }
  },
  jazz: {
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1]
    },
    // SOLO POR CARA (11-17): bombo en 2 y 4 y caja a contratiempo, no es un swing; queda para quien la nombre.
    variantB: { soloPorCara: true,
      kick: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // El patrón de ride del swing (negra, dos corcheas con tresillo) con el
    // hat cerrando en 2 y 4. El bombo apenas se oye: es "feathering".
    swingRide: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      hihat: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1]
    },
    // Escobillas: la caja hace un colchón continuo en vez de golpes. Para
    // baladas y para todo lo que no sea un solo rápido.
    escobillas: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      hihat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    // Bebop: la caja suelta acentos impredecibles ("dropping bombs") contra
    // el ride constante. La sorpresa es el estilo.
    bebop: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0],
      hihat: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1]
    },
    // Muy poco y muy espaciado: en una balada de jazz la batería marca el
    // tiempo y desaparece.
    // SOLO POR CARA (11-17): desde que el sorteo de banda suena, esta solo vale para la cara que la nombra. (balada de jazz)
    // La bossa de la cara jazz:bossa (11-17, su carta): bombo 1, y-de-2, 3, y-de-4 y el cross-stick en la clave de bossa de
    // DOS compases (c1 0,6,12 · c2 4,10). `snareDelSegundoCompas`: la caja del segundo compás de cada par (band-composer, conLaCajaDelSegundoCompas).
    bossaEnClave: { soloPorCara: true,
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      snareDelSegundoCompas: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    balada: { soloPorCara: true,
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
    }
  },
  salsa: {
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    variantB: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Clave son 2-3: dos golpes en el primer compás y tres en el segundo.
    // TODA la salsa se organiza alrededor de esta figura.
    clave23: {
      kick: [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Clave son 3-2: la misma figura del revés. Cambiar de dirección la
    // clave cambia la canción entera, no es un detalle.
    clave32: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Cáscara: el patrón que se toca en el lateral del timbal durante los
    // cantos, más ligero que el mambo.
    cascara: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0]
    },
    // Mambo: la sección más densa, con campana marcando y todo el mundo
    // tocando. Es el clímax del arreglo.
    mambo: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    }
  },
  latin: {
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0]
    },
    variantB: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Patrón de bossa nova: el bombo hace el "dos-tres" suave y la caja va
    // al aro. Nada suena fuerte, todo suena colocado.
    bossa: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Cumbia: el acento en el cuarto 16avo de cada tiempo, ese "empujón"
    // que hace que la gente se mueva de lado.
    cumbia: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Guaguancó: rumba de cajón, con la percusión conversando entre golpes
    // en vez de marcar una rejilla.
    guaguanco: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]
    },
    // Merengue: rápido, plano y en dos, con la güira en semicorcheas
    // constantes.
    merengue: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    }
  },
  soul: {
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    variantB: {
      kick: [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Caja enorme en 2 y 4 y nada más: en el soul el backbeat es sagrado y
    // todo lo demás le hace sitio.
    backbeatGordo: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Motown: caja en TODOS los tiempos (el "four on the snare" de los
    // estudios Hitsville), que es por lo que aquellos discos empujan tanto.
    motown: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    // Bombo sincopado con fantasmas en la caja: el soul que ya mira al
    // funk, donde el hueco vale tanto como el golpe.
    funkySoul: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Balada: bombo y caja muy separados, con el hat marcando corcheas
    // suaves. Deja todo el sitio a la voz.
    // SOLO POR CARA (11-17): desde que el sorteo de banda suena, esta solo vale para la cara que la nombra. (caja solo en el 4)
    baladaLenta: { soloPorCara: true,
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    }
  },
  pop: {
    // A: dance-pop — four-on-floor con claps
    variantA: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // B: pop-rock — kick sincopado con backbeat clásico
    variantB: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // AMPLIACIÓN 2026-07-27 (ver la nota en techno): el pool era base+A+B = 3 y se
    // agotaba en tres canciones. Estas cuatro son maneras idiomáticas del género, no ruido.
    // Lo más pop que existe: bombo en 1 y 3, caja en 2 y 4, hat en
    // corcheas. Funciona desde hace cincuenta años.
    cuatroPorCuatro: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    },
    // Bombo a negras con palma: el pop que mira a la pista, el dance-pop de los 2020
    // para atrás.
    // SOLO POR CARA (11-17): desde que el sorteo de banda suena, esta solo vale para la cara que la nombra. (palma sin caja: el pop de pista)
    dancePop: { soloPorCara: true,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    // Espaciado y con aire: para los versos y las baladas, donde la
    // batería solo tiene que no molestar.
    // SOLO POR CARA (11-17): desde que el sorteo de banda suena, esta solo vale para la cara que la nombra. (caja solo en el 4)
    baladaPop: { soloPorCara: true,
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
    },
    // Bombo doblado antes del backbeat: el truco de producción que hace
    // que un estribillo pop "empuje" más que el verso.
    bomboDoble: {
      kick: [1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    }
  }
};

// ESQUELETOS PRESTADOS ENTRE GÉNEROS (2026-09-25). Algunas caras piden una batería que es idioma de
// OTRO género y vive allí: en fusión, cine-breaks el Amen, electro-funk el break de funk e
// indus-jungle el roto doble (de breakbeat); en world, la andina y la atlántica el pandero y la
// marimba ritual los atabales (de medieval). El reroll solo impone la `drumVariant` de una cara si
// está en la tabla de SU género — si no, calla y suena la sorteada, y así sonaron estas seis. Se
// prestan por REFERENCIA —los mismos arrays, una sola definición en su género— y marcadas
// `soloPorCara`: las impone la cara que las pide, pero no entran en el sorteo por canción del
// género que las recibe (una canción de world sin cara de pandero no debe caer en él).
// check:drumvariants avisa si una cara vuelve a pedir algo que su género no tiene.
const ESQUELETOS_PRESTADOS = [
  // El Amen de cine-breaks, del jungle (2026-11-20, juez de caras: su carta pide la caja en 4,7,9,12,15 —el break entero—
  // y el de breakbeat es el esqueleto de tres golpes, ....X......XX...: 0 % de compases). breakbeat conserva el suyo.
  { a: 'fusion', de: 'jungle', variantes: ['amenClasico'] },
  { a: 'fusion', de: 'breakbeat', variantes: ['breakDeFunk', 'rotoDoble'] },
  { a: 'world', de: 'medieval', variantes: ['panderoSimple', 'panderoDoble', 'atabales'] },
];
for (const prestamo of ESQUELETOS_PRESTADOS) {
  GENRE_PATTERN_VARIATIONS[prestamo.a] = GENRE_PATTERN_VARIATIONS[prestamo.a] || {};
  for (const variante of prestamo.variantes) {
    GENRE_PATTERN_VARIATIONS[prestamo.a][variante] = { ...GENRE_PATTERN_VARIATIONS[prestamo.de][variante], soloPorCara: true };
  }
}

// Patrones de bateria caracteristicos por genero (probabilidades para cada step 1-16)
const AUTO_COMPOSER_GENRE_PATTERNS = {
  // ── DOS GÉNEROS QUE CAÍAN AL BEAT GENÉRICO (2026-08-14, barrido "resto de géneros") ──
  // Sin fila aquí, getPatternsForSection cae a `mixed` = four-on-the-floor de pop con
  // charles esquelético. Es el mismo fallo que gypsyswing tenía en julio: un género que
  // DECLARA una cosa ("breakbeat con swing gitano, bailable", 120-140 BPM) y toca otra.
  // Del catálogo, los únicos dos que quedaban sin beat propio NI alternativa: celtic,
  // medieval y nativeamerican tienen percusión tradicional (bodhrán/tambor de marco, ver
  // celtic-percussion.js) que sustituye al kit; los de banda la reciben de BandComposer;
  // sueno/orbita/palimpsesto son atmósfera sin percusión por diseño; y balkan queda FUERA
  // a propósito: su tapan vive en compases impares (7/8, 9/8) y una rejilla de 16 pasos en
  // 4/4 pelearía con el director de compás — ese pide su propio hilo.
  //
  // BALKANBEATS: el čoček de club — bombo sincopado (1, la "y" del 2, el 3, y el empujón
  // antes del 4), backbeat con fantasma en la "y" del 3, charles corrido con remates de
  // semicorchea y palma reforzando el 4. Es lo que hace el balkan de club, no un house.
  balkanbeats: {
    kick:  [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0],
    clap:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass:  [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0]
  },
  // CHILLOUT: downtempo de verdad — bombo escaso (1 y la "y" del 3), backbeat suave y
  // charles a contratiempo (el aire ES el género). Antes tocaba el four-on-the-floor de
  // `mixed`, que es justo lo contrario de chill.
  chillout: {
    kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
  },
  // GYPSYSWING: two-beat de swing — bombo en 1 y 3, caja escobillada en el backbeat,
  // charles corrido (el shuffle lo pone el timing por género). Sin esta base caía a
  // 'mixed' (four-on-the-floor pop) al fusionar variantes (auditoría 07-17).
  gypsyswing: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
  },
  industrial: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0]
  },
  // DISCO (2026-10-29, el último fantasma del catálogo): sin esta fila caía al beat genérico y cada cara sonaba con un
  // bombo roto (X.X.XX..X...X...) que no es disco. El de verdad: four-on-the-floor TOCADO (la orquesta de Filadelfia), caja en
  // 2 y 4 — en disco la caja suena, no solo la palmada del house —, charles en corcheas que ABRE en cada «y» (el
  // tss del contratiempo lo abre HIHAT_GENRE_PROFILES.disco) y bajo en corcheas para el raíz↔octava.
  disco: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
  },
  house: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0.5, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    // CHARLES EN LOS OCHO OCTAVOS (r261). Antes solo sonaba en los contratiempos (2,6,10,14):
    // idiomático pero ESQUELÉTICO — auditGenreQuality medía densidad 0.20 contra el 0.30-0.65
    // que espera la clase house, y era el género central de la electrónica el que iba corto.
    // El "tss-tss" del house lleva el charles en TODOS los octavos y ABRE en el contratiempo;
    // esa apertura ya la pone HIHAT_GENRE_PROFILES.house (offbeatOpenness 0.5, accentSteps
    // [2,6,10,14]) — una capa que estaba lista y a la que el patrón base no le daba golpes
    // que abrir. Ahora suenan los ocho y el perfil hace el resto.
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  techno: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0.35],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1]
  },
  edm: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
  },
  hardtechno: {
    // Hardtechno: kick potente 4/4, hihat agresivo constante, bass pesado distorsionado
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
    hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
  },
  psytrance: {
    // Psytrance: kick 4/4 potente, bass rolling caracteristico, hihat offbeat
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
  },
  breakbeat: {
    // Breakbeat: kick sincopado, snare en lugares inesperados, groove roto
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0]
  },
  minimal: {
    // Minimal techno: espacioso, menos es mas, groove hipnotico
    kick: [1, 0, 0, 0, 0.85, 0, 0, 0, 1, 0, 0, 0, 0.85, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0]
  },
  techhouse: {
    // Tech House: groove house con elementos techno, groovy
    // BAJO REBOTÓN (2026-08-30): el bajo iba con el bombo (1, 5, 9, 13) igual que el
    // house y el deep; ahora rebota EN MEDIO de los bombos (3, 7, 11, 15), que es la
    // seña del género y lo que abre hueco al kick a negras.
    kick: [1, 0, 0, 0, 1, 0, 0, 0.5, 1, 0, 0, 0, 1, 0, 0.4, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0]
  },
  deephouse: {
    // Deep House: groove suave, espacioso, soulful
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.45, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0]
  },
  acid: {
    // Acid Techno: 303 rolling bass, hipnotico, repetitivo
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0]
  },
  gabber: {
    // Gabber: kick distorsionado brutal, hihat rapido, agresivo
    kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
  },
  trance: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
  },
  drumandbass: {
    // DnB: patron tipo Amen break con kick sincopado potente y snare en 2 y 4
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
    hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]
  },
  dnb: {
    // Alias directo de drumandbass: evita caer a patrones genericos si el usuario
    // selecciona "dnb" desde una receta, prompt o control externo.
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
    hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]
  },
  jungle: {
    // JUNGLE (feedback "no suena a jungle"): SIN patrón propio caía a genérico. Amen break
    // TROCEADO (más chop y ghost snares que dnb) con el SUB caminando a MEDIO TIEMPO (el peso
    // grave del jungle, no un bombo en cada pulso). ~160-170 BPM = la esencia del ragga jungle.
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
    hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
  },
  asiandub: {
    // ASIANDUB: el break troceado del jungle (amen) pero DUB — hi-hat más aireado (deja hueco al
    // eco/reverb) y sub a medio tiempo. Antes caía a 'mixed' = bombo four-on-floor de house (no dub).
    // El bajo va alineado al dub de apply-bass (golpes espaciados 1/7/13/16, peso jamaicano).
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
    hihat: [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1]
  },
  flamenco: {
    // FLAMENCO — COMPÁS DE 12 (soleá/bulería/alegrías). Igual que el aksak balcánico (balkan-idiom
    // mapea 9/8 2+2+2+3 sobre la rejilla de 16), aquí el compás de 12 se mapea como su ESQUELETO DE
    // ACENTOS: la agrupación 3+3+2+2+2 con los golpes fuertes en los tiempos 12-3-6-8-10 (la seña
    // rítmica del flamenco). El compás ocupa los 12 primeros pasos (1 paso = 1 tiempo) y los pasos
    // 13-15 son el REMATE/llamada (ráfaga de palmas hacia el "1"). Timbre = cajón/palmas (kick=golpe
    // grave, snare=slap de la tapa, clap=PALMAS), SIN hi-hat (el flamenco no lo tiene). El motor
    // corre a 16 pasos/compás (4/4) — un secuenciador de 12 pasos real sería un cambio de arquitectura.
    //         tiempo:  1        3           6        8        10       12  (remate)
    //         paso:    0  1  2  3  4  5  6  7  8  9  10 11 12 13 14 15
    kick:  [1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],   // golpe grave: tiempos 1,6,10
    snare: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],   // slap tapa: tiempos 3,8,12
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    clap:  [1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1],   // PALMAS: los 6 acentos del compás + remate 13-15
    bass:  [1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]    // sigue el golpe del cajón
  },
  // trap HALF-TIME canónico (auditoría 07-16): caja/clap SOLO en el 3 (step 8) — el
  // backbeat 4/12 vive en las VARIANTES (la rotación ofrece ambos sabores). El kick
  // deja el 8 libre para la caja (0 + síncopa 11). PENDIENTE OÍR.
  trap: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    hihat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0]
  },
  // dubstep HALF-TIME canónico (auditoría 07-16): caja SOLO en el 3 (step 8), el peso
  // Dubstep de Croydon — el backbeat 4/12 vive en las VARIANTES. Kick 0 + fantasma 10.
  // PENDIENTE OÍR.
  dubstep: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    hihat: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    bass: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  lofi: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  ambient: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  },
  // COUNTRY (2026-09-07, oído: "la percusión no tiene nada que ver"): no tenía fila y caía a
  // `mixed`, que lleva PALMAS. El country se toca a dos: bombo en 1 y 3, caja en 2 y 4, charles
  // a corcheas, cero palmas, y el bajo alternando raíz y quinta en 1 y 3 (el boom del boom-chick).
  country: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    // Tren: el chugga-chugga de la caja a corcheas con el acento en 2 y 4 (la escobilla o el
    // aro); el bombo sigue a dos. La cara rápida del género (honky-tonk, bluegrass eléctrico).
    variantA: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0],
      hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
    },
    // Balada de carretera: bombo en 1 y en el "y" de 3, caja en 2 y 4, charles a corcheas.
    variantB: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
    }
  },
  rock: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0]
  },
  // HARDROCK (2026-10-29, medido con las caras nuevas): sin fila caía a `mixed`, que lleva PALMADA en 2 y 4 — en 42 de 64
  // compases sonaba una palmada «layered» sobre la caja de una banda de hard rock. Backbeat de estadio, sin palmas.
  hardrock: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
  },
  punk: {
    // Punk: kick rapido en 8ths, snare potente en 2 y 4, hi-hats constantes
    kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
  },
  metal: {
    // Metal: double bass agresivo, snare en 2 y 4, hi-hats constantes rapidos
    kick: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1]
  },
  reggae: {
    // Reggae "one drop": kick y snare juntos en beat 3, offbeat hi-hats
    kick: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1]
  },
  raggamuffin: {
    // RIDDIM 3+3+2 — el sello del dancehall digital desde el riddim digital de 1985. Sin esta
    // entrada, raggamuffin caía al patrón `mixed` (un 4x4 genérico) en TODOS los sitios que
    // siembran percusión por tabla: el cambio de género, el mezclador y el respaldo de radio.
    // El riddim vivo lo reescribe reggae-idiom.js compás a compás; esto es la semilla, y tiene
    // que ser del género o los primeros compases tras cada rotación suenan a otra cosa.
    kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    // El bajo del ragga es un ostinato de 1-2 compases con SILENCIOS: las notas que no
    // suenan pesan tanto como las que suenan. Espeja los acentos del tresillo.
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0]
  },
  ska: {
    // Ska: offbeat everything, walking bass, upstroke guitar feel
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    bass: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1]
  },
  // DARK A NEGRAS (2026-12-12): el usuario define dark como «techno oscuro de nave»; el bombo manda en todas sus caras.
  // EL RITMO DEL MIEDO (12-13, «la percusión suena a música alegre»; vista-bateria: charles disco, caja en 2 y 4, palmada de
  // house y swing). Bombo a negras, caja a medio tiempo en el 3, charles cada tres semicorcheas (no cuadra) y sin palmada.
  dark: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    hihat: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
  },
  goa: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],   // en el 2 y el 4 (12-11): iba sincopada (4, 7, 12, 14), de techno y house
    // Bajo RODANTE psy/goa: rellena las 3 semicorcheas ENTRE cada kick (no encima del
    // kick, que sería barro). Con la voz corta (decay 0.38) + sidechain = el "roll" goa.
    bass: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1]
  },
  fusion: {
    // Electro-funk: four-on-the-floor con push, caja en backbeat, hats a contratiempo
    // con dieciseisavos funk, bajo SINCOPADO (el "y de" entre kicks). Con la rejilla
    // viva del bajo (2026-08-25), estos pasos son EXACTAMENTE donde suenan sus notas.
    //
    // EL TERCER PULSO, QUE NO ESTABA (2026-08-28, "hacerlo más bailable en general"). El
    // comentario decía four-on-the-floor desde el principio, pero el patrón era
    // 0-4-7-10-12: el pulso del 3 (paso 8) FALTABA y en su sitio había dos síncopas. Eso
    // es un groove funk roto — vale para menear la cabeza, no para una pista: el cuerpo
    // espera un apoyo en el 3 y encontraba un hueco. Ahora 0-4-8-12 completo, y el push
    // del 7 se queda porque es lo que le da el empuje de funk al tercer pulso en vez de
    // que caiga a plomo (anticipar el golpe fuerte es el gesto del género). Se va el 10,
    // que atropellaba al 12 sin aportar apoyo.
    // Para volver al groove anterior: kick: [1,0,0,0,1,0,0,1,0,0,1,0,1,0,0,0].
    kick: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 1],
    // CLAP CON RELIEVE (2026-08-28): doblaba EXACTAMENTE al snare (los dos en 4 y 12), y
    // dos golpes idénticos en el mismo paso engordan pero también emborronan el backbeat.
    // Ahora el 2 es caja sola —seca, con ataque— y el 4 es caja + clap —gordo, el que
    // manda—: el compás tiene dos backbeats distintos en vez de dos iguales, y eso es lo
    // que hace que se sienta hacia dónde va. Volver: clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0].
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0]
  },
  synthwave: {
    // Synthwave/retrowave: kick 4/4, snare en backbeat, hihat 8avos, BAJO arp motriz de
    // 8avos (la pulsación constante del outrun).
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
  },
  mixed: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
  },
  arabic: {
    // Arabic/Oriental: ritmo maqsum (D T · T D · T ·: Dum 0 y 8, Tak 2, 6 y 12; ver drums-rhythm.js, 2026-10-29)
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
  },
  hardcore: {
    // Hardcore de rave (2026-10-29): bombo a NEGRAS —el de corcheas era el de gabber, cuando hardcore copiaba sus caras—.
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
  },
  // === GÉNEROS AÑADIDOS (adiciones puras) ===
  // funk (sin patron propio) → salsa / latin: clave/tumbao, kick sincopado, hi-hat 16ths
  salsa: {
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    clap: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
  },
  latin: {
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    clap: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
  },
  // funk → soul: backbeat fuerte en 2 y 4, groove con ghost notes
  soul: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0]
  },
  // jazz (sin patron propio) → bossanova: pulso suave, snare cross-stick en clave, ride
  bossanova: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0]
  },
  // INDIAN — TEENTAL (tala de 16 matras), NO maqsum árabe (lo viejo era 3+3+2,
  // ritmo equivocado). Estructura: 4 vibhag × 4; SAM en el 1, KHALI (sin bayan
  // grave) en el 9-12. El bayan (kick=dha/ge grave) marca el sam y los límites de
  // vibhag y CALLA en el khali; el dayan (snare=na/tin agudo) y los dedos (hihat)
  // tejen el theka constante; clap solo en el sam. Proxy de tabla con el kit.
  indian: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], // bayan: sam(1) + vibhag(5,13), khali 9-12 mudo
    snare: [0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0], // dayan na/tin (presente en el khali)
    hihat: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1], // dedos del theka, constante
    clap: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],  // acento del sam
    bass: [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
  },
  // NATIVO AMERICANO — tambor de marco (framedrum) en "latido" de pow-wow: pulso
  // grave y constante en cada tiempo con el DOWNBEAT acentuado (el corazón), una
  // sonaja/rattle (hihat) en corcheas para el shimmer, y un pickup suave antes del
  // 1. El bajo es casi drone (solo el 1). Nada de caja: el marco manda.
  // MEDIEVAL (2026-09-07, revisión de percusión): NO tenía fila base → 'base' del sorteo
  // era el four-on-the-floor de `mixed` con charles y PALMAS (medido: 28 golpes/compás en
  // tuneB, clap 5). La base es el pandero larga-breve (= panderoSimple de las variaciones);
  // las caras de la receta eligen su variante (canto llano sin percusión, danzas rápidas…).
  // La fila de clap a cero es la que dispara "lo que el género no tiene, nadie lo inventa".
  medieval: {
    kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], // golpe grave del pandero en la larga
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], // golpe agudo (tá) en la breve
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // sin charles: no existe en el periodo
    clap:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]  // bordón: raíz a blancas
  },
  nativeamerican: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], // latido grave en cada tiempo
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0], // pickup suave antes del downbeat
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], // sonaja en corcheas (shimmer)
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]  // casi drone
  },
  // CANTAUTOR: cajón discreto y palmas en el contratiempo — la percusión de un
  // directo de guitarra, que marca sin robar el sitio a la voz. Sin hi-hat de metal.
  acustico: {
    kick:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0]
  },
  // ambient → classical / orchestral / newage: casi sin percusión (igual que ambient)
  classical: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
  },
  orchestral: {
    // Timbal: acentos en down-beats (0, 8) + golpes en 4 y 12
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
  },
  newage: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]
  },
  // ingravidez: NUNCA percusión (flota; el espacio lo dan flauta/gaita + drone +
  // reverb). Todos los tracks de batería a cero — sin kick, sin hihat, sin nada.
  ingravidez: {
    kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  },
  // dark → cinematic: pulso lento y amplio, golpes atmosféricos
  cinematic: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    bass: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  // afrobeats (sin patron propio) → world: groove percusivo sincopado
  world: {
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    clap: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
  },
  // Reggaeton: DEMBOW (kick en 1, snare/clap en el "and" 3-3-2) — antes caía a 4/4.
  reggaeton: {
    kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap:  [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    bass:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
  },
  // Hip-hop boom-bap: kick 1 + "and of 2", snare backbeat en 2 y 4.
  hiphop: {
    kick:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  // Drill: kick sincopado, snare desplazado al step 7 (no al 5), hats densos.
  drill: {
    kick:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    clap:  [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bass:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0]
  },
  // Afrobeats: clave propia (antes alias a world). Kick en 3-3-2, percusión sincopada.
  afrobeats: {
    kick:  [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    clap:  [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    bass:  [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
  }
};

const AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS_MULTI = {
  rock: [
    [0, 5, 7, 5, 3, 0, -2, 0],
    [0, 3, 5, 7, 5, 3, 0, 5],
    [0, 7, 5, 3, 0, 3, 5, 0],
    [0, 5, 3, 7, 5, 0, -3, 0],
  ],
  punk: [
    [0, 7, 5, 7, 5, 3, 0, -2],
    [0, 5, 7, 5, 0, 5, 3, 0],
    [0, 3, 5, 7, 5, 0, 3, 5],
    [0, 7, 3, 5, 7, 5, 0, -3],
  ],
  reggae: [
    [0, 7, 5, 7, 9, 7, 5, 0],
    [0, 5, 7, 5, 3, 5, 7, 0],
    [0, 3, 5, 7, 5, 3, 0, 5],
    [0, 7, 9, 7, 5, 3, 5, 0],
  ],
  ska: [
    [0, 5, 9, 7, 5, 3, 0, 3],
    [0, 7, 5, 9, 7, 5, 3, 0],
    [0, 3, 7, 5, 9, 7, 5, 3],
    [0, 5, 7, 9, 5, 3, 0, 5],
  ],
  pop: [
    [0, 4, 7, 5, 4, 2, 0, -2],
    [0, 5, 7, 9, 7, 5, 4, 0],
    [0, 2, 4, 7, 5, 4, 2, 0],
    [0, 7, 5, 4, 2, 4, 5, 0],
  ],
  reggaeton: [
    [0, 3, 5, 3, 0, -2, 0, 3],
    [0, 5, 3, 5, 7, 5, 3, 0],
    [0, 3, 7, 5, 3, 0, 3, 5],
    [0, 5, 7, 5, 3, 5, 3, 0],
  ],
  afrobeats: [
    [0, 4, 7, 5, 4, 0, -2, 0],
    [0, 5, 7, 9, 7, 5, 4, 0],
    [0, 3, 5, 7, 5, 3, 0, 3],
    [0, 7, 5, 4, 5, 7, 5, 0],
  ],
  metal: [
    [0, 3, 5, 7, 5, 3, 0, -3],
    [0, 5, 7, 8, 7, 5, 3, 0],
    [0, 1, 3, 5, 7, 5, 3, 0],
    [0, 7, 5, 3, 1, 3, 5, 0],
  ],
  // SYNTHWAVE (reescrito 2026-08-28, el usuario: "tiene como una melodía genérica que se
  // repite en casi todas las canciones"). Y era cierto en un sentido literal: las cuatro
  // variantes anteriores eran el MISMO gesto —arrancar en la tónica, subir por la tríada,
  // volver a bajar— con las notas movidas, y la cuarta era idéntica a la tercera de techno.
  // Rotar entre cuatro versiones de la misma idea no es variedad.
  // Ahora cada una es un gancho distinto, y los cuatro son del género:
  synthwave: [
    // 1. Cine de sintetizador: el ascenso largo y sostenido que se queda arriba, sin volver a casa.
    [0, 2, 3, 7, 10, 12, 10, 12],
    // 2. Outrun: la nota que insiste antes de caer — machaconería de neón, no arco.
    [0, 0, 3, 0, 0, -2, -5, -2],
    // 3. Terror ochentero: descenso por grados con la 6ª menor, el gesto de amenaza que baja.
    [0, -1, -3, -4, -3, -1, 0, -5],
    // 4. Balada VHS: el salto de sexta al aire y la caída suave, lo más cantable del género.
    [0, 9, 7, 5, 7, 3, 2, 0],
  ],
  drill: [
    [0, 1, 3, 1, 0, -2, 0, 1],
    [0, 3, 1, 3, 5, 3, 1, 0],
    [0, 1, 0, 3, 1, 0, -2, 0],
    [0, 3, 5, 3, 1, 0, 1, 3],
  ],
  techno: [
    [0, 5, 3, 7, 5, 0, 3, 5],
    [0, 7, 5, 3, 5, 7, 5, 0],
    [0, 3, 5, 7, 10, 7, 5, 0],
    [0, 5, 7, 5, 3, 5, 7, 5],
  ],
  house: [
    [0, 3, 5, 7, 5, 3, 0, -2],
    [0, 5, 7, 9, 7, 5, 3, 0],
    [0, 7, 5, 3, 5, 7, 5, 0],
    [0, 3, 7, 5, 3, 0, 3, 5],
  ],
  trance: [
    [0, 5, 7, 12, 7, 5, 3, 0],
    [0, 7, 10, 12, 10, 7, 5, 0],
    [0, 3, 7, 10, 7, 5, 3, 0],
    [0, 5, 10, 7, 5, 7, 10, 5],
  ],
  dnb: [
    [0, 3, 7, 5, 3, 0, -3, 0],
    [0, 5, 7, 5, 3, 5, 3, 0],
    [0, 7, 5, 3, 7, 5, 0, -3],
    [0, 3, 5, 7, 10, 7, 5, 0],
  ],
  dubstep: [
    [0, 5, 7, 5, 0, -3, -5, 0],
    [0, 7, 5, 3, 5, 7, 5, 0],
    [0, 3, 7, 5, 0, 3, 5, 0],
    [0, 5, 3, 7, 5, 3, 0, -5],
  ],
  lofi: [
    [0, 4, 7, 5, 2, 0, -2, 0],
    [0, 5, 7, 5, 4, 2, 0, 2],
    [0, 2, 4, 5, 7, 5, 4, 0],
    [0, 7, 5, 4, 2, 4, 5, 0],
  ],
  jazz: [
    [0, 4, 7, 9, 7, 4, 2, 0],
    [0, 2, 4, 7, 11, 9, 7, 0],
    [0, 5, 7, 9, 11, 9, 7, 5],
    [0, 4, 9, 7, 4, 2, 4, 0],
  ],
  blues: [
    [0, 3, 5, 6, 5, 3, 0, -3],
    [0, 5, 3, 5, 7, 5, 3, 0],
    [0, 3, 6, 5, 3, 0, -3, 0],
    [0, 6, 5, 3, 5, 6, 5, 0],
  ],
  ambient: [
    [0, 5, 7, 12, 7, 5, 0, -5],
    [0, 7, 12, 7, 5, 7, 12, 0],
    [0, 5, 10, 12, 10, 7, 5, 0],
    [0, 12, 10, 7, 5, 7, 10, 0],
  ],
  hiphop: [
    [0, 3, 5, 3, 0, -2, 0, 3],
    [0, 5, 3, 0, 3, 5, 3, 0],
    [0, 3, 7, 5, 3, 0, -3, 0],
    [0, 5, 7, 5, 3, 5, 3, 0],
  ],
  trap: [
    [0, 3, 5, 3, 1, 0, -2, 0],
    [0, 1, 3, 5, 3, 1, 0, 1],
    [0, 5, 3, 1, 3, 5, 3, 0],
    [0, 3, 1, 3, 5, 3, 1, 0],
  ],
  industrial: [
    [0, 1, 3, 1, 0, -3, -1, 0],
    [0, 3, 1, 0, 3, 1, -1, 0],
    [0, -1, 1, 3, 1, 0, -3, 0],
    [0, 1, 0, -1, 3, 1, 0, -1],
    [0, 3, 5, 3, 0, -3, 0, 3],
    [0, -3, 0, 3, 1, 0, -1, 0],
  ],
  hardtechno: [
    [0, 3, 5, 3, 0, -2, 0, 3],
    [0, 5, 3, 5, 7, 5, 3, 0],
    [0, 3, 7, 5, 3, 0, 3, 5],
    [0, 5, 7, 5, 3, 5, 3, 0],
    [0, 7, 5, 3, 5, 7, 5, 3],
  ],
  gabber: [
    [0, 3, 5, 7, 5, 3, 0, -3],
    [0, 7, 5, 3, 5, 7, 5, 0],
    [0, 5, 7, 10, 7, 5, 3, 0],
    [0, 3, 7, 5, 7, 5, 3, 0],
  ],
  psytrance: [
    [0, 5, 7, 10, 7, 5, 3, 0],
    [0, 7, 10, 12, 10, 7, 5, 0],
    [0, 3, 5, 7, 10, 7, 5, 3],
    [0, 10, 7, 5, 7, 10, 7, 5],
    [0, 5, 10, 7, 5, 7, 10, 0],
  ],
  acid: [
    [0, 3, 5, 7, 5, 3, 1, 0],
    [0, 1, 3, 5, 7, 5, 3, 0],
    [0, 5, 3, 1, 3, 5, 7, 5],
    [0, 7, 5, 3, 1, 3, 5, 0],
  ],
  minimal: [
    [0, 3, 0, 3, 0, -2, 0, 3],
    [0, 5, 3, 0, 3, 5, 3, 0],
    [0, 0, 3, 0, 5, 0, 3, 0],
    [0, 3, 5, 3, 0, 3, 0, -2],
  ],
  breakbeat: [
    [0, 5, 3, 7, 5, 3, 0, -2],
    [0, 3, 7, 5, 0, 3, 5, 0],
    [0, 7, 5, 3, 5, 7, 5, 0],
    [0, 5, 7, 5, 3, 0, 3, 5],
  ],
  dark: [
    [0, 1, 3, 1, 0, -2, -3, 0],
    [0, 3, 1, 0, -1, 1, 3, 0],
    [0, -1, 3, 1, 0, 3, 1, -1],
    [0, 1, 0, -1, 3, 1, 0, -2],
    [0, 3, 5, 3, 1, 0, -1, 0],
    [0, -2, 0, 3, 1, 0, 1, 3],
  ],
  goa: [
    [0, 5, 7, 10, 7, 5, 3, 0],
    [0, 7, 10, 12, 10, 7, 5, 0],
    [0, 3, 5, 7, 10, 7, 5, 3],
    [0, 10, 7, 5, 7, 10, 7, 5],
  ],
  // Funk: riff sincopado pentatónico (m3/4/5/b7) con saltos de octava "popcorn".
  funk: [
    [0, 3, 5, 3, 0, -2, 0, 3],
    [0, 0, 3, 5, 7, 5, 3, 0],
    [0, 7, 5, 3, 0, 3, 5, 7],
    [0, 10, 7, 5, 3, 0, 3, 5],
  ],
  // Soul: vocal, 3ª/6ª mayor, frases suaves que reposan en notas guía.
  soul: [
    [0, 4, 5, 7, 5, 4, 2, 0],
    [0, 2, 4, 7, 9, 7, 4, 0],
    [0, 7, 9, 7, 5, 4, 0, -3],
    [0, 4, 7, 4, 2, 0, 2, 4],
  ],
  // Latin: montuno (arpegio sincopado tónica-3ª-5ª que rebota).
  latin: [
    [0, 4, 7, 4, 0, 4, 7, 4],
    [0, 7, 4, 0, -5, 0, 4, 7],
    [0, 3, 7, 3, 0, 3, 7, 3],
    [0, 5, 4, 2, 0, 2, 4, 5],
  ],
  // Salsa: metales con saltos de octava y stabs.
  salsa: [
    [0, 4, 7, 12, 7, 4, 0, 7],
    [0, 7, 12, 7, 4, 0, 4, 7],
    [0, 12, 7, 4, 0, 4, 7, 12],
    [0, 4, 5, 7, 5, 4, 2, 0],
  ],
  // Acústico: hook de VOZ con guitarra — grados conjuntos, cima en la 5ª/6ª y vuelta
  // a reposar; cantable de una respiración, sin la gimnasia de los hooks de banda.
  acustico: [
    [0, 2, 4, 5, 4, 2, 0, -1],
    [0, 4, 5, 7, 5, 4, 2, 0],
    [0, 2, 4, 7, 5, 4, 2, 2],
    [0, -1, 0, 2, 4, 2, 0, 0],
  ],
  // Bossa nova: jazzy suave, maj7/9 con aproximaciones cromáticas.
  bossanova: [
    [0, 4, 7, 11, 9, 7, 4, 2],
    [0, 2, 4, 7, 9, 11, 9, 7],
    [0, -1, 2, 4, 7, 4, 2, 0],
    [0, 4, 9, 7, 4, 2, 0, -1],
  ],
  // Classical: escalar + arpegio de tríada + adorno (nota de paso/bordadura).
  classical: [
    [0, 2, 4, 5, 7, 5, 4, 2],
    [0, 4, 7, 12, 7, 4, 0, -5],
    [0, -1, 0, 2, 4, 2, 0, -3],
    [0, 7, 5, 4, 2, 0, 2, 4],
  ],
  // Orchestral: arpegios de tríada amplios y fanfarria (saltos grandes, octavas).
  orchestral: [
    [0, 4, 7, 12, 7, 4, 0, -5],
    [0, 7, 12, 16, 12, 7, 4, 0],
    [0, 2, 4, 7, 9, 7, 4, 2],
    [0, 12, 7, 4, 7, 12, 7, 4],
  ],
  // Cinematic: tenso/dramático, intervalos suspendidos menores que construyen.
  cinematic: [
    [0, 3, 7, 10, 7, 3, 0, -2],
    [0, 7, 10, 12, 10, 7, 3, 0],
    [0, -3, 0, 3, 7, 3, 0, -5],
    [0, 5, 7, 12, 7, 5, 0, 3],
  ],
  // New age: sereno, 5ªs/octavas abiertas, flotante (pentatónico calmado).
  newage: [
    [0, 5, 7, 9, 7, 5, 0, -3],
    [0, 7, 12, 9, 7, 5, 0, 5],
    [0, 2, 5, 7, 9, 7, 5, 2],
    [0, 9, 7, 5, 7, 9, 12, 7],
  ],
  // World: modal, call-response tipo kalimba/percusión melódica.
  world: [
    [0, 3, 5, 7, 5, 3, 0, 3],
    [0, 5, 3, 0, 5, 7, 5, 3],
    [0, 7, 5, 3, 5, 7, 10, 7],
    [0, 2, 3, 5, 3, 2, 0, -2],
  ],
  mixed: [
    [0, 3, 7, 5, 3, 0, -2, 0],
    [0, 5, 7, 5, 3, 5, 7, 0],
    [0, 7, 5, 3, 0, 3, 5, 0],
    [0, 3, 5, 7, 10, 7, 5, 0],
  ],
};

  // Exports
  window.AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS_MULTI = AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS_MULTI;
  window.AUTO_COMPOSER_GENRE_PATTERNS = AUTO_COMPOSER_GENRE_PATTERNS;
  window.PATTERN_SECTION_MODIFIERS = PATTERN_SECTION_MODIFIERS;
  window.GENRE_PATTERN_VARIATIONS = GENRE_PATTERN_VARIATIONS;
  window.GENRE_FILL_PATTERNS = GENRE_FILL_PATTERNS;
  console.log('[PatternConfigs] Modulo cargado');
})();

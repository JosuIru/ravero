/**
 * Auto Composer Profiles - Refactorizado con herencia de familias
 */
(function() {
  'use strict';

  // ============================================
  // UTILIDAD DE MERGE PROFUNDO
  // ============================================

  function deepMerge(base, override) {
    const result = { ...base };
    for (const key of Object.keys(override)) {
      if (override[key] && typeof override[key] === 'object' && !Array.isArray(override[key])) {
        result[key] = deepMerge(base[key] || {}, override[key]);
      } else {
        result[key] = override[key];
      }
    }
    return result;
  }

  // ============================================
  // PERFILES BASE POR FAMILIA
  // ============================================

  const BASE_PROFILES = {
    // Base electrónica general
    electronic: {
      chaosMin: 0.2, chaosMax: 0.5,
      mutateBase: 0.25, fillBase: 0.25,
      randomTrackBase: 0.2, styleBase: 0.25,
      instrumentBase: 0.5,
      chordModes: ["off", "minor", "sus2"],
      arpRates: ["off", "1/8"],
      octaves: [3, 4],
      intervals: [0, 3, 5, 7, 10],
      density: 0.45,
      reverbMin: 0.12, reverbMax: 0.35,
      instrumentFx: { dirt: 0.25, fold: 0.2, crush: 0.15, ring: 0.12, disperse: 0.2, glide: 0.03, lfoRate: 2.5, lfoDepth: 0.25, spread: 14 }
    },

    // Familia Trance: trance, goa, psytrance
    trance_family: {
      chaosMin: 0.2, chaosMax: 0.52,
      mutateBase: 0.26, fillBase: 0.2,
      randomTrackBase: 0.25, styleBase: 0.28,
      instrumentBase: 0.72,
      presets: ["supersaw", "lead", "flute"],
      chordModes: ["minor", "maj7", "sus2"],
      arpRates: ["1/8", "1/16"],
      octaves: [4, 5],
      roots: [48, 50, 52, 55, 57],
      intervals: [0, 2, 3, 5, 7, 9, 10, 12],
      density: 0.56,
      reverbMin: 0.22, reverbMax: 0.48,
      instrumentFx: { dirt: 0.17, fold: 0.12, crush: 0.07, ring: 0.1, disperse: 0.38, glide: 0.05, lfoRate: 3.0, lfoDepth: 0.35, spread: 24 }
    },

    // Familia Techno: techno, hardtechno, industrial
    techno_family: {
      chaosMin: 0.28, chaosMax: 0.68,
      mutateBase: 0.38, fillBase: 0.34,
      randomTrackBase: 0.28, styleBase: 0.32,
      instrumentBase: 0.5,
      // Lead synth BRILLANTE (antes sub/infernalbass apagaban el lead). El bajo
      // grave lo lleva el synth nativo en su track; esta paleta es para el lead.
      presets: ["supersaw", "lead", "pluck"],
      chordModes: ["off", "minor"],
      arpRates: ["1/8", "1/16", "off"],
      octaves: [3, 4],
      roots: [36, 38, 41, 43, 45],
      intervals: [0, 3, 5, 7, 10],
      density: 0.48,
      reverbMin: 0.06, reverbMax: 0.2,
      instrumentFx: { dirt: 0.4, fold: 0.35, crush: 0.28, ring: 0.22, disperse: 0.1, glide: 0.02, lfoRate: 4.5, lfoDepth: 0.32, spread: 10 }
    },

    // Familia House: house, deephouse, techhouse
    house_family: {
      chaosMin: 0.14, chaosMax: 0.42,
      mutateBase: 0.2, fillBase: 0.28,
      randomTrackBase: 0.15, styleBase: 0.18,
      instrumentBase: 0.52,
      presets: ["organ", "lead", "supersaw", "sub"],
      chordModes: ["minor", "maj7", "off"],
      arpRates: ["off", "1/8"],
      octaves: [3, 4, 5],
      roots: [36, 41, 43, 45, 48],
      intervals: [0, 2, 4, 7, 9, 12],
      density: 0.4,
      reverbMin: 0.14, reverbMax: 0.32,
      instrumentFx: { dirt: 0.16, fold: 0.1, crush: 0.06, ring: 0.08, disperse: 0.28, glide: 0.025, lfoRate: 2.0, lfoDepth: 0.16, spread: 18 }
    },

    // Familia Bass: dnb, dubstep, trap
    bass_family: {
      chaosMin: 0.24, chaosMax: 0.64,
      mutateBase: 0.34, fillBase: 0.28,
      randomTrackBase: 0.3, styleBase: 0.22,
      instrumentBase: 0.56,
      presets: ["sub", "infernalbass", "lead"],
      chordModes: ["off", "minor", "sus2"],
      arpRates: ["off", "1/16"],
      octaves: [2, 3, 4],
      roots: [31, 33, 36, 38, 41],
      intervals: [0, 2, 3, 5, 7, 10],
      density: 0.46,
      reverbMin: 0.08, reverbMax: 0.22,
      instrumentFx: { dirt: 0.38, fold: 0.3, crush: 0.22, ring: 0.16, disperse: 0.1, glide: 0.025, lfoRate: 5.5, lfoDepth: 0.3, spread: 10 }
    },

    // Familia Chill: lofi, ambient, chillout
    chill_family: {
      chaosMin: 0.08, chaosMax: 0.32,
      mutateBase: 0.14, fillBase: 0.08,
      randomTrackBase: 0.1, styleBase: 0.18,
      instrumentBase: 0.62,
      presets: ["darkpad", "pad", "flute", "organ"],
      chordModes: ["maj7", "minor", "sus4", "off"],
      arpRates: ["off", "1/8"],
      octaves: [3, 4, 5],
      roots: [45, 48, 50, 53, 57],
      intervals: [0, 2, 4, 7, 9, 11],
      density: 0.42,
      reverbMin: 0.3, reverbMax: 0.6,
      instrumentFx: { dirt: 0.08, fold: 0.05, crush: 0.1, ring: 0.04, disperse: 0.4, glide: 0.06, lfoRate: 1.2, lfoDepth: 0.12, spread: 24 }
    },

    // Familia Rock/Band - usa power chords para sonido de guitarra
    rock_family: {
      chaosMin: 0.12, chaosMax: 0.28,
      mutateBase: 0.14, fillBase: 0.16,
      randomTrackBase: 0.1, styleBase: 0.16,
      instrumentBase: 0.44,
      // Lead de banda = GUITARRA. Antes incluía "organ"/"lead" → la rotación de
      // instrumento elegía órgano (sonido de rock psicodélico de los 60) o un synth lead genérico
      // en vez de guitarra. Solo guitarra (sample real o su síntesis). reggae/ska
      // mantienen organ en su override (ahí sí es auténtico).
      presets: ["guitar", "guitar-electric-synth"],
      chordModes: ["power", "power5", "minor"],  // Power chords para rock
      arpRates: ["off", "1/8"],
      octaves: [3, 4],
      roots: [40, 43, 45, 47, 50],
      intervals: [0, 3, 5, 7, 10],
      density: 0.44,
      reverbMin: 0.18, reverbMax: 0.4,
      instrumentFx: { dirt: 0.8, fold: 0.12, crush: 0.08, ring: 0.04, disperse: 0.1, glide: 0.02, lfoRate: 1.8, lfoDepth: 0.12, spread: 12 }
    }
  };

  // ============================================
  // PERFILES DE GÉNERO (solo diferencias)
  // ============================================

  const GENRE_OVERRIDES = {
    // ⚠️ El aviso viejo decía que metal/psytrance/minimal/techhouse/deephouse vivían en app.js
    // (assign sobre AUTO_COMPOSER_GENRE_PROFILES, ~línea 8789). Ya NO: tras el desmontaje del
    // monolito app.js no define ninguno (verificado 2026-08-30 con grep). Esta tabla es la fuente.
    // --- Familia Trance ---
    trance: {
      _base: 'trance_family',
      bpmMin: 132, bpmMax: 146,
      // CADENA COMPLETA (2026-07-27): tenía UN solo eje de 10 (eval:timbre). El
      // supersaw de trance es el sonido más ancho del catálogo: disperse 0.62 y spread
      // 48, con reverb larga para que el lead flote. Menos sucio que el EDM — en trance
      // la emoción la lleva la nota sostenida, no la distorsión. lfoRate 2.8 conservado.
      instrumentFx: { dirt: 0.22, fold: 0.18, crush: 0.05, ring: 0.04, disperse: 0.62, glide: 0.03, lfoRate: 2.8, lfoDepth: 0.32, spread: 48 }
    },
    goa: {
      _base: 'trance_family',
      bpmMin: 140, bpmMax: 152,
      chaosMax: 0.56,
      chordModes: ["minor", "sus2", "min7"],
      intervals: [0, 2, 3, 5, 7, 8, 10, 12],
      // TONALIDADES DEL RODANTE (2026-10-20). El bajo psy rueda en Mi1-Re#2 (pedal-armonico + techo del
      // rodante), así que la tónica decide su frecuencia: el pool de trance (Do Re Mi Sol La) lo ponía en
      // 65-73 Hz (Do, Re: sin peso) o en 41 Hz (Mi: el picado a semicorcheas mete bandas laterales por
      // debajo de 36 Hz, medido −17,6 dB frente a −31,6 de una psy en Sol1). Los productores de psy
      // eligen la tonalidad para que el rodante caiga en 43-55 Hz: Fa, Fa#, Sol, Sol#, La.
      // Knob (se lee al cargar; por URL vale): window.GOA_TONALIDAD_DEL_RODANTE = false (el pool de trance).
      ...(window.GOA_TONALIDAD_DEL_RODANTE !== false ? { roots: [53, 54, 55, 56, 57] } : {}),
      // glide 0.12: el resbalón 303 (slide entre notas) es LA firma del lead goa/psy;
      // sin él el acid suena a synth normal (auditoría 07-16). PENDIENTE OÍR.
      instrumentFx: { dirt: 0.2, disperse: 0.4, lfoRate: 3.5, spread: 25, glide: 0.12 }
    },

    // --- Familia Techno ---
    techno: {
      _base: 'techno_family',
      bpmMin: 146, bpmMax: 156,
      instrumentBase: 0.54,
      // Espacio del lead (dirección artística 2026-08-01: "más oscuro, más reverbs"):
      // la base familiar era casi seca (0.06–0.2) y el lead sonaba a organillo pegado
      // a la cara; techno de club vive en una nave — la nota se disuelve en la sala.
      // Solo aquí, no en la base: hardtechno se queda seco y agresivo.
      reverbMin: 0.18, reverbMax: 0.42,
      instrumentFx: { dirt: 0.4, fold: 0.35, crush: 0.28, ring: 0.22, disperse: 0.3, glide: 0.02, lfoRate: 4.5, lfoDepth: 0.32, spread: 10 }
    },
    hardtechno: {
      _base: 'techno_family',
      bpmMin: 150, bpmMax: 165,
      chaosMin: 0.38, chaosMax: 0.82,
      mutateBase: 0.42,
      octaves: [2, 3, 4],
      presets: ["supersaw", "lead", "pluck"],
      density: 0.52,
      // dirt 0.55/fold 0.48/crush 0.42 → 0.35/0.30/0.26 (oído 2026-08-06 "se va saturando,
      // borroso turbio"): estos van al BUS (la SUMA de instrumentos) — cuantas más capas
      // entran hacia el peak, más intermodulación del folder+crusher = el emborronado
      // PROGRESIVO. Mismo precedente que industrial (dirt 0.45→0.24 en dos vueltas de
      // oído, ver ahí). Sigue siendo el más sucio de la familia; ya no es papilla.
      instrumentFx: { dirt: 0.35, fold: 0.30, crush: 0.26, lfoRate: 5.5, spread: 8 }
    },
    industrial: {
      _base: 'techno_family',
      bpmMin: 136, bpmMax: 148,
      presets: ["acid", "supersaw", "distorted", "pluck"],
      chordModes: ["off", "minor", "sus2"],
      // FEEDBACK A OÍDO 07-15 ("el industrial se satura demasiado y se oye mal"): ring 0.38→0.18 —
      // OJO: INSTRUMENT_FX_REDUCTION (0.3) reduce dirt/fold/crush pero NO ring, así que el 0.38 iba
      // ENTERO al bus (ring-mod metálico fuerte = "se oye mal"). dirt 0.45→0.32. Sigue sucio, no roto.
      // 2ª vuelta a oído ("sigue algo saturado"): ring 0.18→0.11, dirt 0.32→0.24.
      instrumentFx: { dirt: 0.24, ring: 0.11, disperse: 0.15, lfoRate: 3.2, spread: 18 }
    },

    // --- Familia House ---
    house: {
      _base: 'house_family',
      bpmMin: 118, bpmMax: 128,
      // TIMBRE PROPIO (2026-07-27): house y edm compartían la cadena de house_family
      // (distancia tímbrica 0.00 en eval:timbre) y solo se distinguían por el BPM.
      // House: cálido y CONTENIDO. Poca anchura y poca reverb — el house suena cerca, en
      // un club pequeño, con un punto de saturación de mesa analógica.
      instrumentFx: { dirt: 0.22, fold: 0.12, crush: 0.06, ring: 0.04, disperse: 0.26, glide: 0.03, lfoRate: 3.2, lfoDepth: 0.2, spread: 24 }
    },
    // edm caía al perfil mixed (sin entrada): big-room sobre base house.
    edm: {
      _base: 'house_family',
      bpmMin: 124, bpmMax: 132,
      chaosMax: 0.5,
      // Todo lo que el house contiene, aquí se abre: supersaw de unísono enorme
      // (disperse 0.58), anchura de estadio y modulación rápida. El mismo bombo a negras,
      // pero sonando en un escenario grande en vez de en un sótano.
      instrumentFx: { dirt: 0.30, fold: 0.24, crush: 0.10, ring: 0.06, disperse: 0.58, glide: 0.02, lfoRate: 5.6, lfoDepth: 0.30, spread: 46 }
    },

    // --- Familia Bass ---
    drumandbass: {
      _base: 'bass_family',
      bpmMin: 160, bpmMax: 178,
      instrumentBase: 0.52,
      // CADENA COMPLETA (2026-07-27): drumandbass y jungle estaban a distancia 0.34 —
      // prácticamente el mismo timbre. El reese son dos ondas desafinadas batiendo
      // entre sí (disperse alto) con mucho fold; seco y moderno, porque a 174 BPM una
      // cola de reverb emborrona todo. Valores curados conservados.
      instrumentFx: { dirt: 0.35, fold: 0.28, crush: 0.12, ring: 0.10, disperse: 0.44, glide: 0.06, lfoRate: 5.2, lfoDepth: 0.34, spread: 20 }
    },
    // jungle caía al perfil `mixed` (auditoría 07-16): presets genéricos (rhodes/pad)
    // y octavas de relleno = "melodías que no son de jungle" pese a tener el break
    // amen y la ragga stab bien. Familia bass (reese/sub, arps 1/16) + octavas graves.
    // PENDIENTE OÍR.
    jungle: {
      _base: 'bass_family',
      bpmMin: 160, bpmMax: 172,
      instrumentBase: 0.52,
      presets: ["reese", "sub", "organ", "lead"],
      octaves: [2, 3, 4],
      // CADENA COMPLETA (2026-07-27): lo que separa al jungle del drum and bass no es
      // el tempo sino la ÉPOCA — jungle se hizo con samplers de 12 bits, así que el
      // CRUSH es su firma (0.22 frente a 0.12 del dnb), con mucho menos unísono y más
      // estrecho. Antes compartían timbre y sonaban al mismo género.
      instrumentFx: { dirt: 0.3, fold: 0.16, crush: 0.22, ring: 0.06, disperse: 0.22, glide: 0.04, lfoRate: 5.0, lfoDepth: 0.22, spread: 16 }
    },
    dubstep: {
      _base: 'bass_family',
      bpmMin: 138, bpmMax: 142, // coincide con src/config/auto-composer.js:491 (antes 136-150, desincronizado)
      chaosMax: 0.72,
      mutateBase: 0.38,
      instrumentBase: 0.62,
      presets: ["infernalbass", "sub", "guitar", "lead"],
      roots: [29, 31, 33, 36, 38],
      intervals: [0, 1, 3, 5, 6, 7, 10],
      density: 0.5,
      instrumentFx: { dirt: 0.55, fold: 0.48, crush: 0.35, ring: 0.28, lfoRate: 6.5, lfoDepth: 0.45, spread: 8 }
    },
    trap: {
      _base: 'bass_family',
      bpmMin: 130, bpmMax: 152,
      chaosMax: 0.58,
      presets: ["infernalbass", "lead", "guitar"],
      chordModes: ["minor", "off", "sus2"],
      octaves: [3, 4],
      roots: [33, 36, 38, 41, 45],
      intervals: [0, 3, 5, 7, 10, 12],
      density: 0.42,
      instrumentFx: { dirt: 0.28, fold: 0.2, crush: 0.15, glide: 0.08, lfoRate: 2.2, spread: 14 }
    },

    // --- Familia Chill ---
    lofi: {
      _base: 'chill_family',
      bpmMin: 72, bpmMax: 96,
      presets: ["organ", "flute", "darkpad", "lead"],
      chordModes: ["maj7", "minor", "dorian", "off"],
      instrumentFx: { crush: 0.25, lfoRate: 1.5, spread: 20 }
    },
    ambient: {
      _base: 'chill_family',
      // Ambient puro = lento (antes 88-118 lo empujaba a downtempo/lofi). El validador
      // auditGenreQuality marcaba este BPM como FAIL: el resto (drums, energía) ya era
      // correcto, solo el tempo desentonaba con la identidad atmosférica.
      bpmMin: 56, bpmMax: 78,
      reverbMin: 0.38, reverbMax: 0.68,
      instrumentFx: { dirt: 0.05, fold: 0.03, crush: 0.02, ring: 0.02, disperse: 0.55, glide: 0.12, lfoRate: 0.8, spread: 30 }
    },
    chillout: {
      _base: 'chill_family',
      bpmMin: 95, bpmMax: 115,
      // TIMBRE PROPIO (2026-07-27): el cuarto que compartía cadena con classical,
      // orchestral y bossanova. A diferencia de los otros tres, chillout SÍ es
      // electrónico (lleva fold y crush), pero todo su movimiento es LENTO — el lfoRate
      // bajo es justo lo que lo hace "chill", y ninguno de los otros tres modula nada.
      instrumentFx: { dirt: 0.12, fold: 0.06, crush: 0.03, ring: 0.02, disperse: 0.44, glide: 0.09, lfoRate: 1.3, lfoDepth: 0.28, spread: 36 }
    },

    // --- Familia Rock ---
    rock: {
      _base: 'rock_family',
      bpmMin: 102, bpmMax: 124,
      instrumentBase: 0.4,
      // CADENA COMPLETA (2026-07-27): tenía solo dirt. Un amplificador de válvulas es
      // MUCHA saturación y casi nada más: no hace ring-mod ni bitcrush, y una guitarra
      // con dos micros no es ancha (spread 18). El dirt 0.8 curado se conserva; lo que
      // se añade es lo que un ampli SÍ hace y lo que deliberadamente NO hace.
      instrumentFx: { dirt: 0.8, fold: 0.14, crush: 0.03, ring: 0.02, disperse: 0.16, glide: 0.02, lfoRate: 4.6, lfoDepth: 0.14, spread: 18 }
    },
    punk: {
      _base: 'rock_family',
      bpmMin: 142, bpmMax: 176,
      chaosMax: 0.36,
      mutateBase: 0.18, fillBase: 0.24,
      presets: ["guitar", "guitar-electric-synth"],
      chordModes: ["power", "power5"],  // Punk = power chords rápidos
      arpRates: ["off", "1/16"],
      density: 0.4,
      instrumentFx: { dirt: 0.9, fold: 0.2, lfoRate: 2.6, spread: 9 }
    },
    // EL SKANK Y LOS METALES NO SE OYEN — DIAGNOSTICADO, SIN ARREGLAR (2026-08-10, oído:
    // "reggae y ska están muy pobres"). Medido: batería −31,6 · bajo −31,2 ok · brass −47,1 ·
    // keys −53,4 · guitar_rhythm −54,3, o sea el SKANK 22,7 dB bajo la batería. El skank ES el
    // reggae. PROBADO Y DESCARTADO darles `channelVols` aquí: NO LLEGA. Casi todas las pistas
    // melódicas (guitar_rhythm, keys, brass, chords, lead, pad…) están en la lista
    // `orchestratedTrackIds` de seed-mix-profile, y para esas el perfil del género NO impone
    // volumen a propósito — lo gobierna SectionOrchestration, y pisarlo fue un bug ya cazado
    // dos veces ("le bajo el volumen y no afecta", dientes de sierra). Comprobado en vivo:
    // declaré guitar_rhythm 0.95 y el canal seguía en 0.69. El arreglo está en la
    // orquestación por sección, no aquí. Y la tabla objetivo tampoco llega: su tope es +6.
    reggae: {
      _base: 'rock_family',
      bpmMin: 70, bpmMax: 92,
      chaosMax: 0.24,
      presets: ["organ", "guitar", "bass-electric"],
      chordModes: ["maj7", "sus2", "sus4", "off"],
      arpRates: ["off"],
      roots: [44, 46, 47, 50, 52],
      intervals: [0, 3, 5, 7, 9],
      density: 0.26,
      reverbMin: 0.3, reverbMax: 0.62,
      instrumentFx: { dirt: 0.08, fold: 0.04, crush: 0.02, disperse: 0.24, glide: 0.05, lfoRate: 1.1, spread: 16 }
    },
    ska: {
      _base: 'rock_family',
      bpmMin: 110, bpmMax: 138,
      chaosMax: 0.3,
      chordModes: ["major", "maj7", "sus2"],
      arpRates: ["1/8"],
      octaves: [4, 5],
      roots: [45, 48, 50, 53],
      intervals: [0, 2, 4, 7, 9],
      density: 0.38,
      reverbMin: 0.24, reverbMax: 0.52,
      instrumentFx: { dirt: 0.12, fold: 0.06, crush: 0.04, disperse: 0.18, lfoRate: 2.1, spread: 14 }
    },

    // --- Especiales ---
    dark: {
      _base: 'electronic',
      bpmMin: 122, bpmMax: 142,
      chaosMin: 0.3, chaosMax: 0.74,
      mutateBase: 0.38,
      instrumentBase: 0.58,
      presets: ["infernalbass", "darkpad", "organ", "guitar"],
      chordModes: ["minor", "off", "sus2"],
      roots: [36, 38, 41, 43, 46],
      intervals: [0, 1, 3, 5, 7, 10],
      density: 0.4,
      reverbMin: 0.22, reverbMax: 0.5,
      // ring 0.25→0.12, dirt 0.4→0.30, fold 0.32→0.24 (oído 2026-08-06 "dark muy saturado,
      // ha perdido el norte"): el ring NO pasa por INSTRUMENT_FX_REDUCTION (lección de
      // industrial: iba ENTERO al bus y "se oía mal"; su cura fue 0.38→0.11) — el ring-mod
      // metálico sobre la suma era el "norte perdido". La atmósfera oscura la ponen el
      // darkpad, la campana y la reverb, no la papilla del bus.
      instrumentFx: { dirt: 0.30, fold: 0.24, crush: 0.22, ring: 0.12, disperse: 0.2, glide: 0.05, lfoRate: 2.2, lfoDepth: 0.28, spread: 16 }
    },
    mixed: {
      _base: 'electronic',
      bpmMin: 102, bpmMax: 154,
      chaosMax: 0.78,
      mutateBase: 0.32,
      presets: ["lead", "supersaw", "sub", "darkpad", "infernalbass", "organ", "flute", "guitar"],
      chordModes: ["off", "minor", "sus2", "maj7"],
      arpRates: ["off", "1/8", "1/16"],
      octaves: [3, 4, 5],
      roots: [36, 40, 43, 48, 52, 55],
      intervals: [0, 2, 3, 5, 7, 10, 12],
      density: 0.42,
      reverbMax: 0.52,
      instrumentFx: { ring: 0.24, lfoRate: 2.4 }
    },

    // ============================================
    // GÉNEROS AÑADIDOS (adiciones puras)
    // ============================================
    // --- Familia funk → salsa / latin / soul ---
    salsa: {
      _base: 'rock',
      bpmMin: 96, bpmMax: 104,
      chordModes: ["maj7", "min7", "off"],  // major tonal
      intervals: [0, 2, 4, 5, 7, 9, 11],     // mayor
      // roots (variedad 07-19): salsa/latin/soul eran los ÚNICOS perfiles sin pool de
      // tónicas (el _base no las aporta) → la rotación de tónica del reroll se saltaba
      // el bloque y las 8 canciones salían en la MISMA tonalidad (eval: tónica=1).
      roots: [41, 43, 45, 48, 50],
      instrumentBase: 0.46,
      // CADENA COMPLETA (2026-07-27): salsa y latin tenían LA MISMA (dirt 0.18 y nada
      // más), distancia tímbrica 0.00 — y encima heredando de `rock`, así que una banda
      // de salsa salía procesada como una de rock. Aquí el disperse es la sección de
      // vientos tocando al unísono y el lfo es el vibrato de soplo, rápido y estrecho.
      // NADA de fold ni crush: convierten una trompeta en un pato.
      instrumentFx: { dirt: 0.06, fold: 0.02, crush: 0, ring: 0, disperse: 0.22, glide: 0.02, lfoRate: 5.8, lfoDepth: 0.14, spread: 26 }
    },
    latin: {
      _base: 'rock',
      bpmMin: 96, bpmMax: 104,
      chordModes: ["maj7", "min7", "off"],
      intervals: [0, 2, 4, 5, 7, 9, 11],
      roots: [38, 41, 43, 45, 48],   // ver nota en salsa (tónica=1 sin pool)
      instrumentBase: 0.46,
      // CADENA COMPLETA (2026-07-27): ver la nota en salsa — eran gemelas exactas.
      // Latin queda más abierta y más suave que la salsa: menos ataque de metal, más
      // cuerda y percusión, y una sala algo mayor.
      instrumentFx: { dirt: 0.05, fold: 0.02, crush: 0, ring: 0, disperse: 0.28, glide: 0.03, lfoRate: 5.0, lfoDepth: 0.12, spread: 31 }
    },
    soul: {
      _base: 'rock',
      bpmMin: 90, bpmMax: 102,
      chordModes: ["min7", "maj7", "sus4", "off"],
      intervals: [0, 2, 3, 5, 7, 9, 10],     // dorian
      roots: [40, 43, 45, 48, 50],   // ver nota en salsa (tónica=1 sin pool)
      instrumentBase: 0.52,
      // CADENA COMPLETA (2026-07-27): el soul es calor de cinta y de Rhodes —
      // SATURACIÓN, no distorsión, y esa distinción es el género entero. Por eso lleva
      // dirt pero cero fold y cero crush. Sección compacta, sala media.
      instrumentFx: { dirt: 0.14, fold: 0.04, crush: 0, ring: 0, disperse: 0.20, glide: 0.06, lfoRate: 4.8, lfoDepth: 0.18, spread: 24 }
    },

    // GOSPEL: hermano del soul, pero MAYOR y luminoso donde aquél es dórico y oscuro.
    // Su sonido es la SALA —una iglesia, no un estudio—: reverb larga y muy poca suciedad;
    // el órgano Hammond ya trae su propio grano. Acordes con sus tensiones (maj7, 9, sus4
    // que resuelve), que es la firma armónica del género.
    gospel: {
      _base: 'rock',
      bpmMin: 74, bpmMax: 104,
      chordModes: ["maj7", "sus4", "dom7", "min7"],
      intervals: [0, 2, 4, 5, 7, 9, 10],     // mixolidio: mayor con 7ª menor, el modo del gospel
      roots: [41, 43, 45, 46, 48],
      instrumentBase: 0.54,
      // Casi sin dirt (el Hammond ya satura por su cuenta), dispersión ancha = la nave.
      instrumentFx: { dirt: 0.06, fold: 0, crush: 0, ring: 0, disperse: 0.34, glide: 0.05, lfoRate: 5.2, lfoDepth: 0.14, spread: 30 }
    },

    // DISCO (2026-10-29, sale del escondite): banda tocando a negras, no máquina — cuerdas y metales de sección en una
    // sala grande (dispersión y anchura de orquesta), cinta de los 70 (algo de dirt, nada de fold ni crush), acordes con
    // séptima y novena. Dórico de serie: la mayoría de caras son menores (funk-chic, eurodisco, cósmica); las mayores
    // (philadelphia, salsoul) fijan su escala en la cara.
    disco: {
      _base: 'rock',
      bpmMin: 112, bpmMax: 128,
      chordModes: ["min7", "maj7", "dom7", "sus4"],
      intervals: [0, 2, 3, 5, 7, 9, 10],     // dórico
      roots: [40, 43, 45, 47, 48],
      instrumentBase: 0.54,
      instrumentFx: { dirt: 0.10, fold: 0, crush: 0, ring: 0, disperse: 0.30, glide: 0.04, lfoRate: 5.0, lfoDepth: 0.14, spread: 34 }
    },

    // COUNTRY: madera y aire. Casi nada de proceso —la gracia son cuerdas reales sonando
    // en una sala— y acordes de tríada limpia: aquí una novena suena a error, no a color.
    country: {
      _base: 'rock',
      bpmMin: 92, bpmMax: 126,
      chordModes: ["maj", "sus4", "dom7", "off"],
      intervals: [0, 2, 4, 5, 7, 9, 11],     // mayor
      roots: [40, 43, 45, 47, 50],
      instrumentBase: 0.56,
      instrumentFx: { dirt: 0.05, fold: 0, crush: 0, ring: 0, disperse: 0.16, glide: 0.04, lfoRate: 4.2, lfoDepth: 0.10, spread: 20 }
    },
    // RNB: terciopelo. Rhodes con su trémolo, sala amplia y grave redondo; el brillo se
    // recorta a propósito para que la voz ocupe los agudos.
    rnb: {
      _base: 'rock',
      bpmMin: 64, bpmMax: 94,
      chordModes: ["min7", "maj7", "min9", "sus4"],
      intervals: [0, 2, 3, 5, 7, 9, 10],     // dorian
      roots: [38, 41, 43, 45, 48],
      instrumentBase: 0.50,
      instrumentFx: { dirt: 0.08, fold: 0.02, crush: 0, ring: 0, disperse: 0.28, glide: 0.10, lfoRate: 5.6, lfoDepth: 0.22, spread: 26 }
    },

    // --- Familia jazz → bossanova (jazz hereda chill_family) ---
    bossanova: {
      _base: 'chill_family',
      bpmMin: 122, bpmMax: 134,
      chordModes: ["maj7", "min7", "sus4", "off"],
      intervals: [0, 2, 4, 7, 9, 11],        // mayor jazzy
      instrumentBase: 0.6,
      // TIMBRE PROPIO (2026-07-27): lo contrario de una orquesta, y hasta ahora sonaba
      // con SU MISMA cadena (ambos heredaban de chill_family). Tres músicos en una
      // habitación pequeña: disperse BAJO porque no hay secciones que desafinen entre sí,
      // poca anchura, un punto de calor de cinta y el vibrato suave del nylon.
      instrumentFx: { dirt: 0.08, fold: 0.02, crush: 0, ring: 0, disperse: 0.16, glide: 0.04, lfoRate: 5.2, lfoDepth: 0.12, spread: 22 }
    },

    // --- Familia arabic → indian (maqam bhairav vía GENRE_FIDELITY) ---
    indian: {
      _base: 'electronic',
      bpmMin: 90, bpmMax: 110,
      chaosMin: 0.2, chaosMax: 0.5,
      presets: ["flute", "lead", "organ", "darkpad"],
      chordModes: ["off", "minor", "sus2"],
      roots: [48, 50, 52, 55, 57],
      intervals: [0, 1, 4, 5, 7, 8, 11],     // base maqam bhairav
      density: 0.5,
      reverbMin: 0.25, reverbMax: 0.5,
      instrumentFx: { dirt: 0.1, disperse: 0.3, glide: 0.06, lfoRate: 2.2, spread: 18 }
    },

    // --- Nativo americano (pentatónico + drone, SIN microtonos) ---
    nativeamerican: {
      _base: 'chill_family',
      bpmMin: 72, bpmMax: 96,
      chordModes: ["sus2", "add9", "off"],
      intervals: [0, 3, 5, 7, 10],
      density: 0.34,
      reverbMin: 0.5, reverbMax: 0.82,
      instrumentFx: { disperse: 0.4, glide: 0.25, lfoRate: 0.3, spread: 40 }
    },

    // --- Familia ambient → classical / orchestral / newage ---
    // MEDIEVAL. La cadena es la MÁS LIMPIA del motor a propósito: cero dirt, cero fold,
    // cero crush, cero ring. No hay nada menos medieval que un armónico de distorsión.
    // El carácter lo dan tres cosas y ninguna es un efecto: el disperse moderado (varios
    // instrumentos tocando lo mismo, no una sección orquestal), un vibrato casi
    // inexistente (el vibrato continuo es una práctica del XIX, no del XIII) y el spread
    // de nave de iglesia. Distinguirse de celtic es el CRITERIO DE ACEPTACIÓN del género:
    // celtic lleva dirt y vibrato de fiddle, esto no.
    medieval: {
      _base: 'chill_family',
      bpmMin: 60, bpmMax: 132,
      chordModes: ["off", "minor", "sus4"],
      intervals: [0, 2, 3, 5, 7, 9, 10],
      instrumentFx: { dirt: 0.02, fold: 0, crush: 0, ring: 0, disperse: 0.35, glide: 0, lfoRate: 3.2, lfoDepth: 0.05, spread: 34 }
    },
    classical: {
      _base: 'chill_family',
      bpmMin: 90, bpmMax: 116,
      chordModes: ["maj7", "minor", "sus4", "off"],
      intervals: [0, 2, 4, 5, 7, 9, 11],     // mayor
      reverbMin: 0.28, reverbMax: 0.55,     // cámara: más íntimo, menos reverb
      // TIMBRE PROPIO (2026-07-27). Antes heredaba la cadena de chill_family, la MISMA
      // que orchestral, bossanova y chillout: los cuatro con distancia tímbrica 0.00 en
      // eval:timbre. Una orquesta y una bossa nova salían por el mismo procesado.
      // Orquesta real: CERO suciedad. El disperse alto no es un efecto — es que una
      // sección de cuerda son catorce instrumentos ligeramente desafinados entre sí, y de
      // ahí sale su calor. Vibrato lento y poco profundo, sala ancha.
      instrumentFx: { dirt: 0.02, fold: 0, crush: 0, ring: 0, disperse: 0.55, glide: 0, lfoRate: 4.4, lfoDepth: 0.07, spread: 42 }
    },
    orchestral: {
      _base: 'chill_family',
      bpmMin: 90, bpmMax: 116,
      chordModes: ["maj7", "minor", "sus4", "off", "dim", "aug"],
      intervals: [0, 2, 4, 5, 7, 9, 11],
      reverbMin: 0.45, reverbMax: 0.78,     // épico: sala de conciertos, más reverb
      // Hermano cinematográfico de classical: MÁS grande y más lejos (sección más ancha,
      // más spread), pero igual de limpio. La diferencia entre una sala de cámara y un
      // scoring stage es tamaño, no distorsión.
      instrumentFx: { dirt: 0.03, fold: 0, crush: 0, ring: 0, disperse: 0.62, glide: 0, lfoRate: 3.8, lfoDepth: 0.1, spread: 50 }
    },
    newage: {
      _base: 'chill_family',
      bpmMin: 66, bpmMax: 86,
      chordModes: ["maj7", "sus2", "sus4", "off"],
      intervals: [0, 2, 4, 7, 9, 11],        // mayor abierto
      density: 0.4,
      reverbMin: 0.4, reverbMax: 0.7,
      // dirt/fold/crush/ring bajos como ambient: sin esto heredaba el crush:0.1 de
      // chill_family y el bus global de distorsión ensuciaba el pad (igual que ingravidez).
      instrumentFx: { dirt: 0.05, fold: 0.03, crush: 0.02, ring: 0, disperse: 0.5, glide: 0.1, lfoRate: 0.9, spread: 28 }
    },
    // ACUSTICO — el cantautor con guitarra. NO TENÍA PERFIL (auditoría 2026-08-12): al
    // construirse AUTO_COMPOSER_GENRE_PROFILES iterando SOLO las claves de este objeto,
    // getAutoComposerGenreProfile caía a `.mixed`, que es un perfil de ELECTRÓNICA híbrida.
    // O sea que el género más íntimo del catálogo componía con chaosMax 0.78 (aquí 0.32),
    // mutateBase 0.32, un arpegiador a 1/16 y un pool de respaldo con supersaw, darkpad e
    // infernalbass. Es la causa de su 19/100 (melodía 6, armonía 10), no las guitarras.
    acustico: {
      _base: 'chill_family',
      bpmMin: 72, bpmMax: 104,               // espejo de AUTO_COMPOSER_GENRE_TEMPOS, que es quien manda
      // Respaldo ACÚSTICO: si el banco real no ha cargado, que caiga en la síntesis de
      // guitarra y no en un supersaw. `guitar` es el mismo preset que usa la familia de banda.
      presets: ["guitar", "flute", "organ"],
      chordModes: ["minor", "sus4", "maj7", "off"],   // lo que se toca con seis cuerdas; ni power ni dim/aug
      arpRates: ["off"],                     // el arpegio lo hace la mano derecha, no un arpegiador
      // LAS TONALIDADES DE LA GUITARRA: E2 G2 A2 C3 D3 — las cuerdas al aire (E-A-D-G) y sus
      // relativos. Un cantautor no toca en Fa#: toca donde la caja resuena y hay bordones.
      roots: [40, 43, 45, 48, 50],
      intervals: [0, 2, 4, 5, 7, 9, 11],     // mayor
      density: 0.34,                         // "tres voces y aire": menos que el resto de chill_family
      reverbMin: 0.16, reverbMax: 0.38,      // una habitación, no la sala de cámara de classical (0.28-0.55)
      // Sin suciedad: la dinámica de la nylon ES el género. Y disperse/spread BAJOS porque
      // esto no es una sección —classical va a 0.55/42 justamente porque son catorce
      // instrumentos desafinados entre sí—: aquí hay una persona con una guitarra.
      instrumentFx: { dirt: 0.01, fold: 0, crush: 0, ring: 0, disperse: 0.12, glide: 0, lfoRate: 4.0, lfoDepth: 0.05, spread: 18 }
    },
    // INGRAVIDEZ — género propio para dormir/volar: muy lento, drone hipnótico, percusión
    // casi nula, reverb enorme + ecos, naturaleza cableada. Más etéreo aún que newage.
    ingravidez: {
      _base: 'chill_family',
      bpmMin: 48, bpmMax: 64,
      chordModes: ["maj7", "sus2", "sus4", "add9", "off"],
      intervals: [0, 2, 4, 7, 9, 11],        // mayor abierto/lidio
      density: 0.2,                          // muy sparse: notas que aparecen y se desvanecen
      reverbMin: 0.70, reverbMax: 0.96,      // reverb enorme (subido para envolver más)
      // Más ENVOLVENTE: dispersión y apertura estéreo mayores (las notas se reparten
      // más por el panorama) + shimmer igual de lento. Va con el binaural theta + el
      // paneo orbital del Shepard de la capa psicoactiva.
      // DIRT a casi cero: sin esto heredaba de chill_family crush:0.1 + ring:0.04, y el
      // bus global de instrumento (saturador→wavefolder→bitcrush→ringmod, siempre en
      // serie) ENSUCIABA el pad de sierras → "distorsionado, como ruido". Un pad etéreo
      // para dormir debe ser limpio; solo dejamos un pelín de saturación cálida (dirt).
      instrumentFx: { dirt: 0.04, fold: 0.0, crush: 0.0, ring: 0.0, disperse: 0.78, glide: 0.2, lfoRate: 0.35, spread: 62 }
    },

    // PALIMPSESTO: contemplativo pero NÍTIDO — a diferencia de ingravidez, aquí el ataque
    // de cada nota es el material, así que la reverb es generosa sin ser un océano (el
    // exceso fundiría la diferencia entre un motivo sano y uno decayendo) y el bus va
    // LIMPIO (la única "suciedad" legítima del género es la del propio corpus: huecos,
    // velocity baja, smear diatónico — suciedad de memoria, no de circuito).
    palimpsesto: {
      _base: 'chill_family',
      bpmMin: 70, bpmMax: 92,
      chordModes: ["sus2", "add9", "off"],
      intervals: [0, 2, 3, 5, 7, 9, 10],     // dórico: su lengua materna
      density: 0.28,
      reverbMin: 0.45, reverbMax: 0.68,
      instrumentFx: { dirt: 0.02, fold: 0.0, crush: 0.0, ring: 0.0, disperse: 0.45, glide: 0.1, lfoRate: 0.2, spread: 44 }
    },

    // --- Familia dark → cinematic ---
    cinematic: {
      _base: 'electronic',
      bpmMin: 78, bpmMax: 92,
      chaosMin: 0.2, chaosMax: 0.6,
      instrumentBase: 0.58,
      presets: ["darkpad", "infernalbass", "organ", "lead"],
      chordModes: ["minor", "off", "sus2", "min7"],  // minor
      roots: [36, 38, 41, 43, 46],
      intervals: [0, 2, 3, 5, 7, 8, 10],     // menor
      density: 0.38,
      reverbMin: 0.3, reverbMax: 0.6,
      instrumentFx: { dirt: 0.18, ring: 0, disperse: 0.35, glide: 0.06, lfoRate: 1.6, spread: 22 }
    },

    // --- Familia afrobeats (sin override base propio) → world ---
    world: {
      _base: 'house_family',
      bpmMin: 98, bpmMax: 114,
      chordModes: ["min7", "off", "sus2"],
      intervals: [0, 2, 3, 5, 7, 9, 10],     // dorian
      instrumentBase: 0.54,
      instrumentFx: { dirt: 0.16, disperse: 0.3, spread: 18 }
    }
  };

  // ============================================
  // CONSTRUIR PERFILES FINALES
  // ============================================

  const AUTO_COMPOSER_GENRE_PROFILES = {};

  for (const [genreKey, overrides] of Object.entries(GENRE_OVERRIDES)) {
    const baseName = overrides._base || 'electronic';
    const baseProfile = BASE_PROFILES[baseName] || BASE_PROFILES.electronic;

    // Crear copia sin _base
    const cleanOverrides = { ...overrides };
    delete cleanOverrides._base;

    AUTO_COMPOSER_GENRE_PROFILES[genreKey] = deepMerge(baseProfile, cleanOverrides);
  }

  // ============================================
  // PERFILES DE MELODÍA BASE
  // ============================================

  const MELODY_BASE = {
    electronic: { preferredScales: ["minor", "dorian", "minorPentatonic"], melodyDensity: 0.5, leapSize: 4, repeatChance: 0.35, restChance: 0.25, octaveJump: 0.05 },
    // Sin melodicMinor (2026-11-03): su 6ª y 7ª mayores chocan con el VI y el VII de TODAS las progresiones de trance
    // (macro-harmony-plan: «la escala DEBE ser menor», misma lección que la 3ª). El menor natural va dos veces: es el idioma.
    // TRANCE EN MENOR NATURAL (2026-12-22, el usuario: «creo que aún no suena bien del todo»). El sorteo evita la escala que ya está
    // puesta, así que con dos en la bolsa la primera canción salía SIEMPRE en menor armónica y luego se alternaban. Desde que el
    // gancho se compone por grados canta el séptimo, y ahí es la sensible: hasta un 34 % de su tiempo en «vocal» (2 % el 12-12),
    // contra la tónica del bajo y del colchón. Sus himnos son i-VI-III-VII: el séptimo grado es el bVII.
    trance: { preferredScales: ["minor"], melodyDensity: 0.7, leapSize: 5, repeatChance: 0.25, restChance: 0.15, octaveJump: 0.1 },
    dark: { preferredScales: ["phrygian", "harmonicMinor", "hungarian"], melodyDensity: 0.45, leapSize: 5, repeatChance: 0.3, restChance: 0.3, octaveJump: 0.07 },   // sin locrian (tritono sobre el pedal)
    chill: { preferredScales: ["major", "lydian", "pentatonic"], melodyDensity: 0.45, leapSize: 4, repeatChance: 0.3, restChance: 0.3, octaveJump: 0.04 },
    rock: { preferredScales: ["minor", "blues", "mixolydian"], melodyDensity: 0.55, leapSize: 4, repeatChance: 0.35, restChance: 0.22, octaveJump: 0.05 }
  };

  const MELODY_OVERRIDES = {
    // ⚠️ FUENTE CANÓNICA PARCIAL: metal/arabic/hiphop/rock/punk/reggae/ska/blues viven en app.js (assign sobre AUTO_COMPOSER_MELODY_PROFILES, ~línea 9223); copias muertas borradas 2026-06-12.
    industrial: { _base: 'dark', preferredScales: ["phrygian", "minor", "harmonicMinor"] },   // frigia PRIMERO (2026-08-07 "oscura y brutal"): la b2 del EBM manda; sin locrian (tritono sobre el pedal, como dark)
    house: { _base: 'electronic' },
    // edm caía al perfil de melodía mixed: anthem repetitivo en menor.
    edm: { _base: 'electronic', preferredScales: ["minor", "harmonicMinor", "minorPentatonic"], melodyDensity: 0.58, repeatChance: 0.5 },
    // techno (2026-08-15): tenía melodyDensity 0.55 y restChance 0.22 — los MISMOS números
    // que el perfil `rock`, o sea que el motor le pedía una línea tan continua como a una
    // canción de guitarras. Eso es lo que sonaba a "no es techno": no el timbre (se
    // probaron cuatro), sino que arriba había alguien CANTANDO. El techno no tiene melodía
    // que se desarrolle; tiene un motivo de uno o dos compases que vuelve idéntico y se
    // transforma por filtro. Los tres números dicen justo eso: densidad y silencio a la
    // altura de hardtechno (0.28/0.45), que es la cara del motor que ya sonaba bien, y
    // repeatChance alto para que la figura VUELVA en vez de irse a explorar.
    // leapSize 3 se conserva: los saltos cortos ya eran correctos.
    // Revertir: melodyDensity 0.55, repeatChance 0.55, restChance 0.22.
    //
    // EL MODO LIDERA CON FRIGIO (2026-09-21, oído: "las melodías techno me suenan siempre
    // melancólicas, aplatanadas, no intrigantes, inquietantes, agresivas ni oscuras, ni serias").
    // El pool era ["minor", "phrygian", "minorPentatonic"]: dos de las tres son menores
    // consonantes — el menor natural es la escala del SUSPIRO (b6 y b3 con reposo en la
    // tríada) y la pentatónica menor su primo pobre. Medido en el snapshot de techno
    // (/tmp/snap-techno): la traza de composición declara scale "minor" en todas las pistas
    // y la voz de arriba solo toca 5, b2, 1, 4, b7 — el b2 (24 notas) entra de PRÉSTAMO por
    // el bII mientras la escala declarada no lo tiene, o sea que la canción ya era frigia de
    // facto y lo único que hacía el menor era tirarla hacia lo triste. El frigio pone la b2
    // EN la escala: la misma nota que ya sonaba deja de ser una nota fuera y pasa a ser el
    // semitono del EBM (la que amenaza en vez de suspirar). No es un modo nuevo para techno:
    // es el que ya usan industrial y hardtechno, los dos que el oído llamó "oscura y brutal".
    // La variedad no se pierde: el reroll sigue rotando el pool (pickAvoiding) — esto solo
    // cambia el orden de prioridad. Revertir: ["minor", "phrygian", "minorPentatonic"].
    techno: { _base: 'electronic', preferredScales: ["phrygian", "minor", "minorPentatonic"], melodyDensity: 0.30, leapSize: 3, repeatChance: 0.72, restChance: 0.42 },
    hardtechno: { _base: 'electronic', preferredScales: ["phrygian", "harmonicMinor", "minor"], melodyDensity: 0.28, restChance: 0.45 },   // sin locrian: la 303 anclaba sus pulsos en el b5 (locria no tiene '5') = tritono sobre el pedal
    trance: { _base: 'trance', repeatChance: 0.18 },
    goa: { _base: 'trance', preferredScales: ["phrygian", "arabic", "harmonicMinor"], melodyDensity: 0.5, leapSize: 4, octaveJump: 0.05, repeatChance: 0.5, restChance: 0.3 },
    psytrance: { _base: 'trance', preferredScales: ["phrygian", "harmonicMinor"], melodyDensity: 0.52, leapSize: 4, octaveJump: 0.05, repeatChance: 0.48, restChance: 0.3 },
    drumandbass: { _base: 'electronic', preferredScales: ["minor", "minorPentatonic", "blues"], melodyDensity: 0.45, restChance: 0.35 },
    trap: { _base: 'electronic', preferredScales: ["minorPentatonic", "phrygian", "blues", "minor"], repeatChance: 0.4 },
    dubstep: { _base: 'dark', melodyDensity: 0.4, repeatChance: 0.45, restChance: 0.35 },
    lofi: { _base: 'chill', preferredScales: ["major", "lydian", "pentatonic", "dorian"], melodyDensity: 0.55, leapSize: 3, octaveJump: 0.03 },
    ambient: { _base: 'chill', preferredScales: ["lydian", "major", "wholetone", "japanese", "pentatonic"], melodyDensity: 0.28, leapSize: 4, restChance: 0.48, octaveJump: 0.05 },  // MÁS LIGERO/RALO (feedback "muy pesado/denso"): densidad 0.48→0.28, silencio 0.28→0.48
    // Chillout con identidad propia (entre lofi y ambient): downtempo cálido con groove,
    // ni tan vacío como ambient (0.35) ni tan "dusty" como lofi. Escalas cálidas/jazzy-lite.
    chillout: { _base: 'chill', preferredScales: ["major", "dorian", "mixolydian", "minor"], melodyDensity: 0.45, leapSize: 3, repeatChance: 0.3 },
    jazz: { _base: 'chill', preferredScales: ["dorian", "mixolydian", "major", "blues", "minor"], melodyDensity: 0.52, leapSize: 4 },
    funk: { _base: 'rock', preferredScales: ["dorian", "minorPentatonic", "mixolydian", "blues"], melodyDensity: 0.65, leapSize: 3, repeatChance: 0.38, restChance: 0.18 },
    // DISCO: el gancho se canta y se repite (repeatChance alto) y salta de octava como la voz de diva y los violines.
    disco: { _base: 'rock', preferredScales: ["dorian", "minor", "major", "mixolydian"], melodyDensity: 0.6, leapSize: 4, repeatChance: 0.44, restChance: 0.2, octaveJump: 0.09 },
    dark: { _base: 'dark', preferredScales: ["phrygian", "harmonicMinor", "hungarian", "dorian"] },   // sin locrian: su 5ª dism. dejaba el lead en tritono sobre el pedal (inestable/desafinado)
    mixed: { _base: 'electronic', preferredScales: ["minor", "dorian", "harmonicMinor", "aeolian"], melodyDensity: 0.42, leapSize: 5, repeatChance: 0.22, restChance: 0.34 },
    // FAMILIA HOUSE (2026-08-30): deephouse 0.55 y techhouse 0.52 eran el mismo perfil
    // con un 3% de diferencia — y ninguno de los dos decía lo que separa a estos géneros.
    // El deep es el CANTOR de la familia (línea larga, saltos, poco silencio: sobre él va
    // la voz soul); el tech house es lo contrario, un riff corto que se repite y deja el
    // sitio al groove. Se abre la horquilla en las cuatro palancas, no solo en la densidad.
    deephouse: { _base: 'electronic', melodyDensity: 0.58, leapSize: 5, repeatChance: 0.26, restChance: 0.2 },
    techhouse: { _base: 'electronic', melodyDensity: 0.34, leapSize: 3, repeatChance: 0.5, restChance: 0.42 },
    // --- Géneros añadidos (adiciones puras) ---
    // funk → salsa / latin / soul
    salsa: { _base: 'rock', preferredScales: ["major", "mixolydian", "dorian", "minorPentatonic"], melodyDensity: 0.52, leapSize: 4, repeatChance: 0.28, restChance: 0.18 },
    latin: { _base: 'rock', preferredScales: ["major", "mixolydian", "dorian", "harmonicMinor"], melodyDensity: 0.62, leapSize: 4, repeatChance: 0.38, restChance: 0.16 },
    soul: { _base: 'rock', preferredScales: ["dorian", "minorPentatonic", "mixolydian", "blues"], melodyDensity: 0.58, leapSize: 3, repeatChance: 0.38, octaveJump: 0.04 },
    // gospel: MAYOR y mixolidio (no dórico: ahí se separa del soul). Repetición alta porque
    // el call-and-response repite la frase — esa repetición no es pobreza, es el idioma.
    // SIN PENTATÓNICA EN LA LISTA (2026-09-05, medido en la primera ficha de gospel: el
    // piano salía con 251 de 543 notas fuera, un 46 %). La escala viva no la usa sólo la
    // melodía: la ARMONÍA apila terceras sobre ella, y sobre cinco notas ese apilado
    // degenera —la "quinta" cae en la 6ª y la "séptima" en la 9ª—, así que el acorde entero
    // sale fuera de su propia escala. Para melodía la pentatónica es idiomática; como
    // escala de la canción, en un género de armonía rica como éste, es una trampa.
    gospel: { _base: 'rock', preferredScales: ["major", "mixolydian"], melodyDensity: 0.56, leapSize: 4, repeatChance: 0.52 },
    // country: mayor y pentatónica mayor, frases cortas que se repiten (el estribillo es
    // lo que la gente canta), con el bend de la Telecaster como adorno propio.
    country: { _base: 'rock', preferredScales: ["major", "mixolydian"], melodyDensity: 0.52, leapSize: 3, repeatChance: 0.48 },   // pentatónica fuera: ver la nota del gospel
    // rnb: melismas — muchas notas por sílaba, saltos amplios y densidad alta.
    rnb: { _base: 'rock', preferredScales: ["dorian", "minor"], melodyDensity: 0.62, leapSize: 4, repeatChance: 0.40 },   // ídem: siete notas para que la armonía se apile bien
    // jazz → bossanova
    bossanova: { _base: 'chill', preferredScales: ["major", "lydian", "dorian"], melodyDensity: 0.48, leapSize: 4, repeatChance: 0.28 },
    // arabic → indian (escala la pone el motor maqam; preferredScales sólo de respaldo)
    indian: { _base: 'dark', preferredScales: ["arabic", "phrygian", "harmonicMinor"], melodyDensity: 0.7, leapSize: 4, restChance: 0.14 },
    // SOLO PENTATÓNICA MENOR (2026-11-30, juez de caras: meditativo con el 47 % de las notas del lead en la pentatónica menor
    // que piden sus seis cartas). El sorteo por canción alternaba con la pentatónica MAYOR y, sobre el bordón en la tónica,
    // una de cada dos canciones sonaba luminosa, a otra tradición: la flauta nativa está afinada en pentatónica menor.
    nativeamerican: { _base: 'chill', preferredScales: ["minorPentatonic"], melodyDensity: 0.4, leapSize: 5, repeatChance: 0.3, restChance: 0.4, octaveJump: 0.04 },
    // ambient → classical / orchestral / newage
    classical: { _base: 'chill', preferredScales: ["major", "lydian", "aeolian", "dorian"], melodyDensity: 0.30, leapSize: 3, restChance: 0.44, octaveJump: 0.03 },   // 2026-07-10 "jaula de grillos": densidad 0.48→0.30, saltos 6→3 (cantábile stepwise), más silencio
    orchestral: { _base: 'chill', preferredScales: ["major", "lydian", "minor", "harmonicMinor", "dorian", "aeolian"], melodyDensity: 0.46, leapSize: 5, restChance: 0.34 },
    // newage sin wholetone (2026-09-07, ficha: cuerdas 46 % y bajo 31 % fuera — la tonal entera no tiene quinta justa y todos los apiladores la ponen).
    newage: { _base: 'chill', preferredScales: ["lydian", "major"], melodyDensity: 0.48, leapSize: 6, restChance: 0.3, octaveJump: 0.06 },
    // melodyDensity 0.15→0.32 y restChance 0.7→0.5: "las flautas y arpas no llegan a
    // apreciarse" — con 0.15 de densidad el ghost apenas dejaba notas que oír. Sigue
    // siendo roto y esparcido (la mitad de descansos), pero ahora EXISTE la melodía.
    // AIRES ANCESTRALES de Asia/Europa/Arabia: cada canción rota a una escala de otra
    // cultura → un tema suena a noche árabe (arabic, 2ª aumentada), otro a Japón antiguo
    // (japanese, in-sen), otro a Europa medieval/gitana (hungarian/harmonicMinor/phrygian),
    // otro flotante (lydian/wholetone). Antes solo modos europeos suaves → "siempre lo mismo".
    ingravidez: { _base: 'chill', preferredScales: ["dorian", "phrygian", "aeolian", "lydian", "arabic", "japanese", "hungarian", "harmonicMinor", "wholetone", "mixolydian"], melodyDensity: 0.4, leapSize: 5, restChance: 0.35, octaveJump: 0.05 },
    // palimpsesto: el corpus escribe el lead, pero este perfil gobierna las voces de
    // acompañamiento y cualquier fallback — mismo idioma: dórico, escaso, con silencios.
    palimpsesto: { _base: 'chill', preferredScales: ["dorian", "aeolian", "pentatonic"], melodyDensity: 0.3, leapSize: 4, restChance: 0.4, octaveJump: 0.08 },
    // dark → cinematic
    cinematic: { _base: 'dark', preferredScales: ["minor", "phrygian", "dorian", "harmonicMinor"], melodyDensity: 0.58, leapSize: 5, restChance: 0.20 },
    // BALKANBEATS: escalas con 2ª aumentada (hungarian/harmonicMinor) →
    // el sabor gitano/balcánico. Densidad alta y saltos = melodía ornamentada de clarinete/violín.
    // mismo motivo que balkan: frigia y dorica chocan con la hungara en 3 grados
    fusion: { _base: 'dark', preferredScales: ["dorian", "minorPentatonic", "mixolydian"], melodyDensity: 0.55, leapSize: 4, repeatChance: 0.3, restChance: 0.3, octaveJump: 0.07 },
    balkanbeats: { _base: 'dark', preferredScales: ["hungarian", "harmonicMinor"], melodyDensity: 0.62, leapSize: 5, repeatChance: 0.32, restChance: 0.22, octaveJump: 0.06 },
    // NOTA: balkan y celtic NO se definen aquí — auto-composer-genre-extensions.js carga DESPUÉS y
    // hace Object.assign sobre AUTO_COMPOSER_MELODY_PROFILES (gobierna). Ahí viven sus perfiles reales
    // (celtic dórico/mixolidio SIN major; balkan hungarian/harmonicMinor). Definirlos aquí era código
    // MUERTO y la entrada celtic reintroducía 'major' (43% de temas cuantizaban mal si cambiaba el orden).
    // ASIANDUB: escalas índicas/modales (arabic/phrygian = sabor raga) ornamentadas y densas (sitar/bansuri).
    // El dub deja HUECO — es medio género. Con densidad 0.60 y restChance 0.18 (el perfil
    // más apretado de su familia) las cinco voces se solapaban sin dejar sitio al eco, que
    // es justo lo que las hacía sonar a barro (2026-08-05).
    // dorian FUERA (2026-08-13): era la 4ª escala y cuando la sesión la sorteaba aplanaba
    // justo el color bhairav (b2/b6) que la familia raga del lead declara — el maratón
    // cazó una canción entera en dorian sonando a "menor genérico con sitar". Las tres
    // que quedan conservan el semitono índico.
    asiandub: { _base: 'dark', preferredScales: ["arabic", "phrygian", "harmonicMinor"], melodyDensity: 0.42, leapSize: 4, repeatChance: 0.35, restChance: 0.34, octaveJump: 0.05 },
    // jungle: melodía ESCASA (pads/strings sostenidos sobre el break); phrygian para el darkside.
    jungle: { _base: 'dark', preferredScales: ["minor", "dorian", "phrygian", "minorPentatonic"], melodyDensity: 0.45, leapSize: 4, repeatChance: 0.42, restChance: 0.30, octaveJump: 0.08 },
    // raggamuffin: frases cortas repetitivas tipo toasting (hook de 2-3 notas que insiste).
    // MISMO CASO QUE REGGAE (ver su nota), y aquí la tabla objetivo ya está AGOTADA:
    // raggamuffin tiene `protagonista: 6`, el tope, y aun así chords sale a −12,8 con 348
    // notas y keys a −17,2. Su perfil declara "bombo y bajo protagonistas" —correcto para un
    // riddim— pero 17 dB entre la batería y los acordes no es carácter, es que no se oye nada
    // más. El arreglo tiene que salir de SectionOrchestration.
    raggamuffin: { _base: 'dark', preferredScales: ["minor", "dorian", "mixolydian"], melodyDensity: 0.52, leapSize: 3, repeatChance: 0.50, restChance: 0.25, octaveJump: 0.04 },
    // GYPSYSWING: menor gitana/húngara (harmonicMinor/hungarian = doble armónica) — el alma manouche.
    gypsyswing: { _base: 'dark', preferredScales: ["harmonicMinor", "hungarian", "dorian", "minor"], melodyDensity: 0.62, leapSize: 5, repeatChance: 0.32, restChance: 0.20, octaveJump: 0.06 },
    // MEDIEVAL: la melodía gregoriana se mueve PASO A PASO — leapSize 2 es el más bajo
    // del motor — y recita mucho sobre una misma nota (repeatChance alto). El silencio
    // forma parte de la frase, de ahí restChance 0.26. Sin 'major': los modos
    // eclesiásticos son el lenguaje, y el mayor moderno sonaría a siglos después.
    medieval: { _base: 'dark', preferredScales: ["dorian", "phrygian", "mixolydian", "lydian"], melodyDensity: 0.42, leapSize: 2, repeatChance: 0.40, restChance: 0.26, octaveJump: 0.01 },
    // preferredScales SORTEABA cuatro escalas y dos de ellas rompen el modo: `harmonicMinor`
    // difiere de la frigia en DOS grados y `minor` se come la b2 — que es LA nota andaluza,
    // justo lo que el comentario de al lado dice que hay que conservar. Como cada subsistema
    // sortea por su cuenta, las voces acababan en escalas distintas: medido en una traza real
    // del usuario ("las melodías parecen disonantes entre las distintas guitarras, no hablan
    // bien entre ellas") el lead iba en C# mayor, la rítmica en D# menor armónica, las cuerdas
    // en C menor armónica y el bajo en C# frigia — tres centros tonales y 11 de las 12 notas
    // cromáticas sonando a la vez. Quedan las dos del par andaluz auténtico: frigia y frigia
    // dominante (`arabic`), que difieren solo en la 3ª — la alternancia que flamenco-idiom ya
    // toca a propósito como "tercera picante".
    flamenco: { _base: 'dark', preferredScales: ["phrygian", "arabic"], melodyDensity: 0.60, leapSize: 4, repeatChance: 0.34, restChance: 0.22, octaveJump: 0.05 }, // frigio/frigio dominante = la esencia andaluza
    // CANTAUTOR — el fraseo ES el género. Melodía POCO densa (una voz canta, no corre),
    // saltos cortos (lo cantable se mueve por grados), y mucho RESPIRO: el silencio entre
    // frases es donde cabría la letra. Escalas de canción, sin el frigio del flamenco:
    // menor natural y mayor, con el dórico como color agridulce.
    acustico: { _base: 'chill', preferredScales: ["minor", "major", "dorian"], melodyDensity: 0.34, leapSize: 3, repeatChance: 0.30, restChance: 0.40, octaveJump: 0.03 },
    // afrobeats (sin perfil base propio) → world
    world: { _base: 'electronic', preferredScales: ["dorian", "minorPentatonic", "mixolydian"], melodyDensity: 0.58, leapSize: 5, repeatChance: 0.4, restChance: 0.28 }
  };

  const AUTO_COMPOSER_MELODY_PROFILES = {};
  for (const [genreKey, overrides] of Object.entries(MELODY_OVERRIDES)) {
    const baseName = overrides._base || 'electronic';
    const baseProfile = MELODY_BASE[baseName] || MELODY_BASE.electronic;
    const cleanOverrides = { ...overrides };
    delete cleanOverrides._base;
    AUTO_COMPOSER_MELODY_PROFILES[genreKey] = { ...baseProfile, ...cleanOverrides };
  }

  // ============================================
  // PERFILES DE TONO BASE
  // ============================================

  const TONE_BASE = {
    electronic: {
      kick: 7200, snare: 6800, hihat: 9600, bass: 1400, clap: 6800,
      drive: 11, fuzz: 0.1, swing: 0.12, humanize: 0.05,
      sidechain: 0.5, sidechainSource: "kick",
      eqLow: 0.5, eqMid: 0, eqHigh: 0.5,
      busDrums: 0.94, busMusic: 0.92,
      freeverb: { enabled: false, roomSize: 0.5, damping: 0.4, wet: 0.2, dry: 0.8 },
      delayMix: 0.15, comp: 0.48,
      channelVols: { kick: 0.92, snare: 0.84, hihat: 0.74, bass: 0.88, clap: 0.78}
    },
    trance: {
      kick: 8700, snare: 8600, hihat: 11200, bass: 2100, clap: 9000,
      drive: 12, fuzz: 0.08, swing: 0.09, humanize: 0.04,
      sidechain: 0.56, sidechainSource: "kick",
      eqLow: 0.3, eqMid: 0.5, eqHigh: 2,
      // busMusic 0.96→0.80: con las capas nuevas (supersaw lead+stab, pads darkpad
      // SOSTENIDOS, arp 16ths, rolling bass) el bus de música empujaba el master a
      // ~1.5 sostenido → el limitador machacando = "chisporroteo". Headroom real.
      busDrums: 0.93, busMusic: 0.80,
      freeverb: { enabled: true, roomSize: 0.8, damping: 0.22, wet: 0.32, dry: 0.68 },
      delayMix: 0.26, comp: 0.43,
      channelVols: { kick: 0.91, snare: 0.8, hihat: 0.82, bass: 0.85, clap: 0.78 }
    },
    techno: {
      kick: 8600, snare: 7800, hihat: 10800, bass: 1500, clap: 7900,
      drive: 15, fuzz: 0.15, swing: 0.05, humanize: 0.02,
      sidechain: 0.66, sidechainSource: "kick",
      eqLow: 1.6, eqMid: -1.5, eqHigh: 1.2,
      busDrums: 0.98, busMusic: 0.89,
      freeverb: { enabled: false, roomSize: 0.35, damping: 0.55, wet: 0.1, dry: 0.9 },
      delayMix: 0.1, comp: 0.54,
      channelVols: { kick: 0.97, snare: 0.8, hihat: 0.66, bass: 0.85, clap: 0.74 }
    },
    chill: {
      kick: 4000, snare: 3600, hihat: 5400, bass: 900, clap: 3400,
      drive: 7, fuzz: 0.06, swing: 0.22, humanize: 0.11,
      sidechain: 0.2, sidechainSource: "kick",
      eqLow: -1, eqMid: 0.8, eqHigh: -0.5,
      busDrums: 0.9, busMusic: 0.96,
      freeverb: { enabled: true, roomSize: 0.8, damping: 0.3, wet: 0.35, dry: 0.65 },
      delayMix: 0.28, comp: 0.35,
      channelVols: { kick: 0.84, snare: 0.76, hihat: 0.68, bass: 0.82, clap: 0.7 }
    },
    rock: {
      kick: 7000, snare: 7200, hihat: 8600, bass: 1300, clap: 7000,
      drive: 10, fuzz: 0.1, swing: 0.14, humanize: 0.12,
      sidechain: 0.22, sidechainSource: "kick",
      eqLow: 1.2, eqMid: 0.8, eqHigh: 0.8,
      busDrums: 0.96, busMusic: 0.94,
      freeverb: { enabled: true, roomSize: 0.55, damping: 0.38, wet: 0.18, dry: 0.82 },
      delayMix: 0.1, comp: 0.42,
      channelVols: { kick: 0.94, snare: 0.95, hihat: 0.76, bass: 0.92, clap: 0.82 }
    }
  };

  const TONE_OVERRIDES = {
    // ⚠️ FUENTE CANÓNICA PARCIAL: pop/reggaeton/metal/synthwave/drill/hardcore/psytrance/techhouse/deephouse/gabber/hiphop/funkrock/grunge/blues viven en app.js (Object.assign sobre AUTO_COMPOSER_TONE_PROFILES, ~línea 8912) y GANAN por orden de carga. Sus copias de aquí estaban MUERTAS con valores divergentes (trampa de edición) y se borraron 2026-06-12. OJO: las entradas de app.js NO pasan por el post-procesado de este builder (saturationType + drive/fuzz ×0.65).
    // FEEDBACK A OÍDO 07-15 ("se satura demasiado"): drive 8→6, fuzz 0.08→0.05, eqLow 2.2→1.5 (el
    // boost de graves EMPUJABA al saturador transistor), comp 0.52→0.46. El carácter sucio lo siguen
    // dando el kick industrial + yunques/chapa + rumble; la saturación de bus baja de "roto" a "duro".
    // 2ª vuelta a oído: drive 6→5, fuzz 0.05→0.03, eqLow 1.5→1.2. Y "le falta más sonido industrial":
    // el carácter viene de la CHAPA REAL, no del saturador → snare (YUNQUE) 0.85→0.92, hihat (cadenas)
    // 0.66→0.78, perc metálica 0.82 explícita. Menos fuzz de bus, más metal golpeado.
    // 3ª vuelta a oído ("chirría muy agudo, casi hace daño"): cadenas 0.78→0.58 y perc metálica
    // 0.82→0.6 (la chapa AGUDA punzaba); el yunque (medio) se queda 0.88. El "más industrial" lo
    // pone ahora la capa de MAQUINARIA (motor/sierra/martillo/sirena/locomotora — graves/medios).
    // 4ª vuelta a oído ("el bass está muy enterrado"): al quitar saturación se fue el peso — eqLow
    // 1.2→1.8 (el shelf de graves de vuelta a medio camino, sin llegar al 2.2 que saturaba) +
    // bass 0.9→0.94 y bass_synth (el Bass Grinder del blueprint) explícito a 0.9.
    // 5ª vuelta a oído ("no suena bestia/salvaje/BRUTALISTA"): la violencia va en GRAVES/MEDIOS,
    // no en agudos (que dolían) — kick 0.98 + sidechain 0.42→0.56 (el PUMP es la brutalidad),
    // drive 5→6.5 + fuzz 0.06 (grind medio; eqHigh sigue en -2.2 = oscuro), busDrums 1.0, comp 0.5
    // (aplasta), yunque 0.94 (el CLANG del metal).
    // FIX "industrial suena FLOJO, quiero brutalismo de fundición/fábrica sin saturar" (r247): el LUFS
    // total ya era alto (−10, comercial) pero era TODO bajo+kick — lo melódico (instrument/synth_stab
    // medían MUDA a −19/−22dB) y el CLANG METÁLICO (metal-perc/hihat bajados a 0.6/0.58) enterrados. Por
    // eso "flojo en las melodías" y sin fábrica. Sube el metal-perc al frente (yunque/brake-drum = EL
    // sonido de fundición), la melodía brutalista audible, el drone de ambiente de fábrica, hats metálicos
    // presentes; bajo pesado pero LIMPIO (el 4x oversample del máster lo mantiene sin aliasing). eqHigh
    // −2.2→−1.4 (deja respirar el filo metálico sin volverse chillón). El brick-wall da la potencia sin saturar.
    industrial: { _base: 'techno', kick: 6400, snare: 5200, hihat: 8600, bass: 1200, clap: 4800, drive: 6.5, fuzz: 0.06, swing: 0.06, humanize: 0.03, sidechain: 0.66, eqLow: 1.8, eqMid: -2, eqHigh: -1.4, busDrums: 1.0, busMusic: 0.94, freeverb: { enabled: true, roomSize: 0.9, damping: 0.62, wet: 0.3, dry: 0.78 }, delayMix: 0.08, comp: 0.5, channelVols: { kick: 1.0, snare: 0.96, hihat: 0.72, bass: 0.96, bass_synth: 0.92, clap: 0.78, instrument: 0.9, lead: 0.9, synth_stab: 0.82, drone: 0.7, perc: 0.88 } },
    house: { _base: 'electronic', kick: 7200, snare: 6200, hihat: 9400, bass: 1800, clap: 7000, drive: 10, fuzz: 0.1, swing: 0.18, humanize: 0.12, sidechain: 0.62, eqLow: 0.5, eqHigh: 1, busDrums: 0.96, busMusic: 0.94, freeverb: { enabled: true, roomSize: 0.65, damping: 0.3, wet: 0.16, dry: 0.78 }, delayMix: 0.2, comp: 0.46, channelVols: { kick: 0.94, snare: 0.82, hihat: 0.82, bass: 0.86, clap: 0.75, instrument: 0.70 } },   // hihat 0,76→0,6 (10-11): «las escobillas suenan demasiado» · 0,6→0,82 (10-21): la bajada era por las ESCOBILLAS y desde el 10-14 house lleva el charles 909 (KIT_909_HOUSE); medido con --solo=hihat: pico −12 dBFS frente a −6 en techno con el mismo kit, y en el espectrograma de la intro no había nada por encima de 1 kHz. El usuario (10-21): «arregla el charles de house en la intro»
    // sidechain 0,22→0,55 (oído 2026-08-07 "la percusión va por un lado y los sintes por
    // otro"): heredaba el 0,22 del template base — casi sin pump. El PUMP es el pegamento
    // del techno: los sintes respiran CON el kick. 0,55 = club; hardtechno sigue en 0,72.
    techno: { _base: 'techno', kick: 8400, snare: 7600, hihat: 10500, bass: 1600, clap: 7800, eqHigh: 1.5, sidechain: 0.68, /* 0.55→0.68 (09-17, "falta contundencia"): con pad, cama y bajo rodante sonando, el bombo necesita abrirse hueco */ freeverb: { enabled: false, roomSize: 0.45, damping: 0.5, wet: 0.1, dry: 0.88 }, /* REVERTIDO 2026-08-25 (oído: "toda la música con efecto iglesia"): techno es SECO por diseño y `enabled:true` ENCIENDE el freeverb GLOBAL (apply-mix-enhancements hace click en el botón), que luego contamina a todos los géneros siguientes. Los valores quedan por si una cara quiere activarlo explícitamente algún día. */ channelVols: {
      // EN TECHNO MANDA LA PERCUSIÓN (2026-08-30, oído: "la percusión tenía que ser lo más
      // potente y hay sintes como el dark chord y el pluck que suenan muy altos y cambian
      // mucho el género"). El perfil declaraba nivel para kick/snare/hihat/bass/clap e
      // `instrument`… y NADA MÁS: `chords`, `arp`, `pad`, `texture` y `synth_stab` caían al
      // genérico. Por eso las correcciones de MIX_CONVERGE_DB (protagonista −4,5 dB,
      // colchón −2) no los tocaban: esas pistas no son ni protagonista ni colchón.
      // Y en techno el mismo timbre está TRES veces (instrument, chords y arp son `pluck`),
      // así que sin nivel propio se suman en un muro que tapa la batería.
      // Los sintes de acompañamiento bajan con decisión —quedarse corto es el error de
      // siempre— y la percusión sube a primer plano, que es el idioma del género.
      // hihat 0,78 → 0,92 y clap 0,82 → 0,95 (2026-10-05): son las ÚNICAS pistas con 2-6 kHz en techno (medido en solo) y la
      // mezcla iba 10 dB por debajo del techno real en esa banda; subirlas movió la presencia +6,6 dB en directo.
      kick: 1.0, snare: 0.86, hihat: 0.92, clap: 0.95, perc: 0.86, bass: 0.90,
      // 09-17 "aplatanado, sin furia, parece techno ambient": medido, la CAMA (drone) sonaba 10 dB por encima
      // del bombo en el groove. Cama 0.42→0.14 y pad 0.50→0.38; la música entera cede ante la batería (busMusic).
      instrument: 0.52, chords: 0.46, arp: 0.48, pad: 0.38, texture: 0.14, synth_stab: 0.52,
    }, busMusic: 0.82 },
    // hardtechno: techno de Detroit y minimal + ultratumba — agresivo LIMPIO pero OSCURO.
    // eqHigh ligeramente negativo (-0.5) para quitar brillo excesivo, hihat
    // cutoff bajado a 8500Hz (menos "ts-ts" aguditos, mas "kkr"). Bass a
    // 950Hz (rango sub-bass + low-mid sin embarrar). El punch viene del
    // kick + velocity accents, la oscuridad viene del EQ.
    // eqMid −1,8 → 0,6 (2026-11-10, el usuario: «los medios y bajos no se escuchan mucho»): la oscuridad se pagaba dos
    // veces, aquí y en el EQ del máster (mastering-chain, −1,2 → 1). Ficha contra 7 grabaciones: 1 kHz +1,7 dB en las
    // dos caras medidas, y la industrial entra en el rango (−19,1; mínimo de las referencias −19,2).
    hardtechno: { _base: 'techno', kick: 8400, snare: 7600, hihat: 8500, bass: 950, clap: 6800, drive: 6, fuzz: 0.06, swing: 0.04, humanize: 0.01, sidechain: 0.72, eqLow: 1.4, eqMid: 0.6, eqHigh: -1.3, busMusic: 0.90, freeverb: { enabled: true, roomSize: 0.62, damping: 0.4, wet: 0.16, dry: 0.86 }, delayMix: 0.12, comp: 0.5, channelVols: { kick: 0.98, snare: 0.86, hihat: 0.88, bass: 0.92, clap: 0.82 } },
    trance: { _base: 'trance', kick: 8800, snare: 8600, hihat: 11200, bass: 2200, clap: 9000, freeverb: { enabled: true, roomSize: 0.78, damping: 0.25, wet: 0.30, dry: 0.70 }, delayMix: 0.32, comp: 0.44, channelVols: { kick: 0.92, snare: 0.82, hihat: 0.80, bass: 0.86, clap: 0.80, instrument: 0.84, lead: 0.78, arp: 0.80, pad: 0.82, synth_stab: 0.74, chords: 0.74 } },
    // PSYTRANCE: sin entrada propia caía al perfil de trance SIN capas melódicas declaradas → arp/pad
    // ENTERRADAS (mismo bug medido en goa: sin channelVol = sin piso de audibilidad). El arp psy ES el
    // motor del género → un pelín más alto que en trance; bass domado (el rolling apila energía).
    psytrance: { _base: 'trance', kick: 8700, snare: 8800, hihat: 11400, bass: 2000, clap: 9100, sidechain: 0.56, eqMid: 0.8, eqHigh: 1.1, freeverb: { enabled: true, roomSize: 0.74, damping: 0.22, wet: 0.32, dry: 0.68 }, delayMix: 0.30, comp: 0.44, channelVols: { kick: 0.92, snare: 0.78, hihat: 0.82, bass: 0.80, clap: 0.76, instrument: 0.74, lead: 0.78, arp: 0.82, pad: 0.70, synth_stab: 0.76, chords: 0.70 } },
    goa: { _base: 'trance', kick: 8600, snare: 9000, hihat: 11400, bass: 2100, clap: 9200, sidechain: 0.54, eqMid: 1, eqHigh: 1.2, busDrums: 0.92, freeverb: { enabled: true, roomSize: 0.78, damping: 0.2, wet: 0.35, dry: 0.65 }, delayMix: 0.28, comp: 0.42, channelVols: { kick: 0.90, snare: 0.78, hihat: 0.84, bass: 0.78, clap: 0.76, instrument: 0.74, lead: 0.76, arp: 0.78, pad: 0.72, synth_stab: 0.76, chords: 0.70 } },
    // FIX "dnb se vuelve loco, los sintes tapan la percusión" (r245): eval:balance mostraba supersaw(lead)
    // y reese(bass_synth) POR ENCIMA del grupo de percusión con centroide ~7.4kHz (brillante y áspero).
    // El perfil no bajaba NINGÚN sinte (dubstep sí). Cura: channelVols que bajan lead/pad/chords/arp bajo
    // la percusión (el bass_synth reese se mantiene presente = identidad del género, pero sin gritar),
    // hats/snare arriba para que el ritmo corte, sidechain 0.65→0.74 (el kick TALLA su hueco en los sintes),
    // busMusic 0.88→0.80 y eqHigh 1.5→0.8 (menos top áspero que enmascara). Knobs: los valores del perfil.
    drumandbass: { _base: 'techno', kick: 6500, snare: 8800, hihat: 11800, bass: 1200, clap: 8400, drive: 9, fuzz: 0.1, swing: 0.04, sidechain: 0.74, sidechainSource: "kick-snare", eqLow: 2.0, eqMid: -0.5, eqHigh: 0.8, busDrums: 1.0, busMusic: 0.80, freeverb: { enabled: false, roomSize: 0.6, damping: 0.35, wet: 0.14, dry: 0.84 }, /* REVERTIDO 2026-08-25: mismo motivo que techno (el freeverb es GLOBAL) */ delayMix: 0.1, comp: 0.58, channelVols: { kick: 1.0, snare: 0.98, hihat: 0.86, bass: 0.86, clap: 0.74, lead: 0.64, bass_synth: 0.8, pad: 0.6, chords: 0.64, arp: 0.62, instrument: 0.66 } },
    trap: { _base: 'electronic', kick: 7600, snare: 7000, hihat: 9800, bass: 1100, clap: 6200, drive: 12, fuzz: 0.12, swing: 0.22, humanize: 0.08, sidechain: 0.46, eqLow: 1.4, eqMid: -1, eqHigh: 1, freeverb: { enabled: true, roomSize: 0.48, damping: 0.35, wet: 0.12, dry: 0.82 }, delayMix: 0.08, channelVols: { kick: 0.94, snare: 0.86, hihat: 0.88, bass: 0.94, clap: 0.80 } },
    dubstep: { _base: 'techno', kick: 9000, snare: 8200, hihat: 10400, bass: 900, clap: 7600, fuzz: 0.12, swing: 0.12, humanize: 0.05, sidechain: 0.80, sidechainSource: "kick-snare", eqLow: 1.4, eqHigh: 0, freeverb: { enabled: false, roomSize: 0.75, damping: 0.45, wet: 0.15, dry: 0.82 }, /* REVERTIDO 2026-08-25: mismo motivo que techno (el freeverb es GLOBAL) */ delayMix: 0.13, comp: 0.56, channelVols: { reese: 0.62, bass_synth: 0.92, kick: 0.96, snare: 0.9, hihat: 0.66, bass: 0.86, clap: 0.76, instrument: 0.66, lead: 0.62, synth_stab: 0.7, pad: 0.64, chords: 0.66 } },   // 2026-09-02 'el reese tapa todo': sidechain 0.68→0.80, reese 0.62 en el mezclador
    lofi: { _base: 'chill', kick: 4200, snare: 3800, hihat: 5600, clap: 3600, drive: 8, fuzz: 0.08, swing: 0.28, humanize: 0.12, sidechain: 0.25, eqLow: -0.8, eqMid: 1.2, eqHigh: -1.2, freeverb: { enabled: true, roomSize: 0.72, damping: 0.4, wet: 0.30, dry: 0.70 }, delayMix: 0.25, comp: 0.38, channelVols: { kick: 0.88, snare: 0.80, hihat: 0.72, bass: 0.74, clap: 0.74, instrument: 0.92 } }, // bass 0.86→0.74 + instrument 0.92 (barrido 2026-07-09: bajo ATRONA y piano MUDA bajo el hiss)
    // Urban: faltaban (caían a genérico). reggaeton/hiphop cálidos con swing; drill oscuro; synthwave/edm grandes.
    edm: { _base: 'trance', kick: 8400, snare: 8600, hihat: 11000, bass: 2000, clap: 8800, sidechain: 0.62, freeverb: { enabled: true, roomSize: 0.72, damping: 0.26, wet: 0.24, dry: 0.74 }, /* festival: sala grande y brillante, menos que trance base */ channelVols: { kick: 0.92, snare: 0.82, hihat: 0.84, bass: 0.90, clap: 0.78 } },
    ambient: { _base: 'chill', kick: 3800, snare: 3400, hihat: 5200, bass: 920, clap: 3200, drive: 5, fuzz: 0.03, swing: 0.12, humanize: 0.08, sidechain: 0.08, eqLow: -1.2, eqMid: 0.6, eqHigh: 0.2, busDrums: 0.50, freeverb: { enabled: true, roomSize: 0.94, damping: 0.12, wet: 0.52, dry: 0.48 }, delayMix: 0.40, comp: 0.28, channelVols: { kick: 0.52, snare: 0.44, hihat: 0.48, bass: 0.72, clap: 0.40 } },  // MÁS LIGERO: batería retirada (busDrums 0.88→0.5, kick/snare bajos) — el ambient casi sin ritmo
    chillout: { _base: 'chill', channelVols: { kick: 0.80, snare: 0.72, hihat: 0.66, bass: 0.80, clap: 0.68 } },
    rock: { _base: 'rock', drive: 13, fuzz: 0.10, channelVols: { kick: 0.90, snare: 0.88, hihat: 0.72, bass: 0.86, clap: 0.80, instrument: 0.68 } },
    // funkrock: menos drive y MÁS bajo — el groove lo lleva el bajo slap, no el muro.
    funkrock: { _base: 'rock', drive: 9, fuzz: 0.04, eqMid: 1.3, eqHigh: 1.2, channelVols: { kick: 0.90, snare: 0.90, hihat: 0.80, bass: 0.96, clap: 0.78, instrument: 0.70 } },
    // grunge: fuzz alto y medios hundidos; batería pesada por delante de la guitarra.
    grunge: { _base: 'rock', drive: 16, fuzz: 0.24, eqLow: 1.2, eqMid: 0.72, eqHigh: 0.9, channelVols: { kick: 0.94, snare: 0.94, hihat: 0.68, bass: 0.90, clap: 0.74, instrument: 0.64 } },
    punk: { _base: 'rock', kick: 7800, snare: 7400, hihat: 9400, bass: 1250, clap: 7000, drive: 18, fuzz: 0.16, swing: 0.04, humanize: 0.14, sidechain: 0.2, eqMid: 1.8, eqHigh: 1.6, busMusic: 0.92, freeverb: { enabled: true, roomSize: 0.4, damping: 0.5, wet: 0.12, dry: 0.88 }, delayMix: 0.05, comp: 0.5, channelVols: { kick: 0.96, snare: 0.98, hihat: 0.80, bass: 0.94, clap: 0.84, instrument: 0.65 } },
    // reggae RE-MEZCLADO (oído 07-20 "trompetas bajas y nasales, guitarras y bajo
    // durmiéndose"): eqMid 0.4 era un vaciado de medios extremo (la trompeta perdía el
    // cuerpo = "nasal") → 0.9; swing 0.24 retrasaba TODOS los contratiempos — y el
    // skank y el bajo VIVEN ahí → arrastraban ("se duermen") → 0.10 (lo laid-back lo
    // pone el one drop, no el swing); brass 0.6 → 0.85 y keys (¡el canal de la
    // TROMPETA líder!) FALTABA en channelVols → 0.92; eqLow 2.2 → 1.8 (dub presente
    // sin enlodar el skank).
    reggae: { _base: 'chill', kick: 5000, snare: 5600, hihat: 7600, bass: 1100, clap: 5800, drive: 7, fuzz: 0.05, swing: 0.10, humanize: 0.11, sidechain: 0.28, eqLow: 1.8, eqMid: 0, eqHigh: 1.6, busDrums: 0.95, busMusic: 0.98, freeverb: { enabled: true, roomSize: 0.75, damping: 0.28, wet: 0.32, dry: 0.68 }, delayMix: 0.22, comp: 0.42, channelVols: { kick: 0.94, snare: 0.90, hihat: 0.84, bass: 0.98, clap: 0.72, instrument: 0.92, keys: 0.92, brass: 0.85, organ: 0.72, guitar_rhythm: 0.50 } }, /* organ 0.58: el bubble burbujea DETRÁS del skank (2026-08-24) · guitar_rhythm 0.50 (2026-08-26): SIN entrada caía al default ~0.7 y con el snap del balance el skank ATRONABA (+18.7 dB sobre objetivo medido con track-balance) — el skank es un chop percusivo detrás del bajo, no un muro */   // 2026-09-03 'lento y apagado': kick/caja arriba, órgano 0.72, sidechain 0.28 (bombea), más aire
    // ska: mismos dos vicios en menor grado — swing 0.16→0.08 (los upbeats rápidos van
    // rectos) y brass 0.6→0.9 + keys añadido (los vientos SON el lead del ska).
    ska: { _base: 'rock', kick: 6600, snare: 7000, hihat: 8400, bass: 1450, clap: 6800, drive: 10, fuzz: 0.08, swing: 0.08, humanize: 0.08, sidechain: 0.18, eqMid: 0, eqHigh: 1.6, busDrums: 0.97, busMusic: 0.98, freeverb: { enabled: true, roomSize: 0.6, damping: 0.32, wet: 0.22, dry: 0.78 }, delayMix: 0.14, comp: 0.36, channelVols: { kick: 0.94, snare: 0.96, hihat: 0.84, bass: 0.9, clap: 0.86, instrument: 0.92, keys: 0.92, brass: 0.9, organ: 0.55, guitar_rhythm: 0.82 } /* guitar_rhythm 0.82 (2026-08-26): el skank ENTERRADO −4.6 en track-balance — en ska el contratiempo ES el género (al contrario que reggae 0.50, donde va detrás del bajo) */ }, /* organ 0.55: bubble discreto bajo los vientos (2026-08-24) */
    // BALKANBEATS: producción de FUSIÓN — metales cálidos del balkan (brillo eqHigh, comp media) +
    // firma DUB (delayMix alto 0.24, sidechain moderado 0.3 que bombea con el kick breakbeat).
    // bass 0.95→0.70 (2026-08-26, oído: "el bajo de cuerda tapa y machaca todo"). El 0.95
    // se afinó con la bass_synth fantasma sonando: el guardián de graves (lowEndGuardMul,
    // 2 bass-like → ×0,707) recortaba −3 dB que desaparecieron al matar la fantasma
    // (2be0bf9f) — el bajo subió +3 dB de golpe. 0.70 ≈ el nivel efectivo que se oía
    // bien mientras se afinaba el género (0.95×0,707), redondeado un pelo abajo.
    fusion: { _base: 'rock', kick: 7000, snare: 6000, hihat: 8000, bass: 1100, clap: 6400, drive: 8, fuzz: 0.08, swing: 0.07, humanize: 0.05, sidechain: 0.82, eqLow: 1.8, eqMid: 0.4, eqHigh: 0.5, busDrums: 1.0, busMusic: 0.92, freeverb: { enabled: true, roomSize: 0.62, damping: 0.30, wet: 0.16, dry: 0.84 }, delayMix: 0.18, comp: 0.48, channelVols: { kick: 1.0, snare: 0.88, hihat: 0.80, bass: 0.92, clap: 0.82, instrument: 0.90, lead: 0.92, brass: 0.88, keys: 0.72, chords: 0.72, guitar_rhythm: 0.66, pad: 0.56, synth_pad: 0.56, synth_stab: 0.60, arp: 0.62, perc: 0.62 } }, // 09-02 tarde 'pegada y armonía': sidechain 0.82 (el kick hunde todo), arp/stab abajo (aire al bombo), chords/pad arriba (el acorde sostiene) // 2026-09-02 'chirría': eqHigh 1.2→0.5 y eqLow 1.4→1.8 (el filo va en batería y bajo), sidechain 0.72, reverb más corta
    balkanbeats: { _base: 'rock', kick: 6800, snare: 6400, hihat: 8200, bass: 1200, clap: 6600, drive: 9, fuzz: 0.06, swing: 0.18, humanize: 0.12, sidechain: 0.30, eqLow: 1.6, eqMid: 0, eqHigh: 1.4, busDrums: 0.96, busMusic: 0.95, freeverb: { enabled: true, roomSize: 0.7, damping: 0.28, wet: 0.26, dry: 0.74 }, delayMix: 0.24, comp: 0.42, channelVols: { kick: 0.92, snare: 0.86, hihat: 0.80, bass: 0.92, clap: 0.80, instrument: 0.92 } },
    // ASIANDUB: motor dnb/jungle (sidechain fuerte, sub pesado, kick agudo) + firma DUB (delayMix alto)
    // + filo de guitarra (drive). Medios con algo de hueco (eqMid −) para que la guitarra/cuerda respiren.
    asiandub: { _base: 'electronic', kick: 8200, snare: 7000, hihat: 9400, bass: 1000, clap: 6400, drive: 14, fuzz: 0.14, swing: 0.06, humanize: 0.05, sidechain: 0.50, eqLow: 0.3, eqMid: -0.5, eqHigh: 1.0, busDrums: 0.98, busMusic: 0.92, freeverb: { enabled: true, roomSize: 0.78, damping: 0.26, wet: 0.30, dry: 0.70 }, delayMix: 0.38, comp: 0.50, channelVols: { kick: 0.48, snare: 0.86, hihat: 0.70, bass: 0.96, clap: 0.76, instrument: 0.90 } },   // BOMBO 0.96→0.48 Y eqLow 1.8→0.3 (2026-09-30, oído: "en asian se oye denso, sucio, los medios graves"): el bombo es el ge del bayan (tabla), un bum en 85 Hz, no el kick agudo de dnb para el que se calibró; a solas sonaba casi tan fuerte como la mezcla y el 71 % de la energía caía en 60-120 Hz. Medido (steppers): 60-120 71→45-59 %, 500 Hz-4 kHz 9→17-25 %. ECO DE DUB (2026-08-05): tenía MENOS delay (0.22) y menos reverb que jungle — siendo el DUB de la casa. El eco largo no es un adorno aquí: es el instrumento principal del género (el dub jamaicano de mesa mezclaba CON la unidad de delay).
    // jungle: swing ALTO (el shuffle del break), caja sobre bombo, delay dub generoso.
    // kick 7800→4600 (oído 2026-08-25, "suena a máquina de escribir"): heredaba el "kick
    // agudo" del motor dnb, y con el patrón troceado (8 golpes/compás a 165 BPM) el clic
    // brillante se volvía tecleo. El kick del break es sordo y con cuerpo; el peso ya lo
    // pone el sub a medio tiempo.
    jungle: { _base: 'electronic', kick: 4600, snare: 8600, hihat: 9200, bass: 850, clap: 6200, drive: 11, fuzz: 0.10, swing: 0.16, humanize: 0.10, sidechain: 0.35, eqLow: 2.1, eqMid: -0.6, eqHigh: 0.9, busDrums: 1.0, busMusic: 0.90, freeverb: { enabled: true, roomSize: 0.66, damping: 0.35, wet: 0.20, dry: 0.80 }, delayMix: 0.30, comp: 0.45, channelVols: { kick: 0.88, snare: 0.94, hihat: 0.74, bass: 0.80, clap: 0.70, instrument: 0.88 } },
    // raggamuffin: BASE seca y frontal (riddim digital sin ambiente); bombo y bajo protagonistas.
    // El DUB no es del género entero sino de la cara 'dubwise' de raggaFamily (subgenre:'dub'): el
    // bloque DUB_ECHO de recipeSpaceShape drena delay+reverb SOLO en esa canción → riddim seco por
    // defecto, dub espacioso cuando sale esa receta. Mantiene las dos identidades del ragga.
    raggamuffin: { _base: 'electronic', kick: 8000, snare: 7400, hihat: 9000, bass: 900, clap: 6600, drive: 9, fuzz: 0.12, swing: 0.10, humanize: 0.08, sidechain: 0.42, eqLow: 2.0, eqMid: -0.3, eqHigh: 0.8, busDrums: 0.98, busMusic: 0.92, freeverb: { enabled: true, roomSize: 0.72, damping: 0.40, wet: 0.26, dry: 0.76 }, delayMix: 0.34, comp: 0.45, channelVols: { keys: 0.90, chords: 0.78, melody: 0.92, pad: 0.50, guitar_rhythm: 0.55, kick: 0.94, snare: 0.88, hihat: 0.72, bass: 1.0, clap: 0.74, instrument: 0.90} },   // 2026-09-03 'más cuerpo/más dub': sidechain 0.42 (el sub bombea con el kick), sala de dub, faders de las pistas nuevas
    // GYPSYSWING: SWING fuerte (0.32 = el lilt manouche) + brillo de metales/cuerda (eqHigh) + groove
    // electro (sidechain leve, delay corto). Producción de banda cálida, no electrónica dura.
    gypsyswing: { _base: 'rock', kick: 6400, snare: 6800, hihat: 8600, bass: 1300, clap: 6400, drive: 8, fuzz: 0.05, swing: 0.32, humanize: 0.13, sidechain: 0 /* 29-09: sin bombeo, no es electrónica */, eqLow: 1.2, eqMid: 0, eqHigh: 1.6, busDrums: 0.96, busMusic: 0.96, freeverb: { enabled: true, roomSize: 0.62, damping: 0.30, wet: 0.20, dry: 0.80 }, delayMix: 0.16, comp: 0.40, channelVols: { kick: 0.90, snare: 0.88, hihat: 0.82, bass: 0.90, clap: 0.80, instrument: 0.92 } },
    // PERCUSIÓN AUDIBLE (2026-08-10, "kick, snare y hihat en flamenco están tan bajos que
    // ni se escuchan"). Medido: el bus de percusión estaba en 0,58 cuando TODOS sus vecinos
    // de banda van a 0,92-0,97 (reggae 0,95, ska 0,97, funk 0,95, salsa 0,96, jazz 0,92), y
    // encima el kick y las palmas llevaban recorte propio — acumulado, el cajón sonaba ~8 dB
    // y las palmas ~10 dB por debajo de lo normal, con el grupo (drums) a −37,5 dB frente a
    // los −32 del bajo. La intención original ("guitarra al frente, palmas+cajón ACOMPAÑAN")
    // es correcta y se conserva: la percusión sube a acompañar de verdad, no a mandar.
    // Las PALMAS son seña de identidad del palo, no relleno: suben más que el cajón.
    //
    // Y `snare: 0.0` ERA UNA BOMBA DE RELOJERÍA. En flamenco ese canal NO lleva una caja:
    // flamenco-idiom enruta el rol snare al SLAP DE LA TAPA del cajón (banco tapa-de-madera,
    // verificado sonando: 68 disparos en 60 s, banco cacheado desde t≈10 s). El cero se puso
    // pensando en la caja de batería —el nombre del canal engaña— y hoy no hace daño solo
    // porque nadie llega a escribir ese fader (medido: 0 escrituras, se queda en su 0,80 por
    // defecto). El día que ese aplicador funcione, el cajón se queda sin tapa. El hihat SÍ se
    // queda en 0: ahí el idiom vacía el patrón de verdad, no hay nada que oír.
    flamenco: { _base: 'rock', kick: 5200, snare: 6000, hihat: 6800, bass: 1350, clap: 5600, drive: 0.5, fuzz: 0.0, swing: 0.0, humanize: 0.16, sidechain: 0.10, eqLow: 1.05, eqMid: 0.45, eqHigh: 0.85, busDrums: 0.86, busMusic: 1.0, freeverb: { enabled: true, roomSize: 0.42, damping: 0.34, wet: 0.10, dry: 0.90 }, delayMix: 0.07, comp: 0.24, channelVols: { kick: 0.72, snare: 0.68, hihat: 0.0, bass: 0.84, clap: 0.64, instrument: 1.0, lead: 1.0 } }, // GUITARRA al frente con mas cuerpo: menos brillo global y mas medio/low-mid; palmas+cajón ACOMPAÑAN. OJO: guitar_rhythm lo reescribe applyFlamencoSectionDynamics.
    dark: { _base: 'electronic', kick: 5600, snare: 5200, hihat: 7600, bass: 980, clap: 4600, drive: 14, fuzz: 0.16, swing: 0 /* 0,1 → 0 (12-13): el swing es el balanceo que hace bailar alegre; el miedo es rígido, de máquina */, humanize: 0.04, sidechain: 0.7 /* 0,52 → 0,7 (12-12): el bombo manda */, eqLow: 1, eqMid: -1.5, eqHigh: -0.5, busMusic: 0.92, freeverb: { enabled: true, roomSize: 0.88, damping: 0.18, wet: 0.38, dry: 0.62 }, delayMix: 0.25, comp: 0.50, channelVols: { kick: 0.92, snare: 0.78, hihat: 0.64, bass: 0.96, clap: 0.74 } },   // OJO, NO AÑADAS AQUÍ VOLÚMENES MELÓDICOS (probado 2026-08-11): en los electrónicos el respirador de run-bar es el gobernador dominante de lead/instrument/pad/chords/strings y PISA estos valores. Medido: declaré lead 0,80 / instrument 0,62 / pad 0,50 y los faders reales siguieron en 0,73 / 0,80 / 0,66. Ni siquiera los de percusión llegan tal cual (kick 0,92 declarado → 0,82 real). Para mover lo melódico de un electrónico, la palanca que SÍ llega a la voz es MIX_CONVERGE_DB (verificado con un espía sobre getMixConvergeMul).
    mixed: { _base: 'electronic', kick: 7600, snare: 7000, hihat: 9800, bass: 1500, clap: 7000, swing: 0.12, sidechain: 0.50, eqLow: 0, eqMid: 0, eqHigh: 0, delayMix: 0.16, comp: 0.50, channelVols: { kick: 0.94, snare: 0.86, hihat: 0.78, bass: 0.92, clap: 0.82 } },
    // --- Géneros de BANDA que antes caían a `mixed` (swing 0.12 / humanize 0.05) y
    //     sonaban rígidos/"de cuadrícula". Estos respiran: swing/humanize por género
    //     para que getStepTiming dé micro-timing y feel (jazz/funk/blues swung).
    //     Reversible: basta restaurar
    //     swing/humanize a los valores de `mixed` para volver al estado previo. ---
    jazz: { _base: 'rock', kick: 5400, snare: 5400, hihat: 6800, bass: 1150, clap: 5600, drive: 7, fuzz: 0.05, swing: 0.58, humanize: 0.19, sidechain: 0.14, eqLow: 0.4, eqMid: 0, eqHigh: 0.6, busDrums: 0.92, busMusic: 0.97, freeverb: { enabled: true, roomSize: 0.62, damping: 0.34, wet: 0.22, dry: 0.78 }, delayMix: 0.12, comp: 0.34, channelVols: { kick: 0.82, snare: 0.8, hihat: 0.78, bass: 0.9, clap: 0.62, instrument: 0.72 } }, /* instrument 0.92→0.72 (2026-08-26): el rhodes de comping ATRONABA +15.5 dB sobre objetivo (track-balance) en cuanto el snap del balance hizo VALER la tabla — el comping acompaña, no tapa; los solos por turnos ya llevan su propio realce */
    // DISCO: recto (el swing es del funk, no del four-on-the-floor de Philadelphia), charles brillante y alto — el
    // abierto en el contratiempo es su firma —, poca bomba de sidechain (es una banda) y sala grande para las cuerdas.
    disco: { _base: 'rock', kick: 6800, snare: 6600, hihat: 9600, bass: 1400, clap: 6800, drive: 7, fuzz: 0.03, swing: 0.06, humanize: 0.10, sidechain: 0.14, eqLow: 1.0, eqMid: 0, eqHigh: 0.9, busDrums: 0.95, busMusic: 0.96, freeverb: { enabled: true, roomSize: 0.62, damping: 0.32, wet: 0.20, dry: 0.84 }, delayMix: 0.14, comp: 0.45, channelVols: { kick: 0.94, snare: 0.84, hihat: 0.86, bass: 0.94, clap: 0.8, instrument: 0.86 } },
    funk: { _base: 'rock', kick: 6400, snare: 6800, hihat: 8400, bass: 1300, clap: 6600, drive: 9, fuzz: 0.07, swing: 0.22, humanize: 0.13, sidechain: 0.2, eqLow: 1.0, eqMid: 0, eqHigh: 0.8, busDrums: 0.95, busMusic: 0.96, freeverb: { enabled: true, roomSize: 0.55, damping: 0.34, wet: 0.20, dry: 0.84 }, delayMix: 0.16, comp: 0.4, channelVols: { kick: 0.92, snare: 0.86, hihat: 0.78, bass: 0.94, clap: 0.78, instrument: 0.88 } },
    hardrock: { _base: 'rock', kick: 7600, snare: 7600, hihat: 9200, bass: 1300, clap: 7200, drive: 9 /* 18 → 9 (12-16): como metal, el drive del máster aplastaba los medios contra el muro de guitarras; ver el tono de metal en auto-composer-genre-extensions.js */, fuzz: 0.16, swing: 0.06, humanize: 0.07, sidechain: 0.26, eqLow: 1.2, eqMid: 0.6, eqHigh: 1.0, busDrums: 0.96, busMusic: 0.93, freeverb: { enabled: true, roomSize: 0.5, damping: 0.42, wet: 0.14, dry: 0.86 }, /* más seco que el rock base: el muro manda */ channelVols: { kick: 0.94, snare: 0.92, hihat: 0.76, bass: 0.92, clap: 0.8, instrument: 0.66 } },
    // funk → salsa / latin / soul (base rock, percusión orgánica con swing)
    salsa: { _base: 'rock', kick: 6400, snare: 6600, hihat: 8200, bass: 1300, clap: 6400, drive: 10, fuzz: 0.06, swing: 0.1, humanize: 0.12, sidechain: 0.2, eqMid: 0, eqHigh: 1.8, busDrums: 0.96, busMusic: 0.96, freeverb: { enabled: true, roomSize: 0.62, damping: 0.3, wet: 0.26, dry: 0.74 }, delayMix: 0.18, comp: 0.42, channelVols: { kick: 0.9, snare: 0.86, hihat: 0.92, bass: 0.9, clap: 0.84, instrument: 0.92, brass: 0.88, chords: 0.86 } },
    latin: { _base: 'rock', kick: 6400, snare: 6600, hihat: 8200, bass: 1300, clap: 6400, drive: 10, fuzz: 0.06, swing: 0.1, humanize: 0.1, sidechain: 0.2, eqMid: 0, eqHigh: 1.7, busDrums: 0.96, busMusic: 0.96, freeverb: { enabled: true, roomSize: 0.52, damping: 0.32, wet: 0.2, dry: 0.8 }, delayMix: 0.16, comp: 0.42, channelVols: { kick: 0.9, snare: 0.86, hihat: 0.92, bass: 0.9, clap: 0.84, instrument: 0.92, brass: 0.88, chords: 0.86 } },
    soul: { _base: 'rock', kick: 5400, snare: 5800, hihat: 7200, bass: 1100, clap: 6000, drive: 8, fuzz: 0.04, swing: 0.24, humanize: 0.13, sidechain: 0.18, eqLow: 0.8, eqMid: 0, eqHigh: 0.5, busDrums: 0.94, busMusic: 0.96, freeverb: { enabled: true, roomSize: 0.58, damping: 0.3, wet: 0.28, dry: 0.76 }, delayMix: 0.18, comp: 0.32, channelVols: { kick: 0.88, snare: 0.82, hihat: 0.76, bass: 0.92, clap: 0.78, instrument: 0.9 } },
    // gospel: backbeat rotundo y PALMAS (el 2 y el 4 los marca la congregación, no el charles).
    gospel: { _base: 'rock', kick: 5200, snare: 6000, hihat: 7000, bass: 1050, clap: 6400, drive: 6, fuzz: 0.02, swing: 0.18, humanize: 0.16, sidechain: 0.12 },
    // country: caja seca con escobillas o backbeat sencillo; nada de sidechain ni fuzz.
    country: { _base: 'rock', kick: 5000, snare: 6200, hihat: 7400, bass: 900, clap: 5200, drive: 5, fuzz: 0.01, swing: 0.14, humanize: 0.15, sidechain: 0.06 },
    // rnb: bombo profundo, caja con cuerpo y charles rápido (la herencia del hiphop).
    rnb: { _base: 'rock', kick: 5600, snare: 5600, hihat: 8200, bass: 1150, clap: 6200, drive: 7, fuzz: 0.03, swing: 0.22, humanize: 0.14, sidechain: 0.16 },
    // jazz → bossanova (base chill, cálido y suave)
    bossanova: { _base: 'chill', kick: 4400, snare: 4000, hihat: 6000, bass: 1000, clap: 3800, drive: 7, fuzz: 0.05, swing: 0.24, humanize: 0.12, sidechain: 0.16, eqLow: -0.5, eqMid: 0, eqHigh: 0.2, busDrums: 0.9, busMusic: 0.97, freeverb: { enabled: true, roomSize: 0.7, damping: 0.32, wet: 0.28, dry: 0.72 }, delayMix: 0.2, comp: 0.34, channelVols: { kick: 0.82, snare: 0.76, hihat: 0.72, bass: 0.74 /* 0.86→0.74 barrido 07-09: contrabajo ATRONA +7 */, clap: 0.68, instrument: 0.9 } },
    // arabic → indian (base electronic, ornamental con reverb)
    indian: { _base: 'electronic', kick: 5200, snare: 5400, hihat: 7400, bass: 1100, clap: 5000, drive: 8, fuzz: 0.06, swing: 0.14, humanize: 0.08, sidechain: 0.2, eqLow: 0.5, eqMid: 0, eqHigh: 0.6, busDrums: 0.92, busMusic: 0.96, freeverb: { enabled: true, roomSize: 0.8, damping: 0.24, wet: 0.34, dry: 0.66 }, delayMix: 0.22, comp: 0.38, channelVols: { kick: 0.86, snare: 0.78, hihat: 0.72, bass: 0.86, clap: 0.7, instrument: 0.9 } },
    nativeamerican: { _base: 'chill', kick: 3400, snare: 3000, hihat: 5200, bass: 900, clap: 3000, drive: 2, fuzz: 0.02, swing: 0.08, humanize: 0.14, sidechain: 0.05, eqLow: -0.5, eqMid: 0, eqHigh: 0.4, busDrums: 0.7, busMusic: 1.0, freeverb: { enabled: true, roomSize: 0.9, damping: 0.16, wet: 0.5, dry: 0.6 }, delayMix: 0.2, comp: 0.24, channelVols: { kick: 0.55, snare: 0.4, hihat: 0.42, bass: 0.3, clap: 0.3, instrument: 0.9, lead: 0.82 } },
    // ambient → classical / orchestral / newage (base chill, mucho aire)
    // CLASSICAL: SIN batería de rock (kick/snare/hihat/clap a 0 + busDrums 0) — el kit de
    // rock hacía que "no sonara a clásica". Es una orquesta: cuerda/viento/piano llevan el
    // ritmo. bass 0.78→0.40: el contrabajo (gain de banco 0.85, el más alto) "tapaba todo";
    // en clásica es SOSTÉN grave sutil, no protagonista (a diferencia del walking de jazz).
    // MEDIEVAL: la piedra ES el instrumento. Una catedral románica tiene 6-8 s de cola,
    // así que wet 0.52 (el más alto de los géneros tocados, por encima del 0.42 de
    // orchestral) y roomSize grande. Cero suciedad: drive y fuzz al mínimo del motor,
    // porque no hay nada menos medieval que un armónico de distorsión. eqMid 0 (ver
    // r282: realzar 1200 Hz en acústicos es lo que sonaba a caja).
    medieval: { _base: 'chill', kick: 3600, snare: 4200, hihat: 6800, bass: 700, clap: 4000, drive: 2, fuzz: 0, swing: 0.02, humanize: 0.14, sidechain: 0, eqLow: -0.6, eqMid: 0, eqHigh: 0.5, busDrums: 0.82, busMusic: 1.0, freeverb: { enabled: true, roomSize: 0.92, damping: 0.22, wet: 0.52, dry: 0.62 }, delayMix: 0.06, comp: 0.22, channelVols: { kick: 0.72, snare: 0.62, hihat: 0.48, bass: 0.86, clap: 0.42, instrument: 0.94, lead: 0.94, strings: 0.78, pad: 0.62, chords: 0.72, keys: 0.74 } },
    classical: { _base: 'chill', kick: 3600, snare: 3200, hihat: 5000, bass: 850, clap: 3200, drive: 6, fuzz: 0.05, swing: 0.18, humanize: 0.1, sidechain: 0.14, eqLow: -1.0, eqMid: 0, eqHigh: 0.4, busDrums: 0, busMusic: 1.0, freeverb: { enabled: true, roomSize: 0.84, damping: 0.26, wet: 0.38, dry: 0.70 }, delayMix: 0.22, comp: 0.32, channelVols: { kick: 0, snare: 0, hihat: 0, bass: 0.40, clap: 0, instrument: 0.92 } },
    // perc = TIMBALES (2026-08-26, pista nueva). 0.82: el timbal se OYE en el tutti —es
    // el trueno que sostiene el clímax—, pero no compite con la cuerda; y el banco ya trae
    // gainMul 1.61, de los más altos, así que un número alto aquí se doblaría. Entra solo
    // en lift/climax (el arco de sección lo trata como PERCUSION), así que su presencia
    // media en la canción es baja por diseño. Knob para ajustarlo de oído sin tocar código:
    // window.ORCHESTRAL_TIMPANI_VOL.
    // KIT DE ROCK A CERO (2026-08-26), ahora que la percusión de verdad son los TIMBALES.
    // Hasta hoy orchestral marcaba el ritmo con kick/snare/hihat/clap —un charles de rock
    // en una orquesta— y encima apenas se oía: la sonda le midió el centroide en 94 Hz, un
    // bombo apagado. Es la MISMA decisión que classical ya tomó ("es una orquesta:
    // cuerda/viento/piano llevan el ritmo"), solo que aquí queda el timbal ocupando el sitio.
    // `busDrums` NO se toca: los timbales salen por el canal `perc` (ruta de samples), y
    // dejarlo vivo mantiene el bus disponible sin que suene el kit.
    orchestral: { _base: 'chill', kick: 3800, snare: 3400, hihat: 5200, bass: 900, clap: 3200, drive: 6, fuzz: 0.05, swing: 0.1, humanize: 0.1, sidechain: 0.12, eqLow: -0.8, eqMid: 0, eqHigh: 0.6, busDrums: 0.86, busMusic: 0.97, freeverb: { enabled: true, roomSize: 0.9, damping: 0.18, wet: 0.42, dry: 0.58 }, delayMix: 0.18, comp: 0.3, channelVols: { kick: 0, snare: 0, hihat: 0, bass: 0.82, clap: 0, instrument: 0.94, perc: 0.95 } },
    // newage: el "bombo en el 1" sonaba a METRÓNOMO bajo el pad etéreo (los vecinos classical/ingravidez
    // van sin percusión). Kick a 0 y bus de percusión a un susurro (queda solo la textura suave de hihat).
    newage: { _base: 'chill', kick: 3600, snare: 3200, hihat: 5000, bass: 860, drive: 5, fuzz: 0.04, swing: 0.16, humanize: 0.1, sidechain: 0.12, eqLow: -1.0, eqMid: 0, eqHigh: 0.2, busDrums: 0.20, busMusic: 0.97, freeverb: { enabled: true, roomSize: 0.9, damping: 0.16, wet: 0.42, dry: 0.58 }, delayMix: 0.18, comp: 0.3, channelVols: { kick: 0.0, snare: 0.4, hihat: 0.5, bass: 0.8, clap: 0.0, instrument: 0.92 } },
    // instrument 0.96→0.42: era de cuando este canal era la ÚNICA voz melódica del
    // género; con el blueprint completo (lead/pad/strings/chords a ~0.26-0.36 por la
    // mezcla viva) quedaba a ~2.4× del resto — "¿es guitarra eso que suena tan alto?"
    // (era el harp/pluck del canal instrument aplastando el colchón).
    // lead 0.55 explícito: la melodía de arpa/flauta debe estar PRESENTE sin
    // protagonismo ("no busco melodías protagonistas pero sí un poco") — la mezcla
    // viva la dejaba a ~0.38, enterrada en el colchón.
    // freeverb dry 0.28→0.5 / wet 0.74→0.62: con solo 28% de señal directa el ataque
    // del arpa se DISOLVÍA en la cola de reverb ("no la oigo" aunque sonaba) — sigue
    // siendo catedral, pero el pluck ahora tiene presencia. lead 0.68→0.78.
    ingravidez: { _base: 'chill', kick: 3200, snare: 2800, hihat: 4600, bass: 800, clap: 2600, drive: 2, fuzz: 0.02, swing: 0.1, humanize: 0.12, sidechain: 0.06, eqLow: -1.6, eqMid: 0.8, eqHigh: -1.2, busDrums: 0, busMusic: 1.0, freeverb: { enabled: true, roomSize: 0.985, damping: 0.14, wet: 0.74, dry: 0.46 }, delayMix: 0.24, comp: 0.2, channelVols: { kick: 0, snare: 0, hihat: 0, bass: 0, clap: 0, instrument: 0.85, lead: 0.78, pad: 0.5, synth_pad: 0.5, chords: 0.46, strings: 0.56 } },
    // sueno es un género virtual: en runtime la UI lo reescribe a ingravidez +
    // autoComposerSuenoMode. Aun así está en AUTO_COMPOSER_ALL_GENRES para aparecer
    // en selectores, así que las auditorías estáticas necesitan un perfil propio.
    // Mantiene el ADN de ingravidez pero con menos señal directa, menos brillo y
    // compresión más estable para dormir. strings 0.48→0.56: los violines quedaban
    // demasiado por detrás del colchón; los subimos al nivel de ingravidez sin
    // convertirlos en lead.
    sueno: { _base: 'chill', kick: 3200, snare: 2800, hihat: 4200, bass: 760, clap: 2400, drive: 1.2, fuzz: 0.0, swing: 0.06, humanize: 0.08, sidechain: 0.02, eqLow: -2.2, eqMid: 0.2, eqHigh: -2.4, busDrums: 0, busMusic: 0.9, freeverb: { enabled: true, roomSize: 0.99, damping: 0.18, wet: 0.78, dry: 0.36 }, delayMix: 0.18, comp: 0.28, channelVols: { kick: 0, snare: 0, hihat: 0, bass: 0, clap: 0, instrument: 0.58, lead: 0.5, pad: 0.44, synth_pad: 0.44, chords: 0.38, strings: 0.56 } },
    // orbita es el OTRO género virtual sobre ingravidez (espejo de sueno: SUMA pulso).
    // En runtime mandan orbita-mode.js (NIVELES_ORBITA, ORBITA_LEAD_VOL); este perfil
    // estático existe para auditorías/selectores. Nuevo criterio: SIDERAL con pegada,
    // no ambient lavado. Kick/sub/sidechain delante, reverb más corta y brillo contenido
    // para que los pitidos de nave atraviesen sin volverse chillones.
    orbita: { _base: 'techno', kick: 6600, snare: 4200, hihat: 7600, bass: 1400, clap: 4200, drive: 5.2, fuzz: 0.025, swing: 0.06, humanize: 0.06, sidechain: 0.5, eqLow: 1.1, eqMid: -0.35, eqHigh: 0.35, busDrums: 1.06, busMusic: 0.86, freeverb: { enabled: true, roomSize: 0.68, damping: 0.34, wet: 0.26, dry: 0.78 }, delayMix: 0.18, comp: 0.46, channelVols: { kick: 0.98, snare: 0.72, hihat: 0.78, bass: 1.0, clap: 0.70, instrument: 0.62, lead: 0.68, pad: 0.34, synth_pad: 0.34, chords: 0.34, strings: 0.34 } },
    // PALIMPSESTO: perfil de mezcla propio. El material vive en los ataques del
    // lead y en el aire entre capas; no debe heredar el brillo/compresión de
    // `mixed`, que borra la diferencia entre cita, fondo y silencio.
    // PALIMPSESTO — LA MAQUINARIA QUE MUELE EL RECUERDO (2026-08-05, encargo: "más
    // marchoso, más hard"). Tenía la percusión LITERALMENTE MUDA (busDrums 0 y los cinco
    // canales a 0) y drive 1.5: todo era contemplación. Ahora hay pulso —seco y metálico,
    // el kit ya era minimal/rim/808closed— y algo de mugre en el máster. No se convierte
    // en un género de club: el bombo entra por debajo del corpus (0.72 frente al 0.9 de
    // un electrónico), la caja apenas puntúa y el reverb largo sigue ahí. La erosión con
    // cuerpo, no una batería encima de un ambient.
    palimpsesto: { _base: 'chill', kick: 3000, snare: 2600, hihat: 4400, bass: 760, clap: 2400, drive: 6, fuzz: 0.06, swing: 0.04, humanize: 0.10, sidechain: 0.18, eqLow: -0.4, eqMid: 0.6, eqHigh: -0.6, busDrums: 0.86, busMusic: 0.96, freeverb: { enabled: true, roomSize: 0.72, damping: 0.26, wet: 0.30, dry: 0.70 }, delayMix: 0.18, comp: 0.34, channelVols: { kick: 0.72, snare: 0.52, hihat: 0.44, bass: 0.80, clap: 0.30, instrument: 0.86, lead: 0.84, pad: 0.46, bass_synth: 0.78 } },
    // PALIMPSESTO HARD: la escritura que DESTRUYE la capa anterior (vecinos: industrial/
    // hardtechno/minimal). Frente al palimpsesto contemplativo: pegada y roce, sala más
    // seca (la memoria se borra, no resuena) y sidechain audible. Los consumidores de tono
    // resuelven esta fila vía claveGeneroVirtual — sin eso sería una fila muerta.
    'palimpsesto-hard': { _base: 'electronic', kick: 5200, snare: 3600, hihat: 6200, bass: 900, clap: 3200, drive: 13, fuzz: 0.2, swing: 0.02, humanize: 0.06, sidechain: 0.65, eqLow: 0.4, eqMid: 0.2, eqHigh: -0.3, busDrums: 0.96, busMusic: 0.90, freeverb: { enabled: true, roomSize: 0.46, damping: 0.42, wet: 0.16, dry: 0.84 }, delayMix: 0.12, comp: 0.48, channelVols: { kick: 0.92, snare: 0.68, hihat: 0.56, bass: 0.86, clap: 0.44, instrument: 0.80, lead: 0.80, pad: 0.38, bass_synth: 0.84 } },
    // dark → cinematic (base electronic, oscuro y amplio)
    // cinematic: era _base 'electronic' con drive 10 / fuzz 0.1 / sidechain 0.4 → la orquesta épica se
    // SATURABA (grano sucio) y BOMBEABA/duckeaba en cada kick como un tema EDM ("electrónica en lo
    // cinematográfico"). Ahora limpio: sin fuzz, drive suave, sidechain mínimo (no ducking rítmico).
    cinematic: { _base: 'electronic', kick: 5000, snare: 4600, hihat: 7000, bass: 940, clap: 4200, drive: 6, fuzz: 0.0, swing: 0.1, humanize: 0.06, sidechain: 0.1, eqLow: 0.8, eqMid: -1.0, eqHigh: -0.2, busMusic: 0.94, freeverb: { enabled: true, roomSize: 0.9, damping: 0.18, wet: 0.42, dry: 0.58 }, delayMix: 0.28, comp: 0.44, channelVols: { kick: 0.9, snare: 0.78, hihat: 0.66, bass: 0.94, clap: 0.72, instrument: 0.86, winds: 0.8, brass: 0.78, keys: 0.82, organ: 0.6 } }, /* voces del blueprint orquestal (2026-08-25): cinematic quedó fuera del arco étnico a propósito ('plano por diseño'), así que sus pistas nuevas se gobiernan aquí */
    // CANTAUTOR: grabación de sala pequeña — la guitarra con su cuerpo, sin sidechain
    // (nada de bombeo: aquí no hay bombo que mande), reverb corta y natural, compresión
    // suave para que la dinámica de la interpretación se OIGA. Percusión al fondo del todo.
    acustico: { _base: 'chill', kick: 4200, snare: 4000, hihat: 7200, bass: 900, clap: 4000, drive: 3, fuzz: 0.0, swing: 0.14, humanize: 0.14, sidechain: 0.0, eqLow: 0.3, eqMid: 0.4, eqHigh: 0.3, busDrums: 0.72, busMusic: 0.98, freeverb: { enabled: true, roomSize: 0.42, damping: 0.36, wet: 0.20, dry: 0.80 }, delayMix: 0.10, comp: 0.30, channelVols: { kick: 0.62, snare: 0.52, hihat: 0.44, bass: 0.88, clap: 0.40, instrument: 0.94, lead: 1.0, guitar_rhythm: 0.86, strings: 0.55 } },
    // afrobeats (sin TONE base propio) → world (base electronic, percusivo cálido)
    world: { _base: 'electronic', kick: 6800, snare: 6200, hihat: 8800, bass: 1400, clap: 6400, drive: 9, fuzz: 0.08, swing: 0.16, humanize: 0.1, sidechain: 0.3, eqLow: 0.8, eqMid: 0, eqHigh: 0.8, busDrums: 0.95, busMusic: 0.95, freeverb: { enabled: true, roomSize: 0.65, damping: 0.3, wet: 0.22, dry: 0.78 }, delayMix: 0.16, comp: 0.42, channelVols: { kick: 0.9, snare: 0.82, hihat: 0.78, bass: 0.9, clap: 0.78, instrument: 0.86 } }
  };

  const AUTO_COMPOSER_TONE_PROFILES = {};
  for (const [genreKey, overrides] of Object.entries(TONE_OVERRIDES)) {
    const baseName = overrides._base || 'electronic';
    const baseProfile = TONE_BASE[baseName] || TONE_BASE.electronic;
    const cleanOverrides = { ...overrides };
    delete cleanOverrides._base;
    AUTO_COMPOSER_TONE_PROFILES[genreKey] = deepMerge(baseProfile, cleanOverrides);
  }

  // ============================================
  // POST-PROCESAMIENTO (FX reduction + saturation)
  // ============================================

  const INSTRUMENT_FX_REDUCTION = 0.3;
  // TONE_FX_REDUCTION reduce drive/fuzz al final del pipeline para evitar
  // clipping de conjunto. 0.4 era demasiado agresivo: hardtechno con
  // drive=14 terminaba en 5.6 (menos que el default 8), haciendo que los
  // generos "agresivos" sonaran mas flojos que rock. 0.65 mantiene la
  // proteccion pero respeta el caracter de los hard.
  const TONE_FX_REDUCTION = 0.65;

  for (const profile of Object.values(AUTO_COMPOSER_GENRE_PROFILES)) {
    if (profile?.instrumentFx) {
      profile.instrumentFx.dirt = (profile.instrumentFx.dirt || 0) * INSTRUMENT_FX_REDUCTION;
      profile.instrumentFx.fold = (profile.instrumentFx.fold || 0) * INSTRUMENT_FX_REDUCTION;
      profile.instrumentFx.crush = (profile.instrumentFx.crush || 0) * INSTRUMENT_FX_REDUCTION;
    }
  }

  const GENRE_SATURATION_TYPES = {
    industrial: "transistor", house: "tube", techno: "transistor", hardtechno: "fuzz",
    trance: "tube", goa: "tube", psytrance: "tube", drumandbass: "transistor",
    trap: "soft", dubstep: "fuzz", lofi: "tape", ambient: "soft", chillout: "tape",
    // metal: "fuzz" → "tube" (2026-08-30). El fuzz es la saturación más sucia y la que
    // menos definición deja, y aquí actúa sobre el bus de TODO el género. El metal no es
    // fuzz —eso es el grunge, que se queda como está (Big Muff)—: es ganancia alta y
    // apretada, con el ataque intacto. Su suciedad vive ahora en el insert de la guitarra.
    dark: "transistor", rock: "tube", punk: "transistor", metal: "tube",
    hardrock: "tube", funkrock: "transistor", grunge: "fuzz",
    reggae: "tape", ska: "tube", mixed: "tube", deephouse: "tape", techhouse: "tube",
    // --- Géneros añadidos ---
    salsa: "tube", latin: "tube", soul: "tape", gospel: "tape", country: "soft", rnb: "tape", bossanova: "tape", indian: "tube", nativeamerican: "soft",
    classical: "soft", orchestral: "soft", cinematic: "soft", newage: "soft", ingravidez: "soft", world: "tube",
    // acustico: como sus hermanos acústicos. Sin entrada caía al default "tube", y un
    // defecto que AÑADE color no es conservador en el género que menos lo quiere.
    acustico: "soft",
    // 12 que faltaban (auditoría 2026-08-24) — el carácter del color, no su cantidad
    // (la cantidad la ponen drive/fuzz del perfil; esto elige VÁLVULA/CINTA/TRANSISTOR/FUZZ):
    acid: "transistor",      // la 303 empujando la mesa: crujido, no calidez
    breakbeat: "transistor", // big beat: roto y frontal
    // fusion: el carácter de sus referencias (big beat, French electro) es big beat —
    // roto y frontal, no la calidez de válvula a la que caía por defecto. Y "tube" sobre
    // un género que ya realza agudos redondeaba justo lo que tiene que pegar.
    fusion: "transistor",
    gabber: "fuzz",          // el kick distorsionado ES el género
    hardcore: "fuzz",
    edm: "tube",             // loudness moderno pulido
    minimal: "soft",         // microhouse: casi nada, el click limpio
    synthwave: "tape",       // VHS/analógico 80s
    pop: "tube",             // consola pulida
    blues: "tube",           // ampli a válvulas
    jazz: "soft",            // limpio, apenas pátina
    funk: "tape",            // cinta 70s
    disco: "tape",           // la misma cinta de los 70
    medieval: "soft",        // acústico antiguo, sin electricidad que emular
    afrobeats: "tube", orbita: "tape", palimpsesto: "soft",
    // la variante dura satura como sus vecinos industriales, no como su tronco contemplativo
    'palimpsesto-hard': "transistor"
  };

  // ?? y NO || (2026-08-03): CERO ES CERO también aquí. Con `||`, un género que pide
  // `fuzz: 0.0` de forma explícita —flamenco, medieval, sueño, palimpsesto, cinematic—
  // caía al defecto 0.1 y terminaba en 0.065 de fuzz que nadie había pedido. El caso más
  // absurdo era flamenco: el drive efectivo MÁS BAJO de los 65 (guitarra deliberadamente
  // limpia) y a la vez más fuzz que classical, jazz o celta. Es el mismo patrón que ya
  // costó dos bugs de percusión y de envolvente: un suelo puesto "por si acaso" resucita
  // un silencio intencional. El defecto sigue existiendo para quien NO declara el campo.
  for (const [genreKey, tone] of Object.entries(AUTO_COMPOSER_TONE_PROFILES)) {
    tone.saturationType = GENRE_SATURATION_TYPES[genreKey] || "tube";
    tone.drive = (tone.drive ?? 10) * TONE_FX_REDUCTION;
    tone.fuzz = (tone.fuzz ?? 0.1) * TONE_FX_REDUCTION;
  }

  // ============================================
  // EXPORTS
  // ============================================

  window.AUTO_COMPOSER_GENRE_PROFILES = AUTO_COMPOSER_GENRE_PROFILES;
  window.AUTO_COMPOSER_MELODY_PROFILES = AUTO_COMPOSER_MELODY_PROFILES;
  window.AUTO_COMPOSER_TONE_PROFILES = AUTO_COMPOSER_TONE_PROFILES;
  // Expuestos para que auto-composer-genre-extensions.js (que añade perfiles de tono DESPUÉS
  // de este post-procesado) pueda aplicar la MISMA reducción/saturación en vez de dejar sus
  // géneros con drive/fuzz crudos sin atenuar.
  window.AUTO_COMPOSER_TONE_FX_REDUCTION = TONE_FX_REDUCTION;
  window.AUTO_COMPOSER_GENRE_SATURATION_TYPES = GENRE_SATURATION_TYPES;

  // Exponer bases para extensiones futuras
  window.AUTO_COMPOSER_BASE_PROFILES = BASE_PROFILES;
  window.AUTO_COMPOSER_GENRE_OVERRIDES = GENRE_OVERRIDES;

  console.log('[AutoComposerProfiles] Módulo cargado - Sistema de herencia activo');
})();

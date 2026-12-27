/**
 * Music Configuration Constants
 * Configuraciones de instrumentos, transiciones, progresiones y efectos
 */
(function () {
  "use strict";

  // WORKSPACE_PANEL_SECTION_DEFS retirada de aquí (lote colisiones 2026-07-09):
  // era una copia RANCIA pisada por workspace-ui.js (fuente única de la config
  // de paneles del workspace, misma forma y 8 claves).

  // Real instrument play presets with sample and tone configurations
  window.REAL_INSTRUMENT_PLAY_PRESETS = {
    "guitar-spanish": {
      label: "Guitarra Espanola",
      bankKey: "guitar-spanish",
      sample: { humanize: 0.18, roundRobin: 4, length: 0.72, punch: 0.2 },
      tone: { reverb: 0.18, spread: 12, lfoDepth: 0.16, distort: 0.14, fold: 0.12, crush: 0.08, ring: 0.06, disperse: 0.1 },
    },
    // FIX (falseta MUDA): sin esta entrada, resolveRealInstrumentPresetKeyStrict('guitar-flamenca')
    // devolvía "" → la falseta NO entraba en la rama del preset real (con su fallback SYNTH de rango
    // completo) sino en el else, donde instrumentTypeMatches (guitar↔guitar) la enchufaba al banco REAL
    // guitar-spanish (¡solo 9 notas!). Mientras guitar-flamenca no estaba cacheada, las notas agudas de
    // la falseta (subidas por el arpegio y el desarrollo) caían fuera de esas 9 notas y ENMUDECÍAN. Con la
    // entrada, la falseta cacheada suena real y, si aún carga, cae al synth guitar-spanish-synth (audible,
    // rango completo) en vez de al banco disperso. Mismo timbre cálido que la española, menos distorsión.
    "guitar-flamenca": {
      label: "Guitarra Flamenca",
      bankKey: "guitar-flamenca",
      sample: { humanize: 0.18, roundRobin: 4, length: 0.7, punch: 0.24 },
      tone: { reverb: 0.16, spread: 12, lfoDepth: 0.16, distort: 0.12, fold: 0.1, crush: 0.07, ring: 0.06, disperse: 0.1 },
    },
    "guitar-electric": {
      label: "Guitarra Electrica",
      bankKey: "guitar-electric",
      sample: { humanize: 0.2, roundRobin: 4, length: 0.68, punch: 0.3 },
      tone: { reverb: 0.16, spread: 11, lfoDepth: 0.14, distort: 0.34, fold: 0.21, crush: 0.16, ring: 0.1, disperse: 0.14 },
    },
    "bass-electric": {
      label: "Bajo Electrico",
      bankKey: "bass-electric",
      sample: { humanize: 0.14, roundRobin: 3, length: 0.66, punch: 0.36 },
      tone: { reverb: 0.11, spread: 7, lfoDepth: 0.08, distort: 0.24, fold: 0.13, crush: 0.11, ring: 0.04, disperse: 0.07 },
    },
    // Sin entrada aquí un banco real cae a un hermano disperso y se queda a medias:
    // los presets NO son opcionales al dar de alta un banco.
    "bass-electric-slap": {
      label: "Bajo Electrico Slap",
      bankKey: "bass-electric-slap",
      // El slap es PERCUSIVO: nota corta y ataque marcado — ahí vive el pulgar y el pop.
      // Sin reverb: el slap seco es lo que empuja el groove de funk.
      sample: { humanize: 0.16, roundRobin: 2, length: 0.42, punch: 0.62 },
      tone: { reverb: 0.04, spread: 6, lfoDepth: 0.05, distort: 0.18, fold: 0.10, crush: 0.08, ring: 0.03, disperse: 0.05 },
    },
    "bass-electric-muted": {
      label: "Bajo Electrico Muted",
      bankKey: "bass-electric-muted",
      // El apagado ya viene corto de origen; se respeta y se le quita filo (menos
      // distorsión que el sostenido) para que empuje sin asomar por encima del bombo.
      sample: { humanize: 0.12, roundRobin: 2, length: 0.5, punch: 0.44 },
      tone: { reverb: 0.06, spread: 5, lfoDepth: 0.06, distort: 0.14, fold: 0.08, crush: 0.06, ring: 0.03, disperse: 0.05 },
    },
    // FluidR3 GM (MIT). Sin entrada aquí, un banco real cae a un hermano disperso.
    sitar: {
      label: "Sitar",
      bankKey: "sitar",
      // Pulsado con púa metálica y cuerdas simpáticas: ataque marcado y mucha cola.
      sample: { humanize: 0.15, roundRobin: 2, length: 0.9, punch: 0.5 },
      tone: { reverb: 0.22, spread: 12, lfoDepth: 0.1, distort: 0.1, fold: 0.07, crush: 0.05, ring: 0.06, disperse: 0.14 },
    },
    clavinet: {
      label: "Clavi",
      bankKey: "clavinet",
      // Percusivo y seco: el clavinet del funk es todo ataque, nada de cola ni reverb.
      sample: { humanize: 0.12, roundRobin: 2, length: 0.36, punch: 0.66 },
      tone: { reverb: 0.03, spread: 6, lfoDepth: 0.04, distort: 0.16, fold: 0.09, crush: 0.06, ring: 0.03, disperse: 0.04 },
    },
    panflute: {
      label: "Flauta de Pan",
      bankKey: "panflute",
      // Sopla y sostiene: nota larga y aire. Reverb amplia (suele ir sola y expuesta).
      sample: { humanize: 0.16, roundRobin: 2, length: 0.95, punch: 0.14 },
      tone: { reverb: 0.3, spread: 16, lfoDepth: 0.16, distort: 0.05, fold: 0.04, crush: 0.03, ring: 0.04, disperse: 0.2 },
    },
    banjo: {
      label: "Banjo",
      bankKey: "banjo",
      sample: { humanize: 0.14, roundRobin: 2, length: 0.55, punch: 0.6 },
      tone: { reverb: 0.1, spread: 9, lfoDepth: 0.05, distort: 0.08, fold: 0.05, crush: 0.04, ring: 0.04, disperse: 0.08 },
    },
    celesta: {
      label: "Celesta",
      bankKey: "celesta",
      sample: { humanize: 0.1, roundRobin: 2, length: 0.85, punch: 0.3 },
      tone: { reverb: 0.32, spread: 14, lfoDepth: 0.06, distort: 0.03, fold: 0.03, crush: 0.02, ring: 0.05, disperse: 0.18 },
    },
    musicbox: {
      label: "Caja de Musica",
      bankKey: "musicbox",
      sample: { humanize: 0.09, roundRobin: 2, length: 0.9, punch: 0.34 },
      tone: { reverb: 0.34, spread: 15, lfoDepth: 0.05, distort: 0.03, fold: 0.03, crush: 0.02, ring: 0.06, disperse: 0.2 },
    },
    violin: {
      label: "Violin",
      bankKey: "violin",
      sample: { humanize: 0.12, roundRobin: 3, length: 0.8, punch: 0.12 },
      tone: { reverb: 0.28, spread: 15, lfoDepth: 0.19, distort: 0.09, fold: 0.08, crush: 0.05, ring: 0.09, disperse: 0.22 },
    },
    cello: {
      label: "Cello",
      bankKey: "cello",
      sample: { humanize: 0.1, roundRobin: 3, length: 0.82, punch: 0.14 },
      tone: { reverb: 0.24, spread: 10, lfoDepth: 0.14, distort: 0.12, fold: 0.1, crush: 0.06, ring: 0.07, disperse: 0.16 },
    },
    trumpet: {
      label: "Trompeta",
      bankKey: "trumpet",
      sample: { humanize: 0.14, roundRobin: 2, length: 0.68, punch: 0.46 },
      tone: { reverb: 0.18, spread: 5, lfoDepth: 0, distort: 0.015, fold: 0, crush: 0, ring: 0, disperse: 0.04 },
    },
    "accordion-real": {
      label: "Acordeon (base+rel)",
      bankKey: "accordion-real",
      sample: { humanize: 0.10, roundRobin: 2, length: 0.78, punch: 0.24 },
      tone: { reverb: 0.12, spread: 8, lfoDepth: 0.035, distort: 0.035, fold: 0.015, crush: 0, ring: 0, disperse: 0.035 },
    },
    accordion: {
      label: "Acordeon (base)",
      bankKey: "accordion-real",
      sample: { humanize: 0.10, roundRobin: 2, length: 0.76, punch: 0.24 },
      tone: { reverb: 0.11, spread: 8, lfoDepth: 0.035, distort: 0.035, fold: 0.015, crush: 0, ring: 0, disperse: 0.035 },
    },
    // Arabe: oud (cuerda pulsada) + ney (flauta). Sin estas entradas,
    // resolveRealInstrumentPresetKeyStrict('oud'/'ney') devolvia '' y el lead
    // del genero arabic caia al synth fallback 'pluck' aunque el banco real
    // estuviera cargado. bankKey coincide con INSTRUMENT_REAL_SAMPLER_BANKS.
    oud: {
      label: "Oud (arabe, ArabTurk SF2 PD)",
      bankKey: "oud",
      sample: { humanize: 0.18, roundRobin: 3, length: 0.74, punch: 0.22 },
      tone: { reverb: 0.2, spread: 11, lfoDepth: 0.14, distort: 0.08, fold: 0.06, crush: 0.04, ring: 0.06, disperse: 0.12 },
    },
    ney: {
      label: "Ney (flauta arabe, ArabTurk SF2 PD)",
      bankKey: "ney",
      sample: { humanize: 0.14, roundRobin: 2, length: 0.82, punch: 0.12 },
      tone: { reverb: 0.26, spread: 13, lfoDepth: 0.18, distort: 0.06, fold: 0.05, crush: 0.03, ring: 0.07, disperse: 0.18 },
    },
    // Rhodes: recuperado de real-sampler-config.js (copia muerta) al consolidar
    // REAL_INSTRUMENT_PLAY_PRESETS aquí (fuente única). Banco + manifest existen.
    // (wurlitzer se descartó: su banco/manifest no existen → preset huérfano.)
    rhodes: {
      label: "Piano eléctrico",
      bankKey: "rhodes",
      sample: { humanize: 0.1, roundRobin: 3, length: 0.85, punch: 0.15 },
      tone: { reverb: 0.22, spread: 14, lfoDepth: 0.1, distort: 0.08, fold: 0.06, crush: 0.04, ring: 0.05, disperse: 0.12 },
    },
      // Rescatados de la copia muerta de real-sampler-config.js (auditoría
    // 2026-07-08): los 8 tienen banco real en INSTRUMENT_REAL_SAMPLER_BANKS y
    // quedaban sin preset de reproducción en la fuente viva (wurlitzer ya
    // descartado antes: sin banco).
    sax: {
      label: "Saxofón Tenor",
      bankKey: "sax",
      sample: { humanize: 0.16, roundRobin: 2, length: 0.7, punch: 0.3 },
      // Caña acústica: mismo criterio que la trompeta (tono LIMPIO, sin ring/crush),
      // con algo más de cuerpo y aire para el fraseo legato de jazz.
      tone: { reverb: 0.28, spread: 12, lfoDepth: 0.12, distort: 0.05, fold: 0.03, crush: 0, ring: 0, disperse: 0.1 },
    },
    "piano-acoustic": {
      label: "Piano Acústico",
      bankKey: "piano-acoustic",
      sample: { humanize: 0.12, roundRobin: 1, length: 0.82, punch: 0.32 },
      // Piano acústico vertical: tono LIMPIO, sin efectos de color; algo de aire.
      tone: { reverb: 0.22, spread: 10, lfoDepth: 0.06, distort: 0, fold: 0, crush: 0, ring: 0, disperse: 0.06 },
    },
    organ: {
      label: "Órgano Hammond",
      bankKey: "organ",
      sample: { humanize: 0.08, roundRobin: 1, length: 0.9, punch: 0.12 },
      // Órgano sostenido (sin ataque percusivo); cuerpo medio, sin efectos sucios.
      tone: { reverb: 0.2, spread: 11, lfoDepth: 0.14, distort: 0.04, fold: 0, crush: 0, ring: 0, disperse: 0.08 },
    },
    harp: {
      label: "Arpa de Concierto",
      bankKey: "harp",
      sample: { humanize: 0.12, roundRobin: 1, length: 0.72, punch: 0.36 },
      // Pulsado con cola larga y aire (reverb alta); tono cristalino, sin distorsión.
      tone: { reverb: 0.34, spread: 13, lfoDepth: 0.05, distort: 0, fold: 0, crush: 0, ring: 0, disperse: 0.1 },
    },
    glass: {
      label: "Glass (vasos afinados)",
      bankKey: "glass",
      sample: { humanize: 0.1, roundRobin: 1, length: 0.9, punch: 0.1 },
      // Textura etérea: mucho aire, ataque suave, sin efectos sucios.
      tone: { reverb: 0.4, spread: 14, lfoDepth: 0.08, distort: 0, fold: 0, crush: 0, ring: 0, disperse: 0.12 },
    },
    "tubular-bells": {
      label: "Campanas Tubulares",
      bankKey: "tubular-bells",
      sample: { humanize: 0.1, roundRobin: 1, length: 0.95, punch: 0.22 },
      // Decaimiento largo metálico; reverb alta, sin color añadido.
      tone: { reverb: 0.38, spread: 13, lfoDepth: 0.04, distort: 0, fold: 0, crush: 0, ring: 0, disperse: 0.1 },
    },
    kalimba: {
      label: "Kalimba",
      bankKey: "kalimba",
      sample: { humanize: 0.14, roundRobin: 1, length: 0.55, punch: 0.42 },
      // Pulsado corto y percusivo; algo de aire, sin distorsión.
      tone: { reverb: 0.26, spread: 12, lfoDepth: 0.06, distort: 0, fold: 0, crush: 0, ring: 0, disperse: 0.08 },
    },
    clarinet: {
      label: "Clarinete",
      bankKey: "clarinet",
      sample: { humanize: 0.16, roundRobin: 1, length: 0.72, punch: 0.26 },
      // Viento de caña, tono LIMPIO como la trompeta/sax; legato suave.
      tone: { reverb: 0.26, spread: 12, lfoDepth: 0.1, distort: 0.04, fold: 0.02, crush: 0, ring: 0, disperse: 0.1 },
    },
  };


  // Transition types for section changes
  window.TRANSITION_TYPES = {
    cut: {
      duration: 0,
      crossfade: false,
      fillBars: 0,
      fxRamp: false
    },
    quick: {
      duration: 1,
      crossfade: true,
      fillBars: 1,
      fxRamp: true
    },
    smooth: {
      duration: 4,
      crossfade: true,
      fillBars: 2,
      fxRamp: true
    },
    long: {
      duration: 8,
      crossfade: true,
      fillBars: 4,
      fxRamp: true
    },
    breakdown: {
      duration: 8,
      crossfade: false,
      fillBars: 0,
      fxRamp: true,
      muteKick: true,
      addReverb: true
    },
    drop: {
      duration: 0,
      crossfade: false,
      fillBars: 0,
      fxRamp: false,
      impact: true,
      unmuteAll: true
    }
  };

  // Riser types for build-ups
  window.RISER_TYPES = {
    whitenoise: {
      type: 'noise',
      duration: 4,        // barras
      filterStart: 200,
      filterEnd: 12000,
      volumeStart: 0.1,
      volumeEnd: 0.6
    },
    sweep: {
      type: 'oscillator',
      waveform: 'sawtooth',
      duration: 4,
      freqStart: 50,
      freqEnd: 2000,
      filterStart: 500,
      filterEnd: 8000,
      volumeStart: 0.15,
      volumeEnd: 0.5
    },
    snareRoll: {
      type: 'pattern',
      duration: 2,
      densityStart: 0.25,
      densityEnd: 1.0
    },
    kickRoll: {
      type: 'pattern',
      duration: 1,
      densityStart: 0.5,
      densityEnd: 1.0
    }
  };

})();

/**
 * Drums & Rhythm - Consolidated module
 * Contains: DRUMMER_PATTERNS, GROOVE_TEMPLATES, ORCHESTRATION_PROFILES
 */
(function() {
  'use strict';

  // ========== DRUMMER_PATTERNS ==========
  const DRUMMER_PATTERNS = {
    // ROCK: backbeat real con kick variado (no mecanico en negras). Crash en 1
    // y tom fills en ultimo cuarto del bar (pickups clasicos de baterista rock).
    rock: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kickVelocity: [1.05, 0, 0, 0.78, 0, 0, 0.92, 0, 1.0, 0, 0, 0, 0, 0, 0.88, 0],
      snareVelocity: [0, 0, 0.3, 0, 1.1, 0, 0.28, 0, 0, 0, 0.32, 0, 1.1, 0, 0.28, 0],
      hihatVelocity: [1.0, 0, 0.78, 0, 0.92, 0, 0.78, 0, 1.0, 0, 0.78, 0, 0.92, 0, 0.85, 0],
      hihatOpenness: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.35, 0],
      crash: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      // Tom fill clasico en ultimo 16 steps del bar (high→mid→low descendente)
      tom: [null, null, null, null, null, null, null, null, null, null, null, null, null, "high", "mid", "low"],
    },
    pop: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      // Dinámica sutil con acentos en downbeats
      kickVelocity: [1.0, 0, 0, 0, 0.95, 0, 0, 0, 1.0, 0, 0, 0, 0.95, 0, 0, 0],
      snareVelocity: [0, 0, 0, 0, 1.0, 0, 0, 0, 0, 0, 0, 0, 1.0, 0, 0, 0],
      hihatVelocity: [0.9, 0.75, 0.85, 0.7, 0.9, 0.75, 0.85, 0.7, 0.9, 0.75, 0.85, 0.7, 0.9, 0.75, 0.85, 0.75],
    },
    hiphop: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1],
      // 808 estilo con variación en velocity
      kickVelocity: [1.1, 0, 0, 0.85, 0, 0, 0.9, 0, 0, 0, 1.0, 0, 0, 0, 0.85, 0],
      snareVelocity: [0, 0, 0, 0, 1.15, 0, 0, 0.35, 0, 0, 0, 0, 1.15, 0, 0, 0.5],
      hihatVelocity: [1.0, 0.7, 0, 0.8, 0.9, 0, 0.75, 0.85, 1.0, 0.7, 0, 0.8, 0.9, 0, 0.75, 0.9],
    },
    jazz: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0],
      // Dinámica muy expresiva tipo brush
      kickVelocity: [0.85, 0, 0, 0, 0, 0, 0.75, 0, 0, 0, 0.8, 0, 0, 0, 0, 0],
      snareVelocity: [0, 0.3, 0.5, 0.25, 0, 0.3, 0, 0.25, 0.5, 0.3, 0, 0.25, 0.6, 0.3, 0.25, 0.3],
      hihatVelocity: [0.9, 0, 0.75, 0.8, 0, 0.7, 0.85, 0, 0.75, 0.8, 0, 0.7, 0.85, 0, 0.8, 0],
    },
    edm: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      // Four on the floor con hi-hat offbeat
      kickVelocity: [1.1, 0, 0, 0, 1.1, 0, 0, 0, 1.1, 0, 0, 0, 1.15, 0, 0, 0],
      snareVelocity: [0, 0, 0, 0, 1.0, 0, 0, 0, 0, 0, 0, 0, 1.0, 0, 0, 0],
      hihatVelocity: [0, 0, 0.95, 0, 0, 0, 0.9, 0, 0, 0, 0.95, 0, 0, 0, 0.9, 0],
      hihatOpenness: [0, 0, 0, 0, 0, 0, 0.4, 0, 0, 0, 0, 0, 0, 0, 0.6, 0],
    },
    latin: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
      // Clave sincopada + cencerro en clave
      cowbell: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hatOpenness: [0.15, 0.05, 0.1, 0.08, 0.12, 0.05, 0.08, 0.1, 0.15, 0.05, 0.1, 0.08, 0.12, 0.05, 0.08, 0.1],
      kickVelocity: [1.05, 0, 0, 0.9, 0, 0, 0.95, 0, 0, 0.9, 0, 0, 1.0, 0, 0, 0],
      snareVelocity: [0, 0, 0.3, 0, 1.0, 0, 0, 0.85, 0, 0, 0.3, 0, 1.0, 0, 0, 0.85],
      hihatVelocity: [0.95, 0.7, 0.85, 0.75, 0.9, 0.7, 0.85, 0.8, 0.95, 0.7, 0.85, 0.75, 0.9, 0.7, 0.85, 0.8],
    },
    // METAL: gallop clasico (dotted 8th-16th-16th) con acento en downbeats.
    // Kick en 1, e-and-a de 1, 3, e-and-a de 3. Snare backbeat, hihat/ride 8ths
    // con acento en 1 (imita crash). Double-kick pattern clasico. Crash en 1,
    // ride en 8ths durante chorus (simulado con openness 0.5 en hihatOpenness arriba).
    metal: {
      kick: [1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kickVelocity: [1.15, 0.85, 0, 0.85, 0, 0, 0.95, 0, 1.1, 0.85, 0, 0.85, 0, 0, 0.95, 0.85],
      snareVelocity: [0, 0, 0, 0, 1.25, 0, 0, 0, 0, 0, 0, 0, 1.25, 0, 0, 0],
      hihatVelocity: [1.1, 0, 0.82, 0, 0.95, 0, 0.82, 0, 1.05, 0, 0.82, 0, 0.95, 0, 0.82, 0],
      hihatOpenness: [0.25, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.2],
      crash: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ride:  [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      // Tom gallop metal: low-mid alternando en segunda mitad (pickups thrash)
      tom: [null, null, null, null, null, null, null, null, "low", null, "mid", null, null, "low", "mid", "high"],
    },
    // PUNK: 8ths driving, NO mecanico — kick en 1-3 principal con push en e-de-4
    // para "tirar" del siguiente compas. Hihat 8ths con cierre en 4 (choke moment).
    punk: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kickVelocity: [1.1, 0, 0, 0, 1.05, 0, 0, 0, 1.1, 0, 0, 0, 1.05, 0, 0.82, 0.88],
      snareVelocity: [0, 0, 0.22, 0, 1.3, 0, 0, 0, 0, 0, 0.25, 0, 1.3, 0, 0, 0],
      hihatVelocity: [1.05, 0, 0.82, 0, 0.95, 0, 0.82, 0, 1.05, 0, 0.82, 0, 0.95, 0, 0.7, 0],
      hihatOpenness: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.4, 0, 0, 0],
    },
    reggae: {
      // ONE-DROP de libro: kick+snare JUNTOS en el beat 3 (paso 8), NADA en el 1 (eso es
      // lo que lo hace one-drop). Hats al CONTRATIEMPO (el skank). Antes los hits caían en
      // 6/14 (no el 3) → no sonaba a reggae. La b1 la lleva el bajo.
      // HIHAT A CORCHEAS (2026-08-12, oído: "reggae parece ralentizado a pocos bpm
      // aunque el BPM medido sea correcto"). Medido: 5-7 golpes de TODO el kit por
      // compás a ~71 BPM — el hihat solo marcaba el contratiempo de negra y a ese
      // tempo la falta de subdivisión se oye como arrastre. El batería de one-drop
      // real (Carlton Barrett) subdivide a corcheas con el acento en el contratiempo
      // — es el pulso interno del género, no relleno. Bombo+caja en el 3, intactos.
      kick:  [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
      rimshot: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      kickVelocity:  [0, 0, 0, 0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 0, 0, 0],
      snareVelocity: [0, 0, 0.3, 0, 0, 0, 0.3, 0, 1.05, 0, 0.3, 0, 0, 0, 0.3, 0],
      // acento al contratiempo (2,6,10,14), tiempo débil susurrado, y el doble golpe
      // de arrastre en 14-15 (el "skip" que empuja al compás siguiente).
      hihatVelocity: [0.55, 0, 1.0, 0, 0.6, 0, 0.85, 0, 0.55, 0, 1.0, 0, 0.6, 0, 0.85, 0.5],
      hihatOpenness: [0, 0, 0.6, 0, 0, 0, 0.3, 0, 0, 0, 0.6, 0, 0, 0, 0.3, 0],
    },
    ska: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      // Upbeat ska típico con snare en offbeat
      kickVelocity: [1.0, 0, 0, 0, 0.95, 0, 0, 0, 1.0, 0, 0, 0, 0.95, 0, 0, 0],
      snareVelocity: [0, 0, 1.1, 0, 0, 0, 1.05, 0, 0, 0, 1.1, 0, 0, 0, 1.05, 0],
      hihatVelocity: [0, 0, 0.95, 0, 0, 0, 0.9, 0, 0, 0, 0.95, 0, 0, 0, 0.9, 0],
    },
    funk: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
      snareVelocity: [0, 0, 0, 0, 1, 0, 0, 0.4, 0, 0.35, 0, 0, 1, 0, 0, 0.4],
      hihatOpenness: [0, 0, 0.3, 0, 0, 0.2, 0.7, 0.1, 0, 0, 0.3, 0, 0.2, 0.15, 0.7, 0.15],
    },
    // BLUES: shuffle feel simulado en 16 pasos (tresillo: acento-rest-acento).
    // Ride en tresillo (pattern propio separado del hihat), cross-stick (rimshot)
    // en 2+4 para swing relajado. El ride reemplaza al hi-hat en jazz/blues real.
    blues: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      rimshot: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      ride:   [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
      kickVelocity: [1.0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0, 0.85, 0, 0, 0, 0, 0],
      snareVelocity: [0, 0, 0.28, 0, 0.95, 0, 0, 0.32, 0, 0, 0.28, 0.32, 0.95, 0, 0, 0.35],
      hihatVelocity: [0.95, 0, 0, 0, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0],
    },
    // HARDROCK: backbeat solido con kick en 1/e-3/3/e-1-next. Hihat 8ths con open
    // en el ultimo cuarto (ride/crash imitation). Mas pegada que rock estandar.
    hardrock: {
      kick: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kickVelocity: [1.15, 0, 0, 0, 1.1, 0, 0.92, 0, 1.1, 0, 0, 0.82, 0, 0, 0.92, 0],
      snareVelocity: [0, 0, 0, 0, 1.3, 0, 0, 0, 0, 0, 0, 0, 1.3, 0, 0, 0],
      hihatVelocity: [1.1, 0, 0.85, 0, 1.0, 0, 0.82, 0, 1.05, 0, 0.85, 0, 1.0, 0, 0.78, 0],
      hihatOpenness: [0.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0],
    },
    // FUNK ROCK: groove funk con ghost notes de caja muy vivas. Hihat con
    // openness en offbeats (tipo barrel), kick sincopado. Tom fill en "and-4".
    funkrock: {
      kick: [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      kickVelocity: [1.0, 0, 0, 0, 1.0, 0, 0.8, 0, 0, 0, 0.9, 0, 1.0, 0, 0, 0],
      snareVelocity: [0, 0, 0.32, 0, 1.1, 0, 0.28, 1.0, 0, 0.38, 0, 0, 1.1, 0, 0.32, 0.95],
      hihatVelocity: [1.0, 0.72, 0.9, 0.7, 1.0, 0.78, 0.85, 0.72, 1.0, 0.72, 0.9, 0.7, 1.0, 0.78, 0.85, 0.72],
      hihatOpenness: [0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0, 0, 0.5, 0],
      tom: [null, null, null, null, null, null, null, null, null, null, null, null, null, null, "mid", "low"],
    },
    // GRUNGE: soft/loud dinamico, laidback. Kick laid-back con pocas notas
    // pero con fuerza. Hihat 8ths con ocasional open para respiro.
    grunge: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kickVelocity: [1.0, 0, 0, 0, 0, 0, 0.85, 0, 0.95, 0, 0, 0, 0, 0, 0.9, 0],
      snareVelocity: [0, 0, 0.25, 0, 1.15, 0, 0, 0.3, 0, 0, 0.2, 0, 1.1, 0, 0.25, 0],
      hihatVelocity: [0.9, 0, 0.75, 0, 0.85, 0, 0.8, 0, 0.9, 0, 0.75, 0, 0.85, 0, 0.8, 0],
      hihatOpenness: [0, 0, 0, 0, 0, 0, 0.35, 0, 0, 0, 0, 0, 0, 0, 0.45, 0],
    },
    // ARABIC - ciclo maqsum (4/4). Kick=Dum grave, snare=Tak agudo, hihat=riq sutil.
    // El maqsum es D T · T D · T · en corcheas (Frishkopf, «Arab durub charts», U. Alberta 2009): Dum en 0 y 8,
    // Tak en 2, 6 y 12. Lo de antes (Dum 0,3,6,8,11,14) era un tresillo 3+3+2 con seis Dum, otro ritmo; la tabla
    // de iqa'at (src/audio/arabic-rhythms.js) ya se corrigió el 2026-10-29 y esta, su gemela de base, igual.
    arabic: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
      // Acentos Dum fuertes, Tak agudo, ghost notes en riq
      kickVelocity:  [1.1, 0, 0, 0, 0, 0, 0, 0, 1.05, 0, 0, 0, 0, 0, 0, 0],
      snareVelocity: [0, 0, 0.95, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0.95, 0, 0, 0],
      hihatVelocity: [0.85, 0, 0.65, 0.5, 0, 0.7, 0.6, 0, 0.85, 0, 0.65, 0.5, 0, 0.7, 0.6, 0],
    },
    // GABBER - kick 4-on-the-floor ultra-pesado y distorsionado, sin snare clásico
    // (Rotterdam-style). Hihat ausente o mínimo para dejar sitio al kick saturado.
    gabber: {
      kick:  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      kickVelocity:  [1.2, 1.1, 1.2, 1.1, 1.2, 1.1, 1.2, 1.1, 1.2, 1.1, 1.2, 1.1, 1.2, 1.1, 1.2, 1.15],
      snareVelocity: [0, 0, 0, 0, 0.95, 0, 0, 0, 0, 0, 0, 0, 0.95, 0, 0, 0],
      hihatVelocity: [0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5],
    },
    // HARDTECHNO - kick 4/4 relentless, snare en 2+4, hihat abierto en offbeat.
    // Menos distorsión que gabber, más groove industrial.
    hardtechno: {
      // Groove de hard techno moderno: kick 4x4 + OPEN-HAT en cada offbeat de corchea
      // (el "tss" abierto rodante = la firma del groove) + cerrados de 16avos rellenando.
      // Antes solo había 4 hihats CERRADOS secos en el offbeat → "casi no se escucha".
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kickVelocity:  [1.15, 0, 0, 0, 1.05, 0, 0, 0, 1.15, 0, 0, 0, 1.1, 0, 0, 0],
      snareVelocity: [0, 0, 0, 0, 1.0, 0, 0, 0, 0, 0, 0, 0, 1.0, 0, 0, 0],
      // Offbeats (2/6/10/14) ACENTUADOS; los 16avos en medio más suaves (groove rolling).
      hihatVelocity:   [0.5, 0, 0.95, 0, 0.5, 0, 0.95, 0, 0.5, 0, 0.95, 0, 0.5, 0, 1.0, 0],
      // Apertura: el offbeat ABRE (el "tss"); los 16avos cerrados (tight).
      hihatOpenness:   [0, 0, 0.7, 0, 0, 0, 0.7, 0, 0, 0, 0.7, 0, 0, 0, 0.75, 0],
    },
    // GOA / PSYTRANCE - kick 4/4 a BPM alto (140-150), snare offbeat character,
    // hihat rolls (16ths) típicos del género.
    goa: {
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      hihat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      kickVelocity:  [1.1, 0, 0, 0, 1.05, 0, 0, 0, 1.1, 0, 0, 0, 1.05, 0, 0, 0],
      snareVelocity: [0, 0, 0.75, 0, 0, 0, 0.75, 0, 0, 0, 0.75, 0, 0, 0, 0.75, 0],
      hihatVelocity: [0.7, 0.5, 0.65, 0.5, 0.7, 0.5, 0.65, 0.5, 0.7, 0.5, 0.65, 0.5, 0.7, 0.5, 0.65, 0.55],
    },
    // PSYTRANCE - alias/variante de goa con menos hihat rolls, más breakbeats
    psytrance: {
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1],
      kickVelocity:  [1.1, 0, 0, 0, 1.05, 0, 0, 0, 1.1, 0, 0, 0, 1.05, 0, 0, 0],
      snareVelocity: [0, 0, 0, 0, 1.0, 0, 0, 0, 0, 0, 0, 0, 1.0, 0, 0, 0],
      hihatVelocity: [0, 0.65, 0, 0.65, 0, 0.65, 0, 0.65, 0, 0.65, 0, 0.65, 0, 0.7, 0.75, 0.8],
    },
    // INDUSTRIAL - kick mecánico con ghost notes, snare harsh, hihat sparse
    industrial: {
      kick:  [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hihat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      kickVelocity:  [1.1, 0, 0.75, 0, 0, 0, 0.85, 0, 1.05, 0, 0, 0.75, 0, 0, 0.9, 0],
      snareVelocity: [0, 0, 0, 0, 1.05, 0, 0, 0, 0, 0, 0, 0, 1.05, 0, 0, 0.75],
      hihatVelocity: [0.9, 0, 0, 0, 0.85, 0, 0, 0, 0.9, 0, 0, 0, 0.85, 0, 0, 0],
    },
    world: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
      hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
      cowbell: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      kickVelocity: [1.05, 0, 0, 0.9, 0, 0, 0.95, 0, 0.9, 0.9, 0, 0, 1.0, 0, 0, 0],
      snareVelocity: [0, 0, 0.3, 0, 1.0, 0, 0, 0.85, 0, 0, 0.3, 0, 1.0, 0, 0, 0.85],
      hihatVelocity: [0.95, 0.7, 0.85, 0.75, 0.9, 0.7, 0.85, 0.8, 0.95, 0.7, 0.85, 0.75, 0.9, 0.7, 0.85, 0.8],
    },
    // NATIVEAMERICAN: tambor de marco ceremonial, SIN kit occidental. El latido
    // pow-wow es el pulso a negras con el patrón FUERTE-débil (el "heartbeat"):
    // acento en 1 y 3, eco más suave en 2 y 4. Nada de caja (el snare queda mudo);
    // el hihat hace de sonaja/rattle, susurrada entre golpes. Sin crash ni toms.
    nativeamerican: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      kickVelocity: [1.05, 0, 0, 0, 0.72, 0, 0, 0, 1.0, 0, 0, 0, 0.72, 0, 0, 0],
      snareVelocity: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihatVelocity: [0, 0, 0.4, 0, 0, 0, 0.35, 0, 0, 0, 0.4, 0, 0, 0, 0.38, 0],
    },
    lofi: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kickVelocity: [0.95, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0.9, 0, 0, 0, 0, 0],
      snareVelocity: [0, 0, 0.85, 0, 0, 0.75, 0, 0, 0, 0, 0.85, 0, 0, 0.8, 0, 0],
      hihatVelocity: [0.85, 0, 0.7, 0, 0.8, 0, 0.75, 0, 0.85, 0, 0.7, 0, 0.8, 0, 0.75, 0],
    },
    // INGRAVIDEZ: sin entrada caía al fallback ROCK (backbeat con caja) → "demasiado
    // tambor/caja todo el rato" en un género suspendido a ~50 BPM. Latido de kick
    // lejano y suave, SIN caja, hihat shimmer abierto esporádico. Sin crash/tom.
    ingravidez: {
      kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      kickVelocity: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snareVelocity: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihatVelocity: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hihatOpenness: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  };

  // ========== DRUM_FILLS_BY_GENRE: ELIMINADA (auditoría 2026-07-08) ==========
  // La tabla vivía TRIPLICADA (aquí 22 claves, genre-profiles 10, drum-fills 40)
  // y la única que SUENA es la de src/music/drum-fills.js (la ruta viva
  // applyDrumFillAtBarEnd lee su const local; nadie leía este global). Las
  // ediciones hechas aquí — incluida la nota 'recuperado de copia muerta' — se
  // afinaban a ciegas sobre una copia que no sonaba. Fuente única:
  // src/music/drum-fills.js (exporta window.DRUM_FILLS_BY_GENRE).

  // ========== GROOVE_TEMPLATES ==========
  const GROOVE_TEMPLATES = {
    swing: {
      // SWING REAL DE JAZZ: el feel va en la CORCHEA A CONTRATIEMPO (steps 2,6,10,14 —
      // el "and" de cada tiempo), que es donde caen las notas de una línea en corcheas
      // (ride, walking, melodía jazz). Antes solo se inclinaban los índices impares
      // (subdivisiones de SEMIcorchea), que una línea en corcheas nunca ocupa → tocaba
      // RECTA, sin swing ("suena lento/sin empuje"). Ahora 0.5 en los off-beat 8ths los
      // empuja hacia el tresillo; se mantiene 0.33 en los 16avos para los ornamentos.
      timing: [0, 0.33, 0.5, 0.33, 0, 0.33, 0.5, 0.33, 0, 0.33, 0.5, 0.33, 0, 0.33, 0.5, 0.33],
      velocity: [1.1, 0.7, 0.9, 0.75, 1.05, 0.7, 0.85, 0.75, 1.08, 0.7, 0.9, 0.75, 1.05, 0.72, 0.88, 0.8],
    },
    shuffle: {
      // MISMO FIX que 'swing' (su gemelo): el shuffle vive en la CORCHEA A
      // CONTRATIEMPO (steps 2,6,10,14 — el "and"), que es donde caen las notas de
      // una línea en corcheas (boogie de blues, skank, montuno). Antes solo se
      // inclinaban los índices impares (SEMIcorcheas), que esas líneas nunca ocupan
      // → blues/ska/salsa tocaban RECTOS pese a swing=0.16-0.22 ("cuadrados").
      // 0.55 en los off-beat 8ths (el shuffle tira MÁS al tresillo que el swing de
      // jazz); se mantiene 0.4 en los 16avos para ornamentos/ghosts.
      timing: [0, 0.4, 0.55, 0.4, 0, 0.4, 0.55, 0.4, 0, 0.4, 0.55, 0.4, 0, 0.4, 0.55, 0.4],
      velocity: [1.15, 0.65, 0.85, 0.7, 1.1, 0.65, 0.8, 0.7, 1.12, 0.65, 0.85, 0.7, 1.1, 0.68, 0.82, 0.75],
    },
    push: {
      timing: [-0.05, -0.03, -0.04, -0.02, -0.05, -0.03, -0.04, -0.02, -0.05, -0.03, -0.04, -0.02, -0.06, -0.04, -0.05, -0.03],
      velocity: [1.1, 0.95, 1.0, 0.92, 1.08, 0.94, 0.98, 0.9, 1.1, 0.95, 1.0, 0.92, 1.12, 0.96, 1.02, 0.95],
    },
    laidback: {
      timing: [0, 0.08, 0.03, 0.1, 0, 0.08, 0.03, 0.1, 0, 0.08, 0.03, 0.1, 0, 0.06, 0.02, 0.08],
      velocity: [1.05, 0.8, 0.9, 0.78, 1.02, 0.8, 0.88, 0.78, 1.05, 0.8, 0.9, 0.78, 1.08, 0.82, 0.92, 0.85],
    },
    house: {
      timing: [0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15, 0, 0.15],
      velocity: [1.15, 0.75, 0.85, 0.78, 1.12, 0.75, 0.82, 0.78, 1.15, 0.75, 0.85, 0.78, 1.12, 0.78, 0.88, 0.82],
    },
    techno: {
      timing: [0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02],
      velocity: [1.1, 0.9, 0.95, 0.88, 1.08, 0.9, 0.92, 0.88, 1.1, 0.9, 0.95, 0.88, 1.08, 0.92, 0.96, 0.9],
    },
    // FAMILIA HOUSE SEPARADA (2026-08-30, "el techouse se parece demasiado al house"):
    // los tres géneros de la familia tiraban del MISMO groove 'house' — mismo swing y
    // mismas acentuaciones, así que el feel (que es lo que primero identifica el oído,
    // antes que el patrón de pasos) era idéntico. Ahora cada uno tiene el suyo, en una
    // escala de rectitud: deephouse el más blando, house en medio, techhouse casi recto.
    // TECH HOUSE: shuffle apenas insinuado (0.06 — entre el 0.15 del house y el 0.02 del
    // techno) y el CONTRATIEMPO acentuado, que es de donde sale su rodar percusivo: el
    // hat de la "y" pesa casi como el tiempo fuerte en vez de quedar de relleno.
    techhouse: {
      timing: [0, 0.06, 0.04, 0.06, 0, 0.06, 0.04, 0.06, 0, 0.06, 0.04, 0.06, 0, 0.05, 0.04, 0.06],
      velocity: [1.12, 0.82, 1.0, 0.85, 1.08, 0.82, 0.98, 0.85, 1.12, 0.82, 1.0, 0.85, 1.1, 0.85, 1.02, 0.9],
    },
    // DEEP HOUSE: el swing MÁS profundo de la familia (0.22 — su style-preset ya pedía
    // swing 0.14 frente al 0.10 del tech house, pero el groove no lo acompañaba) y
    // velocidades blandas: nada golpea, todo mece.
    deephouse: {
      timing: [0, 0.22, 0.08, 0.22, 0, 0.22, 0.08, 0.22, 0, 0.22, 0.08, 0.22, 0, 0.2, 0.08, 0.2],
      velocity: [1.05, 0.7, 0.8, 0.72, 1.0, 0.7, 0.78, 0.72, 1.05, 0.7, 0.8, 0.72, 1.02, 0.72, 0.82, 0.76],
    },
    funk: {
      timing: [0, 0.12, -0.03, 0.18, 0, 0.1, -0.02, 0.15, 0, 0.12, -0.03, 0.18, 0, 0.08, -0.02, 0.12],
      velocity: [1.12, 0.65, 1.0, 0.72, 1.08, 0.68, 0.95, 0.7, 1.1, 0.65, 1.0, 0.72, 1.15, 0.7, 0.98, 0.78],
    },
    reggae: {
      // LAID-BACK real (dramaturgia F4): el one-drop (kick+snare en el paso 8) y el
      // skank de hats (corcheas a contratiempo: 2,6,10,14) iban EXACTOS en rejilla —
      // los offsets estaban solo en semicorcheas impares que el patrón no ocupa
      // (mismo defecto de índices que el shuffle). El reggae ARRASTRA: los golpes
      // fuertes llegan detrás del beat (0.10-0.15 → ~10-15ms con swing 0.24) y el
      // skank aún más perezoso. Antes el drag solo existía en la capa melódica.
      // A LA MITAD (2026-09-11, tercera vez que el usuario oye el reggae "muy lento": 08-12, 09-03 y hoy). La
      // ficha descarta la densidad (unas 5 notas por compás en skank, bajo y bubble); lo que se suma es tempo bajo
      // + one-drop + TODO el kit llegando 10-50 ms tarde. A 72 BPM ese arrastre no suena relajado, suena a
      // desgana. Sigue detrás del beat —el reggae arrastra— pero la mitad.
      timing: [0.05, 0.1, 0.075, 0.1, 0.05, 0.1, 0.075, 0.1, 0.06, 0.1, 0.075, 0.1, 0.05, 0.09, 0.075, 0.075],
      velocity: [0.7, 1.1, 0.75, 1.05, 0.72, 1.08, 0.75, 1.05, 0.7, 1.1, 0.75, 1.05, 0.8, 1.12, 0.78, 1.0],
    },
    hiphop: {
      // BOOM-BAP: la SNARE (pasos 4 y 12) arrastrada tras el beat (la firma del
      // drag de MPC); el kick se queda cerca de rejilla (el empuje lo da el contraste).
      timing: [0, 0.08, 0.06, 0.12, 0.12, 0.06, 0.04, 0.1, 0, 0.08, 0.06, 0.12, 0.14, 0.05, 0.04, 0.08],
      velocity: [1.15, 0.7, 0.8, 0.75, 1.1, 0.72, 0.78, 0.75, 1.12, 0.7, 0.8, 0.75, 1.18, 0.75, 0.85, 0.8],
    },
    dnb: {
      timing: [0, 0.05, 0, -0.03, 0, 0.08, 0, -0.02, 0, 0.05, 0, -0.03, 0, 0.06, 0, -0.02],
      velocity: [1.1, 0.85, 0.9, 0.92, 1.08, 0.82, 0.88, 0.9, 1.1, 0.85, 0.9, 0.92, 1.12, 0.88, 0.92, 0.95],
    },
    'trap-tight': {
      timing: [0, 0.02, 0, 0.03, 0, 0.02, 0, 0.02, 0, 0.02, 0, 0.03, 0, 0.01, 0, 0.02],
      velocity: [1.15, 0.68, 0.8, 0.72, 1.12, 0.7, 0.78, 0.75, 1.15, 0.68, 0.8, 0.72, 1.18, 0.75, 0.85, 0.8],
    },
    straight: {
      timing: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      velocity: [1.0, 0.9, 0.95, 0.88, 1.0, 0.9, 0.95, 0.88, 1.0, 0.9, 0.95, 0.88, 1.0, 0.92, 0.96, 0.9],
    },
  };

  // ========== ORCHESTRATION_PROFILES ==========
  // ORCHESTRATION_PROFILES: definicion unica consolidada (src/core/orchestration.js borrado 2026-09-02: duplicado sin consumidores; la fuente es instrument-configs.js;
  // window.ORCHESTRATION_PROFILES lo provee src/config/instrument-configs.js). Esta copia se elimino.

  // ========== GENRE_GROOVE_MAP ==========
  // Asigna automáticamente el groove template apropiado para cada género
  const GENRE_GROOVE_MAP = {
    // ACUSTICO: 'laidback' — el cajón de una canción de autor va SIEMPRE un punto detrás
    // del pulso; empujar es lo contrario del género. Sin entrada caía a 'straight'.
    acustico: 'laidback',
    // Rock/Metal - straight o push
    rock: 'straight',
    hardrock: 'straight',
    metal: 'straight',
    punk: 'push',
    funkrock: 'funk',
    // fusion: banda electro-funk — el groove ES funk aunque el kit sea 909
    fusion: 'funk',
    grunge: 'laidback',
    // Reggae/Ska - offbeat feel
    reggae: 'reggae',
    ska: 'shuffle',
    // Funk/Soul - groove sincopado
    funk: 'funk',
    soul: 'funk',
    // Blues/Jazz - swing feel
    blues: 'shuffle',
    jazz: 'swing',
    // Hip Hop - laid back
    hiphop: 'hiphop',
    lofi: 'swing',
    trap: 'trap-tight',
    // EDM - house/techno feel
    house: 'house',
    deephouse: 'deephouse',   // 2026-08-30: groove propio (mece), no el del house
    techhouse: 'techhouse',   // 2026-08-30: groove propio (casi recto), no el del house
    techno: 'techno',
    hardtechno: 'techno',
    minimal: 'techno',
    acid: 'techno',
    // DnB - tight with push
    dnb: 'dnb',
    drumandbass: 'dnb',
    breakbeat: 'dnb',
    // Trance - house feel
    trance: 'house',
    psytrance: 'techno',
    goa: 'techno',
    // Latin - shuffle/swing
    latin: 'swing',
    salsa: 'shuffle',
    bossanova: 'swing',
    reggaeton: 'hiphop',    // dembow recto laid-back; 'shuffle' lo descuadraba
    afrobeats: 'shuffle',
    // Electronic otros
    dubstep: 'hiphop',
    edm: 'house',
    ambient: 'straight',
    // Géneros que antes caían al groove 'straight' por defecto (sin feel propio):
    industrial: 'techno',   // four-on-floor mecánico
    hardcore: 'techno',     // four-on-floor duro/gabber
    dark: 'techno',         // electrónica oscura driving
    synthwave: 'house',     // four-on-floor 80s driving
    drill: 'hiphop',        // hats skittering / 808, feel trap laid-back
    chillout: 'laidback',   // downtempo relajado
    palimpsesto: 'laidback', // pulso que no se afirma: atrás del beat, sin empuje
    arabic: 'shuffle',      // maqsum: el patrón da el idioma; el shuffle aporta swing/vida
    world: 'shuffle',
    // nativeamerican: tambor ceremonial lento — el pulso se apoya DETRÁS del beat,
    // como el cajón de acustico; empujar rompería el trance del tambor de marco.
    nativeamerican: 'laidback',
    // Mixed/default
    mixed: 'straight',
    pop: 'straight',
  };

  /**
   * Obtiene el groove template para un género dado
   * @param {string} genre - Nombre del género
   * @returns {object} Template de groove con timing y velocity
   */
  // Plantillas de humanización aprendidas de Groove MIDI (CC BY 4.0), cargadas
  // de assets/models/groove-templates-v1.json. Se prefieren a las hechas a mano
  // para los géneros cubiertos (dinámica + micro-timing de baterías reales).
  const LEARNED_GROOVE = Object.create(null);

  // Géneros donde el template A MANO gana al aprendido: la firma del reggae
  // (one-drop laid-back) y del boom-bap (snare arrastrada) es el ARRASTRE tras el
  // beat, y el agregado del Groove MIDI dataset para esos géneros EMPUJA hacia
  // delante (timing negativo medido) — anti-idiomático justo donde más define.
  // Lista viva: window.HAND_GROOVE_GENRES (Set).
  const HAND_GROOVE_GENRES = new Set(['reggae', 'hiphop']);

  function getGrooveForGenre(genre) {
    const genreLower = (genre || 'mixed').toLowerCase();
    // FUSIÓN: el groove es el de su BASE (big beat, industrial, synthwave…), no el funk fijo
    // que quedó de la lectura "electro-funk" del 08-25 que el usuario nunca pidió (09-10).
    if (genreLower === 'fusion' && typeof window.fusionBaseActiva === 'function') {
      const baseDeLaFusion = window.fusionBaseActiva();
      if (baseDeLaFusion && baseDeLaFusion !== 'fusion') return getGrooveForGenre(baseDeLaFusion);
    }
    const handOverrides = window.HAND_GROOVE_GENRES instanceof Set
      ? window.HAND_GROOVE_GENRES : HAND_GROOVE_GENRES;
    if (!handOverrides.has(genreLower) && LEARNED_GROOVE[genreLower]) return LEARNED_GROOVE[genreLower];
    const grooveKey = GENRE_GROOVE_MAP[genreLower] || 'straight';
    return GROOVE_TEMPLATES[grooveKey] || GROOVE_TEMPLATES.straight;
  }

  /**
   * Aplica groove a un array de velocidades
   * @param {Array<number>} velocities - Array de velocidades base
   * @param {string} genre - Género para determinar el groove
   * @returns {Array<number>} Velocidades con groove aplicado
   */
  function applyGrooveToVelocities(velocities, genre) {
    const groove = getGrooveForGenre(genre);
    if (!groove || !groove.velocity) return velocities;

    return velocities.map((vel, idx) => {
      if (vel === 0) return 0;
      const grooveMod = groove.velocity[idx % groove.velocity.length] || 1;
      return vel * grooveMod;
    });
  }

  /**
   * Obtiene offsets de timing para un género
   * @param {string} genre - Nombre del género
   * @returns {Array<number>} Array de offsets de timing (en fracción de step)
   */
  /**
   * NO LA CABLEES (2026-08-14). Esta función no tiene consumidores en src/ y es
   * TENTADOR conectarla al ver que la mitad de velocidad del groove sí se aplica
   * (applyGrooveToVelocities, cableada hoy a los electrónicos). Pero el micro-timing
   * de estas plantillas es LA MISMA INFORMACIÓN que `state.swing`, que SÍ se aplica en
   * schedule-note (getStepTiming): techno swing 0,05 / timing 0,02 · house 0,18 / 0,15
   * · jazz 0,58 / 0,33 — mismo orden, distinta escala. Conectarla DOBLARÍA el swing de
   * todo el motor. Se conserva porque la usa el ingest de groove (scripts/ingest/
   * groove-humanize.js) como referencia de lo que aprende.
   */
  function getTimingOffsetsForGenre(genre) {
    const groove = getGrooveForGenre(genre);
    return groove?.timing || new Array(16).fill(0);
  }

  // Exports
  window.DRUMMER_PATTERNS = DRUMMER_PATTERNS;
  window.GROOVE_TEMPLATES = GROOVE_TEMPLATES;
  window.GENRE_GROOVE_MAP = GENRE_GROOVE_MAP;
  window.getGrooveForGenre = getGrooveForGenre;
  window.applyGrooveToVelocities = applyGrooveToVelocities;
  window.getTimingOffsetsForGenre = getTimingOffsetsForGenre;
  window.LEARNED_GROOVE = LEARNED_GROOVE;

  // Cargar plantillas de humanización aprendidas (no bloqueante). Siempre (knob
  // LEARNED_GROOVE_ENABLED maduro, inlineado el 2026-10-17).
  if (typeof fetch === 'function') {
    // Perf móvil: diferido a primer gesto vía la política central. GUARD typeof: sin él, si
    // model-load-policy aún no cargó (orden de scripts / sandbox de evals) esto CRASHEABA el
    // archivo entero (eval:genre moría por esto).
    const programarCargaGroove = typeof window.scheduleModelLoad === 'function'
      ? window.scheduleModelLoad
      : (fn) => { try { fn(); } catch (e) { window.RedDeFallos?.anotar(e, 'drums-rhythm.js · arranque'); /* noop */ } };
    programarCargaGroove(() => fetch('assets/models/groove-templates-v1.json', window.MODEL_FETCH_OPTS || { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((model) => {
        if (!model || !model.genres) return;
        let n = 0;
        for (const g of Object.keys(model.genres)) {
          const t = model.genres[g];
          if (Array.isArray(t.velocity) && Array.isArray(t.timing)) { LEARNED_GROOVE[g] = t; n += 1; }
        }
        console.log(`[DrumsRhythm] Humanización aprendida cargada: ${n} géneros`);
      })
      .catch(() => {}));
  }

  console.log('[DrumsRhythm] Módulo cargado (4 constantes + groove helpers)');
})();

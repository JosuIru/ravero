/**
 * AUTO-COMPOSER — Phrase Plan
 *
 * Fuente unica de verdad estructural por pista. Cuando existe un `phrasePlan`
 * activo, cualquier generador que quiera producir notas estructurales debe
 * consultarlo; y cualquier mutador de clip (evolucion, band composer,
 * reescritura directa) debe respetar la voz estructural.
 *
 * Schema:
 *   state.phrasePlan[trackRole] = {
 *     id:               string                  // identificador unico
 *     trackRole:        'lead' | 'bass' | 'harmony' | 'drums'
 *     sectionKey:       'verse' | 'chorus' | ...
 *     genreKey:         string
 *     barStart:         number                  // step counter / STEPS al empezar
 *     totalBars:        number                  // longitud de la frase
 *     barIndex:         number                  // bar actual dentro de la frase (0..totalBars-1)
 *     status:           'pending' | 'active' | 'committed'
 *     progression:      [ { bar, degree, quality, rootOffset } ]
 *     motifs: {
 *       A:              { degrees:[...], rhythm:[...] },
 *       Aprime:         idem,
 *       B:              idem,
 *       Adouble:        idem,
 *     }
 *     cadence: { finalDegree, rootTarget }
 *     targetRegister:   { midiMin, midiMax }
 *     ornamentPolicy:   { allowPassingTones, allowOctaveJumps, restBias, densityMul }
 *     createdAt:        number
 *     lastReset:        string | null
 *   };
 *
 * API:
 *   - buildPhrasePlan(options)            → objeto plan
 *   - ensurePhrasePlan(options)           → plan activo o nuevo si expirado
 *   - expirePhrasePlan(trackRole, reason) → marca plan committed/pending
 *   - getPhrasePlan(trackRole)            → plan vigente o null
 *   - isPhrasePlanStructurallyLocked(trackRole) → true si estamos en frase activa
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 4 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('phrase-plan') : Math.random());

  const DEFAULT_TRACK_ROLE = 'lead';

  // ============================================================
  // Contornos melodicos base: grados relativos (0 = tonica).
  // ============================================================
  const CONTOURS = [
    // CONTORNOS STEPWISE (movimiento conjunto) — melodias cantables.
    // Añadidos para subir stepwiseRatio del lead (audit baseline 0.27).
    [0, 1, 2, 1, 0, -1, 0],     // oscilacion stepwise
    [0, 1, 2, 3, 4, 3, 2, 1],   // arco stepwise completo (pregunta + respuesta)
    [0, -1, 0, 1, 0, -1, -2],   // valle stepwise
    [0, 1, 0, 2, 1, 3, 2, 0],   // stepwise con microacentos
    // CONTORNOS CON SALTOS PEQUEÑOS
    [0, 2, 4, 2, 0],            // arco de terceras
    [0, 1, 2, 3, 2, 0],         // subida y resolucion
    [0, -1, -2, -1, 0],         // valle
    [0, 2, 4, 6, 4],            // ascenso sostenido
    [0, 2, 1, 3, 0],            // zig-zag
    [0, -2, -1, 2, 0],          // pregunta-respuesta simple
    // CONTORNOS CON SALTOS GRANDES (reservar, menos probables por ser menos)
    [0, 4, 2, 0],               // salto de cuarta y vuelta
    [0, 4, 2, 5, 2],            // esquema tipo hook
    // VARIEDAD EXTRA (originales) para que el lead no repita siempre la misma base
    // en los géneros que comparten este pool (soul/jazz/funk/house/ambient/...).
    [0, 1, 2, 3, 4, 5, 4, 2],   // carrera ascendente larga + descenso
    [0, 2, 1, 3, 2, 4, 3, 1],   // onda ascendente
    [0, 3, 1, 0, -2, 0, 2, 0],  // llamada-respuesta con salto
    [0, -1, -2, -3, -2, -1, 0, 2], // cascada descendente y rebote
    [0, 4, 0, 5, 0, 3, 0, -2],  // saltos sincopados sobre pedal
    [0, 2, 4, 5, 7, 5, 4, 2],   // arco amplio (octava) up-down
    [0, 1, 3, 2, 4, 3, 5, 4],   // secuencia que sube por pasos
    [0, -2, 2, -1, 3, 0, -1, 0], // péndulo (alterna grave/agudo)
    [0, 2, 4, 3, 5, 7, 6, 4],   // secuencia melódica ascendente
    [0, -1, -3, -1, 0, 2, 1, 0], // caída suave y recuperación
  ];

  // ============================================================
  // Hints por genero: cadencia final, salto maximo en grados,
  // registro sugerido, densidad estructural.
  // ============================================================
  // ALINEADOS CON EL ATRIL (2026-08-31). Esta tabla dice dónde ESCRIBE el generador y
  // REGISTRO_POR_GENERO_Y_ATRIL dónde debe ACABAR la voz. Se contradecían en cinco géneros
  // con menos de una octava de solape —classical escribía en 43-76 para acabar en 69-88— y,
  // aunque el plan ya PREFIERE el atril (ver targetRegister abajo), dejar el hint diciendo
  // otra cosa es una trampa para quien lo lea después. Los cinco se igualan a su atril.
  //   Los demás géneros conservan su hint: o no tienen atril de lead, o solapan de sobra.
  //   Guardián: npm run check:registrocontra.
  const PHRASE_REGISTER_HINTS = {
    rock:      { cadence: 0, leapMax: 4, register: [48, 72], density: 0.55 },    hardrock:  { cadence: 0, leapMax: 5, register: [48, 74], density: 0.60 },
    funkrock:  { cadence: 0, leapMax: 4, register: [50, 74], density: 0.70 },  // síncopa: muchas notas cortas
    grunge:    { cadence: 0, leapMax: 4, register: [45, 70], density: 0.48 },  // grave y con hueco
    punk:      { cadence: 0, leapMax: 3, register: [48, 72], density: 0.5 },
    metal:     { cadence: 0, leapMax: 7, register: [42, 72], density: 0.65 },
    pop:       { cadence: 2, leapMax: 4, register: [54, 78], density: 0.55 },
    reggae:    { cadence: 0, leapMax: 3, register: [55, 76], density: 0.4 },
    ska:       { cadence: 0, leapMax: 3, register: [55, 76], density: 0.5 },
    reggaeton: { cadence: 0, leapMax: 4, register: [67, 82], density: 0.55 },
    afrobeats: { cadence: 2, leapMax: 4, register: [54, 78], density: 0.55 },
    synthwave: { cadence: 4, leapMax: 7, register: [54, 84], density: 0.65 },
    drill:     { cadence: 0, leapMax: 4, register: [48, 72], density: 0.5 },
    trance:    { cadence: 4, leapMax: 7, register: [54, 84], density: 0.7 },
    goa:       { cadence: 4, leapMax: 8, register: [54, 84], density: 0.8 },
    // Techno y familia: lead synth con presencia en agudos (antes [48,72] tope C5,
    // todo el lead quedaba grave-medio y sin brillo). Registro alto + saltos de
    // octava (ver allowOctaveJumps) para que el stab/lead suene arriba.
    techno:     { cadence: 0, leapMax: 7, register: [55, 84], density: 0.62 },
    hardtechno: { cadence: 0, leapMax: 7, register: [55, 84], density: 0.64 },
    industrial: { cadence: 0, leapMax: 5, register: [40, 70], density: 0.4 },
    house:     { cadence: 2, leapMax: 4, register: [70, 84], density: 0.55 },
    // Géneros que deben dejar oír su instrumento agudo (flauta/violín/ney/trompeta).
    ambient:   { cadence: 0, leapMax: 4, register: [54, 82], density: 0.3 },
    ingravidez: { cadence: 0, leapMax: 3, register: [62, 86], density: 0.2 },
    chillout:  { cadence: 0, leapMax: 4, register: [54, 80], density: 0.34 },
    // newage: aún más quieto que ambient — grados conjuntos y MUCHO aire; el registro
    // medio-agudo deja flotar la melodía sobre el colchón sin competir con él.
    newage:    { cadence: 0, leapMax: 3, register: [55, 82], density: 0.22 },
    // nativeamerican: la flauta pentatónica canta arriba, despacio y con hueco entre
    // frases — pocas notas, saltos moderados (los de la pentatónica) y densidad baja.
    nativeamerican: { cadence: 0, leapMax: 4, register: [60, 84], density: 0.28 },
    jazz:      { cadence: 2, leapMax: 7, register: [55, 82], density: 0.5 },
    arabic:    { cadence: 0, leapMax: 7, register: [52, 66], density: 0.5 },   // 55-86 era el oud de ArabTurk; hoy el lead es el SAZ (43-64, CC0, 2026-09-16) y su atril 54-64
    // ORQUESTA (feedback "los violines se quedan en agudos, faltan escalas graves"): registro
    // ANCHO con suelo grave (43 = G2, zona de cello/viola) para que la melodía baje y use las
    // octavas graves, no solo el agudo del violín. leapMax alto para recorrer el rango.
    classical:  { cadence: 2, leapMax: 6, register: [64, 84], density: 0.30 },   // = atril 10-07 (el violín en 79-82 'hace daño', oído 08-23 y 10-07)
    // ACUSTICO: la melodía de un cantautor es una VOZ, así que se escribe donde se canta
    // (C3-D5) y por grados conjuntos —leapMax 3, de los más bajos del catálogo—, con
    // densidad baja porque la letra necesita el hueco. Sin esto caía a mixed [48,72]/4.
    acustico:   { cadence: 2, leapMax: 3, register: [52, 74], density: 0.38 },
    orchestral: { cadence: 2, leapMax: 6, register: [64, 84], density: 0.34 },   // = atril 11-01 (oído: 'estridentes')
    cinematic:  { cadence: 2, leapMax: 6, register: [40, 76], density: 0.32 },
    mixed:     { cadence: 0, leapMax: 4, register: [64, 82], density: 0.5 },
  };

  // Géneros cuya melodía debe poder saltar de octava para alcanzar el registro
  // agudo (en vez de quedarse pegada al centro tonal grave). Incluye la familia
  // techno/industrial (lead synth brillante) y jazz/arabic (vientos agudos).
  const ALLOW_OCTAVE_JUMP_GENRES = new Set([
    'trance', 'goa', 'synthwave', 'techno', 'hardtechno', 'industrial', 'jazz', 'arabic',
  ]);

  // ============================================================
  // Progresiones base por seccion (familia A = exposicion, tonalidad base).
  // ============================================================
  const SECTION_PROGRESSIONS = {
    verse:  [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }],
    chorus: [{ degree: 0, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }],
    drop:   [{ degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }, { degree: 2, quality: 'min' }, { degree: 4, quality: 'maj' }],
    build:  [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'min' }, { degree: 2, quality: 'min' }, { degree: 4, quality: 'maj' }],
    bridge: [{ degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 0, quality: 'min' }],
    break:  [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }],
    intro:  [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }],
    outro:  [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }],
    loop:   [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }],
  };

  // ============================================================
  // PROGRESIONES POR GENERO
  //
  // Cada entrada sobreescribe SECTION_PROGRESSIONS para ese genero (si la
  // seccion correspondiente existe). Esto es lo que da identidad armonica
  // real a cada genero, no solo BPM + escala.
  //
  // Los grados son indices en la escala minor (7 notas) por consistencia.
  // ============================================================
  const GENRE_PROGRESSIONS = {
    // DARK (2026-08-28): i-VI-iv-i, el bucle que no resuelve. El VI abre una ventana de
    // luz, el iv la cierra en menor y se vuelve a casa sin haber pasado por el V — sin
    // dominante no hay resolución, y esa falta de cierre ES el género. El estribillo baja
    // al bVII y al bVI (el descenso frigio) en vez de subir, que es como el dark crece.
    dark: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 3, quality: 'min' }, { degree: 0, quality: 'min' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }, { degree: 5, quality: 'maj' }, { degree: 0, quality: 'min' }],
      drop:   [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 3, quality: 'min' }],
    },
    // Acustico (2026-08-24): canción de autor — verso i-VI-III-VII (la vuelta del
    // cantautor sobre menor), estribillo que abre a la relativa y cierra en casa.
    acustico: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 2, quality: 'maj' }, { degree: 6, quality: 'maj' }],
      chorus: [{ degree: 2, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }],
      drop:   [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 0, quality: 'min' }],
    },
    // Acid: phrygian driven (303-like), tensa, semitono arriba al IIb
    acid: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 0, quality: 'min' }, { degree: 4, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 0, quality: 'min' }],
      drop:   [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 6, quality: 'maj' }],
    },
    // Deep house: jazzy sevenths, calido
    deephouse: {
      verse:  [{ degree: 1, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 5, quality: 'min' }],
      chorus: [{ degree: 1, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 0, quality: 'maj' }],
    },
    // Trance: lift heroico vi-IV-I-V
    trance: {
      verse:  [{ degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }],
      build:  [{ degree: 5, quality: 'min' }, { degree: 5, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 4, quality: 'maj' }],
    },
    // Psytrance: hipnotico, gira en torno a tonica+IIb
    psytrance: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 0, quality: 'min' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }],
    },
    // Goa: modal, phrygian-dominant
    goa: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 1, quality: 'maj' }, { degree: 0, quality: 'min' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 2, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 4, quality: 'maj' }],
    },
    // Synthwave: nostalgia retro, i-bVI-III-bVII
    synthwave: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 2, quality: 'maj' }, { degree: 6, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 6, quality: 'maj' }],
    },
    // Trap: austero, gira en i-iv
    trap: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 3, quality: 'min' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 3, quality: 'min' }, { degree: 4, quality: 'maj' }],
    },
    // Drill: oscuro minimalista, i-bII
    drill: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }],
    },
    // Dubstep: halftime peso, i-VI-III-VII
    dubstep: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 2, quality: 'maj' }, { degree: 6, quality: 'maj' }],
      drop:   [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 3, quality: 'min' }, { degree: 0, quality: 'min' }],
    },
    // Drum & Bass: roller, i-VII-III-VI
    drumandbass: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }, { degree: 2, quality: 'maj' }, { degree: 5, quality: 'min' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 2, quality: 'maj' }],
    },
    // Minimal: sparse, gira en i-v sin mas
    minimal: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 4, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 4, quality: 'min' }],
      loop:   [{ degree: 0, quality: 'min' }, { degree: 4, quality: 'min' }],
    },
    // Techhouse: groovy, i-V-iv-VII
    techhouse: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 3, quality: 'min' }, { degree: 6, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 6, quality: 'maj' }],
    },
    // Industrial: oscuro disonante, gira i-bVI
    industrial: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }],
    },
    // Hardtechno: presion continua, i-i-bII-i
    hardtechno: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 0, quality: 'min' }],
    },
    // Lofi: humanizado, ii-V-I-VI (jazzy suave)
    lofi: {
      verse:  [{ degree: 1, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 5, quality: 'min' }],
    },
    // (afrobeats se define más abajo con verse+chorus — no duplicar aquí.)
    // Reggaeton: dembow, i-VI-III-VII
    reggaeton: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 2, quality: 'maj' }, { degree: 6, quality: 'maj' }],
    },
    // Arabic: fraseo modal, hijaz-like
    arabic: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 0, quality: 'min' }],
    },
    // ============================================================
    // GENEROS DE BANDA — progresiones canonicas del repertorio.
    // Antes caian al fallback SECTION_PROGRESSIONS generico minor
    // (i-v-III-IV) → rock/pop sonaba "indie triste" en lugar de
    // identificable. Ahora cada genero tiene su firma armonica.
    // ============================================================
    // Rock clasico: I-V-vi-IV (Pachelbel progression)
    rock: {
      verse:  [{ degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }],
      chorus: [{ degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' }],
      bridge: [{ degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 0, quality: 'maj' }],
    },
    // Pop: vi-IV-I-V (la de mil éxitos)
    pop: {
      verse:  [{ degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }],
      bridge: [{ degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }],
    },
    // Metal: i-bVII-bVI-bVII (Andalusian variant, oscuro motorico)
    metal: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }, { degree: 5, quality: 'maj' }, { degree: 6, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 0, quality: 'min' }],
      bridge: [{ degree: 5, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }],
    },
    // Punk: I-IV-V (three-chord wonder, punk de tres acordes)
    punk: {
      verse:  [{ degree: 0, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 0, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }],
    },
    // Hardrock: I-bVII-IV (classic rock, rock sureño, blues rock de los 70)
    hardrock: {
      verse:  [{ degree: 0, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 4, quality: 'maj' }],
    },
    // Grunge: i-bIII-bVII-IV (grunge de Seattle)
    grunge: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 2, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 3, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 2, quality: 'maj' }],
    },
    // Funkrock: groove estatico i-i-IV-i (funk rock californiano)
    funkrock: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'min' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 0, quality: 'min' }],
    },
    // Blues: 12-bar I-IV-V (cada item = 1 bar, cycle de 12)
    blues: {
      verse:  [
        { degree: 0, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 0, quality: 'maj' },
        { degree: 3, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 0, quality: 'maj' },
        { degree: 4, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 4, quality: 'maj' },
      ],
    },
    // Reggae: i-v relajado, offbeat (roots jamaicano)
    reggae: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 4, quality: 'min' }, { degree: 4, quality: 'min' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'min' }, { degree: 4, quality: 'min' }, { degree: 0, quality: 'min' }],
    },
    // Ska: I-vi-IV-V (doo-wop upbeat)
    ska: {
      verse:  [{ degree: 0, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 0, quality: 'maj' }],
    },
    // Gabber / hardcore: i-bII (pedal) oscuro pero con tensión
    gabber: {
      verse: [{ degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }],
    },
    hardcore: {
      verse: [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 1, quality: 'maj' }, { degree: 6, quality: 'maj' }],
    },
    // Breakbeat: i-bVII-III-IV (roller)
    breakbeat: {
      verse: [{ degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }, { degree: 2, quality: 'maj' }, { degree: 3, quality: 'min' }],
    },
    // Ambient: i-bVI-bIII-bVII (lento, sostenido)
    ambient: {
      verse: [{ degree: 0, quality: 'min' }, { degree: 5, quality: 'maj' }, { degree: 2, quality: 'maj' }, { degree: 6, quality: 'maj' }],
    },
    // Chillout: jazzy ii-V-I-vi
    chillout: {
      verse: [{ degree: 1, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 0, quality: 'maj' }, { degree: 5, quality: 'min' }],
    },
    // Afrobeats: ya estaba chorus, añadir verse
    afrobeats: {
      verse: [{ degree: 0, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }],
      chorus: [{ degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 0, quality: 'maj' }],
    },
    // Techno: i-v simple, hipnotico
    techno: {
      verse: [{ degree: 0, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 4, quality: 'min' }, { degree: 4, quality: 'min' }],
    },
    // House: i-iv-V-i calido
    house: {
      verse: [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 0, quality: 'min' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'min' }, { degree: 4, quality: 'maj' }, { degree: 5, quality: 'maj' }],
    },
    // Fusión (banda electro-funk): vamp i-iv con la bVII de salida — el funk no recorre
    // círculos, se mece en dos acordes y deja que el groove haga el trabajo; el estribillo
    // abre a la bVII y vuelve a casa, que es todo el viaje armónico que el género admite.
    fusion: {
      verse:  [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'min' }, { degree: 0, quality: 'min' }, { degree: 6, quality: 'maj' }],
      chorus: [{ degree: 0, quality: 'min' }, { degree: 3, quality: 'min' }, { degree: 6, quality: 'maj' }, { degree: 0, quality: 'min' }],
    },
    // New age: armonía diatónica LENTA y sin dominante — la mediante y la subdominante
    // colorean sin crear tensión que pida resolverse; el "estribillo" no sube, se abre.
    newage: {
      verse:  [{ degree: 0, quality: 'maj' }, { degree: 5, quality: 'min' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }],
      chorus: [{ degree: 3, quality: 'maj' }, { degree: 4, quality: 'maj' }, { degree: 3, quality: 'maj' }, { degree: 0, quality: 'maj' }],
    },
  };

  // ============================================================
  // CONTORNOS POR GENERO
  //
  // Reemplazan la eleccion aleatoria de CONTOURS cuando el genero tiene su
  // firma gramatica. Los indices son grados diatonicos (positivos/negativos).
  // ============================================================
  // ⚠️ OJO, LECTOR ÚNICO Y LIMITADO (comprobado 2026-08-29). Esta tabla y su gemela
  // GENRE_MOTIF_RHYTHMS solo las lee `buildBaseMotif`, aquí mismo, y esta ruta
  // (build-clip-from-profile → phrase-composer → phrasePlan) NO es la que escribe el lead
  // en la mayoría de los géneros: ese lo escribe `SymbolicComposer.generateMelodyForClip`,
  // que elige generador con `pickMelodySampler` (maqam / jazz / pentatonic / pop / acid /
  // electronic / orchestral / ngram) y NO consulta nada de esto.
  // Traducido: añadir un género aquí NO cambia cómo suena su lead salvo que ese género
  // caiga en la ruta `ngram`. El sitio donde SÍ se lee, por familia de generador:
  //     electrónicos → CARACTER_POR_GENERO (electronic-melody.js)
  //     rock/funk/soul/blues/reggae/metal… → pentatonic-melody.js
  //     jazz/lofi/bossanova → jazz-melody.js
  //     árabe/indio → el motor maqam
  // Se comprobó persiguiendo "aún falta fluidez": se habían escrito contornos para dark,
  // fusión, edm, hiphop, jazz, funk y soul sin que ninguno de esos géneros pase por aquí.
  // Es la misma lección que ya dejó escrita el "structured phrase" de band-composer: antes
  // de poblar una tabla, comprobar quién lee su salida.
  const GENRE_CONTOURS = {
    // (2026-09-01) Se BORRARON las filas de acustico/newage/nativeamerican añadidas ese
    // mismo día: sus generadores son jazz-melody (acustico) y orchestral-melody
    // (newage/nativeamerican) — no pasan por la ruta ngram y las filas eran letra muerta
    // que inflaba el informe de excelencia. Exactamente la trampa de la advertencia de
    // arriba: leerla ANTES de poblar. La de fusion es anterior y queda documentada allí.
    // Fusión: la llamada corta y respondona del funk — sube de golpe, se queda arriba un
    // momento y cae de vuelta a casa. Nada de arcos largos: en el funk la frase muerde,
    // contesta y se calla para que el groove siga sonando.
    fusion: [
      [0, 3, 2, 0, -2, 0],
      [0, 0, 3, 5, 3, 0],
      [0, -2, 0, 3, 2, 0],
    ],
    // DARK (2026-08-28, el usuario: "plano, sí"). Su sonido está resuelto —timbre, espacio
    // y dirección al 100— pero componía con contornos genéricos. El gesto del género es la
    // CAÍDA: la frase entra arriba y se deja ir, con la nota final tenida en el fondo. El
    // tercer contorno es el que evita que la caída sea siempre igual: baja, se agarra a un
    // repunte y vuelve a caer más hondo — la esperanza que no llega a ningún sitio, que es
    // de lo que va el género. Nada de arcos que resuelven arriba: eso es trance.
    dark: [
      [0, -1, -3, -4, -3],
      [0, 0, -2, -5, -5],
      [0, -3, -1, -4, -6],
      [0, -2, -4, -2, -7],
    ],
    // EDM (2026-08-29): el hook de festival — sube a la nota alta y SE QUEDA. Lo que
    // hace reconocible un drop no es el recorrido sino la nota tenida arriba, con el
    // salto de octava como gesto de clímax. Nada de arcos que vuelven a casa: aquí la
    // melodía se planta.
    edm: [
      [0, 4, 7, 9, 9, 7],
      [0, 2, 4, 7, 12, 12],
      [0, 7, 9, 7, 12, 9],
    ],
    // HIP HOP: la melodía de sample — pequeña, grave y girando sobre tres o cuatro notas
    // con la b3 y la b7. No desarrolla: repite y deja hueco, porque el protagonista es la
    // voz que no está y el hueco es donde iría.
    hiphop: [
      [0, -2, -3, 0, -3, -5],
      [0, 3, 2, 0, -2, 0],
      [0, 0, -3, -2, 0, -5],
    ],
    // JAZZ: la línea bebop — corre por grados con cromatismos de paso y RESUELVE bajando
    // al acorde siguiente. El perfil es de cuerda larga, no de célula: sube, se dobla y
    // desciende resolviendo, que es como habla una frase de saxo.
    jazz: [
      [0, 2, 4, 5, 4, 2, 1, 0],
      [0, 1, 2, 5, 4, 2, 0, -1],
      [0, 4, 6, 5, 4, 2, 1, -2],
    ],
    // FUNK: la célula CORTA que insiste — dos o tres notas de la pentatónica dando
    // vueltas, con la nota repetida como recurso rítmico (en funk repetir no es pobreza,
    // es groove). El salto a la 5ª/7ª es el latigazo puntual.
    funk: [
      [0, 0, 3, 0, 5, 3],
      [0, 3, 5, 3, 0, 0],
      [0, 5, 3, 0, 3, 0],
    ],
    // SOUL: la frase VOCAL — anacrusa que sube, cima temprana y caída larga con la nota
    // final sostenida. Es el arco de alguien cantando una confidencia, no un instrumento
    // recorriendo una escala.
    soul: [
      [0, 2, 3, 5, 3, 2, 0],
      [0, 5, 3, 2, 0, -2, 0],
      [0, 3, 5, 7, 5, 3, 0],
    ],
    // Acid: secuencia 303 corta, oscilacion baja con acento al final
    acid: [
      [0, 0, 1, -1, 0, 1, 0, -1],
      [0, 1, 0, 1, 0, -1, 0, 1],
    ],
    // Trance: ascendente heroico
    trance: [
      [0, 2, 4, 5, 4, 2, 0],
      [0, 2, 4, 7, 4, 2],
    ],
    // Psytrance: ostinato nervioso de notas muy cercanas
    psytrance: [
      [0, 1, 0, -1, 0, 1, 0, 0],
      [0, 0, 1, 0, -1, 0, 0, 1],
    ],
    // Goa: modal rapido con saltos modales
    goa: [
      [0, 3, 1, 4, 2, 0],
      [0, 4, 2, 6, 4, 1],
    ],
    // Synthwave: nostalgia melodica descendente-ascendente
    synthwave: [
      [0, 4, 2, 5, 3, 0],
      [0, 3, 2, 5, 4, 2, 0],
    ],
    // Trap / Drill: motivo austero oscuro, 3-4 notas
    trap:  [[0, 1, 3, 1], [0, 3, 1, 0]],
    drill: [[0, 1, 0, 3], [0, 3, 1, -1]],
    // Dubstep: bloques simples, halftime
    dubstep: [[0, 3, 0, 5], [0, 4, 0, 3]],
    // Drum & Bass: roller, linea continua
    drumandbass: [
      [0, 2, 4, 2, 5, 3],
      [0, 4, 2, 5, 3, 0],
    ],
    // Minimal: MUY corto y repetitivo
    minimal: [
      [0, 1, 0, -1],
      [0, 0, 1, 0],
    ],
    // Techhouse: groove percusivo con saltos cortos
    techhouse: [
      [0, 2, 0, 3, 0, 2],
      [0, 3, 2, 0, 3],
    ],
    // Deep house: jazzy melodic
    deephouse: [
      [0, 2, 4, 2, 5, 3, 0],
      [0, 4, 2, 5, 2, 0],
    ],
    // Industrial / Hardtechno: pocos contornos, mas repetitivos
    industrial: [[0, 1, 0, 1], [0, -1, 0, -1]],
    hardtechno: [[0, 1, 0, 0], [0, 0, 1, 0]],
    // Lofi: humanizado suave
    lofi: [
      [0, 2, 4, 2, 0],
      [0, 2, 1, 3, 0],
    ],
    // Arabic: contorno modal caracteristico
    arabic: [
      [0, 1, 4, 3, 1, 0],
      [0, 4, 1, 3, 0, -1],
    ],
    // ============================================================
    // GENEROS DE BANDA — contornos cantables stepwise-priorizados.
    // Mezcla de arco (subida-bajada), pregunta-respuesta y valle.
    // Priorizan movimiento conjunto (±1 grado) con saltos ocasionales
    // de tercera o cuarta para climax. Target: stepwiseRatio >= 0.5.
    // ============================================================
    rock: [
      [0, 2, 4, 2, 0, -1, 0],         // arco con retorno (hook classic)
      [0, 1, 2, 3, 2, 0, -1, 0],      // subida stepwise + valle
      [0, 2, 0, 3, 2, 0],             // pregunta-respuesta corta
      [0, 4, 2, 1, 0, -1],            // salto de cuarta + resolucion
    ],
    pop: [
      [0, 2, 4, 3, 1, 0, 2, 0],       // AABA pop
      [0, 1, 3, 4, 2, 0],             // ascenso suave + valle
      [0, 2, 0, -1, 0, 2, 4, 2],      // hook con refrain
      [0, 4, 2, 3, 1, 0],             // climax en 4 + descenso
    ],
    punk: [
      [0, 2, 0, 2, 4, 2],             // repeticion agresiva
      [0, 0, 2, 2, 4, 4, 2, 0],       // pedal + acento
    ],
    reggae: [
      [0, 2, 1, 0, -1, 0],            // relajado, offbeat
      [0, 1, 2, 1, 0, 2, 0],          // bobbing stepwise
    ],
    ska: [
      [0, 2, 4, 3, 2, 0],             // brassy arco
      [0, 4, 2, 1, 0, 2, 0],          // salto + resolucion
    ],
    blues: [
      [0, 3, 0, -2, 0, 3],            // blues turn (minor 3rd)
      [0, -2, 0, 3, 5, 3, 0],         // call-and-response
      [0, 3, 5, 3, 0, -2, 0],         // arco blues pentatonico
    ],
    metal: [
      [0, 2, 4, 5, 4, 2, 0, -1],      // ascenso phrygian
      [0, 1, 0, 4, 2, 0],             // bII tension
      [0, 3, 5, 7, 5, 3, 0],          // arco oscuro amplio
    ],
    hardrock: [
      [0, 2, 4, 5, 4, 2, 0],          // classic arc
      [0, 4, 2, 5, 2, 0],             // climax + descenso
      [0, -1, 0, 2, 4, 2, 0],         // valle + arco
    ],
    grunge: [
      [0, 2, 3, 2, 0, -1, 0],         // arco sombrio
      [0, 3, 2, 0, -2, 0],            // descenso dorian
    ],
    funkrock: [
      [0, 2, 0, 4, 2, 0, 3, 0],       // groove syncopado
      [0, 4, 2, 0, 2, 3, 0],          // pentatonic riff
    ],
  };

  // ============================================================
  // RITMOS DE MOTIVO POR GENERO (override por seccion)
  //
  // Cada slot es { step, weight }. El motivo se distribuye en los slots.
  // Esto controla la densidad y grip ritmico caracteristico del genero.
  // ============================================================
  const GENRE_MOTIF_RHYTHMS = {
    // EDM (2026-08-29): pocas notas y LARGAS — el hook del drop se sostiene sobre el kick
    // en vez de esquivarlo. Un festival no se canta a semicorcheas.
    edm: {
      verse:  [{ step: 0, weight: 0.9, duration: 4 }, { step: 8, weight: 0.85, duration: 4 }],
      chorus: [{ step: 0, weight: 1, duration: 4 }, { step: 6, weight: 0.8, duration: 2 },
               { step: 8, weight: 1, duration: 4 }, { step: 14, weight: 0.75, duration: 2 }],
    },
    // HIP HOP: boom-bap — entra a contratiempo y deja el 1 al bombo. Las notas caen en los
    // huecos del beat porque el beat es el protagonista; la melodía comenta.
    hiphop: {
      verse: [{ step: 2, weight: 0.85, duration: 2 }, { step: 7, weight: 0.7, duration: 1 },
              { step: 10, weight: 0.8, duration: 2 }],
    },
    // JAZZ: corcheas corridas con acento en el contratiempo — el swing lo pone la agógica,
    // pero la CÉLULA tiene que ser continua o no hay línea que frasear.
    jazz: {
      verse:  [{ step: 0, weight: 0.8, duration: 1 }, { step: 2, weight: 0.95, duration: 1 },
               { step: 4, weight: 0.75, duration: 1 }, { step: 6, weight: 0.9, duration: 1 },
               { step: 8, weight: 0.8, duration: 1 }, { step: 10, weight: 0.95, duration: 1 },
               { step: 12, weight: 0.75, duration: 2 }],
      chorus: [{ step: 0, weight: 0.85, duration: 1 }, { step: 3, weight: 0.9, duration: 1 },
               { step: 6, weight: 0.95, duration: 1 }, { step: 8, weight: 0.8, duration: 1 },
               { step: 11, weight: 0.9, duration: 1 }, { step: 14, weight: 0.85, duration: 2 }],
    },
    // FUNK: los 16avos del "y de" — nunca en el pulso, que es del bombo y del bajo. La
    // célula es corta y vuelve, y el silencio entre golpes es parte del groove.
    funk: {
      verse:  [{ step: 3, weight: 0.9, duration: 1 }, { step: 6, weight: 0.85, duration: 1 },
               { step: 7, weight: 0.7, duration: 1 }, { step: 11, weight: 0.9, duration: 1 },
               { step: 14, weight: 0.8, duration: 2 }],
      chorus: [{ step: 3, weight: 0.95, duration: 1 }, { step: 6, weight: 0.9, duration: 1 },
               { step: 10, weight: 0.85, duration: 1 }, { step: 11, weight: 0.75, duration: 1 },
               { step: 14, weight: 0.9, duration: 2 }],
    },
    // SOUL: anacrusa y nota tenida — entra ANTES del compás (paso 14 del anterior no se
    // puede escribir aquí, así que entra en el 2 y se sostiene) y aguanta. Pocas notas,
    // mucho aire y una cima larga: lo contrario del relleno.
    soul: {
      verse:  [{ step: 2, weight: 0.8, duration: 3 }, { step: 6, weight: 0.9, duration: 4 },
               { step: 12, weight: 0.75, duration: 3 }],
      chorus: [{ step: 0, weight: 0.85, duration: 2 }, { step: 3, weight: 0.95, duration: 5 },
               { step: 10, weight: 0.9, duration: 4 }],
    },

    // DARK (2026-08-28): notas LARGAS y pocas, con el silencio haciendo la mitad del
    // trabajo. Cae en el 1 y se queda; el gesto corto del 11 es el único que interrumpe,
    // y llega tarde a propósito — en dark la tensión la crea lo que tarda en pasar algo.
    // El estribillo no añade notas, las alarga: crecer aquí es pesar más, no correr más.
    dark: {
      verse:  [{ step: 0, weight: 0.95, duration: 5 }, { step: 8, weight: 0.7, duration: 3 },
               { step: 11, weight: 0.6, duration: 1 }],
      chorus: [{ step: 0, weight: 1, duration: 6 }, { step: 8, weight: 0.85, duration: 4 },
               { step: 14, weight: 0.7, duration: 2 }],
    },
    // FUSIÓN (2026-08-28): el motivo del electro-funk vive en el "y de" — cae en el 1 con
    // peso, y el resto de la célula esquiva los pulsos donde ya está el kick (0-4-8-12).
    // Sin fila, el motivo caía a la rejilla genérica y aterrizaba ENCIMA del bombo, que es
    // como se pierde el groove: dos cosas fuertes en el mismo sitio no sincopan, chocan.
    // El estribillo añade el 6 y el 14 (el empujón hacia el compás siguiente).
    fusion: {
      verse:  [{ step: 0, weight: 1, duration: 1.5 }, { step: 3, weight: 0.72, duration: 0.5 },
               { step: 6, weight: 0.85, duration: 1 }, { step: 10, weight: 0.7, duration: 0.5 },
               { step: 14, weight: 0.78, duration: 1 }],
      chorus: [{ step: 0, weight: 1, duration: 1 }, { step: 3, weight: 0.8, duration: 0.5 },
               { step: 6, weight: 0.9, duration: 1 }, { step: 7, weight: 0.68, duration: 0.5 },
               { step: 10, weight: 0.82, duration: 0.5 }, { step: 14, weight: 0.88, duration: 1.5 }],
    },
    // (2026-09-01) Filas de acustico/newage/nativeamerican borradas el mismo día que
    // nacieron: letra muerta — ver la nota gemela en GENRE_CONTOURS.
    // Acid: 16th ostinato, staccato. Downbeats con sustain breve.
    acid: {
      verse:  [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map((step) => ({ step, weight: step % 4 === 0 ? 0.95 : 0.72, duration: step % 4 === 0 ? 1 : 0.5 })),
      chorus: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map((step) => ({ step, weight: step % 4 === 0 ? 1 : 0.78, duration: step % 4 === 0 ? 1 : 0.5 })),
    },
    // Psytrance: 16th denso staccato, downbeat mas marcado
    psytrance: {
      verse:  [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map((step) => ({ step, weight: step % 4 === 0 ? 1 : 0.7, duration: 0.5 })),
    },
    // Minimal: MUY sparse, sustain en downbeat para dar espacio
    minimal: {
      verse: [{ step: 0, weight: 0.9, duration: 4 }, { step: 8, weight: 0.7, duration: 4 }],
      loop:  [{ step: 0, weight: 0.85, duration: 4 }, { step: 8, weight: 0.65, duration: 4 }],
    },
    // Trap: halftime, downbeat largo + punchy stabs
    trap: {
      verse: [{ step: 0, weight: 1, duration: 2 }, { step: 6, weight: 0.6, duration: 1 }, { step: 10, weight: 0.7, duration: 1 }],
    },
    // Drill: stabs cortos y rapidos
    drill: {
      verse: [{ step: 0, weight: 0.95, duration: 1 }, { step: 3, weight: 0.6, duration: 0.5 }, { step: 8, weight: 0.85, duration: 1 }, { step: 11, weight: 0.6, duration: 0.5 }],
    },
    // Dubstep: wobble blocks (2 steps), halftime
    dubstep: {
      drop: [{ step: 0, weight: 1, duration: 4 }, { step: 4, weight: 0.85, duration: 2 }, { step: 8, weight: 1, duration: 4 }, { step: 12, weight: 0.85, duration: 2 }],
    },
    // D&B: roller staccato
    drumandbass: {
      verse:  [{ step: 0, weight: 0.9, duration: 1 }, { step: 4, weight: 0.7, duration: 0.5 }, { step: 8, weight: 0.9, duration: 1 }, { step: 10, weight: 0.8, duration: 0.5 }, { step: 12, weight: 0.8, duration: 0.5 }, { step: 14, weight: 0.75, duration: 0.5 }],
    },
    // Lofi: pocket humano con notas de 8th y algunas mas largas al final
    lofi: {
      verse: [{ step: 0, weight: 0.85, duration: 2 }, { step: 3, weight: 0.6, duration: 1 }, { step: 6, weight: 0.7, duration: 2 }, { step: 10, weight: 0.65, duration: 1 }, { step: 13, weight: 0.6, duration: 3 }],
    },
    // Trance: 16th lifty con downbeats mas sostenidos
    trance: {
      chorus: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map((step) => ({ step, weight: step % 4 === 0 ? 0.95 : 0.75, duration: step % 4 === 0 ? 2 : 1 })),
    },
    // Industrial / Hardtechno: mecanicos, quarter-note sustain
    industrial: {
      verse: [{ step: 0, weight: 1, duration: 2 }, { step: 4, weight: 0.8, duration: 2 }, { step: 8, weight: 0.9, duration: 2 }, { step: 12, weight: 0.8, duration: 2 }],
    },
    hardtechno: {
      verse: [{ step: 0, weight: 1, duration: 1 }, { step: 4, weight: 0.85, duration: 1 }, { step: 8, weight: 1, duration: 1 }, { step: 12, weight: 0.85, duration: 1 }],
    },
    // House: 8ths con swing, downbeat enfatizado. Melodias cantables 8th-based.
    house: {
      verse:  [{ step: 0, weight: 0.92, duration: 2 }, { step: 2, weight: 0.7, duration: 1 }, { step: 4, weight: 0.82, duration: 1 }, { step: 6, weight: 0.7, duration: 1 }, { step: 8, weight: 0.9, duration: 2 }, { step: 10, weight: 0.7, duration: 1 }, { step: 12, weight: 0.82, duration: 1 }, { step: 14, weight: 0.7, duration: 1 }],
      chorus: [{ step: 0, weight: 1, duration: 2 }, { step: 2, weight: 0.78, duration: 1 }, { step: 4, weight: 0.88, duration: 1 }, { step: 6, weight: 0.76, duration: 1 }, { step: 8, weight: 0.96, duration: 2 }, { step: 10, weight: 0.78, duration: 1 }, { step: 12, weight: 0.88, duration: 1 }, { step: 14, weight: 0.76, duration: 1 }],
    },
    // Techno: 16th driving, hypnotic y mecanico
    techno: {
      verse:  [{ step: 0, weight: 1, duration: 1 }, { step: 2, weight: 0.7, duration: 1 }, { step: 4, weight: 0.85, duration: 1 }, { step: 6, weight: 0.7, duration: 1 }, { step: 8, weight: 0.95, duration: 1 }, { step: 10, weight: 0.7, duration: 1 }, { step: 12, weight: 0.85, duration: 1 }, { step: 14, weight: 0.7, duration: 1 }],
      chorus: [0,2,4,6,8,10,12,14].map((step) => ({ step, weight: step % 4 === 0 ? 1 : 0.78, duration: 1 })),
    },
    // Tech-house: groove 8ths con acentos syncopados
    techhouse: {
      verse: [{ step: 0, weight: 0.95, duration: 2 }, { step: 3, weight: 0.65, duration: 1 }, { step: 6, weight: 0.75, duration: 1 }, { step: 8, weight: 0.9, duration: 2 }, { step: 11, weight: 0.65, duration: 1 }, { step: 14, weight: 0.75, duration: 1 }],
    },
    // Deep house: melodia suave con notas largas y sparse
    deephouse: {
      verse: [{ step: 0, weight: 0.9, duration: 4 }, { step: 6, weight: 0.6, duration: 2 }, { step: 10, weight: 0.75, duration: 3 }],
      chorus: [{ step: 0, weight: 1, duration: 4 }, { step: 4, weight: 0.78, duration: 2 }, { step: 8, weight: 0.92, duration: 3 }, { step: 12, weight: 0.78, duration: 3 }],
    },
    // Goa: phrygian 16th con acentos impredecibles
    goa: {
      verse: [0,1,2,4,5,6,8,9,10,12,13,14].map((step) => ({ step, weight: step % 4 === 0 ? 0.95 : 0.7, duration: 0.5 })),
    },
    // Gabber / hardcore: stabs rapidos en downbeats
    gabber: {
      verse: [0,2,4,6,8,10,12,14].map((step) => ({ step, weight: step % 4 === 0 ? 1 : 0.82, duration: 0.5 })),
    },
    hardcore: {
      verse: [0,2,4,6,8,10,12,14].map((step) => ({ step, weight: step % 4 === 0 ? 1 : 0.8, duration: 0.5 })),
    },
    // Synthwave: retro 80s, lead melódico arpegiado
    synthwave: {
      verse: [{ step: 0, weight: 0.95, duration: 2 }, { step: 2, weight: 0.75, duration: 1 }, { step: 4, weight: 0.85, duration: 2 }, { step: 6, weight: 0.7, duration: 1 }, { step: 8, weight: 0.9, duration: 2 }, { step: 12, weight: 0.8, duration: 2 }],
      chorus: [{ step: 0, weight: 1, duration: 2 }, { step: 2, weight: 0.82, duration: 1 }, { step: 4, weight: 0.9, duration: 2 }, { step: 6, weight: 0.78, duration: 1 }, { step: 8, weight: 0.96, duration: 2 }, { step: 10, weight: 0.8, duration: 1 }, { step: 12, weight: 0.88, duration: 2 }, { step: 14, weight: 0.75, duration: 1 }],
    },
    // Reggaeton: dembow melodic stab en 1, 3.5, 8, 10.5
    reggaeton: {
      verse: [{ step: 0, weight: 1, duration: 1 }, { step: 3, weight: 0.75, duration: 1 }, { step: 6, weight: 0.7, duration: 1 }, { step: 8, weight: 0.95, duration: 1 }, { step: 11, weight: 0.75, duration: 1 }, { step: 14, weight: 0.7, duration: 1 }],
    },
    // Afrobeats: syncopado tropical con pocas notas
    afrobeats: {
      verse: [{ step: 0, weight: 0.9, duration: 2 }, { step: 3, weight: 0.72, duration: 1 }, { step: 6, weight: 0.8, duration: 1 }, { step: 8, weight: 0.88, duration: 2 }, { step: 11, weight: 0.72, duration: 1 }, { step: 14, weight: 0.78, duration: 1 }],
    },
    // Ambient: sustain largo, pocas notas, sin pulso
    ambient: {
      verse: [{ step: 0, weight: 0.85, duration: 8 }, { step: 8, weight: 0.75, duration: 8 }],
      chorus: [{ step: 0, weight: 0.9, duration: 6 }, { step: 6, weight: 0.7, duration: 5 }, { step: 11, weight: 0.75, duration: 5 }],
    },
    // Breakbeat: polirritmico, acentos irregulares
    breakbeat: {
      verse: [{ step: 0, weight: 0.95, duration: 1 }, { step: 3, weight: 0.7, duration: 0.5 }, { step: 6, weight: 0.75, duration: 1 }, { step: 9, weight: 0.85, duration: 0.5 }, { step: 11, weight: 0.7, duration: 1 }, { step: 14, weight: 0.72, duration: 0.5 }],
    },
  };

  // ============================================================
  // Variaciones de progresion por familia tematica:
  //   A → tesis (sin cambio, progresion base)
  //   B → rotacion +1 (cambia punto de partida de la progresion)
  //   C → retrograde (invierte orden de acordes)
  //   D → intercala con tonica (rellena con vuelta a I entre cada)
  // Esto hace que dos secciones del mismo sectionKey pero de diferentes
  // familias suenen armonicamente distintas.
  // ============================================================
  function applyFamilyVariation(base, family) {
    const progression = base.map((entry) => ({ ...entry }));
    const fam = String(family || 'A').toUpperCase();
    if (fam === 'A' || progression.length <= 1) return progression;
    if (fam === 'B') {
      // Rotacion cicllica +1: el segundo acorde se convierte en el primero
      return [...progression.slice(1), progression[0]];
    }
    if (fam === 'C') {
      return progression.slice().reverse();
    }
    if (fam === 'D') {
      const tonic = progression[0];
      const mixed = [];
      progression.forEach((entry, idx) => {
        mixed.push(entry);
        if (idx < progression.length - 1) mixed.push(tonic);
      });
      return mixed;
    }
    return progression;
  }

  // ============================================================
  // Ritmo del motivo (slots de nota dentro de un bar de 16 steps).
  // Cada valor es { step, weight } donde weight → velocidad.
  // ============================================================
  const MOTIF_RHYTHMS = {
    verse:  [{ step: 0, weight: 0.9 }, { step: 4, weight: 0.7 }, { step: 8, weight: 0.85 }, { step: 12, weight: 0.7 }],
    chorus: [{ step: 0, weight: 0.95 }, { step: 2, weight: 0.65 }, { step: 4, weight: 0.85 }, { step: 6, weight: 0.6 }, { step: 8, weight: 0.9 }, { step: 10, weight: 0.65 }, { step: 12, weight: 0.85 }, { step: 14, weight: 0.6 }],
    drop:   [{ step: 0, weight: 1 }, { step: 3, weight: 0.75 }, { step: 4, weight: 0.9 }, { step: 6, weight: 0.65 }, { step: 8, weight: 0.95 }, { step: 10, weight: 0.7 }, { step: 12, weight: 0.9 }, { step: 15, weight: 0.8 }],
    build:  [{ step: 0, weight: 0.85 }, { step: 4, weight: 0.8 }, { step: 8, weight: 0.85 }, { step: 10, weight: 0.7 }, { step: 12, weight: 0.85 }, { step: 14, weight: 0.8 }],
    bridge: [{ step: 0, weight: 0.85 }, { step: 6, weight: 0.7 }, { step: 10, weight: 0.75 }, { step: 14, weight: 0.7 }],
    break:  [{ step: 0, weight: 0.8 }, { step: 8, weight: 0.7 }],
    intro:  [{ step: 0, weight: 0.7 }, { step: 8, weight: 0.6 }],
    outro:  [{ step: 0, weight: 0.7 }, { step: 8, weight: 0.6 }],
    loop:   [{ step: 0, weight: 0.85 }, { step: 4, weight: 0.7 }, { step: 8, weight: 0.8 }, { step: 12, weight: 0.7 }],
  };

  // ============================================================
  // EL LEAD IBA A SU RITMO — resolución del patrón por sección
  // ============================================================
  // "El lead de techno parece que va por su cuenta, a su ritmo, más lento que la canción"
  // (oído 07-26). Y era literal. Dos fallos encadenados:
  //
  //  1) getAutoComposerSectionKey NUNCA produce la clave 'chorus': mapea chorus→drop,
  //     peak/final→drop, intro/outro→break, groove→verse. Pero siete géneros (techno,
  //     house, acid, trance, deephouse, synthwave, ambient) tienen su patrón escrito
  //     justamente en 'chorus' → esas tablas eran código muerto, nunca se consultaban.
  //  2) De las cinco claves que SÍ llegan (verse/drop/build/break/loop), la mayoría de
  //     géneros solo cubren una. Medido: el 80% de las combinaciones género×sección caía
  //     al MOTIF_RHYTHMS genérico, que es [0,4,8,12] en verse/loop — negras, el mismo
  //     pulso que el bombo — y [0,8] en break, o sea la MITAD de lento que el bombo.
  //     Y break es donde caen intro y outro.
  //
  // Resultado: el techno tenía su rejilla de semicorcheas solo en la fase 'groove'; en
  // todo lo demás el lead tocaba negras o blancas mientras la percusión iba a 16avos. De
  // ahí las dos cosas que se oían a la vez: "va más lento" y "va por su cuenta" (porque
  // la rejilla le cambiaba bajo los pies en cada cambio de fase).
  //
  // La cadena de equivalencias musicales: si el género no define ESTA sección, se usa la
  // más parecida que sí tenga, antes que caer a un genérico que no sabe de qué género es.
  const SECCIONES_EQUIVALENTES = {
    verse:  ['verse', 'loop', 'chorus', 'drop'],
    loop:   ['loop', 'verse', 'chorus', 'drop'],
    drop:   ['drop', 'chorus', 'verse', 'loop'],
    chorus: ['chorus', 'drop', 'verse', 'loop'],
    build:  ['build', 'chorus', 'drop', 'verse', 'loop'],
    bridge: ['bridge', 'verse', 'loop', 'chorus'],
    break:  ['break', 'verse', 'loop', 'chorus', 'drop'],
    intro:  ['intro', 'break', 'verse', 'loop'],
    outro:  ['outro', 'break', 'verse', 'loop'],
  };
  // Sitios donde la música RESPIRA: si el patrón viene prestado de una sección densa hay
  // que aclararlo, o el break dejaría de ser un break.
  const SECCIONES_RALAS = new Set(['break', 'intro', 'outro']);

  // Se queda con los ataques de más peso: conserva la REJILLA y los acentos del género
  // (que es lo que lo hace reconocible) con menos notas — en vez de un [0,8] anónimo.
  function diluirRitmo(slots) {
    const cuantos = Math.max(2, Math.round(slots.length * 0.4));
    if (cuantos >= slots.length) return slots;
    const porPeso = slots.slice().sort((a, b) => (Number(b.weight) || 0) - (Number(a.weight) || 0));
    const elegidos = new Set(porPeso.slice(0, cuantos).map((slot) => slot.step));
    return slots.filter((slot) => elegidos.has(slot.step));
  }

  function resolverRitmoDeGenero(genreRhythms, sectionKey) {
    if (!genreRhythms) return null;
    const cadena = SECCIONES_EQUIVALENTES[sectionKey] || [sectionKey, 'verse', 'loop'];
    for (const clave of cadena) {
      const slots = genreRhythms[clave];
      if (!Array.isArray(slots) || !slots.length) continue;
      if (clave === sectionKey) return slots;
      return SECCIONES_RALAS.has(sectionKey) ? diluirRitmo(slots) : slots;
    }
    return null;
  }

  function clampFn(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function clampToRegister(midi, register) {
    const [lo, hi] = register || [24, 96];
    let out = midi;
    while (out > hi) out -= 12;
    while (out < lo) out += 12;
    return Math.max(24, Math.min(96, Math.round(out)));
  }

  function fitMidiNearReference(midi, reference, register) {
    if (!Number.isFinite(Number(reference))) return clampToRegister(midi, register);
    const [lo, hi] = register || [24, 96];
    let candidate = Math.round(Number(midi));
    let best = clampToRegister(candidate, register);
    let bestDistance = Math.abs(best - reference);
    for (let octave = -3; octave <= 3; octave += 1) {
      const shifted = candidate + octave * 12;
      if (shifted < lo - 12 || shifted > hi + 12) continue;
      const fitted = clampToRegister(shifted, register);
      const distance = Math.abs(fitted - reference);
      if (distance < bestDistance) {
        best = fitted;
        bestDistance = distance;
      }
    }
    return best;
  }

  // Géneros con armonía de jazz: sus tríadas se extienden a acordes de 7ª/9ª.
  const JAZZ_HARMONY_GENRES = new Set(['jazz', 'lofi', 'blues', 'funk', 'latin', 'salsa', 'bossanova']);

  function getChordIntervalsForQuality(quality) {
    const q = String(quality || 'min').toLowerCase();
    if (q === 'maj') return [0, 4, 7];
    if (q === 'sus2') return [0, 2, 7];
    if (q === 'sus4') return [0, 5, 7];
    if (q === 'power' || q === 'power5') return [0, 7, 12];
    if (q === 'dim') return [0, 3, 6];
    if (q === 'aug') return [0, 4, 8];
    // Calidades extendidas (jazz): 7ª/9ª. Si la progresión las pide, se usan.
    if (q === 'maj7') return [0, 4, 7, 11];
    if (q === 'min7' || q === 'm7') return [0, 3, 7, 10];
    if (q === 'dom7' || q === '7') return [0, 4, 7, 10];
    if (q === 'm7b5' || q === 'halfdim') return [0, 3, 6, 10];
    if (q === 'dim7') return [0, 3, 6, 9];
    if (q === 'maj9') return [0, 4, 7, 11, 14];
    if (q === 'min9') return [0, 3, 7, 10, 14];
    return [0, 3, 7];
  }

  function voiceLeadChordNotes(rawChord, previousChord, register) {
    if (!Array.isArray(rawChord) || rawChord.length === 0) return [];
    if (!Array.isArray(previousChord) || previousChord.length === 0) {
      return rawChord.map((note) => clampToRegister(note, register)).sort((a, b) => a - b);
    }
    const voiced = rawChord.map((note, idx) => {
      const reference = previousChord[Math.min(idx, previousChord.length - 1)];
      return fitMidiNearReference(note, reference, register);
    });
    return Array.from(new Set(voiced)).sort((a, b) => a - b);
  }

  function snapNoteTowardChord(note, chordNotes, register) {
    if (!Array.isArray(chordNotes) || chordNotes.length === 0) return clampToRegister(note, register);
    let best = clampToRegister(note, register);
    let bestDistance = Infinity;
    chordNotes.forEach((chordNote) => {
      for (let octave = -2; octave <= 2; octave += 1) {
        const candidate = fitMidiNearReference(chordNote + octave * 12, note, register);
        const distance = Math.abs(candidate - note);
        if (distance < bestDistance) {
          best = candidate;
          bestDistance = distance;
        }
      }
    });
    return best;
  }

  // ============================================================
  // Construye una progresion de N bars a partir de la plantilla de
  // seccion. Si existe window.getAutoComposerMacroHarmonyPlan, usa su
  // progression para los offsets/qualities; si no, usa la plantilla.
  // ============================================================
  // ============================================================
  // Lee state.autoComposerSongPlan para la seccion actual. Devuelve
  //   { family: 'A'|'B'|'C'|'D', familyOffset: semitones }
  // o null si no hay songPlan.
  // ============================================================
  function getSongPlanContext(sectionKey) {
    const state = window.state || {};
    const songPlan = state.autoComposerSongPlan;
    if (!songPlan || !Array.isArray(songPlan.goals)) return null;
    const currentStep = Number(state.playbackStepCounter) || 0;
    const stepsPerBar = window.STEPS || 16;
    const currentBar = Math.floor(currentStep / stepsPerBar);
    // Busca el goal cuyo rango [startBar, startBar+bars) contiene currentBar
    for (let i = 0; i < songPlan.goals.length; i += 1) {
      const g = songPlan.goals[i];
      const gStart = Number(g.startBar) || 0;
      const gEnd = gStart + (Number(g.bars) || 0);
      if (currentBar >= gStart && currentBar < gEnd && g.sectionKey === sectionKey) {
        return { family: g.family || 'A', familyOffset: Number(g.familyOffset) || 0 };
      }
    }
    // Fallback: usa el primer goal que matchee sectionKey
    const any = songPlan.goals.find((g) => g.sectionKey === sectionKey);
    return any ? { family: any.family || 'A', familyOffset: Number(any.familyOffset) || 0 } : null;
  }

  // Parser de progresión en cifrado romano ("I-V-vi-IV") → [{degree, quality}].
  // Las del pool de AUTO_COMPOSER_HARMONY_PROFILES (incl. las inyectadas por
  // chord-ngram) vienen en este formato; lo convertimos al que usa buildProgression.
  const PHRASE_ROMAN_DEGREE = { i: 0, ii: 1, iii: 2, iv: 3, v: 4, vi: 5, vii: 6 };
  // ¿En qué modo está escrita una progresión? Lo dice su tónica: «I» mayor, «i» menor. Con las dos o ninguna, neutra.
  function modoDeLaProgresion(texto) {
    const tonicas = String(texto || '').split('-').map((ficha) => ficha.trim().replace(/[^ivIV#b]/g, '')).filter((ficha) => /^(i|I)$/.test(ficha));
    const mayor = tonicas.includes('I');
    const menor = tonicas.includes('i');
    return mayor === menor ? null : (mayor ? 'mayor' : 'menor');
  }
  // La bolsa del género filtrada al modo de la escala viva (tercera mayor o menor sobre la tónica). Nunca deja menos de
  // DOS: con una sola, la cara sonaría con la misma progresión en todas sus canciones, y eso es peor que el modo cruzado.
  function bolsaEnElModoDeLaEscala(bolsa) {
    if (window.BOLSA_EN_EL_MODO_DE_LA_CARA === false || !Array.isArray(bolsa) || bolsa.length < 2) return bolsa;
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos)) return bolsa;
    const clases = new Set(intervalos.map((intervalo) => ((Number(intervalo) % 12) + 12) % 12));
    const modoDeLaCara = clases.has(4) && !clases.has(3) ? 'mayor' : (clases.has(3) && !clases.has(4) ? 'menor' : null);
    if (!modoDeLaCara) return bolsa;
    const delModo = bolsa.filter((texto) => { const modo = modoDeLaProgresion(texto); return modo === null || modo === modoDeLaCara; });
    return delModo.length >= 2 ? delModo : bolsa;
  }
  function parseRomanProgression(str) {
    if (typeof str !== 'string') return null;
    const out = [];
    for (const raw of str.split('-')) {
      const token = raw.trim();
      const m = token.match(/^[b#]?([ivIV]+)/);
      if (!m) continue;
      const roman = m[1];
      const degree = PHRASE_ROMAN_DEGREE[roman.toLowerCase()];
      if (degree == null) continue;
      out.push({ degree, quality: roman === roman.toUpperCase() ? 'maj' : 'min' });
    }
    return out.length ? out : null;
  }
  // Índice determinista por clave → misma progresión para todos los tracks de una
  // (género, sección) = coherencia, con variedad entre secciones.
  function phraseStableIndex(str, mod) {
    // Un solo dueño (src/core/semillas.js): el hash lineal de antes colisionaba sistemáticamente con
    // pools de 7-8 (canciones 13 y 20 con la misma progresión). Contrato: `npm run check:contratos`.
    if (window.Semillas) return window.Semillas.indiceEstable(str, mod);
    let h = 0;
    for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) | 0;
    return ((h % mod) + mod) % mod;
  }


  function calidadDelGradoEnElModo(grado) {
    const escala = window.gradosParaJuzgarAfinacion('calidad-del-grado');
    const tercera = (((escala[(grado + 2) % escala.length] - escala[grado % escala.length]) % 12) + 12) % 12;
    return tercera === 4 ? 'maj' : 'min';
  }

  // Ningún grado cae en un acorde disminuido que nadie escribió (ver escala-canonica.js). La calidad del sustituto es la
  // del modo, no la del acorde que sustituye.
  function acordesSinDisminuidos(acordes, genero) {
    const gradosEstables = window.EscalaCanonica?.gradosSinDisminuidos(acordes.map((acorde) => acorde.degree), genero);
    if (!gradosEstables) return acordes;
    return acordes.map((acorde, indice) => (gradosEstables[indice] === acorde.degree ? acorde
      : { ...acorde, degree: gradosEstables[indice], quality: calidadDelGradoEnElModo(gradosEstables[indice]) }));
  }

  function buildProgression(options) {
    const state = window.state || {};
    const sectionKey = options.sectionKey;
    const genreKey = options.genreKey;
    const totalBars = options.totalBars;
    // Progresión APRENDIDA (motor entrenado): usar el pool de
    // AUTO_COMPOSER_HARMONY_PROFILES[genre].progressions, donde chord-ngram inyecta
    // las progresiones del modelo entrenado, en vez de la tabla autorada
    // GENRE_PROGRESSIONS. Elección estable por (género,sección) → coherente entre
    // tracks. Opt-out con USE_LEARNED_PROGRESSIONS = false.
    let base = null;
    // LA PARTITURA ÚNICA MANDA (2026-10-05, techno y minimal): el solista y la base leen la MISMA progresión
    // por sección, ya compuesta y elegida (partitura-unica.js). `componiendo` es la propia partitura pidiendo
    // candidatas: ahí se compone como siempre.
    const acordesDeLaPartitura = (!options.componiendo && window.PartituraUnica && window.PartituraUnica.activaPara(genreKey))
      ? window.PartituraUnica.armoniaPara(genreKey, sectionKey)
      : (options.componiendo ? null : window.PlanArmonico?.armoniaDeLaSeccion(genreKey, sectionKey));   // disco, gypsy swing, orquestal (12-27)
    if (acordesDeLaPartitura) base = acordesDeLaPartitura.map((acorde) => ({ degree: acorde.degree, quality: acorde.quality }));
    // LA CARA MANDA LA PROGRESIÓN EN ASIANDUB (2026-10-22, `npm run variedad`: el 90 % de las parejas de canciones
    // compartía una progresión de ocho). Sus siete caras declaran la suya (drone, ambient, modal, tension, reggaeTwo)
    // y nadie la leía: el plan tiraba del pool del género, tres progresiones sin gramática, y todas acababan en
    // i-iv-i-V o i-bVII-i. Ahora la base es la de la cara; la gramática del género la varía por canción.
    // Knob: window.ASIANDUB_PROGRESION_DE_LA_CARA = false.
    // + HOUSE (2026-10-30, carta de classic: «vamp de 2 acordes», medido G-C-G-C-F-Am-G-C del pool aprendido aunque la
    // cara pedía otra cosa). Cada cara de house declara la suya —houseVamp, deepHouse, soulfulHouse, funkHouse— y es
    // la que la distingue de la vecina tanto como el bombo o el bajo.
    // + LA CARA QUE ES UN VAMP, EN CUALQUIER GÉNERO (2026-12-19, juez de caras: diez caras con carta de 1-2 acordes —deephouse
    // dubby, jungle rollers, hiphop bounce…— sonaban 3-5 raíces de la bolsa del género). Solo la cara marcada `esVamp` se
    // lee: abrir la lectura al género entero haría sonar las progresiones decorativas de las demás caras, nunca medidas.
    // + `progresionPropia` (2026-12-19, techno:melodica): la cara cuya carta es SU progresión —i-VI-III-VII lenta, no un vamp—
    // también se lee. Misma regla: solo la cara marcada.
    const recetaActiva = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const caraQueEsVamp = Boolean(recetaActiva) && (recetaActiva.esVamp === true || recetaActiva.progresionPropia === true);
    if (!base && (genreKey === 'asiandub' || genreKey === 'house' || caraQueEsVamp) && window.ASIANDUB_PROGRESION_DE_LA_CARA !== false) {
      const nombreDeLaCara = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe()?.progression : null;
      const tablaDeProgresiones = window.HarmonyEngine && window.HarmonyEngine.progressions;
      const grados = nombreDeLaCara && tablaDeProgresiones && Array.isArray(tablaDeProgresiones[nombreDeLaCara])
        ? parseRomanProgression(tablaDeProgresiones[nombreDeLaCara].join('-')) : null;
      if (grados && grados.length) base = grados;
    }
    // La progresión PROPIA de la cara se toca tal cual: ni la gramática del género ni la variación de familia la
    // reescriben (techno:melodica, 12-19: la partitura convertía su i-VI-III-VII en pedales con un v y un VII).
    const progresionPropiaLeida = Boolean(base) && !acordesDeLaPartitura && recetaActiva?.progresionPropia === true;
    const learnedPool = (window.AUTO_COMPOSER_HARMONY_PROFILES || {})[genreKey]?.progressions;
    if (!base && window.USE_LEARNED_PROGRESSIONS !== false && Array.isArray(learnedPool) && learnedPool.length) {
      // Antes la clave era `género:sección` → hash FIJO → SIEMPRE la misma progresión
      // para esa sección, en toda la sesión. Añadimos el índice de ciclo de canción
      // (estable durante una canción, cambia al empezar la siguiente): la progresión
      // VARÍA entre canciones manteniendo la coherencia intra-canción (todos los
      // tracks del mismo ciclo+sección comparten progresión).
      const songCycle = Number(state.autoComposerSongPlanCycleIndex) || 0;
      // …PERO EL CICLO NO CAMBIABA ENTRE CANCIONES (2026-10-04, huella armónica: house con la MISMA
      // progresión en 14 de 20 canciones). El ciclo cuenta las vueltas al plan DENTRO de una canción
      // (compases desde su inicio ÷ compases del plan) y el inicio se reinicia en cada canción: vale 0
      // al empezar todas, así que el hash daba siempre el mismo índice. Ahora entra el nº de canción.
      const cancionDelPool = `:${Number(state.autoComposerSongCounter) || 0}`;
      // `semillaExtra` (2026-10-05): la partitura única compone varias candidatas; la 0 es la de siempre.
      const candidataDelPool = options.semillaExtra ? `:c${options.semillaExtra}` : '';
      // LA BOLSA EN EL MODO DE LA CARA (2026-12-19, tabla de alterados: 77 de los 105 «bVII/bVI que suenan diatónicos»
      // eran progresiones escritas en menor —i-bVII-bVI-V, i-iv-bVII-bIII— de la bolsa del género tocadas en caras
      // mayores: acústico romance o nana sonaban I-vii°-vi-V, una progresión menor entera dentro de una canción mayor).
      // Se quedan las del modo de la cara (y las neutras); si no queda ninguna, la bolsa entera, como siempre.
      const bolsaDelModo = bolsaEnElModoDeLaEscala(learnedPool);
      const parsed = parseRomanProgression(bolsaDelModo[phraseStableIndex(`${genreKey}:${sectionKey}:${songCycle}${cancionDelPool}${candidataDelPool}`, bolsaDelModo.length)]);
      if (parsed && parsed.length) base = parsed;
    }
    if (!base) {
      // Fallback: tabla autorada por género/sección (comportamiento previo).
      const genreSpecific = GENRE_PROGRESSIONS[genreKey];
      // getAutoComposerSectionKey nunca devuelve chorus ni bridge (chorus → drop, bridge → build), así que el estribillo
      // de la tabla del género no sonaba y caía a la progresión genérica. La fila propia del género gana a la genérica.
      const filaEquivalente = { drop: 'chorus', build: 'bridge' }[sectionKey];
      const genreBase = genreSpecific ? (genreSpecific[sectionKey] || genreSpecific[filaEquivalente] || null) : null;
      base = genreBase || SECTION_PROGRESSIONS[sectionKey] || SECTION_PROGRESSIONS.loop;
    }
    // LA GRAMÁTICA DEL IDIOMA (2026-10-04): la base, transformada con las reglas de su género (rotar,
    // relativo, préstamo, ritmo armónico…) por (género, canción). Ver gramatica-armonica.js.
    if (window.GramaticaArmonica && !acordesDeLaPartitura && !progresionPropiaLeida) {
      const cancionDeLaGramatica = options.semillaExtra ? `${Number(state.autoComposerSongCounter) || 0}:c${options.semillaExtra}` : (Number(state.autoComposerSongCounter) || 0);
      const variada = window.GramaticaArmonica.variarGrados(base, { genero: genreKey, cancion: cancionDeLaGramatica, seccion: sectionKey });
      if (variada && variada.length) base = variada;
    }
    // Aplica variacion por familia del songPlan si existe
    const ctx = options.songPlanCtx || getSongPlanContext(sectionKey);
    // LA PARTITURA YA TRAE LA FAMILIA (2026-10-12): sus acordes salen de esta misma función (candidata con
    // `componiendo`), con la variación de familia ya aplicada. Aplicarla otra vez rotaba dos veces (B), deshacía
    // la inversión (C) o intercalaba la tónica dos veces (D): sonaba otra progresión que la que el juez eligió.
    // Knob: window.PARTITURA_FAMILIA_UNA_VEZ = false (lo de antes).
    const familyVariant = ((acordesDeLaPartitura && window.PARTITURA_FAMILIA_UNA_VEZ !== false) || progresionPropiaLeida)
      ? base.map((entrada) => ({ ...entrada })) : applyFamilyVariation(base, ctx?.family);
    let useBase = familyVariant;

    // Integra con macro-harmony-plan si esta disponible
    if (typeof window.getAutoComposerMacroHarmonyPlan === 'function') {
      try {
        const macro = window.getAutoComposerMacroHarmonyPlan({
          genreKey,
          sectionKey,
          macroPhase: state.autoComposerMacroPhase,
          songForm: state.autoComposerSongForm,
          intensity: state.autoComposerIntensity,
          energy: state.autoComposerEnergy,
        });
        if (macro && Array.isArray(macro.progressions) && macro.progressions.length > 0) {
          // EL MACRO SOLO COLOREA LO QUE NADIE DECLARÓ (2026-11-01, auditoría punto 33). Con solo nombrarse uplifting,
          // minor o dark volvía a la base: tiraba la variación de familia (B, C y D sonaban como A en 25 géneros) y
          // ponía todos los acordes en la misma calidad, préstamo modal incluido: el gypsy jazz sin su iv menor, el
          // trance entero en mayor. Y la regex miraba letras sueltas: «gypsyMinor» y «darkPsy» contienen «psy» y
          // salían mayores. Ahora se parte de la familia, se mira el nombre por palabras (lo menor gana, y «psy» no
          // dice nada: psyProgressive es i-bVII-VI-bVII) y una calidad declarada no se pisa.
          const palabrasDelNombre = String(macro.progressions[0] || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
          const calidadDelMacro = /\b(dark|tense|industrial|minor)/.test(palabrasDelNombre) ? 'min'
            : (/\b(uplift|epic|bright|hero)/.test(palabrasDelNombre) ? 'maj' : null);
          if (calidadDelMacro) useBase = familyVariant.map((entrada) => (entrada.quality ? entrada : { ...entrada, quality: calidadDelMacro }));
        }
      } catch (_err) { window.RedDeFallos?.avisar(_err, "ignora, cae a base"); }
    }

    useBase = acordesSinDisminuidos(useBase, genreKey);   // después de la gramática y la familia, que también cambian grados

    const progression = [];
    for (let bar = 0; bar < totalBars; bar += 1) {
      const entry = useBase[bar % useBase.length];
      progression.push({
        bar,
        degree: Number(entry.degree) || 0,
        quality: String(entry.quality || 'min'),
        rootOffset: 0, // se puede ajustar si la macro harmony indica transposicion
      });
    }
    acordeDeSensibleAlBordon(progression);
    // Fase 2 (coherencia armónica): expone la secuencia de grados de la progresión
    // activa para que el bajo (getArrangementDiatonicChord) toque los MISMOS acordes
    // que la melodía, en vez de su tabla independiente (GENRE_CHORD_PROGRESSIONS).
    // `publicar: false` (2026-10-05): gradosDeSeccion la calcula para una sección sin pisar la publicada.
    if (window.state && options.publicar !== false) {
      window.state.activeProgressionDegrees = progression.map((e) => Number(e.degree) || 0);
      // SELLO DE FRESCURA (2026-08-04): la publicación queda rancia si el género/canción
      // cambia y nadie re-publica (medido: 4 géneros seguidos de una sesión con los
      // mismos 10 grados). El sello canción+género deja adjudicar si estos grados son
      // DE ESTA canción o un resto de la anterior.
      window.state.activeProgressionStamp = {
        cancion: Number(window.state.autoComposerSongCounter) || 0,
        genero: String(window.state.autoComposerGenre || ''),
      };
    }
    return progression;
  }

  // ============================================================
  // Construye un motivo base: 4-6 grados diatonicos siguiendo un
  // contorno aleatorio. El primer grado es la tonica del bar, no la
  // tonica global — asi el motivo "respeta" la progresion.
  // ============================================================
  // Lead con MELODÍA APRENDIDA (selectivo): solo géneros melódicos/acústicos que
  // rutean por phrase-plan. El sampler n-gram aporta la FORMA del contorno (grados
  // aprendidos del corpus); phrase-plan sigue envolviéndola con registro/cadencia/
  // variación/hook. NO para electrónica pura (folk/jazz sonaría a idioma erróneo).
  // Flag de revert: window.MELODY_NGRAM_LEAD_ENABLED = false.
  // jazz y lofi NO van aquí: usan el JazzMelodyGenerator canónico (arpegios de 7ª
  // + tensiones, vía SymbolicComposer.pickMelodySampler) que suena a jazz de
  // verdad; meterles melodía folk del n-gram lo ensuciaba. Solo ambient/blues
  // (que no son "jazzGenres") aprovechan el n-gram en el lead de phrase-plan.
  const MELODY_NGRAM_LEAD_GENRES = new Set(['ambient', 'blues']);
  function learnedMotifDegrees(genreKey, targetLen) {
    if (!MELODY_NGRAM_LEAD_GENRES.has(String(genreKey || '').toLowerCase())) return null;
    const sampler = window.MelodyNgramSampler;
    if (!sampler || typeof sampler.generatePhrase !== 'function') return null;
    // ¿Modo mayor? Se decide por la TERCERA (grado 4 semitonos), no por el nombre:
    // la regex de antes hacía que "minorPentatonic" matcheara `pentatonic$` y pidiera
    // la frase en I MAYOR para una pentatónica MENOR. Mirar los grados no se equivoca
    // con ningún nombre nuevo que se añada al mapa.
    const gradosDeLaEscala = (typeof gradosDeEscalaViva === 'function')
      ? gradosDeEscalaViva('phrase-plan/ngram')
      : null;
    const isMajor = Array.isArray(gradosDeLaEscala) && gradosDeLaEscala.length
      ? gradosDeLaEscala.includes(4)
      : /major|lydian|ionian|mixolydian|^pentatonic$/.test(
        String((window.state && window.state.autoComposerScale) || '').toLowerCase());
    const want = Math.max(4, targetLen);
    let tokens = sampler.generatePhrase(genreKey, isMajor ? 'I' : 'i', { length: want })
      || sampler.generatePhrase(genreKey, isMajor ? 'i' : 'I', { length: want })
      || sampler.generatePhrase(genreKey, 'vi', { length: want });
    if (!Array.isArray(tokens) || tokens.length < 3) return null;
    // token de grado ("1","b3","5","b7") → índice de grado de escala 0-6
    const toIdx = (t) => { const m = String(t).match(/-?\d+/); return m ? (((parseInt(m[0], 10) - 1) % 7) + 7) % 7 : 0; };
    return tokens.slice(0, targetLen).map(toIdx);
  }

  function buildBaseMotif(options) {
    const hints = PHRASE_REGISTER_HINTS[options.genreKey] || PHRASE_REGISTER_HINTS.mixed;
    // Contour por genero si existe (capa 1 - gramatica por genero)
    const contourPool = GENRE_CONTOURS[options.genreKey] || CONTOURS;
    const contour = contourPool[Math.floor(tiradaDelCompas() * contourPool.length)];
    const targetLen = options.sectionKey === 'chorus' || options.sectionKey === 'drop' ? 5 + Math.floor(tiradaDelCompas() * 2) : 4;
    // Si el género está en la allowlist y hay melodía aprendida, usar sus grados
    // como contorno; si no, el contorno procedural de siempre.
    const learned = learnedMotifDegrees(options.genreKey, targetLen);
    const degrees = (learned && learned.length >= 3)
      ? learned
      : contour.slice(0, Math.min(contour.length, targetLen));
    if (degrees.length < targetLen) degrees.push(hints.cadence);
    if (degrees[degrees.length - 1] !== hints.cadence && tiradaDelCompas() < 0.7) {
      degrees[degrees.length - 1] = hints.cadence;
    }
    // Rhythm por genero + seccion, con cadena de equivalencias (ver resolverRitmoDeGenero)
    // y, solo si el genero no tiene NADA aprovechable, el fallback generico.
    const genreRhythms = GENRE_MOTIF_RHYTHMS[options.genreKey];
    const genreRhythmSlots = resolverRitmoDeGenero(genreRhythms, options.sectionKey);
    const slots = genreRhythmSlots || MOTIF_RHYTHMS[options.sectionKey] || MOTIF_RHYTHMS.loop;
    const rhythm = slots.map((slot, idx) => {
      // Rotar el motivo en cada repetición dentro del compás: un motivo corto (p.ej. 4
      // grados) sobre una rejilla densa (16 slots) se tileaba idéntico → "repite a la 4ª
      // nota". Con (idx+lap) cada vuelta es una rotación del motivo: misma densidad de
      // ataques pero contorno que evoluciona, no un loop literal.
      const lap = Math.floor(idx / degrees.length);
      return {
        step: slot.step,
        weight: slot.weight,
        degreeIdx: (idx + lap) % degrees.length,
      };
    });
    return { degrees, rhythm };
  }

  // ============================================================
  // Variantes del motivo: A (base), A' (transpone +1 grado),
  // B (inversion), A'' (resolucion en cadencia).
  // ============================================================
  function developMotif(base, variant, hints) {
    const degrees = [...base.degrees];
    if (variant === 'A') {
      // sin cambios
    } else if (variant === "A'") {
      for (let i = 0; i < degrees.length; i += 1) degrees[i] += 1;
    } else if (variant === 'B') {
      const pivot = degrees[0];
      for (let i = 0; i < degrees.length; i += 1) degrees[i] = pivot - (degrees[i] - pivot);
    } else if (variant === "A''") {
      // Cadencia auténtica V→I: última nota = tónica (cadence); penúltima = grado
      // dominante (cadence+4 = la 5ª en la escala diatónica) para dar "cierre"; y
      // antes, la sensible (cadence+6 = 7ª) que tensa hacia la resolución. Da arco
      // de tensión/resolución en vez de un final que sonaba accidental.
      degrees[degrees.length - 1] = hints.cadence;
      if (degrees.length >= 2) {
        degrees[degrees.length - 2] = hints.cadence + 4;
      }
      if (degrees.length >= 3) {
        degrees[degrees.length - 3] = hints.cadence + 6;
      }
    }
    // El rhythm se mantiene para preservar la identidad del motivo. Se clona para
    // que A/A'/B/A'' no compartan la MISMA referencia de array (estado mutable latente).
    return { degrees, rhythm: Array.isArray(base.rhythm) ? base.rhythm.slice() : base.rhythm };
  }

  // ============================================================
  // Construye un phrasePlan completo.
  // ============================================================
  function buildPhrasePlan(options) {
    const state = window.state || {};
    const trackRole = options.trackRole || DEFAULT_TRACK_ROLE;
    const sectionKey = options.sectionKey || 'loop';
    const genreKey = String(options.genreKey || state.autoComposerGenre || 'mixed').toLowerCase();
    const totalBars = clampFn(Math.round(Number(options.totalBars) || 4), 2, 32);
    // familyOffset NO transpone el plan: nadie más lo lee, así que el plan se iba +5 o +7 en la familia B mientras
    // acordes y bajo seguían en casa, y el motivo sonaba en otra tonalidad. Quien modula es el plan tonal de la canción.
    const songPlanCtx = getSongPlanContext(sectionKey);
    const root = clampFn(Math.round(Number(options.root) || state.autoComposerPhraseRoot || 48), 24, 84);
    const hints = PHRASE_REGISTER_HINTS[genreKey] || PHRASE_REGISTER_HINTS.mixed;
    const progression = buildProgression({ sectionKey, genreKey, totalBars, songPlanCtx });
    const baseMotif = buildBaseMotif({ sectionKey, genreKey });
    const motifs = {
      A: baseMotif,
      Aprime: developMotif(baseMotif, "A'", hints),
      B: developMotif(baseMotif, 'B', hints),
      Adouble: developMotif(baseMotif, "A''", hints),
    };
    const cadence = { finalDegree: hints.cadence, rootTarget: root };
    // EL ATRIL MANDA SOBRE EL HINT (2026-08-31). `PHRASE_REGISTER_HINTS` dice dónde ESCRIBE
    // el generador y `REGISTRO_POR_GENERO_Y_ATRIL` dónde debe ACABAR la voz — y en TRECE
    // géneros se contradecían para el lead. El peor, classical: el hint manda escribir en
    // 43-76 y el atril pliega a 69-88, que solapan siete semitonos. Según se aplicara o no
    // el pliegue, el lead salía en un sitio o en otro (medido en vivo: 58-72 en una pasada,
    // 67-77 en otra, con ventana 69-88).
    //   La cura no es forzar el pliegue —se probó y empeoró— sino que el generador escriba
    // YA donde la voz tiene que acabar: si el género tiene entrada de atril para el lead, esa
    // manda. El hint se queda para los géneros sin atril, que siguen siendo la mayoría.
    // Knob: window.ATRIL_MANDA_EN_EL_PLAN = false.
    const targetRegister = (() => {
      const porDefecto = { midiMin: hints.register[0], midiMax: hints.register[1] };
      if (typeof window === 'undefined' || window.ATRIL_MANDA_EN_EL_PLAN === false) return porDefecto;
      try {
        const filaAtril = (window.REGISTRO_POR_GENERO_Y_ATRIL || {})[String(genreKey || '').toLowerCase()];
        const ventanaLead = filaAtril && filaAtril.lead;
        if (Array.isArray(ventanaLead) && Number.isFinite(Number(ventanaLead[0]))
            && Number(ventanaLead[1]) - Number(ventanaLead[0]) >= 11) {
          return { midiMin: Number(ventanaLead[0]), midiMax: Number(ventanaLead[1]) };
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "ante la duda, el hint de siempre"); }
      return porDefecto;
    })();
    const sectionDensityMul = sectionKey === 'intro' || sectionKey === 'outro'
      ? 0.62
      : (sectionKey === 'break'
        ? 0.48
        : (sectionKey === 'build'
          ? 0.84
          : (sectionKey === 'chorus' || sectionKey === 'drop' ? 1.08 : 0.92)));
    const sectionRestBias = sectionKey === 'intro' || sectionKey === 'outro'
      ? 0.72
      : (sectionKey === 'break'
        ? 0.8
        : (sectionKey === 'build'
          ? 0.32
          : (sectionKey === 'verse' ? 0.28 : 0.18)));
    const ornamentPolicy = {
      allowPassingTones: sectionKey === 'chorus' || sectionKey === 'drop' || sectionKey === 'build',
      allowOctaveJumps: ALLOW_OCTAVE_JUMP_GENRES.has(genreKey),
      restBias: sectionRestBias,
      densityMul: clampFn((Number(options.density) || hints.density) * sectionDensityMul, 0.15, 1.08),
      transitionShape: sectionKey === 'build'
        ? 'ramp'
        : ((sectionKey === 'break' || sectionKey === 'intro' || sectionKey === 'outro') ? 'hold' : 'flow'),
    };
    return {
      id: `plan-${Date.now()}-${Math.floor(Math.random() * 1e4)}`,   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): un identificador, no música
      trackRole,
      sectionKey,
      genreKey,
      barStart: Math.floor((Number(state.playbackStepCounter) || 0) / (window.STEPS || 16)),
      totalBars,
      barIndex: 0,
      status: 'active',
      progression,
      motifs,
      cadence,
      targetRegister,
      ornamentPolicy,
      root,
      family: songPlanCtx?.family || 'A',
      familyOffset: Number(songPlanCtx?.familyOffset) || 0,
      createdAt: Date.now(),
      lastReset: null,
    };
  }

  // ============================================================
  // Gestion de estado: state.phrasePlan[trackRole].
  // ============================================================
  function getStore() {
    const state = window.state || {};
    if (!state.phrasePlan || typeof state.phrasePlan !== 'object') {
      state.phrasePlan = {};
    }
    return state.phrasePlan;
  }

  function getPhrasePlan(trackRole) {
    const role = trackRole || DEFAULT_TRACK_ROLE;
    const store = getStore();
    return store[role] || null;
  }

  function expirePhrasePlan(trackRole, reason) {
    const role = trackRole || DEFAULT_TRACK_ROLE;
    const store = getStore();
    if (store[role]) {
      store[role].status = 'committed';
      store[role].lastReset = String(reason || 'expired');
    }
  }

  // Solo cedemos al band composer en generos con RIFF ICONICO bien establecido.
  // AUTO_COMPOSER_REAL_BAND_GENRES crece en runtime incluyendo synthwave, drill,
  // pop, afrobeats, reggaeton — pero esos son mas "cantables/melodicos" que
  // "riffosos" y se benefician del phrasePlan. Usamos set estricto propio.
  const STRICT_BAND_GENRES = new Set([
    'rock', 'punk', 'metal', 'reggae', 'ska', 'blues', 'grunge', 'funkrock', 'hardrock',
    // country (2026-09-07): sonaba [0,5,2,6] del pool de frase mientras band-composer tenía su
    // I-IV-V — dos armonías. En country la banda manda: tres acordes y el vi como único color.
    'country',
  ]);
  function isBandGenreForPlan(genreKey) {
    return STRICT_BAND_GENRES.has(String(genreKey || '').toLowerCase());
  }

  function ensurePhrasePlan(options) {
    const state = window.state || {};
    const role = options.trackRole || DEFAULT_TRACK_ROLE;
    const store = getStore();
    const current = store[role];
    const sectionKey = options.sectionKey || 'loop';
    const genreKey = String(options.genreKey || state.autoComposerGenre || 'mixed').toLowerCase();

    // En generos de banda, ceder al band composer: no generar plan.
    if (isBandGenreForPlan(genreKey)) {
      if (current && current.status === 'active') {
        current.status = 'committed';
        current.lastReset = 'band-genre-takeover';
      }
      // Al ceder el mando a la banda, los grados publicados por el plan anterior (otro
      // género) no pueden quedar vivos: getArrangementDiatonicChord y la congelación por
      // canción los tomarían por la armonía de esta banda (2026-09-03).
      if (state.activeProgressionDegrees) state.activeProgressionDegrees = null;
      return null;
    }

    // Reutiliza si sigue vivo y coincide seccion/genero/familia.
    // La familia puede cambiar aunque sectionKey sea el mismo (distintas reexposiciones).
    const currentCtx = getSongPlanContext(sectionKey);
    const currentFamily = currentCtx?.family || 'A';
    if (
      current
      && current.status === 'active'
      && current.sectionKey === sectionKey
      && current.genreKey === genreKey
      && (current.family || 'A') === currentFamily
      && current.barIndex < current.totalBars
    ) {
      return current;
    }

    // Herencia evolutiva: si hay un plan anterior (committed) del mismo role y
    // mismo genero, la nueva frase HEREDA su motivo A y le aplica una evolucion.
    // Esto produce desarrollo tematico real: la nueva frase es una variacion
    // reconocible de la anterior, no un motivo nuevo generado desde cero.
    const planPrev = current && current.status === 'committed' && current.genreKey === genreKey
      ? current
      : null;
    const evolutionApi = window.autoComposerPhraseEvolution;
    let plan;
    if (planPrev && evolutionApi && typeof evolutionApi.inheritAndEvolve === 'function') {
      const cycle = (planPrev.cycle || 0) + 1;
      const novelty = Number(state.autoComposerMelodyNovelty) || 0.4;
      const isSectionBoundary = planPrev.sectionKey !== sectionKey;
      const hints = PHRASE_REGISTER_HINTS[genreKey] || PHRASE_REGISTER_HINTS.mixed;
      const evolution = evolutionApi.inheritAndEvolve(planPrev, {
        cycle,
        novelty,
        sectionKey,
        isSectionBoundary,
        genreHints: hints,
      });
      if (evolution && evolution.motifs) {
        plan = buildPhrasePlan(options);
        plan.motifs = evolution.motifs;
        plan.cycle = cycle;
        plan.inheritedFrom = evolution.parentPlanId;
        plan.inheritedOp = evolution.inheritedOp;
      }
    }

    // Construye plan nuevo desde cero si no hay herencia aplicable
    if (!plan) {
      plan = buildPhrasePlan(options);
      plan.cycle = 0;
    }
    store[role] = plan;
    return plan;
  }

  // Avanza el barIndex del plan y lo expira si completo.
  function advancePhrasePlan(trackRole) {
    const plan = getPhrasePlan(trackRole);
    if (!plan || plan.status !== 'active') return null;
    plan.barIndex += 1;
    if (plan.barIndex >= plan.totalBars) {
      plan.status = 'committed';
    }
    return plan;
  }

  // Indica si la pista esta bajo control estructural (no mutable libremente).
  function isPhrasePlanStructurallyLocked(trackRole) {
    const plan = getPhrasePlan(trackRole);
    return Boolean(plan && plan.status === 'active');
  }

  // Devuelve la variante (A/A'/B/A'') que corresponde al barIndex del plan.
  function getVariantForBar(plan) {
    if (!plan) return 'A';
    const pattern = (plan.sectionKey === 'chorus' || plan.sectionKey === 'drop')
      ? ['A', 'B', "A'", "A''"]
      : ['A', "A'", 'B', "A''"];
    const total = Math.max(1, plan.totalBars);
    const slot = Math.min(pattern.length - 1, Math.floor((plan.barIndex / total) * pattern.length));
    return pattern[slot];
  }

  // Devuelve la entrada de progresion (degree/quality) del bar actual.
  // CADENCIA FINAL (2026-08-26, Salto 3 del plan: "que las canciones TERMINEN"). El último
  // compás de la canción cae donde caiga la progresión — la mitad de las veces fuera de
  // casa: el aire entre canciones (c4d61ab) respiraba sobre un acorde SIN resolver y el
  // final sonaba a interrupción, no a cadencia. Reglas de oficio:
  //  · ÚLTIMO compás → el acorde de CASA, tomado de la PROPIA progresión (grado 0 con su
  //    calidad: la calidad viaja con la progresión — la lección de las dominantes).
  //  · PENÚLTIMO → la DOMINANTE, solo en géneros de armonía FUNCIONAL. En los modales
  //    (maqam/raga/frigio/medieval) el V→I es un idioma ajeno: ahí solo casa final.
  //  Escritura≠reproducción (dos relojes): el reloj de canción es el de escritura, así
  //  que la cadencia puede correrse ±1 compás con clips largos — v1, PENDIENTE OÍR.
  const GENEROS_FUNCIONALES_CADENCIA = /^(jazz|blues|bossanova|salsa|latin|soul|funk|rock|pop|country|hardrock|grunge|funkrock|ska|reggae|gospel|rnb|disco|acustico|gypsyswing|celtic)$/;

  function getProgressionForBar(plan, barIndex) {
    if (!plan || !Array.isArray(plan.progression)) return { bar: 0, degree: 0, quality: 'min', rootOffset: 0 };
    const idx = Number.isFinite(barIndex) ? barIndex : plan.barIndex;
    const entrada = plan.progression[idx % plan.progression.length] || plan.progression[0];
    const st = window.state;
    if (st && st.autoComposerEnabled) {
      const songBars = Number(st.autoComposerSongBars);
      const barEnCancion = Number(st.autoComposerBarEnCancion);
      if (Number.isFinite(songBars) && songBars > 8 && Number.isFinite(barEnCancion)) {
        const restantes = songBars - 1 - barEnCancion;
        if (restantes === 0) {
          const casa = plan.progression.find((p) => Number(p && p.degree) === 0);
          if (casa) return casa;
        } else if (restantes === 1
            && GENEROS_FUNCIONALES_CADENCIA.test(String(plan.genreKey || ''))) {
          return plan.progression.find((p) => Number(p && p.degree) === 4)
            || { bar: 0, degree: 4, quality: 'maj', rootOffset: 0 };
        }
      }
    }
    return entrada;
  }

  // LA PALETA QUE EL GÉNERO YA TENÍA DECLARADA (2026-09-09). chord-modes.js dice desde hace
  // tiempo qué acordes quiere cada género EN CADA SECCIÓN —jazz `maj7/min7/dom7` en verso y
  // `maj9/min9/dom9` en estribillo, blues `dom7` en todo, funk `dom9`, ambient `maj7/add9`—
  // y esa tabla no la leía NADIE: `getSuggestedChordTypes` tenía cero consumidores. Aquí se
  // enchufa, que es donde se decide de qué está hecho el acorde.
  //
  // Manda sobre la regla jazzy porque es más fina: aquélla extiende maj→maj7 por igual en
  // siete géneros, ésta sabe que el estribillo del jazz pide novenas y que el blues es
  // dominante en todos los grados. Donde no hay paleta propia declarada no pasa nada y sigue
  // mandando la regla de siempre: getSuggestedChordTypes cae a la paleta del POP para los
  // desconocidos, y colar los acordes del pop en 50 géneros por un fallback silencioso es
  // justo lo que no se hace aquí — de eso se encarga tienePaletaDeAcordesPropia.
  //
  // Los `sus` de la paleta se ignoran a propósito: un acorde suspendido que no resuelve es un
  // color, no una suspensión, y de eso ya se ocupa suspension-que-resuelve.js con el retardo
  // 4-3. Dos autoridades sobre la misma nota es el error de esta casa.
  const EXTENSIONES_DE_PALETA = {
    maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14],
    dom7: [0, 4, 7, 10], dom9: [0, 4, 7, 10, 14],
    min7: [0, 3, 7, 10], min9: [0, 3, 7, 10, 14], m7b5: [0, 3, 6, 10],
  };
  const EXTIENDE_A = {
    maj: ['maj9', 'maj7', 'dom9', 'dom7', 'add9'],
    min: ['min9', 'min7', 'm7b5'],
  };

  /** Intervalos que pide la paleta del género para esta sección, o null si no hay paleta. */
  // FUERA DEL CLUB (2026-09-10, el usuario: "los electrónicos suenan más saturados y con menos
  // emoción"). En house/techno/trance la tabla solo añade la séptima (min7) o novenas, que es el color
  // de jazz y soul, no el de la pista de baile. Sondas de audita en house, 3 fichas por variante: sin
  // paleta, choques de semitono bajo×acordes 6,3 → 2,7 y notas 784 → 650. Es un cambio nuevo y sin oír;
  // en club se vuelve a los acordes de la tanda aprobada del 09-09. Los géneros de banda, jazz y ambient
  // conservan su paleta.
  // Gemela de la lista de club de update-bus-pregains.js; hardtechno no hace falta: no tiene fila en
  // la tabla de chord-modes, así que la paleta nunca le llegaba.
  const GENEROS_DE_CLUB_SIN_PALETA = /^(house|deephouse|techhouse|techno|minimal|acid|trance|psytrance|goa|edm)$/;

  function intervalosDeLaPaletaDelGenero(plan, quality) {
    if (GENEROS_DE_CLUB_SIN_PALETA.test(String(plan.genreKey || '').toLowerCase())) return null;
    if (typeof window.tienePaletaDeAcordesPropia !== 'function') return null;
    if (typeof window.getSuggestedChordTypes !== 'function') return null;
    if (quality !== 'maj' && quality !== 'min') return null;
    if (!window.tienePaletaDeAcordesPropia(plan.genreKey, plan.sectionKey)) return null;
    const pedidos = window.getSuggestedChordTypes(plan.genreKey, plan.sectionKey) || [];
    const compatibles = pedidos.filter((tipo) => EXTIENDE_A[quality].indexOf(tipo) >= 0);
    if (!compatibles.length) return null;
    // Determinista por compás: el acorde no cambia de forma al re-renderizar el clip, y la
    // paleta ROTA entre sus opciones en vez de quedarse clavada en la primera.
    const cual = Math.abs(Math.round(Number(plan.barIndex) || 0)) % compatibles.length;
    return EXTENSIONES_DE_PALETA[compatibles[cual]] || null;
  }

  // Los grados de progresión van de 0 a 6 sobre una escala de siete. Sobre una pentatónica caían, con el módulo, en otro
  // grado: el vi de una progresión daba la raíz de la tónica. Las escalas cortas se leen en su madre, como el resto del motor.
  function semitonoDelGradoDeAcorde(scale, grado) {
    const gradosDeArmonia = (Array.isArray(scale) && scale.length >= 7) ? scale
      : ((typeof window.gradosArmonicosVivos === 'function' && window.gradosArmonicosVivos('phrase-plan')) || scale);
    const largo = gradosDeArmonia.length;
    return Number(gradosDeArmonia[((grado % largo) + largo) % largo]) || 0;
  }

  // Construye la triada (root/third/fifth) del acorde del bar, respetando quality
  // (min/maj). Devuelve 3 midi notes en el mismo registro que el motivo.
  function buildChordTriad(plan, scale, prog) {
    const planRoot = Number(plan.root) || 48;
    const deg = Number(prog?.degree) || 0;
    const rootSemi = semitonoDelGradoDeAcorde(scale, deg);
    const rootMidi = planRoot + rootSemi + (Number(prog?.rootOffset) || 0);
    const quality = String(prog?.quality || 'min').toLowerCase();
    let intervals = getChordIntervalsForQuality(quality);
    const intervalosDePaleta = (intervals.length === 3)
      ? intervalosDeLaPaletaDelGenero(plan, quality)
      : null;
    if (intervalosDePaleta) intervals = intervalosDePaleta;
    // Armonía JAZZY: en jazz/lofi/blues/funk extender la tríada a acorde de 7ª
    // (maj→maj7, min→min7) — y a veces 9ª — para que suene a jazz, no a tríada
    // plana. El jazz/lofi vive de las 7ª/9ª; sin esto no suena a jazz.
    if (!intervalosDePaleta && JAZZ_HARMONY_GENRES.has(plan.genreKey) && intervals.length === 3
      && (quality === 'maj' || quality === 'min')) {
      const seventh = quality === 'maj' ? 11 : 10;
      intervals = [...intervals, seventh];
      if ((plan.genreKey === 'jazz' || plan.genreKey === 'lofi') && tiradaDelCompas() < 0.4) {
        intervals = [...intervals, 14]; // 9ª de color
      }
    }
    const register = [plan.targetRegister.midiMin, plan.targetRegister.midiMax];
    const rawChord = intervals.map((interval) => Math.round(rootMidi + interval));
    const voiced = voiceLeadChordNotes(rawChord, plan.lastChordNotes, register);
    return voiced;
  }

  // NOTA: el taqsim de arabic (frase nueva por compás vía MaqamMelodyGenerator) se
  // implementó aquí por error — phrase-plan/phrase-composer es la ruta MUERTA del
  // lead del AutoDJ. La ruta viva es SymbolicComposer.generateMelodyForClip
  // (src/core/symbolic-composer.js), donde sí está aplicado. Ver memoria
  // composer-melody-routes. Por eso aquí ya no hay buildMaqamMotifForBar.

  // Devuelve los midi notes para un variant aplicando progresion del bar.
  function getMotifMidiForBar(plan, scale) {
    if (!plan) return [];
    const variant = getVariantForBar(plan);
    const motifKey = variant === 'A'
      ? 'A'
      : (variant === "A'" ? 'Aprime' : (variant === 'B' ? 'B' : 'Adouble'));
    const motif = plan.motifs[motifKey] || plan.motifs.A;
    const prog = getProgressionForBar(plan, plan.barIndex);
    const hints = PHRASE_REGISTER_HINTS[plan.genreKey] || PHRASE_REGISTER_HINTS.mixed;
    const register = [plan.targetRegister.midiMin, plan.targetRegister.midiMax];
    const chordNotes = buildChordTriad(plan, scale, prog);
    const barCacheKey = `${plan.id}:${plan.barIndex}:${prog.degree}:${prog.quality}:${prog.rootOffset || 0}`;
    if (plan.lastRenderedBarKey === barCacheKey && Array.isArray(plan.lastRenderedMotifMidi) && plan.lastRenderedMotifMidi.length) {
      return {
        variant,
        motif,
        midi: [...plan.lastRenderedMotifMidi],
        progressionEntry: prog,
        chordNotes: Array.isArray(plan.lastRenderedChordNotes) ? [...plan.lastRenderedChordNotes] : chordNotes,
      };
    }
    let last = null;
    const midi = [];
    const previousLeadReference = Number.isFinite(Number(plan.lastLeadNote)) ? Number(plan.lastLeadNote) : null;
    // EL MOTIVO CAMINA POR LA ESCALA DE LA CANCIÓN, NO POR LA DE CADA ACORDE. Se apilaba la escala de la tónica desde la
    // raíz del compás: sobre el iv de La menor sonaba Si bemol, sobre el v, Fa sostenido. Ahora se transpone por grados:
    // mismo dibujo, otro punto de partida y ninguna nota fuera. Si la escala es corta, parte de su grado más cercano a la raíz.
    const semitonoDeLaRaiz = semitonoDelGradoDeAcorde(scale, prog.degree);
    const largoDeEscala = scale.length;
    const indiceDeLaRaiz = scale.reduce((mejor, grado, indice) => (Math.abs(grado - semitonoDeLaRaiz) < Math.abs(scale[mejor] - semitonoDeLaRaiz) ? indice : mejor), 0);
    const tonicaDelBar = plan.root + prog.rootOffset;
    for (let i = 0; i < motif.degrees.length; i += 1) {
      const posicionEnEscala = indiceDeLaRaiz + motif.degrees[i];
      const octaveShift = Math.floor(posicionEnEscala / largoDeEscala);
      const semi = Number(scale[((posicionEnEscala % largoDeEscala) + largoDeEscala) % largoDeEscala]) || 0;
      let note = Math.max(24, Math.round(tonicaDelBar + semi + octaveShift * 12));
      const reference = last !== null ? last : previousLeadReference;
      const allowOctaveJumps = Boolean(plan.ornamentPolicy?.allowOctaveJumps);
      if (reference !== null) {
        const interval = note - reference;
        const leapThreshold = hints.leapMax + (allowOctaveJumps ? 7 : 0);
        if (Math.abs(interval) > leapThreshold) {
          // Con allowOctaveJumps, recortar a un SALTO DE OCTAVA limpio (el brinco
          // brillante que el flag pretende) en vez de aplastarlo a leapMax como antes
          // (lo que dejaba el lead de techno/trance pegado al centro pese al flag).
          note = allowOctaveJumps
            ? reference + Math.sign(interval) * 12
            : reference + Math.sign(interval) * hints.leapMax;
        }
      }
      note = clampToRegister(note, register);
      // Aterriza el primer y ultimo punto del motivo mas cerca del acorde actual
      // para que la progresion se oiga con mas claridad y mejor voice-leading.
      if (i === 0 || i === motif.degrees.length - 1) {
        note = snapNoteTowardChord(note, chordNotes, register);
      }
      midi.push(note);
      last = note;
    }
    plan.lastLeadNote = midi[midi.length - 1];
    plan.lastChordNotes = chordNotes.slice();
    plan.lastRenderedBarKey = barCacheKey;
    plan.lastRenderedMotifMidi = midi.slice();
    plan.lastRenderedChordNotes = chordNotes.slice();
    return { variant, motif, midi, progressionEntry: prog, chordNotes };
  }

  // Deriva un hook corto y reconocible a partir del mismo motivo estructural.
  // No genera una segunda idea: reduce/reordena el material existente para usarlo
  // como refuerzo tematico en chorus/drop.
  function deriveHookFromPlan(plan, scale, options = {}) {
    if (!plan) return null;
    const motifInfo = getMotifMidiForBar(plan, scale);
    if (!motifInfo || !Array.isArray(motifInfo.midi) || motifInfo.midi.length === 0) return null;
    const desiredLength = Math.max(4, Math.min(8, Math.round(Number(options.length) || 4)));
    const source = motifInfo.midi;
    const hook = [];
    const patternBias = String(options.patternBias || motifInfo.variant || 'A');
    // A/A'': enfatizar ancla y resolucion. B/A': algo mas movimiento interno.
    const indexPattern = patternBias === 'B'
      ? [0, 1, 2, 1, 3, 2, 1, 0]
      : (patternBias === "A'"
        ? [0, 1, 2, 3, 2, 1, 0, 1]
        : [0, 1, 2, 0, 3, 2, 1, 0]);
    for (let i = 0; i < desiredLength; i += 1) {
      const idx = indexPattern[i % indexPattern.length] % source.length;
      const note = Number(source[idx]);
      if (Number.isFinite(note)) hook.push(note);
    }
    if (hook.length < 4) return null;
    return {
      notes: hook,
      rhythm: Array.isArray(motifInfo.motif?.rhythm) ? motifInfo.motif.rhythm.slice(0, desiredLength) : null,
      chordNotes: Array.isArray(motifInfo.chordNotes) ? motifInfo.chordNotes.slice(0, 4) : null,
      variant: motifInfo.variant,
      sourcePlanId: plan.id,
    };
  }

  // Deriva una respuesta/contramelodia del mismo motivo estructural.
  // Usa inversión parcial y desplazamiento de registro para mantener parentesco
  // con el lead sin duplicarlo literalmente.
  function deriveCounterlineFromPlan(plan, scale, options = {}) {
    if (!plan) return null;
    const motifInfo = getMotifMidiForBar(plan, scale);
    if (!motifInfo || !Array.isArray(motifInfo.midi) || motifInfo.midi.length === 0) return null;
    const desiredLength = Math.max(4, Math.min(8, Math.round(Number(options.length) || 4)));
    const source = motifInfo.midi;
    const inversionAxis = Math.round((Math.min(...source) + Math.max(...source)) / 2);
    const registerShift = Number.isFinite(Number(options.registerShift)) ? Number(options.registerShift) : -5;
    const bias = String(options.patternBias || motifInfo.variant || 'A');
    const indexPattern = bias === 'B'
      ? [1, 2, 1, 0, 3, 2, 1, 0]
      : [0, 2, 1, 3, 2, 1, 0, 1];
    const notes = [];
    for (let i = 0; i < desiredLength; i += 1) {
      const idx = indexPattern[i % indexPattern.length] % source.length;
      const original = Number(source[idx]);
      if (!Number.isFinite(original)) continue;
      const inverted = inversionAxis - (original - inversionAxis);
      const shifted = clampToRegister(Math.round(inverted + registerShift), [plan.targetRegister.midiMin, plan.targetRegister.midiMax]);
      notes.push(shifted);
    }
    if (notes.length < 4) return null;
    return {
      notes,
      rhythm: Array.isArray(motifInfo.motif?.rhythm) ? motifInfo.motif.rhythm.slice(0, desiredLength) : null,
      chordNotes: Array.isArray(motifInfo.chordNotes) ? motifInfo.chordNotes.slice(0, 4) : null,
      variant: motifInfo.variant,
      sourcePlanId: plan.id,
    };
  }

  // ============================================================
  // Exports
  // ============================================================
  // LA PROGRESIÓN SE PUBLICA AL ARRANCAR LA CANCIÓN (2026-10-01/02, decisión del usuario). Los
  // grados solo se publicaban cuando el solista componía su primera frase —entre los compases 7 y
  // 31, censado en 44 géneros—, y hasta entonces bajo y acordes tocaban OTRA progresión, la de la
  // receta por nombre: la canción cambiaba de armonía a mitad del groove y los clips ya escritos
  // discrepaban ocho compases. Esto publica desde el primer clip lo mismo que el plan publicaría
  // después: la progresión del cuerpo ('verse', que es con la que el solista entra en todos los
  // géneros censados). No crea ni toca ningún plan: solo los grados y su sello de frescura.
  // EN MEDIEVAL, EL ACORDE DE LA SENSIBLE SE QUEDA EN EL BORDÓN (2026-12-03, lector `roce`: organum con semitono tenido en
  // un tercio de los compases entre bajo, colchón y voz; ars-nova y trovador, en un quinto). La progresión medieval baja
  // al séptimo grado (i-VII-VI-VII), que en dórico y mixolidio es el ♭VII, un tono bajo la tónica. Pero la emoción de la
  // cara puede poner el modo lidio o el mayor, y ahí el séptimo grado es la sensible: un acorde a un SEMITONO de la
  // tónica (Do♯ menor en Re lidio) contra el bordón y contra la melodía, que se cantan sobre la tónica. Donde el
  // séptimo grado queda a un semitono, el acorde no se mueve: «bordón puro, el movimiento es solo melódico».
  function acordeDeSensibleAlBordon(progresion) {
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'medieval') return;
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || intervalos.length < 7) return;
    for (const acorde of progresion) {
      const grado = ((Math.round(Number(acorde.degree) || 0) % intervalos.length) + intervalos.length) % intervalos.length;
      if ((((Number(intervalos[grado]) % 12) + 12) % 12) === 11) acorde.degree = 0;
    }
  }

  function publicarProgresionDeArranque(generoPedido) {
    const genreKey = String(generoPedido || (window.state || {}).autoComposerGenre || 'mixed').toLowerCase();
    if (isBandGenreForPlan(genreKey)) return null;
    return buildProgression({ sectionKey: 'verse', genreKey, totalBars: 16, songPlanCtx: getSongPlanContext('verse') });
  }

  // LOS GRADOS DE UNA SECCIÓN (2026-10-05, usuario: "la base de la canción y sus progresiones siempre
  // parecen iguales"). Bajo, acordes, pad y cama tocaban la progresión de arranque ('verse') congelada
  // toda la canción —medido: la misma vuelta de 4 compases del primero al último en techno y minimal—
  // mientras el solista ya pedía la de cada sección. Esto da la de la sección pedida, sin publicarla:
  // la misma que el solista (misma clave de pool, misma gramática), así base y melodía van juntas.
  function gradosDeSeccion(generoPedido, sectionKey, semillaExtra) {
    const genreKey = String(generoPedido || (window.state || {}).autoComposerGenre || 'mixed').toLowerCase();
    if (isBandGenreForPlan(genreKey)) return null;
    const progresion = buildProgression({ sectionKey, genreKey, totalBars: 16, songPlanCtx: getSongPlanContext(sectionKey), publicar: false, semillaExtra });
    return Array.isArray(progresion) ? progresion.map((entrada) => Number(entrada.degree) || 0) : null;
  }

  // Lo que la partitura única compone para una sección y una candidata: el PERÍODO (no los 16 compases
  // desplegados), como acordes { degree, quality }. La candidata 0 es exactamente la progresión de siempre.
  function progresionDeSeccionParaPartitura(generoPedido, sectionKey, candidata) {
    const genreKey = String(generoPedido || 'mixed').toLowerCase();
    if (isBandGenreForPlan(genreKey)) return null;
    const desplegada = buildProgression({ sectionKey, genreKey, totalBars: 16, songPlanCtx: getSongPlanContext(sectionKey),
      publicar: false, componiendo: true, semillaExtra: candidata > 0 ? candidata : undefined });
    if (!Array.isArray(desplegada) || !desplegada.length) return null;
    const acordes = desplegada.map((entrada) => ({ degree: Number(entrada.degree) || 0, quality: String(entrada.quality || 'min') }));
    const igual = (a, b) => a.degree === b.degree && a.quality === b.quality;
    for (let periodo = 1; periodo <= acordes.length; periodo += 1) {
      if (acordes.length % periodo === 0 && acordes.every((acorde, indice) => igual(acorde, acordes[indice % periodo]))) return acordes.slice(0, periodo);
    }
    return acordes;
  }

  window.autoComposerPhrasePlan = {
    semitonoDelGradoDeAcorde,
    getChordIntervalsForQuality,
    progresionDeSeccionParaPartitura,
    gradosDeSeccion,
    publicarProgresionDeArranque,
    buildPhrasePlan,
    ensurePhrasePlan,
    expirePhrasePlan,
    getPhrasePlan,
    advancePhrasePlan,
    isPhrasePlanStructurallyLocked,
    getVariantForBar,
    getProgressionForBar,
    getMotifMidiForBar,
    deriveHookFromPlan,
    deriveCounterlineFromPlan,
  };
  // Conveniencia
  window.getAutoComposerPhrasePlan = getPhrasePlan;
  window.isPhrasePlanStructurallyLocked = isPhrasePlanStructurallyLocked;
  window.advancePhrasePlan = advancePhrasePlan;
  window.getAutoComposerMotifVariantForBar = getVariantForBar;
  window.getAutoComposerMotifMidiForBar = getMotifMidiForBar;
  window.getAutoComposerHookFromPlan = deriveHookFromPlan;
  window.getAutoComposerCounterlineFromPlan = deriveCounterlineFromPlan;

  console.log('[AutoComposer.PhrasePlan] Modulo cargado');
})();

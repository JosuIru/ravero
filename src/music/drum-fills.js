/**
 * ============================================================================
 *  NEON GRID MIXER - Drum Fills
 * ============================================================================
 *  Fills de batería específicos por género musical.
 *
 *  Responsabilidades:
 *  - Patrones de fill por género
 *  - Selección aleatoria de fills
 *  - Aplicación de fills al final de compás
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // DRUM FILLS BY GENRE
  // ============================================

  /**
   * Fills de batería específicos por género
   * Se insertan automáticamente antes de cambios de sección
   */
  const DRUM_FILLS_BY_GENRE = {
    // Fills añadidos para géneros de banda que no tenían → su batería nunca variaba
    // (monótona). Idiomáticos: abanicos/cierres latinos, ghost notes de soul/funk, etc.
    // DARK (2026-08-28, "plano, sí"): sin fills, su batería repetía el mismo compás toda
    // la canción — y en un género que vive de la atmósfera, la falta de variación no se
    // percibe como sobriedad sino como que no pasa nada. Los suyos NO son redobles: son
    // AUSENCIAS y golpes sueltos. El primero vacía el compás y deja un solo golpe al final
    // (el hueco asusta más que el relleno); el segundo dobla el kick en el último tiempo
    // como un latido que se acelera. Probabilidad baja: si el gesto es raro, tiene que
    // seguir siendo raro para que signifique algo.
    dark: {
      fills: [
        { kick: [0,0,0,1], snare: [0,0,0,1], hihat: [0,0,0,0], name: "dark-vacio", snareVelocity: [0,0,0,0.85] },
        { kick: [0,0,1,1], snare: [0,0,0,0], hihat: [0,1,0,1], name: "dark-latido" },
      ],
      probability: 0.16,
    },
    salsa: {
      fills: [
        { kick: [1,0,0,1], snare: [0,1,1,1], hihat: [1,0,1,0], name: "salsa-abanico", snareVelocity: [0,0.5,0.7,0.9] },
        { kick: [0,0,1,0], snare: [1,1,0,1], hihat: [0,1,0,1], name: "salsa-cierre" },
      ],
      probability: 0.28,
    },
    latin: {
      fills: [
        { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,0,1,0], name: "latin-tumbao" },
        { kick: [0,0,0,1], snare: [1,0,1,1], hihat: [0,1,0,1], name: "latin-cierre" },
      ],
      probability: 0.26,
    },
    bossanova: {
      fills: [
        { kick: [1,0,0,0], snare: [0,1,0,1], hihat: [1,0,1,0], name: "bossa-soft", snareVelocity: [0,0.4,0,0.45] },
      ],
      probability: 0.18,
    },
    soul: {
      fills: [
        { kick: [1,0,0,1], snare: [0,1,0,1], hihat: [1,1,1,1], name: "soul-ghost", snareVelocity: [0,0.3,0,0.6] },
        { kick: [0,1,0,0], snare: [1,0,1,1], hihat: [1,0,1,0], name: "soul-turnaround" },
      ],
      probability: 0.28,
    },
    funkrock: {
      fills: [
        { kick: [1,0,0,1], snare: [0,1,0,0], hihat: [1,1,1,1], name: "funkrock-ghost", snareVelocity: [0,0.4,0,0.3] },
        { kick: [0,1,0,1], snare: [1,0,1,0], hihat: [1,0,1,0], name: "funkrock-synco" },
      ],
      probability: 0.32,
    },
    pop: {
      fills: [
        { kick: [1,0,0,0], snare: [0,1,1,1], hihat: [1,0,1,0], name: "pop-snare-build" },
        { kick: [1,0,1,0], snare: [0,0,1,1], hihat: [1,1,0,0], name: "pop-crash" },
      ],
      probability: 0.28,
    },
    grunge: {
      fills: [
        { kick: [1,0,0,1], snare: [1,1,1,1], hihat: [0,0,0,0], name: "grunge-flurry" },
        { kick: [1,0,0,0], snare: [0,1,1,1], hihat: [0,0,0,0], name: "grunge-build" },
      ],
      probability: 0.3,
    },
    // Fills para electrónicos que no tenían → rolls/risers antes de drops y cambios de sección.
    psytrance: { fills: [{ kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1], name: "psy-riser" }], probability: 0.25 },
    goa:       { fills: [{ kick: [1,0,1,0], snare: [0,1,1,1], hihat: [1,1,1,1], name: "goa-riser" }], probability: 0.25 },
    acid:      { fills: [{ kick: [1,0,1,0], snare: [0,0,1,1], hihat: [1,1,1,1], name: "acid-roll" }], probability: 0.22 },
    techhouse: { fills: [{ kick: [1,0,1,0], snare: [0,0,0,1], hihat: [1,1,1,1], name: "th-roll", hihatOpenness: [0,0,0,0.6] }], probability: 0.24 },
    deephouse: { fills: [{ kick: [1,0,0,0], snare: [0,0,0,1], hihat: [0,1,0,1], name: "dh-soft", snareVelocity: [0,0,0,0.5] }], probability: 0.2 },
    minimal:   { fills: [{ kick: [1,0,0,0], snare: [0,0,0,1], hihat: [0,0,1,0], name: "min-tick" }], probability: 0.16 },
    hardtechno:{ fills: [{ kick: [1,1,1,1], snare: [0,0,0,0], hihat: [1,0,1,0], name: "ht-kickroll" }], probability: 0.3 },
    gabber:    { fills: [{ kick: [1,1,1,1], snare: [0,0,1,0], hihat: [1,1,1,1], name: "gab-roll" }], probability: 0.32 },
    hardcore:  { fills: [{ kick: [1,1,1,1], snare: [0,1,0,1], hihat: [1,1,1,1], name: "hc-roll" }], probability: 0.32 },
    industrial:{ fills: [{ kick: [1,1,0,1], snare: [0,0,1,0], hihat: [1,0,1,1], name: "ind-metal-roll" }], probability: 0.26 },
    synthwave: { fills: [{ kick: [1,0,0,0], snare: [0,0,1,1], hihat: [1,0,1,0], name: "gated-snare", snareVelocity: [0,0,0.6,0.9] }], probability: 0.24 },
    breakbeat: { fills: [{ kick: [1,0,0,1], snare: [0,1,1,1], hihat: [1,0,1,0], name: "break-roll" }], probability: 0.3 },
    drill:     { fills: [{ kick: [1,0,1,1], snare: [0,1,0,0], hihat: [1,1,0,1], name: "drill-roll" }], probability: 0.28 },
    rock: {
      fills: [
        // Fill básico de rock - snare buildup
        { kick: [0,0,0,0], snare: [1,0,1,1], hihat: [0,0,0,0], name: "snare-buildup" },
        // Tom roll descendente
        { kick: [1,0,0,0], snare: [0,1,1,1], hihat: [0,0,0,0], name: "tom-roll" },
        // Crash + kick
        { kick: [1,0,0,1], snare: [0,1,0,1], hihat: [1,0,0,0], name: "crash-accent" },
      ],
      probability: 0.3,
    },
    metal: {
      fills: [
        // Double bass fill
        { kick: [1,1,1,1], snare: [0,0,1,0], hihat: [0,0,0,0], name: "double-bass" },
        // Blast beat mini
        { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1], name: "blast-mini" },
        // Snare flurry
        { kick: [1,0,0,0], snare: [1,1,1,1], hihat: [0,0,0,0], name: "snare-flurry" },
      ],
      probability: 0.4,
    },
    punk: {
      fills: [
        // Simple y rápido
        { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1], name: "punk-basic" },
        // Crash landing
        { kick: [1,1,0,0], snare: [0,0,1,1], hihat: [1,0,0,0], name: "crash-land" },
      ],
      probability: 0.25,
    },
    funk: {
      fills: [
        // Funky ghost notes
        { kick: [1,0,0,1], snare: [0,1,0,0], hihat: [1,1,1,1], name: "funky-ghost", snareVelocity: [0,0.4,0,0.3] },
        // Syncopated
        { kick: [0,1,0,1], snare: [1,0,1,0], hihat: [1,0,1,0], name: "synco-fill" },
      ],
      probability: 0.35,
    },
    // fusion (banda electro-funk): ghost notes de funk + cierre de break — el fill vive
    // entre la caja real y la máquina, como el propio kit (909 + caja acústica).
    fusion: {
      fills: [
        { kick: [1,0,0,1], snare: [0,1,0,0], hihat: [1,1,1,1], name: "fusion-ghost", snareVelocity: [0,0.45,0,0.35] },
        { kick: [1,0,0,1], snare: [0,1,1,1], hihat: [1,0,1,0], name: "fusion-breakroll", snareVelocity: [0,0.6,0.8,1.0] },
      ],
      probability: 0.3,
    },
    reggae: {
      fills: [
        // One drop emphasis
        { kick: [0,0,0,1], snare: [0,0,1,0], hihat: [0,1,0,1], name: "drop-fill" },
        // Rimshot roll
        { kick: [0,0,0,0], snare: [1,0,1,1], hihat: [0,0,0,0], name: "rim-roll", useRimshot: true },
      ],
      probability: 0.2,
    },
    blues: {
      fills: [
        // Shuffle fill
        { kick: [1,0,0,0], snare: [0,0,1,0], hihat: [1,0,1,0], name: "shuffle-fill" },
        // Brush swirl (simulado)
        { kick: [0,0,0,1], snare: [1,1,0,0], hihat: [0,0,1,1], name: "brush-swirl", snareVelocity: [0.5,0.6,0,0] },
      ],
      probability: 0.25,
    },
    jazz: {
      fills: [
        // Brush pattern
        { kick: [0,0,1,0], snare: [1,0,0,1], hihat: [0,1,0,1], name: "brush-jazz", snareVelocity: [0.4,0,0,0.5] },
        // Ride accent
        { kick: [1,0,0,0], snare: [0,0,0,0], hihat: [1,1,1,1], name: "ride-accent", hihatOpenness: [0.3,0.5,0.3,0.7] },
      ],
      probability: 0.3,
    },
    ska: {
      fills: [
        // Offbeat fill
        { kick: [0,1,0,1], snare: [1,0,1,0], hihat: [0,0,0,0], name: "offbeat-fill" },
      ],
      probability: 0.2,
    },
    hardrock: {
      fills: [
        // Heavy fill
        { kick: [1,0,1,1], snare: [0,1,0,1], hihat: [0,0,0,0], name: "heavy-fill" },
        // Gallop fill
        { kick: [1,1,0,1], snare: [0,0,1,0], hihat: [1,0,0,0], name: "gallop-fill" },
      ],
      probability: 0.35,
    },
    // === GÉNEROS ELECTRÓNICOS ===
    techno: {
      fills: [
        // Kick roll crescendo
        { kick: [1,0,1,1], snare: [0,0,0,0], hihat: [1,1,1,1], name: "kick-roll", kickVelocity: [0.6,0,0.8,1] },
        // Hi-hat opening
        { kick: [1,0,0,0], snare: [0,0,0,0], hihat: [1,1,1,1], name: "hihat-open", hihatOpenness: [0.2,0.4,0.6,0.9] },
        // Minimal tension
        { kick: [0,0,0,1], snare: [0,0,0,0], hihat: [1,0,1,0], name: "minimal-tension" },
      ],
      probability: 0.25,
    },
    house: {
      fills: [
        // Classic house roll
        { kick: [1,0,1,0], snare: [0,0,0,0], hihat: [1,1,1,1], name: "house-roll", hihatOpenness: [0.3,0.3,0.5,0.7] },
        // Clap buildup
        { kick: [1,0,0,0], snare: [0,1,0,1], hihat: [1,0,1,0], name: "clap-build", clap: [0,1,0,1] },
        // Four on floor accent
        { kick: [1,0,1,1], snare: [0,0,0,0], hihat: [0,1,0,1], name: "fotf-accent" },
      ],
      probability: 0.3,
    },
    trance: {
      fills: [
        // Epic buildup
        { kick: [1,1,1,1], snare: [0,0,0,0], hihat: [1,1,1,1], name: "epic-build", kickVelocity: [0.5,0.7,0.85,1], hihatOpenness: [0.2,0.4,0.6,0.9] },
        // Snare roll
        { kick: [0,0,0,0], snare: [1,1,1,1], hihat: [0,0,0,0], name: "snare-roll", snareVelocity: [0.5,0.65,0.8,1] },
        // Gate effect
        { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,0,1,0], name: "gate-fill" },
      ],
      probability: 0.35,
    },
    // FIX 2026-08-17: había dos entradas (`dnb` y `drumandbass`) y el lookup por id
    // canónico solo alcanzaba `drumandbass`; alguien había seguido editando la copia
    // muerta (`dnb` tenía además el ghost-fill). Se consolida en la clave viva con
    // el contenido más completo.
    drumandbass: {
      fills: [
        // Amen break variation
        { kick: [1,0,0,1], snare: [0,1,0,0], hihat: [1,0,1,1], name: "amen-var" },
        // Snare rush
        { kick: [0,0,0,0], snare: [1,1,1,1], hihat: [1,1,1,1], name: "snare-rush", snareVelocity: [0.6,0.75,0.9,1] },
        // Ghost notes
        { kick: [1,0,0,0], snare: [0,1,0,1], hihat: [1,1,1,1], name: "ghost-fill", snareVelocity: [0,0.4,0,0.5] },
      ],
      probability: 0.4,
    },
    dubstep: {
      fills: [
        // Half-time tension
        { kick: [1,0,0,0], snare: [0,0,0,0], hihat: [0,0,0,0], name: "tension-drop" },
        // Snare riser
        { kick: [0,0,0,0], snare: [1,1,1,1], hihat: [0,0,0,0], name: "snare-riser", snareVelocity: [0.3,0.5,0.75,1] },
      ],
      probability: 0.3,
    },
    trap: {
      fills: [
        // Hi-hat triplets
        { kick: [1,0,0,0], snare: [0,0,0,0], hihat: [1,1,1,1], name: "hat-triplet", hihatOpenness: [0,0,0.4,0.8] },
        // 808 slide
        { kick: [1,0,1,1], snare: [0,0,0,0], hihat: [0,0,0,0], name: "808-slide", kickVelocity: [1,0,0.7,0.85] },
      ],
      probability: 0.35,
    },
    edm: {
      fills: [
        // Festival drop
        { kick: [1,1,1,1], snare: [0,0,0,0], hihat: [1,1,1,1], name: "festival-build", kickVelocity: [0.5,0.7,0.85,1] },
        // Big room snare
        { kick: [0,0,0,0], snare: [1,1,1,1], hihat: [1,1,1,1], name: "bigroom-snare", snareVelocity: [0.6,0.75,0.9,1] },
      ],
      probability: 0.4,
    },
    ambient: {
      fills: [
        // Subtle hihat
        { kick: [0,0,0,0], snare: [0,0,0,0], hihat: [1,0,0,1], name: "subtle-hat", hihatOpenness: [0.3,0,0,0.5] },
      ],
      probability: 0.1,
    },
    // chillout: entre lofi y ambient (coherente con sus alias vivos) — gestos mínimos y
    // suaves, probabilidad baja: la variación se insinúa, nunca interrumpe la calma.
    chillout: {
      fills: [
        { kick: [1,0,0,0], snare: [0,0,1,0], hihat: [0,1,0,1], name: "chill-drift", snareVelocity: [0,0,0.45,0] },
        { kick: [0,0,0,0], snare: [0,0,0,1], hihat: [1,0,1,0], name: "chill-hush", snareVelocity: [0,0,0,0.4] },
      ],
      probability: 0.16,
    },
    // ACUSTICO (2026-09-03): cajón + escobillas de cantautor. Antes caía al `mixed`
    // (basic-fill de snare/hihat). Fills cortos y blandos; el de palmas es el gesto
    // de un directo de guitarra. Probabilidad baja: el género manda discreción.
    acustico: {
      fills: [
        { kick: [1,0,0,0], snare: [0,1,0,1], hihat: [0,0,0,0], name: "escobillas", snareVelocity: [0,0.45,0,0.5] },
        { kick: [0,0,1,0], snare: [0,1,0,0], hihat: [0,0,0,0], clap: [0,0,0,1], name: "cajon-palma", snareVelocity: [0,0.5,0,0] },
      ],
      probability: 0.14,
    },
    lofi: {
      fills: [
        // Vinyl crackle feel
        { kick: [0,0,1,0], snare: [0,1,0,0], hihat: [1,0,1,0], name: "vinyl-fill", snareVelocity: [0,0.4,0,0] },
        // Lazy swing
        { kick: [1,0,0,0], snare: [0,0,1,0], hihat: [0,1,0,1], name: "lazy-fill" },
      ],
      probability: 0.2,
    },
    // Default
    mixed: {
      fills: [
        { kick: [1,0,0,0], snare: [0,0,1,0], hihat: [1,0,1,0], name: "basic-fill" },
      ],
      probability: 0.15,
    }
  };

  // ============================================
  // FUNCIONES DE DRUM FILLS
  // ============================================

  /**
   * Obtiene un fill aleatorio para el género actual
   * @param {string} genre - Género musical
   * @returns {Object|null} - Fill pattern o null
   */

  // EL FILL NO INVENTA PISTAS (2026-09-07, country: las palmas venían de aquí — el género no
  // tiene clap en su patrón base y el fill se lo ponía en cada final de frase, y el préstamo
  // no siempre se devolvía). Si la fila del género en AUTO_COMPOSER_GENRE_PATTERNS trae el
  // clap todo a cero, el fill no toca esa pista.
  function generoSinPalmas() {
    return typeof window.generoSinPista === 'function' && window.generoSinPista('clap');
  }

  function getRandomDrumFill(genre) {
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    const profile = DRUM_FILLS_BY_GENRE[normalizedGenre] || DRUM_FILLS_BY_GENRE.mixed;

    if (!profile.fills || profile.fills.length === 0) return null;
    // EL FILL MIRA DÓNDE ESTÁ (2026-08-05, del inventario de adornos: "que los adornos
    // estén puestos con cariño y desarrollados"). La probabilidad era FIJA por género y
    // este módulo no miraba fase, sección ni posición: un batería no reparte redobles al
    // azar cada cuatro compases — los pone donde la música gira, y calla en el respiro.
    // El fill de FRONTERA de sección ya lo garantiza SECTION_FILLS aparte; esto es el
    // resto, y aquí sí se puede pesar por contexto:
    //   · el compás previo a un cambio de fase pide adorno (×1.6)
    //   · en el break/valle el redoble ESTORBA (×0.35): el respiro es el gesto
    //   · en el peak/final la mano se suelta (×1.25)
    let peso = 1;
    const st = window.state || {};
      const fase = String(st.autoComposerMacroPhase || '').toLowerCase();
      if (/break|valle|outro|intro/.test(fase)) peso *= 0.35;
      else if (/peak|final|drop|climax/.test(fase)) peso *= 1.25;
      // ¿Estamos en el último compás de un tramo de 8? Ahí es donde gira la frase.
      const compasActual = Math.floor(Math.max(0, Number(st.playbackStepCounter) || 0) / (window.STEPS || 16));
      if ((compasActual % 8) === 7) peso *= 1.6;
      else if ((compasActual % 4) === 3) peso *= 1.15;
      else peso *= 0.8;
    const probabilidad = Math.max(0, Math.min(0.9, (Number(profile.probability) || 0) * peso));
    if (Math.random() > probabilidad) return null;

    return profile.fills[Math.floor(Math.random() * profile.fills.length)];
  }

  /**
   * Aplica un fill de batería en los últimos 4 steps de un compás
   * @param {number} barEndStep - Step donde termina el compás
   * @param {string} genre - Género actual
   * @returns {boolean} True si se aplicó un fill
   */
  // ── EL FILL SE DEVUELVE (2026-08-25) ──────────────────────────────────────────────
  // Los dos motores de fill de este repo (este y core/fill-patterns.js) escriben
  // DIRECTAMENTE en `state.patterns`, que es persistente, y no reponían nada: cada remate
  // dejaba sus golpes clavados en el patrón para siempre. Con el tiempo el patrón base se
  // emborrona, el fill deja de destacar (ya no hay contraste con lo de al lado) y la
  // percusión se vuelve un machaque plano.
  //   Se ve mejor donde el patrón base es más escaso. Medido con el panel 🧪 del usuario en
  // synthwave, donde `snare` y `clap` comparten patrón idéntico (pasos 4 y 12, dos golpes
  // por compás): snare pedía 22 disparos y el clap 44 — el doble, con el mismo patrón.
  // Ese exceso son fills acumulados: `fillPatterns` marca dos claps por llamada y
  // `applyDrumFillAtBarEnd` los suyos, y nadie los quitaba.
  // El préstamo se apunta con el valor PREVIO y se devuelve al empezar el compás
  // siguiente, y solo si el paso sigue teniendo el valor que puso el fill (si otra ruta lo
  // reescribió entretanto, manda ella).
  // `reescribeLaBase`: quien presta reescribió el patrón entero DESPUÉS del fill (el riddim de ragga, 2026-12-18): su
  // valor previo es el bueno y el valor nuevo es el suyo; sin esto el préstamo del fill no casaba y el paso no volvía.
  function apuntarPasoPrestado(track, step, valorPrevio, valorNuevo, reescribeLaBase = false) {
    const prestados = window.__pasosPrestadosPorFill || (window.__pasosPrestadosPorFill = []);
    const yaPrestado = prestados.find((p) => p.track === track && p.step === step);
    if (yaPrestado && reescribeLaBase) { yaPrestado.valorPrevio = valorPrevio; yaPrestado.valorNuevo = valorNuevo; return; }
    if (yaPrestado) return;   // ya prestado
    prestados.push({ track, step, valorPrevio, valorNuevo });
  }

  function devolverPasosDelFill() {
    const prestados = window.__pasosPrestadosPorFill;
    if (!Array.isArray(prestados) || !prestados.length) return 0;
    const st = window.state || {};
    let devueltos = 0;
    for (const prestamo of prestados) {
      const patron = st.patterns && st.patterns[prestamo.track];
      if (!Array.isArray(patron)) continue;
      // Solo si nadie lo ha tocado después: comparación laxa porque las rutas mezclan
      // `true` y `1` para decir lo mismo.
      const actual = patron[prestamo.step];
      const iguales = (actual === prestamo.valorNuevo)
        || (Boolean(actual) === Boolean(prestamo.valorNuevo) && typeof actual !== 'object');
      if (!iguales) continue;
      patron[prestamo.step] = prestamo.valorPrevio;
      devueltos += 1;
    }
    window.__pasosPrestadosPorFill = [];
    return devueltos;
  }

  function applyDrumFillAtBarEnd(barEndStep, genre) {
    const state = window.state || {};
    const fill = getRandomDrumFill(genre);
    if (!fill) return false;

    const startStep = Math.max(0, barEndStep - 3);

    // Aplicar fill a los patrones
    for (let i = 0; i < 4; i++) {
      const step = startStep + i;
      if (step >= (window.STEPS || 16)) continue;

      if (fill.kick && fill.kick[i] && state.patterns?.kick) {
        apuntarPasoPrestado('kick', step, state.patterns.kick[step], true);
        state.patterns.kick[step] = true;
        if (fill.kickVelocity && fill.kickVelocity[i] && state.patternVelocities?.kick) {
          state.patternVelocities.kick[step] = fill.kickVelocity[i];
        }
      }
      if (fill.snare && fill.snare[i] && state.patterns?.snare) {
        apuntarPasoPrestado('snare', step, state.patterns.snare[step], true);
        state.patterns.snare[step] = true;
        // Aplicar velocity si está definida
        if (fill.snareVelocity && fill.snareVelocity[i] && state.patternVelocities?.snare) {
          state.patternVelocities.snare[step] = fill.snareVelocity[i];
        }
      }
      if (fill.hihat && fill.hihat[i] && state.patterns?.hihat) {
        apuntarPasoPrestado('hihat', step, state.patterns.hihat[step], true);
        state.patterns.hihat[step] = true;
        // Aplicar openness si está definida
        if (fill.hihatOpenness && fill.hihatOpenness[i] && state.hihatOpenness) {
          state.hihatOpenness[step] = fill.hihatOpenness[i];
        }
      }
      if (fill.clap && fill.clap[i] && state.patterns?.clap && !generoSinPalmas()) {
        apuntarPasoPrestado('clap', step, state.patterns.clap[step], true);
        state.patterns.clap[step] = true;
      }
    }

    console.debug(`[DrumFill] Applied "${fill.name}" for genre "${genre}" at steps ${startStep}-${barEndStep}`);
    return true;
  }

  /**
   * Obtiene todos los fills disponibles para un género
   * @param {string} genre - Género musical
   * @returns {Object[]} Lista de fills
   */
  function getFillsForGenre(genre) {
    const normalizedGenre = String(genre || "mixed").toLowerCase();
    const profile = DRUM_FILLS_BY_GENRE[normalizedGenre] || DRUM_FILLS_BY_GENRE.mixed;
    return profile.fills || [];
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const DrumFills = {
    // Constantes
    DRUM_FILLS_BY_GENRE,

    // Funciones
    getRandomDrumFill,
    applyDrumFillAtBarEnd,
  };

  // Exportación dual
  window.DrumFills = DrumFills;

  // Compatibilidad con funciones globales
  window.getRandomDrumFill = getRandomDrumFill;
  window.applyDrumFillAtBarEnd = applyDrumFillAtBarEnd;
  window.apuntarPasoPrestadoPorFill = apuntarPasoPrestado;
  window.devolverPasosDelFill = devolverPasosDelFill;
  window.DRUM_FILLS_BY_GENRE = DRUM_FILLS_BY_GENRE;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DrumFills;
  }

  console.log('[DrumFills] Módulo cargado');

})();

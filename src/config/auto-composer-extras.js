/**
 * ============================================================================
 *  NEON GRID MIXER - Auto Composer Extras
 * ============================================================================
 *  Perfiles adicionales del sistema Auto Composer / Auto DJ.
 *
 *  Responsabilidades:
 *  - Visualizer Profiles (configuración visual por género)
 *  - Sonify Profiles (materiales y ambiente sonoro)
 *  - Theremin Profiles (control gestual)
 *  - Sawblade Profiles (síntesis de sierra)
 *  - Return Profiles (niveles de reverb/delay)
 *  - Reactor Profiles (parámetros XY)
 *  - Arp Profiles (arpegiador por género)
 *  - Master FX Profiles (efectos master)
 *  - Drums Profiles (tuning de kicks)
 *  - Band Mix Presets (mezcla para bandas)
 *  - Genre Drum Presets (sonidos de batería)
 *  - Velocity Profiles (curvas de velocidad)
 *  - Song Profiles (EQ para canciones importadas)
 *  - Evolve Profiles (evolución automática)
 *  - Master EQ Presets (presets de EQ master)
 *  - Macro Profiles (morphing de macros)
 *  - Voice Profiles (modos de voz polifónica/mono)
 *  - Scene Profiles (transiciones de escena)
 *  - Cue Profiles (monitoreo)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // VISUALIZER PROFILES
  // ============================================

  const AUTO_COMPOSER_VISUALIZER_PROFILES = {
    industrial: { bars: true, circle: false, spectrum: true, waveform: false, particles: true, glow: 0.7, trails: 0.4, color: "red" },
    house: { bars: true, circle: true, spectrum: true, waveform: false, particles: true, glow: 0.6, trails: 0.5, color: "cyan" },
    techno: { bars: true, circle: false, spectrum: true, waveform: true, particles: false, glow: 0.5, trails: 0.3, color: "green" },
    trance: { bars: false, circle: true, spectrum: true, waveform: false, particles: true, glow: 0.8, trails: 0.7, color: "purple" },
    goa: { bars: false, circle: true, spectrum: true, waveform: false, particles: true, glow: 0.9, trails: 0.8, color: "rainbow" },
    drumandbass: { bars: true, circle: false, spectrum: true, waveform: true, particles: false, glow: 0.5, trails: 0.2, color: "orange" },
    trap: { bars: true, circle: false, spectrum: true, waveform: false, particles: true, glow: 0.6, trails: 0.4, color: "pink" },
    dubstep: { bars: true, circle: true, spectrum: true, waveform: true, particles: true, glow: 0.8, trails: 0.5, color: "blue" },
    lofi: { bars: false, circle: false, spectrum: false, waveform: true, particles: false, glow: 0.3, trails: 0.6, color: "warm" },
    ambient: { bars: false, circle: true, spectrum: false, waveform: false, particles: true, glow: 0.4, trails: 0.9, color: "blue" },
    rock: { bars: true, circle: false, spectrum: true, waveform: true, particles: false, glow: 0.5, trails: 0.3, color: "red" },
    punk: { bars: true, circle: false, spectrum: true, waveform: true, particles: false, glow: 0.4, trails: 0.2, color: "yellow" },
    reggae: { bars: false, circle: true, spectrum: false, waveform: true, particles: true, glow: 0.5, trails: 0.6, color: "green" },
    ska: { bars: true, circle: true, spectrum: true, waveform: false, particles: true, glow: 0.6, trails: 0.4, color: "yellow" },
    dark: { bars: false, circle: true, spectrum: true, waveform: false, particles: true, glow: 0.6, trails: 0.7, color: "purple" },
    mixed: { bars: true, circle: true, spectrum: true, waveform: false, particles: true, glow: 0.6, trails: 0.5, color: "cyan" }
  };

  // ============================================
  // SONIFY PROFILES
  // ============================================

  const AUTO_COMPOSER_SONIFY_PROFILES = {
    industrial: { material: "metal", vibe: "aggressive", morph: 0.4, droneLevel: 0.3 },
    house: { material: "wood", vibe: "warm", morph: 0.5, droneLevel: 0.2 },
    techno: { material: "glass", vibe: "cold", morph: 0.6, droneLevel: 0.25 },
    trance: { material: "crystal", vibe: "ethereal", morph: 0.7, droneLevel: 0.35 },
    goa: { material: "crystal", vibe: "psychedelic", morph: 0.8, droneLevel: 0.4 },
    drumandbass: { material: "metal", vibe: "aggressive", morph: 0.5, droneLevel: 0.2 },
    trap: { material: "plastic", vibe: "dark", morph: 0.45, droneLevel: 0.3 },
    dubstep: { material: "metal", vibe: "aggressive", morph: 0.55, droneLevel: 0.35 },
    lofi: { material: "wood", vibe: "warm", morph: 0.3, droneLevel: 0.4 },
    ambient: { material: "air", vibe: "ethereal", morph: 0.8, droneLevel: 0.6 },
    rock: { material: "stone", vibe: "warm", morph: 0.4, droneLevel: 0.2 },
    punk: { material: "metal", vibe: "aggressive", morph: 0.35, droneLevel: 0.15 },
    reggae: { material: "wood", vibe: "warm", morph: 0.5, droneLevel: 0.35 },
    ska: { material: "brass", vibe: "bright", morph: 0.45, droneLevel: 0.2 },
    dark: { material: "void", vibe: "dark", morph: 0.6, droneLevel: 0.45 },
    mixed: { material: "hybrid", vibe: "balanced", morph: 0.5, droneLevel: 0.3 }
  };

  // ============================================
  // THEREMIN PROFILES
  // ============================================

  const AUTO_COMPOSER_THEREMIN_PROFILES = {
    industrial: { range: 3, glide: 0.15, vibratoDepth: 0.2, vibratoRate: 4, quantize: false },
    house: { range: 2, glide: 0.25, vibratoDepth: 0.3, vibratoRate: 5, quantize: true },
    techno: { range: 2, glide: 0.1, vibratoDepth: 0.15, vibratoRate: 3, quantize: true },
    trance: { range: 3, glide: 0.35, vibratoDepth: 0.4, vibratoRate: 6, quantize: false },
    goa: { range: 4, glide: 0.4, vibratoDepth: 0.5, vibratoRate: 7, quantize: false },
    drumandbass: { range: 2, glide: 0.08, vibratoDepth: 0.1, vibratoRate: 2, quantize: true },
    trap: { range: 2, glide: 0.2, vibratoDepth: 0.25, vibratoRate: 4, quantize: true },
    dubstep: { range: 3, glide: 0.3, vibratoDepth: 0.35, vibratoRate: 5, quantize: false },
    lofi: { range: 2, glide: 0.45, vibratoDepth: 0.35, vibratoRate: 4, quantize: false },
    ambient: { range: 4, glide: 0.6, vibratoDepth: 0.5, vibratoRate: 3, quantize: false },
    // INGRAVIDEZ: máximo portamento (notas que se deslizan, sin pisar suelo) + vibrato
    // LENTO y profundo (deriva microtonal, el tono nunca se asienta) + sin cuantizar (sin
    // rejilla rítmica = tiempo suspendido). Es la receta de flotación.
    ingravidez: { range: 5, glide: 0.9, vibratoDepth: 0.55, vibratoRate: 1.6, quantize: false },
    rock: { range: 2, glide: 0.2, vibratoDepth: 0.3, vibratoRate: 5, quantize: true },
    punk: { range: 2, glide: 0.05, vibratoDepth: 0.1, vibratoRate: 2, quantize: true },
    reggae: { range: 2, glide: 0.35, vibratoDepth: 0.4, vibratoRate: 5, quantize: false },
    ska: { range: 2, glide: 0.25, vibratoDepth: 0.3, vibratoRate: 6, quantize: true },
    dark: { range: 3, glide: 0.3, vibratoDepth: 0.35, vibratoRate: 4, quantize: false },
    mixed: { range: 2, glide: 0.25, vibratoDepth: 0.3, vibratoRate: 5, quantize: true }
  };

  // ============================================
  // SAWBLADE PROFILES
  // ============================================

  const AUTO_COMPOSER_SAWBLADE_PROFILES = {
    industrial: { brightness: 0.7, hardness: 0.8, metal: 0.9, vibratoDepth: 0.15, vibratoRate: 3 },
    house: { brightness: 0.6, hardness: 0.4, metal: 0.3, vibratoDepth: 0.25, vibratoRate: 5 },
    techno: { brightness: 0.5, hardness: 0.6, metal: 0.5, vibratoDepth: 0.1, vibratoRate: 2 },
    trance: { brightness: 0.7, hardness: 0.35, metal: 0.2, vibratoDepth: 0.4, vibratoRate: 6 },
    goa: { brightness: 0.8, hardness: 0.45, metal: 0.35, vibratoDepth: 0.5, vibratoRate: 7 },
    drumandbass: { brightness: 0.55, hardness: 0.7, metal: 0.6, vibratoDepth: 0.08, vibratoRate: 2 },
    trap: { brightness: 0.5, hardness: 0.5, metal: 0.4, vibratoDepth: 0.2, vibratoRate: 4 },
    dubstep: { brightness: 0.6, hardness: 0.75, metal: 0.7, vibratoDepth: 0.3, vibratoRate: 5 },
    lofi: { brightness: 0.35, hardness: 0.25, metal: 0.1, vibratoDepth: 0.35, vibratoRate: 4 },
    ambient: { brightness: 0.4, hardness: 0.15, metal: 0.05, vibratoDepth: 0.5, vibratoRate: 3 },
    rock: { brightness: 0.6, hardness: 0.55, metal: 0.5, vibratoDepth: 0.25, vibratoRate: 5 },
    punk: { brightness: 0.7, hardness: 0.8, metal: 0.7, vibratoDepth: 0.1, vibratoRate: 2 },
    reggae: { brightness: 0.62, hardness: 0.35, metal: 0.18, vibratoDepth: 0.4, vibratoRate: 5 },
    ska: { brightness: 0.78, hardness: 0.45, metal: 0.28, vibratoDepth: 0.3, vibratoRate: 6 },
    dark: { brightness: 0.35, hardness: 0.6, metal: 0.55, vibratoDepth: 0.3, vibratoRate: 4 },
    mixed: { brightness: 0.55, hardness: 0.5, metal: 0.4, vibratoDepth: 0.25, vibratoRate: 5 }
  };

  // ============================================
  // RETURN PROFILES
  // ============================================

  const AUTO_COMPOSER_RETURN_PROFILES = {
    industrial: { reverb: 0.25, delay: 0.15 },
    house: { reverb: 0.4, delay: 0.35 },
    techno: { reverb: 0.3, delay: 0.25 },
    trance: { reverb: 0.55, delay: 0.45 },
    goa: { reverb: 0.6, delay: 0.5 },
    drumandbass: { reverb: 0.2, delay: 0.15 },
    trap: { reverb: 0.35, delay: 0.25 },
    dubstep: { reverb: 0.3, delay: 0.2 },
    lofi: { reverb: 0.5, delay: 0.4 },
    ambient: { reverb: 0.75, delay: 0.55 },
    newage: { reverb: 0.68, delay: 0.48 },
    // chillout/cinematic FALTABAN → caían al return 0.4 (genérico) → poca cola para su
    // identidad atmosférica (warning del auditor de mezcla). Reverb amplia para darles ESPACIO.
    chillout: { reverb: 0.55, delay: 0.45 },
    cinematic: { reverb: 0.62, delay: 0.50 },
    ingravidez: { reverb: 0.92, delay: 0.66 },
    sueno: { reverb: 0.88, delay: 0.42 },
    // ÓRBITA (2026-10-28, oído: «desperdigado, sin contundencia ni espacial»): sin fila
    // heredaba la manta de ingravidez (0.92/0.66) y TODO flotaba en la misma sopa — eso no
    // es espacio, es niebla. El espacio del club sideral se construye por CONTRASTE: el
    // pulso seco al frente y el eco largo detrás (dub techno: poca reverb, mucho delay).
    // Las capas lejanas (telemetría, vacío, colchón) ya traen su propia distancia.
    orbita: { reverb: 0.46, delay: 0.56 },
    rock: { reverb: 0.35, delay: 0.25 },
    punk: { reverb: 0.2, delay: 0.15 },
    reggae: { reverb: 0.5, delay: 0.55 },
    ska: { reverb: 0.4, delay: 0.35 },
    dark: { reverb: 0.55, delay: 0.4 },
    // ── SUBGÉNEROS ELECTRÓNICOS QUE FALTABAN (auditoría 07-28) ─────────────────
    // Caían al 0.4/0.3 de 'mixed' → el mismo espacio para un gabber que para un deep
    // house, y el ESPACIO es una firma de género enorme en electrónica. Ruta viva:
    // applySongSpaceVariation (reroll-song-variation) parte de estos valores para
    // fijar reverb/delay/comp/fuzz de cada canción.
    // La pareja importa más que la magnitud: hay géneros de REVERB (sala: synthwave,
    // trance) y géneros de DELAY (rebote: dub-techno, psy, jungle). Confundirlos es
    // lo que hace que un minimal suene a trance con el volumen bajo.
    deephouse: { reverb: 0.48, delay: 0.42 },   // cámara cálida, colas largas — el house nocturno
    techhouse: { reverb: 0.28, delay: 0.30 },   // seco y percusivo; delay corto, rítmico
    minimal: { reverb: 0.34, delay: 0.44 },     // dub-techno: poco reverb y MUCHO eco (dub techno berlinés)
    acid: { reverb: 0.30, delay: 0.38 },        // sala pequeña; el 303 vive con delay detrás
    hardtechno: { reverb: 0.22, delay: 0.14 },  // muro seco, sin cola (como industrial)
    psytrance: { reverb: 0.42, delay: 0.55 },   // el REBOTE es el género; delay por encima del reverb
    edm: { reverb: 0.45, delay: 0.30 },         // mainstage: sala grande en el lead, eco contenido
    synthwave: { reverb: 0.58, delay: 0.48 },   // plato ochentero enorme + eco con feedback
    breakbeat: { reverb: 0.30, delay: 0.28 },   // breaks secos, sala media
    jungle: { reverb: 0.26, delay: 0.34 },      // herencia dub del sound system: eco > sala
    gabber: { reverb: 0.16, delay: 0.10 },      // el kick ocupa todo el espacio; no queda sitio
    hardcore: { reverb: 0.18, delay: 0.12 },
    mixed: { reverb: 0.4, delay: 0.3 }
  };

  // ============================================
  // REACTOR PROFILES
  // ============================================

  const AUTO_COMPOSER_REACTOR_PROFILES = {
    industrial: { xRange: [0.3, 0.8], yRange: [0.4, 0.9], fireChance: 0.15 },
    house: { xRange: [0.4, 0.7], yRange: [0.3, 0.7], fireChance: 0.12 },
    techno: { xRange: [0.2, 0.9], yRange: [0.3, 0.8], fireChance: 0.18 },
    trance: { xRange: [0.3, 0.8], yRange: [0.4, 0.85], fireChance: 0.1 },
    goa: { xRange: [0.2, 0.95], yRange: [0.3, 0.95], fireChance: 0.2 },
    drumandbass: { xRange: [0.4, 0.9], yRange: [0.5, 0.95], fireChance: 0.22 },
    trap: { xRange: [0.3, 0.75], yRange: [0.35, 0.8], fireChance: 0.14 },
    dubstep: { xRange: [0.25, 0.85], yRange: [0.4, 0.9], fireChance: 0.18 },
    lofi: { xRange: [0.3, 0.6], yRange: [0.25, 0.55], fireChance: 0.06 },
    ambient: { xRange: [0.2, 0.5], yRange: [0.15, 0.45], fireChance: 0.04 },
    rock: { xRange: [0.4, 0.75], yRange: [0.45, 0.8], fireChance: 0.12 },
    punk: { xRange: [0.5, 0.9], yRange: [0.55, 0.95], fireChance: 0.2 },
    reggae: { xRange: [0.35, 0.65], yRange: [0.3, 0.6], fireChance: 0.08 },
    ska: { xRange: [0.4, 0.75], yRange: [0.4, 0.75], fireChance: 0.1 },
    dark: { xRange: [0.25, 0.7], yRange: [0.4, 0.85], fireChance: 0.12 },
    mixed: { xRange: [0.3, 0.75], yRange: [0.35, 0.8], fireChance: 0.12 }
  };

  // ============================================
  // ARP PROFILES
  // ============================================

  const AUTO_COMPOSER_ARP_PROFILES = {
    industrial: { rates: ["1/8", "1/16"], modes: ["up", "down", "random"] },
    house: { rates: ["1/8", "1/4"], modes: ["up", "updown"] },
    techno: { rates: ["1/16", "1/8"], modes: ["up", "random"] },
    trance: { rates: ["1/16", "1/8", "1/4"], modes: ["up", "updown"] },
    goa: { rates: ["1/16", "1/8"], modes: ["up", "updown", "random"] },
    drumandbass: { rates: ["1/16", "1/32"], modes: ["up", "down", "random"] },
    trap: { rates: ["1/8", "1/4"], modes: ["up", "random"] },
    dubstep: { rates: ["1/8", "1/4", "1/2"], modes: ["up", "down"] },
    lofi: { rates: ["1/4", "1/2"], modes: ["up", "updown"] },
    ambient: { rates: ["1/2", "1/4"], modes: ["up", "updown"] },
    rock: { rates: ["1/8", "1/4"], modes: ["up", "down"] },
    punk: { rates: ["1/8", "1/16"], modes: ["up", "random"] },
    reggae: { rates: ["1/4", "1/8"], modes: ["up", "updown"] },
    ska: { rates: ["1/8", "1/4"], modes: ["up", "updown"] },
    dark: { rates: ["1/8", "1/4"], modes: ["down", "updown", "random"] },
    // Géneros calmados/orgánicos SIN perfil propio: caían a mixed (corcheas
    // constantes up/updown) → "arpegio mecánico que repite el mismo sonido a la
    // misma distancia sistemáticamente" (queja en ingravidez/salsa). Rates LENTOS
    // (blancas/negras) + modos suaves: el arp respira en vez de metrallar.
    ingravidez: { rates: ["1/2"], modes: ["updown", "up"] },
    newage: { rates: ["1/2", "1/4"], modes: ["updown", "up"] },
    chillout: { rates: ["1/2", "1/4"], modes: ["up", "updown"] },
    classical: { rates: ["1/4", "1/2"], modes: ["up", "updown"] },
    // Salsa/latin/bossa: el guajeo del piano YA es el motor rítmico armónico —
    // el arp encima solo aporta si es lento y discreto.
    salsa: { rates: ["1/4", "1/2"], modes: ["up"] },
    latin: { rates: ["1/4", "1/2"], modes: ["up"] },
    bossanova: { rates: ["1/2", "1/4"], modes: ["up", "updown"] },
    arabic: { rates: ["1/2"], modes: ["up"] },
    indian: { rates: ["1/2"], modes: ["up"] },
    nativeamerican: { rates: ["1/1", "1/2"], modes: ["up", "updown"] },
    mixed: { rates: ["1/8", "1/4"], modes: ["up", "updown"] }
  };

  // ============================================
  // MASTER FX PROFILES
  // ============================================

  const AUTO_COMPOSER_MASTER_FX_PROFILES = {
    industrial: { ceiling: 0.90, comp: 0.65, fuzz: 0.16 },
    house: { ceiling: 0.92, comp: 0.52, fuzz: 0.08 },
    techno: { ceiling: 0.90, comp: 0.60, fuzz: 0.14 },
    // FUSIÓN (2026-08-28): compresión de club (0.58, entre house y techno) porque el género
    // es de pista, pero FUZZ BAJO (0.09) siguiendo la regla que dejó escrita el fallo de
    // gabber — el fuzz va en proporción INVERSA al eqHigh del tono, y fusión realza agudos
    // (+1.2). Con el 0.14 de techno, que los QUITA (−1.3), aquí chirriaría. Su drive ya es
    // 8, el más alto del catálogo: la suciedad está puesta antes, no se repite en el máster.
    fusion: { ceiling: 0.90, comp: 0.58, fuzz: 0.09 },
    trance: { ceiling: 0.92, comp: 0.48, fuzz: 0.05 },
    goa: { ceiling: 0.91, comp: 0.52, fuzz: 0.10 },
    drumandbass: { ceiling: 0.88, comp: 0.68, fuzz: 0.16 },
    trap: { ceiling: 0.91, comp: 0.56, fuzz: 0.12 },
    dubstep: { ceiling: 0.86, comp: 0.72, fuzz: 0.16 },
    lofi: { ceiling: 0.94, comp: 0.32, fuzz: 0.06 },
    ambient: { ceiling: 0.96, comp: 0.24, fuzz: 0.02 },
    rock: { ceiling: 0.90, comp: 0.56, fuzz: 0.14 },
    punk: { ceiling: 0.88, comp: 0.62, fuzz: 0.16 },
    reggae: { ceiling: 0.93, comp: 0.42, fuzz: 0.05 },
    ska: { ceiling: 0.92, comp: 0.48, fuzz: 0.08 },
    dark: { ceiling: 0.91, comp: 0.56, fuzz: 0.14 },
    // ── SUBGÉNEROS ELECTRÓNICOS QUE FALTABAN (auditoría 07-28) ─────────────────
    // Mismos 12 huérfanos que en RETURN_PROFILES, misma ruta viva
    // (applySongSpaceVariation + applyAutoComposerMasterFx). Caían al 0.92/0.52/0.10
    // de 'mixed': un deep house con la misma compresión que un gabber.
    // DELIBERADAMENTE CONSERVADOR: ningún valor sale del rango ya validado a oído por
    // los géneros existentes (ceiling 0.86-0.96, comp ≤0.72, fuzz ≤0.16). El máster es
    // donde un número optimista se convierte en distorsión, y esto no se ha podido
    // medir todavía con SaturationMonitor — si algo sube, que suba después de medir.
    // Y siempre las TRES claves: una entrada a medias cae al `|| 0.2` de fuzz de
    // apply-fx.js, que es MÁS de lo que usa ningún género real.
    // ⚠ EL FUZZ VA EN PROPORCIÓN INVERSA AL eqHigh DEL TONO (corregido 07-29, oído del
    // usuario: "gabber chirrían los agudos demasiado"). El fallo de la primera versión:
    // copié el fuzz 0.16 de `industrial` a gabber/hardcore razonando "género duro = más
    // suciedad". Pero industrial lleva eqHigh −1.4 —los duros de este motor QUITAN agudos—
    // mientras que gabber lleva **+1.8**, el realce más alto del motor, y hihat a 10.8 kHz.
    // Los armónicos que fabrica el fuzz caen justo donde ese EQ ya está realzando: chirrido.
    // Regla al añadir géneros aquí: mira antes `eqHigh` en TONE_PROFILE_EXTENSIONS. Con
    // eqHigh positivo el máster NO debe pasar de ~0.08 de fuzz, y menos cuanto más alto.
    // (eqHigh entre paréntesis en cada línea, para que la próxima vez se vea de un vistazo.)
    deephouse: { ceiling: 0.93, comp: 0.46, fuzz: 0.05 },   // (+1.2) cálido y sin apretar
    techhouse: { ceiling: 0.91, comp: 0.58, fuzz: 0.07 },   // (+1.3)
    minimal: { ceiling: 0.93, comp: 0.44, fuzz: 0.06 },     // (+1.1) el silencio es material: nada de pegamento
    acid: { ceiling: 0.90, comp: 0.58, fuzz: 0.07 },        // (+1.4) el 303 ya viene sucio de fábrica; no hace falta ayudarle
    // SUCIEDAD REBAJADA (2026-08-16, oído: "el hardtechno suena un poco sucio, los
    // instrumentos como muy saturados"). Y el orden de la tabla estaba del revés: con
    // fuzz 0,16 hardtechno era el MÁS saturado del catálogo junto a industrial, TRIPLE que
    // gabber (0,05) y hardcore (0,06) — que son los dos géneros más distorsionados que
    // existen. Musicalmente no se sostiene: el hard techno es potente pero QUIRÚRGICO, su
    // distorsión vive en el kick (que ya lleva drive 0,82 en su perfil de batería) y no
    // untada por el máster sobre todos los instrumentos. El gabber sí es sucio de arriba
    // abajo; este no.
    // fuzz 0,16 → 0,09 (entre house 0,08 y techno 0,14) y comp 0,66 → 0,60 como sus
    // vecinos: el compresor más apretado del grupo también aprieta armónicos y ensucia.
    // Reversible: comp:0.66, fuzz:0.16.
    hardtechno: { ceiling: 0.88, comp: 0.60, fuzz: 0.09 },  // (−1.3) su tono ya recorta agudos
    // ÓRBITA (2026-10-28): sin fila caía al 'mixed' (comp 0.52) con el género en 'ingravidez'.
    // Pegamento de techno para que el pulso y el bajo lleguen como UN cuerpo; fuzz bajo porque
    // la suciedad ya la ponen el bombo y el rumble en la fuente.
    orbita: { ceiling: 0.90, comp: 0.62, fuzz: 0.10 },
    psytrance: { ceiling: 0.90, comp: 0.58, fuzz: 0.06 },   // (+1.45)
    edm: { ceiling: 0.92, comp: 0.56, fuzz: 0.06 },         // mainstage: fuerte pero limpio
    synthwave: { ceiling: 0.93, comp: 0.44, fuzz: 0.05 },   // (+1.8) cinta de los 80, no muro moderno
    breakbeat: { ceiling: 0.90, comp: 0.60, fuzz: 0.08 },   // (+1.3)
    jungle: { ceiling: 0.89, comp: 0.64, fuzz: 0.10 },      // break comprimido, herencia sound system
    // gabber/hardcore: los que chirriaban. Su tono ya trae drive 9 y eqHigh +1.8/+1.5 — el
    // carácter agresivo ya está puesto ANTES del máster. Bajado también el comp: apretar
    // de más vuelve a sacar los armónicos que acabamos de quitar.
    gabber: { ceiling: 0.88, comp: 0.60, fuzz: 0.05 },      // (+1.8)
    hardcore: { ceiling: 0.88, comp: 0.60, fuzz: 0.06 },    // (+1.5)
    mixed: { ceiling: 0.92, comp: 0.52, fuzz: 0.10 }
  };

  // ============================================
  // DRUMS PROFILES
  // ============================================

  const AUTO_COMPOSER_DRUMS_PROFILES = {
    // House & derivados - limpio, groovy
    house: { kickTune: 0.5, kickBoom: 0.6, drive: 0.35 },
    deephouse: { kickTune: 0.52, kickBoom: 0.55, drive: 0.28 },
    techhouse: { kickTune: 0.48, kickBoom: 0.65, drive: 0.4, saturation: 0.2 },

    // Techno & electrónica oscura — drive moderado para no embarrar el bus.
    // Con el mapping actual [0, 16], estos valores dan drive efectivo
    // techno 8.8, hardtechno 10.4, dark 10.4 — punch claro, no distorsion.
    techno: { kickTune: 0.45, kickBoom: 0.75, drive: 0.55, saturation: 0.25 },
    hardtechno: { kickTune: 0.30, kickBoom: 0.92, drive: 0.82, saturation: 0.52, harshness: 0.42 },
    minimal: { kickTune: 0.55, kickBoom: 0.45, drive: 0.2 },
    dark: { kickTune: 0.35, kickBoom: 0.8, drive: 0.65, saturation: 0.35, harshness: 0.30, noiseFloor: 0.05 },

    // Trance & Psy
    trance: { kickTune: 0.55, kickBoom: 0.55, drive: 0.3 },
    // EDM festival (2026-07-10 "revisar edm"): FALTABA → caía al kick 'mixed' (808
    // boomy, sin peso). Mainstage: kick tuned con boom GRANDE (0.55→0.72) para el drop.
    edm: { kickTune: 0.54, kickBoom: 0.72, drive: 0.35 },
    psytrance: { kickTune: 0.48, kickBoom: 0.65, drive: 0.5, saturation: 0.25 },
    goa: { kickTune: 0.5, kickBoom: 0.6, drive: 0.45, saturation: 0.2 },

    // Industrial & derivados — agresivos pero sin embarrar: drive moderado,
    // saturation/harshness moderados. El caracter industrial viene del
    // preset de kick (industrialkick) + metallic hihat, no de saturar todo.
    industrial: { kickTune: 0.28, kickBoom: 0.85, drive: 0.70, saturation: 0.45, harshness: 0.45, noiseFloor: 0.08 },
    // FIX "gabber muy alto, graves y agudos distorsionan" (r245): era el carácter MÁS extremo del
    // banco (kickBoom 0.98 = graves atronando, drive 0.80 + saturation 0.55 = distorsión de fuente,
    // harshness 0.40 = agudos ásperos). Acercado a industrial (que no molesta) SIN perder pegada:
    // sigue siendo el más duro, pero ya no revienta el master. kickBoom 0.98→0.86, drive 0.80→0.66,
    // saturation 0.55→0.42, harshness 0.40→0.28.
    gabber: { kickTune: 0.15, kickBoom: 0.86, drive: 0.66, saturation: 0.42, harshness: 0.28 },
    // ÓRBITA (2026-10-28, «más hard, más techno»): sin fila caía al 'mixed' (bombo neutro) y
    // la dureza de orbita-mode solo podía poner un SUELO al boom. Entre techno (0.75/0.55) y
    // hardtechno (0.92/0.82): bombo grave, con cuerpo y mordiente, sin el muro de schranz.
    orbita: { kickTune: 0.36, kickBoom: 0.88, drive: 0.72, saturation: 0.40, harshness: 0.26 },

    // Acid & Breakbeat - con carácter
    acid: { kickTune: 0.42, kickBoom: 0.7, drive: 0.6, saturation: 0.4 },
    breakbeat: { kickTune: 0.45, kickBoom: 0.65, drive: 0.55, saturation: 0.35 },

    // Bass music - graves potentes
    drumandbass: { kickTune: 0.35, kickBoom: 0.78, drive: 0.7, saturation: 0.45 },
    // FIX "dubstep suena muy mal / se satura en radio" (r246): su carácter caliente (kickBoom 0.92 +
    // drive 0.7 + saturation 0.5 + fuzz 0.18 en el perfil) machacaba el brick-wall del render offline
    // → distorsión audible en radio (donde no hay el margen del directo). Bajado sin perder peso:
    // kickBoom 0.92→0.82, drive 0.7→0.6, saturation 0.5→0.4, harshness 0.3→0.24. Sigue siendo bass-heavy.
    dubstep: { kickTune: 0.25, kickBoom: 0.82, drive: 0.6, saturation: 0.4, harshness: 0.24 },

    // Hip-Hop & Trap
    trap: { kickTune: 0.3, kickBoom: 0.85, drive: 0.45 },
    hiphop: { kickTune: 0.35, kickBoom: 0.85, drive: 0.30, saturation: 0.15 },
    drill: { kickTune: 0.32, kickBoom: 0.84, drive: 0.55, saturation: 0.32 },

    // Rock & Metal - con distorsión
    rock: { kickTune: 0.5, kickBoom: 0.65, drive: 0.5, saturation: 0.3 },
    hardrock: { kickTune: 0.46, kickBoom: 0.72, drive: 0.31, saturation: 0.38, harshness: 0.15 },   // drive 0,62 → 0,31 (12-16): el otro dueño del drive del máster, como metal
    funkrock: { kickTune: 0.54, kickBoom: 0.55, drive: 0.42, saturation: 0.22 },   // seco y con pegada, no muro
    punk: { kickTune: 0.42, kickBoom: 0.6, drive: 0.7, saturation: 0.45, harshness: 0.25 },
    metal: { kickTune: 0.38, kickBoom: 0.75, drive: 0.4, saturation: 0.6, harshness: 0.4 },   // drive 0,8 → 0,4 (12-16): el otro dueño del drive del máster (apply-drums-vel); ver el tono de metal en auto-composer-genre-extensions.js
    grunge: { kickTune: 0.45, kickBoom: 0.6, drive: 0.65, saturation: 0.4, harshness: 0.2 },
    hardcore: { kickTune: 0.3, kickBoom: 0.85, drive: 0.85, saturation: 0.7, harshness: 0.5 },

    // Otros
    lofi: { kickTune: 0.55, kickBoom: 0.4, drive: 0.2 },
    // chillout: entre lofi y ambient (coherente con sus alias vivos) — kick blando,
    // sin drive apenas: el golpe acompaña, no empuja.
    chillout: { kickTune: 0.57, kickBoom: 0.38, drive: 0.15 },
    // fusion (banda electro-funk): pegada de club sobre groove funk — más carácter
    // que deephouse, menos sucio que breakbeat.
    fusion: { kickTune: 0.4, kickBoom: 0.82, drive: 0.50, saturation: 0.30, harshness: 0.18, noiseFloor: 0 },   // 09-02 tarde 'muy sucio': drive 0.62→0.50, sat 0.38→0.30, sin noiseFloor; el boom se queda   // 2026-09-02 'explosiva': entre dark e industrial; harshness contenida (el chirrido no va aquí)
    ambient: { kickTune: 0.6, kickBoom: 0.3, drive: 0.1 },
    reggae: { kickTune: 0.55, kickBoom: 0.5, drive: 0.25 },
    ska: { kickTune: 0.5, kickBoom: 0.45, drive: 0.3 },
    synthwave: { kickTune: 0.48, kickBoom: 0.6, drive: 0.4, saturation: 0.25 },

    // Default
    mixed: { kickTune: 0.5, kickBoom: 0.6, drive: 0.4 }
  };

  // ============================================
  // BAND MIX PRESETS
  // ============================================

  const AUTO_COMPOSER_BAND_MIX_PRESETS = {
    rock: { swing: 0.08, humanize: 0.08, sidechain: 0.34, busDrums: 0.86, busMusic: 0.84, trackVols: { kick: 0.78, snare: 0.72, hihat: 0.55, bass: 0.75, clap: 0.60, instrument: 0.72 } },
    punk: { swing: 0.04, humanize: 0.06, sidechain: 0.28, busDrums: 0.88, busMusic: 0.84, trackVols: { kick: 0.82, snare: 0.76, hihat: 0.58, bass: 0.78, clap: 0.62, instrument: 0.70 } },
    reggae: { swing: 0.18, humanize: 0.14, sidechain: 0.22, busDrums: 0.84, busMusic: 0.86, trackVols: { kick: 0.70, snare: 0.62, hihat: 0.50, bass: 0.80, clap: 0.48, instrument: 0.68 } },
    ska: { swing: 0.14, humanize: 0.12, sidechain: 0.24, busDrums: 0.85, busMusic: 0.85, trackVols: { kick: 0.74, snare: 0.68, hihat: 0.52, bass: 0.76, clap: 0.55, instrument: 0.70 } },
    metal: { swing: 0.02, humanize: 0.04, sidechain: 0.32, busDrums: 0.90, busMusic: 0.82, trackVols: { kick: 0.85, snare: 0.78, hihat: 0.62, bass: 0.82, clap: 0.58, instrument: 0.75 } },
    funkrock: { swing: 0.18, humanize: 0.13, sidechain: 0.25, busDrums: 0.88, busMusic: 0.87, trackVols: { kick: 0.78, snare: 0.72, hihat: 0.58, bass: 0.86, clap: 0.62, instrument: 0.76 } },
    grunge: { swing: 0.06, humanize: 0.10, sidechain: 0.28, busDrums: 0.88, busMusic: 0.82, trackVols: { kick: 0.80, snare: 0.75, hihat: 0.54, bass: 0.78, clap: 0.55, instrument: 0.74 } },
    blues: { swing: 0.22, humanize: 0.16, sidechain: 0.20, busDrums: 0.82, busMusic: 0.88, trackVols: { kick: 0.68, snare: 0.62, hihat: 0.48, bass: 0.72, clap: 0.45, instrument: 0.75 } },
  };

  // ============================================
  // GENRE DRUM PRESETS
  // ============================================

  // OJO AL EDITAR: los valores tienen que existir en DRUM_PRESETS[pista] (ui-config.js).
  // genre-drum-presets.js aplica el kit con `if (DRUM_PRESETS[pista]?.includes(preset))`, así
  // que un nombre inventado NO se aplica y la pista SE QUEDA CON LA DEL GÉNERO ANTERIOR — que
  // es peor que cualquier elección razonable. La auditoría del 2026-08-12 encontró 19 así:
  // diez géneros con clap:"clap" (el nombre de la PISTA escrito como preset), dos con
  // bass:"sawtooth", dos con hihat:"shaker", dos con clap:"anvil" y orchestral con kick,
  // snare y bass inválidos a la vez — así que un pasaje orquestal que entrara después de
  // gabber sonaba con el bombo de gabber. Vigilado por `npm run check:declarado`.
  //
  // Corregidos mirando los PARÁMETROS de DRUM_PRESET_PARAMS, no el nombre: snap (pitch +5,
  // decay 0.2, sin drive) es la palmada seca de flamenco/balkan/gypsyswing; reverb (decay
  // 0.7) es la cola de sala de asiandub y cinematic; layered (pitch +2, drive 0.15) el golpe
  // gordo de hiphop/metal/industrial; noise el ruido sin metal de la sonaja; fm el bajo más
  // brillante, que es lo que pedía "sawtooth". PENDIENTE OÍR.
  //
  // Cuidado aparte: `clang` (clap) y `chains` (hihat) SÍ están en DRUM_PRESETS pero NO tienen
  // entrada en DRUM_PRESET_PARAMS, así que solo cambian la etiqueta y dejan los valores del
  // género anterior. Son válidos para el guardián y arrastran igual.
  const AUTO_COMPOSER_GENRE_DRUM_PRESETS = {
    // === HOUSE & DERIVADOS ===
    // HOUSE DE CLUB (2026-09-08, "suena a txabal con una caja de ritmos"): el kit era 808 entero
    // —bombo blando, caja 808, charles 808 cerrado— que es exactamente el sonido de juguete a
    // negras. El house de discoteca es 909 desde Chicago: bombo con click y cola, charles 909 que
    // ABRE en el contratiempo (ver HIHAT_GENRE_PROFILES), caja-palmada 909 en el 2 y el 4. Deep
    // house con el mismo kit pero la caja 808 más fofa; su bombo lo ablanda kick-character.
    // PALMADA CON COLA (2026-09-09, sonido actual): la palmada de un disco de house lleva cola
    // (reverb corta o capa); "layered" en house, "reverb" en trance/edm. La 909 seca queda en techhouse.
    house: { kick: "909", snare: "clap909", hihat: "909closed", bass: "sub", clap: "layered" },
    deephouse: { kick: "909", snare: "808", hihat: "909closed", bass: "sub", clap: "reverb" },
    techhouse: { kick: "909", snare: "808", hihat: "909closed", bass: "acid", clap: "909", fx: "impact" },

    // === TECHNO & ELECTRÓNICA OSCURA ===
    techno: { kick: "909", snare: "909", hihat: "909closed", bass: "acid", clap: "clang", fx: "impact" },
    hardtechno: { kick: "industrialkick", snare: "industrialsnare", hihat: "metallic", bass: "gatedsynth", clap: "clang", fx: "machinegun", percussion: "anvil" },
    minimal: { kick: "minimal", snare: "rim", hihat: "909closed", bass: "sub", clap: "snap" },
    dark: { kick: "industrialkick", snare: "industrialsnare", hihat: "chains", bass: "industrialbass", clap: "clang", fx: "feedback", factory: "factoryhum" },

    // === TRANCE & PSY ===
    trance: { kick: "909", snare: "909", hihat: "909closed", bass: "sub", clap: "reverb", fx: "riser" },
    // EDM festival: sin entrada caía a 'mixed' (kick 808, SIN fx/riser). Kit mainstage:
    // 909 punchy + clap duro en el backbeat + RISER (la firma del build/drop de EDM).
    edm: { kick: "909", snare: "909", hihat: "909closed", bass: "sub", clap: "reverb", fx: "riser" },
    psytrance: { kick: "909", snare: "909", hihat: "metallic", bass: "acid", clap: "909", fx: "riser", percussion: "clang" },
    goa: { kick: "909", snare: "909", hihat: "909closed", bass: "acid", clap: "909", fx: "riser" },

    // === INDUSTRIAL & DERIVADOS ===
    industrial: { kick: "industrialkick", snare: "industrialsnare", hihat: "chains", bass: "industrialbass", clap: "layered", fx: "distortednoise", percussion: "sheetmetal", factory: "factoryhum" },
    gabber: { kick: "gabber", snare: "industrialsnare", hihat: "metallic", bass: "gatedsynth", clap: "clang", fx: "feedback", percussion: "anvil" },

    // === ACID & BREAKBEAT ===
    acid: { kick: "909", snare: "909", hihat: "909closed", bass: "gatedsynth", clap: "909", fx: "feedback" },
    breakbeat: { kick: "909", snare: "acoustic", hihat: "metallic", bass: "reese", clap: "909", fx: "riser" },
    // BALKANBEATS: kit breakbeat (base electrónica) bajo los metales balcánicos; bass sawtooth (dub) en vez de reese.
    balkanbeats: { kick: "909", snare: "acoustic", hihat: "metallic", bass: "fm", clap: "909", fx: "riser" },
    fusion: { kick: "909", snare: "acoustic", hihat: "metallic", bass: "sub", clap: "909", fx: "riser" },   // 909 + caja real: la firma del electro-funk
    // ASIANDUB: kit jungle/dnb (break picado, reese sub) bajo el oud/guitarra.
    asiandub: { kick: "909", snare: "acoustic", hihat: "metallic", bass: "reese", clap: "reverb", fx: "riser" },
    // JUNGLE: break ACÚSTICO troceado (caja real) + sub — el kit ES el amen, no una TR.
    // kick 909→acoustic (oído 2026-08-25, "máquina de escribir"): el comentario de arriba
    // decía amen y el bombo seguía siendo TR — el clic de la 909 troceado 8 veces por
    // compás era el tecleo. El bombo del break es de parche.
    jungle: { kick: "acoustic", snare: "acoustic", hihat: "metallic", bass: "sub", clap: "909", fx: "riser" },
    // RAGGAMUFFIN: riddim digital ochentero (Casio/808) bajo el toasting.
    raggamuffin: { kick: "808", snare: "acoustic", hihat: "808closed", bass: "sub", clap: "909", fx: "riser" },
    // GYPSYSWING: kit electro-swing (909 + caja acústica con swing) bajo el manouche; bass sawtooth.
    gypsyswing: { kick: "909", snare: "acoustic", hihat: "metallic", bass: "fm", clap: "snap", fx: "swell" },
    flamenco: { kick: "acoustic", snare: "rim", hihat: "metallic", bass: "sub", clap: "snap", fx: "swell" }, // cajón (kick/rim) + palmas (clap)

    // === BASS MUSIC ===
    dubstep: { kick: "808", snare: "industrialsnare", hihat: "808closed", bass: "industrialbass", clap: "reverb", fx: "impact", percussion: "clang" },
    drumandbass: { kick: "industrialkick", snare: "industrialsnare", hihat: "metallic", bass: "reese", clap: "clang", fx: "machinegun" },

    // === HIP-HOP & TRAP ===
    trap: { kick: "808", snare: "808", hihat: "808closed", bass: "sub", clap: "808", fx: "impact" },
    hiphop: { kick: "808", snare: "acoustic", hihat: "808closed", bass: "sub", clap: "layered", fx: "chop" },
    drill: { kick: "808", snare: "808", hihat: "808closed", bass: "industrialbass", clap: "808", fx: "impact" },

    // === ROCK & METAL (kits mas organicos/hibridos para acercarlos a bateria de banda) ===
    rock: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "distorted", clap: "layered" },
    hardrock: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "distorted", clap: "layered", fx: "feedback" },
    punk: { kick: "acoustic", snare: "acoustic", hihat: "909closed", bass: "distorted", clap: "layered", fx: "feedback" },
     // EL METAL TOCABA CON UN KIT DE MÁQUINA (2026-08-31). El usuario, escuchando: "no me
     // suena ni a thrash ni a power metal ni a black metal ni a nada (parafraseado), además la batería y el
     // kick son una pesadilla". Y era literal: metal era el ÚNICO de la familia de bandas
     // con kick `industrial`, charles `metallic` (chapa) y percusión de CADENAS, mientras
     // rock, punk, hardrock y grunge llevan batería acústica. Ningún grupo de metal toca
     // con bombo industrial y cadenas: todos usan batería acústica con doble pedal, caja
     // potente y platos. Era la capa más audible del tema, y estaba en el género equivocado.
     //   La agresividad la ponen el drive de guitarra (78, el más alto del catálogo) y el
     // chug, no un kit de fábrica. Se conserva `fx: feedback` porque el acople SÍ es del
     // idioma; la percusión de cadenas se va.
     metal: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "distorted", clap: "layered", fx: "feedback", tom: "acoustic" },
    grunge: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "distorted", clap: "layered", fx: "feedback" },
    hardcore: { kick: "gabber", snare: "industrialsnare", hihat: "metallic", bass: "gatedsynth", clap: "clang", fx: "distortednoise" },

    // === OTROS (bandas live mas secas y organicas) ===
    lofi: { kick: "808", snare: "rim", hihat: "808closed", bass: "sub", clap: "snap" },
    // chillout: downtempo suave, a medio camino entre lofi y ambient (sus alias vivos ya
    // lo tratan así). Sin fila caía a `mixed` (caja 909 dura) — justo lo contrario del
    // género. Kick 808 blando, rim discreto, clap de sala en vez de palmada seca.
    chillout: { kick: "808", snare: "rim", hihat: "808closed", bass: "sub", clap: "reverb" },
    ambient: { kick: "minimal", snare: "rim", hihat: "808closed", bass: "sub", clap: "reverb", factory: "steampipe" },
    reggae: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "reverb" },
    ska: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "snap" }, // rim como reggae (AUDIT-SONORA: rimshot, no caja full)
    funk: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "sub", clap: "909" },
    // DISCO (2026-10-29): batería de banda de estudio de los 70 — bombo de parche, caja seca y charles de verdad, que
    // abre en el contratiempo. La palmada es de manos (las de Salsoul). Eurodisco y cósmica cambian a máquina por cara.
    disco: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "sub", clap: "snap" },
    pop: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "sub", clap: "snap" },
    funkrock: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "sub", clap: "909" },
    blues: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "reverb" },
    // Jazz FALTABA → caía al kit "mixed" (808/909 = caja de ritmos electrónica) y por eso
    // "la percusión no parece jazz". Kit acústico con snare a rim (escobilla/cross-stick)
    // y hihat acústico tipo ride, igual que blues.
    jazz: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "reverb" },
    synthwave: { kick: "808", snare: "808", hihat: "808closed", bass: "gatedsynth", clap: "909", fx: "riser" },

    // === GÉNEROS AÑADIDOS (adiciones puras) ===
    // funk (sin preset propio) → salsa / latin / soul: kit acústico/percusivo cálido
    salsa: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "snap" },
    latin: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "snap", cowbell: "wood", tom: "high", conga: "deep", bongo: "slap" },
    soul: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "sub", clap: "909" },
    // COUNTRY Y GOSPEL SIN FILA (2026-10-30, auditoría de caras tanda A): caían en `mixed` —bombo 808, caja y palmada 909— en
    // todas sus canciones. Suenan con la batería real (no están en SYNTH_DRUM_GENRES), pero esta fila es lo que suena mientras
    // las muestras no han cargado y lo que el kit elige pieza a pieza: una banda de madera, no una caja de ritmos.
    country: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "sub", clap: "snap" },
    gospel: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "sub", clap: "reverb" },
    // jazz → bossanova: igual que jazz (acústico, escobillas)
    bossanova: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "reverb" },
    // arabic (sin preset propio) → indian: percusión orgánica con rim/reverb
    indian: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "reverb" },
    nativeamerican: { kick: "acoustic", snare: "rim", hihat: "noise", bass: "sub", clap: "reverb" },
    // ambient → classical / orchestral / newage: muy etéreo, mínimo
    // classical (oído 2026-07-10 "se cuela un sample electrónico"): el kit era
    // electrónico/industrial (kick minimal, hihat 808closed, factory steampipe) en
    // una ORQUESTA. Kit acústico de cámara (el de jazz, que suena limpio); fuera el
    // 808 y el steampipe. (No hay preset de timbal en el motor de kit; lo acústico
    // es lo más neutro posible para una percusión que casi no suena en classical.)
    classical: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "reverb" },
    orchestral: { kick: "acoustic", snare: "acoustic", hihat: "acoustic", bass: "sub", clap: "reverb", factory: "steampipe" },
    newage: { kick: "minimal", snare: "rim", hihat: "808closed", bass: "sub", clap: "reverb", factory: "steampipe" },
    ingravidez: { kick: "minimal", snare: "rim", hihat: "808closed", bass: "sub", clap: "reverb", factory: "steampipe" },
    // ÓRBITA (2026-09-03, "una percusión más machacona estilo house/industrial/synthwave/
    // EDM/hardtechno"): el patrón de órbita ya era de club (4/4, hats de máquina, palmada
    // en 2 y 4) pero el KIT era el de ingravidez — kick minimal, caja de rim, palmada con
    // reverb — porque el lector buscaba por el género vivo. Kit de nave-discoteca: bombo
    // industrial (pegada + boom), caja 909, hats 909 cerrados, palmada gorda. Fila virtual:
    // el lector la resuelve con claveGeneroVirtual. Probar otros: ORBITA_KIT='house'|
    // 'techno'|'hardtechno'|'industrial'|'synthwave'|'edm' (filas de esta tabla).
    orbita: { kick: "industrialkick", snare: "909", hihat: "909closed", bass: "sub", clap: "layered", fx: "riser" },
    // palimpsesto: pulso mínimo SIN caja protagonista — hay compás (la ley del corpus lo
    // necesita para operar) pero nunca se afirma. El rim es el tic de un reloj lejano.
    palimpsesto: { kick: "minimal", snare: "rim", hihat: "808closed", bass: "sub", clap: "reverb" },
    // PALIMPSESTO HARD (2026-11-19, «que sea realmente hard»): el modo duro sonaba con el kit de arriba —bombo minimal,
    // caja de aro, palmada con reverb— porque no tenía fila (el lector la resuelve con claveGeneroVirtual). El de la nave
    // de los duros: bombo industrial, caja industrial, charles metálico, el golpe de metal en el 2 y el 4.
    'palimpsesto-hard': { kick: "industrialkick", snare: "industrialsnare", hihat: "metallic", bass: "sub", clap: "clang", percussion: "anvil" },
    // cinematic (pasada 2026-07-10): era el kit de dark COPIADO ("industrial
    // atmosférico") — el zumbido de fábrica y las cadenas sonaban CONSTANTES bajo
    // la orquesta (la contaminación que sospechaba la auditoría). Término medio de
    // tráiler: kick grande procesado SÍ (idiomático), caja orgánica, sub profundo,
    // riser para los builds — y fuera el drone de fábrica.
    cinematic: { kick: "industrialkick", snare: "acoustic", hihat: "metallic", bass: "sub", clap: "reverb", fx: "riser" },
    // afrobeats (sin preset propio) → world: kit acústico/percusivo
    world: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "snap" },
    // ── SIN PRESET CAÍAN A `mixed`, QUE ES kick 808 + caja 909 + charles 808 ──
    // Es decir: una caja de ritmos electrónica tocando música árabe, celta y medieval.
    // De los 56 géneros con preset estos cuatro eran los únicos que faltaban, y son justo
    // de los que más se ha dicho que "no suenan a su género". Se les da el mismo kit
    // acústico que ya usan sus hermanos (world, indian, nativeamerican).
    //
    // arabic: el "snare" hace de tak del riq —seco, de aro— y el charles de sagat, los
    // crótalos metálicos de dedo; de ahí rim + metallic y no acoustic.
    arabic: { kick: "acoustic", snare: "rim", hihat: "metallic", bass: "sub", clap: "snap" },
    // celtic: bodhrán (marco grave, golpe de mano) y nada de metal — en una sesión
    // irlandesa no hay charles; lo más cercano es el propio parche.
    celtic: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "snap" },
    // Cantautor: cajón y palmas, nada de metal ni electrónica. La percusión ACOMPAÑA
    // a la guitarra desde atrás (sus channelVols están muy bajos en el perfil de tono).
    acustico: { kick: "acoustic", snare: "rim", hihat: "acoustic", bass: "sub", clap: "snap" },
    // medieval: nakers y tambor de marco, parche tenso y SIN bordón (el bordón es
    // posterior); el metal que hay son campanillas, no platos.
    medieval: { kick: "acoustic", snare: "rim", hihat: "metallic", bass: "sub", clap: "snap" },
    // balkan: tapan (bombo grave de banda) + caja de fanfarria + platos. Su hermano
    // balkanbeats lleva 909 a propósito, porque ese SÍ es el cruce con electrónica.
    balkan: { kick: "acoustic", snare: "acoustic", hihat: "metallic", bass: "sub", clap: "snap" },
    afrobeats: { kick: "808", snare: "acoustic", hihat: "808closed", clap: "909", bass: "sub", percussion: "conga" },

    // === DEFAULT ===
    mixed: { kick: "808", snare: "909", hihat: "808closed", bass: "sub", clap: "909" },
  };

  // ============================================
  // VELOCITY PROFILES
  // ============================================

  const AUTO_COMPOSER_VELOCITY_PROFILES = {
    industrial: { curve: "hard", sensitivity: 0.85 },
    house: { curve: "linear", sensitivity: 0.7 },
    techno: { curve: "linear", sensitivity: 0.75 },
    trance: { curve: "soft", sensitivity: 0.65 },
    goa: { curve: "linear", sensitivity: 0.7 },
    drumandbass: { curve: "hard", sensitivity: 0.9 },
    trap: { curve: "hard", sensitivity: 0.8 },
    dubstep: { curve: "hard", sensitivity: 0.85 },
    lofi: { curve: "soft", sensitivity: 0.5 },
    ambient: { curve: "soft", sensitivity: 0.4 },
    rock: { curve: "linear", sensitivity: 0.75 },
    punk: { curve: "hard", sensitivity: 0.9 },
    reggae: { curve: "soft", sensitivity: 0.6 },
    ska: { curve: "linear", sensitivity: 0.7 },
    metal: { curve: "hard", sensitivity: 0.95 },
    funkrock: { curve: "linear", sensitivity: 0.8 },
    grunge: { curve: "hard", sensitivity: 0.85 },
    blues: { curve: "soft", sensitivity: 0.65 },
    dark: { curve: "linear", sensitivity: 0.7 },
    mixed: { curve: "linear", sensitivity: 0.7 }
  };

  // ============================================
  // SONG PROFILES
  // ============================================

  const AUTO_COMPOSER_SONG_PROFILES = {
    industrial: { volume: 0.6, eqLow: 2, eqMid: -1, eqHigh: 1, playbackRate: 1.0 },
    house: { volume: 0.7, eqLow: 1, eqMid: 0, eqHigh: 1, playbackRate: 1.0 },
    techno: { volume: 0.65, eqLow: 2, eqMid: -1, eqHigh: 0, playbackRate: 1.0 },
    // eqLow 0→1 (algo de cuerpo de graves, en linea con house/goa; antes trance era el
    // unico electronico sin low → mezcla delgada) y eqHigh 2→1 (menos brillo acustico).
    // Solo afecta la EQ del canal de cancion (sliders songEq*), NO el master global.
    trance: { volume: 0.75, eqLow: 1, eqMid: 1, eqHigh: 1, playbackRate: 1.0 },
    goa: { volume: 0.7, eqLow: 1, eqMid: 1, eqHigh: 2, playbackRate: 1.0 },
    drumandbass: { volume: 0.55, eqLow: 3, eqMid: -2, eqHigh: 1, playbackRate: 1.0 },
    trap: { volume: 0.65, eqLow: 4, eqMid: -1, eqHigh: 1, playbackRate: 1.0 },
    dubstep: { volume: 0.6, eqLow: 4, eqMid: -2, eqHigh: 0, playbackRate: 1.0 },
    lofi: { volume: 0.8, eqLow: -1, eqMid: 1, eqHigh: -2, playbackRate: 0.95 },
    ambient: { volume: 0.85, eqLow: -2, eqMid: 0, eqHigh: 0, playbackRate: 0.98 },
    rock: { volume: 0.7, eqLow: 1, eqMid: 1, eqHigh: 1, playbackRate: 1.0 },
    punk: { volume: 0.6, eqLow: 0, eqMid: 2, eqHigh: 2, playbackRate: 1.02 },
    reggae: { volume: 0.85, eqLow: 2, eqMid: 0.5, eqHigh: 0.5, playbackRate: 1.0 },
    ska: { volume: 0.7, eqLow: 1, eqMid: 1, eqHigh: 1, playbackRate: 1.0 },
    metal: { volume: 0.6, eqLow: 2, eqMid: 2, eqHigh: 1, playbackRate: 1.0 },
    funkrock: { volume: 0.68, eqLow: 2, eqMid: 1, eqHigh: 1, playbackRate: 1.0 },
    grunge: { volume: 0.62, eqLow: 1, eqMid: 2, eqHigh: 0, playbackRate: 1.0 },
    blues: { volume: 0.72, eqLow: 1, eqMid: 1, eqHigh: 0, playbackRate: 0.98 },
    dark: { volume: 0.65, eqLow: 1, eqMid: -1, eqHigh: -1, playbackRate: 0.98 },
    mixed: { volume: 0.7, eqLow: 0, eqMid: 0, eqHigh: 0, playbackRate: 1.0 }
  };

  // ============================================
  // EVOLVE PROFILES
  // ============================================

  // Evolve profiles: evolveBars = cada cuantas barras el sistema evoluciona
  // patrones. evolveChance = probabilidad de mutacion en esa barra.
  // Electronicos: mas frecuente (cada 4-8 bars con chance alta) para que la
  // cancion respire. Antes: techno/house tenian 16 bars con 0.15 → sensacion
  // de loop plano. Ahora cada 4 bars con chance 0.35-0.45.
  const AUTO_COMPOSER_EVOLVE_PROFILES = {
    industrial: { evolveBars: 4, evolveChance: 0.40 },
    hardtechno:  { evolveBars: 4, evolveChance: 0.42 },
    gabber:      { evolveBars: 4, evolveChance: 0.45 },
    hardcore:    { evolveBars: 4, evolveChance: 0.45 },
    house:       { evolveBars: 8, evolveChance: 0.32 },
    deephouse:   { evolveBars: 8, evolveChance: 0.28 },
    techhouse:   { evolveBars: 4, evolveChance: 0.38 },
    techno:      { evolveBars: 4, evolveChance: 0.40 },
    minimal:     { evolveBars: 8, evolveChance: 0.25 },
    acid:        { evolveBars: 4, evolveChance: 0.45 },
    trance:      { evolveBars: 8, evolveChance: 0.30 },
    psytrance:   { evolveBars: 4, evolveChance: 0.42 },
    goa:         { evolveBars: 8, evolveChance: 0.35 },
    breakbeat:   { evolveBars: 6, evolveChance: 0.45 },
    drumandbass: { evolveBars: 4, evolveChance: 0.45 },
    dubstep:     { evolveBars: 8, evolveChance: 0.35 },
    trap:        { evolveBars: 8, evolveChance: 0.28 },
    lofi:        { evolveBars: 16, evolveChance: 0.15 },
    ambient:     { evolveBars: 32, evolveChance: 0.10 },
    newage:      { evolveBars: 32, evolveChance: 0.08 },
    ingravidez:  { evolveBars: 24, evolveChance: 0.14 },
    rock:        { evolveBars: 8, evolveChance: 0.22 },
    punk:        { evolveBars: 4, evolveChance: 0.35 },
    reggae:      { evolveBars: 16, evolveChance: 0.15 },
    ska:         { evolveBars: 8, evolveChance: 0.25 },
    dark:        { evolveBars: 8, evolveChance: 0.28 },
    mixed:       { evolveBars: 8, evolveChance: 0.25 }
  };

  // ============================================
  // MASTER EQ PRESETS
  // ============================================

  const AUTO_COMPOSER_MASTER_EQ_PRESETS = {
    industrial: { presets: ["punch", "flat"], eqLow: 2, eqMid: -1, eqHigh: 1 },
    house: { presets: ["warm", "air"], eqLow: 1, eqMid: 0, eqHigh: 2 },
    techno: { presets: ["punch", "flat"], eqLow: 2, eqMid: -1, eqHigh: 0 },
    trance: { presets: ["air", "warm"], eqLow: 0, eqMid: 1, eqHigh: 3 },
    goa: { presets: ["air", "punch"], eqLow: 1, eqMid: 1, eqHigh: 3 },
    drumandbass: { presets: ["punch", "flat"], eqLow: 3, eqMid: -2, eqHigh: 1 },
    trap: { presets: ["punch", "warm"], eqLow: 4, eqMid: -1, eqHigh: 1 },
    dubstep: { presets: ["punch", "flat"], eqLow: 5, eqMid: -2, eqHigh: 0 },
    lofi: { presets: ["warm", "air"], eqLow: -1, eqMid: 1, eqHigh: -2 },
    ambient: { presets: ["air", "warm"], eqLow: -2, eqMid: 0, eqHigh: 1 },
    rock: { presets: ["punch", "warm"], eqLow: 1, eqMid: 1, eqHigh: 1 },
    punk: { presets: ["punch", "flat"], eqLow: 0, eqMid: 2, eqHigh: 2 },
    reggae: { presets: ["warm", "air"], eqLow: 3, eqMid: 0, eqHigh: -1 },
    ska: { presets: ["warm", "punch"], eqLow: 1, eqMid: 1, eqHigh: 2 },
    salsa: { presets: ["warm", "air"], eqLow: 2.2, eqMid: 1.8, eqHigh: 1.4 },
    dark: { presets: ["flat", "warm"], eqLow: 1, eqMid: -1, eqHigh: -1 },
    mixed: { presets: ["flat", "warm"], eqLow: 0, eqMid: 0, eqHigh: 0 }
  };

  // ============================================
  // MACRO PROFILES
  // ============================================

  const AUTO_COMPOSER_MACRO_PROFILES = {
    industrial: { morphRange: [0.3, 0.8], morphSpeed: 0.15, quantize: true },
    house: { morphRange: [0.4, 0.7], morphSpeed: 0.1, quantize: true },
    techno: { morphRange: [0.2, 0.9], morphSpeed: 0.18, quantize: false },
    trance: { morphRange: [0.3, 0.85], morphSpeed: 0.08, quantize: true },
    goa: { morphRange: [0.2, 0.95], morphSpeed: 0.12, quantize: false },
    drumandbass: { morphRange: [0.4, 0.9], morphSpeed: 0.2, quantize: false },
    trap: { morphRange: [0.3, 0.75], morphSpeed: 0.12, quantize: true },
    dubstep: { morphRange: [0.25, 0.85], morphSpeed: 0.15, quantize: false },
    lofi: { morphRange: [0.35, 0.6], morphSpeed: 0.05, quantize: true },
    ambient: { morphRange: [0.3, 0.55], morphSpeed: 0.03, quantize: true },
    rock: { morphRange: [0.4, 0.7], morphSpeed: 0.1, quantize: true },
    punk: { morphRange: [0.5, 0.9], morphSpeed: 0.2, quantize: false },
    reggae: { morphRange: [0.4, 0.65], morphSpeed: 0.06, quantize: true },
    ska: { morphRange: [0.45, 0.75], morphSpeed: 0.1, quantize: true },
    dark: { morphRange: [0.25, 0.7], morphSpeed: 0.08, quantize: true },
    mixed: { morphRange: [0.35, 0.75], morphSpeed: 0.1, quantize: true }
  };

  // ============================================
  // VOICE PROFILES
  // ============================================

  const AUTO_COMPOSER_VOICE_PROFILES = {
    industrial: { modes: ["mono", "legato"], monoChance: 0.6 },
    house: { modes: ["poly", "mono"], monoChance: 0.3 },
    techno: { modes: ["mono", "poly"], monoChance: 0.5 },
    trance: { modes: ["poly", "legato"], monoChance: 0.2 },
    goa: { modes: ["poly", "legato"], monoChance: 0.25 },
    drumandbass: { modes: ["mono", "legato"], monoChance: 0.7 },
    trap: { modes: ["mono", "poly"], monoChance: 0.5 },
    dubstep: { modes: ["mono", "legato"], monoChance: 0.6 },
    lofi: { modes: ["poly"], monoChance: 0.1 },
    ambient: { modes: ["poly"], monoChance: 0.05 },
    rock: { modes: ["poly", "mono"], monoChance: 0.35 },
    punk: { modes: ["mono", "legato"], monoChance: 0.65 },
    reggae: { modes: ["poly"], monoChance: 0.15 },
    ska: { modes: ["poly"], monoChance: 0.2 },
    dark: { modes: ["mono", "legato", "poly"], monoChance: 0.4 },
    mixed: { modes: ["poly", "mono"], monoChance: 0.35 }
  };

  // ============================================
  // SCENE PROFILES
  // ============================================

  const AUTO_COMPOSER_SCENE_PROFILES = {
    industrial: { transitionMs: 800, scenes: ["soundDesign", "studioFocus"] },
    house: { transitionMs: 1200, scenes: ["smooth", "minimal"] },
    techno: { transitionMs: 600, scenes: ["minimal", "studioFocus"] },
    trance: { transitionMs: 2000, scenes: ["smooth", "soundDesign"] },
    goa: { transitionMs: 1500, scenes: ["soundDesign", "smooth"] },
    drumandbass: { transitionMs: 400, scenes: ["studioFocus", "minimal"] },
    trap: { transitionMs: 1000, scenes: ["smooth", "minimal"] },
    dubstep: { transitionMs: 800, scenes: ["soundDesign", "studioFocus"] },
    lofi: { transitionMs: 2500, scenes: ["smooth"] },
    ambient: { transitionMs: 4000, scenes: ["smooth", "minimal"] },
    rock: { transitionMs: 1000, scenes: ["studioFocus", "smooth"] },
    punk: { transitionMs: 300, scenes: ["studioFocus", "minimal"] },
    reggae: { transitionMs: 1800, scenes: ["smooth"] },
    ska: { transitionMs: 1200, scenes: ["smooth", "studioFocus"] },
    dark: { transitionMs: 2000, scenes: ["soundDesign", "minimal"] },
    mixed: { transitionMs: 1200, scenes: ["smooth", "studioFocus"] }
  };

  // ============================================
  // CUE PROFILES
  // ============================================

  const AUTO_COMPOSER_CUE_PROFILES = {
    industrial: { volume: 0.7, mode: "mix" },
    house: { volume: 0.75, mode: "cue" },
    techno: { volume: 0.7, mode: "mix" },
    trance: { volume: 0.8, mode: "cue" },
    goa: { volume: 0.75, mode: "cue" },
    drumandbass: { volume: 0.65, mode: "mix" },
    trap: { volume: 0.7, mode: "cue" },
    dubstep: { volume: 0.65, mode: "mix" },
    lofi: { volume: 0.85, mode: "cue" },
    ambient: { volume: 0.9, mode: "cue" },
    rock: { volume: 0.7, mode: "mix" },
    punk: { volume: 0.6, mode: "mix" },
    reggae: { volume: 0.8, mode: "cue" },
    ska: { volume: 0.75, mode: "cue" },
    dark: { volume: 0.7, mode: "mix" },
    mixed: { volume: 0.75, mode: "cue" }
  };

  // ============================================
  // FUNCIONES DE ACCESO
  // ============================================

  function getVisualizerProfile(genre) {
    return AUTO_COMPOSER_VISUALIZER_PROFILES[genre] || AUTO_COMPOSER_VISUALIZER_PROFILES.mixed;
  }

  function getSonifyProfile(genre) {
    return AUTO_COMPOSER_SONIFY_PROFILES[genre] || AUTO_COMPOSER_SONIFY_PROFILES.mixed;
  }

  function getThereminProfile(genre) {
    return AUTO_COMPOSER_THEREMIN_PROFILES[genre] || AUTO_COMPOSER_THEREMIN_PROFILES.mixed;
  }

  function getSawbladeProfile(genre) {
    return AUTO_COMPOSER_SAWBLADE_PROFILES[genre] || AUTO_COMPOSER_SAWBLADE_PROFILES.mixed;
  }

  function getReturnProfile(genre) {
    return AUTO_COMPOSER_RETURN_PROFILES[genre] || AUTO_COMPOSER_RETURN_PROFILES.mixed;
  }

  function getReactorProfile(genre) {
    return AUTO_COMPOSER_REACTOR_PROFILES[genre] || AUTO_COMPOSER_REACTOR_PROFILES.mixed;
  }

  function getArpProfile(genre) {
    return AUTO_COMPOSER_ARP_PROFILES[genre] || AUTO_COMPOSER_ARP_PROFILES.mixed;
  }

  function getMasterFxProfile(genre) {
    return AUTO_COMPOSER_MASTER_FX_PROFILES[genre] || AUTO_COMPOSER_MASTER_FX_PROFILES.mixed;
  }

  function getDrumsProfile(genre) {
    return AUTO_COMPOSER_DRUMS_PROFILES[genre] || AUTO_COMPOSER_DRUMS_PROFILES.mixed;
  }

  function getBandMixPreset(genre) {
    return AUTO_COMPOSER_BAND_MIX_PRESETS[genre] || null;
  }

  function getGenreDrumPreset(genre) {
    return AUTO_COMPOSER_GENRE_DRUM_PRESETS[genre] || AUTO_COMPOSER_GENRE_DRUM_PRESETS.mixed;
  }

  function getVelocityProfile(genre) {
    return AUTO_COMPOSER_VELOCITY_PROFILES[genre] || AUTO_COMPOSER_VELOCITY_PROFILES.mixed;
  }

  function getSongProfile(genre) {
    return AUTO_COMPOSER_SONG_PROFILES[genre] || AUTO_COMPOSER_SONG_PROFILES.mixed;
  }

  function getEvolveProfile(genre) {
    return AUTO_COMPOSER_EVOLVE_PROFILES[genre] || AUTO_COMPOSER_EVOLVE_PROFILES.mixed;
  }

  function getMasterEqPreset(genre) {
    return AUTO_COMPOSER_MASTER_EQ_PRESETS[genre] || AUTO_COMPOSER_MASTER_EQ_PRESETS.mixed;
  }

  function getMacroProfile(genre) {
    return AUTO_COMPOSER_MACRO_PROFILES[genre] || AUTO_COMPOSER_MACRO_PROFILES.mixed;
  }

  function getVoiceProfile(genre) {
    return AUTO_COMPOSER_VOICE_PROFILES[genre] || AUTO_COMPOSER_VOICE_PROFILES.mixed;
  }

  function getSceneProfile(genre) {
    return AUTO_COMPOSER_SCENE_PROFILES[genre] || AUTO_COMPOSER_SCENE_PROFILES.mixed;
  }

  function getCueProfile(genre) {
    return AUTO_COMPOSER_CUE_PROFILES[genre] || AUTO_COMPOSER_CUE_PROFILES.mixed;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const AutoComposerExtras = {
    // Constantes
    AUTO_COMPOSER_VISUALIZER_PROFILES,
    AUTO_COMPOSER_SONIFY_PROFILES,
    AUTO_COMPOSER_THEREMIN_PROFILES,
    AUTO_COMPOSER_SAWBLADE_PROFILES,
    AUTO_COMPOSER_RETURN_PROFILES,
    AUTO_COMPOSER_REACTOR_PROFILES,
    AUTO_COMPOSER_ARP_PROFILES,
    AUTO_COMPOSER_MASTER_FX_PROFILES,
    AUTO_COMPOSER_DRUMS_PROFILES,
    AUTO_COMPOSER_BAND_MIX_PRESETS,
    AUTO_COMPOSER_GENRE_DRUM_PRESETS,
    AUTO_COMPOSER_VELOCITY_PROFILES,
    AUTO_COMPOSER_SONG_PROFILES,
    AUTO_COMPOSER_EVOLVE_PROFILES,
    AUTO_COMPOSER_MASTER_EQ_PRESETS,
    AUTO_COMPOSER_MACRO_PROFILES,
    AUTO_COMPOSER_VOICE_PROFILES,
    AUTO_COMPOSER_SCENE_PROFILES,
    AUTO_COMPOSER_CUE_PROFILES,

    // Funciones de acceso
    getVisualizerProfile,
    getSonifyProfile,
    getThereminProfile,
    getSawbladeProfile,
    getReturnProfile,
    getReactorProfile,
    getArpProfile,
    getMasterFxProfile,
    getDrumsProfile,
    getBandMixPreset,
    getGenreDrumPreset,
    getVelocityProfile,
    getSongProfile,
    getEvolveProfile,
    getMasterEqPreset,
    getMacroProfile,
    getVoiceProfile,
    getSceneProfile,
    getCueProfile,
  };

  // Exportar al objeto global
  window.AutoComposerExtras = AutoComposerExtras;

  // Exportar constantes individualmente para compatibilidad
  window.AUTO_COMPOSER_VISUALIZER_PROFILES = AUTO_COMPOSER_VISUALIZER_PROFILES;
  window.AUTO_COMPOSER_SONIFY_PROFILES = AUTO_COMPOSER_SONIFY_PROFILES;
  window.AUTO_COMPOSER_THEREMIN_PROFILES = AUTO_COMPOSER_THEREMIN_PROFILES;
  window.AUTO_COMPOSER_SAWBLADE_PROFILES = AUTO_COMPOSER_SAWBLADE_PROFILES;
  window.AUTO_COMPOSER_RETURN_PROFILES = AUTO_COMPOSER_RETURN_PROFILES;
  window.AUTO_COMPOSER_REACTOR_PROFILES = AUTO_COMPOSER_REACTOR_PROFILES;
  window.AUTO_COMPOSER_ARP_PROFILES = AUTO_COMPOSER_ARP_PROFILES;
  window.AUTO_COMPOSER_MASTER_FX_PROFILES = AUTO_COMPOSER_MASTER_FX_PROFILES;
  window.AUTO_COMPOSER_DRUMS_PROFILES = AUTO_COMPOSER_DRUMS_PROFILES;
  window.AUTO_COMPOSER_BAND_MIX_PRESETS = AUTO_COMPOSER_BAND_MIX_PRESETS;
  window.AUTO_COMPOSER_GENRE_DRUM_PRESETS = AUTO_COMPOSER_GENRE_DRUM_PRESETS;
  window.AUTO_COMPOSER_VELOCITY_PROFILES = AUTO_COMPOSER_VELOCITY_PROFILES;
  window.AUTO_COMPOSER_SONG_PROFILES = AUTO_COMPOSER_SONG_PROFILES;
  window.AUTO_COMPOSER_EVOLVE_PROFILES = AUTO_COMPOSER_EVOLVE_PROFILES;
  window.AUTO_COMPOSER_MASTER_EQ_PRESETS = AUTO_COMPOSER_MASTER_EQ_PRESETS;
  window.AUTO_COMPOSER_MACRO_PROFILES = AUTO_COMPOSER_MACRO_PROFILES;
  window.AUTO_COMPOSER_VOICE_PROFILES = AUTO_COMPOSER_VOICE_PROFILES;
  window.AUTO_COMPOSER_SCENE_PROFILES = AUTO_COMPOSER_SCENE_PROFILES;
  window.AUTO_COMPOSER_CUE_PROFILES = AUTO_COMPOSER_CUE_PROFILES;

  // Soporte CommonJS
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AutoComposerExtras;
  }

  console.log('[AutoComposerExtras] Módulo cargado - 19 perfiles');

})();

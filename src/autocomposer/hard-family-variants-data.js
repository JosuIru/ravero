/**
 * LAS VARIANTES DE LA FAMILIA DURA — mudadas aquí el 2026-09-20
 * ===========================================================
 * Las tablas de sub-estilo por canción de hardtechno, industrial, gabber y hardcore
 * (cuatro arrays + el mapa género → tabla) vivían dentro de reroll-song-variation.js,
 * donde empujaban el archivo por encima de su tope. La lógica que las consume
 * (pickHardtechnoVariant, applyHardtechnoVariantRumble, clearHardtechnoVariantFlags)
 * se queda allí y lee el mapa por `window.HARD_FAMILY_VARIANTS`.
 *
 * Se carga ANTES que reroll-song-variation.js (ver scripts/script-manifest.json).
 */
(function() {
  'use strict';

  // ──────────────────────────────────────────────────────────────────────────
  // VARIANTES DE HARD TECHNO (por SUB-ESTILO, una por canción). FASE 2.
  // El género hardtechno sonaba siempre igual canción a canción (mismo rumble,
  // mismo kick, misma densidad melódica). Cada canción elige ahora una VARIANTE
  // que mueve A LA VEZ: el rumble (window.RUMBLE_* en caliente), la franja de
  // tempo (fracciones sobre el rango 145-170 del género), la densidad melódica
  // efectiva (consumida por apply-melody-enhancement), la paleta de lead, el kick
  // (vía state.autoComposerSongVariant que ya leía kick-character) y las texturas
  // industriales (flags window.INDUSTRIAL_*_ENABLED). Se INTEGRA en el mecanismo
  // de recetas existente (pickSongRecipe): la variante se fusiona en
  // state.autoComposerSongRecipe → todos los consumidores ya la honran.
  //
  // Parámetros por variante:
  //   bpm: [f0,f1]        → franja DENTRO del rango de tempo del género (0-1)
  //   energy/intensity    → multiplicadores sobre la curva macro (como las recetas)
  //   melodyDensity       → densidad melódica efectiva (override del perfil de género)
  //   leadPalette         → paleta de timbres de lead para esta variante
  //   rumble              → overrides en caliente de window.RUMBLE_* (DRIVE/PUNCH/
  //                         TONE_HZ/SIDECHAIN_AMOUNT son en caliente; LENGTH_SEC solo
  //                         se aplica si la cadena aún no se construyó — ver reporte)
  //   kickVariant         → índice 0-3 que kick-character.js ya consume por canción
  //   texture/metal/bed   → activan/desactivan las capas industriales
  //
  // Mapeo tempo (rango hardtechno 145-170, span 25):
  //   155-160 ≈ [0.40,0.60] · 148-152 ≈ [0.12,0.28] · 145-150 ≈ [0.00,0.20]
  //   150-155 ≈ [0.20,0.40] · 145-150 ≈ [0.00,0.20]
  //
  // Flag: window.HARDTECHNO_VARIANTS (default ON). Off → sin sub-estilo forzado.
  // Los nombres describen el sub-estilo (2026-11-10): antes eran nombres de artistas, que aquí son solo referencia de
  // escucha y no van en el código. Nadie los lee por valor: solo salen en la traza y en el historial de la sesión.
  // CADA VARIANTE CON SUS CARAS Y SIN TEMPO (2026-11-12, el usuario: «hard techno me gusta, pero los timbres me suenan
  // todos parecidos»). Igual que hardcore el 10-29: estas variantes son de antes de las caras, caían sobre cualquiera
  // (acid-crudo sobre hipnótico) y le imponían su franja de tempo — todas las caras a ~153 BPM, hard-groove sin su
  // 135-148 —. Ahora el tempo es de la cara y cada variante solo suena sobre las caras de su sub-estilo.
  const HARDTECHNO_VARIANTS = [
    {
      // Casi gabber: kick MUY distorsionado, rumble corto/agresivo,
      // tempo alto, densidad baja, lead ácido/distorsionado.
      name: 'casi-gabber', caras: ['schranz', 'mainstage', 'acid-hard'],
      energy: 1.15, intensity: 1.18, melodyDensity: 0.22,
      leadPalette: ['distorted', 'electro-arp', 'industrial-stab'],
      rumble: { drive: 0.85, punch: 0.65, toneHz: 150, sidechain: 0.85, lengthSec: 1.2 },
      kickVariant: 1, texture: true, metal: true, bed: true,
    },
    {
      // Hipnótico con AIRE: kick punchy con espacio, rumble con cola,
      // tempo medio, atmósfera oscura, densidad baja-media.
      name: 'hipnotico-con-aire', caras: ['hipnotico'],
      energy: 0.95, intensity: 0.98, melodyDensity: 0.30,
      leadPalette: ['industrial-stab', 'acid', 'electro-arp'],
      rumble: { drive: 0.5, punch: 0.45, toneHz: 220, sidechain: 0.6, lengthSec: 3.2 },
      kickVariant: 2, texture: false, metal: false, bed: true,
    },
    {
      // Melódico/darkwave: MÁS melódico, lead emotivo (supersaw/pad),
      // tempo medio-bajo, rumble medio.
      name: 'melodico-oscuro', caras: ['mainstage', 'hipnotico'],
      energy: 1.00, intensity: 1.00, melodyDensity: 0.42,
      leadPalette: ['supersaw', 'distorted', 'acid'],
      rumble: { drive: 0.5, punch: 0.5, toneHz: 240, sidechain: 0.6, lengthSec: 2.8 },
      kickVariant: 0, texture: false, metal: false, bed: true,
    },
    {
      // Acid crudo: lead 303, densidad mínima, mucha distorsión,
      // hipnótico/repetitivo.
      name: 'acid-crudo', caras: ['acid-hard'],
      energy: 1.08, intensity: 1.10, melodyDensity: 0.20,
      leadPalette: ['acid', 'electro-arp', 'distorted'],
      rumble: { drive: 0.7, punch: 0.6, toneHz: 180, sidechain: 0.8, lengthSec: 2.0 },
      kickVariant: 1, texture: true, metal: false, bed: true,
    },
    {
      // Groovy/bouncy: menos rumble/ruido, bajo rebotando, swing en
      // el groove (hihat por canción ya rota; el swing del kick NO es knob — ver reporte).
      name: 'rebote', caras: ['hard-groove'],
      energy: 1.02, intensity: 1.00, melodyDensity: 0.34,
      leadPalette: ['electro-arp', 'distorted', 'acid'],
      rumble: { drive: 0.35, punch: 0.5, toneHz: 260, sidechain: 0.55, lengthSec: 1.6 },
      kickVariant: 2, texture: false, metal: false, bed: false,
    },
    {
      // Techno industrial británico — fabril: texturas de ruido y perc metálica ON,
      // reverbs largas, ambiente, densidad baja.
      name: 'fabril', caras: ['industrial-hard', 'schranz'],
      energy: 1.05, intensity: 1.08, melodyDensity: 0.26,
      leadPalette: ['industrial-stab', 'electro-arp', 'distorted'],
      rumble: { drive: 0.6, punch: 0.55, toneHz: 200, sidechain: 0.75, lengthSec: 3.6 },
      kickVariant: 3, texture: true, metal: true, bed: true,
    },
  ];

  // VARIANTES POR CANCIÓN para los HERMANOS de hardtechno (industrial/gabber/hardcore):
  // misma máquina (pickGenreVariant) que hace a hardtechno "creativo" — cada canción un
  // sub-estilo por escena que mueve a la vez tempo/energía/densidad/rumble/kick/
  // texturas. Antes solo tenían 3-4 recetas genéricas (poca variación tema a tema).
  // bpm = fracción [0-1] del rango de tempo de SU género (no BPM absoluto).
  // Con sus caras y sin tempo (2026-11-12, juez de caras: como hard techno y hardcore — caían sobre cualquier cara y
  // le imponían su franja de tempo).
  const INDUSTRIAL_VARIANTS = [
    {
      // Chatarrería berlinesa — percusión metálica de chatarrería: lento, escaso, todo textura/metal.
      name: 'chatarreria', caras: ['rhythmic-noise', 'power-electronics', 'taller', 'nave-fundicion', 'galeria-de-mina'],
      energy: 0.98, intensity: 1.05, melodyDensity: 0.28,
      rumble: { drive: 0.5, punch: 0.5, toneHz: 200, sidechain: 0.6, lengthSec: 3.4 },
      kickVariant: 2, texture: true, metal: true, bed: true,
    },
    {
      // Industrial-rock — máquina melódica/rabiosa: medio-rápido, algo más de melodía, drive medio.
      name: 'maquina-rabiosa', caras: ['machine-techno', 'ebm', 'power-electronics', 'cadena-de-montaje'],
      energy: 1.08, intensity: 1.10, melodyDensity: 0.40,
      rumble: { drive: 0.6, punch: 0.55, toneHz: 180, sidechain: 0.7, lengthSec: 2.6 },
      kickVariant: 0, texture: true, metal: true, bed: true,
    },
    {
      // Industrial metal americano — stomp pesado de medio tiempo: kick martillo + rumble grave.
      name: 'pisoton', caras: ['warehouse-dark', 'ebm', 'machine-techno', 'cadena-de-montaje', 'taller'],
      energy: 1.05, intensity: 1.08, melodyDensity: 0.32,
      rumble: { drive: 0.72, punch: 0.62, toneHz: 158, sidechain: 0.74, lengthSec: 2.0 },
      kickVariant: 1, texture: true, metal: true, bed: true,
    },
  ];
  // gabber: SIN rumble (revertido — su kick es seco/punzante). Varían tempo/energía/
  // densidad + texturas/metal; bed off (no es de gabber).
  // Con sus caras y sin tempo (2026-11-12, juez de caras: como hard techno y hardcore — caían sobre cualquier cara y
  // le imponían su franja de tempo).
  const GABBER_VARIANTS = [
    {
      // Rotterdam — clásico crudo y muy rápido, casi sin melodía.
      name: 'rotterdam', caras: ['rotterdam', 'martillo'],
      energy: 1.18, intensity: 1.18, melodyDensity: 0.22,
      kickVariant: 1, texture: false, metal: true, bed: false,
    },
    {
      // Mainstream hardcore — hoover/screech, medio-rápido, algo más melódico.
      name: 'mainstream', caras: ['rave', 'early-rave', 'doom'],
      energy: 1.12, intensity: 1.12, melodyDensity: 0.30,
      kickVariant: 0, texture: true, metal: true, bed: false,
    },
    {
      // Terror — extremo, BPM al techo, melodía mínima, pura violencia.
      name: 'terror', caras: ['uptempo', 'martillo'],
      energy: 1.20, intensity: 1.20, melodyDensity: 0.18,
      kickVariant: 1, texture: false, metal: true, bed: false,
    },
  ];
  // HARDCORE (2026-10-29): sus caras ya son de su idioma (hardcoreFamily) y llevan su tempo y su
  // energía, así que aquí la variante NO declara bpm/energy/intensity — antes los pisaba: la franja
  // 'uptempo' 0,70-1,00 dejaba cualquier cara en 169-175. Uptempo y frenchcore se fueron con su tempo
  // (son de gabber). Lo que queda es el SONIDO de la canción, y cada variante dice sobre qué caras va:
  // la nave industrial no suena bajo un happy hardcore.
  const HARDCORE_VARIANTS = [
    {
      // Brillante — happy/UK/makina limpios: sin fábrica ni chapa, el bombo de base.
      name: 'brillante', caras: ['happy-hardcore', 'uk-hardcore', 'makina'],
      kickVariant: 0, texture: false, metal: false, bed: false,
    },
    {
      // Pegada — el mismo mundo con el bombo corto y con clic (más «bounce»).
      name: 'pegada', caras: ['happy-hardcore', 'uk-hardcore', 'makina'],
      kickVariant: 2, texture: false, metal: false, bed: false,
    },
    {
      // Industrial hardcore — oscuro, atmósfera fabril: para el doom y el rave del 92.
      name: 'industrial-hc', caras: ['doom', 'early-rave'],
      rumble: { drive: 0.6, punch: 0.55, toneHz: 165, sidechain: 0.72, lengthSec: 2.8 },
      kickVariant: 2, texture: true, metal: true, bed: true,
    },
    {
      // Rave crudo — el hoover del 92 con el bombo largo, chapa sin fábrica.
      name: 'rave-crudo', caras: ['doom', 'early-rave'],
      kickVariant: 1, texture: false, metal: true, bed: false,
    },
  ];
  // Mapa género → tabla de variantes (la familia dura, que comparte la máquina industrial).
  const HARD_FAMILY_VARIANTS = {
    hardtechno: HARDTECHNO_VARIANTS,
    industrial: INDUSTRIAL_VARIANTS,
    gabber: GABBER_VARIANTS,
    hardcore: HARDCORE_VARIANTS,
  };

  window.HARD_FAMILY_VARIANTS = HARD_FAMILY_VARIANTS;
})();

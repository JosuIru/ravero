/**
 * BASES DE CLUB — las bases por canción de cada cara de club (fuera de techno, que tiene las suyas en techno-por-cara.js).
 * ================================================================================================
 * Ver bases-por-cancion.js: la vara de rigidez (scripts/eval/auditoria-de-caras.js, 12-17) dio 50 de 63 caras de club
 * RÍGIDAS. La primera base de cada cara es `{}` = lo que la cara ya declaraba (KIT_POR_RECETA, su kit de muestras): la
 * cara de siempre sigue sonando en una de cada tres canciones, y las otras dos traen otra máquina u otros presets.
 * Elecciones por oído de estudio, PENDIENTES DE OÍR.
 */
(function () {
  'use strict';

  // TECHNO (12-16, venía de techno-por-cara.js). Sus caras se nombran por subgénero (tk-bunker) y sus semillas son las
  // de siempre: cada canción saca la misma base que cuando la tabla vivía allí. `bajo` y `b2` los lee TechnoPorCara.
  const RODANTE = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15];
  // LA BASE, UNA POR CANCIÓN (2026-12-16, usuario: «las canciones de techno búnker siempre parecen
  // parecidas, ¿la base búnker no cambia nunca?»). Medido con auditoria-de-caras (4 canciones): kit idéntico en las
  // cuatro (bombo industrial, caja de chapa, charles de cadenas, palmada clang), el mismo sub y el mismo bajo medio,
  // charles de los mismos nodos con la curva casi plana: batería 0,09 y bajo 0,07 de distancia entre canciones. Lo que
  // cambiaba (solista, acordes) entra poco en búnker: la base es casi todo lo que se oye. Ahora cada canción saca UNA
  // base entera —kit, charles, figura y timbre del bajo— de cuatro maneras de tocar en una sala negra. Todas siguen
  // siendo búnker (frigio, pedal, oscuro, nada amable); lo que cambia es la mano:
  //   cadenas   la de siempre: chapa y cadenas, charles rodante sin tregua, bajo rodante con la b2.
  //   nave-909  la 909 de la sala berlinesa con el bombo sucio: charles a contratiempo que respira por secciones,
  //             bajo a contratiempo bajo el bombo (la «y» de cada tiempo) que solo rueda en el pico.
  //   rumble    la 808 grave: bombo redondo y largo, el sub como un zumbido de un golpe por compás que no se mueve
  //             hasta el pico; charles bajito de roce.
  //   prensa    el bombo corto de chapa, charles de metal en semicorcheas que se llena hacia el pico y el bajo a
  //             pares a destiempo (los cuatro 16avos de antes del tiempo), con grano.
  // `kitReal` es el kit de muestras (real-drum-samples), `kitSintetico` los presets (genre-drum-presets: el bombo y
  // su carácter, kick-character), `charles` la ficha de charles-de-grids, `bajo` la figura y `bajoMedio` el ajuste
  // del bajo medio (get-config). La primera base es lo que sonaba hasta hoy.
  const BASES_DE_LA_CANCION = {
    'tk-bunker': [
      {
        nombre: 'cadenas', kitReal: 'industrial', b2: true,
        kitSintetico: { kick: 'industrial', snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },
        charles: { nodos: [1, 11, 0], densidad: { break: 0.45, intro: 0.62, groove: 0.75, build: 0.78, pico: 0.82 } },
        bajo: { groove: RODANTE, build: RODANTE, pico: RODANTE, movimiento: [0, 0, 0, 12] },
        bajoMedio: { drive: 0.38, filter: 560, q: 1.8, filterEnv: { start: 1.0, amt: 1.8, decay: 0.14 } },
      },
      {
        nombre: 'nave-909', kitReal: '909', b2: false,
        kitSintetico: { kick: 'industrial', snare: 'rim', hihat: '909closed', clap: 'snap' },
        charles: { nodos: [21, 20, 5], densidad: { break: 0.22, intro: 0.34, groove: 0.48, build: 0.60, pico: 0.72 } },
        bajo: { groove: [2, 6, 10, 14], build: [2, 3, 6, 7, 10, 11, 14, 15], pico: RODANTE, duracion: { groove: 3, build: 2 } },
        bajoMedio: { wave1: 'square', drive: 0.22, filter: 620, q: 1.4, decay: 0.12, sustain: 0.3, filterEnv: { start: 1.0, amt: 1.2, decay: 0.12 } },
      },
      {
        nombre: 'rumble', kitReal: '808', b2: false,
        kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' },
        charles: { nodos: [4, 5, 21], densidad: { break: 0.20, intro: 0.28, groove: 0.38, build: 0.48, pico: 0.58 }, fuerza: 0.8 },
        bajo: { groove: [0], build: [0, 8], pico: [2, 6, 10, 14], duracion: { groove: 14, build: 7 } },
        bajoMedio: { wave1: 'triangle', drive: 0.30, filter: 380, q: 1.2, release: 0.3, filterEnv: { start: 0.9, amt: 0.6, decay: 0.4 } },
      },
      {
        nombre: 'prensa', kitReal: 'industrial', b2: true,
        kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
        charles: { nodos: [9, 1, 0], densidad: { break: 0.32, intro: 0.48, groove: 0.62, build: 0.75, pico: 0.88 } },
        bajo: { groove: [3, 7, 11, 15], build: [2, 3, 6, 7, 10, 11, 14, 15], pico: RODANTE, movimiento: [0, 0, 0, 12], duracion: { groove: 2, build: 2 } },
        bajoMedio: { wave1: 'sawtooth', detune: 8, drive: 0.46, filter: 700, q: 2.0, decay: 0.1, filterEnv: { start: 1.2, amt: 2.2, decay: 0.1 } },
      },
    ],
    // LAS OTRAS SEIS (2026-12-16, «dale»: la misma vara las marcaba RIGIDA a todas —batería 0,06-0,11 y bajo 0-0,19
    // entre canciones—). Tres bases cada una; la primera, vacía, es la de siempre (su kit, su charles y su bajo de las
    // tablas de la cara). Las otras dos son otra mano DENTRO del idioma de la cara, no otra cara: hipnótico sigue
    // plano y en bucle, deep-dub sigue quieto y con aire, melódica sigue cantando. `kitReal: 'club'` = el kit de club
    // con la 909 del género (lo que suena en peaktime y melódica).
    'tk-hipnotico': [
      { nombre: 'bucle-909' },
      {
        nombre: 'bucle-808', kitReal: '808',
        kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' },
        charles: { nodos: [11, 9, 1], densidad: { break: 0.66, intro: 0.70, groove: 0.74, build: 0.76, pico: 0.78 } },
        bajo: { groove: [3, 7, 11, 15], build: [2, 3, 6, 7, 10, 11, 14, 15], pico: RODANTE, duracion: { groove: 1, build: 1 } },
        bajoMedio: { wave1: 'square', detune: 2, drive: 0.14, decay: 0.1, sustain: 0.3, filterEnv: { start: 0.8, amt: 1.0, decay: 0.12 } },
      },
      {
        nombre: 'tribal', kitReal: '909',
        kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' },
        charles: { nodos: [9, 1, 11], densidad: { break: 0.66, intro: 0.70, groove: 0.74, build: 0.76, pico: 0.78 } },   // la carta: semicorcheas continuas, 12-16 golpes (juez 12-17)
        bajo: { groove: [0, 6, 10], build: [0, 6, 10, 14], pico: [2, 6, 10, 14], duracion: { groove: 3, build: 2 } },
        bajoMedio: { wave1: 'triangle', drive: 0.12, filterEnv: { start: 0.9, amt: 0.7, decay: 0.2 } },
      },
    ],
    'tk-peaktime': [
      { nombre: 'pista' },
      {
        nombre: 'chapa', kitReal: 'industrial',
        kitSintetico: { kick: '909', snare: '909', hihat: 'metallic', clap: 'clang' },
        charles: { nodos: [9, 1, 0, 11], densidad: { break: 0.30, intro: 0.40, groove: 0.52, build: 0.60, pico: 0.70 } },
        bajo: { groove: [2, 3, 6, 7, 10, 11, 14, 15], build: RODANTE, pico: RODANTE, movimiento: [0, 0, 12, 0] },
        bajoMedio: { wave1: 'sawtooth', detune: 8, drive: 0.30, q: 1.5, filterEnv: { start: 1.2, amt: 1.8, decay: 0.12 } },
      },
      {
        nombre: 'galope', kitReal: 'club',
        kitSintetico: { kick: '909', snare: 'clap909', hihat: '808open', clap: '909' },
        charles: { nodos: [21, 20, 5], densidad: { break: 0.26, intro: 0.36, groove: 0.46, build: 0.54, pico: 0.62 } },
        bajo: { groove: [2, 6, 10, 14], build: [2, 4, 6, 8, 10, 12, 14], pico: RODANTE, movimiento: [0, 12, 0, 12], duracion: { groove: 2, build: 2 } },
        bajoMedio: { wave1: 'square', detune: 5, drive: 0.20, decay: 0.14, sustain: 0.35 },
      },
    ],
    'tk-deepdub': [
      { nombre: 'humo-808' },
      {
        nombre: 'cinta', kitReal: '909',
        kitSintetico: { kick: '808', snare: 'rim', hihat: '909closed', clap: 'reverb' },
        charles: { nodos: [5, 21, 4], densidad: { break: 0.22, intro: 0.28, groove: 0.38, build: 0.46, pico: 0.52 }, fuerza: 0.7 },
        bajo: { groove: [0, 10], build: [0, 6, 10], pico: [2, 6, 10, 14], duracion: { groove: 8, build: 5 } },
        bajoMedio: { wave1: 'triangle', detune: 3, drive: 0.06, release: 0.4, filter: 520, filterEnv: { start: 1.0, amt: 0.4, decay: 0.35 } },
      },
      {
        nombre: 'niebla', kitReal: '808',
        kitSintetico: { kick: '808', snare: 'noise', hihat: '808closed', clap: 'reverb' },
        charles: { nodos: [4, 21, 20], densidad: { break: 0.20, intro: 0.26, groove: 0.34, build: 0.42, pico: 0.50 }, fuerza: 0.7 },
        bajo: { groove: [0, 8], build: [0, 3, 8, 11], pico: [2, 6, 10, 14], duracion: { groove: 6, build: 4 } },
        bajoMedio: { wave1: 'sine', drive: 0.03, release: 0.36, filterEnv: { start: 1.0, amt: 0.3, decay: 0.4 } },
      },
    ],
    'tk-push': [
      { nombre: 'empuje' },
      {
        nombre: 'martillo', kitReal: 'industrial',
        kitSintetico: { kick: 'industrial', snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },
        charles: { nodos: [1, 0, 11], densidad: { break: 0.32, intro: 0.46, groove: 0.60, build: 0.68, pico: 0.78 } },
        bajo: { groove: [0, 2, 4, 6, 8, 10, 12, 14], build: RODANTE, pico: RODANTE, movimiento: [0, 0, 0, 7] },
        bajoMedio: { wave1: 'sawtooth', detune: 10, drive: 0.40, q: 1.8, decay: 0.1, filterEnv: { start: 1.2, amt: 2.2, decay: 0.1 } },
      },
      {
        nombre: 'maquina', kitReal: '909',
        kitSintetico: { kick: 'industrialkick', snare: 'clap909', hihat: 'metallic', clap: 'clang' },
        charles: { nodos: [9, 11, 5], densidad: { break: 0.28, intro: 0.40, groove: 0.52, build: 0.60, pico: 0.70 } },
        bajo: { groove: [2, 6, 10, 14], build: [2, 3, 6, 7, 10, 11, 14, 15], pico: RODANTE, movimiento: [0, 0, 7, 0], duracion: { groove: 1, build: 1 } },
        bajoMedio: { wave1: 'square', detune: 6, drive: 0.28, q: 1.4, filterEnv: { start: 1.1, amt: 1.6, decay: 0.12 } },
      },
    ],
    'tk-warehouse': [
      { nombre: 'nave' },
      {
        nombre: 'chapa', kitReal: 'industrial',
        kitSintetico: { kick: '909', snare: 'noise', hihat: 'chains', clap: 'clang' },
        charles: { nodos: [20, 4, 5], densidad: { break: 0.24, intro: 0.32, groove: 0.42, build: 0.50, pico: 0.58 } },
        bajo: { groove: [0, 10], build: [0, 3, 8, 10], pico: RODANTE, duracion: { groove: 3, build: 2 } },
        bajoMedio: { wave1: 'square', decay: 0.1, sustain: 0.2, release: 0.08, drive: 0.22 },
      },
      {
        nombre: 'rack-808', kitReal: '808',
        kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'clang' },
        charles: { nodos: [21, 5, 4], densidad: { break: 0.20, intro: 0.28, groove: 0.36, build: 0.44, pico: 0.52 } },
        bajo: { groove: [0, 8, 14], build: [0, 6, 8, 14], pico: [2, 6, 10, 14], duracion: { groove: 3, build: 2 } },
        bajoMedio: { wave1: 'triangle', decay: 0.14, sustain: 0.25, release: 0.1, drive: 0.12 },
      },
    ],
    'tk-melodica': [
      { nombre: 'abierta' },
      {
        nombre: 'cristal', kitReal: '909',
        kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' },
        charles: { nodos: [9, 4, 1], densidad: { break: 0.30, intro: 0.40, groove: 0.50, build: 0.58, pico: 0.66 }, fuerza: 0.85 },
        bajo: { groove: [2, 6, 10, 14], build: [2, 6, 7, 10, 14, 15], pico: [2, 3, 6, 7, 10, 11, 14, 15], movimiento: [0, 7, 12, 7] },
        bajoMedio: { wave1: 'square', detune: 6, sustain: 0.5, filterEnv: { start: 1.0, amt: 1.0, decay: 0.26 } },
      },
      {
        nombre: 'calida', kitReal: '808',
        kitSintetico: { kick: '909', snare: 'noise', hihat: '808closed', clap: 'reverb' },
        charles: { nodos: [5, 4, 9], densidad: { break: 0.28, intro: 0.36, groove: 0.46, build: 0.54, pico: 0.62 }, fuerza: 0.8 },
        bajo: { groove: [0, 3, 6, 10], build: [0, 3, 6, 10, 14], pico: [2, 6, 10, 14], movimiento: [0, 12, 7, 5], duracion: { groove: 2, build: 2 } },
        bajoMedio: { wave1: 'triangle', detune: 4, sustain: 0.6, release: 0.2, filterEnv: { start: 1.0, amt: 0.8, decay: 0.3 } },
      },
    ],
  };
  window.BasesPorCancion?.registrar('techno', BASES_DE_LA_CANCION, { porSubgenero: true, semilla: 'techno|base-del-sotano', semillaOtra: 'techno|otra-base' });

  // MINIMAL (12-17): timbre 0,00 en seis de sus siete caras —cada canción con el mismo kit de sinte—. Minimal no usa
  // muestras de club: suena con los presets de KIT_POR_RECETA. Las bases le dan las máquinas pequeñas del género (la 606 y
  // la CR-78 del microhouse y del click, la 707 del loop orgánico, la 808 y la 909 del dub techno) o otro juego de presets.
  window.BasesPorCancion?.registrar('minimal', {
    microhouse: [
      {},
      { nombre: 'cajita-606', kitReal: '606', kitSintetico: { kick: 'minimal', snare: 'rim', hihat: 'noise', clap: 'snap' } },
      { nombre: 'cr78', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
    ],
    hypnotic: [
      {},
      { nombre: 'giro-909', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: '909' } },
      { nombre: 'metal', kitSintetico: { kick: '909', snare: 'rim', hihat: 'metallic', clap: 'reverb' } },
    ],
    'dub-minimal': [
      {},
      { nombre: 'humo', kitReal: 'sintetico', kitSintetico: { kick: 'minimal', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'cajita-606', kitReal: '606', kitSintetico: { kick: 'minimal', snare: 'rim', hihat: 'noise', clap: 'snap' } },
    ],
    clicky: [
      {},
      { nombre: 'cr78', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'cajita-606', kitReal: '606', kitSintetico: { kick: 'minimal', snare: 'noise', hihat: '808closed', clap: 'snap' } },
    ],
    'dub-techno': [
      {},
      { nombre: 'humo-808', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'niebla', kitSintetico: { kick: '808', snare: 'rim', hihat: '808open', clap: 'reverb' } },
    ],
    clicks: [
      {},
      { nombre: 'cajita-606', kitReal: '606', kitSintetico: { kick: 'minimal', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'chispa', kitSintetico: { kick: 'minimal', snare: 'rim', hihat: 'metallic', clap: 'snap' } },
    ],
    'groove-loop': [
      {},
      { nombre: 'palmas-707', kitReal: '707', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: '808' } },
      { nombre: 'loop-909', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: '808open', clap: 'snap' } },
    ],
    tunel: [
      {},
      { nombre: 'tunel-909', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: 'reverb' } },
      { nombre: 'tunel-808', kitReal: '808', kitSintetico: { kick: '808', snare: 'noise', hihat: 'metallic', clap: 'clang' } },
    ],
  });

  // HOUSE, DEEP HOUSE Y TECH HOUSE (12-17, la misma vara: batería 0,00-0,10 entre canciones en casi todas sus caras, y
  // el kit siempre el de club con la 909 encima). Las bases traen la máquina de cada escuela —la 707 y la 909 de Chicago,
  // la 808 de Detroit y del garage, la CR-78 de lo cálido— o las escobillas y el kit tocado en las caras de jazz y de
  // alma. El charles (charles-de-grids) cambia de nodos en alguna base, con la curva de densidad de SU cara.
  const KIT_909 = { kick: '909', snare: '909', hihat: '909closed', clap: '909' };
  const SUAVE = { break: 0.25, intro: 0.32, groove: 0.40, build: 0.46, pico: 0.52 };
  const CLASICO = { break: 0.30, intro: 0.40, groove: 0.48, build: 0.56, pico: 0.64 };
  const ARRIBA = { break: 0.30, intro: 0.40, groove: 0.50, build: 0.56, pico: 0.60 };
  window.BasesPorCancion?.registrar('house', {
    deep: [
      {},
      { nombre: '808-de-sotano', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'cr78-calida', kitReal: 'cr78', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' }, charles: { nodos: [5, 4, 21], densidad: SUAVE, fuerza: 0.8 } },
    ],
    classic: [
      {},
      { nombre: '909-de-chicago', kitReal: '909', kitSintetico: KIT_909 },
      { nombre: '808-de-detroit', kitReal: '808', kitSintetico: { kick: '808', snare: 'clap909', hihat: '808open', clap: '808' }, charles: { nodos: [20, 21, 4], densidad: CLASICO } },
    ],
    soulful: [
      {},
      { nombre: 'tocada', kitReal: 'acustico', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: '707-de-garaje', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '808closed', clap: '909' } },
    ],
    peak: [
      {},
      { nombre: '909-entera', kitReal: '909', kitSintetico: KIT_909, charles: { nodos: [4, 11, 9, 1], densidad: ARRIBA } },
      { nombre: '808-de-pico', kitReal: '808', kitSintetico: { kick: '909', snare: 'clap909', hihat: '808open', clap: '808' } },
    ],
    'uk-garage': [
      {},
      { nombre: '808-de-garaje', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: '909-de-garaje', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: 'snap' } },
    ],
    'disco-house': [
      {},
      { nombre: '707-de-disco', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '808open', clap: '909' } },
      { nombre: '909-filtrada', kitReal: '909', kitSintetico: { kick: '909', snare: 'clap909', hihat: '909closed', clap: 'layered' } },
    ],
    'soulful-house': [
      {},
      { nombre: 'tocada', kitReal: 'acustico', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'cr78-de-domingo', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    dark: [
      {},
      { nombre: '808-oscura', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: 'metallic', clap: 'reverb' }, charles: { nodos: [20, 4, 21], densidad: { break: 0.24, intro: 0.34, groove: 0.42, build: 0.50, pico: 0.58 } } },
      { nombre: '909-seca', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' } },
    ],
    progressive: [
      {},
      { nombre: '909-larga', kitReal: '909', kitSintetico: KIT_909 },
      { nombre: '808-abierta', kitReal: '808', kitSintetico: { kick: '909', snare: 'rim', hihat: '808open', clap: 'reverb' } },
    ],
    jackin: [
      {},
      { nombre: '909-de-jack', kitReal: '909', kitSintetico: KIT_909 },
      { nombre: '808-de-jack', kitReal: '808', kitSintetico: { kick: '808', snare: 'clap909', hihat: '808closed', clap: '808' }, charles: { nodos: [1, 9, 11], densidad: { break: 0.32, intro: 0.46, groove: 0.58, build: 0.64, pico: 0.72 } } },
    ],
    'melodic-house': [
      {},
      { nombre: '909-suave', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: 'reverb' } },
      { nombre: 'cr78-melodica', kitReal: 'cr78', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
  });

  window.BasesPorCancion?.registrar('deephouse', {
    deep: [
      {},
      { nombre: '808-honda', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'cr78-calida', kitReal: 'cr78', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    soulful: [
      {},
      { nombre: 'tocada', kitReal: 'acustico', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: '707-de-domingo', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '808closed', clap: '909' } },
    ],
    dubby: [
      {},
      { nombre: 'humo-808', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808open', clap: 'reverb' } },
      { nombre: 'cr78-de-eco', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    lounge: [
      {},
      { nombre: 'escobillas', kitReal: 'escobillas', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'cr78-de-bar', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    'jazzy-deep': [
      {},
      { nombre: 'escobillas', kitReal: 'escobillas', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'tocada', kitReal: 'acustico', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    organic: [
      {},
      { nombre: 'cr78-de-madera', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'escobillas', kitReal: 'escobillas', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
    ],
    'lofi-deep': [
      {},
      { nombre: 'cr78-de-cinta', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'tocada', kitReal: 'acustico', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
    ],
    sotano: [
      {},
      { nombre: '808-de-sotano', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'cajita-606', kitReal: '606', kitSintetico: { kick: 'minimal', snare: 'rim', hihat: 'noise', clap: 'snap' } },
    ],
  });

  window.BasesPorCancion?.registrar('techhouse', {
    groove: [
      {},
      { nombre: '909-de-pista', kitReal: '909', kitSintetico: { kick: '909', snare: 'clap909', hihat: '909closed', clap: '909' } },
      { nombre: '808-de-rebote', kitReal: '808', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    micro: [
      {},
      { nombre: 'cajita-606', kitReal: '606', kitSintetico: { kick: 'minimal', snare: 'rim', hihat: 'noise', clap: 'snap' } },
      { nombre: 'cr78', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    rodante: [
      {},
      { nombre: '909-rodante', kitReal: '909', kitSintetico: KIT_909 },
      { nombre: '808-abierta', kitReal: '808', kitSintetico: { kick: '909', snare: 'rim', hihat: '808open', clap: 'reverb' } },
    ],
    click: [
      {},
      { nombre: 'cajita-606', kitReal: '606', kitSintetico: { kick: 'minimal', snare: 'rim', hihat: 'noise', clap: 'snap' } },
      { nombre: '909-seca', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' } },
    ],
    'tech-oscuro': [
      {},
      { nombre: '909-oscura', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: 'metallic', clap: 'clang' } },
      { nombre: '808-de-nave', kitReal: '808', kitSintetico: { kick: '808', snare: 'noise', hihat: 'metallic', clap: 'reverb' } },
    ],
    'acido-con-filo': [
      {},
      { nombre: '909-acida', kitReal: '909', kitSintetico: KIT_909 },
      { nombre: 'cajita-606', kitReal: '606', kitSintetico: { kick: '909', snare: 'rim', hihat: 'noise', clap: 'snap' } },
    ],
  });

  // GOA Y PSYTRANCE (12-17): con la rotación de ritmos la batería ya cambia entre canciones; el kit no (timbre 0,20-0,42).
  // Sin `kick` en los presets: en el psy el bombo es la mitad del bajo (kick-bass) y su carácter lo pone la cara.
  window.BasesPorCancion?.registrar('goa', {
    oldschool: [
      {},
      { nombre: '808-de-playa', kitReal: '808', kitSintetico: { snare: 'rim', hihat: '808open', clap: '808' } },
      { nombre: 'sinte-acido', kitReal: 'sintetico', kitSintetico: { snare: '909', hihat: '909closed', clap: '909' } },
    ],
    forest: [
      {},
      { nombre: '909-de-bosque', kitReal: '909', kitSintetico: { snare: 'rim', hihat: '909closed', clap: 'snap' } },
      { nombre: 'metal-humedo', kitSintetico: { snare: 'noise', hihat: 'metallic', clap: 'reverb' } },
    ],
    melodic: [
      {},
      { nombre: '909-abierta', kitReal: '909', kitSintetico: { snare: '909', hihat: '808open', clap: '909' } },
      { nombre: '808-suave', kitReal: '808', kitSintetico: { snare: 'rim', hihat: '808closed', clap: 'reverb' } },
    ],
    night: [
      {},
      { nombre: '909-de-noche', kitReal: '909', kitSintetico: { snare: '909', hihat: '909closed', clap: 'clang' } },
      { nombre: 'humo-de-noche', kitSintetico: { snare: 'noise', hihat: 'metallic', clap: 'reverb' } },
    ],
    'full-on': [
      {},
      { nombre: '909-entera', kitReal: '909', kitSintetico: { snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: 'metal', kitSintetico: { snare: 'rim', hihat: 'metallic', clap: 'layered' } },
    ],
    morning: [
      {},
      { nombre: '909-de-manana', kitReal: '909', kitSintetico: { snare: 'rim', hihat: '808open', clap: 'snap' } },
      { nombre: '808-de-sol', kitReal: '808', kitSintetico: { snare: 'rim', hihat: '808closed', clap: 'reverb' } },
    ],
    twilight: [
      {},
      { nombre: '909-de-ocaso', kitReal: '909', kitSintetico: { snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: 'humo', kitSintetico: { snare: 'noise', hihat: 'metallic', clap: 'reverb' } },
    ],
  });

  window.BasesPorCancion?.registrar('psytrance', {
    fullon: [
      {},
      { nombre: '909-entera', kitReal: '909', kitSintetico: { snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: 'metal', kitSintetico: { snare: 'rim', hihat: 'metallic', clap: 'layered' } },
    ],
    forest: [
      {},
      { nombre: '909-de-bosque', kitReal: '909', kitSintetico: { snare: 'rim', hihat: '909closed', clap: 'snap' } },
      { nombre: '808-de-bosque', kitReal: '808', kitSintetico: { snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    twilight: [
      {},
      { nombre: '909-de-ocaso', kitReal: '909', kitSintetico: { snare: 'rim', hihat: '909closed', clap: 'reverb' } },
      { nombre: 'cadenas', kitSintetico: { snare: 'noise', hihat: 'chains', clap: 'clang' } },
    ],
    darkpsy: [
      {},
      { nombre: '909-negra', kitReal: '909', kitSintetico: { snare: '909', hihat: 'metallic', clap: 'clang' } },
      { nombre: 'cadenas', kitSintetico: { snare: 'industrialsnare', hihat: 'chains', clap: 'clang' } },
    ],
    progressive: [
      {},
      { nombre: '808-larga', kitReal: '808', kitSintetico: { snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'sinte-fino', kitReal: 'sintetico', kitSintetico: { snare: 'rim', hihat: '909closed', clap: 'snap' } },
    ],
  });

  // ACID (12-17): la 303 manda, pero la base era la misma en cada canción (timbre 0,00-0,38, batería 0,17-0,19). Las
  // máquinas de la escuela de cada cara: 707 y 808 en el jack de Chicago, CR-78 y 606 en el ácido íntimo.
  window.BasesPorCancion?.registrar('acid', {
    'acid-house': [
      {},
      { nombre: '707-de-chicago', kitReal: '707', kitSintetico: { kick: '909', snare: 'clap909', hihat: '808closed', clap: '909' } },
      { nombre: '808-de-chicago', kitReal: '808', kitSintetico: { kick: '808', snare: 'clap909', hihat: '808closed', clap: '808' } },
    ],
    'squelch-hipnotico': [
      {},
      { nombre: '909-que-gira', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' } },
      { nombre: 'cr78', kitReal: 'cr78', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    'acido-oscuro': [
      {},
      { nombre: '909-oscura', kitReal: '909', kitSintetico: { kick: 'industrial', snare: 'rim', hihat: '909closed', clap: 'clang' } },
      { nombre: '808-de-sotano', kitReal: '808', kitSintetico: { kick: '808', snare: 'industrialsnare', hihat: 'metallic', clap: 'reverb' } },
    ],
    'hard-acid': [
      {},
      { nombre: '909-dura', kitReal: '909', kitSintetico: { kick: 'industrialkick', snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: 'cadenas', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'chains', clap: 'clang' } },
    ],
    'deep-acid': [
      {},
      { nombre: '808-honda', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'cr78', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    'acid-trance': [
      {},
      { nombre: '909-entera', kitReal: '909', kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: '909' } },
      { nombre: '808-abierta', kitReal: '808', kitSintetico: { kick: '909', snare: 'clap909', hihat: '808open', clap: '808' } },
    ],
    braindance: [
      {},
      { nombre: 'cr78', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'noise', hihat: 'noise', clap: 'snap' } },
      { nombre: '808-rota', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    'jack-track': [
      {},
      { nombre: '707-de-jack', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '808closed', clap: 'layered' } },
      { nombre: '808-de-jack', kitReal: '808', kitSintetico: { kick: '808', snare: '909', hihat: '808closed', clap: '808' } },
    ],
  });

  // SYNTHWAVE (2026-12-25, el usuario: «arregla lo que flojea»; auditoría de caras del 12-16: la batería casi idéntica entre
  // las canciones de una misma cara). El ritmo de cada cara lo fija su carta —la caja enorme de neon-noir, la balada a medio
  // tiempo, el cuatro al suelo de la persecución— y no se toca; lo que cambia por canción es la MÁQUINA, como en un disco de
  // los 80 cambiaba de tema a tema: la 707 (la digital de pocos bits, lo más cerca de la Linn), la 808, la 909 o la CR-78
  // en las íntimas. La caja con puerta es del género (real-drum-samples) y suena con cualquiera de ellas.
  window.BasesPorCancion?.registrar('synthwave', {
    'neon-noir': [
      {},
      { nombre: 'cr78-de-madrugada', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: '707-negra', kitReal: '707', kitSintetico: { kick: '808', snare: '909', hihat: '808closed', clap: 'reverb' } },
    ],
    outrun: [
      {},
      { nombre: '707-de-carretera', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: '909-de-carretera', kitReal: '909', kitSintetico: { kick: '909', snare: 'clap909', hihat: '808open', clap: 'layered' } },
    ],
    'vhs-ballad': [
      {},
      { nombre: '808-de-balada', kitReal: '808', kitSintetico: { kick: '808', snare: '808', hihat: '808closed', clap: 'reverb' } },
      { nombre: '707-de-balada', kitReal: '707', kitSintetico: { kick: '808', snare: '909', hihat: '808closed', clap: 'snap' } },
    ],
    'arcade-chase': [
      {},
      { nombre: '707-de-recreativa', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: 'snap' } },
      { nombre: '909-de-persecucion', kitReal: '909', kitSintetico: { kick: '909', snare: 'noise', hihat: '909closed', clap: '909' } },
    ],
    'retro-anthem': [
      {},
      { nombre: '707-de-estadio', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '808open', clap: 'layered' } },
      { nombre: '909-de-estadio', kitReal: '909', kitSintetico: { kick: '909', snare: 'clap909', hihat: '909closed', clap: '909' } },
    ],
    'night-drive': [
      {},
      { nombre: '707-nocturna', kitReal: '707', kitSintetico: { kick: '808', snare: '909', hihat: '808closed', clap: 'snap' } },
      { nombre: 'cr78-nocturna', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
    ],
    darksynth: [
      {},
      { nombre: '909-que-muerde', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: 'metallic', clap: '909' } },
      { nombre: '707-oscura', kitReal: '707', kitSintetico: { kick: '909', snare: 'noise', hihat: '909closed', clap: 'clang' } },
    ],
    carpenter: [
      {},
      { nombre: '909-de-terror', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: 'snap' } },
      { nombre: '707-de-terror', kitReal: '707', kitSintetico: { kick: '808', snare: 'noise', hihat: 'metallic', clap: 'clang' } },
    ],
    'italo-disco': [
      {},
      { nombre: '909-de-pista', kitReal: '909', kitSintetico: { kick: '909', snare: 'clap909', hihat: '808open', clap: 'layered' } },
      { nombre: '808-cosmica', kitReal: '808', kitSintetico: { kick: '808', snare: '909', hihat: '808open', clap: '808' } },
    ],
    'pursuit-theme': [
      {},
      { nombre: '707-de-serie', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '808closed', clap: '909' } },
      { nombre: '808-de-serie', kitReal: '808', kitSintetico: { kick: '808', snare: '808', hihat: '808closed', clap: 'snap' } },
    ],
  });
})();

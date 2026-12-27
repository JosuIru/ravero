/**
 * CADA CARA DE ÓRBITA TIENE SU RINCÓN DEL ESPACIO (2026-11-02, «no cambian de una cara a otra?»). Atmósfera, máquinas, computadora y sonar
 * sonaban igual en las diez caras: un fondo fijo con distintas baterías encima. Aquí cada cara elige 3-4 protagonistas y el resto casi
 * calla. Es la única tabla: para retocar un lugar se toca su fila. Cuelga de OrbitaVacio (sin global nuevo).
 *
 * Campos de cada fila:
 *   sonidos     nivel de cada sonido de la atmósfera (0..1); el que no aparece se queda en NIVEL_DE_FONDO
 *   pareja      las dos máquinas que hablan aquí: nodriza, sonda, modem o baliza (sus voces, en orbita-dialogo.js)
 *   charla      lo habladoras que son: probabilidad de que cada escena de ocho compases tenga conversación
 *   computadora multiplica el tecleo de la computadora de la nave; 0 = nunca
 *   sonarCada   compases entre pings de sonar; 0 = sin sonar
 *   sala        reverb de la canción: poca = cerca y seco, mucha = inmenso
 *   vacio       multiplica el siseo del cosmos
 *   desafinar   cuánto se tuercen las máquinas al hablar (0 = afinadas)
 *   lejania     desde dónde hablan las máquinas (2026-12-27, «más flotantes en el espacio, más espectrales»): 0 = pegadas al oído y
 *               secas, como en la sala de máquinas; 1 = al fondo, apagadas y casi todo cola
 *   deriva      cuánto se mueve cada frase mientras se dice: cruza el estéreo y se acerca o se aleja; más de 1 = da la vuelta entera
 *   estela      cuánto halo deja la voz: resuena en la tónica y la quinta de la canción (orbita-dialogo.js), así que lo que queda
 *               flotando detrás de cada sílaba está en el tono de los colchones
 */
(function () {
  'use strict';

  // 0,06→0,3 (2026-11-02, «¿ha perdido carácter espacial?»): con los secundarios casi mudos cada cara perdía la inmensidad de fondo.
  const NIVEL_DE_FONDO = 0.3;
  const PAISAJES = {
    // Sala de máquinas: módem y consola pegados al oído, casi sin espacio.
    'orbita-warehouse': { sonidos: { computer: 0.92, radio: 0.3 }, pareja: ['sonda', 'modem'], charla: 1.1, computadora: 1, sonarCada: 16, sala: 0.6, vacio: 0.8, desafinar: 0, lejania: 0, deriva: 0.1, estela: 0.1 },
    // Nave averiada: datos rotos, radio que se corta, zumbido grave.
    'orbita-oscura': { sonidos: { radio: 0.8, deepspace: 0.5, computer: 0.5 }, pareja: ['modem', 'nodriza'], charla: 0.8, computadora: 0.5, sonarCada: 4, sala: 0.6, vacio: 1, desafinar: 0.02, lejania: 0.15, deriva: 0.3, estela: 0.35 },
    // Abismo: casi nada, y un ping muy de tarde en tarde.
    'orbita-profunda': { sonidos: { deepspace: 0.95, shepard: 0.2 }, pareja: ['baliza', 'nodriza'], charla: 0.35, computadora: 0, sonarCada: 16, sala: 1.1, vacio: 1.6, desafinar: 0, lejania: 0.6, deriva: 0.35, estela: 0.9 },
    // Horizonte de un planeta: ondas y brillo que sube, ni un ordenador.
    'orbita-amanecer': { sonidos: { cosmicwaves: 0.9, psychshimmer: 0.8, cosmic: 0.5 }, pareja: ['baliza', 'sonda'], charla: 0.4, computadora: 0, sonarCada: 0, sala: 1, vacio: 1, desafinar: 0, lejania: 0.4, deriva: 0.6, estela: 0.8 },
    // Umbral: la escala que sube sin fin, y la señal.
    'orbita-portal': { sonidos: { shepard: 0.95, deepspace: 0.5, psychshimmer: 0.4 }, pareja: ['nodriza', 'baliza'], charla: 0.5, computadora: 0.2, sonarCada: 8, sala: 1.1, vacio: 1.2, desafinar: 0, lejania: 0.35, deriva: 0.4, estela: 1 },
    // Crucero: sonda y baliza contestándose de lejos.
    'orbita-interestelar': { sonidos: { cosmic: 0.8, saturnradio: 0.5, deepspace: 0.5 }, pareja: ['sonda', 'baliza'], charla: 1, computadora: 0.4, sonarCada: 8, sala: 0.9, vacio: 1, desafinar: 0, lejania: 0.45, deriva: 0.7, estela: 0.6 },
    // Las máquinas enloquecen: hablan torcidas, sin acertar dos veces el mismo tono.
    'orbita-lisergica': { sonidos: { psychshimmer: 0.9, computer: 0.6, radio: 0.5 }, pareja: ['nodriza', 'sonda'], charla: 1.2, computadora: 1, sonarCada: 8, sala: 0.8, vacio: 1, desafinar: 0.08, lejania: 0.2, deriva: 1.3, estela: 0.7 },
    // Puente de mando en alarma: sonar rápido y telemetría nerviosa.
    'orbita-rave': { sonidos: { computer: 0.9, radio: 0.4 }, pareja: ['sonda', 'nodriza'], charla: 1.3, computadora: 1.3, sonarCada: 2, sala: 0.7, vacio: 0.8, desafinar: 0, lejania: 0, deriva: 0.2, estela: 0.15 },
    // Estación con vida: radio lejana y bleeps con ritmo.
    'orbita-pista': { sonidos: { saturnradio: 0.85, radio: 0.6, cosmic: 0.3 }, pareja: ['nodriza', 'sonda'], charla: 0.9, computadora: 0.5, sonarCada: 16, sala: 0.7, vacio: 0.7, desafinar: 0, lejania: 0.15, deriva: 0.4, estela: 0.35 },
    'orbita-groove': { sonidos: { saturnradio: 0.7, cosmicwaves: 0.5, radio: 0.5 }, pareja: ['nodriza', 'baliza'], charla: 0.8, computadora: 0.4, sonarCada: 16, sala: 0.8, vacio: 0.8, desafinar: 0, lejania: 0.25, deriva: 0.5, estela: 0.45 },
  };

  function paisajeDeLaCara() {
    if (!window.isIngravidezOrbitaMode?.()) return null;
    return PAISAJES[String(window.getActiveSongRecipe?.()?.name || '')] || null;
  }

  function nivelDelSonido(paisaje, nombre) {
    return paisaje.sonidos[nombre] ?? NIVEL_DE_FONDO;
  }

  // ÓRBITA EN UN EQUIPO MODESTO (2026-12-04, el usuario: «órbita me atasca ordenadores viejos; cuando la pongo
  // deja de sonar»). Medido en el hilo de audio, % de un núcleo de 4,5 GHz: house 57 %, órbita 81-85 %. La
  // diferencia son dos capas suyas, la reverb de convolución y la capa psicoacústica (sin las dos, 65 %): en
  // un procesador más lento órbita pasa del 100 % y el sonido se corta, y el vigía tarda 40 s de cortes en
  // llegar al peldaño que las quita. En un equipo modesto (isLowEndDevice: ≤4 núcleos o ≤4 GB) órbita arranca
  // ya sin ellas; el groove, la telemetría y el ritual, que son su carácter, se quedan. Lo consultan
  // convolution-reverb-layer y psychoactive-layer.
  function enEquipoModesto() {
    return window.isIngravidezOrbitaMode?.() === true
      && typeof window.isLowEndDevice === 'function' && window.isLowEndDevice() === true;
  }

  // EL ARRANQUE ESCALONADO (2026-12-08, «órbita al principio no suena», con y sin voces). La caja negra: en cada canción de
  // órbita, cortes de 0,1-0,5 s casi cada segundo durante la intro y la subida, y el vigía subiendo de peldaño. En el primer
  // compás se montaba todo a la vez —bancos cargando, la reverb de convolución descodificando su impulso de 5 s y empezando
  // a calcular, la capa psicoacústica con sus osciladores— encima de un género que ya pide 73-85 % del hilo de audio. Las
  // dos capas más pesadas esperan a que la canción lleve ocho compases sonando; si ya estaban montadas (otra canción de
  // órbita antes), siguen. Lo consultan convolution-reverb-layer y psychoactive-layer.
  const COMPASES_DEL_ARRANQUE = 8;
  function enArranque() {
    if (window.isIngravidezOrbitaMode?.() !== true) return false;
    const compasDeLaCancion = Number((window.state || {}).autoComposerBarEnCancion);
    return Number.isFinite(compasDeLaCancion) && compasDeLaCancion < COMPASES_DEL_ARRANQUE;
  }

  // …Y LAS DEMÁS CAPAS, REPARTIDAS (2026-12-08, «se ha parado un segundo al inicio pero mejor»). Con la convolución y la
  // psicoacústica fuera del arranque quedaba un parón al empezar: en el compás 0 seguían montándose a la vez el dron, la
  // telemetría (con el vacío, las órbitas de percusión y el motor), el ritual y los efectos sci-fi. Cada una entra en su
  // compás: primero el pulso y el bajo, que son el baile; luego el suelo y la nave; luego lo épico. Las llama run-bar.
  const COMPAS_DE_ENTRADA = { dron: 1, telemetria: 2, ritual: 3, cyber: 5 };
  function yaEntra(capa) {
    if (window.isIngravidezOrbitaMode?.() !== true) return true;
    const compasDeLaCancion = Number((window.state || {}).autoComposerBarEnCancion);
    return !Number.isFinite(compasDeLaCancion) || compasDeLaCancion >= (COMPAS_DE_ENTRADA[capa] || 0);
  }

  if (window.OrbitaVacio) Object.assign(window.OrbitaVacio, { paisajeDeLaCara, nivelDelSonido, enEquipoModesto, enArranque, yaEntra });
})();

/**
 * PERCUSIÓN DEL ALMA — el percusionista invitado de la mezcla de géneros (2026-10-06)
 * ============================================================================
 * El usuario: «intento mezclar techno con arabic y no parece technoarabic… en general en la
 * mezcla entre cualquier género». Con el reparto de papeles la voz del alma ya canta con su
 * timbre y a su tiempo, pero el beat era SOLO de la base: ni la darbuka del árabe, ni la conga
 * de la salsa, ni el djembé del afrobeat entraban nunca. Y en la fusión real lo que más se
 * reconoce de un mundo, después de su voz, es su percusión de mano encima del pulso del otro.
 *
 * Cada módulo de percusión real de la casa (arabic-percussion, latin-percussion, celtic…)
 * SUSTITUYE al kit cuando SU género es el primario. Aquí no se sustituye nada: la base conserva
 * su batería entera y el alma añade su mano con su propio ciclo (el iqa del árabe rotando por
 * canción, el patrón de género del resto), como un invitado que toca su ritmo sobre el del
 * anfitrión. Se dispara desde el paso del secuenciador (como la tabla de asiandub y el bongó
 * de jungle: «la mano tiene su propio reloj»), así que cae en la rejilla aunque el charles de
 * la base no toque ahí.
 *
 * Reglas:
 *   · entra cuando el alma llega a 'escala' (≥ 30 % de alma) y crece con cantidadDeAlma;
 *   · calla cuando la base calla la batería (break sin bombo ni caja) y en el tacet final;
 *   · géneros con mano de verdad en la tabla; los electrónicos como alma ponen su BOMBO (la máquina);
 *     flamenco pone sus palmas de síntesis (no hay banco de cajón ni palmas en la casa);
 *   · bancos reales ya cacheados; si no, se precargan en segundo plano y hasta entonces silencio
 *     (nunca un sinte disfrazado).
 *
 * Knob: window.PERCUSION_DEL_ALMA = false. Diagnóstico: window.PercusionDelAlma.estado().
 */
(function () {
  'use strict';

  // Mano por género: bancos reales y el golpe (banco, nota, ganancia relativa) de cada rol del
  // patrón. Las notas son las mismas que usan los módulos de cada género (darbuka Dum 36 / Tak 38 /
  // riq 42; conga grave 55, bongó agudo 64/60; djembé 55/63/58).
  const MANO_POR_GENERO = {
    arabic:      { bancos: ['darbuka', 'framedrum'], golpes: { kick: ['framedrum', 36, 0.5], snare: ['darbuka', 38, 0.85], hihat: ['darbuka', 42, 0.42] }, ciclo: 'iqa' },
    asiandub:    { bancos: ['darbuka'], golpes: { snare: ['darbuka', 38, 0.7], hihat: ['darbuka', 42, 0.35] } },
    salsa:       { bancos: ['conga', 'bongo'], golpes: { kick: ['conga', 55, 0.8], snare: ['bongo', 64, 0.7], hihat: ['bongo', 60, 0.4] } },
    latin:       { bancos: ['conga', 'bongo'], golpes: { kick: ['conga', 55, 0.8], snare: ['bongo', 64, 0.7], hihat: ['bongo', 60, 0.4] } },
    afrobeats:   { bancos: ['djembe'], golpes: { kick: ['djembe', 55, 0.8], snare: ['djembe', 63, 0.7], hihat: ['djembe', 58, 0.4] } },
    world:       { bancos: ['djembe'], golpes: { kick: ['djembe', 55, 0.8], snare: ['djembe', 63, 0.7], hihat: ['djembe', 58, 0.4] } },
    indian:      { bancos: ['bongo'], golpes: { kick: ['bongo', 55, 0.7], snare: ['bongo', 64, 0.7], hihat: ['bongo', 60, 0.35] } },
    medieval:    { bancos: ['framedrum'], golpes: { kick: ['framedrum', 36, 0.7], snare: ['framedrum', 38, 0.5] } },
    celtic:      { bancos: ['framedrum'], golpes: { kick: ['framedrum', 36, 0.65], snare: ['framedrum', 38, 0.5] } },
    balkanbeats: { bancos: ['framedrum'], golpes: { kick: ['framedrum', 36, 0.7], snare: ['framedrum', 38, 0.55] } },   // el tapan, por el bendir
    // Flamenco: no hay banco de cajón ni de palmas en la casa; las palmas son las de SÍNTESIS del propio
    // flamenco (triggerFlamencoPalmas, las que suenan en su kit) sobre SU compás de palmas (fila clap).
    flamenco:    { bancos: [], golpes: { clap: ['sinte:palmas', 0, 0.55] } },
  };
  const NIVEL_MINIMO = 'escala';

  let ultimoBomboDeLaMaquinaEn = -Infinity;   // hora de audio del último bombo de la máquina que sonó
  const estadoDiagnostico = { golpes: 0, ultimoAlma: null, ultimoMotivoDeSilencio: null };

  function normalizar(genero) { return String(genero || '').toLowerCase().replace(/\s+/g, ''); }

  // LA MÁQUINA DEL ALMA (2026-10-06, caso espejo: base de banda, alma electrónica): el 4x4 entraba por
  // un DADO por compás (run-bar, prob = edmAmount) — un compás techno, otro jazz: la interferencia que
  // el reparto quería evitar. Con reparto activo el dado se apaga y la máquina pone su bombo como CAPA
  // constante sobre la batería de la base (su sub y su bombeo ya entran por genre-fusion). El bombo
  // sale por el worklet de batería con el carácter neutro; si el worklet no está, silencio.
  //
  // EL CHARLES Y LAS PALMAS DE LA MÁQUINA (2026-10-11, «lo eléctrico no se nota mucho al 50 %»): con el bombo
  // solo, la máquina no se distinguía de un bombo de banda más gordo. Lo que hace club un compás de rock es el
  // charles ABIERTO a contratiempo (el «tss» entre bombos, que el charles cerrado de la banda no toca) y la
  // palma sobre la caja. Filas propias, no las del alma: su charles a corcheas DOBLARÍA al de la banda.
  // Y cada bombo bombea la pista `maquina` (maquina-del-alma.js), que es la que respira con él.
  const CONTRATIEMPO = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0];
  const MAQUINA = {
    bancos: [],
    golpes: { kick: ['worklet:kick', 0, 0.8], hihat: ['worklet:charles-abierto', 0, 0.55], clap: ['worklet:clap', 0, 0.5] },
    filas: { hihat: CONTRATIEMPO },
  };
  // LA CHAPA DE LA MÁQUINA DE FÁBRICA (2026-11-04, el usuario: «acústico + industrial: chapas, martillo y guitarras
  // apagados»; «industrial era el mejor para mezclar por sus chapas, martillazos y campanadas»). Medido (track-balance
  // --alma=industrial, tres canciones): sobre una base de banda la mezcla no tiene pista perc —la chapa vive en la pista
  // perc de industrial, que la base no trae— y de industrial solo llegaba el stab de la pista `maquina`. Con industrial,
  // hardtechno o gabber de alma, la máquina trae además su chapa: el martillazo (metal-perc 60, ihit-6) en el 2 y el 4,
  // donde la banda pone la caja, y el cencerro (97) a contratiempo una de cada dos veces. 11-04: el martillo se turna entre
  // ihit-1, ihit-3 e ihit-5 (34, 44, 55), los que el usuario eligió oyendo el banco; la de 60 queda fuera. Banco real: hasta que esté
  // cacheado, la máquina entera espera (bancosListos), como cualquier mano del alma.
  // El martillo a 1,5 (+3,5 dB sobre el 1 inicial, 11-04: «sube el martillo un poco más en la mezcla»).
  const MARTILLO_EN_LA_CAJA = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
  const CENCERRO_A_CONTRATIEMPO = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0];
  const MAQUINA_DE_CHAPA = {
    bancos: ['metal-perc'],
    golpes: Object.assign({}, MAQUINA.golpes, { martillo: ['metal-perc', [34, 44, 55], 1.5], cencerro: ['metal-perc', 97, 0.6] }),
    filas: Object.assign({}, MAQUINA.filas, { martillo: MARTILLO_EN_LA_CAJA, cencerro: CENCERRO_A_CONTRATIEMPO }),
  };
  const ALMAS_DE_CHAPA = /^(industrial|hardtechno|gabber)$/;
  // UN SOLO BOMBO ENTRE DOS MÁQUINAS (2026-12-27). El bombo de la máquina se pensó para una base de BANDA, que no tiene
  // 4x4; nadie miraba la base, y en house + techno sonaban dos bombos en el mismo paso (el invitado, más fuerte), y en
  // techno + drum and bass el roto encima del recto. Sobre una base de máquina el pulso es suyo: el invitado conserva
  // charles, palmas y chapa, que es por donde se le reconoce.
  const sinBombo = (mano) => {
    const { kick: _bomboQueCede, ...golpes } = mano.golpes;
    return { ...mano, golpes };
  };
  const MAQUINA_SIN_BOMBO = sinBombo(MAQUINA);
  const MAQUINA_DE_CHAPA_SIN_BOMBO = sinBombo(MAQUINA_DE_CHAPA);
  function esDeMaquina(genero) {
    return !!(window.EdmEngine && typeof window.EdmEngine.isEdmGenre === 'function' && window.EdmEngine.isEdmGenre(genero));
  }

  function manoDelAlma() {
    if (window.PERCUSION_DEL_ALMA === false || !window.RepartoDePapeles) return null;
    if (!window.RepartoDePapeles.almaLlegaA(NIVEL_MINIMO)) return null;
    const reparto = window.RepartoDePapeles.actual();
    const alma = normalizar(reparto.alma);
    const baseConSuBombo = esDeMaquina(normalizar(reparto.base));
    const mano = MANO_POR_GENERO[alma] || (ALMAS_DE_CHAPA.test(alma) && window.CHAPA_DE_LA_MAQUINA !== false
      ? (baseConSuBombo ? MAQUINA_DE_CHAPA_SIN_BOMBO : MAQUINA_DE_CHAPA)
      : (esDeMaquina(alma) ? (baseConSuBombo ? MAQUINA_SIN_BOMBO : MAQUINA) : null));
    return mano ? { alma, mano, cantidad: Number(reparto.cantidadDeAlma) || 0 } : null;
  }

  function bancosListos(mano) {
    if (typeof window.isBankCached !== 'function') return false;
    if (typeof window.honestModeBlocksRealSamples === 'function' && window.honestModeBlocksRealSamples()) return false;
    const faltan = mano.bancos.filter((banco) => !window.isBankCached(banco));
    if (!faltan.length) return true;   // también la mano sin bancos (palmas de síntesis)
    // La precarga es «última gana»: un cambio de género la corta a medias. Se vuelve a pedir cada vez
    // que no hay ninguna en vuelo (medido headless: la primera petición se cancelaba y la mano callaba
    // para siempre). Una por tanda de bancos y sin apilar peticiones.
    const enVuelo = (typeof window.precargasDeBancosActivas === 'function') ? window.precargasDeBancosActivas() : 0;
    if (enVuelo === 0 && typeof window.preloadInstrumentBanks === 'function') {
      try { const promesa = window.preloadInstrumentBanks(faltan); if (promesa && promesa.catch) promesa.catch(() => {}); } catch (e) { window.RedDeFallos?.avisar(e, 'precargar la mano del alma'); }
    }
    return false;
  }

  // El ciclo que toca la mano: el iqa del árabe (rota por canción, como en arabic-rhythms) o el
  // patrón de género de la tabla de patrones. Devuelve { kick, snare, hihat } de 16 pasos o null.
  function cicloDe(alma, mano) {
    if (mano.ciclo === 'iqa' && window.ARABIC_IQAAT) {
      const nombres = Object.keys(window.ARABIC_IQAAT).filter((nombre) => nombre !== 'samai');   // el 10/8 es de su canción entera
      if (nombres.length) {
        const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
        return window.ARABIC_IQAAT[nombres[cancion % nombres.length]] || null;
      }
    }
    const patrones = window.AUTO_COMPOSER_GENRE_PATTERNS || {};
    const delGenero = patrones[alma] || null;
    return (delGenero && mano.filas) ? Object.assign({}, delGenero, mano.filas) : delGenero;
  }

  // La base calla la batería (break sin bombo ni caja): la mano también.
  function laBaseTocaBateria() {
    const patrones = (window.state || {}).patterns || {};
    const hay = (fila) => Array.isArray(fila) && fila.some((v) => Number(v) > 0);
    return hay(patrones.kick) || hay(patrones.snare);
  }

  function disparar(seqStep, time) {
    const estado = window.state || {};
    if (estado.__songFinalTacet) return 0;
    // Con ?solo= (escucha.html) calla salvo que pidan la percusión: parte de sus golpes va por el worklet, fuera de la mordaza.
    if (estado.soloed instanceof Set && estado.soloed.size > 0 && !estado.soloed.has('perc')) { estadoDiagnostico.ultimoMotivoDeSilencio = 'solo de otra pista'; return 0; }
    const invitado = manoDelAlma();
    if (!invitado) { estadoDiagnostico.ultimoMotivoDeSilencio = 'sin alma con mano'; return 0; }
    estadoDiagnostico.ultimoAlma = invitado.alma;
    if (!bancosListos(invitado.mano)) { estadoDiagnostico.ultimoMotivoDeSilencio = 'bancos sin cachear'; return 0; }
    if (!laBaseTocaBateria()) { estadoDiagnostico.ultimoMotivoDeSilencio = 'la base calla la batería'; return 0; }
    const ciclo = cicloDe(invitado.alma, invitado.mano);
    if (!ciclo) { estadoDiagnostico.ultimoMotivoDeSilencio = 'sin ciclo'; return 0; }
    const contextoDeAudio = window.audioCtx;
    if (!contextoDeAudio || !window.PercusionDeMuestras) return 0;
    const pasos = window.STEPS || 16;
    const paso = ((Number(seqStep) || 0) % pasos + pasos) % pasos;
    // Entra con el alma: al 30 % se insinúa, al 50 % está entera. Nunca por encima del kit de la base.
    const nivel = Math.max(0, Math.min(1, (invitado.cantidad - 0.6) / 0.4 + 0.45));
    // Nivel base 2 (2026-10-07, medido con sonda y WAV: a 1 la mano quedaba ~22 dB por debajo del conjunto,
    // demasiado para distinguirla en un techno; el usuario pidió el doble). PERCUSION_DEL_ALMA_GAIN lo escala.
    const nivelDelUsuario = 2 * (Number.isFinite(Number(window.PERCUSION_DEL_ALMA_GAIN)) ? Number(window.PERCUSION_DEL_ALMA_GAIN) : 1);
    let golpes = 0;
    for (const rol of Object.keys(invitado.mano.golpes)) {
      const fila = ciclo[rol];
      const valor = Array.isArray(fila) ? Number(fila[paso % fila.length]) || 0 : 0;
      if (valor <= 0) continue;
      // Valores fraccionarios (0,35) son probabilidad, como en el kit de la base.
      if (valor < 1 && Math.random() >= valor) continue;
      const [banco, notaDelGolpe, ganancia] = invitado.mano.golpes[rol];
      // Una lista de notas se turna golpe a golpe (el martillo: ihit-1, ihit-3 e ihit-5, 11-04).
      const midi = Array.isArray(notaDelGolpe) ? notaDelGolpe[(estadoDiagnostico.golpes + golpes) % notaDelGolpe.length] : notaDelGolpe;
      const acento = (paso % 4 === 0) ? 1 : 0.86;
      const fuerza = ganancia * acento * nivel * nivelDelUsuario;
      if (banco === 'worklet:kick') {
        if (typeof window.triggerDrumViaWorklet !== 'function') { estadoDiagnostico.ultimoMotivoDeSilencio = 'sin worklet'; continue; }
        if (!window.triggerDrumViaWorklet('kick', time, fuerza, { tune: 1, boom: 0.6 })) { estadoDiagnostico.ultimoMotivoDeSilencio = 'worklet no listo'; continue; }
        ultimoBomboDeLaMaquinaEn = Number(time) || 0;
        if (window.MaquinaDelAlma) window.MaquinaDelAlma.bombear(time);
      } else if (banco === 'worklet:charles-abierto' || banco === 'worklet:clap') {
        if (typeof window.triggerDrumViaWorklet !== 'function') continue;
        const golpeDelWorklet = banco === 'worklet:clap' ? 'clap' : 'hihat';
        if (!window.triggerDrumViaWorklet(golpeDelWorklet, time, fuerza, golpeDelWorklet === 'hihat' ? { openness: 0.7 } : {})) continue;
      } else if (banco === 'sinte:palmas') {
        if (typeof window.triggerFlamencoPalmas !== 'function') continue;
        const canalDeClap = (estado.channels && estado.channels.clap && estado.channels.clap.input) || window.drumsBus || window.masterBus;
        window.triggerFlamencoPalmas(contextoDeAudio, canalDeClap, time, fuerza);
      } else {
        window.PercusionDeMuestras.tocarBuffer(banco, midi, time, fuerza, 0, contextoDeAudio);
      }
      golpes += 1;
    }
    estadoDiagnostico.golpes += golpes;
    estadoDiagnostico.ultimoMotivoDeSilencio = golpes ? null : 'paso sin golpe';
    return golpes;
  }

  /** ¿Está sonando el bombo de la máquina sobre la batería de la base? (real-drum-samples le cede el grave) */
  function laMaquinaPoneElBombo() {
    const invitado = manoDelAlma();
    // Solo si el bombo de la máquina ha SONADO hace poco: en el móvil el worklet está apagado y el kit no
    // puede perder su grave por un bombo que no suena.
    const ahora = Number(window.audioCtx && window.audioCtx.currentTime) || 0;
    return !!(invitado && (invitado.mano === MAQUINA || invitado.mano === MAQUINA_DE_CHAPA) && ahora - ultimoBomboDeLaMaquinaEn < 2 && laBaseTocaBateria());
  }

  function estado() {
    const invitado = manoDelAlma();
    return Object.assign({}, estadoDiagnostico, { activo: !!invitado, alma: invitado ? invitado.alma : null,
      bancos: invitado ? invitado.mano.bancos.map((b) => b + (window.isBankCached && window.isBankCached(b) ? '✓' : '…')) : [] });
  }

  window.PercusionDelAlma = { disparar, estado, laMaquinaPoneElBombo, MANO_POR_GENERO };
})();

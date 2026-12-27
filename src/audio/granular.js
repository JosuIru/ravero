/**
 * COLCHÓN GRANULAR — el pad hecho con el material que ya suena (frente 6 del plan de síntesis,
 * docs/PLAN-SINTESIS-2026-09-09.md).
 * ============================================================================
 * Los colchones de cine, ingravidez, ambient y palimpsesto los hace hoy una sierra filtrada. Lo
 * que usan los discos de ese repertorio es GRANULAR: coger un trozo de 60-100 ms de un cello, un
 * coro o un órgano y repetirlo miles de veces con ventana, desafinado y esparcido — una nube que
 * conserva el TIMBRE del instrumento real y no tiene ataque ni fin. Aquí la materia prima es
 * gratis: los buffers del banco que ya está cargado para ese género.
 *
 * POR QUÉ ES UNA CAPA Y NO UN MOTOR DE VOZ. Un grano es un AudioBufferSourceNode; a 20 granos por
 * segundo, una nota de pad de cuatro segundos serían ochenta nodos. Como CAPA —igual que el drone
 * o la tanpura— basta con programar un compás por delante: dos o tres granos vivos a la vez, coste
 * despreciable. Y encaja con lo que es: un fondo continuo que respira con la armonía, no una nota.
 *
 * CÓMO: cada grano es un trozo del buffer leído desde una posición que AVANZA MUY DESPACIO por el
 * sostenido (o se congela), con playbackRate para llevarlo a una nota del acorde vivo, ventana de
 * Hann hecha con la ganancia (sin ventana, cada grano es un clic), paneo aleatorio y desafinación
 * de unos cents. La nube sigue la armonía: las alturas salen de la tónica y los grados de la
 * escala viva, no de una lista fija.
 *
 * OJO A LA LECCIÓN DE LA ATMÓSFERA CONGELADA (memoria `atmo-congelada`): un fondo quieto perdió el
 * A/B contra la síntesis. Aquí la nube TIENE que moverse: la posición deriva, las alturas rotan
 * por el acorde y la densidad respira con la fase macro. Si suena estático, es que está mal.
 *
 * Knobs de lectura: GRANULAR (false apaga), GRANULAR_NIVEL (def 0,3), GRANULAR_DENSIDAD
 * (granos/s, def 16), GRANULAR_GRANOS_MAX (solapados a la vez; def 64 escritorio / 24 móvil).
 * Diagnóstico: window.Granular.estado().
 */
(function () {
  'use strict';

  // Géneros con colchón granular y su carácter: cuánto dura el grano, cuánto deriva la lectura,
  // qué registro ocupa la nube y cuánto pesa. Solo donde el colchón ES el género.
  const PERFILES = {
    cinematic: { grano: 0.11, deriva: 0.05, registro: [48, 74], densidad: 18, nivel: 0.34, detune: 9 },
    ingravidez: { grano: 0.14, deriva: 0.03, registro: [55, 84], densidad: 14, nivel: 0.3, detune: 12 },
    ambient: { grano: 0.13, deriva: 0.035, registro: [52, 80], densidad: 15, nivel: 0.3, detune: 11 },
    newage: { grano: 0.13, deriva: 0.03, registro: [55, 82], densidad: 13, nivel: 0.26, detune: 9 },
    palimpsesto: { grano: 0.08, deriva: 0.09, registro: [50, 78], densidad: 20, nivel: 0.32, detune: 14 },
    orchestral: { grano: 0.12, deriva: 0.04, registro: [46, 72], densidad: 16, nivel: 0.22, detune: 7 },
    // GÉNEROS VIRTUALES (2026-09-09, cazado el mismo día de estrenar la capa): sueño y órbita
    // se reescriben a 'ingravidez' en el setter, así que SIN estas filas heredaban su nube — en
    // sueño, un género cuyo diseño entero es "el silencio ES parte de la música de dormir", y en
    // órbita, que es club. Se alcanzan por claveGeneroVirtual, como manda el patrón de la casa.
    //   · sueño: granos LARGOS, muy pocos y flojos — respiración, no textura. La nube no puede
    //     ser lo más audible de una música para dormirse.
    //   · órbita: APAGADO (el centro es del pulso, no de una nube).
    sueno: { grano: 0.5, deriva: 0.012, registro: [55, 79], densidad: 4, nivel: 0.13, detune: 7 },
    orbita: { apagado: true },
    // TECHNO (2026-09-16): la ESTELA DEL PROCESO — sin banco real, la fuente es el golpe FM de la
    // canción calculado en un buffer (estela-del-proceso.js). Granos cortos y deriva rápida: el timbre
    // recorre del metal al seno. Nivel y densidad por fase los fija la estela, no la tabla de abajo.
    techno: { grano: 0.07, deriva: 0.12, registro: [57, 81], densidad: 14, nivel: 0.2, detune: 6, fuente: 'estela' },
  };

  const capaPorCtx = new WeakMap();   // ctx → { salida, granos:Set, posicion, hastaCompas }
  const contadores = { granos: 0, compases: 0, sinBuffer: 0 };

  function num(nombre, def, min, max) {
    const v = Number(window[nombre]);
    return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
  }
  function perfilDe(genero) {
    if (window.GRANULAR === false) return null;
    const clave = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(PERFILES, String(genero || '').toLowerCase())
      : String(genero || '').toLowerCase();
    const perfil = PERFILES[clave] || null;
    return (perfil && perfil.apagado) ? null : perfil;
  }
  function topeDeGranos() {
    const movil = (typeof window.isRealMobileAudioDevice === 'function')
      ? window.isRealMobileAudioDevice()
      : (typeof window.IS_MOBILE_DEVICE !== 'undefined' && window.IS_MOBILE_DEVICE);
    return num('GRANULAR_GRANOS_MAX', movil ? 24 : 64, 4, 256);
  }

  /** Un buffer del banco cargado: el que más cerca esté del centro del registro de la nube. */
  function bufferFuente(registro) {
    // SIN `window.`: es un `let` de script (app.js), un global léxico que no cuelga de window. Con el
    // prefijo salía undefined siempre y el colchón de todos los géneros de banco nunca sonó, solo la
    // estela de techno, que trae su propia fuente. El `typeof` protege del arnés sin app.js.
    const mapa = typeof instrumentSampleMap !== 'undefined' ? instrumentSampleMap : null;
    if (!Array.isArray(mapa) || !mapa.length) return null;
    const centro = (registro[0] + registro[1]) / 2;
    let mejor = null;
    let mejorDist = Infinity;
    for (const z of mapa) {
      if (!z || !z.buffer || !Number.isFinite(z.midi)) continue;
      // solo zonas con material suficiente para sacar granos del sostenido
      const dur = Number(z.playEndSec ?? z.buffer.duration) - Number(z.playStartSec ?? 0);
      if (!(dur > 0.35)) continue;
      const d = Math.abs(z.midi - centro);
      if (d < mejorDist) { mejorDist = d; mejor = z; }
    }
    return mejor;
  }

  /**
   * Alturas de la nube: la tríada del acorde que suena AHORA, montada por terceras sobre la escala
   * viva. La banda publica una raíz de acorde que ya lleva la modulación, y la escala se cuenta desde
   * la tónica viva (frase + keyShift). Montar la escala sobre la raíz, como se hacía, daba un acorde
   * ajeno en cuanto la armonía salía del I: en el III de La menor la nube cantaba Do-Mi♭-Sol contra el
   * mi natural de la banda. Una raíz fuera de la escala, o una escala de menos de siete notas, no tienen
   * terceras fiables: ahí la nube se queda en raíz y quinta.
   */
  function alturasDeLaNube(registro) {
    const st = window.state || {};
    const modulo12 = (semitonos) => ((semitonos % 12) + 12) % 12;
    const tonicaViva = (Number(st.autoComposerPhraseRoot) || 55) + (Number(st.autoComposerKeyShift) || 0);
    const raizPublicada = st.autoComposerBandChordRoot == null ? NaN : Number(st.autoComposerBandChordRoot);   // null no es Do
    const raizDelAcorde = Math.round(Number.isFinite(raizPublicada) ? raizPublicada : tonicaViva);
    const grados = (typeof window.gradosDeEscalaViva === 'function')
      ? window.gradosDeEscalaViva('granular') : [0, 2, 4, 5, 7, 9, 11];
    const gradoDeLaRaiz = modulo12(raizDelAcorde - tonicaViva);
    const sitioEnLaEscala = grados.length >= 7 ? grados.indexOf(gradoDeLaRaiz) : -1;
    const intervalosDelAcorde = sitioEnLaEscala < 0
      ? [0, 7]
      : [0, 2, 4].map((saltos) => modulo12(grados[(sitioEnLaEscala + saltos) % grados.length] - gradoDeLaRaiz));
    const notas = [];
    for (let octava = -4; octava <= 4; octava += 1) {
      for (const intervalo of intervalosDelAcorde) {
        const altura = raizDelAcorde + octava * 12 + intervalo;
        if (altura >= registro[0] && altura <= registro[1]) notas.push(altura);
      }
    }
    return notas.length ? notas : [Math.round((registro[0] + registro[1]) / 2)];
  }

  function construirCapa(ctx) {
    // Solo buses DEL MISMO contexto (2026-09-17, informe: "cannot connect to an AudioNode belonging to a
    // different audio context" en setGranularForBar): con el export offline o tras reconstruir el grafo,
    // window.musicBus puede ser de otro AudioContext y el connect revienta.
    // busDelContexto elige igual (el del mismo contexto o destination) y además respeta ?solo=: la nube de granos se
    // colaba sobre la pista aislada de escucha.html.
    const out = window.busDelContexto(ctx, window.musicBus, window.masterBus);
    const salida = ctx.createGain();
    salida.gain.value = 0.0001;
    const paso = ctx.createBiquadFilter(); paso.type = 'highpass'; paso.frequency.value = 90;
    const techo = ctx.createBiquadFilter(); techo.type = 'lowpass'; techo.frequency.value = 7000;
    salida.connect(paso); paso.connect(techo); techo.connect(out);
    return { salida, paso, techo, granos: new Set(), finesDeGranos: [], posicion: null, hasta: 0, zona: null };
  }

  function pararCapa(ctx) {
    const capa = capaPorCtx.get(ctx);
    if (!capa) return;
    // Ya, y cancelando el nivel que el compás siguiente dejó programado (si no, la nube se reabriría al llegar su 1).
    try {
      if (window.RejillaDelCompas) window.RejillaDelCompas.programarObjetivo(capa.salida.gain, 0.0001, ctx, 0.5);
      else capa.salida.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.5);
    } catch (e) { void e; }
    setTimeout(() => {
      for (const n of [capa.salida, capa.paso, capa.techo]) { try { n.disconnect(); } catch (e) { void e; } }
    }, 2500);
    capaPorCtx.delete(ctx);
  }

  function programarGrano(ctx, capa, zona, perfil, cuando, midi, nivelGrano) {
    // EL TOPE ES DE GRANOS A LA VEZ, NO DE GRANOS POR COMPÁS. Se programa un compás por delante, así que
    // contar lo programado y aún sin acabar cortaba el final del compás: 18 granos/s a 60 bpm son 76 de
    // golpe, por encima de los 64 de escritorio, y en móvil la nube callaba desde el segundo 1,3. Lo que
    // cuesta CPU es lo que suena junto, y eso se mira en el instante en que entra cada grano.
    const dur = perfil.grano * (0.75 + AzarDeAudio.tirar() * 0.5);
    capa.finesDeGranos = capa.finesDeGranos.filter((finDelGrano) => finDelGrano > cuando);
    if (capa.finesDeGranos.length >= topeDeGranos()) return;
    const src = ctx.createBufferSource();
    src.buffer = zona.buffer;
    const g = ctx.createGain();
    const pan = ctx.createStereoPanner();
    pan.pan.value = (AzarDeAudio.tirar() * 2 - 1) * 0.75;
    // La grabación que se desvía de su nota vuelve a su sitio, como en el sampler (AFINA_CADA_MUESTRA): el
    // detune de abajo es esparcido alrededor de la altura, y sin esto el centro de la nube quedaba hasta
    // ±50 cents fuera de la armonía. Las zonas de la estela no traen el campo: corrección 0.
    const centsDeLaZona = window.AFINA_CADA_MUESTRA === false ? 0 : (Number(zona.centsDeAfinacion) || 0);
    const semis = midi - (Number(zona.midi) || midi) - centsDeLaZona / 100;
    src.playbackRate.value = Math.max(0.15, Math.min(6, Math.pow(2, semis / 12)));
    src.detune.value = (AzarDeAudio.tirar() * 2 - 1) * perfil.detune;
    // Ventana de Hann con la ganancia: sin esto cada grano entra y sale con un clic.
    g.gain.setValueAtTime(0.0001, cuando);
    g.gain.linearRampToValueAtTime(nivelGrano, cuando + dur * 0.5);
    g.gain.linearRampToValueAtTime(0.0001, cuando + dur);
    src.connect(g); g.connect(pan); pan.connect(capa.salida);
    // La lectura vive en el sostenido de la zona y AVANZA muy despacio (deriva): una nube
    // congelada pierde contra la síntesis (memoria atmo-congelada), así que esto se mueve.
    const ini = Number(zona.playStartSec ?? 0);
    const fin = Number(zona.playEndSec ?? zona.buffer.duration);
    const largo = Math.max(0.05, fin - ini - perfil.grano);
    if (capa.posicion == null) capa.posicion = ini + largo * 0.25;
    capa.posicion += perfil.deriva * perfil.grano;
    if (capa.posicion > ini + largo) capa.posicion = ini + largo * 0.15;
    const desde = Math.max(0, Math.min(fin - 0.02, capa.posicion + (AzarDeAudio.tirar() - 0.5) * 0.03));
    try { src.start(cuando, desde, dur * src.playbackRate.value); } catch (e) { return; }
    capa.granos.add(src);
    capa.finesDeGranos.push(cuando + dur);
    contadores.granos += 1;
    src.onended = () => {
      capa.granos.delete(src);
      for (const n of [src, g, pan]) { try { n.disconnect(); } catch (e) { void e; } }
    };
  }

  /**
   * Por compás (run-bar, junto al drone y la tanpura): enciende, alimenta o apaga la nube.
   * Programa granos hasta un compás por delante — nunca más, para que un cambio de género o de
   * acorde no deje sonando material viejo.
   */
  function setGranularForBar() {
    const ctx = window.audioCtx;
    if (!ctx) return;
    const st = window.state || {};
    const perfil = perfilDe(st.autoComposerGenre);
    if (!perfil || window.__VOZ_ECONOMICA) { if (capaPorCtx.has(ctx)) pararCapa(ctx); return; }
    let capa = capaPorCtx.get(ctx);
    if (!capa) { capa = construirCapa(ctx); capaPorCtx.set(ctx, capa); }
    const zona = perfil.fuente === 'estela'
      ? (window.EstelaDelProceso ? window.EstelaDelProceso.zonaParaLaNube(ctx) : null)
      : bufferFuente(perfil.registro);
    if (!zona) { contadores.sinBuffer += 1; return; }
    if (capa.zona !== zona) { capa.zona = zona; capa.posicion = null; }   // banco nuevo: relee
    // Nivel con la fase macro: la nube respira con la canción en vez de ser una manta fija.
    const fase = String(st.autoComposerMacroPhase || 'groove').toLowerCase();
    const faseDeEstela = (perfil.fuente === 'estela' && window.EstelaDelProceso) ? window.EstelaDelProceso.perfilDeFase(fase) : null;
    const porFase = faseDeEstela ? faseDeEstela.nivel
      : (fase === 'peak' ? 1.15 : (fase === 'break' || fase === 'intro' ? 0.6 : (fase === 'outro' ? 0.5 : 1)));
    const nivel = perfil.nivel * num('GRANULAR_NIVEL', 1, 0, 2) * porFase;
    // EL COMPÁS SIGUIENTE EMPIEZA EN SU 1, NO «YA» (2026-11-06). run-bar compone por delante del audio: con
    // currentTime, la nube cambiaba de acorde y de nivel ~250 ms antes del compás (hasta 1,1 s con el colchón
    // grande; sonda automatizacion-adelantada). Base = RejillaDelCompas.instante (currentTime fuera de la composición).
    const base = window.RejillaDelCompas ? window.RejillaDelCompas.instante(ctx) : ctx.currentTime;
    if (window.RejillaDelCompas) window.RejillaDelCompas.comoGesto(() => window.RejillaDelCompas.programarObjetivo(capa.salida.gain, Math.max(0.0001, nivel), ctx, 0.35));
    else capa.salida.gain.setTargetAtTime(Math.max(0.0001, nivel), ctx.currentTime, 0.35);
    // Programar el compás siguiente
    const bpm = Math.max(40, Math.min(220, Number(st.bpm) || 120));
    const compas = (60 / bpm) * 4;
    const densidad = num('GRANULAR_DENSIDAD', perfil.densidad * (faseDeEstela ? faseDeEstela.densidad : 1), 2, 60);
    const paso = 1 / densidad;
    const notas = alturasDeLaNube(perfil.registro);
    const desde = Math.max(ctx.currentTime + 0.02, capa.hasta);
    // Hasta el final de ESE compás: lo que se programaba un 5 % de más ya lo cubre el adelanto de run-bar, y con la
    // base en el 1 metía el acorde viejo en la cabeza del compás siguiente.
    const hasta = base > ctx.currentTime + 0.02 ? base + compas : ctx.currentTime + compas * 1.05;
    let i = 0;
    for (let t = desde; t < hasta; t += paso * (0.7 + AzarDeAudio.tirar() * 0.6)) {
      const midi = notas[(i + Math.floor(AzarDeAudio.tirar() * 2)) % notas.length];
      programarGrano(ctx, capa, zona, perfil, t, midi, 0.5 + AzarDeAudio.tirar() * 0.5);
      i += 1;
    }
    capa.hasta = hasta;
    contadores.compases += 1;
  }

  function estado() {
    const ctx = window.audioCtx;
    const capa = ctx ? capaPorCtx.get(ctx) : null;
    return Object.assign({
      activa: window.GRANULAR !== false,
      generos: Object.keys(PERFILES),
      vivos: capa ? capa.granos.size : 0,
      fuente: capa && capa.zona ? (capa.zona.name || capa.zona.midi) : null,
      tope: topeDeGranos(),
    }, contadores);
  }

  window.Granular = { setGranularForBar, estado, PERFILES };
})();

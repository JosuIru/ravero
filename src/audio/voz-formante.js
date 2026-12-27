/**
 * VOZ POR FORMANTES — la familia de sonido que no existía (frente 1 del plan de síntesis,
 * docs/PLAN-SINTESIS-2026-09-09.md).
 * ============================================================================
 * El motor no tenía nada de voz: ni coro de trance, ni el "ah" de house, ni el "ooh" de gospel.
 * Es la ausencia que más se nota frente a un disco real. Sin letra: solo vocales.
 *
 * CÓMO, CON NODOS NATIVOS: la voz de síntesis de trigger-one-shot sigue poniendo la fuente
 * (osc1/osc2 en sierra, con el unísono, el drift y el spread del frente 0) y la envolvente; este
 * módulo pone el TRACTO VOCAL: cuatro filtros paso-banda en paralelo (F1-F4) con las frecuencias,
 * anchuras y niveles de cada vocal (tablas clásicas de Peterson-Barney / Csound, voz de tenor),
 * más la aspiración (ruido filtrado que entra por el mismo tracto) y el vibrato con entrada
 * retardada (una voz real no vibra desde el primer instante). Y el MORPH: la vocal se mueve
 * dentro de la nota ("ah"→"oh") moviendo los formantes con setTargetAtTime, que es lo que
 * distingue una voz de un órgano de vocales.
 *
 * Contrato: `construir(ctx, cfgVoz, tiempo, duracion)` → { entrada, salida, vibratoProfundidad,
 * nodos }. El llamador conecta sus osciladores a `entrada`, `salida` sigue por su cadena normal
 * (pan → gain → filtro → bus), conecta `vibratoProfundidad` a los detune que quiera vibrar y
 * suelta `nodos` en el final de la nota. Todo por voz: 4 biquads, ~6 ganancias, 1 LFO.
 *
 * Knobs de lectura: VOZ_FORMANTE (false apaga: el preset suena como sierra normal),
 * VOZ_FORMANTE_ASPIRACION (multiplicador, def 1), VOZ_FORMANTE_VIBRATO (multiplicador, def 1).
 */
(function () {
  'use strict';

  // F1..F4 en Hz · niveles en dB · anchuras en Hz (tenor). 'ah' y 'oh' son las corales.
  const VOCALES = {
    a: { f: [650, 1080, 2650, 2900], db: [0, -6, -7, -8], bw: [80, 90, 120, 130] },
    e: { f: [400, 1700, 2600, 3200], db: [0, -14, -12, -14], bw: [70, 80, 100, 120] },
    i: { f: [290, 1870, 2800, 3250], db: [0, -15, -18, -20], bw: [40, 90, 100, 120] },
    o: { f: [400, 800, 2600, 2800], db: [0, -10, -12, -12], bw: [70, 80, 100, 130] },
    u: { f: [350, 600, 2700, 2900], db: [0, -20, -17, -14], bw: [40, 60, 100, 120] },
    ah: { f: [600, 1040, 2250, 2450], db: [0, -7, -9, -9], bw: [60, 70, 110, 120] },
    oh: { f: [420, 780, 2400, 2700], db: [0, -9, -11, -11], bw: [50, 70, 100, 120] },
    ooh: { f: [340, 620, 2500, 2800], db: [0, -16, -15, -14], bw: [40, 60, 100, 120] },
  };
  const dbAGanancia = (db) => Math.pow(10, db / 20);
  const contadores = { voces: 0, silabas: {} };

  function tablaDe(nombre) { return VOCALES[String(nombre || 'a').toLowerCase()] || VOCALES.a; }

  // SÍLABAS, NO SOLO VOCALES (2026-10-28). Un coro de fondo que solo dice «aaa» es un órgano de
  // vocales con vibrato; lo que lo hace gente es que ARTICULA: entra con una consonante blanda y
  // abre a la vocal. Idea tomada de las librerías de coros sampleados, hecha a nuestra manera:
  // sin letra ni fonemas grabados, solo el GESTO de la boca sobre el mismo tracto de cuatro
  // formantes —la consonante es el punto de partida de los formantes y una boca medio cerrada
  // que se abre—. Sutil a propósito: la consonante dura 30-90 ms y no suena por encima de la
  // vocal; se nota como «cantan algo», no como «dicen algo».
  //
  // Cada consonante: dónde arrancan F1-F4 (Hz), cuánto deja salir la boca cerrada (`apertura`,
  // fracción del nivel), cuánto tarda en abrir (`dur`, s), el techo de ataque que pide (una
  // consonante bajo un ataque de 260 ms no se oye: se le acorta, nunca se alarga) y, en las
  // oclusivas, un chasquido de aire filtrado.
  const CONSONANTES = {
    m: { f: [260, 1000, 2300, 2700], apertura: 0.32, dur: 0.09, ataqueMax: 0.12 },
    n: { f: [280, 1500, 2500, 3100], apertura: 0.36, dur: 0.07, ataqueMax: 0.10 },
    w: { f: [300, 620, 2200, 2600], apertura: 0.62, dur: 0.09, ataqueMax: 0.10 },
    l: { f: [360, 1250, 2650, 3050], apertura: 0.55, dur: 0.06, ataqueMax: 0.07 },
    d: { f: [320, 1650, 2600, 3300], apertura: 0.22, dur: 0.035, ataqueMax: 0.035, chasquido: { hz: 3400, nivel: 0.16 } },
  };
  // Las sílabas que usamos: consonante + vocal (+ hacia dónde se mueve la vocal dentro de la nota).
  const SILABAS = {
    oh: { vocal: 'oh' }, ah: { vocal: 'ah' }, ooh: { vocal: 'ooh' },
    wah: { consonante: 'w', vocal: 'ah' }, wo: { consonante: 'w', vocal: 'oh' },
    doo: { consonante: 'd', vocal: 'ooh' }, dah: { consonante: 'd', vocal: 'ah', morph: 'oh' },
    la: { consonante: 'l', vocal: 'a', morph: 'ah' }, nah: { consonante: 'n', vocal: 'ah' },
    mah: { consonante: 'm', vocal: 'ah', morph: 'oh' }, moh: { consonante: 'm', vocal: 'oh', morph: 'ooh' },
  };
  // El ciclo de cada género: qué canta el coro acorde tras acorde. Las vocales sueltas son el
  // respiro entre sílabas (no todo ataque articula: eso sería un tic). Las electrónicas no están
  // a propósito: su «ah» de pad es su idioma y se queda como estaba.
  const CICLO_POR_GENERO = {
    gospel: ['oh', 'wah', 'oh', 'ah'],
    soul: ['doo', 'ooh', 'dah', 'ooh'], rnb: ['ooh', 'doo', 'ooh', 'wah'], funk: ['dah', 'ooh', 'doo', 'ooh'],
    rock: ['oh', 'wo', 'oh', 'ah'], punk: ['oh', 'wo', 'oh', 'wo'], pop: ['ooh', 'la', 'ooh', 'ah'],
    country: ['ooh', 'ah', 'ooh', 'la'], celtic: ['ah', 'nah', 'ah', 'oh'],
    newage: ['mah', 'ooh', 'ah', 'moh'], ambient: ['moh', 'ooh', 'ah', 'ooh'],
    orchestral: ['ah', 'mah', 'oh', 'ah'], classical: ['ah', 'moh', 'oh', 'ah'], palimpsesto: ['moh', 'ah', 'ooh', 'mah'],
  };
  // Un acorde son varias notas que llegan juntas: cantan la MISMA sílaba. Se avanza en el ciclo
  // solo cuando la pista ataca en otro instante (más de 30 ms después del anterior).
  const cursorPorPista = new Map();

  /** Qué sílaba toca a esta nota (o null: sin ciclo para el género, la voz sigue en su vocal). */
  function silabaPara({ genero, pista, tiempo } = {}) {
    const ciclo = CICLO_POR_GENERO[String(genero || '').toLowerCase()];
    if (!ciclo) return null;
    const clave = String(pista || '_');
    const t = Number(tiempo) || 0;
    let cursor = cursorPorPista.get(clave);
    if (!cursor || cursor.genero !== genero) cursor = { genero, tiempo: -1, indice: -1 };
    if (Math.abs(t - cursor.tiempo) > 0.03) { cursor.indice = (cursor.indice + 1) % ciclo.length; cursor.tiempo = t; }
    cursorPorPista.set(clave, cursor);
    const nombre = ciclo[cursor.indice];
    const silaba = SILABAS[nombre];
    if (!silaba) return null;
    contadores.silabas[nombre] = (contadores.silabas[nombre] || 0) + 1;
    const consonante = silaba.consonante ? CONSONANTES[silaba.consonante] : null;
    return { nombre, vocal: silaba.vocal, morph: silaba.morph || null, consonante, ataqueMax: consonante ? consonante.ataqueMax : null };
  }

  // LA CONSONANTE: los formantes arrancan donde la pone la boca y caminan a la vocal; la
  // salida arranca medio cerrada y se abre. Las dos con la misma constante de tiempo: la
  // boca se abre y la vocal aparece a la vez, que es lo que el oído lee como sílaba.
  function articularConsonante(ctx, consonante, { entrada, salida, formantes, vocalInicio, tiempo, nodos }) {
    const tauBoca = consonante.dur * 0.35;
    formantes.forEach(({ f }, i) => {
      f.frequency.setValueAtTime(consonante.f[i], tiempo);
      f.frequency.setTargetAtTime(vocalInicio.f[i], tiempo + consonante.dur * 0.3, tauBoca);
    });
    salida.gain.setValueAtTime(1.8 * consonante.apertura, tiempo);
    salida.gain.setTargetAtTime(1.8, tiempo + consonante.dur * 0.3, tauBoca);
    // Oclusiva: el aire que suelta la lengua, un soplo de 15 ms filtrado hacia arriba. Va
    // por el tracto como la aspiración, así que suena a la vocal que viene y no a ruido.
    if (consonante.chasquido && typeof window.getCachedNoiseBuffer === 'function') {
      const bufferChasquido = window.getCachedNoiseBuffer(ctx, 'white');
      if (bufferChasquido) {
        const soplo = ctx.createBufferSource();
        soplo.buffer = bufferChasquido;
        const pasoDelSoplo = ctx.createBiquadFilter();
        pasoDelSoplo.type = 'bandpass'; pasoDelSoplo.frequency.value = consonante.chasquido.hz; pasoDelSoplo.Q.value = 1.1;
        const nivelDelSoplo = ctx.createGain();
        const instanteDelSoplo = tiempo + consonante.dur * 0.5;
        nivelDelSoplo.gain.setValueAtTime(0, tiempo);
        nivelDelSoplo.gain.setValueAtTime(consonante.chasquido.nivel, instanteDelSoplo);
        nivelDelSoplo.gain.exponentialRampToValueAtTime(0.0005, instanteDelSoplo + 0.015);
        soplo.connect(pasoDelSoplo); pasoDelSoplo.connect(nivelDelSoplo); nivelDelSoplo.connect(entrada);
        soplo.start(tiempo);
        soplo.stop(instanteDelSoplo + 0.03);
        soplo.onended = () => { for (const n of [soplo, pasoDelSoplo, nivelDelSoplo]) { try { n.disconnect(); } catch (e) { void e; } } };
        nodos.push(soplo, pasoDelSoplo, nivelDelSoplo);
      }
    }
  }

  function construir(ctx, cfgVoz, tiempo, duracion, silaba) {
    if (!ctx) return null;
    const cfg = silaba
      ? Object.assign({}, cfgVoz, { vocal: silaba.vocal, morph: silaba.morph || (silaba.vocal === (cfgVoz || {}).vocal ? (cfgVoz || {}).morph : null) })
      : (cfgVoz || {});
    const consonante = silaba && silaba.consonante;
    const nodos = [];
    try {
      const entrada = ctx.createGain();
      entrada.gain.value = 1;
      const salida = ctx.createGain();
      // Los cuatro formantes en paralelo restan energía (cada uno deja pasar su banda):
      // ×1,8 devuelve el nivel de la sierra filtrada que había antes, para que un preset
      // de voz no salga más flojo que el pad al que sustituye.
      salida.gain.value = 1.8;
      const vocalInicio = tablaDe(cfg.vocal);
      const formantes = vocalInicio.f.map((hz, i) => {
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = hz;
        f.Q.value = hz / Math.max(20, vocalInicio.bw[i]);
        const g = ctx.createGain();
        g.gain.value = dbAGanancia(vocalInicio.db[i]);
        entrada.connect(f); f.connect(g); g.connect(salida);
        nodos.push(f, g);
        return { f, g };
      });
      nodos.push(entrada, salida);

      if (consonante) articularConsonante(ctx, consonante, { entrada, salida, formantes, vocalInicio, tiempo, nodos });

      // MORPH: la vocal se mueve dentro de la nota hacia `morph` (arranca al 40 % de la nota,
      // llega hacia el 80 %). Es el gesto que hace que suene a boca y no a órgano.
      const morph = cfg.morph ? tablaDe(cfg.morph) : null;
      const dur = Math.max(0.05, Number(duracion) || 0.5);
      if (morph && dur >= 0.35) {
        const tArranque = tiempo + dur * 0.4;
        const tau = Math.max(0.04, dur * 0.18);
        formantes.forEach(({ f, g }, i) => {
          f.frequency.setTargetAtTime(morph.f[i], tArranque, tau);
          f.Q.setTargetAtTime(morph.f[i] / Math.max(20, morph.bw[i]), tArranque, tau);
          g.gain.setTargetAtTime(dbAGanancia(morph.db[i]), tArranque, tau);
        });
      }

      // ASPIRACIÓN: ruido por el mismo tracto (el aire de la voz), más fuerte en el ataque.
      const aspiracion = Math.max(0, Number(cfg.aspiracion ?? 0.05))
        * (Number.isFinite(Number(window.VOZ_FORMANTE_ASPIRACION)) ? Math.max(0, Number(window.VOZ_FORMANTE_ASPIRACION)) : 1);
      if (aspiracion > 0 && typeof window.getCachedNoiseBuffer === 'function') {
        const buffer = window.getCachedNoiseBuffer(ctx, 'white');
        if (buffer) {
          const ruido = ctx.createBufferSource();
          ruido.buffer = buffer; ruido.loop = true;
          const airePaso = ctx.createBiquadFilter();
          airePaso.type = 'highpass'; airePaso.frequency.value = 900; airePaso.Q.value = 0.6;
          const aireNivel = ctx.createGain();
          aireNivel.gain.setValueAtTime(aspiracion * 2.5, tiempo);           // el soplo del ataque
          aireNivel.gain.exponentialRampToValueAtTime(Math.max(0.0005, aspiracion * 0.6), tiempo + 0.18);
          ruido.connect(airePaso); airePaso.connect(aireNivel); aireNivel.connect(entrada);
          ruido.start(tiempo);
          ruido.stop(tiempo + dur + 0.05);
          ruido.onended = () => { for (const n of [ruido, airePaso, aireNivel]) { try { n.disconnect(); } catch (e) { void e; } } };
          nodos.push(ruido, airePaso, aireNivel);
        }
      }

      // VIBRATO con entrada retardada: 0 durante los primeros 250 ms, llega a su profundidad
      // hacia los 700 ms (así se canta; el vibrato inmediato suena a sirena).
      const vib = cfg.vibrato || { hz: 5.5, cents: 12 };
      const profundidadCents = Math.max(0, Number(vib.cents ?? 12))
        * (Number.isFinite(Number(window.VOZ_FORMANTE_VIBRATO)) ? Math.max(0, Number(window.VOZ_FORMANTE_VIBRATO)) : 1);
      let vibratoProfundidad = null;
      if (profundidadCents > 0 && dur >= 0.3) {
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = Math.max(3, Math.min(8, Number(vib.hz ?? 5.5)));
        vibratoProfundidad = ctx.createGain();
        vibratoProfundidad.gain.setValueAtTime(0, tiempo);
        vibratoProfundidad.gain.setValueAtTime(0, tiempo + 0.25);
        vibratoProfundidad.gain.linearRampToValueAtTime(profundidadCents, tiempo + Math.min(dur, 0.7));
        lfo.connect(vibratoProfundidad);
        lfo.start(tiempo);
        lfo.stop(tiempo + dur + 0.05);
        lfo.onended = () => { for (const n of [lfo, vibratoProfundidad]) { try { n.disconnect(); } catch (e) { void e; } } };
        nodos.push(lfo, vibratoProfundidad);
      }
      contadores.voces += 1;
      return { entrada, salida, vibratoProfundidad, nodos };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'VozFormante.construir');
      return null;
    }
  }

  // EL SILBIDO (2026-10-28) — la otra cosa que hace la boca. Idea tomada de las librerías de
  // silbido sampleado, hecha con lo nuestro: el tono de un silbido es casi una senoidal pura
  // (lo pone el preset), y lo que lo hace PERSONA es cómo se mueve la afinación, que es lo que
  // pone esta función sobre el `detune` de los osciladores (se SUMA: no pisa lo que escriban otros):
  //  · Suena una octava por encima de lo escrito: se silba en 74-98, donde se escribe la tonada
  //    del violín le queda una octava por debajo.
  //  · Una nota suelta ENTRA desde abajo (60-140 cents en 60-100 ms): el labio busca la nota.
  //  · Una nota pegada a la anterior y cerca (≤ una quinta) RESBALA desde ella: no se silba a
  //    saltos limpios, se pasa por en medio.
  //  · Las largas vibran tarde (0,25 s) y estrecho; al soltar, la nota se cae un pelín (el labio
  //    se relaja).
  //  · Y el aire: un soplo filtrado en torno a la nota, muy por debajo del tono.
  const ultimoSilbidoPorPista = new Map();
  function silbar(ctx, { afinaciones, frecuencia, tiempo, duracion, pista, azar = () => (window.AzarDeAudio ? window.AzarDeAudio.tirar() : 0.5) } = {}) {
    if (!ctx || !Array.isArray(afinaciones) || !afinaciones.length || !(frecuencia > 0)) return null;
    const nodos = [];
    try {
      const midi = 69 + 12 * Math.log2(frecuencia / 440);
      const dur = Math.max(0.05, Number(duracion) || 0.3);
      const finDelGesto = tiempo + dur + 0.35;
      const OCTAVA = 1200;
      const desplazamiento = ctx.createConstantSource();
      const anterior = ultimoSilbidoPorPista.get(String(pista || '_'));
      const salto = anterior ? anterior.midi - midi : 0;
      const ligada = anterior && tiempo - anterior.fin < 0.15 && tiempo >= anterior.inicio && Math.abs(salto) >= 0.5 && Math.abs(salto) <= 7;
      const entrada = ligada ? salto * 100 : -(60 + azar() * 80);
      const llegada = tiempo + 0.06 + azar() * 0.04;
      desplazamiento.offset.setValueAtTime(OCTAVA + entrada, tiempo);
      desplazamiento.offset.linearRampToValueAtTime(OCTAVA, llegada);
      if (dur > 0.2) {
        desplazamiento.offset.setValueAtTime(OCTAVA, tiempo + dur - 0.06);
        desplazamiento.offset.linearRampToValueAtTime(OCTAVA - (15 + azar() * 15), tiempo + dur + 0.05);
      }
      for (const afinacion of afinaciones) if (afinacion) desplazamiento.connect(afinacion);
      desplazamiento.start(tiempo);
      desplazamiento.stop(finDelGesto);
      nodos.push(desplazamiento);
      ultimoSilbidoPorPista.set(String(pista || '_'), { midi, inicio: tiempo, fin: tiempo + dur });

      if (dur >= 0.4) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 5.2 + azar() * 1.0;
        const profundidad = ctx.createGain();
        profundidad.gain.setValueAtTime(0, tiempo);
        profundidad.gain.setValueAtTime(0, tiempo + 0.25);
        profundidad.gain.linearRampToValueAtTime(14 + azar() * 10, tiempo + Math.min(dur, 0.65));
        lfo.connect(profundidad);
        for (const afinacion of afinaciones) if (afinacion) profundidad.connect(afinacion);
        lfo.start(tiempo);
        lfo.stop(finDelGesto);
        nodos.push(lfo, profundidad);
      }

      const mezcla = ctx.createGain();
      nodos.push(mezcla);
      if (typeof window.getCachedNoiseBuffer === 'function') {
        const bufferDelAire = window.getCachedNoiseBuffer(ctx, 'white');
        if (bufferDelAire) {
          const aire = ctx.createBufferSource();
          aire.buffer = bufferDelAire; aire.loop = true;
          const bandaDelAire = ctx.createBiquadFilter();
          bandaDelAire.type = 'bandpass'; bandaDelAire.frequency.value = Math.min(9000, frecuencia * 2); bandaDelAire.Q.value = 6;
          const nivelDelAire = ctx.createGain();
          nivelDelAire.gain.setValueAtTime(0.05, tiempo);                 // el soplo que arranca la nota
          nivelDelAire.gain.exponentialRampToValueAtTime(0.018, tiempo + 0.12);
          nivelDelAire.gain.setTargetAtTime(0.0001, tiempo + dur, 0.04);
          aire.connect(bandaDelAire); bandaDelAire.connect(nivelDelAire); nivelDelAire.connect(mezcla);
          aire.start(tiempo);
          aire.stop(finDelGesto);
          nodos.push(aire, bandaDelAire, nivelDelAire);
        }
      }
      contadores.silbidos = (contadores.silbidos || 0) + 1;
      if (ligada) contadores.silbidosLigados = (contadores.silbidosLigados || 0) + 1;
      return { mezcla, nodos };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'VozFormante.silbar');
      return null;
    }
  }

  function estado() { return Object.assign({ activa: true, vocales: Object.keys(VOCALES) }, contadores); }

  // Presets (antes en get-config.js): fuente en sierra con unísono abierto, filtro global casi
  // abierto (el timbre lo ponen los formantes), ataques lentos: una voz entra, no golpea.
  const PRESETS = {
    "voz-ah": { motor: "formante", vocal: "ah", morph: "oh", aspiracion: 0.06, vibrato: { hz: 5.4, cents: 14 }, wave1: "sawtooth", wave2: "sawtooth", detune: 9, voices: 3, spread: 0.7, drift: 5, attack: 0.14, decay: 0.3, sustain: 0.82, release: 0.5, filter: 6500, q: 0.5 },
    "voz-ooh": { motor: "formante", vocal: "ooh", morph: "oh", aspiracion: 0.04, vibrato: { hz: 5.2, cents: 12 }, wave1: "sawtooth", wave2: "sawtooth", detune: 8, voices: 3, spread: 0.7, drift: 5, attack: 0.2, decay: 0.35, sustain: 0.85, release: 0.6, filter: 5500, q: 0.5 },
    "voz-ee": { motor: "formante", vocal: "i", morph: "e", aspiracion: 0.05, vibrato: { hz: 5.6, cents: 12 }, wave1: "sawtooth", wave2: "sawtooth", detune: 7, voices: 2, spread: 0.5, drift: 4, attack: 0.1, decay: 0.25, sustain: 0.8, release: 0.4, filter: 7000, q: 0.5 },
    // GOLPE VOCÁLICO (2026-11-05): la voz del proceso de techno dicha, no cantada. UNA voz, detune 0, sin
    // vibrato y sin sustain (la familia vetada eran las tres voces con vibrato): un «ah» que cierra a «oh» en
    // 150 ms, como el sample de voz cortado del techno de Detroit. Lo que lo hace distinto de la FM es el
    // tracto: dos formantes moviéndose dentro de la nota en vez de un ataque metálico.
    "voz-golpe": { motor: "formante", vocal: "ah", morph: "oh", aspiracion: 0.03, vibrato: { hz: 5, cents: 0 }, wave1: "sawtooth", wave2: "sawtooth", detune: 0, voices: 1, spread: 0, drift: 0, attack: 0.004, decay: 0.15, sustain: 0.0, release: 0.08, filter: 5000, q: 0.5 },
    "voz-coro": { motor: "formante", vocal: "ah", morph: "oh", aspiracion: 0.05, vibrato: { hz: 5.0, cents: 9 }, wave1: "sawtooth", wave2: "sawtooth", detune: 14, voices: 5, spread: 1.0, drift: 6, attack: 0.26, decay: 0.4, sustain: 0.85, release: 0.7, filter: 6000, q: 0.5 },
    // Silbido: dos senoidales a la misma altura (una sola garganta: sin unísono, sin sub, sin
    // detune), ataque de labio (35 ms) y cola corta. La vida la pone `silbar`.
    "silbido": { motor: "silbido", wave1: "sine", wave2: "sine", detune: 0, voices: 1, drift: 0, attack: 0.035, decay: 0.12, sustain: 0.9, release: 0.09, filter: 9000, q: 0.5, noise: 0, subGain: 0 },
  };

  window.VozFormante = { construir, silabaPara, silbar, estado, VOCALES, PRESETS, CICLO_POR_GENERO };
})();

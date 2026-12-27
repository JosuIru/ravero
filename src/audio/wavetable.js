/**
 * WAVETABLE CON BARRIDO DE POSICIÓN — frente 3 del plan de síntesis (docs/PLAN-SINTESIS-2026-09-09.md).
 * ============================================================================
 * El sonido moderno de EDM, future bass, dubstep y synthwave vive en que el TIMBRE SE MUEVE
 * DENTRO DE LA NOTA: una tabla de formas de onda y una posición que la recorre por envolvente,
 * por velocidad o al tempo. La crítica del 09-08 lo llama "plano": un oscilador que ataca y se
 * queda igual hasta morir. Esto es la respuesta sin worklet.
 *
 * CÓMO: cada tabla son CUATRO formas de onda definidas por sus armónicos (PeriodicWave, caché por
 * contexto y tabla). Una voz monta los cuatro osciladores a la misma frecuencia, cada uno con
 * su ganancia, y la POSICIÓN (0..3) reparte las ganancias con ventanas triangulares: en la
 * posición 1,5 suenan a medias la onda 1 y la 2. El barrido programa esas cuatro ganancias con
 * setValueCurveAtTime (envolvente), las fija por velocidad, o las balancea al tempo con el LFO
 * de tempo compartido (lfo-de-tempo.js). Coste por voz: cuatro osciladores y cuatro ganancias,
 * lo mismo que un supersaw de cuatro voces; por eso entra en el gobernador de carga.
 *
 * cfgWt = { tabla: 'basica'|'digital'|'vocal'|'metalica'|'pwm', posicion: 0..3,
 *           barrido: { fuente: 'env'|'vel'|'lfo', desde, hasta, tiempo, division, profundidad } }
 * Contrato: `construir(ctx, cfgWt, frecuencia, velocidad01, tiempo, duracion)` → { salida, nodos,
 * osciladores } (el llamador conecta el drift/vibrato a los detune de `osciladores` si quiere).
 * Knob de lectura: WAVETABLE (false → el preset cae al sustractivo de siempre).
 */
(function () {
  'use strict';

  const N = 48;   // armónicos por forma de onda
  // Cada tabla: 4 funciones (k → amplitud del armónico k) y si la forma es solo impares.
  const TABLAS = {
    // seno → triángulo → sierra → cuadrada: el barrido clásico de "abre el timbre"
    basica: [
      (k) => (k === 1 ? 1 : 0),
      (k) => (k % 2 ? 1 / (k * k) : 0),
      (k) => 1 / k,
      (k) => (k % 2 ? 1 / k : 0),
    ],
    // escalones: sierra con cada vez menos armónicos y alias controlado = frío, digital
    digital: [
      (k) => 1 / k,
      (k) => (k <= 12 ? 1 / k : 0),
      (k) => (k <= 6 ? 1 / Math.sqrt(k) : 0),
      (k) => (k <= 3 ? 1 : (k === 7 || k === 11 ? 0.4 : 0)),
    ],
    // picos de formante que suben: de "oo" a "ah" a "ee" a nasal
    vocal: [
      (k) => (1 / k) * (1 + 3 / (1 + Math.pow((k - 2) / 1.2, 2))),
      (k) => (1 / k) * (1 + 3 / (1 + Math.pow((k - 4) / 1.5, 2))),
      (k) => (1 / k) * (1 + 3 / (1 + Math.pow((k - 7) / 1.8, 2))),
      (k) => (1 / k) * (1 + 3 / (1 + Math.pow((k - 11) / 2.2, 2))),
    ],
    // parciales ralos y altos: campana → metal → clang → ruido armónico
    metalica: [
      (k) => ([1, 3, 7].includes(k) ? 1 / Math.sqrt(k) : 0),
      (k) => ([1, 2, 7, 11].includes(k) ? 1 / Math.sqrt(k) : 0),
      (k) => ([1, 5, 11, 13, 17].includes(k) ? 0.8 / Math.sqrt(k) : 0),
      (k) => (k > 4 && k % 3 !== 0 ? 0.6 / Math.sqrt(k) : (k <= 2 ? 0.7 : 0)),
    ],
    // ancho de pulso de 50 % a 8 %: el barrido de PWM hecho tabla (sin nodo de retardo)
    pwm: [0.5, 0.3, 0.16, 0.08].map((ancho) => (k) => Math.abs(Math.sin(Math.PI * k * ancho)) / k * 2),
    // CAMPANA QUE SE FUNDE EN COLCHÓN (11-23, «¿algo más de las Roland?»): el truco de la máquina de finales de los
    // ochenta —un ataque corto de muestra (campana, soplo) sobre un sintetizador que sostiene— hecho tabla. La forma 0
    // son parciales ralos y altos (el golpe de campana), la 1 la campana con cuerpo, la 2 una sierra suave y la 3 un
    // colchón de pocos armónicos. El barrido de 0 a 3 en un segundo y medio es esa nota: tintinea y se queda en pad.
    campana: [
      (k) => ([1, 4, 7, 11, 15].includes(k) ? 1 / Math.sqrt(k) : 0),
      (k) => ([1, 2, 4, 7].includes(k) ? 0.9 / Math.sqrt(k) : (k <= 12 ? 0.15 / k : 0)),
      (k) => (k <= 14 ? 1 / (k * 1.3) : 0),
      (k) => (k <= 6 ? 1 / (k * k) + (k === 2 ? 0.2 : 0) : 0),
    ],
    // ÓRGANO DE BAJO (11-23, «¿y electrónicos club?… dales a todo»): el bajo de órgano de los teclados de finales de los
    // ochenta con que se hizo el garage británico y el speed garage. Tiradores de órgano (16' + 8' + la quinta y algo de
    // 4') que al tocar suenan con la percusión de la tercera armónica y en una décima de segundo se quedan en un tubo
    // redondo: ese «uop» de cada nota es el sonido. Forma 0 = el golpe (fundamental, octava, quinta y la percusión
    // fuerte), 1 = tiradores llenos, 2 = lo que queda sonando (16', 8' y algo de quinta y 4'), 3 = el tubo pelado. CUATRO
    // formas, como todas: el motor monta cuatro osciladores y con tres la cuarta fallaba y la nota caía a otro sonido.
    'organo-bajo': [
      (k) => ({ 1: 1, 2: 0.8, 3: 0.75, 4: 0.45, 6: 0.3, 8: 0.2 }[k] || 0),
      (k) => ({ 1: 1, 2: 0.7, 3: 0.35, 4: 0.3, 6: 0.12 }[k] || 0),
      (k) => ({ 1: 1, 2: 0.5, 3: 0.26, 4: 0.16, 6: 0.06 }[k] || 0),
      (k) => ({ 1: 1, 2: 0.4, 3: 0.08 }[k] || 0),
    ],
  };

  const cache = new WeakMap();   // ctx → Map('tabla:i' → PeriodicWave)
  const contadores = { voces: 0 };

  function ondaDe(ctx, tabla, i) {
    let porCtx = cache.get(ctx);
    if (!porCtx) { porCtx = new Map(); cache.set(ctx, porCtx); }
    const clave = `${tabla}:${i}`;
    if (porCtx.has(clave)) return porCtx.get(clave);
    const fn = (TABLAS[tabla] || TABLAS.basica)[i];
    const real = new Float32Array(N + 1);
    const imag = new Float32Array(N + 1);
    for (let k = 1; k <= N; k += 1) imag[k] = fn(k) || 0;
    const onda = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    porCtx.set(clave, onda);
    return onda;
  }

  /** Ganancia de la onda i para una posición 0..3 (ventana triangular de anchura 1). */
  function pesoDe(i, posicion) { return Math.max(0, 1 - Math.abs(posicion - i)); }

  function construir(ctx, cfgWt, frecuencia, velocidad01, tiempo, duracion) {
    if (!ctx || !cfgWt) return null;
    const tabla = TABLAS[cfgWt.tabla] ? cfgWt.tabla : 'basica';
    const nodos = [];
    try {
      const dur = Math.max(0.06, Number(duracion) || 0.5);
      const vel = Math.max(0, Math.min(1, Number(velocidad01) || 0.7));
      const salida = ctx.createGain();
      // `nivel` (11-23): una tabla de pocos armónicos normalizada a pico 1 lleva menos energía que una sierra o una
      // cuadrada; el preset que lo necesite lo compensa aquí (sin él, 1: ningún preset de antes cambia).
      salida.gain.value = 0.9 * Math.max(0.25, Math.min(3, Number(cfgWt.nivel) || 1));
      const osciladores = [];
      const ganancias = [];
      for (let i = 0; i < 4; i += 1) {
        const o = ctx.createOscillator();
        o.setPeriodicWave(ondaDe(ctx, tabla, i));
        o.frequency.setValueAtTime(frecuencia, tiempo);
        const g = ctx.createGain();
        g.gain.value = 0;
        o.connect(g); g.connect(salida);
        osciladores.push(o); ganancias.push(g);
      }
      const posBase = Math.max(0, Math.min(3, Number(cfgWt.posicion ?? 1)));
      const barrido = cfgWt.barrido || null;
      const fuente = barrido ? String(barrido.fuente || 'env') : 'ninguna';
      if (fuente === 'env' && barrido) {
        // Curva de posición desde→hasta en `tiempo` s (def. 60 % de la nota), muestreada en 32
        // puntos y convertida en cuatro curvas de ganancia. setValueCurveAtTime hace el resto.
        const desde = Math.max(0, Math.min(3, Number(barrido.desde ?? posBase)));
        const hasta = Math.max(0, Math.min(3, Number(barrido.hasta ?? 3)));
        const tBarrido = Math.max(0.03, Math.min(dur, Number(barrido.tiempo) || dur * 0.6));
        const puntos = 32;
        for (let i = 0; i < 4; i += 1) {
          const curva = new Float32Array(puntos);
          for (let p = 0; p < puntos; p += 1) {
            const t = p / (puntos - 1);
            const suav = t * t * (3 - 2 * t);   // suave en los extremos
            curva[p] = pesoDe(i, desde + (hasta - desde) * suav);
          }
          ganancias[i].gain.setValueCurveAtTime(curva, tiempo, tBarrido);
        }
      } else if (fuente === 'vel' && barrido) {
        const desde = Math.max(0, Math.min(3, Number(barrido.desde ?? 0)));
        const hasta = Math.max(0, Math.min(3, Number(barrido.hasta ?? 3)));
        const pos = desde + (hasta - desde) * vel;
        for (let i = 0; i < 4; i += 1) ganancias[i].gain.setValueAtTime(pesoDe(i, pos), tiempo);
      } else {
        for (let i = 0; i < 4; i += 1) ganancias[i].gain.setValueAtTime(pesoDe(i, posBase), tiempo);
        if (fuente === 'lfo' && barrido && window.LfoDeTempo && !window.__VOZ_ECONOMICA) {
          // Al tempo: el LFO compartido empuja las ondas pares hacia arriba y las impares hacia
          // abajo alrededor de la posición base — un vaivén de timbre atado al compás.
          const prof = Math.max(0, Math.min(0.5, Number(barrido.profundidad ?? 0.35)));
          for (let i = 0; i < 4; i += 1) {
            const signo = (i % 2 === 0) ? -1 : 1;
            const soltar = window.LfoDeTempo.conectar(ganancias[i].gain, barrido.division || '1/2', signo * prof * pesoDe(i, posBase + 0.5), ganancias[i]);
            if (typeof soltar === 'function') nodos.push({ disconnect: soltar });
          }
        }
      }
      const fin = tiempo + dur + 0.25;
      osciladores.forEach((o, i) => {
        o.start(tiempo); o.stop(fin);
        o.onended = () => { try { o.disconnect(); } catch (e) { void e; } try { ganancias[i].disconnect(); } catch (e) { void e; } };
      });
      nodos.push(...osciladores, ...ganancias, salida);
      contadores.voces += 1;
      return { salida, nodos, osciladores };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'Wavetable.construir');
      for (const n of nodos) { try { n.disconnect(); } catch (e2) { void e2; } }
      return null;
    }
  }

  // Presets (el filtro global queda abierto: el timbre lo pone la tabla; `wave1/2` no suenan).
  const PRESETS = {
    // bajo growl de dubstep/edm: tabla vocal barrida al tempo (el "wob" es timbre, no solo filtro)
    'wt-growl': { motor: 'wavetable', wt: { tabla: 'vocal', posicion: 1.2, barrido: { fuente: 'lfo', division: '1/4', profundidad: 0.45 } }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, subGain: 0.35, attack: 0.004, decay: 0.3, sustain: 0.7, release: 0.12, filter: 3200, q: 1.2, drive: 0.15, drift: 0 },
    // pluck moderno de EDM: la tabla digital se cierra desde la posición 0 (rica) a la 3 (pura) en 180 ms
    'wt-pluck': { motor: 'wavetable', wt: { tabla: 'digital', barrido: { fuente: 'env', desde: 0, hasta: 3, tiempo: 0.18 } }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, attack: 0.002, decay: 0.22, sustain: 0.1, release: 0.2, filter: 7000, q: 0.7, drift: 2 },
    // pad vocal de synthwave/trance: de "oo" a "ah" a lo largo de la nota, abierto en estéreo por el unísono
    'wt-pad-vocal': { motor: 'wavetable', wt: { tabla: 'vocal', barrido: { fuente: 'env', desde: 0, hasta: 2, tiempo: 1.6 } }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 10, voices: 3, spread: 0.9, attack: 0.3, decay: 0.5, sustain: 0.85, release: 0.7, filter: 6000, q: 0.5, drift: 6 },
    // lead digital: la velocidad elige la posición (suave = pura, fuerte = con dientes)
    'wt-lead': { motor: 'wavetable', wt: { tabla: 'digital', barrido: { fuente: 'vel', desde: 3, hasta: 0 } }, wave1: 'sawtooth', wave2: 'square', detune: 7, voices: 2, spread: 0.4, attack: 0.005, decay: 0.2, sustain: 0.55, release: 0.28, filter: 5500, q: 1.0, drift: 4 },
    // campana metálica que se abre al tempo
    'wt-metal': { motor: 'wavetable', wt: { tabla: 'metalica', posicion: 0.5, barrido: { fuente: 'lfo', division: '1/1', profundidad: 0.3 } }, wave1: 'sine', wave2: 'sine', detune: 0, attack: 0.003, decay: 1.2, sustain: 0.2, release: 0.8, filter: 9000, q: 0.5, drift: 3 },
    // PAD OSCURO QUE SE ABRE (2026-09-16, techno): la tabla digital recorre de la forma pura a la
    // rica a lo largo de SEIS segundos — la nota larga del pad cambia de timbre como un evento lento,
    // no como la "ola" de LFO que el usuario quitó el 09-08. Filtro bajo: es sótano, no brillo.
    // UNA VOZ, DETUNE 0 (2026-09-21): la regla anti-acordeón de techno ("mientras haya voices > 1 con
    // detune > 2, da igual el nombre y da igual el filtro: es fuelle", ver accomp-reroll.js) tenía este
    // preset VETADO. Sin ningún pad limpio en el catálogo, el slot de `pad` acabó ocupado por un BAJO
    // (wt-growl): medido, tres fuentes apiladas en 20-150 Hz (kick + pad + cama) y el medio en −14 dB.
    // Una voz sin detune no bate: el pad vuelve a ser colchón y libera el grave.
    'wt-pad-oscuro': { motor: 'wavetable', wt: { tabla: 'digital', barrido: { fuente: 'env', desde: 3, hasta: 0.8, tiempo: 6 } }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, voices: 1, attack: 0.9, decay: 1.5, sustain: 0.8, release: 1.6, filter: 2400, q: 0.5, drift: 5 },
    // PAD DE PULSO (2026-09-25, mesa de referencias sobre wt-pad-oscuro en techno: «no me gusta
    // mucho este tipo de sonidos aunque esporádicamente se puede usar»). El oscuro era el ÚNICO
    // colchón que cumple la regla anti-acordeón, así que sonaba en toda canción. Este es su
    // hermano con la otra tabla limpia: pulso cuadrado y hueco (50 %) que se estrecha en OCHO
    // segundos —la nota larga se afina como un Juno con el PW a mano, sin LFO (la "ola" quitada
    // el 09-08)—. Una voz, detune 0: no bate. Filtro más bajo que el oscuro: sótano sin brillo,
    // que en techno el colchón está para sostener, no para cantar.
    'wt-pad-pulso': { motor: 'wavetable', wt: { tabla: 'pwm', barrido: { fuente: 'env', desde: 0, hasta: 1.4, tiempo: 8 } }, wave1: 'square', wave2: 'square', detune: 0, voices: 1, attack: 1.2, decay: 2, sustain: 0.75, release: 1.8, filter: 1900, q: 0.5, drift: 3 },
    // STAB DE SYNTHWAVE — LA TABLA `pwm` QUE NADIE USABA (2026-09-21, oído: "podemos buscar
    // sonidos más synthwave/acid/hard electro… es que al final todas las canciones llevan ese
    // timbre"). La tabla `pwm` (ancho de pulso 50 % → 8 %, el barrido de un Juno/Prophet) estaba
    // definida en este módulo desde el frente 1 y NINGÚN preset la usaba. El movimiento que el
    // oído pide lo hace la TABLA, no el detune: UNA voz, detune 0, sin vibrato → no bate y no
    // puede sonar a fuelle (la regla de techno, ver accomp-reroll.js). Filtro ABIERTO y sin nariz
    // (4600 q 0,7) y cola larga (release 1,1): el acorde respira y el eco hace el resto.
    'wt-stab-synthwave': { motor: 'wavetable', wt: { tabla: 'pwm', posicion: 1, barrido: { fuente: 'lfo', division: '1/2', profundidad: 0.7 } }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, voices: 1, attack: 0.006, decay: 0.4, sustain: 0.22, release: 1.1, filter: 4600, q: 0.7, subGain: 0.05, drive: 0.05, drift: 4 },
    // STAB DIGITAL — el golpe de acorde de un sinte de ahora (2026-09-21). La tabla `digital`
    // recorre de la posición 0 (rica) a la 3 (pura) en 140 ms: el golpe se abre y se queda limpio,
    // sin cola sucia. Es el hermano corto de `wt-pluck` en el registro del acorde — mismo recurso
    // (barrido por envolvente, no detune), otra duración. Una voz, detune 0.
    // PAD DE CAMPANA (11-23): la tabla `campana`, de 0 a 3 en 1,6 s. Una voz, detune 0 (no bate: el movimiento lo pone
    // el coro Dimension que CoroDeMaquina le pone siempre a este banco). Ataque corto para que el tintineo se oiga.
    // BAJO DE ÓRGANO (11-23): la tabla `organo-bajo`, de 0 a 2 en 0,12 s — el «uop» de cada nota. Una voz, sin detune
    // (un bajo que bate pierde el centro), filtro abierto y poca cola: es percusivo, como lo tocaba el garage.
    'wt-bajo-garage': { motor: 'wavetable', wt: { tabla: 'organo-bajo', nivel: 1.6, barrido: { fuente: 'env', desde: 0, hasta: 2, tiempo: 0.12 } }, wave1: 'square', wave2: 'sine', detune: 0, voices: 1, attack: 0.003, decay: 0.32, sustain: 0.62, release: 0.09, filter: 2600, q: 0.6, subGain: 0, drift: 1 },
    'wt-pad-campana': { motor: 'wavetable', wt: { tabla: 'campana', barrido: { fuente: 'env', desde: 0, hasta: 3, tiempo: 1.6 } }, wave1: 'sawtooth', wave2: 'sawtooth', detune: 0, voices: 1, attack: 0.008, decay: 1.2, sustain: 0.75, release: 1.4, filter: 7000, q: 0.5, drift: 3 },
    'wt-stab-digital': { motor: 'wavetable', wt: { tabla: 'digital', barrido: { fuente: 'env', desde: 0, hasta: 3, tiempo: 0.14 } }, wave1: 'sawtooth', wave2: 'square', detune: 0, voices: 1, attack: 0.002, decay: 0.24, sustain: 0.06, release: 0.5, filter: 5200, q: 0.7, subGain: 0.05, drive: 0.06, drift: 2 },
  };

  function estado() { return Object.assign({ activa: true, tablas: Object.keys(TABLAS), presets: Object.keys(PRESETS) }, contadores); }

  // LAS PeriodicWave DE LA VOZ DE SÍNTESIS (traídas de trigger-one-shot.js el 2026-11-18, sin cambiar una línea).
  // Frente 0 — PeriodicWave de sierra SINCRONIZADA por ratio (caché por contexto y ratio).
  // Modelo espectral: los armónicos k del maestro con amplitud 1/k (la sierra) realzados por
  // un pico de formante centrado en el ratio del esclavo (anchura ~0,7 armónicos). No es la
  // forma de onda exacta del sync, pero sí su firma: el formante que sube al mover el ratio.
  const cachePeriodicSync = new WeakMap();
  function periodicWaveDeSync(ctx, ratioPedido) {
    const ratio = Math.max(1, Math.min(8, Math.round(Number(ratioPedido) * 20) / 20));
    let porRatio = cachePeriodicSync.get(ctx);
    if (!porRatio) { porRatio = new Map(); cachePeriodicSync.set(ctx, porRatio); }
    if (porRatio.has(ratio)) return porRatio.get(ratio);
    const N = 64;
    const real = new Float32Array(N + 1);
    const imag = new Float32Array(N + 1);
    for (let k = 1; k <= N; k += 1) {
      const sierra = 1 / k;
      const formante = 1 / (1 + Math.pow((k - ratio) / 0.7, 2));
      imag[k] = sierra * (0.35 + 2.2 * formante);
    }
    const onda = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    porRatio.set(ratio, onda);
    return onda;
  }

  // SIERRAS DE FASE LIBRE (2026-10-28, investigación de aparatos: análisis del supersaw del JP-8000 de Adam Szabo).
  // En el JP-8000 las siete sierras corren libres: cada nota las pilla en fases distintas. Un OscillatorNode arranca
  // SIEMPRE en fase 0, así que nuestras voces del unísono atacaban todas a la vez en cada nota — el «zip» fino y
  // el pico de ataque que no tiene un supersaw de verdad. La fase se fija con una PeriodicWave de sierra
  // desplazada (armónico k: seno·cos(kφ) + coseno·sin(kφ), amplitud 1/k). Ocho fases por voz, que rotan nota a
  // nota: lo bastante para que dos notas seguidas no se parezcan, y una caché pequeña.
  const cacheSierrasDeFase = new WeakMap();
  let notaDeFaseLibre = 0;
  function sierraDeFaseLibre(ctx, voz) {
    let porContexto = cacheSierrasDeFase.get(ctx);
    if (!porContexto) { porContexto = new Map(); cacheSierrasDeFase.set(ctx, porContexto); }
    const indice = ((voz * 3 + notaDeFaseLibre) % 8 + 8) % 8;
    if (!porContexto.has(indice)) {
      const fase = 2 * Math.PI * ((indice * 0.618034) % 1);
      const ARMONICOS = 256;
      const real = new Float32Array(ARMONICOS + 1);
      const imag = new Float32Array(ARMONICOS + 1);
      for (let armonico = 1; armonico <= ARMONICOS; armonico += 1) {
        real[armonico] = Math.sin(armonico * fase) / armonico;
        imag[armonico] = Math.cos(armonico * fase) / armonico;
      }
      porContexto.set(indice, ctx.createPeriodicWave(real, imag, { disableNormalization: false }));
    }
    return porContexto.get(indice);
  }
  /** Otra nota: las ocho fases de las sierras libres rotan una posición. */
  function otraNotaDeFaseLibre() { notaDeFaseLibre += 1; }

  // La onda de los tiradores del órgano: un armónico por pie abierto, en fase de seno y sin normalizar (las amplitudes
  // son las de los tiradores). Una por contexto y registro: el registro casi nunca cambia.
  const ondasDeTiradoresPorContexto = new WeakMap();
  function ondaDeTiradores(contextoDeAudio, multiplosDeLosPies, amplitudesDeLosTiradores) {
    let ondasDelContexto = ondasDeTiradoresPorContexto.get(contextoDeAudio);
    if (!ondasDelContexto) { ondasDelContexto = new Map(); ondasDeTiradoresPorContexto.set(contextoDeAudio, ondasDelContexto); }
    const registro = amplitudesDeLosTiradores.join(',');
    let onda = ondasDelContexto.get(registro);
    if (!onda) {
      const armonicoMasAlto = Math.round(Math.max(...multiplosDeLosPies) * 2);
      const cosenos = new Float32Array(armonicoMasAlto + 1);
      const senos = new Float32Array(armonicoMasAlto + 1);
      for (let barra = 0; barra < multiplosDeLosPies.length; barra += 1) senos[Math.round(multiplosDeLosPies[barra] * 2)] += amplitudesDeLosTiradores[barra];
      onda = contextoDeAudio.createPeriodicWave(cosenos, senos, { disableNormalization: true });
      ondasDelContexto.set(registro, onda);
    }
    return onda;
  }

  window.Wavetable = { construir, estado, PRESETS, TABLAS, periodicWaveDeSync, sierraDeFaseLibre, otraNotaDeFaseLibre, ondaDeTiradores };
})();

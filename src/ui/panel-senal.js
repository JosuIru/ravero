/**
 * PanelSenal — lo que le pasa a la SEÑAL, no a las notas: chasquidos, ruido de suelo y
 * bloqueos del hilo. Complementa al SaturationMonitor (que ya mide el techo).
 *
 * Por qué existe: el panel medía notas, faders, registro y afinación, y el usuario oía
 * "sucio", "chasquidos", "va a trompicones" — cosas que ninguna medida de notas puede ver.
 * Tres cosas, y sólo tres, porque cada una tiene un caso positivo y uno negativo que se
 * pueden fabricar y comprobar:
 *   · CHASQUIDO: salto de amplitud entre dos muestras CONSECUTIVAS que ningún instrumento
 *     produce. Un bombo tarda decenas de muestras en llegar a su pico; un click digital, una.
 *     Y aislado: una onda cuadrada fuerte también salta, pero salta en CADA flanco (decenas
 *     por ventana); un click de sample que entra a mitad de onda salta UNA vez.
 *   · RANGO DINÁMICO: p95 − p5 del RMS en 10 s. No se mide "ruido de suelo": con música
 *     continua el percentil bajo es el compás menos denso, no ruido (vara falsa, medida
 *     el 2026-09-06: −30 dBFS con techno sonando). Lo que sí se puede afirmar es que si el
 *     rango baja de pocos dB durante 10 s, la señal está APLASTADA.
 *   · BLOQUEOS: long-tasks del hilo principal (>50 ms). No es sonido, pero es la causa más
 *     común de que el sonido se rompa, y conviene verlos juntos.
 *
 * Se engancha a `masterOutputGain` con un tap aditivo y un sumidero mudo, exactamente como
 * el SaturationMonitor: no altera la salida. Usa un AnalyserNode y no un worklet: lee
 * ventanas de 2048 muestras cada 100 ms, suficiente para cazar un click y barato en CPU.
 * Sólo corre mientras el panel está abierto. Un solo global: window.PanelSenal.
 */
(function () {
  'use strict';

  const CADA_MS = 100;
  const VENTANA = 2048;
  const UMBRAL_CLICK = 0.45;      // salto |x[n]-x[n-1]|; un seno a 100 Hz y 0,9 de amplitud da ~0,012
  const MAX_SALTOS_AISLADO = 2;   // más saltos grandes que esto en una ventana = onda, no click
  const OUTLIER_SOBRE_P99 = 2;    // y el salto debe doblar al p99 de los saltos de su ventana
  const HISTORIAL = 100;          // 10 s a 100 ms
  const RANGO_APLASTADO_DB = 3;    // medido: hardcore y breakbeat en build dan 3,9 con su limitador; eso es su estética, no un fallo

  let analyser = null; let sink = null; let ctxRef = null; let timer = null;
  const buffer = new Float32Array(VENTANA);
  let clicks = 0; let peorSalto = 0; let ultimoClick = null;
  const clickPistas = new Map();   // pista → veces que sonaba en el instante de un chasquido
  const ultimosClicks = [];        // los 6 últimos: compás, canción y salto — para ver si caen en el arranque de una canción
  let formaDelPeor = null;
  let peorClick = 0;               // el peor salto ENTRE CHASQUIDOS (peorSalto es el de cualquier ventana)         // ±48 muestras alrededor del peor salto: ataque, corte o vuelta de bucle se distinguen a ojo
  const rmsHistorial = [];
  let longTasks = 0; let peorLongTask = 0; let observer = null;

  /** Núcleo medible sin audio: peor salto entre muestras consecutivas y cuántos lo superan. */
  function saltosDe(muestras) {
    const saltos = new Float32Array(Math.max(0, muestras.length - 1));
    let peor = 0; let grandes = 0;
    for (let i = 1; i < muestras.length; i += 1) {
      const d = Math.abs(muestras[i] - muestras[i - 1]);
      saltos[i - 1] = d;
      if (d > peor) peor = d;
      if (d > UMBRAL_CLICK) grandes += 1;
    }
    // Tercera condición, medida en vivo (psytrance, 2026-09-06): una saw agresiva da saltos
    // aislados de 0,47-0,52 que son la cola de su propia onda, no un click. Un click es un
    // OUTLIER: dobla al percentil 99 de los saltos de su misma ventana.
    const ord = Array.from(saltos).sort((a, b) => a - b);
    const p99 = ord.length ? ord[Math.floor(ord.length * 0.99)] : 0;
    return { peor, grandes, p99 };
  }
  function esChasquido(muestras) {
    const r = saltosDe(muestras);
    return r.peor > UMBRAL_CLICK && r.grandes <= MAX_SALTOS_AISLADO && r.peor >= OUTLIER_SOBRE_P99 * r.p99;
  }

  function rmsDb(muestras) {
    let suma = 0;
    for (let i = 0; i < muestras.length; i += 1) suma += muestras[i] * muestras[i];
    const rms = Math.sqrt(suma / Math.max(1, muestras.length));
    return rms > 0 ? 20 * Math.log10(rms) : -120;
  }

  function percentil(valores, p) {
    if (!valores.length) return null;
    const ord = valores.slice().sort((a, b) => a - b);
    return ord[Math.min(ord.length - 1, Math.floor(ord.length * p))];
  }

  function tick() {
    try {
      if (!analyser) return;
      analyser.getFloatTimeDomainData(buffer);
      const r = saltosDe(buffer);
      if (esChasquido(buffer)) {
        clicks += 1; ultimoClick = Date.now();
        try {
          const estado = window.state || {};
          const compas = (typeof window.getAutoDjSongPositionBar === 'function') ? window.getAutoDjSongPositionBar() : null;
          // ¿ATAQUE O CORTE? (2026-09-06, reggae en Chrome real: ~1 chasquido por compás en
          // peak/final con bajo, guitarra, órgano y teclas reales). Si el último sample entró
          // hace 0-5 ms es un ataque que empieza a mitad de onda; si hace mucho, es un corte o
          // la vuelta de un bucle. Se sella con la forma de onda del peor salto.
          const ring = window.__sampleTriggerLog || [];
          const ahoraCtx = ctxRef ? ctxRef.currentTime : 0;
          let ultimoHit = null;
          for (const hit of ring.slice(-40)) if (hit && Number.isFinite(hit.t) && (!ultimoHit || hit.t > ultimoHit.t)) ultimoHit = hit;
          const msDesdeDisparo = ultimoHit ? Math.round((ahoraCtx - ultimoHit.t) * 1000) : null;
          ultimosClicks.push({ compas: Number.isFinite(Number(compas)) ? Math.round(Number(compas) * 10) / 10 : null, cancion: estado.autoComposerSongCounter, salto: +r.peor.toFixed(2), msDesdeDisparo, ultimaPista: ultimoHit ? ultimoHit.track : null, ultimoBanco: ultimoHit ? ultimoHit.bank : null });
          if (r.peor >= peorClick) {
            peorClick = r.peor;
            let idx = 1; let mejor = 0;
            for (let i = 1; i < buffer.length; i += 1) { const d = Math.abs(buffer[i] - buffer[i - 1]); if (d > mejor) { mejor = d; idx = i; } }
            const a = Math.max(0, idx - 48); const b = Math.min(buffer.length, idx + 48);
            formaDelPeor = { indiceSalto: idx - a, muestras: Array.from(buffer.slice(a, b)).map((v) => Math.round(v * 1000) / 1000) };
          }
          if (ultimosClicks.length > 6) ultimosClicks.shift();
        } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'señal: sellar el compás del chasquido'); }
        // QUIÉN SONABA (2026-09-06): el detector dice cuándo; el registro de disparos de
        // samples (__sampleTriggerLog, el de quienSono) dice qué pista acaba de entrar.
        try {
          const ring = window.__sampleTriggerLog || [];
          const ahora = ctxRef ? ctxRef.currentTime : 0;
          for (const hit of ring.slice(-40)) {
            if (hit && Number.isFinite(hit.t) && ahora - hit.t <= 0.25 && hit.track) clickPistas.set(hit.track, (clickPistas.get(hit.track) || 0) + 1);
          }
        } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'señal: quién sonaba en el chasquido'); }
      }
      if (r.peor > peorSalto) peorSalto = r.peor;
      rmsHistorial.push(rmsDb(buffer));
      if (rmsHistorial.length > HISTORIAL) rmsHistorial.shift();
    } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'señal: tick'); }
  }

  function start() {
    const ctx = window.audioCtx;
    const src = window.masterOutputGain;
    if (!ctx || !src) return false;
    if (analyser && ctxRef !== ctx) stop();
    if (analyser) return true;
    // Misma guarda que el SaturationMonitor: en un render de radio el máster vive en otro
    // contexto y conectar cruzado lanza InvalidAccessError. Un medidor no mide un render.
    if (src.context !== ctx) return false;
    try {
      analyser = ctx.createAnalyser();
      analyser.fftSize = VENTANA;
      sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
      src.connect(analyser); analyser.connect(sink);
      ctxRef = ctx;
      timer = setInterval(tick, CADA_MS);
      if (!observer && typeof window.PerformanceObserver === 'function') {
        try {
          observer = new window.PerformanceObserver((lista) => {
            for (const entrada of lista.getEntries()) {
              longTasks += 1;
              if (entrada.duration > peorLongTask) peorLongTask = entrada.duration;
            }
          });
          observer.observe({ entryTypes: ['longtask'] });
        } catch (error) {
          observer = null;
          if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'señal: PerformanceObserver de long-tasks');
        }
      }
      return true;
    } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'señal: arrancar el tap');
      stop();
      return false;
    }
  }

  function stop() {
    if (timer) clearInterval(timer); timer = null;
    // Desconectar un nodo que ya lo está lanza InvalidAccessError: no es un fallo, pero se
    // anota igualmente para que un stop() doble deje rastro en vez de perderse.
    try { if (analyser) analyser.disconnect(); if (sink) sink.disconnect(); } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'señal: desconectar el tap');
    }
    analyser = null; sink = null; ctxRef = null;
  }

  function getStats() {
    return {
      running: !!analyser,
      clicks,
      peorSalto: +peorSalto.toFixed(3),
      ultimoClickHaceMs: ultimoClick ? Date.now() - ultimoClick : null,
      rangoDb: rango(),
      aplastado: rango() !== null && rango() < RANGO_APLASTADO_DB && percentil(rmsHistorial, 0.5) > -40,
      longTasks,
      peorLongTaskMs: Math.round(peorLongTask),
      ultimosClicks: ultimosClicks.slice(),
      formaDelPeor,
      clickPistas: [...clickPistas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([pista, n]) => pista + '×' + n),
    };
  }

  function rango() {
    if (rmsHistorial.length < HISTORIAL) return null;
    return +(percentil(rmsHistorial, 0.95) - percentil(rmsHistorial, 0.05)).toFixed(1);
  }

  function reset() { clicks = 0; peorSalto = 0; ultimoClick = null; clickPistas.clear(); ultimosClicks.length = 0; formaDelPeor = null; peorClick = 0; rmsHistorial.length = 0; longTasks = 0; peorLongTask = 0; }

  /** Las dos direcciones, con señal fabricada: que cace el click Y que no grite con un seno. */
  function pruebas() {
    const n = 2048; const seno = new Float32Array(n); const click = new Float32Array(n);
    for (let i = 0; i < n; i += 1) { seno[i] = 0.9 * Math.sin((2 * Math.PI * 100 * i) / 48000); click[i] = seno[i]; }
    // Un sample que entra a mitad de onda: desde una muestra, todo desplazado 0,8. Un solo salto.
    for (let i = 1000; i < n; i += 1) click[i] = Math.max(-1, Math.min(1, click[i] + 0.8));
    // Onda cuadrada dura a 1 kHz y 0,9: cada flanco salta 1,8 — y hay ~85 flancos por ventana.
    const cuadrada = new Float32Array(n);
    for (let i = 0; i < n; i += 1) cuadrada[i] = Math.sin((2 * Math.PI * 1000 * i) / 48000) >= 0 ? 0.9 : -0.9;
    return [
      { nombre: 'señal: caza un chasquido aislado', ok: esChasquido(click), detalle: 'salto de 0,8 entre dos muestras, una sola vez' },
      { nombre: 'señal: NO grita con un seno fuerte', ok: !esChasquido(seno), detalle: 'seno de 100 Hz a 0,9: salto ≈ 0,012' },
      { nombre: 'señal: NO confunde una onda cuadrada con chasquidos', ok: !esChasquido(cuadrada), detalle: 'flancos periódicos, ' + saltosDe(cuadrada).grandes + ' por ventana' },
      { nombre: 'señal: silencio y seno se distinguen en RMS', ok: rmsDb(new Float32Array(n)) < -100 && rmsDb(seno) > -6, detalle: 'buffer a cero → −120 dBFS; seno a 0,9 → ≈ −4' },
    ];
  }

  window.PanelSenal = { start, stop, getStats, reset, pruebas };
}());

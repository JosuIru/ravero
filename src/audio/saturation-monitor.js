/**
 * ============================================================================
 * SATURATION MONITOR — detector de saturación del máster en tiempo real
 * ============================================================================
 *
 * Tap (solo ESCUCHA, no altera el audio) sobre masterOutputGain. Mide, en ventanas
 * cortas, cuánto se pega la señal al techo y si hay clipping duro. Sirve para:
 *   - VER si un género satura ("alguna forma de detectar saturación").
 *   - Confirmar que el brick-wall (masterSafetyClip) hace su trabajo: clipPct≈0.
 *
 * API:  window.SaturationMonitor.start() / .stop() / .getStats()
 *       window.SaturationMonitor.summary()   → log legible en consola
 * Auto-avisa por consola si la saturación es alta de forma sostenida.
 *
 * Lecciones del worklet grabador: el nodo SOLO lee input (NO escribe output, eso
 * congela process() en Chrome) y se mantiene vivo con una ganancia 0 → destination.
 */
(function () {
  'use strict';

  const WORKLET_SOURCE = `
    class NGSaturationProcessor extends AudioWorkletProcessor {
      constructor() {
        super();
        this._reset();
        this.port.onmessage = (e) => { if (e.data === 'flush') this._flush(); };
      }
      _reset() { this.peak = 0; this.near = 0; this.clip = 0; this.total = 0; }
      _flush() {
        this.port.postMessage({ peak: this.peak, near: this.near, clip: this.clip, total: this.total });
        this._reset();
      }
      process(inputs) {
        const input = inputs[0];
        if (input && input[0] && input[0].length) {
          const channels = input.length;
          const frames = input[0].length;
          for (let f = 0; f < frames; f += 1) {
            let mag = 0;
            for (let c = 0; c < channels; c += 1) { const a = Math.abs(input[c][f]); if (a > mag) mag = a; }
            if (mag > this.peak) this.peak = mag;
            if (mag >= 0.96) this.near += 1;   // pegado al techo del brick-wall = saturando
            if (mag >= 0.995) this.clip += 1;  // clipping duro (debe ser ~0 con el brick-wall)
            this.total += 1;
          }
          // volcar ~4 veces/seg
          if (this.total >= sampleRate / 4) this._flush();
        }
        return true;
      }
    }
    registerProcessor('ng-saturation-monitor', NGSaturationProcessor);
  `;

  let moduleReady = false;
  let node = null;
  let sink = null;
  let running = false;
  let ctxRef = null;      // contexto sobre el que está montado el tap (ver start)
  let warnedRecently = false;

  // estado rodante (media móvil de las últimas ventanas)
  const stats = { peak: 0, peakDb: -Infinity, nearPct: 0, clipPct: 0, saturating: false, windows: 0 };
  let warnStreak = 0;

  function dbOf(x) { return x > 0 ? 20 * Math.log10(x) : -Infinity; }

  async function ensureModule(ctx) {
    if (moduleReady) return true;
    const url = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'application/javascript' }));
    try { await ctx.audioWorklet.addModule(url); moduleReady = true; }
    catch (err) { console.error('[SaturationMonitor] no se pudo cargar el worklet:', err); moduleReady = false; }
    finally { URL.revokeObjectURL(url); }
    return moduleReady;
  }

  function onWindow(data) {
    if (!data || !data.total) return;
    const nearPct = (data.near / data.total) * 100;
    const clipPct = (data.clip / data.total) * 100;
    // suavizado exponencial para que el indicador no parpadee
    const k = 0.4;
    stats.peak = Math.max(data.peak, stats.peak * (1 - k));
    stats.peakDb = dbOf(stats.peak);
    stats.nearPct = stats.nearPct * (1 - k) + nearPct * k;
    stats.clipPct = stats.clipPct * (1 - k) + clipPct * k;
    stats.saturating = stats.nearPct > 3 || stats.clipPct > 0.01;
    stats.windows += 1;

    // aviso sostenido (no spamear): si satura > ~1s seguido
    if (stats.saturating) {
      warnStreak += 1;
      if (warnStreak === 4 && !warnedRecently) {
        warnedRecently = true;
        const genre = (window.state && window.state.autoComposerGenre) || '?';
        console.warn(`[SaturationMonitor] SATURANDO en "${genre}": ` +
          `${stats.nearPct.toFixed(1)}% pegado al techo, clip ${stats.clipPct.toFixed(2)}%, peak ${stats.peakDb.toFixed(1)} dBFS`);
        setTimeout(() => { warnedRecently = false; }, 5000);
      }
    } else {
      warnStreak = 0;
    }
  }

  async function start(sourceNode) {
    // Si el contexto cambió bajo los pies (pérdida y recreación del AudioContext, o una
    // sesión de radio de por medio), lo montado cuelga de un contexto muerto: `running`
    // mentiría y el medidor quedaría ciego para siempre. Misma comprobación de contexto
    // que hubo que aplicar a las capas de audio por esta clase de bug.
    if (running && ctxRef && ctxRef !== window.audioCtx) stop();
    if (running) return true;
    const ctx = window.audioCtx;
    const src = sourceNode || window.masterOutputGain;
    if (!ctx || !src) { console.warn('[SaturationMonitor] sin audioCtx/master'); return false; }
    // DOS CONTEXTOS DISTINTOS: el worklet se crea en window.audioCtx, pero la fuente sale
    // de window.masterOutputGain, y en el modo radio ese máster pertenece al
    // OfflineAudioContext del trozo que se está renderizando (el grafo se reconstruye por
    // trozo) mientras audioCtx ya ha vuelto al contexto vivo. Conectar uno a otro lanza
    // InvalidAccessError y aborta al llamante. Se veía en CADA arranque de la radio, y solo
    // con CPU lenta: es una carrera con la reconstrucción del grafo.
    //
    // No arrancar es lo correcto además de lo seguro: esto es un MEDIDOR, y en un render
    // offline los medidores no miden nada (nadie lee sus ventanas mientras el render corre).
    if (src.context !== ctx) {
      if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
        console.debug('[SaturationMonitor] fuente y contexto no coinciden (render offline en curso): no se arranca');
      }
      return false;
    }
    if (!(await ensureModule(ctx))) return false;
    node = new AudioWorkletNode(ctx, 'ng-saturation-monitor', { numberOfInputs: 1, numberOfOutputs: 1 });
    node.port.onmessage = (e) => onWindow(e.data);
    sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
    src.connect(node); node.connect(sink); // tap aditivo + keep-alive silencioso
    ctxRef = ctx;
    running = true;
    console.log('[SaturationMonitor] activo — usa SaturationMonitor.summary() para ver el estado');
    return true;
  }

  function stop() {
    if (!running) return;
    try { node.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "sin motivo anotado"); }
    try { sink.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "sin motivo anotado"); }
    ctxRef = null;
    running = false;
  }

  function getStats() {
    return {
      peakDb: Number.isFinite(stats.peakDb) ? +stats.peakDb.toFixed(1) : null,
      nearCeilingPct: +stats.nearPct.toFixed(2),
      clipPct: +stats.clipPct.toFixed(3),
      saturating: stats.saturating,
      running,
    };
  }

  function summary() {
    const s = getStats();
    const genre = (window.state && window.state.autoComposerGenre) || '?';
    console.log(`[SaturationMonitor] género=${genre} · peak=${s.peakDb} dBFS · ` +
      `techo=${s.nearCeilingPct}% · clip=${s.clipPct}% · ${s.saturating ? '⚠ SATURANDO' : '✓ limpio'}`);
    return s;
  }

  window.SaturationMonitor = { start, stop, getStats, summary };

  // Auto-arranque cuando el grafo de audio esté listo (sin estorbar al arranque) —
  // SOLO donde alguien consume las stats automáticamente: el saturation-guard, que actúa
  // en móvil real (o forzado). En escritorio nadie las leía y el worklet quedaba corriendo
  // DSP toda la sesión (auditoría 07-15); allí es diagnóstico bajo demanda:
  // SaturationMonitor.start() en consola (o window.SATURATION_MONITOR_AUTOSTART = true).
  function shouldAutoStart() {
    if (window.SATURATION_MONITOR_AUTOSTART === false) return false;
    if (window.SATURATION_MONITOR_AUTOSTART === true) return true;
    return window.__NGM_REAL_MOBILE === true || window.AUTODJ_SATURATION_GUARD === true;
  }
  function autoStart(attempts) {
    if (!shouldAutoStart()) return;
    if (window.audioCtx && window.masterOutputGain) { start(); return; }
    if (attempts > 0) setTimeout(() => autoStart(attempts - 1), 1500);
  }
  if (typeof window !== 'undefined') {
    setTimeout(() => autoStart(20), 3000);
  }
})();

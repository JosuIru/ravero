/**
 * PRESENCE GUARD — el lazo que le faltaba al auditor de stems (foco 2026-07-05).
 *
 * auditAudibleStems DETECTA "lead tapado por el colchón" (música N dB por
 * encima del lead con ambos activos) pero no ACTÚA. Este guard mide en
 * continuo (taps pasivos baratos sobre instrumentBus/musicBus) y cuando el
 * tapado se SOSTIENE, publica un trim suave del bus de música
 * (window.__presenceGuardMusicTrim) que update-bus-pregains aplica junto al
 * trim del medidor y el de fusión. Al despejarse, suelta despacio.
 *
 * Conservador a propósito (anti-pumping):
 *  - engancha solo tras ~4s sostenidos de tapado; suelta en ~9s.
 *  - trim máximo −3.3 dB (×0.68), en pasos de ×0.06 por tick.
 *  - requiere lead ACTIVO (si el lead calla, no hay nada que destapar y
 *    recortar el colchón solo haría un hueco raro).
 *  - solo con el AutoDJ sonando; en móvil mide a la mitad de cadencia.
 *
 * (El apagado por knob se retiró el 2026-10-19.) Flag: PRESENCE_GUARD_GAP_DB (def 9) es
 * el umbral de tapado. Estado en vivo: window.PresenceGuard.estado().
 * Trace: layerEvents 'PresenceGuard' al engancharse/soltarse (eval lo ve).
 */
(function () {
  'use strict';

  const INTERVALO_MS = () => ((typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE) ? 1800 : 900);
  const LEAD_ACTIVO_DB = -50;
  const TICKS_PARA_ENGANCHAR = 4;
  const TICKS_PARA_SOLTAR = 4;
  const TRIM_MIN = 0.68;          // ≈ −3.3 dB
  const PASO_BAJADA = 0.06;
  const PASO_SUBIDA = 0.03;

  let tapLead = null;
  let tapMusica = null;
  let datos = null;
  let ticksTapado = 0;
  let ticksDespejado = 0;
  let enganchado = false;
  let ultimaMedida = { leadDb: null, musicaDb: null, gapDb: null };

  window.__presenceGuardMusicTrim = 1;

  const dbDe = (rms) => (rms > 0 ? 20 * Math.log10(rms) : -120);

  function asegurarTaps() {
    const ctx = window.audioCtx;
    if (!ctx || ctx.state !== 'running') return false;
    const busLead = window.instrumentOutSum || window.instrumentBus; // suma REAL del lead (synth + samples)
    if (!busLead || !window.musicBus) return false;
    // Los buses deben ser DEL MISMO contexto que audioCtx: durante la radio (y en
    // cualquier baile de contextos) los globals pueden apuntar a un grafo offline —
    // conectar cruzado lanza InvalidAccessError y reventaba el tick sin capturar.
    if (busLead.context !== ctx || window.musicBus.context !== ctx) return false;
    // Taps de un contexto anterior: tirarlos y recrear sobre el vigente.
    if (tapLead && tapLead.context !== ctx) { try { tapLead.disconnect(); } catch (_e) { /* noop */ } tapLead = null; }
    if (tapMusica && tapMusica.context !== ctx) { try { tapMusica.disconnect(); } catch (_e) { /* noop */ } tapMusica = null; }
    if (!tapLead) {
      tapLead = ctx.createAnalyser(); tapLead.fftSize = 2048; tapLead.smoothingTimeConstant = 0;
      busLead.connect(tapLead);
    }
    if (!tapMusica) {
      tapMusica = ctx.createAnalyser(); tapMusica.fftSize = 2048; tapMusica.smoothingTimeConstant = 0;
      window.musicBus.connect(tapMusica);
    }
    if (!datos) datos = new Float32Array(2048);
    return true;
  }

  function rmsDb(tap) {
    tap.getFloatTimeDomainData(datos);
    let suma = 0;
    for (let i = 0; i < datos.length; i += 1) suma += datos[i] * datos[i];
    return dbDe(Math.sqrt(suma / datos.length));
  }

  function trazar(evento) {
    if (window.AutoDJCompositionTrace?.recordLayerEvents) {
      window.AutoDJCompositionTrace.recordLayerEvents('PresenceGuard', 1, { section: evento });
    }
  }

  function tick() {
    // MODO RADIO: no hay mezcla en vivo que vigilar (el audio va cocinado) y un trim
    // <1 heredado del directo haría DUCKING dentro de los renders. Neutro y fuera.
    if (window.__RADIO_RENDER_OFFLINE === true) { window.__presenceGuardMusicTrim = 1; return; }
    const st = window.state;
    if (!st || !st.playing || !st.autoComposerEnabled) return;
    // VENTANA DE ASENTAMIENTO (mismo criterio que auto-mix/loudness): tras cambio de género o
    // arranque, el lead "tapado" es la INTRO (dramaturgia) — corregirlo alimentaba el sube-baja.
    const settleAnchorPres = Math.max(
      Number(typeof autoComposerGenreLastChangeAtMs !== 'undefined' ? autoComposerGenreLastChangeAtMs : 0) || 0,
      Number(typeof lastTransportStartAtMs !== 'undefined' ? lastTransportStartAtMs : 0) || 0);
    if (settleAnchorPres > 0 && performance.now() - settleAnchorPres < 10000) return;
    if (!asegurarTaps()) return;

    const leadDb = rmsDb(tapLead);
    const musicaDb = rmsDb(tapMusica);
    const gapDb = musicaDb - leadDb;
    ultimaMedida = { leadDb: +leadDb.toFixed(1), musicaDb: +musicaDb.toFixed(1), gapDb: +gapDb.toFixed(1) };

    const umbral = Number.isFinite(Number(window.PRESENCE_GUARD_GAP_DB))
      ? Number(window.PRESENCE_GUARD_GAP_DB) : 9;
    const tapado = leadDb > LEAD_ACTIVO_DB && gapDb > umbral;

    if (tapado) { ticksTapado += 1; ticksDespejado = 0; } else { ticksDespejado += 1; ticksTapado = 0; }

    let trim = Number(window.__presenceGuardMusicTrim) || 1;
    if (ticksTapado >= TICKS_PARA_ENGANCHAR) {
      trim = Math.max(TRIM_MIN, trim - PASO_BAJADA);
      if (!enganchado) { enganchado = true; trazar('engancha:gap' + gapDb.toFixed(0)); }
    } else if (enganchado && ticksDespejado >= TICKS_PARA_SOLTAR) {
      trim = Math.min(1, trim + PASO_SUBIDA);
      if (trim >= 1) { enganchado = false; trazar('suelta'); }
    }
    window.__presenceGuardMusicTrim = trim;
  }

  setInterval(tick, INTERVALO_MS());

  window.PresenceGuard = {
    estado: () => ({
      trim: +Number(window.__presenceGuardMusicTrim).toFixed(3),
      enganchado,
      ...ultimaMedida,
    }),
  };
})();

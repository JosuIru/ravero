/**
 * AUDITOR DE MEZCLA POR STEMS (buses) — medición 2026-07-05.
 *
 * El auditor de máster (audible-genre-auditor) mide lo que sale por los
 * altavoces; este mide LOS BUSES POR SEPARADO con taps pasivos simultáneos:
 *
 *   drums (drumsBus) · música/pads (musicBus) · lead/instrumento (instrumentBus)
 *   + master (masterOutputGain) como referencia.
 *
 * Responde a "¿la mezcla está bien REPARTIDA?": bajo/batería enterrados, lead
 * ausente, colchón que tapa — cosas que el máster solo no puede decir.
 *
 * Uso (consola o panel 🎧):  await auditAudibleStems(12)
 * Devuelve métricas por stem (nivel RMS dB, pico, silencio %, ataques/s,
 * centroide espectral) + diagnóstico de BALANCE con veredictos.
 */
(function () {
  'use strict';

  const SAMPLE_INTERVAL_MS = 50;
  const SILENCE_DB = -50;
  const ONSET_RATIO = 1.25;

  const dbFromRms = (rms) => (rms > 0 ? 20 * Math.log10(rms) : -120);

  function crearTap(ctx, bus) {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;
    bus.connect(analyser); // tap pasivo: no altera la cadena audible
    return analyser;
  }

  function medirVentana(analyser, timeData, freqData, acc) {
    analyser.getFloatTimeDomainData(timeData);
    let sum = 0;
    let peak = 0;
    for (let i = 0; i < timeData.length; i += 1) {
      const v = timeData[i];
      sum += v * v;
      const a = Math.abs(v);
      if (a > peak) peak = a;
    }
    const rms = Math.sqrt(sum / timeData.length);
    const db = dbFromRms(rms);
    acc.envelope.push(rms);
    acc.sumSquares += sum / timeData.length;
    acc.ventanas += 1;
    if (db < SILENCE_DB) acc.silencios += 1;
    if (peak > acc.peak) acc.peak = peak;
    // centroide espectral (barato, byte)
    analyser.getByteFrequencyData(freqData);
    let e = 0; let w = 0;
    const binHz = analyser.context.sampleRate / analyser.fftSize;
    for (let i = 0; i < freqData.length; i += 1) {
      const m = freqData[i] / 255;
      e += m; w += m * i * binHz;
    }
    if (e > 0) { acc.centroidSum += w / e; acc.centroidN += 1; }
  }

  function cerrarMetricas(acc, seconds) {
    const env = acc.envelope;
    let onsets = 0;
    for (let i = 2; i < env.length; i += 1) {
      const prev = (env[i - 1] + env[i - 2]) / 2;
      if (env[i] > Math.max(1e-6, prev) * ONSET_RATIO && dbFromRms(env[i]) > SILENCE_DB) onsets += 1;
    }
    return {
      meanDb: +dbFromRms(Math.sqrt(acc.sumSquares / Math.max(1, acc.ventanas))).toFixed(1),
      peakDb: +dbFromRms(acc.peak).toFixed(1),
      silencePct: +(100 * acc.silencios / Math.max(1, acc.ventanas)).toFixed(1),
      onsetsPerSecond: +(onsets / Math.max(1, seconds)).toFixed(2),
      centroidHz: acc.centroidN ? Math.round(acc.centroidSum / acc.centroidN) : 0,
    };
  }

  async function auditAudibleStems(seconds = 12) {
    const ctx = window.audioCtx;
    if (!ctx || ctx.state !== 'running') throw new Error('audioCtx no está corriendo — dale al play');
    const buses = {
      master: window.masterOutputGain || window.masterBus,
      drums: window.drumsBus,
      musica: window.musicBus,
      // instrumentOutSum = donde suma TODO el lead (synth + acústicos sampleados);
      // instrumentBus solo lleva la cadena synth → daba "lead AUSENTE" con la
      // gaita/violín reales sonando (medido). Fallback para grafos viejos.
      lead: window.instrumentOutSum || window.instrumentBus,
    };
    const taps = {};
    const accs = {};
    const timeData = new Float32Array(2048);
    const freqData = new Uint8Array(1024);
    for (const [k, bus] of Object.entries(buses)) {
      if (!bus) continue;
      taps[k] = crearTap(ctx, bus);
      accs[k] = { envelope: [], sumSquares: 0, ventanas: 0, silencios: 0, peak: 0, centroidSum: 0, centroidN: 0 };
    }
    const totalVentanas = Math.max(20, Math.round((seconds * 1000) / SAMPLE_INTERVAL_MS));
    for (let v = 0; v < totalVentanas; v += 1) {
      await new Promise((r) => setTimeout(r, SAMPLE_INTERVAL_MS));
      for (const k of Object.keys(taps)) medirVentana(taps[k], timeData, freqData, accs[k]);
    }
    for (const k of Object.keys(taps)) { try { buses[k].disconnect(taps[k]); } catch (e) { /* ya desconectado */ } }

    const stems = {};
    for (const k of Object.keys(accs)) stems[k] = cerrarMetricas(accs[k], seconds);

    // ---- Diagnóstico de BALANCE (la razón de ser de este auditor) -------------
    const avisos = [];
    const d = stems.drums; const m = stems.musica; const l = stems.lead; const M = stems.master;
    if (d && m && d.silencePct < 90 && m.silencePct < 90) {
      const gap = m.meanDb - d.meanDb;
      if (gap > 10) avisos.push(`batería ENTERRADA: música ${gap.toFixed(1)}dB por encima de drums`);
      if (gap < -12) avisos.push(`música enterrada: drums ${(-gap).toFixed(1)}dB por encima`);
    }
    if (l && M && l.silencePct > 85 && M.silencePct < 40) {
      avisos.push(`lead AUSENTE (${l.silencePct}% silencio) mientras el máster suena — ¿banco sin cargar o canal muteado?`);
    }
    if (l && m && l.silencePct < 70 && m.silencePct < 70 && (m.meanDb - l.meanDb) > 8) {
      avisos.push(`lead tapado por el colchón: música ${(m.meanDb - l.meanDb).toFixed(1)}dB por encima del lead`);
    }
    if (d && d.silencePct > 90 && M && M.silencePct < 40) {
      avisos.push('sin batería audible (¿género sin drums o bus caído?)');
    }

    const result = {
      genre: (window.state && window.state.autoComposerGenre) || null,
      seconds,
      stems,
      avisos,
      verdict: avisos.length ? `BALANCE (${avisos.length} aviso/s)` : 'OK',
    };
    console.log(`[StemsAudit] ${result.genre || '(actual)'} ${result.verdict}`);
    if (typeof console.table === 'function') console.table(stems);
    if (avisos.length) console.log('  → ' + avisos.join('\n  → '));
    return result;
  }

  window.auditAudibleStems = auditAudibleStems;
})();

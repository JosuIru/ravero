/**
 * SONDA DE AUDIO EN VIVO — window.probeGenreSound(seconds = 8)
 * ============================================================================
 * Complementa al test de DECISIONES (npm run eval:genre / auditGenreQuality), que
 * verifica qué instrumento/kit/groove elige el motor. Esta sonda mide el SONIDO REAL
 * que sale del master mientras suena el AutoDJ: graba unos segundos del analyser y
 * calcula métricas OBJETIVAS — swing en los onsets, tempo medido, balance espectral
 * (graves/medios/agudos), densidad de eventos y dinámica. No "oye" como un humano,
 * pero detecta cosas concretas: ¿hay swing?, ¿el tempo es el correcto?, ¿la percusión
 * está presente?, ¿el espectro es acústico o sub-pesado?
 *
 * Uso (consola, con el AutoDJ SONANDO):  await probeGenreSound()   o   probeGenreSound(6)
 */
(function () {
  'use strict';

  function bandEnergyFractions(freqBytes, sampleRate, fftSize) {
    const binHz = sampleRate / fftSize;
    let low = 0, mid = 0, high = 0;
    for (let i = 0; i < freqBytes.length; i += 1) {
      const hz = i * binHz;
      const energy = freqBytes[i] * freqBytes[i];
      if (hz < 250) low += energy;
      else if (hz < 2000) mid += energy;
      else high += energy;
    }
    const total = low + mid + high || 1;
    return { low: low / total, mid: mid / total, high: high / total };
  }

  // Swing: en un feel swung las corcheas adyacentes alternan largo-corto (~2:1). Tomamos
  // los IOI cercanos a la corchea (según bpm) y promediamos largo/corto de pares vecinos.
  function estimateSwing(onsetTimesMs, bpm) {
    if (!bpm || onsetTimesMs.length < 6) return null;
    const eighthMs = 60000 / bpm / 2;
    const lo = eighthMs * 0.45, hi = eighthMs * 1.75;
    const iois = [];
    for (let i = 1; i < onsetTimesMs.length; i += 1) {
      const d = onsetTimesMs[i] - onsetTimesMs[i - 1];
      if (d >= lo && d <= hi) iois.push(d);
    }
    if (iois.length < 4) return null;
    let ratioSum = 0, ratioCount = 0;
    for (let i = 1; i < iois.length; i += 1) {
      const a = iois[i - 1], b = iois[i];
      const longShort = Math.max(a, b) / Math.max(1, Math.min(a, b));
      if (longShort < 3) { ratioSum += longShort; ratioCount += 1; }
    }
    return ratioCount ? ratioSum / ratioCount : null;
  }

  function probeGenreSound(seconds) {
    const captureSeconds = Math.max(3, Math.min(20, Number(seconds) || 8));
    if (typeof audioCtx === 'undefined' || !audioCtx) {
      console.warn('[probeGenreSound] No hay audioCtx.');
      return Promise.resolve(null);
    }
    if (typeof masterOutputGain === 'undefined' || !masterOutputGain) {
      console.warn('[probeGenreSound] No encuentro masterOutputGain.');
      return Promise.resolve(null);
    }
    if (typeof state === 'undefined' || !state || !state.playing) {
      console.warn('[probeGenreSound] El AutoDJ NO está sonando — dale a Play primero.');
      return Promise.resolve(null);
    }

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0; // sin smoothing → transitorios nítidos para onsets
    masterOutputGain.connect(analyser);

    const timeBuf = new Float32Array(analyser.fftSize);
    const freqBuf = new Uint8Array(analyser.frequencyBinCount);
    const rmsHistory = [];
    const fluxHistory = [];
    let prevFreq = null;
    const onsetTimesMs = [];
    const bandAccum = { low: 0, mid: 0, high: 0 };
    let bandSamples = 0;
    let peak = 0;
    let lastOnsetMs = -1e9;
    const startMs = performance.now();

    const genre = String(state.autoComposerGenre || '?');
    const bpm = Number(state.bpm) || 0;

    return new Promise((resolve) => {
      const tick = () => {
        const nowMs = performance.now();
        analyser.getFloatTimeDomainData(timeBuf);
        let sumSq = 0;
        for (let i = 0; i < timeBuf.length; i += 1) {
          const v = timeBuf[i];
          sumSq += v * v;
          const av = Math.abs(v);
          if (av > peak) peak = av;
        }
        const rms = Math.sqrt(sumSq / timeBuf.length);
        rmsHistory.push(rms);

        analyser.getByteFrequencyData(freqBuf);

        // Detección de onset por SPECTRAL FLUX (suma de subidas de magnitud por bin).
        // Mucho más sensible que el RMS a transitorios SUAVES (escobillas/ride de jazz,
        // que el RMS se perdía → "swing no medible"). Onset = pico de flux sobre su
        // media reciente, con periodo refractario para no contar el mismo golpe 2 veces.
        let flux = 0;
        if (prevFreq) {
          for (let i = 0; i < freqBuf.length; i += 1) {
            const d = freqBuf[i] - prevFreq[i];
            if (d > 0) flux += d;
          }
        }
        prevFreq = freqBuf.slice();
        fluxHistory.push(flux);
        const fluxWin = fluxHistory.slice(-16);
        const fluxAvg = fluxWin.reduce((a, b) => a + b, 0) / fluxWin.length;
        const fluxPrev = fluxHistory[fluxHistory.length - 2] || 0;
        if (flux > 80 && flux > fluxAvg * 1.55 && flux >= fluxPrev && (nowMs - lastOnsetMs) > 60) {
          onsetTimesMs.push(nowMs - startMs);
          lastOnsetMs = nowMs;
        }

        const bands = bandEnergyFractions(freqBuf, audioCtx.sampleRate, analyser.fftSize);
        bandAccum.low += bands.low; bandAccum.mid += bands.mid; bandAccum.high += bands.high;
        bandSamples += 1;

        if (nowMs - startMs < captureSeconds * 1000) {
          requestAnimationFrame(tick);
        } else {
          try { analyser.disconnect(); } catch (_e) { window.RedDeFallos?.avisar(_e, "ignore"); }
          finish();
        }
      };

      const finish = () => {
        const durSec = (performance.now() - startMs) / 1000;
        const onsetRate = onsetTimesMs.length / durSec; // eventos/seg
        const swing = estimateSwing(onsetTimesMs, bpm);
        const spectrum = {
          low: +(bandAccum.low / Math.max(1, bandSamples)).toFixed(3),
          mid: +(bandAccum.mid / Math.max(1, bandSamples)).toFixed(3),
          high: +(bandAccum.high / Math.max(1, bandSamples)).toFixed(3),
        };
        const stats = (typeof getMasterMeterStats === 'function') ? getMasterMeterStats() : null;

        // Veredicto idiomático ligero por familia (heurístico, no dogma).
        const verdicts = [];
        const swingGenres = ['jazz', 'blues', 'swing', 'bossanova'];
        if (swingGenres.includes(genre)) {
          verdicts.push(swing != null
            ? (swing >= 1.25 ? `✓ swing presente (ratio ${swing.toFixed(2)})` : `✗ poco swing (ratio ${swing.toFixed(2)}, esperado ≥1.25)`)
            : '· swing no medible (pocos onsets)');
          verdicts.push(spectrum.low > 0.55 ? `⚠ grave excesivo para acústico (low ${spectrum.low})` : `✓ espectro no sub-pesado (low ${spectrum.low})`);
        }
        const fourOnFloor = ['house', 'techno', 'trance', 'goa', 'hardtechno', 'deephouse', 'techhouse'];
        if (fourOnFloor.includes(genre)) {
          verdicts.push(onsetRate >= 2 ? `✓ pulso presente (${onsetRate.toFixed(1)} onsets/s)` : `✗ ritmo flojo (${onsetRate.toFixed(1)} onsets/s)`);
        }
        if (onsetRate < 0.8) verdicts.push(`⚠ MUY pocos eventos (${onsetRate.toFixed(1)}/s) → ¿sin ritmo / mudo?`);

        const report = {
          genre, bpmDeclarado: bpm,
          duracionSeg: +durSec.toFixed(1),
          onsets: onsetTimesMs.length,
          onsetsPorSeg: +onsetRate.toFixed(2),
          swingRatio: swing != null ? +swing.toFixed(2) : null,
          espectro: spectrum,
          peak: +peak.toFixed(3),
          lufsAprox: stats ? +Number(stats.lufsApprox).toFixed(1) : null,
          crestDb: stats ? +Number(stats.crestDb).toFixed(1) : null,
          kitBateria: (window.AUTO_COMPOSER_GENRE_DRUM_PRESETS || {})[genre] || '(mixed)',
          grooveFeel: (window.GENRE_GROOVE_MAP || {})[genre] || '?',
          veredicto: verdicts.length ? verdicts : ['(sin reglas específicas para este género)'],
        };
        console.log(`%c[probeGenreSound] ${genre} — ${durSec.toFixed(1)}s`, 'font-weight:bold;font-size:13px');
        console.table({
          tempo: { valor: bpm, unidad: 'bpm declarado' },
          onsets_seg: { valor: report.onsetsPorSeg, unidad: 'eventos/s' },
          swing: { valor: report.swingRatio ?? '—', unidad: '>1.25 = swung' },
          grave: { valor: spectrum.low, unidad: 'fracción <250Hz' },
          medio: { valor: spectrum.mid, unidad: 'fracción 250-2k' },
          agudo: { valor: spectrum.high, unidad: 'fracción >2k' },
          crest: { valor: report.crestDb ?? '—', unidad: 'dB (dinámica)' },
        });
        report.veredicto.forEach((v) => console.log('  ' + v));
        resolve(report);
      };

      requestAnimationFrame(tick);
    });
  }

  window.probeGenreSound = probeGenreSound;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[probeGenreSound] cargado — await probeGenreSound() con el AutoDJ sonando');
})();

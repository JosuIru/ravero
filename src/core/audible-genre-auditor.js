/**
 * AudibleGenreAuditor — validación AUDIBLE por género (lo que falta tras los
 * tests simbólicos): escucha el MASTER en vivo durante N segundos y mide lo que
 * un oyente nota — repetición, densidad, rango espectral, silencios, clipping y
 * variación — devolviendo una tabla OK/WARN por métrica.
 *
 * No renderiza offline (el transport del AutoDJ es de tiempo real): captura con
 * un AnalyserNode colgado de masterBus mientras suena, así audita EXACTAMENTE la
 * cadena que oye el usuario (mastering/limiter incluidos).
 *
 * Uso en consola (con el AutoDJ sonando):
 *   await auditAudibleGenre('rock', 30)          → métricas del género (lo aplica si hace falta)
 *   await auditAudibleGenre(null, 30)            → audita lo que esté sonando ahora
 *   await auditAudibleAllGenres(['rock','arabic','techno'], 30)  → tabla comparada
 */
(function () {
  'use strict';

  const SAMPLE_INTERVAL_MS = 50;       // envolvente a 20 Hz: suficiente para groove/repetición
  const SETTLE_MS = 4000;              // tras cambiar de género, dejar asentar la transición
  const SILENCE_DB = -50;              // umbral de "no suena nada"
  const ONSET_RATIO = 1.25;            // subida local de envolvente que cuenta como ataque

  function dbFromRms(rms) {
    return rms > 0 ? 20 * Math.log10(rms) : -120;
  }

  // LUFS integrado APROXIMADO (ITU-R BS.1770) a partir de los mean-squares por
  // bloque de una señal YA K-weighted (ver cadena de filtros en auditAudibleGenre).
  // No es un medidor certificado (bloques ~93ms del analyser, no 400ms; mono), pero
  // el K-weighting desenfatiza el sub-bass → mide loudness PERCIBIDA, no RMS plano.
  // Sirve para COMPARAR géneros entre sí (que es el objetivo del render audit): un
  // electrónico cargado de sub tiene RMS alto pero LUFS más bajo, y esto lo revela.
  // Gating de dos etapas del estándar: absoluto a −70 LUFS y relativo a −10 LU.
  const LUFS_OFFSET = 0.691; // offset de energía del filtro K (BS.1770)
  function blockLoudness(meanSquare) {
    return meanSquare > 0 ? -LUFS_OFFSET + 10 * Math.log10(meanSquare) : -120;
  }
  function integratedLufs(blockMeanSquares) {
    if (!blockMeanSquares.length) return -120;
    const meanOf = (idxList) => idxList.reduce((a, i) => a + blockMeanSquares[i], 0) / idxList.length;
    // Gate absoluto: descartar bloques por debajo de −70 LUFS (silencios).
    const absPassed = [];
    for (let i = 0; i < blockMeanSquares.length; i += 1) {
      if (blockLoudness(blockMeanSquares[i]) > -70) absPassed.push(i);
    }
    if (!absPassed.length) return -120;
    // Gate relativo: −10 LU respecto a la media de los que pasaron el absoluto.
    const relThreshold = blockLoudness(meanOf(absPassed)) - 10;
    const relPassed = absPassed.filter((i) => blockLoudness(blockMeanSquares[i]) > relThreshold);
    const finalIdx = relPassed.length ? relPassed : absPassed;
    return +blockLoudness(meanOf(finalIdx)).toFixed(1);
  }

  // Autocorrelación normalizada de la envolvente RMS en un rango de lags (en
  // muestras de envolvente). Pico alto en algún lag = la dinámica se repite con
  // ese periodo. Repetición musical (compases) es esperable; un máximo MUY alto
  // sostenido (>0.93) delata loop clónico sin variación.
  function envelopeRepetition(envelope, minLagSamples, maxLagSamples) {
    const n = envelope.length;
    if (n < maxLagSamples * 2) return { peak: 0, lagSeconds: 0 };
    const mean = envelope.reduce((a, b) => a + b, 0) / n;
    const centered = envelope.map((v) => v - mean);
    const denom = centered.reduce((a, b) => a + b * b, 0) || 1e-9;
    let bestCorr = 0; let bestLag = 0;
    for (let lag = minLagSamples; lag <= maxLagSamples; lag += 1) {
      let num = 0;
      for (let i = 0; i + lag < n; i += 1) num += centered[i] * centered[i + lag];
      const corr = num / denom;
      if (corr > bestCorr) { bestCorr = corr; bestLag = lag; }
    }
    return { peak: +bestCorr.toFixed(3), lagSeconds: +(bestLag * SAMPLE_INTERVAL_MS / 1000).toFixed(2) };
  }

  // Centro y anchura espectral medios a partir del espectro de frecuencia del
  // analyser (byte 0-255 por bin). Anchura pobre = "todo suena en la misma zona".
  function spectralStats(freqByteData, sampleRate, fftSize) {
    const binHz = sampleRate / fftSize;
    let totalEnergy = 0; let weighted = 0; let loBin = -1; let hiBin = -1;
    for (let i = 0; i < freqByteData.length; i += 1) {
      const mag = freqByteData[i] / 255;
      totalEnergy += mag;
      weighted += mag * i * binHz;
      if (mag > 0.04) { if (loBin < 0) loBin = i; hiBin = i; }
    }
    return {
      centroidHz: totalEnergy > 0 ? Math.round(weighted / totalEnergy) : 0,
      rangeHz: hiBin > loBin ? Math.round((hiBin - loBin) * binHz) : 0,
    };
  }

  // REPARTO POR BANDAS EN dB (2026-09-08, "sale más densa, sucia, menos envolvente que un
  // disco"). El centroide no distingue "brillante" de "áspero": una mezcla con un shelf de
  // +4 dB a 3,8 kHz y NADA por encima de 10 kHz tiene el mismo centroide que una con aire.
  // Aquí se mide la energía LINEAL (el byte del analyser es dB entre minDecibels y
  // maxDecibels) de tres bandas contra los medios (200 Hz-4 kHz), que es donde vive la voz
  // de cualquier mezcla:
  //   gravesDb  < 120 Hz     un disco de club ronda +3..+8; una banda 0..+3
  //   aireDb    8-16 kHz     un disco moderno ronda −12..−18; por debajo de −25 es "sordo"
  //   asperezaDb 2,5-5 kHz   la zona que fatiga; un máster comercial ronda −6..−10
  function repartoPorBandasDb(freqByteData, sampleRate, fftSize, minDb, maxDb) {
    const binHz = sampleRate / fftSize;
    const energiaEntre = (desdeHz, hastaHz) => {
      let suma = 0;
      const desde = Math.max(1, Math.floor(desdeHz / binHz));
      const hasta = Math.min(freqByteData.length - 1, Math.ceil(hastaHz / binHz));
      for (let i = desde; i <= hasta; i += 1) {
        const db = minDb + (freqByteData[i] / 255) * (maxDb - minDb);
        suma += Math.pow(10, db / 10);
      }
      return suma;
    };
    const medios = energiaEntre(200, 4000);
    if (!(medios > 0)) return null;
    const relDb = (e) => +(10 * Math.log10(Math.max(1e-12, e) / medios)).toFixed(1);
    return {
      gravesDb: relDb(energiaEntre(20, 120)),
      aireDb: relDb(energiaEntre(8000, 16000)),
      asperezaDb: relDb(energiaEntre(2500, 5000)),
    };
  }

  async function auditAudibleGenre(genreKey, seconds = 30) {
    const ctx = window.audioCtx;
    // Tap POST-limiter (masterOutputGain = lo que sale por los altavoces). Medir
    // en masterBus (pre-cadena de mastering) daba clipping falso masivo: la señal
    // interna en float puede superar 1.0 legalmente antes del limiter.
    const bus = window.masterOutputGain || window.masterBus;
    if (!ctx || !bus) throw new Error('audioCtx/masterOutputGain no disponibles');
    const state = window.state || {};
    if (!state.playing) {
      // (typeof startPlayback eliminado: nunca existió y silenciaba este aviso)
      console.warn('[AudibleAudit] el transporte no está sonando; arranca el AutoDJ antes de auditar');
    }

    // Aplicar el género pedido (si difiere) y dejar asentar la transición.
    const wantGenre = genreKey ? String(genreKey).toLowerCase() : null;
    if (wantGenre && String(state.autoComposerGenre).toLowerCase() !== wantGenre
        && typeof window.applyAutoComposerGenreImmediate === 'function') {
      window.applyAutoComposerGenreImmediate(wantGenre, { smoothTransition: false });
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    }

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0;
    bus.connect(analyser); // tap pasivo: no altera la cadena audible

    // Cadena K-weighting (BS.1770) para LUFS percibido: high-shelf +4 dB (realza
    // presencia) → high-pass ~38 Hz (quita el peso del sub que el oído no pesa).
    // Tap paralelo pasivo; el analyser cuelga del FINAL de la cadena K.
    const kShelf = ctx.createBiquadFilter();
    kShelf.type = 'highshelf'; kShelf.frequency.value = 1500; kShelf.gain.value = 4;
    const kHighpass = ctx.createBiquadFilter();
    kHighpass.type = 'highpass'; kHighpass.frequency.value = 38; kHighpass.Q.value = 0.5;
    const kAnalyser = ctx.createAnalyser();
    kAnalyser.fftSize = 4096; kAnalyser.smoothingTimeConstant = 0;
    bus.connect(kShelf); kShelf.connect(kHighpass); kHighpass.connect(kAnalyser);
    const kTimeData = new Float32Array(kAnalyser.fftSize);
    const kBlockMeanSquares = [];

    const timeData = new Float32Array(analyser.fftSize);
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const envelope = [];
    let clippedWindows = 0; let peakAbs = 0; let onsets = 0;
    let centroidSum = 0; let rangeSum = 0; let freqSamples = 0;

    // MEDIDAS DE "SUCIO" (2026-09-02). LUFS/crest/centroide son ciegas a lo que ensucia
    // una mezcla sin subirla: la modulación (chorus/flanger que mueve fase y espectro) y
    // el emborronado. Tres ojos nuevos, todos pasivos:
    //   · spectralFlux: cuánto cambia el espectro entre dos lecturas seguidas (0..1).
    //     Una mezcla estable con ataques da flujo moderado; un flanger o un vibrato de
    //     filtro lo suben sin cambiar la energía.
    //   · centroidWobble: desviación típica del centroide / media. Es el "vaivén" del
    //     brillo — un filtro barriendo o una modulación lo mueven; una mezcla quieta no.
    //   · stereoCorrelation: correlación L/R media (1 = mono, 0 = descorrelacionado,
    //     <0 = contrafase). El chorus estéreo y las cancelaciones de fase la bajan.
    const splitter = ctx.createChannelSplitter(2);
    const analyserL = ctx.createAnalyser(); analyserL.fftSize = 2048; analyserL.smoothingTimeConstant = 0;
    const analyserR = ctx.createAnalyser(); analyserR.fftSize = 2048; analyserR.smoothingTimeConstant = 0;
    bus.connect(splitter); splitter.connect(analyserL, 0); splitter.connect(analyserR, 1);
    // CORRELACIÓN SIN EL GRAVE (2026-09-08): la correlación de banda completa la dominan el
    // bombo y el bajo, que van al centro en cualquier mezcla, así que sale 0,9 aunque los
    // pads vayan a ±0,8. Un segundo par de analizadores tras un highpass a 300 Hz mide la
    // anchura donde el oído la percibe (medios y agudos): es la que separa "envolvente" de
    // "mono con un bombo".
    const hpAnchura = ctx.createBiquadFilter(); hpAnchura.type = 'highpass'; hpAnchura.frequency.value = 300; hpAnchura.Q.value = 0.7;
    const splitterAgudos = ctx.createChannelSplitter(2);
    const analyserLAgudos = ctx.createAnalyser(); analyserLAgudos.fftSize = 2048; analyserLAgudos.smoothingTimeConstant = 0;
    const analyserRAgudos = ctx.createAnalyser(); analyserRAgudos.fftSize = 2048; analyserRAgudos.smoothingTimeConstant = 0;
    bus.connect(hpAnchura); hpAnchura.connect(splitterAgudos); splitterAgudos.connect(analyserLAgudos, 0); splitterAgudos.connect(analyserRAgudos, 1);
    const timeLAgudos = new Float32Array(2048); const timeRAgudos = new Float32Array(2048);
    let corrAgudosSum = 0; let corrAgudosSamples = 0;
    const timeL = new Float32Array(analyserL.fftSize);
    const timeR = new Float32Array(analyserR.fftSize);
    let corrSum = 0; let corrSamples = 0;
    let prevFreq = null; let fluxSum = 0; let fluxSamples = 0;
    const centroids = [];
    const repartoSum = { gravesDb: 0, aireDb: 0, asperezaDb: 0, n: 0 };

    const totalSamples = Math.max(20, Math.round((seconds * 1000) / SAMPLE_INTERVAL_MS));
    for (let i = 0; i < totalSamples; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, SAMPLE_INTERVAL_MS));
      analyser.getFloatTimeDomainData(timeData);
      let sumSquares = 0; let windowPeak = 0;
      for (let s = 0; s < timeData.length; s += 1) {
        const v = timeData[s];
        sumSquares += v * v;
        const absV = Math.abs(v);
        if (absV > windowPeak) windowPeak = absV;
      }
      const rms = Math.sqrt(sumSquares / timeData.length);
      envelope.push(rms);
      // Mean-square del bloque K-weighted (para LUFS percibido).
      kAnalyser.getFloatTimeDomainData(kTimeData);
      let kSumSquares = 0;
      for (let s = 0; s < kTimeData.length; s += 1) kSumSquares += kTimeData[s] * kTimeData[s];
      kBlockMeanSquares.push(kSumSquares / kTimeData.length);
      if (windowPeak > peakAbs) peakAbs = windowPeak;
      if (windowPeak >= 0.985) clippedWindows += 1;
      // Detección de ataques: subida LOCAL de la envolvente (vs media de las
      // últimas ventanas), tolerante a señal comprimida por el limiter — la EMA
      // larga con umbral ×1.6 contaba ~0 onsets en rock denso.
      if (envelope.length > 6) {
        const recent = envelope.slice(-7, -1);
        const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
        if (recentAvg > 1e-4 && rms > recentAvg * ONSET_RATIO) onsets += 1;
      }
      // Espectro cada ~4 ventanas (barato y suficiente para el promedio).
      if (i % 4 === 0) {
        analyser.getByteFrequencyData(freqData);
        const stats = spectralStats(freqData, ctx.sampleRate, analyser.fftSize);
        if (stats.centroidHz > 0) { centroidSum += stats.centroidHz; rangeSum += stats.rangeHz; freqSamples += 1; centroids.push(stats.centroidHz); }
        const reparto = repartoPorBandasDb(freqData, ctx.sampleRate, analyser.fftSize, analyser.minDecibels, analyser.maxDecibels);
        if (reparto) { repartoSum.gravesDb += reparto.gravesDb; repartoSum.aireDb += reparto.aireDb; repartoSum.asperezaDb += reparto.asperezaDb; repartoSum.n += 1; }
        if (prevFreq) {
          let diff = 0; let total = 0;
          for (let b = 0; b < freqData.length; b += 1) { diff += Math.abs(freqData[b] - prevFreq[b]); total += freqData[b] + prevFreq[b]; }
          if (total > 0) { fluxSum += diff / total; fluxSamples += 1; }
        }
        prevFreq = Uint8Array.from(freqData);
      }
      // Correlación L/R de la ventana (Pearson sobre las muestras).
      analyserL.getFloatTimeDomainData(timeL);
      analyserR.getFloatTimeDomainData(timeR);
      let sumL = 0; let sumR = 0;
      for (let s = 0; s < timeL.length; s += 1) { sumL += timeL[s]; sumR += timeR[s]; }
      const meanL = sumL / timeL.length; const meanR = sumR / timeR.length;
      let cov = 0; let varL = 0; let varR = 0;
      for (let s = 0; s < timeL.length; s += 1) {
        const dl = timeL[s] - meanL; const dr = timeR[s] - meanR;
        cov += dl * dr; varL += dl * dl; varR += dr * dr;
      }
      if (varL > 1e-9 && varR > 1e-9) { corrSum += cov / Math.sqrt(varL * varR); corrSamples += 1; }
      analyserLAgudos.getFloatTimeDomainData(timeLAgudos);
      analyserRAgudos.getFloatTimeDomainData(timeRAgudos);
      let covA = 0; let varLA = 0; let varRA = 0;
      for (let k = 0; k < timeLAgudos.length; k += 1) { covA += timeLAgudos[k] * timeRAgudos[k]; varLA += timeLAgudos[k] * timeLAgudos[k]; varRA += timeRAgudos[k] * timeRAgudos[k]; }
      if (varLA > 1e-9 && varRA > 1e-9) { corrAgudosSum += covA / Math.sqrt(varLA * varRA); corrAgudosSamples += 1; }
    }
    try { bus.disconnect(analyser); } catch (e) { /* noop */ }
    try { bus.disconnect(splitter); splitter.disconnect(); analyserL.disconnect(); analyserR.disconnect(); } catch (e) { /* noop */ }
    try { bus.disconnect(hpAnchura); hpAnchura.disconnect(); splitterAgudos.disconnect(); analyserLAgudos.disconnect(); analyserRAgudos.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'auditor: desconectar analizadores de anchura'); }
    try { bus.disconnect(kShelf); kShelf.disconnect(); kHighpass.disconnect(); } catch (e) { /* noop */ }

    const lufs = integratedLufs(kBlockMeanSquares);
    const silentWindows = envelope.filter((rms) => dbFromRms(rms) < SILENCE_DB).length;
    const meanRms = envelope.reduce((a, b) => a + b, 0) / envelope.length;
    const crestDb = +(dbFromRms(peakAbs) - dbFromRms(meanRms)).toFixed(1);
    // Lags de 2 s a 1/3 de la captura: cubre 1-8 compases a tempos normales.
    const repetition = envelopeRepetition(
      envelope,
      Math.round(2000 / SAMPLE_INTERVAL_MS),
      Math.round((seconds * 1000 / 3) / SAMPLE_INTERVAL_MS)
    );
    const onsetsPerSecond = +(onsets / seconds).toFixed(2);
    const silencePct = +(100 * silentWindows / envelope.length).toFixed(1);
    const clippingPct = +(100 * clippedWindows / envelope.length).toFixed(1);

    const metrics = {
      genre: wantGenre || String(state.autoComposerGenre || '?'),
      seconds,
      meanDb: +dbFromRms(meanRms).toFixed(1),
      lufs, // loudness percibida aprox (K-weighted, para comparar géneros)
      peakDb: +dbFromRms(peakAbs).toFixed(1),
      crestDb,
      silencePct,
      clippingPct,
      onsetsPerSecond,
      repetitionPeak: repetition.peak,
      repetitionLagSeconds: repetition.lagSeconds,
      spectralCentroidHz: freqSamples ? Math.round(centroidSum / freqSamples) : 0,
      spectralRangeHz: freqSamples ? Math.round(rangeSum / freqSamples) : 0,
      spectralFlux: fluxSamples ? +(fluxSum / fluxSamples).toFixed(3) : 0,
      gravesDb: repartoSum.n ? +(repartoSum.gravesDb / repartoSum.n).toFixed(1) : null,
      aireDb: repartoSum.n ? +(repartoSum.aireDb / repartoSum.n).toFixed(1) : null,
      asperezaDb: repartoSum.n ? +(repartoSum.asperezaDb / repartoSum.n).toFixed(1) : null,
      centroidWobble: (() => {
        if (centroids.length < 2) return 0;
        const media = centroids.reduce((a, b) => a + b, 0) / centroids.length;
        const varianza = centroids.reduce((a, c) => a + (c - media) * (c - media), 0) / centroids.length;
        return media > 0 ? +(Math.sqrt(varianza) / media).toFixed(3) : 0;
      })(),
      stereoCorrelation: corrSamples ? +(corrSum / corrSamples).toFixed(3) : 1,
      stereoCorrelationAgudos: corrAgudosSamples ? +(corrAgudosSum / corrAgudosSamples).toFixed(3) : 1,
    };

    // Veredictos: umbrales de partida razonables; afinar por género con el uso.
    metrics.warnings = [];
    if (metrics.silencePct > 20) metrics.warnings.push(`silencio ${metrics.silencePct}% (>20%): huecos audibles`);
    if (metrics.clippingPct > 0.5) metrics.warnings.push(`clipping ${metrics.clippingPct}% de ventanas`);
    if (metrics.repetitionPeak > 0.93) metrics.warnings.push(`repetición ${metrics.repetitionPeak} @ ${metrics.repetitionLagSeconds}s: dinámica clónica`);
    if (metrics.onsetsPerSecond < 0.5) metrics.warnings.push(`densidad ${metrics.onsetsPerSecond} ataques/s (<0.5): estático`);
    if (metrics.crestDb < 6) metrics.warnings.push(`crest ${metrics.crestDb}dB (<6): aplastado, sin dinámica`);
    if (metrics.spectralRangeHz < 2500) metrics.warnings.push(`rango espectral ${metrics.spectralRangeHz}Hz (<2500): todo en la misma zona`);
    if (metrics.meanDb < -38) metrics.warnings.push(`nivel medio ${metrics.meanDb}dB: suena muy bajo`);
    metrics.verdict = metrics.warnings.length === 0 ? 'OK' : `WARN (${metrics.warnings.length})`;
    console.log(`[AudibleAudit] ${metrics.genre} ${metrics.verdict} | LUFS=${metrics.lufs} mean=${metrics.meanDb}dB rep=${metrics.repetitionPeak}@${metrics.repetitionLagSeconds}s dens=${metrics.onsetsPerSecond}/s crest=${metrics.crestDb}dB`);
    if (metrics.warnings.length) console.log('  → ' + metrics.warnings.join('\n  → '));
    return metrics;
  }

  // CONTRASTE POR SECCIÓN ("estribillos más potentes"): muestrea N segundos
  // etiquetando cada ventana con la sección activa y devuelve nivel/densidad por
  // sección + el LIFT verse→chorus en dB. Un chorus que pega de verdad debería
  // subir ≥2.5-4 dB y ganar densidad; ~0 dB = "no se nota el estribillo".
  async function auditSectionContrast(seconds = 90) {
    const ctx = window.audioCtx;
    const bus = window.masterOutputGain || window.masterBus;
    if (!ctx || !bus) throw new Error('audioCtx/masterOutputGain no disponibles');
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0;
    bus.connect(analyser);
    const timeData = new Float32Array(analyser.fftSize);
    const bySection = Object.create(null);
    const totalSamples = Math.max(40, Math.round((seconds * 1000) / SAMPLE_INTERVAL_MS));
    let prevRms = 0;
    for (let i = 0; i < totalSamples; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, SAMPLE_INTERVAL_MS));
      analyser.getFloatTimeDomainData(timeData);
      let sumSquares = 0;
      for (let s = 0; s < timeData.length; s += 1) sumSquares += timeData[s] * timeData[s];
      const rms = Math.sqrt(sumSquares / timeData.length);
      const state = window.state || {};
      const section = String(state.autoComposerBandSection || state.autoComposerMacroPhase || '?').toLowerCase();
      const bucket = bySection[section] || (bySection[section] = { sumRms: 0, windows: 0, onsets: 0 });
      bucket.sumRms += rms;
      bucket.windows += 1;
      if (prevRms > 1e-4 && rms > prevRms * ONSET_RATIO) bucket.onsets += 1;
      prevRms = rms;
    }
    try { bus.disconnect(analyser); } catch (e) { /* noop */ }
    const sections = Object.entries(bySection)
      .filter(([, b]) => b.windows >= 20) // descartar secciones apenas muestreadas
      .map(([name, b]) => ({
        section: name,
        seconds: +(b.windows * SAMPLE_INTERVAL_MS / 1000).toFixed(1),
        meanDb: +dbFromRms(b.sumRms / b.windows).toFixed(1),
        onsetsPerSecond: +(b.onsets / (b.windows * SAMPLE_INTERVAL_MS / 1000)).toFixed(2),
      }))
      .sort((a, b) => b.meanDb - a.meanDb);
    const verse = sections.find((s) => /verse/.test(s.section));
    const chorus = sections.find((s) => /chorus|drop/.test(s.section));
    const result = {
      genre: String(window.state?.autoComposerGenre || '?'),
      sections,
      chorusLiftDb: (verse && chorus) ? +(chorus.meanDb - verse.meanDb).toFixed(1) : null,
      chorusDensityRatio: (verse && chorus && verse.onsetsPerSecond > 0)
        ? +(chorus.onsetsPerSecond / verse.onsetsPerSecond).toFixed(2) : null,
    };
    if (console.table) console.table(sections);
    console.log(`[SectionContrast] ${result.genre} lift verse→chorus: ${result.chorusLiftDb} dB · densidad ×${result.chorusDensityRatio}`);
    return result;
  }

  async function auditAudibleAllGenres(genreList, secondsPerGenre = 30) {
    const genres = Array.isArray(genreList) && genreList.length
      ? genreList
      : ['rock', 'techno', 'arabic', 'jazz', 'house', 'ambient'];
    const results = [];
    for (const genre of genres) {
      try {
        results.push(await auditAudibleGenre(genre, secondsPerGenre));
      } catch (err) {
        results.push({ genre, verdict: 'ERROR', error: err && err.message });
      }
    }
    if (console.table) console.table(results.map(({ warnings, ...row }) => row));
    return results;
  }

  window.auditAudibleGenre = auditAudibleGenre;
  window.auditAudibleAllGenres = auditAudibleAllGenres;
  window.auditSectionContrast = auditSectionContrast;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AudibleGenreAuditor] Módulo cargado');
})();

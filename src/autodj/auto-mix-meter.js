/**
 * AUTO-MIX POR MEDICIÓN — equilibra el balance DRUMS ↔ MÚSICA escuchando la señal real.
 *
 * Los targets de mezcla son ESTÁTICOS (channelVols por género): asumen un nivel de música que
 * no siempre coincide con lo que el género genera de verdad (un banco con el gain hundido, un
 * género con la melodía naturalmente floja, o al revés). Resultado: "a veces unos instrumentos
 * se oyen muy bajos y otros se salen". Este módulo MIDE el nivel real del bus de drums y del bus
 * melódico con analysers en PARALELO (solo observan, no alteran la señal) y, si la música queda
 * enterrada bajo la base rítmica o se sale por encima, empuja un TRIM SUAVE que el balance de
 * volumen (apply-volume-balance) consume. Corrige dinámicamente lo que los targets fijos no captan.
 *
 * Anti-bombeo: medición lenta (1.6s; 2.6s en hardware débil), corrección de ±0.03 por paso con
 * suavizado, y límites duros (0.75–1.4). Solo actúa cuando hay señal de drums (si no, no mide).
 * Flags: window.AUTO_MIX_ENABLED=false (desactiva), window.AUTO_MIX_MUSIC_RATIO (objetivo música/drums).
 */
(function () {
  'use strict';

  let drumsAnalyser = null;
  let musicAnalyser = null;
  let probeBuffer = null;
  let autoMixTimerId = null;

  // Trim que multiplica el target de música en el balance. 1.0 = sin corrección. Global para que
  // apply-volume-balance lo lea sin acoplar módulos.
  if (typeof window.autoMixMusicTrim !== 'number') window.autoMixMusicTrim = 1.0;

  function ensureAnalysers() {
    const ctx = window.audioCtx;
    if (!ctx) return false;
    if (drumsAnalyser && musicAnalyser) return true;
    try {
      // El bus melódico (instrumentBus) lleva lead/pads/teclas/bajo; el de percusión, drumsBus.
      // connect(analyser) es una derivación PARALELA: el bus sigue yendo a su destino normal por
      // su conexión existente, el analyser solo lo observa. No introduce latencia ni corta señal.
      if (window.drumsBus && !drumsAnalyser) {
        drumsAnalyser = ctx.createAnalyser();
        drumsAnalyser.fftSize = 1024;
        drumsAnalyser.smoothingTimeConstant = 0.6;
        window.drumsBus.connect(drumsAnalyser);
      }
      const musicSource = window.instrumentBus || window.musicBus;
      if (musicSource && !musicAnalyser) {
        musicAnalyser = ctx.createAnalyser();
        musicAnalyser.fftSize = 1024;
        musicAnalyser.smoothingTimeConstant = 0.6;
        musicSource.connect(musicAnalyser);
      }
      if (!probeBuffer) probeBuffer = new Float32Array(1024);
    } catch (_err) {
      return false; // si algo falla, el auto-mix queda inerte (trim 1.0) — nunca rompe el audio
    }
    return Boolean(drumsAnalyser && musicAnalyser);
  }

  function measureRms(analyser) {
    if (!analyser || !probeBuffer) return 0;
    analyser.getFloatTimeDomainData(probeBuffer);
    let sumSquares = 0;
    for (let i = 0; i < probeBuffer.length; i += 1) sumSquares += probeBuffer[i] * probeBuffer[i];
    return Math.sqrt(sumSquares / probeBuffer.length);
  }

  function autoMixTick() {
    const state = window.state;
    if (!state || !state.playing) return;
    if (!ensureAnalysers()) return;
    // NO medir en pleno CAMBIO DE GÉNERO: durante el dip la música baja A PROPÓSITO y el lazo la
    // leía "enterrada" → +0.03 por tick durante todo el dip = TRINQUETE hacia arriba en cada cambio
    // (medido en vivo: 1.09→1.24 en 6 cambios) → tras el dip la música volvía MÁS alta cada vez =
    // "se sube el volumen y se satura" hasta que el limiter machaca (microparones percibidos).
    if (window.__genreCrossfadeActive) return;
    if (window.GenreTransition && typeof window.GenreTransition.isInProgress === 'function'
        && window.GenreTransition.isInProgress()) return;
    // VENTANA DE ASENTAMIENTO (fix "el volumen empieza bajo, sube, baja y se estabiliza"): tras el
    // cambio de género o el arranque, el nivel bajo es DRAMATURGIA (dip+intro), no error de mezcla —
    // corregirlo producía el sube-baja (lazos persiguiéndose). 10s de tregua.
    const settleAnchorMix = Math.max(
      Number(typeof autoComposerGenreLastChangeAtMs !== 'undefined' ? autoComposerGenreLastChangeAtMs : 0) || 0,
      Number(typeof lastTransportStartAtMs !== 'undefined' ? lastTransportStartAtMs : 0) || 0);
    if (settleAnchorMix > 0 && performance.now() - settleAnchorMix < 10000) return;

    const drumsRms = measureRms(drumsAnalyser);
    const musicRms = measureRms(musicAnalyser);
    // Sin base rítmica audible no hay referencia fiable (breakdowns, intros) → no tocar el trim.
    if (drumsRms < 0.0008) return;

    // Objetivo: la música debe estar PRESENTE frente a la base. Apuntamos a music ≈ 1.0× drums
    // (RMS) como zona sana; por debajo se entierra, muy por encima se sale. Tunable por género/gusto.
    // ALINEADO CON EL OÍDO (2026-08-01, "los instrumentos no bajan con el comando"):
    // si el usuario baja lo melódico en la fuente (MIX_MELODICOS_DB, def −1,5), este
    // lazo veía "música enterrada" y la SUBÍA de vuelta hasta +2,9 dB — el lazo
    // cerrado cancelaba el knob (el solape S8, en su versión de directo). El objetivo
    // del lazo escala ahora con el MISMO offset: defiende el balance elegido a oído
    // en vez de pelearlo.
    const offsetMelodicosDb = Number.isFinite(Number(window.MIX_MELODICOS_DB))
      ? Number(window.MIX_MELODICOS_DB) : -1.5;
    const targetRatio = (Number.isFinite(Number(window.AUTO_MIX_MUSIC_RATIO))
      ? Number(window.AUTO_MIX_MUSIC_RATIO) : 1.0) * Math.pow(10, offsetMelodicosDb / 20)
      * Math.pow(10, (window.MezclaDeLasReferencias ? window.MezclaDeLasReferencias.deltaDelResto(window.state && window.state.autoComposerGenre) : 0) / 20);
    const currentRatio = musicRms / drumsRms;

    // MÁSTER CALIENTE = NO empujar hacia arriba: si el limiter ya está machacando (picos>0.93 o el
    // safety trim recortando), subir la música solo añade más clipping/bombeo — mejor regresar a 1.0.
    const safetyTrimNode = (typeof masterSafetyTrim !== 'undefined') ? masterSafetyTrim : window.masterSafetyTrim;
    const peakEmaNow = (typeof masterAudioPeakEma !== 'undefined') ? masterAudioPeakEma : (window.masterAudioPeakEma || 0);
    const masterCaliente = peakEmaNow > 0.93
      || (safetyTrimNode && Number(safetyTrimNode.gain?.value) < 0.95);

    let desiredTrim = window.autoMixMusicTrim;
    if (currentRatio < targetRatio * 0.8 && !masterCaliente) {
      desiredTrim += 0.03;        // música enterrada → subir despacio (solo con headroom real)
    } else if (currentRatio > targetRatio * 1.5) {
      desiredTrim -= 0.03;        // música se sale → bajar despacio
    } else {
      // En zona sana (o máster caliente), dejar que el trim REGRESE hacia 1.0 (no acumular corrección).
      desiredTrim += (1.0 - desiredTrim) * 0.1;
    }
    desiredTrim = Math.max(0.75, Math.min(1.4, desiredTrim));
    // Suavizado extra: el cambio aplicado es una fracción del deseado → sin saltos audibles.
    window.autoMixMusicTrim += (desiredTrim - window.autoMixMusicTrim) * 0.5;
  }

  function startAutoMixMeter() {
    if (autoMixTimerId) return;
    const lowEnd = typeof window.isLowEndDevice === 'function' && window.isLowEndDevice();
    const periodMs = lowEnd ? 2600 : 1600;
    const reg = window.TimerRegistry;
    autoMixTimerId = (reg && typeof reg.setInterval === 'function')
      ? reg.setInterval(autoMixTick, periodMs, 'audio')
      : setInterval(autoMixTick, periodMs);
  }
  window.startAutoMixMeter = startAutoMixMeter;

  // Arranca cuando hay AudioContext; si aún no, al primer gesto de usuario (cuando se crea).
  if (window.audioCtx) {
    startAutoMixMeter();
  } else {
    const arrancar = () => { if (window.audioCtx) startAutoMixMeter(); };
    document.addEventListener('pointerdown', arrancar, { once: true });
    document.addEventListener('keydown', arrancar, { once: true });
  }
})();

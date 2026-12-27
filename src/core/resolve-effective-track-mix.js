/**
 * ¿POR QUÉ (NO) SUENA ESTA PISTA? — resolveEffectiveTrackMix(trackId)
 * ============================================================================
 * Paso 3 del norte arquitectónico (auditoría 2026-07-08): demasiados sistemas
 * con permiso para decidir lo mismo → cuando una pista no se oye, el porqué
 * está repartido entre 6 capas. Esta función REÚNE (solo lectura, cero side
 * effects) todas las decisiones que afectan a una pista y emite un veredicto
 * legible. Es la versión productizada del trabajo detective manual de la caza
 * del bajo (clips placeholder, canal vacío, veto del plan, capa que descansa…).
 *
 * Uso (consola):  resolveEffectiveTrackMix('bass')
 *                 resolveEffectiveTrackMixAll()   // tabla de todas las pistas
 */
(function () {
  "use strict";

  function resolveEffectiveTrackMix(trackId) {
    const state = window.state || {};
    const id = String(trackId || "");
    const canal = state.channels?.[id] || null;
    const genero = String(state.autoComposerGenre || "mixed").toLowerCase();
    const faseMacro = String(state.autoComposerMacroPhase || "");
    const STEPS = window.STEPS || 16;
    const compasActual = Math.floor((Number(state.playbackStepCounter) || 0) / STEPS);

    const info = {
      trackId: id,
      genero,
      faseMacro,
      compas: compasActual,
      // — instrumento —
      instrumentoCanal: canal ? (canal.instrument || null) : null,
      instrumentoMapa: (typeof window.getGenreTrackInstrument === "function")
        ? window.getGenreTrackInstrument(genero, id) : null,
      // — mezcla de canal —
      canalVolumen: canal ? +(Number(canal.volume) || 0).toFixed(3) : null,
      canalMuted: canal ? Boolean(canal.muted) : null,
      perdidoPorSolo: (state.soloed instanceof Set) && state.soloed.size > 0 && !state.soloed.has(id),
      faderArrangement: +(Number(state.mix?.[id]?.volume ?? 1)).toFixed(3),
      // — decisiones de composición/forma —
      capaQueDescansa: String(state.autoComposerSongRestLayer || "") === id,
      spotlightDeSeccion: (typeof window.sectionLayerPlanSpotlight === "function")
        ? window.sectionLayerPlanSpotlight(genero, faseMacro) === id : false,
      vetadaPorPlan: (typeof window.sectionLayerPlanSaysRest === "function")
        ? window.sectionLayerPlanSaysRest(genero, faseMacro, id.toLowerCase()) : false,
      // — material —
      clipActivo: null,
      notasEnClipActivo: 0,
      esPlaceholder: false,
      // — routing —
      bus: (window.ChannelMixer && typeof window.ChannelMixer.getTrackBus === "function")
        ? window.ChannelMixer.getTrackBus(id) : null,
    };

    // Clip activo bajo el playhead + notas vivas
    for (const clip of (window.arrangementState?.clips || [])) {
      if (!clip || clip.trackId !== id || !clip.midiClipId) continue;
      const ini = Number(clip.startBar) || 0;
      const dur = Math.max(1, Math.round(Number(clip.durationBars) || 1));
      if (compasActual < ini || compasActual >= ini + dur) continue;
      const mc = typeof window.getMidiClip === "function" ? window.getMidiClip(clip.midiClipId) : null;
      const notas = (mc && Array.isArray(mc.notes)) ? mc.notes : [];
      info.clipActivo = `bar ${ini} (${dur}c)`;
      info.notasEnClipActivo = notas.length;
      info.esPlaceholder = notas.length > 0 && !mc.__compositionTrace
        && new Set(notas.map((n) => n && n.pitch)).size <= 1;
      break;
    }

    // GOTCHA de ruta conocida: el bajo SAMPLEADO no pasa por el canal bass
    // (una sonda que tape channels.bass.input mide silencio) — ver memoria
    // bass-placeholder-clavado-c2.
    const bancosReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    info.rutaVoz = (/bass/.test(id) && info.instrumentoCanal
      && Object.prototype.hasOwnProperty.call(bancosReales, info.instrumentoCanal))
      ? "sampler→instrumentOutSum (NO pasa por el nodo del canal)"
      : "canal/one-shot estándar";

    // — veredicto legible (en orden de probabilidad de "no se oye") —
    const razones = [];
    if (!canal) razones.push("SIN CANAL: la pista no existe en state.channels");
    if (info.canalMuted) razones.push("MUTEADA (channel.muted)");
    if (info.perdidoPorSolo) razones.push("PERDIDA POR SOLO (hay solo activo en otra pista)");
    if (info.vetadaPorPlan) razones.push(`VETADA por el plan de capas en '${faseMacro}' (dramaturgia: silencio intencional)`);
    if (info.clipActivo && info.notasEnClipActivo === 0) razones.push("CLIP ACTIVO SIN NOTAS (¿aún sin refresh?)");
    if (!info.clipActivo) razones.push("SIN CLIP bajo el playhead ahora mismo");
    if (info.esPlaceholder) razones.push("PLACEHOLDER (una sola altura sin traza — el relleno urgente debería sustituirlo)");
    if (info.capaQueDescansa) razones.push("CAPA QUE DESCANSA de esta canción (×REST_LAYER_MUL en el cuerpo)");
    if (Number(info.canalVolumen) < 0.15 && !info.canalMuted) razones.push(`VOLUMEN DE CANAL HUNDIDO (${info.canalVolumen} — respiración de valle/lazo)`);
    if (info.instrumentoMapa && info.instrumentoCanal && info.instrumentoMapa !== info.instrumentoCanal) {
      razones.push(`INSTRUMENTO DESALINEADO: canal='${info.instrumentoCanal}' vs mapa='${info.instrumentoMapa}' (¿arrastre de género anterior?)`);
    }
    info.veredicto = razones.length ? razones : ["sin bloqueos evidentes — si no se oye, medir con eval:balance (sonoridad del timbre/bus)"];
    return info;
  }

  function resolveEffectiveTrackMixAll() {
    const state = window.state || {};
    const filas = Object.keys(state.channels || {}).map((id) => {
      const r = resolveEffectiveTrackMix(id);
      return {
        pista: id,
        vol: r.canalVolumen,
        mute: r.canalMuted,
        notas: r.notasEnClipActivo,
        instrumento: r.instrumentoCanal,
        veredicto: r.veredicto[0],
      };
    });
    if (typeof console.table === "function") console.table(filas);
    return filas;
  }

  window.resolveEffectiveTrackMix = resolveEffectiveTrackMix;
  window.resolveEffectiveTrackMixAll = resolveEffectiveTrackMixAll;
})();

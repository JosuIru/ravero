// Predicados y getters varios de pista/canal/sampler. Migrados del monolito app.js
// (lote 21). Deps globales: state, TRACKS, IS_MOBILE_DEVICE, mobilePlayStabilizeUntilMs,
// trackSliderCache, workspaceProfilePreset, window.InstrumentEngine, y funciones globales
// isDrumLikeInstrument / ensureChannelLatencyDefaults. Cada uno consumido por src/.
(function () {
  "use strict";

  // ¿Pista melódica de AutoDJ? (no percusión ni bajo).
  function isAutoDjMelodicTrackId(trackId) {
    const id = String(trackId || "").toLowerCase();
    return Boolean(id) && !isDrumLikeInstrument(id, id) && !/(bass|sub|808)/.test(id);
  }

  // ¿Esta pista lleva la VOZ PRINCIPAL? (2026-09-09) — melódica, que no sea capa de
  // acompañamiento, y que no viva en el sótano. Lo piden cierre-de-frase y
  // sitio-del-solista, que necesitan saber a quién hay que dejar respirar, y se define
  // aquí para que exista UNA sola respuesta.
  //
  // Se define por descarte y no por lista de nombres a propósito: en los snapshots de 63
  // géneros el solista se llama `lead`, `melody`, `instrument`, `guitar_lead`, `brass` (la
  // melodía de ska), `flute`, `winds` o `ney`, y cualquier lista cerrada deja géneros fuera.
  //
  // El registro es el tercer filtro y no sobra: `reese` pasa los otros dos (no lo pilla
  // /(bass|sub|808)/ y nadie lo llama capa) pero es un BAJO — mediana MIDI 48 medida, contra
  // 62-81 de los solistas de verdad y 38-48 de los bajos. Por debajo del mi3 nadie hace de
  // solista aquí, así que el corte separa limpio sin nombrar a nadie.
  const REGISTRO_MINIMO_DE_SOLISTA = 52;
  function isAutoDjSoloTrackId(trackId, notas) {
    const id = String(trackId || "").toLowerCase();
    if (!isAutoDjMelodicTrackId(id)) return false;
    const capas = (window.AnclaDeContinuidad && Array.isArray(window.AnclaDeContinuidad.CAPAS_DE_ACOMPANAMIENTO))
      ? window.AnclaDeContinuidad.CAPAS_DE_ACOMPANAMIENTO
      : [];
    if (capas.indexOf(id) >= 0) return false;
    if (Array.isArray(notas) && notas.length) {
      const alturas = notas
        .map((n) => Number(n && (n.pitch !== undefined ? n.pitch : n.midi)))
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      if (alturas.length) {
        const mediana = alturas[Math.floor(alturas.length / 2)];
        if (mediana < REGISTRO_MINIMO_DE_SOLISTA) return false;
      }
    }
    return true;
  }

  // ¿La pista está muteada (por el set global o por el estado del canal)?
  function mutedHas(track, mutedSet, channelState) {
    return mutedSet.has(track) || Boolean(channelState?.muted);
  }

  // ¿Móvil dentro de la ventana de estabilización tras dar play?
  function isMobilePlayStabilizing() {
    return Boolean(
      IS_MOBILE_DEVICE
      && state.playing
      && mobilePlayStabilizeUntilMs > 0
      && Date.now() < mobilePlayStabilizeUntilMs,
    );
  }

  // Latencia máxima (ms) entre todos los canales.
  function getMaxChannelLatencyMs() {
    let maxMs = 0;
    TRACKS.forEach((track) => {
      ensureChannelLatencyDefaults(track);
      if (state.channelLatencyMs[track] > maxMs) maxMs = state.channelLatencyMs[track];
    });
    return maxMs;
  }

  // Sliders de volumen/paneo de una pista (cacheados por trackId).
  function getTrackSliders(trackId) {
    if (!trackSliderCache.has(trackId)) {
      const volumeSliders = document.querySelectorAll(`.track-volume-slider[data-track="${trackId}"]`);
      const panSliders = document.querySelectorAll(`.track-pan-slider[data-track="${trackId}"]`);
      trackSliderCache.set(trackId, {
        volumeSliders: Array.from(volumeSliders),
        panSliders: Array.from(panSliders),
      });
    }
    return trackSliderCache.get(trackId);
  }

  // ¿El canal debe arrancar minimizado? (móvil/viewport compacto, o hihat/clap en medio).
  function getDefaultChannelMinimized(track) {
    const compactViewport = window.innerWidth <= 980;
    const mobileFast = workspaceProfilePreset === "mobile-fast";
    if (mobileFast || compactViewport) return true;
    if (window.innerWidth <= 1280) return track === "hihat" || track === "clap";
    return false;
  }

  // ¿El nombre de archivo corresponde a una muestra de "release"?
  function isReleaseSampleFilename(name) {
    if (window.InstrumentEngine?.isReleaseSample) {
      return window.InstrumentEngine.isReleaseSample(name);
    }
    const text = String(name || "").toLowerCase();
    return /(?:^|[_\s.-])rel(?:$|[_\s.-])/.test(text) || /release/.test(text);
  }

  // Hash determinista (FNV-1a) de la clave de banco → semilla estable.
  function getSamplerBankSeed(bankKey) {
    let hash = 2166136261 >>> 0;
    const text = String(bankKey || "none");
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  window.isAutoDjMelodicTrackId = isAutoDjMelodicTrackId;
  window.isAutoDjSoloTrackId = isAutoDjSoloTrackId;
  window.mutedHas = mutedHas;
  window.isMobilePlayStabilizing = isMobilePlayStabilizing;
  window.getMaxChannelLatencyMs = getMaxChannelLatencyMs;
  window.getTrackSliders = getTrackSliders;
  window.getDefaultChannelMinimized = getDefaultChannelMinimized;
  window.isReleaseSampleFilename = isReleaseSampleFilename;
  window.getSamplerBankSeed = getSamplerBankSeed;
})();

/**
 * ============================================================================
 * ARRANGEMENT UTILS MODULE
 * Utilidades para tracks, colores, categorias e instrumentos
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // GET TRACK TYPE COLOR
  // ============================================

  function getTrackTypeColor(trackId) {
    const trackLower = String(trackId || "").toLowerCase();

    // Drums
    if (trackLower.includes('kick') || trackLower.includes('snare') ||
        trackLower.includes('hihat') || trackLower.includes('clap') ||
        trackLower.includes('drum') || trackLower.includes('perc')) {
      return '#FF6B35';
    }
    // Bass
    if (trackLower.includes('bass') || trackLower.includes('sub')) {
      return '#4ECDC4';
    }
    // Synth/Lead
    if (trackLower.includes('synth') || trackLower.includes('lead') ||
        trackLower.includes('pad') || trackLower.includes('keys')) {
      return '#9B59B6';
    }
    // Audio/Vocals
    if (trackLower.includes('audio') || trackLower.includes('vocal') ||
        trackLower.includes('voice') || trackLower.includes('mic')) {
      return '#3498DB';
    }
    // Guitar
    if (trackLower.includes('guitar') || trackLower.includes('gtr') ||
        trackLower.includes('acoustic') || trackLower.includes('electric')) {
      return '#F1C40F';
    }
    // FX/Ambient
    if (trackLower.includes('fx') || trackLower.includes('ambient') ||
        trackLower.includes('noise') || trackLower.includes('sweep')) {
      return '#E74C3C';
    }

    const arrangementState = window._arrangementState?.arrangementState;
    const track = arrangementState?.tracks?.find(t => t.id === trackId);
    return track?.color || '#9affe4';
  }

  // ============================================
  // INFER CLIP INSTRUMENT CATEGORY
  // ============================================

  function inferClipInstrumentCategory(trackId, instrumentId = null) {
    const safeTrack = String(trackId || "").toLowerCase();
    const safeInstrument = String(instrumentId || "").toLowerCase();
    const hint = safeInstrument || safeTrack;
    if (!hint) return "synth";
    if (/(kick|snare|hat|hihat|clap|drum|perc|conga|bongo|timpani|shaker|tambourine)/.test(hint)) return "drums";
    if (/(bass|sub|808)/.test(hint)) return "bass";
    if (/(guitar|nylon|acoustic|electric|metal|distortion|overdrive|gtr)/.test(hint)) return "guitar";
    if (/(piano|keys|rhodes|organ|clav|accordion)/.test(hint)) return "keys";
    if (/(string|violin|cello|viola)/.test(hint)) return "strings";
    if (/(brass|trumpet|trombone|sax|winds|flute)/.test(hint)) return "brass";
    if (/(theremin)/.test(hint)) return "theremin";
    if (/(sawblade|sierra)/.test(hint)) return "sawblade";
    if (/(audio|loop|vocal|voice|mic)/.test(hint)) return "audio";
    return "synth";
  }

  // ============================================
  // GET TRACK INSTRUMENT LABEL
  // ============================================

  function getTrackInstrumentLabel(trackId) {
    const state = window.state || {};
    const raw = state.channels?.[trackId]?.instrument || "";
    const safeTrackId = String(trackId || "").toLowerCase();

    if (!raw && /(kick|snare|hat|hihat|clap)/.test(safeTrackId)) {
      return String(trackId || "").replace(/[-_]+/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
    }
    if (!raw) return inferClipInstrumentCategory(trackId);
    return String(raw)
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (m) => m.toUpperCase());
  }

  // ============================================
  // FORMAT TRACK CATEGORY LABEL
  // ============================================

  function formatTrackCategoryLabel(category) {
    const key = String(category || "").toLowerCase();
    const labels = {
      drums: "Drum",
      bass: "Bass",
      guitar: "Guitar",
      keys: "Keys",
      strings: "Strings",
      brass: "Brass",
      theremin: "Theremin",
      sawblade: "Sierra",
      audio: "Audio",
      synth: "Synth",
    };
    return labels[key] || "Synth";
  }

  // ============================================
  // SYNC MIXER INSTRUMENT UI
  // ============================================

  function syncMixerInstrumentUi(trackId = null) {
    const state = window.state || {};
    const selector = trackId
      ? `.channel[data-channel="${trackId}"]`
      : ".channel[data-channel]";

    document.querySelectorAll(selector).forEach((panel) => {
      const track = String(panel.dataset.channel || "").trim();
      if (!track) return;

      const rawInstrument = String(state.channels?.[track]?.instrument || "").trim();
      const normalizedCategory = inferClipInstrumentCategory(track, rawInstrument);
      const categoryLabel = formatTrackCategoryLabel(normalizedCategory);
      const instrumentLabel = rawInstrument ? getTrackInstrumentLabel(track) : "";

      const titleText = panel.querySelector(".channel-title-text");
      if (titleText) {
        if (!panel.dataset.baseTrackName) {
          panel.dataset.baseTrackName = titleText.textContent?.trim() || track;
        }
        const baseName = panel.dataset.baseTrackName;
        titleText.textContent = instrumentLabel
          ? `${baseName} - ${instrumentLabel}`
          : baseName;
      }

      const channelType = panel.querySelector(".channel-type");
      if (channelType) {
        channelType.textContent = categoryLabel;
      }
    });
  }

  // ============================================
  // IS DRUM LIKE INSTRUMENT
  // ============================================

  function isDrumLikeInstrument(instrumentOrTrack, fallbackTrack = "") {
    const hint = String(instrumentOrTrack || fallbackTrack || "").toLowerCase();
    return /(kick|snare|hat|hihat|clap|drum|perc|conga|bongo|timpani|shaker|tambourine|tom|cymbal|rim|cowbell)/.test(hint);
  }

  // ============================================
  // GET TRACK BASE NOTE
  // ============================================

  function getTrackBaseNote(trackId) {
    const trackLower = String(trackId || "").toLowerCase();

    if (/(bass|sub|808)/.test(trackLower)) return 36;
    if (/(kick)/.test(trackLower)) return 36;
    if (/(snare)/.test(trackLower)) return 38;
    if (/(hihat|hat)/.test(trackLower)) return 42;
    if (/(clap)/.test(trackLower)) return 39;
    if (/(tom)/.test(trackLower)) return 45;
    if (/(lead|melody)/.test(trackLower)) return 60;
    if (/(pad|strings)/.test(trackLower)) return 48;

    return 60;
  }

  // ============================================
  // CLAMP UTILITY
  // ============================================

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const UtilsModule = {
    getTrackTypeColor,
    inferClipInstrumentCategory,
    getTrackInstrumentLabel,
    formatTrackCategoryLabel,
    syncMixerInstrumentUi,
    isDrumLikeInstrument,
    getTrackBaseNote,
    clamp,
  };

  // Export interno
  window._arrangementUtils = UtilsModule;

  // Exports publicos
  // export retirado (auditoría 2026-07-08): lógica rescatada al ganador; el cuerpo se conserva para consumidores léxicos. (getTrackTypeColor)
  window.inferClipInstrumentCategory = inferClipInstrumentCategory;
  window.getTrackInstrumentLabel = getTrackInstrumentLabel;
  window.formatTrackCategoryLabel = formatTrackCategoryLabel;
  window.syncMixerInstrumentUi = syncMixerInstrumentUi;
  window.isDrumLikeInstrument = isDrumLikeInstrument;
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (getTrackBaseNote)

  console.log('[ArrangementUtils] Modulo cargado');

})();

/**
 * ============================================================================
 * ARRANGEMENT INSTRUMENT SYNC MODULE
 * Sincronizacion de instrumentos entre tracks, clips y mixer
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SYNC ARRANGEMENT TRACK INSTRUMENT STATE
  // ============================================

  function syncArrangementTrackInstrumentState() {
    const arrangementState = window._arrangementState?.arrangementState;
    const state = window.state || {};

    if (!arrangementState || !Array.isArray(arrangementState.tracks)) return;
    if (!state.channels) state.channels = {};

    const clipInstrumentByTrack = new Map();
    arrangementState.clips.forEach((clip) => {
      if (!clip || safeCall(window.isAudioArrangementClip, clip)) return;
      const clipInstrument = String(clip.instrument || "").trim();
      if (!clipInstrument) return;
      if (!clipInstrumentByTrack.has(clip.trackId)) {
        clipInstrumentByTrack.set(clip.trackId, clipInstrument);
      }
    });

    let channelChanged = false;
    arrangementState.tracks.forEach((track) => {
      const trackId = String(track.id || "").trim();
      if (!trackId) return;
      if (!state.channels[trackId]) state.channels[trackId] = {};

      const trackIsDrumLike = safeCall(window.isDrumLikeInstrument, trackId, trackId);
      const channelInstrumentRaw = String(state.channels[trackId].instrument || "").trim();
      const channelInstrumentIsMelodic = channelInstrumentRaw && !safeCall(window.isDrumLikeInstrument, channelInstrumentRaw, "");
      const channelInstrument = (trackIsDrumLike && channelInstrumentIsMelodic)
        ? ""
        : (!trackIsDrumLike && safeCall(window.isDrumLikeInstrument, channelInstrumentRaw))
          ? ""
          : channelInstrumentRaw;

      const clipInstrument = String(clipInstrumentByTrack.get(trackId) || "").trim();
      const clipInstrumentIsMelodic = clipInstrument && !safeCall(window.isDrumLikeInstrument, clipInstrument, "");
      const safeClipInstrument = (trackIsDrumLike && clipInstrumentIsMelodic)
        ? ""
        : (!trackIsDrumLike && safeCall(window.isDrumLikeInstrument, clipInstrument))
          ? ""
          : clipInstrument;

      const explicitGenreInstrument = (typeof window.getGenreTrackInstrument === "function")
        ? String(window.getGenreTrackInstrument(state.autoComposerGenre, trackId) || "").trim()
        : "";
      const hasExplicitGenreInstrument = explicitGenreInstrument && explicitGenreInstrument !== "none";
      let resolvedInstrument = hasExplicitGenreInstrument
        ? explicitGenreInstrument
        : (channelInstrument || safeClipInstrument);
      if (!resolvedInstrument && !trackIsDrumLike) {
        resolvedInstrument = getDefaultMelodicInstrumentForTrack(trackId);
      }
      if (!resolvedInstrument) return;

      if (channelInstrumentRaw !== resolvedInstrument) {
        state.channels[trackId].instrument = resolvedInstrument;
        channelChanged = true;
      }

      arrangementState.clips.forEach((clip) => {
        if (!clip || clip.trackId !== trackId || safeCall(window.isAudioArrangementClip, clip)) return;
        if (hasExplicitGenreInstrument || !clip.instrument) clip.instrument = resolvedInstrument;
        clip.instrumentCategory = safeCall(window.inferClipInstrumentCategory, trackId, clip.instrument);
      });
    });

    if (channelChanged) {
      safeCall(window.syncMixerInstrumentUi);
    }
  }

  // ============================================
  // GET DEFAULT MELODIC INSTRUMENT FOR TRACK
  // ============================================

  function getDefaultMelodicInstrumentForTrack(trackId) {
    const trackLower = String(trackId || "").toLowerCase();
    if (/(bass|sub|808)/.test(trackLower)) return "sub";
    if (/(pad|string|strings|ambient|choir)/.test(trackLower)) return "pad";
    if (/(theremin)/.test(trackLower)) return "theremin";
    if (/(sawblade|sierra)/.test(trackLower)) return "supersaw";
    if (/(lead|solo|melody|melodia)/.test(trackLower)) return "lead";
    if (/(guitar|gtr|nylon|acoustic|electric)/.test(trackLower)) return "guitar";
    if (/(piano|keys|rhodes|organ|clav|accordion)/.test(trackLower)) return "organ";
    // VIENTOS → "lead" GENÉRICO, no "flute" (2026-07-26). El resto de esta tabla devuelve
    // PRESETS genéricos (sub/pad/lead/organ/guitar) que existen para que el mapa idiomático
    // del género pueda pisarlos: el trigger tiene un guard `assignedEsGenerico`
    // (/^(lead|pad|synth|pluck|bell)$/) justo para eso. Pero "flute" es ADEMÁS un banco de
    // samples REAL — y uno muy concreto: una flauta dulce SOPRANO (C5-C7, 13 muestras). Al no
    // parecer genérico, el guard no lo veía y se quedaba pegado al canal y al clip, ganando a
    // la asignación por género. Resultado medido: el bansuri de indian (mapa: transverse-flute,
    // B3-C#7) tocaba G3-C5 sobre la flauta dulce → 89 de 99 notas fuera de rango, estiradas
    // hasta 17 semitonos abajo = "gatos maullando"; y la pista brass de ska (mapa: trombone)
    // salía por la misma flauta = "trompetas pato". Un trombón no debe caer por defecto en un
    // flautín: devolviendo "lead" el default vuelve a ser genérico y el género manda.
    if (/(brass|trumpet|sax|trombone|wind|flute)/.test(trackLower)) return "lead";
    return "lead";
  }

  // ============================================
  // RESYNC TRACK INSTRUMENTS
  // ============================================

  function resyncTrackInstruments() {
    const arrangementState = window._arrangementState?.arrangementState;
    const state = window.state || {};

    if (!arrangementState?.tracks || !state.channels) return false;

    let changed = false;
    arrangementState.tracks.forEach((track) => {
      const trackId = String(track.id || "").trim();
      if (!trackId) return;

      if (safeCall(window.isDrumLikeInstrument, trackId, trackId)) return;

      const currentInstrument = String(state.channels?.[trackId]?.instrument || "").trim().toLowerCase();
      const expectedInstrument = getDefaultMelodicInstrumentForTrack(trackId);

      if (currentInstrument === "lead" && expectedInstrument !== "lead") {
        if (!state.channels[trackId]) state.channels[trackId] = {};
        state.channels[trackId].instrument = expectedInstrument;
        changed = true;
        console.log(`[Resync] Track "${trackId}" instrumento cambiado de "lead" a "${expectedInstrument}"`);

        arrangementState.clips.forEach((clip) => {
          if (clip.trackId === trackId && !safeCall(window.isAudioArrangementClip, clip)) {
            if (clip.instrument === "lead" || !clip.instrument) {
              clip.instrument = expectedInstrument;
            }
          }
        });
      }
    });

    if (changed) {
      safeCall(window.syncMixerInstrumentUi);
      safeCall(window.updateArrangementTracks);
      safeCall(window.saveArrangementToStorage);
      console.log("[Resync] Instrumentos de tracks re-sincronizados");
    }

    return changed;
  }

  // ============================================
  // REPAIR DRUM TRACK INSTRUMENTS
  // ============================================

  function repairDrumTrackInstruments() {
    const arrangementState = window._arrangementState?.arrangementState;
    const state = window.state || {};

    if (!arrangementState?.tracks || !state.channels) return 0;

    let repaired = 0;
    arrangementState.tracks.forEach((track) => {
      const trackId = String(track.id || "").trim();
      if (!trackId) return;

      const trackIsDrumLike = safeCall(window.isDrumLikeInstrument, trackId, trackId);
      if (!trackIsDrumLike) return;

      const currentInstrument = String(state.channels?.[trackId]?.instrument || "").trim();
      const instrumentIsMelodic = currentInstrument && !safeCall(window.isDrumLikeInstrument, currentInstrument, "");

      if (instrumentIsMelodic) {
        state.channels[trackId].instrument = "";
        repaired++;
        console.log(`[Repair] Track de drums "${trackId}" tenia instrumento melodico "${currentInstrument}" - limpiado`);
      }
    });

    return repaired;
  }

  // ============================================
  // GET OR CREATE EXPRESSIVE CLIP
  // ============================================

  function getOrCreateExpressiveClip(trackId, durationBars = 4) {
    const arrangementState = window._arrangementState?.arrangementState;
    const state = window.state || {};
    const STEPS = 16;

    if (!arrangementState?.enabled) return null;

    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);

    const existingClip = arrangementState.clips.find((clip) =>
      clip && String(clip.trackId) === trackId &&
      currentBar >= (Number(clip.startBar) || 0) &&
      currentBar < ((Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1))
    );

    if (existingClip) return existingClip;

    const clip = safeCall(window.addClip, trackId, 0, currentBar, durationBars);
    if (clip) {
      clip.isExpressive = true;
      safeCall(window.updateArrangementUI);
    }
    return clip;
  }

  // ============================================
  // CAN EXPRESSIVE INSTRUMENT PLAY
  // ============================================

  function canExpressiveInstrumentPlay(trackId) {
    const arrangementState = window._arrangementState?.arrangementState;
    const state = window.state || {};
    const STEPS = 16;

    if (!arrangementState || !arrangementState.enabled) return false;

    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);

    const hasActiveClip = arrangementState.clips.some((clip) =>
      clip && String(clip.trackId) === trackId &&
      !clip.muted &&
      currentBar >= (Number(clip.startBar) || 0) &&
      currentBar < ((Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1))
    );

    return hasActiveClip;
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const InstrumentSyncModule = {
    syncArrangementTrackInstrumentState,
    getDefaultMelodicInstrumentForTrack,
    resyncTrackInstruments,
    repairDrumTrackInstruments,
    getOrCreateExpressiveClip,
    canExpressiveInstrumentPlay,
  };

  // Export interno
  window._arrangementInstrumentSync = InstrumentSyncModule;

  // Exports publicos
  window.syncArrangementTrackInstrumentState = syncArrangementTrackInstrumentState;
  window.getDefaultMelodicInstrumentForTrack = getDefaultMelodicInstrumentForTrack;
  window.resyncTrackInstruments = resyncTrackInstruments;
  window.repairDrumTrackInstruments = repairDrumTrackInstruments;
  window.getOrCreateExpressiveClip = getOrCreateExpressiveClip;
  window.canExpressiveInstrumentPlay = canExpressiveInstrumentPlay;

  console.log('[ArrangementInstrumentSync] Modulo cargado');

})();

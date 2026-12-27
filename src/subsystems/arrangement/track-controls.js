/**
 * ============================================================================
 * ARRANGEMENT TRACK CONTROLS MODULE
 * Funciones de control de tracks (mute, solo, volume, pan, etc.)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SETUP TRACK HEADER EVENTS
  // ============================================

  function setupTrackHeaderEvents(headerElement, trackId) {
    if (!headerElement || !trackId) return;
    // Guard de re-entrada RESCATADO de la copia pisada de tracks-manager
    // (auditoría 2026-07-08): sin él, llamar dos veces sobre la misma cabecera
    // duplicaba los listeners (doble toggle de mute/solo por clic).
    if (headerElement.dataset.eventsBound) return;
    headerElement.dataset.eventsBound = "true";

    // Play button - reproduce en modo SOLO este track
    const playBtn = headerElement.querySelector('.track-play');
    if (playBtn) {
      playBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        const state = window.state || {};
        const selected = Boolean(state.channels?.[trackId]?.solo);
        const anyOtherSolo = Object.entries(state.channels || {}).some(([id, ch]) => id !== trackId && ch?.solo);
        if (selected && !anyOtherSolo) {
          safeCall(window.stopTrackSolo);
          safeCall(window.showToast, `Solo OFF: ${trackId}`, { severity: "info" });
          return;
        }
        safeCall(window.playTrackSolo, trackId);
      });
    }

    // Mute button
    const muteBtn = headerElement.querySelector('.track-mute');
    if (muteBtn) {
      muteBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleTrackMute(trackId);
      });
    }

    // Solo button
    const soloBtn = headerElement.querySelector('.track-solo');
    if (soloBtn) {
      soloBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleTrackSolo(trackId);
      });
    }

    // Record arm button
    const recordBtn = headerElement.querySelector('.track-record');
    if (recordBtn) {
      recordBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleTrackRecordArm(trackId);
      });
    }

    // Volume slider
    const volumeSlider = headerElement.querySelector('.track-volume-slider');
    if (volumeSlider) {
      volumeSlider.addEventListener('input', (event) => {
        event.stopPropagation();
        setTrackVolume(trackId, parseFloat(event.target.value), { userTouched: true });
      });
    }

    // Pan slider
    const panSlider = headerElement.querySelector('.track-pan-slider');
    if (panSlider) {
      panSlider.addEventListener('input', (event) => {
        event.stopPropagation();
        setTrackPan(trackId, parseFloat(event.target.value));
      });
    }

    // Effects button
    const effectsBtn = headerElement.querySelector('.track-fx');
    if (effectsBtn) {
      effectsBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        openTrackEffects(trackId);
      });
    }

    // Instrument button
    const instrumentBtn = headerElement.querySelector('.track-instrument');
    if (instrumentBtn) {
      instrumentBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        safeCall(window.showTrackInstrumentModal, trackId);
      });
    }

    // Automation button
    const automationBtn = headerElement.querySelector('.track-automation');
    if (automationBtn) {
      automationBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        safeCall(window.toggleTrackAutomation, trackId);
      });
    }
  }

  // ============================================
  // TOGGLE TRACK MUTE
  // ============================================

  function toggleTrackMute(trackId) {
    const state = window.state || {};
    if (!state.channels) state.channels = {};
    if (!state.channels[trackId]) state.channels[trackId] = {};

    state.channels[trackId].muted = !state.channels[trackId].muted;

    if (!state.muted) state.muted = new Set();
    if (state.channels[trackId].muted) state.muted.add(trackId);
    else state.muted.delete(trackId);

    safeCall(window.setChannelMute, trackId, state.channels[trackId].muted);
    safeCall(window.updateBusRouting);
    safeCall(window.updateArrangementTracks);
    safeCall(window.showToast, `${trackId}: ${state.channels[trackId].muted ? 'Muted' : 'Unmuted'}`, { severity: 'info' });
  }

  // ============================================
  // TOGGLE TRACK SOLO
  // ============================================

  function toggleTrackSolo(trackId) {
    const state = window.state || {};
    if (!state.channels) state.channels = {};
    if (!state.channels[trackId]) state.channels[trackId] = {};

    state.channels[trackId].solo = !state.channels[trackId].solo;

    if (!state.soloed) state.soloed = new Set();
    if (state.channels[trackId].solo) state.soloed.add(trackId);
    else state.soloed.delete(trackId);

    safeCall(window.setChannelSolo, trackId, state.channels[trackId].solo);
    safeCall(window.updateBusRouting);
    safeCall(window.updateArrangementTracks);
    safeCall(window.showToast, `${trackId}: ${state.channels[trackId].solo ? 'Solo ON' : 'Solo OFF'}`, { severity: 'info' });
  }

  // ============================================
  // TOGGLE TRACK RECORD ARM
  // ============================================

  function toggleTrackRecordArm(trackId) {
    const state = window.state || {};
    if (!state.channels) state.channels = {};
    if (!state.channels[trackId]) state.channels[trackId] = {};

    state.channels[trackId].recordArmed = !state.channels[trackId].recordArmed;

    safeCall(window.updateArrangementTracks);
    safeCall(window.showToast, `${trackId}: ${state.channels[trackId].recordArmed ? 'lista para grabar' : 'ya no graba'}`, { severity: 'info' });
  }

  // ============================================
  // SET TRACK VOLUME
  // ============================================

  function setTrackVolume(trackId, volume, opts) {
    // ARBITRAJE (2026-07-08): sin pre-escritura ni sync UI propios — el setter
    // canónico ya hace estado+nodo+sistema unificado+UI (mismo clamp 0..1).
    // opts.userTouched viaja al setter SOLO desde los handlers de gesto: los
    // llamadores de sistema (seed-mix-profile, sync-genre-instruments) no deben
    // sellar retención de mezcla manual.
    safeCall(window.setChannelVolume, trackId, Math.max(0, Math.min(1, Number(volume) || 0)), opts);
  }

  // ============================================
  // SET TRACK PAN
  // ============================================

  function setTrackPan(trackId, pan) {
    const state = window.state || {};
    if (!state.channels) state.channels = {};
    if (!state.channels[trackId]) state.channels[trackId] = {};

    state.channels[trackId].pan = Math.max(-1, Math.min(1, Number(pan) || 0));

    safeCall(window.setChannelPan, trackId, state.channels[trackId].pan);
    safeCall(window.syncTrackMixUi, trackId, { pan: state.channels[trackId].pan });
  }

  // ============================================
  // OPEN TRACK EFFECTS
  // ============================================

  function openTrackEffects(trackId) {
    const trackLower = String(trackId || "").toLowerCase();

    const isGuitarBass = trackLower.includes('guitar') || trackLower.includes('bass') ||
                         trackLower.includes('gtr') || trackLower.includes('bajo');

    safeCall(window.showTrackEffectsModal, trackId, isGuitarBass);
  }

  // ============================================
  // TOGGLE TRACK AUTOMATION
  // ============================================

  function toggleTrackAutomation(trackId) {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return;

    const track = arrangementState.tracks?.find(t => t.id === trackId);
    if (track) {
      track.showAutomation = !track.showAutomation;
      safeCall(window.updateArrangementTracks);
    }
  }

  // ============================================
  // GET TRACK CONFIG
  // ============================================

  function getTrackConfig(trackId) {
    const state = window.state || {};
    const defaultConfig = {
      volume: 0.8,
      pan: 0,
      muted: false,
      solo: false,
      recordArmed: false,
      instrument: null,
      effects: [],
    };

    if (!state.channels?.[trackId]) {
      return { ...defaultConfig };
    }

    return {
      ...defaultConfig,
      ...state.channels[trackId],
    };
  }

  // ============================================
  // SET TRACK CONFIG
  // ============================================

  function setTrackConfig(trackId, config) {
    const state = window.state || {};
    if (!state.channels) state.channels = {};
    if (!state.channels[trackId]) state.channels[trackId] = {};

    Object.assign(state.channels[trackId], config);

    if (config.volume !== undefined) {
      safeCall(window.setChannelVolume, trackId, config.volume);
    }
    if (config.pan !== undefined) {
      safeCall(window.setChannelPan, trackId, config.pan);
    }
    if (config.muted !== undefined) {
      safeCall(window.setChannelMute, trackId, config.muted);
    }
  }

  // ============================================
  // LOAD TRACK CONFIGS
  // ============================================

  function loadTrackConfigs() {
    const state = window.state || {};
    const arrangementState = window._arrangementState?.arrangementState;

    if (!arrangementState?.tracks) return;

    arrangementState.tracks.forEach(track => {
      const config = getTrackConfig(track.id);
      if (config.volume !== undefined) {
        safeCall(window.setChannelVolume, track.id, config.volume);
      }
      if (config.pan !== undefined) {
        safeCall(window.setChannelPan, track.id, config.pan);
      }
    });
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const TrackControlsModule = {
    setupTrackHeaderEvents,
    toggleTrackMute,
    toggleTrackSolo,
    toggleTrackRecordArm,
    setTrackVolume,
    setTrackPan,
    openTrackEffects,
    toggleTrackAutomation,
    getTrackConfig,
    setTrackConfig,
    loadTrackConfigs,
  };

  // Export interno
  window._arrangementTrackControls = TrackControlsModule;

  // Exports publicos
  window.setupTrackHeaderEvents = setupTrackHeaderEvents;
  window.toggleTrackMute = toggleTrackMute;
  window.toggleTrackSolo = toggleTrackSolo;
  window.toggleTrackRecordArm = toggleTrackRecordArm;
  window.setTrackVolume = setTrackVolume;
  window.setTrackPan = setTrackPan;
  window.openTrackEffects = openTrackEffects;
  window.toggleTrackAutomation = toggleTrackAutomation;
  window.getTrackConfig = getTrackConfig;
  window.setTrackConfig = setTrackConfig;
  window.loadTrackConfigs = loadTrackConfigs;

  console.log('[ArrangementTrackControls] Modulo cargado');

})();

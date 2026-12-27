/**
 * ============================================================================
 * ARRANGEMENT MIXER SYNC MODULE
 * Sincronizacion live del mixer con el arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  const STEPS = 16;

  // ============================================
  // MIXER CHANNEL CACHE
  // ============================================

  const mixerChannelElementsCache = new Map();
  let mixerCacheVersion = 0;
  let mixerLiveSyncEnabled = true;
  let mixerLiveSyncRafId = null;
  let mixerLiveSyncPendingData = null;
  let lastMixerSyncStep = -1;

  // ============================================
  // INVALIDATE MIXER CHANNEL CACHE
  // ============================================

  function invalidateMixerChannelCache() {
    mixerChannelElementsCache.clear();
    mixerCacheVersion++;
  }

  // ============================================
  // ENSURE MIXER CHANNEL CACHE
  // ============================================

  function ensureMixerChannelCache() {
    if (mixerChannelElementsCache.size > 0) return;

    const panels = document.querySelectorAll(".channel[data-channel]");
    panels.forEach((panel) => {
      const trackId = String(panel.dataset.channel || "").trim();
      if (!trackId) return;

      mixerChannelElementsCache.set(trackId, {
        panel: panel,
        titleText: panel.querySelector(".channel-title-text"),
        typeEl: panel.querySelector(".channel-type"),
        baseName: panel.dataset.baseTrackName || trackId
      });
    });
  }

  // ============================================
  // SET MIXER LIVE SYNC ENABLED
  // ============================================

  function setMixerLiveSyncEnabled(enabled) {
    mixerLiveSyncEnabled = Boolean(enabled);
    if (!enabled && mixerLiveSyncRafId) {
      cancelAnimationFrame(mixerLiveSyncRafId);
      mixerLiveSyncRafId = null;
      mixerLiveSyncPendingData = null;
    }
  }

  // ============================================
  // COLLECT MIXER LIVE DATA
  // ============================================

  function collectMixerLiveData() {
    const state = window.state || {};
    const absoluteStep = state.playbackStepCounter || 0;
    const dataMap = new Map();

    for (const [trackId] of mixerChannelElementsCache) {
      const activeClip = safeCall(window.getActiveArrangementClipForTrack, trackId, absoluteStep);
      const clipInstrument = String(activeClip?.instrument || "").trim();
      const trackInstrument = String(state.channels?.[trackId]?.instrument || "").trim();
      const liveInstrument = clipInstrument || trackInstrument;

      dataMap.set(trackId, {
        liveInstrument,
        hasActiveClip: Boolean(activeClip)
      });
    }

    return dataMap;
  }

  // ============================================
  // APPLY MIXER LIVE UPDATES
  // ============================================

  function applyMixerLiveUpdates() {
    mixerLiveSyncRafId = null;

    if (!mixerLiveSyncPendingData || !mixerLiveSyncEnabled) return;

    const dataMap = mixerLiveSyncPendingData;
    mixerLiveSyncPendingData = null;

    for (const [trackId, data] of dataMap) {
      const cached = mixerChannelElementsCache.get(trackId);
      if (!cached) continue;

      const { panel, titleText, typeEl, baseName } = cached;
      const { liveInstrument, hasActiveClip } = data;

      if (!liveInstrument) continue;

      const normalizedCategory = safeCall(window.inferClipInstrumentCategory, trackId, liveInstrument) || "synth";
      const categoryLabel = safeCall(window.formatTrackCategoryLabel, normalizedCategory) || "Synth";
      const instrumentLabel = String(liveInstrument)
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (m) => m.toUpperCase());

      if (titleText) {
        const newText = `${baseName} - ${instrumentLabel}`;
        if (titleText.textContent !== newText) {
          titleText.textContent = newText;
          titleText.style.color = hasActiveClip ? "var(--accent)" : "";
        }
      }

      if (typeEl) {
        const newType = `${categoryLabel} - ${instrumentLabel}`;
        if (typeEl.textContent !== newType) {
          typeEl.textContent = newType;
        }
      }

      if (hasActiveClip) {
        if (!panel.classList.contains("channel-playing")) {
          panel.classList.add("channel-playing");
        }
      } else {
        if (panel.classList.contains("channel-playing")) {
          panel.classList.remove("channel-playing");
          if (titleText) titleText.style.color = "";
        }
      }
    }
  }

  // ============================================
  // SYNC MIXER LIVE INSTRUMENTS
  // ============================================

  function syncMixerLiveInstruments() {
    const state = window.state || {};
    const arrangementState = window._arrangementState?.arrangementState;

    if (!state.playing || !arrangementState?.enabled || !mixerLiveSyncEnabled) return;

    ensureMixerChannelCache();

    if (mixerChannelElementsCache.size === 0) return;

    mixerLiveSyncPendingData = collectMixerLiveData();

    if (!mixerLiveSyncRafId) {
      mixerLiveSyncRafId = requestAnimationFrame(applyMixerLiveUpdates);
    }
  }

  // ============================================
  // SYNC MIXER LIVE INSTRUMENTS IF NEEDED
  // ============================================

  function syncMixerLiveInstrumentsIfNeeded() {
    const state = window.state || {};

    if (!state.playing || !mixerLiveSyncEnabled) return;

    const currentBar = Math.floor((state.playbackStepCounter || 0) / STEPS);
    if (currentBar !== lastMixerSyncStep) {
      lastMixerSyncStep = currentBar;
      syncMixerLiveInstruments();
    }
  }

  // ============================================
  // CREATE MIXER CHANNEL ELEMENT
  // ============================================

  function createMixerChannelElement(trackId, trackName, type = "synth") {
    const state = window.state || {};

    const article = document.createElement("article");
    article.className = "channel glass";
    article.dataset.channel = trackId;

    const channelTypeLabel = safeCall(window.formatTrackCategoryLabel,
      safeCall(window.inferClipInstrumentCategory, trackId, state.channels?.[trackId]?.instrument)
    ) || "Synth";

    const defaultVolume = Math.max(0, Math.min(1, Number(state.channels?.[trackId]?.volume ?? 0.8)));
    const defaultPan = Math.max(-1, Math.min(1, Number(state.channels?.[trackId]?.pan ?? 0)));
    const defaultFilter = /(bass|sub|808)/.test(String(trackId).toLowerCase()) ? 1600 : 7600;

    article.innerHTML = `
      <h2>${trackName}</h2>
      <p class="channel-type">${channelTypeLabel}</p>
      <label>Vol
        <input class="vol" type="range" min="0" max="1" step="0.01" value="${defaultVolume}" />
      </label>
      <label>Pan
        <input class="pan" type="range" min="-1" max="1" step="0.01" value="${defaultPan}" />
      </label>
      <label>Cutoff
        <input class="filter" type="range" min="120" max="12000" step="1" value="${defaultFilter}" />
      </label>
      <label>Prob
        <input class="prob" type="range" min="0" max="1" step="0.01" value="1" />
      </label>
      <div class="channel-buttons">
        <button class="mini mute">Mute</button>
        <button class="mini solo">Solo</button>
        <button class="mini lock">Lock</button>
      </div>
      <div class="channel-tools">
        <button class="mini track-action" data-action="clear">Clear</button>
        <button class="mini track-action" data-action="rand">Rand</button>
        <button class="mini track-action" data-action="left">&lt;&lt;</button>
        <button class="mini track-action" data-action="right">&gt;&gt;</button>
      </div>
      <div class="steps" data-track="${trackId}"></div>
    `;
    return article;
  }

  // ============================================
  // ENSURE MIXER CHANNEL FOR TRACK
  // ============================================

  function ensureMixerChannelForTrack(trackId, trackName = null, type = "synth") {
    if (!trackId) return;
    const mixer = document.querySelector("section.mixer");
    if (!mixer) return;
    if (mixer.querySelector(`.channel[data-channel="${trackId}"]`)) return;

    const safeName = String(trackName || trackId).trim() || trackId;
    const channelEl = createMixerChannelElement(trackId, safeName, type);
    mixer.appendChild(channelEl);

    safeCall(window.invalidateChannelCache, trackId);
    invalidateMixerChannelCache();
    safeCall(window.attachChannelControls);
    safeCall(window.syncTrackMixUi, trackId);
  }

  // ============================================
  // ENSURE MIXER TRACKS FOR ARRANGEMENT
  // ============================================

  function ensureMixerTracksForArrangement() {
    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState || !Array.isArray(arrangementState.tracks)) return;

    arrangementState.tracks.forEach((track) => {
      if (!track?.id) return;
      ensureMixerChannelForTrack(track.id, track.name, track.type || "synth");
    });
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const MixerSyncModule = {
    invalidateMixerChannelCache,
    ensureMixerChannelCache,
    setMixerLiveSyncEnabled,
    syncMixerLiveInstruments,
    syncMixerLiveInstrumentsIfNeeded,
    createMixerChannelElement,
    ensureMixerChannelForTrack,
    ensureMixerTracksForArrangement,
  };

  // Export interno
  window._arrangementMixerSync = MixerSyncModule;

  // Exports publicos
  window.invalidateMixerChannelCache = invalidateMixerChannelCache;
  window.setMixerLiveSyncEnabled = setMixerLiveSyncEnabled;
  window.syncMixerLiveInstruments = syncMixerLiveInstruments;
  window.syncMixerLiveInstrumentsIfNeeded = syncMixerLiveInstrumentsIfNeeded;
  window.createMixerChannelElement = createMixerChannelElement;
  window.ensureMixerChannelForTrack = ensureMixerChannelForTrack;
  window.ensureMixerTracksForArrangement = ensureMixerTracksForArrangement;

  console.log('[ArrangementMixerSync] Modulo cargado');

})();

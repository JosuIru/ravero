/**
 * ============================================================================
 * ARRANGEMENT MODAL INSTRUMENTS MODULE
 * Modales de seleccion de instrumentos para tracks y clips
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // ============================================
  // INSTRUMENT CATEGORIES
  // ============================================

  const INSTRUMENT_CATEGORIES = {
    drums: [
      { id: 'drums-808', name: 'Kit 808', icon: '🥁', real: true, desc: 'Kit completo de bateria 808' },
      { id: 'kick-808', name: '808 Kick', icon: '🥁', desc: 'Bombo electronico clasico' },
      { id: 'kick-acoustic', name: 'Acoustic Kick', icon: '🥁', desc: 'Bombo acustico' },
      { id: 'snare-808', name: '808 Snare', icon: '🥁', desc: 'Caja electronica' },
      { id: 'snare-acoustic', name: 'Acoustic Snare', icon: '🥁', desc: 'Caja acustica' },
      { id: 'hihat-closed', name: 'Closed Hi-Hat', icon: '🥁', desc: 'Charles cerrado' },
      { id: 'hihat-open', name: 'Open Hi-Hat', icon: '🥁', desc: 'Charles abierto' },
      { id: 'clap', name: 'Clap', icon: '👏', desc: 'Palmas' },
    ],
    perc: [
      { id: 'conga', name: 'Conga', icon: '🪘', real: true, desc: 'Conga sampleada real' },
      { id: 'bongo', name: 'Bongo', icon: '🪘', real: true, desc: 'Bongo sampleado real' },
      { id: 'shaker', name: 'Shaker', icon: '🎵', desc: 'Agitador ritmico' },
      { id: 'tambourine', name: 'Pandereta', icon: '🎵', desc: 'Pandereta' },
      { id: 'cowbell', name: 'Cencerro', icon: '🔔', desc: 'Cencerro' },
    ],
    bass: [
      { id: 'bass-electric', name: 'Bajo Electrico', icon: '🎸', real: true, desc: 'Bajo electrico sampleado real' },
      { id: 'bass-finger', name: 'Finger Bass', icon: '🎸', desc: 'Bajo con dedos' },
      { id: 'bass-slap', name: 'Slap Bass', icon: '🎸', desc: 'Bajo slap funk' },
      { id: 'sub', name: 'Sub Bass', icon: '🔊', desc: 'Sub graves profundos' },
      { id: 'bass-wobble', name: 'Wobble Bass', icon: '🎛️', desc: 'Bajo wobble dubstep' },
    ],
    guitar: [
      { id: 'guitar-electric', name: 'Guitarra Electrica', icon: '🎸', real: true, desc: 'Guitarra electrica sampleada real' },
      { id: 'guitar-clean', name: 'Clean Electric', icon: '🎸', desc: 'Electrica limpia' },
      { id: 'guitar-crunch', name: 'Crunch', icon: '🎸', desc: 'Distorsion suave' },
      { id: 'guitar-distortion', name: 'High Gain', icon: '⚡', desc: 'Alta ganancia rock' },
    ],
    synth: [
      { id: 'lead', name: 'Synth Lead', icon: '🎛️', desc: 'Lead para melodias' },
      { id: 'supersaw', name: 'Supersaw', icon: '🎛️', desc: 'Clasico trance/EDM' },
      { id: 'pluck', name: 'Pluck', icon: '🎛️', desc: 'Sintetizador punteado' },
      { id: 'fm', name: 'FM Synth', icon: '🎛️', desc: 'Sintesis FM' },
    ],
    keys: [
      { id: 'rhodes', name: 'Piano eléctrico', icon: '🎹', real: true, desc: 'Piano electrico sampleado real' },
      { id: 'piano', name: 'Piano', icon: '🎹', desc: 'Piano estandar' },
      { id: 'organ', name: 'Organo', icon: '🎹', desc: 'Organo Hammond' },
    ],
    pads: [
      { id: 'darkpad', name: 'Dark Pad', icon: '🌊', desc: 'Pad oscuro atmosferico' },
      { id: 'pad-warm', name: 'Warm Pad', icon: '🌊', desc: 'Pad calido' },
      { id: 'pad-ambient', name: 'Ambient', icon: '🌊', desc: 'Texturas ambient' },
    ],
  };

  // ============================================
  // SHOW TRACK INSTRUMENT MODAL
  // ============================================

  function showTrackInstrumentModal(trackId) {
    const existingModal = document.getElementById('trackInstrumentModal');
    if (existingModal) existingModal.remove();

    const trackColor = safeCall(window.getTrackTypeColor, trackId) || "#9affe4";
    const trackLower = trackId.toLowerCase();

    const isDrum = /kick|snare|hat|clap|drum|perc/.test(trackLower);
    const isBass = /bass|bajo/.test(trackLower);
    const defaultTab = isDrum ? 'drums' : isBass ? 'bass' : 'synth';

    const modal = document.createElement('div');
    modal.id = 'trackInstrumentModal';
    modal.className = 'pattern-editor-modal glass';
    modal.innerHTML = `
      <div class="pattern-editor-header">
        <div class="pattern-editor-title">
          <span class="pattern-editor-track-name" style="color: ${trackColor}">🎹 INSTRUMENTO</span>
          <span class="pattern-editor-pattern-name">${trackId.toUpperCase()}</span>
        </div>
        <div class="pattern-editor-controls">
          <button class="btn btn-small btn-test-sound" title="Probar sonido">🔊 Test</button>
          <button class="btn btn-small instrument-modal-close" title="Cerrar">✕</button>
        </div>
      </div>
      <div class="instrument-modal-tabs" style="display: flex; flex-wrap: wrap; border-bottom: 1px solid var(--line); margin: 0 16px; gap: 2px;">
        ${['drums', 'perc', 'bass', 'guitar', 'synth', 'keys', 'pads'].map(tab => `
          <button class="instrument-tab ${tab === defaultTab ? 'active' : ''}" data-tab="${tab}"
                  style="padding: 6px 12px; background: none; border: none; color: var(--muted); cursor: pointer; border-bottom: 2px solid transparent; font-size: 0.85rem;">
            ${getTabIcon(tab)} ${tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        `).join('')}
      </div>
      <div class="instrument-modal-content" style="padding: 16px;">
        <div class="instrument-list" id="instrumentList" style="max-height: 300px; overflow-y: auto;">
          ${renderInstrumentList(defaultTab, trackId)}
        </div>
        <div class="instrument-preview" style="margin-top: 16px; padding: 12px; background: var(--bg); border-radius: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 0.75rem; color: var(--muted);">Instrumento actual:</span>
            <span id="currentInstrumentName" style="font-size: 0.85rem; color: var(--text);">
              ${window.state?.channels?.[trackId]?.instrument || 'Default Synth'}
            </span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const category = 'modal:trackInstrumentModal';

    const closeModal = () => {
      // OJO: pasar el método SUELTO a safeCall pierde el `this` del registry
      // (this._listeners undefined → TypeError al cerrar el modal). Arrow con
      // el receptor explícito conserva el contexto.
      safeCall(() => window.ListenerRegistry?.removeCategory?.(category));
      modal.classList.remove('open');
      setTimeout(() => modal.remove(), 200);
    };

    const updateTabStyles = () => {
      modal.querySelectorAll('.instrument-tab').forEach(tab => {
        tab.style.color = tab.classList.contains('active') ? 'var(--accent)' : 'var(--muted)';
        tab.style.borderBottomColor = tab.classList.contains('active') ? 'var(--accent)' : 'transparent';
      });
    };
    updateTabStyles();

    safeCall(window.addManagedListener, modal.querySelector('.instrument-modal-close'), 'click', closeModal, category);
    safeCall(window.addManagedListener, modal.querySelector('.btn-test-sound'), 'click', () => {
      safeCall(window.triggerTrackSound, trackId);
    }, category);

    modal.querySelectorAll('.instrument-tab').forEach(tab => {
      safeCall(window.addManagedListener, tab, 'click', () => {
        modal.querySelectorAll('.instrument-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        updateTabStyles();
        const tabCategory = tab.dataset.tab;
        document.getElementById('instrumentList').innerHTML = renderInstrumentList(tabCategory, trackId);
        setupInstrumentListEvents(modal, trackId);
      }, category);
    });

    setupInstrumentListEvents(modal, trackId);
    requestAnimationFrame(() => modal.classList.add('open'));
  }

  function getTabIcon(tab) {
    const icons = { drums: '🥁', perc: '🪘', bass: '🎸', guitar: '⚡', synth: '🎛️', keys: '🎹', pads: '🌊' };
    return icons[tab] || '🎵';
  }

  // ============================================
  // RENDER INSTRUMENT LIST
  // ============================================

  function renderInstrumentList(category, trackId) {
    const list = INSTRUMENT_CATEGORIES[category] || INSTRUMENT_CATEGORIES.synth;
    const currentInstrument = window.state?.channels?.[trackId]?.instrument;

    return list.map(inst => `
      <div class="instrument-item-row" style="display: flex; gap: 4px; margin-bottom: 6px;">
        <button class="instrument-item ${inst.id === currentInstrument ? 'active' : ''}"
                data-instrument="${inst.id}"
                title="${inst.desc || inst.name}"
                style="display: flex; align-items: center; gap: 10px; flex: 1; padding: 10px 14px;
                       background: ${inst.id === currentInstrument ? 'var(--accent-soft)' : 'rgba(255,255,255,0.03)'};
                       border: 1px solid ${inst.id === currentInstrument ? 'var(--accent)' : 'transparent'};
                       border-radius: 6px 0 0 6px; cursor: pointer; text-align: left;">
          <span style="font-size: 1.3rem; min-width: 28px; text-align: center;">${inst.icon}</span>
          <div style="flex: 1; min-width: 0;">
            <div style="font-weight: 500; color: var(--text);">${inst.name}</div>
            ${inst.desc ? `<div style="font-size: 0.7rem; color: var(--muted);">${inst.desc}</div>` : ''}
          </div>
          ${inst.real ? '<span style="font-size: 0.55rem; background: rgba(42,247,178,0.25); color: var(--accent); padding: 2px 6px; border-radius: 3px;">REAL</span>' : ''}
          ${inst.id === currentInstrument ? '<span style="color: var(--accent);">✓</span>' : ''}
        </button>
        <button class="instrument-preview-btn" data-instrument="${inst.id}" data-track="${trackId}"
                title="Escuchar ${inst.name}"
                style="padding: 0 14px; background: rgba(42,247,178,0.1); border: 1px solid rgba(42,247,178,0.3);
                       border-radius: 0 6px 6px 0; cursor: pointer; color: #2af7b2; font-size: 1.1rem;">
          ▶
        </button>
      </div>
    `).join('');
  }

  // ============================================
  // SETUP INSTRUMENT LIST EVENTS
  // ============================================

  function setupInstrumentListEvents(modal, trackId) {
    modal.querySelectorAll('.instrument-item').forEach(item => {
      item.addEventListener('click', () => {
        const instrumentId = item.dataset.instrument;
        assignInstrumentToTrack(trackId, instrumentId);

        modal.querySelectorAll('.instrument-item').forEach(i => {
          i.classList.remove('active');
          i.style.background = 'rgba(255,255,255,0.03)';
          i.style.borderColor = 'transparent';
        });

        item.classList.add('active');
        item.style.background = 'var(--accent-soft)';
        item.style.borderColor = 'var(--accent)';

        const nameDisplay = modal.querySelector('#currentInstrumentName');
        if (nameDisplay) nameDisplay.textContent = instrumentId;

        safeCall(window.showToast, `Instrumento asignado: ${instrumentId}`, { severity: 'success' });
        safeCall(window.triggerTrackSound, trackId);
      });
    });

    modal.querySelectorAll('.instrument-preview-btn').forEach(btn => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        const previewInstrumentId = btn.dataset.instrument;
        safeCall(window.triggerTrackSound, trackId, undefined, 1.0, { instrumentId: previewInstrumentId });
      });
    });
  }

  // ============================================
  // ASSIGN INSTRUMENT TO TRACK
  // ============================================

  function assignInstrumentToTrack(trackId, instrumentId, options = {}) {
    const { arrangementState, ArrangementRenderCache } = getState();
    if (!window.state) window.state = {};
    if (!window.state.channels) window.state.channels = {};
    if (!window.state.channels[trackId]) window.state.channels[trackId] = {};

    const trackIdLower = String(trackId).toLowerCase();
    const instrumentIdLower = String(instrumentId || "").toLowerCase();
    const trackIsDrumLike = safeCall(window.isDrumLikeInstrument, trackId, trackId);
    const trackIsBass = /(bass|sub|808bass)/.test(trackIdLower);
    const instrumentIsMelodic = instrumentId && !safeCall(window.isDrumLikeInstrument, instrumentId, "");
    const instrumentIsBass = /(bass|sub|808|reese)/.test(instrumentIdLower);
    const instrumentIsGuitarLike = /(guitar|gtr|nylon|acoustic|electric|spanish)/.test(instrumentIdLower) && !instrumentIsBass;

    if (trackIsDrumLike && instrumentIsMelodic) {
      console.warn(`[Instrument] Bloqueado: intento asignar "${instrumentId}" a track de drums "${trackId}"`);
      return;
    }

    if (trackIsBass && instrumentIsGuitarLike) {
      console.warn(`[Instrument] Usando bass-electric en lugar de guitarra para track de bass`);
      instrumentId = "bass-electric";
    }

    window.state.channels[trackId].instrument = instrumentId;
    const nextCategory = safeCall(window.inferClipInstrumentCategory, trackId, instrumentId) || "default";

    if (arrangementState) {
      const track = arrangementState.tracks?.find((t) => t.id === trackId);
      if (track) track.instrumentCategory = nextCategory;

      arrangementState.clips?.forEach((clip) => {
        if (clip.trackId !== trackId) return;
        if (!safeCall(window.isAudioArrangementClip, clip)) clip.type = "midi";
        clip.instrument = instrumentId;
        clip.instrumentCategory = nextCategory;
      });
    }

    // Cargar samples reales si disponibles
    const resolvedRealPreset = safeCall(window.resolveRealInstrumentPresetKeyStrict, instrumentId);
    if (resolvedRealPreset) {
      const bankKey = safeCall(window.normalizeRealSamplerBankKey, resolvedRealPreset);
      if (bankKey && bankKey !== "none" && window.INSTRUMENT_REAL_SAMPLER_BANKS?.[bankKey]) {
        safeCall(window.loadInstrumentSamplerBank, bankKey, true);
      }
    }

    safeCall(window.syncMixerInstrumentUi, trackId);

    // RE-PLIEGUE AL REGISTRO DEL BANCO NUEVO (2026-08-25): las notas ya escritas se
    // quedaban en el registro del banco ANTERIOR — la causa del residuo de "notas
    // estiradas de vez en cuando" (censo npm run eval:estirado). Solo pliega octavas a
    // la ventana del banco; no regenera la música. Knob: REPLEGAR_AL_CAMBIAR_BANCO.
    safeCall(window.replegarClipsDePistaAlBanco, trackId);

    // En modo batch (p.ej. syncGenreInstrumentsToMelodicTracks asignando N tracks
    // de golpe al cambiar de género) diferimos las operaciones GLOBALES caras:
    // invalidar TODO el caché de render + re-render de tracks + serializar a
    // localStorage. Hacerlas una vez POR TRACK las repetía N veces y bloqueaba el
    // hilo ~580ms (10 tracks) → el scheduler de audio se quedaba sin buffers y se
    // cortaba el sonido. El llamador hace flushArrangementInstrumentChanges() UNA
    // sola vez tras el lote.
    if (!options.batch) {
      if (ArrangementRenderCache) ArrangementRenderCache.invalidateAll();
      safeCall(window.updateArrangementTracks);
      safeCall(window.saveArrangementToStorage);
    }

    console.log(`[Instrument] ${instrumentId} asignado a ${trackId}`);
  }

  // Ejecuta UNA sola vez las operaciones globales caras que assignInstrumentToTrack
  // difiere en modo batch. Llamar tras asignar varios instrumentos de golpe.
  function flushArrangementInstrumentChanges() {
    const { ArrangementRenderCache } = getState();
    if (ArrangementRenderCache) ArrangementRenderCache.invalidateAll();
    safeCall(window.updateArrangementTracks);
    safeCall(window.saveArrangementToStorage);
  }

  // ============================================
  // SHOW CLIP INSTRUMENT MODAL
  // ============================================

  function showClipInstrumentModal(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    const trackId = clip.trackId;
    showTrackInstrumentModal(trackId);
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ModalInstrumentsModule = {
    showTrackInstrumentModal,
    showClipInstrumentModal,
    renderInstrumentList,
    setupInstrumentListEvents,
    assignInstrumentToTrack,
    INSTRUMENT_CATEGORIES,
  };

  // Export interno
  window._arrangementModalInstruments = ModalInstrumentsModule;

  // Exports publicos
  window.showTrackInstrumentModal = showTrackInstrumentModal;
  window.showClipInstrumentModal = showClipInstrumentModal;
  window.assignInstrumentToTrack = assignInstrumentToTrack;
  window.flushArrangementInstrumentChanges = flushArrangementInstrumentChanges;

  console.log('[ArrangementModalInstruments] Modulo cargado');

})();

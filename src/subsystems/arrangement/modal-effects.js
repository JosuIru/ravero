/**
 * ============================================================================
 * ARRANGEMENT MODAL EFFECTS MODULE
 * Modal de efectos para tracks (Amp Designer, Pedalboard, EQ, Dynamics)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SHOW TRACK EFFECTS MODAL
  // ============================================

  function showTrackEffectsModal(trackId, showAmpFirst = false) {
    const existingModal = document.getElementById('trackEffectsModal');
    if (existingModal) existingModal.remove();

    const trackColor = safeCall(window.getTrackTypeColor, trackId) || "#9affe4";
    const modalCategory = `modal:effects_${trackId}_${Date.now()}`;
    let tabContentCategory = `${modalCategory}:tabContent`;

    const modal = document.createElement('div');
    modal.id = 'trackEffectsModal';
    modal.className = 'pattern-editor-modal glass';
    modal.innerHTML = `
      <div class="pattern-editor-header">
        <div class="pattern-editor-title">
          <span class="pattern-editor-track-name" style="color: ${trackColor}">🎛️ EFECTOS</span>
          <span class="pattern-editor-pattern-name">${trackId.toUpperCase()}</span>
        </div>
        <div class="pattern-editor-controls">
          <button class="btn btn-small effects-modal-close" title="Cerrar">✕</button>
        </div>
      </div>
      <div class="effects-modal-content" style="padding: 16px;">
        <div class="effects-tabs" style="display: flex; gap: 8px; margin-bottom: 16px;">
          <button class="btn effects-tab ${showAmpFirst ? 'active' : ''}" data-tab="amp">🎸 Amp Designer</button>
          <button class="btn effects-tab ${!showAmpFirst ? 'active' : ''}" data-tab="pedals">🎚️ Pedalboard</button>
          <button class="btn effects-tab" data-tab="eq">📊 EQ</button>
          <button class="btn effects-tab" data-tab="dynamics">🔊 Dynamics</button>
        </div>
        <div class="effects-tab-content" id="effectsTabContent">
          ${showAmpFirst ? renderAmpDesignerContent(trackId) : renderPedalboardContent(trackId)}
        </div>
        <div class="effects-chain-preview" style="margin-top: 16px; padding: 12px; background: var(--bg); border-radius: 8px;">
          <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Cadena de efectos:</div>
          <div class="effects-chain" style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span class="effect-node" style="padding: 4px 8px; background: rgba(154, 255, 228, 0.1); border-radius: 4px; font-size: 0.7rem;">Input</span>
            <span style="color: var(--muted);">→</span>
            <span class="effect-node active" style="padding: 4px 8px; background: rgba(154, 255, 228, 0.2); border: 1px solid var(--accent); border-radius: 4px; font-size: 0.7rem;">EQ</span>
            <span style="color: var(--muted);">→</span>
            <span class="effect-node" style="padding: 4px 8px; background: rgba(154, 255, 228, 0.1); border-radius: 4px; font-size: 0.7rem;">Comp</span>
            <span style="color: var(--muted);">→</span>
            <span class="effect-node" style="padding: 4px 8px; background: rgba(154, 255, 228, 0.1); border-radius: 4px; font-size: 0.7rem;">Output</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, tabContentCategory);
      safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, modalCategory);
      modal.classList.remove('open');
      setTimeout(() => modal.remove(), 200);
    };

    safeCall(window.addManagedListener, modal.querySelector('.effects-modal-close'), 'click', closeModal, modalCategory);

    modal.querySelectorAll('.effects-tab').forEach(tab => {
      safeCall(window.addManagedListener, tab, 'click', () => {
        modal.querySelectorAll('.effects-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const tabName = tab.dataset.tab;
        const contentContainer = modal.querySelector('#effectsTabContent');

        safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, tabContentCategory);
        tabContentCategory = `${modalCategory}:tabContent_${Date.now()}`;

        switch(tabName) {
          case 'amp':
            contentContainer.innerHTML = renderAmpDesignerContent(trackId);
            break;
          case 'pedals':
            contentContainer.innerHTML = renderPedalboardContent(trackId);
            break;
          case 'eq':
            contentContainer.innerHTML = renderEQContent(trackId);
            break;
          case 'dynamics':
            contentContainer.innerHTML = renderDynamicsContent(trackId);
            break;
        }

        setupEffectsContentEvents(contentContainer, trackId, tabContentCategory);
      }, modalCategory);
    });

    setupEffectsContentEvents(modal.querySelector('#effectsTabContent'), trackId, tabContentCategory);
    requestAnimationFrame(() => modal.classList.add('open'));
  }

  // ============================================
  // RENDER AMP DESIGNER
  // ============================================

  function renderAmpDesignerContent(trackId) {
    const presets = typeof window.AMP_MODELS !== 'undefined' ? Object.keys(window.AMP_MODELS) : ['clean', 'crunch', 'highGain', 'metal'];

    return `
      <div class="amp-designer-content">
        <div class="amp-preset-selector" style="margin-bottom: 16px;">
          <label style="font-size: 0.8rem; display: block; margin-bottom: 4px;">Preset:</label>
          <select class="amp-preset-select" style="width: 100%; padding: 8px; background: var(--bg); border: 1px solid var(--line); border-radius: 4px; color: var(--text);">
            ${presets.map(p => `<option value="${p}">${p.charAt(0).toUpperCase() + p.slice(1)}</option>`).join('')}
          </select>
        </div>
        <div class="amp-knobs" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;">
          ${['Gain', 'Bass', 'Mid', 'Treble'].map(param => `
            <div class="amp-knob-wrap" style="text-align: center;">
              <label style="font-size: 0.7rem; color: var(--muted);">${param}</label>
              <input type="range" class="amp-knob" data-param="${param.toLowerCase()}" min="0" max="100" value="50" style="width: 100%;">
              <span class="amp-knob-value" style="font-size: 0.7rem;">50%</span>
            </div>
          `).join('')}
        </div>
        <div class="amp-cabinet" style="margin-top: 16px;">
          <label style="font-size: 0.8rem; display: block; margin-bottom: 4px;">Cabinet:</label>
          <select class="amp-cabinet-select" style="width: 100%; padding: 8px; background: var(--bg); border: 1px solid var(--line); border-radius: 4px; color: var(--text);">
            <option value="1x12">1x12 Combo</option>
            <option value="2x12">2x12 Open Back</option>
            <option value="4x12" selected>4x12 Closed</option>
            <option value="4x12v30">4x12 V30</option>
          </select>
        </div>
      </div>
    `;
  }

  // ============================================
  // RENDER PEDALBOARD
  // ============================================

  function renderPedalboardContent(trackId) {
    const pedalTypes = ['overdrive', 'distortion', 'chorus', 'delay', 'reverb', 'phaser', 'flanger', 'wah'];

    return `
      <div class="pedalboard-content">
        <div class="pedal-selector" style="margin-bottom: 16px;">
          <label style="font-size: 0.8rem; display: block; margin-bottom: 4px;">Anadir pedal:</label>
          <div style="display: flex; gap: 4px; flex-wrap: wrap;">
            ${pedalTypes.map(type => `
              <button class="btn btn-small add-pedal-btn" data-pedal="${type}" style="font-size: 0.7rem;">+ ${type}</button>
            `).join('')}
          </div>
        </div>
        <div class="pedal-chain" style="display: flex; gap: 8px; overflow-x: auto; padding: 12px 0;">
          <div class="pedal-empty" style="min-width: 80px; height: 100px; border: 2px dashed var(--line); border-radius: 8px; display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 0.7rem;">
            Sin pedales
          </div>
        </div>
      </div>
    `;
  }

  // ============================================
  // RENDER EQ
  // ============================================

  function renderEQContent(trackId) {
    return `
      <div class="eq-content">
        <div class="eq-bands" style="display: flex; gap: 16px; justify-content: center; padding: 20px 0;">
          ${['80Hz', '250Hz', '1kHz', '4kHz', '12kHz'].map(freq => `
            <div class="eq-band" style="text-align: center;">
              <input type="range" class="eq-slider" data-freq="${freq}" min="-12" max="12" value="0"
                     style="writing-mode: bt-lr; -webkit-appearance: slider-vertical; height: 80px;">
              <div style="font-size: 0.7rem; margin-top: 8px; color: var(--muted);">${freq}</div>
              <div class="eq-value" style="font-size: 0.7rem;">0 dB</div>
            </div>
          `).join('')}
        </div>
        <div class="eq-presets" style="text-align: center; margin-top: 12px;">
          <button class="btn btn-small eq-preset-btn" data-preset="flat">Flat</button>
          <button class="btn btn-small eq-preset-btn" data-preset="bass">Bass Boost</button>
          <button class="btn btn-small eq-preset-btn" data-preset="vocal">Vocal</button>
          <button class="btn btn-small eq-preset-btn" data-preset="presence">Presence</button>
        </div>
      </div>
    `;
  }

  // ============================================
  // RENDER DYNAMICS
  // ============================================

  function renderDynamicsContent(trackId) {
    return `
      <div class="dynamics-content">
        <div class="compressor-section" style="margin-bottom: 20px;">
          <h4 style="font-size: 0.85rem; margin-bottom: 12px; color: var(--text);">Compresor</h4>
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;">
            <div style="text-align: center;">
              <label style="font-size: 0.7rem; color: var(--muted);">Threshold</label>
              <input type="range" class="dynamics-knob" data-param="threshold" min="-60" max="0" value="-20" style="width: 100%;">
              <span style="font-size: 0.7rem;">-20 dB</span>
            </div>
            <div style="text-align: center;">
              <label style="font-size: 0.7rem; color: var(--muted);">Ratio</label>
              <input type="range" class="dynamics-knob" data-param="ratio" min="1" max="20" value="4" style="width: 100%;">
              <span style="font-size: 0.7rem;">4:1</span>
            </div>
            <div style="text-align: center;">
              <label style="font-size: 0.7rem; color: var(--muted);">Attack</label>
              <input type="range" class="dynamics-knob" data-param="attack" min="0" max="100" value="10" style="width: 100%;">
              <span style="font-size: 0.7rem;">10 ms</span>
            </div>
            <div style="text-align: center;">
              <label style="font-size: 0.7rem; color: var(--muted);">Release</label>
              <input type="range" class="dynamics-knob" data-param="release" min="10" max="1000" value="100" style="width: 100%;">
              <span style="font-size: 0.7rem;">100 ms</span>
            </div>
          </div>
        </div>
        <div class="limiter-section">
          <h4 style="font-size: 0.85rem; margin-bottom: 12px; color: var(--text);">Limitador</h4>
          <div style="display: flex; gap: 20px; align-items: center;">
            <div style="text-align: center; flex: 1;">
              <label style="font-size: 0.7rem; color: var(--muted);">Ceiling</label>
              <input type="range" class="dynamics-knob" data-param="ceiling" min="-12" max="0" value="-0.3" step="0.1" style="width: 100%;">
              <span style="font-size: 0.7rem;">-0.3 dB</span>
            </div>
            <label style="display: flex; align-items: center; gap: 4px; font-size: 0.8rem;">
              <input type="checkbox" class="limiter-enabled" checked> Enabled
            </label>
          </div>
        </div>
      </div>
    `;
  }

  // ============================================
  // SETUP EFFECTS EVENTS
  // ============================================

  function setupEffectsContentEvents(container, trackId, category = 'effects:content') {
    // Amp knobs
    container.querySelectorAll('.amp-knob').forEach(knob => {
      safeCall(window.addManagedListener, knob, 'input', (e) => {
        const value = e.target.value;
        const param = e.target.dataset.param;
        e.target.nextElementSibling.textContent = `${value}%`;
        safeCall(window.updateAmpParam, trackId, param, value / 100);
      }, category);
    });

    // Pedal buttons
    container.querySelectorAll('.add-pedal-btn').forEach(btn => {
      safeCall(window.addManagedListener, btn, 'click', () => {
        const pedalType = btn.dataset.pedal;
        safeCall(window.addPedal, pedalType);
        safeCall(window.showToast, `Pedal ${pedalType} anadido`, { severity: 'success' });
      }, category);
    });

    // EQ sliders
    container.querySelectorAll('.eq-slider').forEach(slider => {
      safeCall(window.addManagedListener, slider, 'input', (e) => {
        const value = e.target.value;
        e.target.parentElement.querySelector('.eq-value').textContent = `${value} dB`;
      }, category);
    });

    // Dynamics knobs
    container.querySelectorAll('.dynamics-knob').forEach(knob => {
      safeCall(window.addManagedListener, knob, 'input', (e) => {
        const value = e.target.value;
        const param = e.target.dataset.param;
        let displayValue = value;

        if (param === 'ratio') displayValue = `${value}:1`;
        else if (param === 'attack' || param === 'release') displayValue = `${value} ms`;
        else displayValue = `${value} dB`;

        e.target.parentElement.querySelector('span').textContent = displayValue;
      }, category);
    });
  }

  // ============================================
  // OPEN TRACK EFFECTS
  // ============================================

  function openTrackEffectsModal(trackId) {
    const trackIdLower = String(trackId).toLowerCase();
    const isGuitarBass = /guitar|gtr|bass/.test(trackIdLower);
    showTrackEffectsModal(trackId, isGuitarBass);
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ModalEffectsModule = {
    showTrackEffectsModal,
    openTrackEffectsModal,
    renderAmpDesignerContent,
    renderPedalboardContent,
    renderEQContent,
    renderDynamicsContent,
    setupEffectsContentEvents,
  };

  // Export interno
  window._arrangementModalEffects = ModalEffectsModule;

  // Exports publicos
  window.showTrackEffectsModal = showTrackEffectsModal;
  window.openTrackEffectsModal = openTrackEffectsModal;

  console.log('[ArrangementModalEffects] Modulo cargado');

})();

/**
 * ============================================================================
 * ARRANGEMENT DRUMMER AI MODULE
 * Generador de patrones de bateria AI por genero
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const STEPS = 16;

  // ============================================
  // DRUM GENRE PATTERNS
  // ============================================

  const GENRE_DRUM_PATTERNS = {
    rock: {
      kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      kickVelocity: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
      snareVelocity: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihatOpenness: [0.2,0,0.2,0, 0.2,0,0.5,0, 0.2,0,0.2,0, 0.2,0,0.5,0]
    },
    // funkrock: bombo sincopado (el "and" del 2), caja seca en 2 y 4 y CHARLES EN 16avos.
    funkrock: {
      kick: [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      kickVelocity: [1,0,0,0.7, 0,0,0.6,0, 1,0,0,0, 0,0.6,0,0],
      snareVelocity: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihatOpenness: [0.1,0,0.1,0, 0.1,0,0.25,0, 0.1,0,0.1,0, 0.1,0,0.3,0]
    },
    // grunge: pesado y espaciado — bombo doble en el 1, caja fuerte, charles a corcheas.
    grunge: {
      kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      kickVelocity: [1,0,0,0, 0,0,0.75,0, 0.95,0,0,0, 0,0,0,0],
      snareVelocity: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihatOpenness: [0.35,0,0.3,0, 0.35,0,0.6,0, 0.35,0,0.3,0, 0.35,0,0.65,0]
    },
    electronic: {
      kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      kickVelocity: [1,0,0,0, 0.9,0,0,0, 1,0,0,0, 0.9,0,0,0],
      snareVelocity: [0,0,0,0, 1,0,0.4,0, 0,0,0,0, 1,0,0.5,0],
      hihatOpenness: [0.2,0.2,0.2,0.2, 0.2,0.2,0.5,0.2, 0.2,0.2,0.2,0.2, 0.2,0.2,0.5,0.2]
    },
    hiphop: {
      kick: [1,0,0,1, 0,0,1,0, 0,0,1,0, 0,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
      hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      kickVelocity: [1,0,0,0.7, 0,0,0.9,0, 0,0,0.8,0, 0,0,0,0],
      snareVelocity: [0,0,0,0, 1,0,0,0.3, 0,0,0,0, 1,0,0,0.5],
      hihatOpenness: [0.3,0,0.3,0, 0.3,0,0.6,0, 0.3,0,0.3,0, 0.3,0,0.6,0]
    },
    jazz: {
      kick: [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0],
      snare: [0,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
      hihat: [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,1,1],
      kickVelocity: [0.7,0,0,0, 0,0,0.6,0, 0,0,0,0, 0.7,0,0,0],
      snareVelocity: [0,0.3,0,0, 0,0.3,0,0, 0.3,0,0.7,0, 0,0.3,0,0],
      hihatOpenness: [0.4,0,0.4,0.3, 0.4,0,0.6,0.3, 0.4,0,0.4,0.3, 0.4,0,0.6,0.3]
    },
    latin: {
      kick: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0],
      snare: [0,0,1,0, 0,0,0,1, 0,0,1,0, 0,0,0,1],
      hihat: [1,1,0,1, 1,1,0,1, 1,1,0,1, 1,1,0,1],
      kickVelocity: [1,0,0,0.8, 0,0,0.9,0, 1,0,0,0.8, 0,0,0.9,0],
      snareVelocity: [0,0.4,1,0.3, 0,0.4,0,1, 0,0.4,1,0.3, 0,0.4,0,1],
      hihatOpenness: [0.3,0.2,0,0.3, 0.3,0.2,0,0.3, 0.3,0.2,0,0.3, 0.3,0.2,0,0.3]
    },
    metal: {
      kick: [1,1,0,1, 1,0,1,1, 1,1,0,1, 1,0,1,1],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      kickVelocity: [1,0.9,0,0.85, 1.1,0,0.9,0.95, 1,0.9,0,0.85, 1.1,0,0.9,1],
      snareVelocity: [0,0,0,0, 1.2,0,0,0, 0,0,0,0, 1.2,0,0,0],
      hihatOpenness: [0.15,0.15,0.15,0.15, 0.15,0.15,0.15,0.15, 0.15,0.15,0.15,0.15, 0.15,0.15,0.15,0.15]
    },
    punk: {
      kick: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      kickVelocity: [1,0,0.95,0, 1,0,0.95,0, 1,0,0.95,0, 1.1,0,0.95,0],
      snareVelocity: [0,0,0,0, 1.1,0,0,0, 0,0,0,0, 1.2,0,0,0],
      hihatOpenness: [0.2,0.2,0.2,0.2, 0.2,0.2,0.5,0.2, 0.2,0.2,0.2,0.2, 0.2,0.2,0.8,0.2]
    },
    hardrock: {
      kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,1],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      kickVelocity: [1.1,0,0,0, 0,0,0.9,0, 1.1,0,0,0, 0,0,0.95,1],
      snareVelocity: [0,0,0,0, 1.2,0,0,0.4, 0,0,0,0, 1.2,0,0,0.5],
      hihatOpenness: [0.25,0,0.25,0, 0.25,0,0.6,0, 0.25,0,0.25,0, 0.25,0,0.8,0]
    },
    funk: {
      kick: [1,0,0,1, 0,0,1,0, 0,1,0,0, 1,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      kickVelocity: [1,0,0,0.7, 0,0,0.8,0, 0,0.6,0,0, 0.9,0,0,0],
      snareVelocity: [0,0.3,0,0.4, 1,0.3,0,0.35, 0,0.35,0,0.4, 1,0.3,0,0.4],
      hihatOpenness: [0.4,0.3,0.4,0.3, 0.4,0.3,0.75,0.3, 0.4,0.3,0.4,0.3, 0.4,0.3,0.75,0.3]
    },
    country: {
      // A dos: bombo 1 y 3, caja 2 y 4, charles a corcheas. Sin palmas (2026-09-07).
      kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      kickVelocity: [0.9,0,0,0, 0,0,0,0, 0.85,0,0,0, 0,0,0,0],
      snareVelocity: [0,0,0,0, 1,0,0,0, 0,0,0,0, 0.95,0,0,0],
      hihatOpenness: [0.3,0,0.3,0, 0.3,0,0.3,0, 0.3,0,0.3,0, 0.3,0,0.45,0]
    },
    blues: {
      kick: [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      kickVelocity: [0.9,0,0,0, 0,0,0.7,0, 0,0,0,0, 0.85,0,0,0],
      snareVelocity: [0,0.3,0,0, 1,0,0,0.35, 0,0.3,0,0, 0.95,0,0,0.4],
      hihatOpenness: [0.35,0,0.35,0, 0.35,0,0.5,0, 0.35,0,0.35,0, 0.35,0,0.6,0]
    },
    reggae: {
      kick: [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0],
      snare: [0,0,0,1, 0,0,0,0, 0,0,0,1, 0,0,0,0],
      hihat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
      kickVelocity: [0,0,0,0, 0,0,0.9,0, 0,0,0,0, 0,0,0.9,0],
      snareVelocity: [0,0,0,1, 0,0,0,0.3, 0,0,0,1, 0,0,0,0.3],
      hihatOpenness: [0,0,0.6,0, 0,0,0.6,0, 0,0,0.7,0, 0,0,0.8,0]
    },
    ska: {
      kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
      snare: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
      hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      kickVelocity: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
      snareVelocity: [0,0,1,0.4, 0,0,1,0.4, 0,0,1,0.4, 0,0,1.1,0.5],
      hihatOpenness: [0.3,0,0.3,0, 0.3,0,0.5,0, 0.3,0,0.3,0, 0.3,0,0.7,0]
    },
    edm: {
      kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      hihat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
      kickVelocity: [1.1,0,0,0, 1,0,0,0, 1.1,0,0,0, 1,0,0,0],
      snareVelocity: [0,0,0,0, 1.1,0,0,0, 0,0,0,0, 1.1,0,0,0.5],
      hihatOpenness: [0,0,0.5,0, 0,0,0.5,0, 0,0,0.5,0, 0,0,0.8,0]
    }
  };

  // ============================================
  // SHOW DRUMMER AI MODAL
  // ============================================

  function showDrummerAIModal() {
    const existingModal = document.getElementById('drummerAIModal');
    if (existingModal) existingModal.remove();

    const modalCategory = `modal:drummerAI_${Date.now()}`;
    let selectedGenre = 'rock';

    const modal = document.createElement('div');
    modal.id = 'drummerAIModal';
    modal.className = 'pattern-editor-modal glass';
    modal.innerHTML = `
      <div class="pattern-editor-header">
        <div class="pattern-editor-title">
          <span class="pattern-editor-track-name" style="color: #E74C3C">DRUMMER AI</span>
        </div>
        <div class="pattern-editor-controls">
          <button class="btn btn-small drummer-modal-close" title="Cerrar">x</button>
        </div>
      </div>
      <div class="drummer-ai-content" style="padding: 16px;">
        <div class="drummer-genres" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px;">
          ${renderGenreButtons()}
        </div>

        <div class="drummer-controls" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 16px;">
          <div class="drummer-slider-wrap">
            <label style="font-size: 0.7rem; color: var(--muted);">Complejidad</label>
            <input type="range" id="drummerComplexity" min="0" max="100" value="50" style="width: 100%;" />
          </div>
          <div class="drummer-slider-wrap">
            <label style="font-size: 0.7rem; color: var(--muted);">Intensidad</label>
            <input type="range" id="drummerIntensity" min="0" max="100" value="70" style="width: 100%;" />
          </div>
          <div class="drummer-slider-wrap">
            <label style="font-size: 0.7rem; color: var(--muted);">Swing</label>
            <input type="range" id="drummerSwing" min="0" max="100" value="0" style="width: 100%;" />
          </div>
          <div class="drummer-slider-wrap">
            <label style="font-size: 0.7rem; color: var(--muted);">Fill Frequency</label>
            <input type="range" id="drummerFills" min="0" max="100" value="30" style="width: 100%;" />
          </div>
        </div>

        <div class="drummer-bars" style="margin-bottom: 16px;">
          <label style="font-size: 0.75rem; color: var(--muted);">Duracion (bars):</label>
          <select id="drummerBars" style="margin-left: 8px; padding: 6px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">
            <option value="4">4 bars</option>
            <option value="8" selected>8 bars</option>
            <option value="16">16 bars</option>
            <option value="32">32 bars</option>
          </select>
        </div>

        <div class="drummer-actions" style="display: flex; gap: 8px; justify-content: flex-end;">
          <button class="btn btn-small" id="drummerPreview">Preview</button>
          <button class="btn btn-small btn-primary" id="drummerGenerate">Generar</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      safeCallWith(window.ListenerRegistry, window.ListenerRegistry?.removeCategory, modalCategory);
      modal.classList.remove('open');
      setTimeout(() => modal.remove(), 200);
    };

    safeCall(window.addManagedListener, modal.querySelector('.drummer-modal-close'), 'click', closeModal, modalCategory);

    modal.querySelectorAll('.drummer-genre').forEach(btn => {
      safeCall(window.addManagedListener, btn, 'click', () => {
        modal.querySelectorAll('.drummer-genre').forEach(b => {
          b.classList.remove('active');
          b.style.borderColor = 'transparent';
        });
        btn.classList.add('active');
        btn.style.borderColor = 'var(--accent)';
        selectedGenre = btn.dataset.genre;
      }, modalCategory);
    });

    safeCall(window.addManagedListener, modal.querySelector('#drummerPreview'), 'click', () => {
      safeCall(window.showToast, 'Preview: 2 compases de muestra...', { severity: 'info' });
      const params = getDrummerParams(modal);
      // window.previewDrumPattern nunca existió (el botón era un no-op silencioso):
      // la escucha previa se resuelve aquí mismo con la ruta normal de batería.
      previewDrumPatternInline(selectedGenre, params);
    }, modalCategory);

    safeCall(window.addManagedListener, modal.querySelector('#drummerGenerate'), 'click', () => {
      const bars = parseInt(modal.querySelector('#drummerBars').value, 10);
      const params = getDrummerParams(modal);

      generateDrummerPattern(selectedGenre, bars, params);
      closeModal();
    }, modalCategory);

    requestAnimationFrame(() => modal.classList.add('open'));
  }

  // ============================================
  // RENDER GENRE BUTTONS
  // ============================================

  function renderGenreButtons() {
    const genres = [
      { id: 'rock', icon: 'guitar', name: 'Rock' },
      { id: 'metal', icon: 'horns', name: 'Metal' },
      { id: 'punk', icon: 'bolt', name: 'Punk' },
      { id: 'hardrock', icon: 'fire', name: 'Hard Rock' },
      { id: 'funk', icon: 'dance', name: 'Funk' },
      { id: 'blues', icon: 'trumpet', name: 'Blues' },
      { id: 'reggae', icon: 'palm', name: 'Reggae' },
      { id: 'ska', icon: 'trumpet', name: 'Ska' },
      { id: 'edm', icon: 'synth', name: 'EDM' },
      { id: 'hiphop', icon: 'mic', name: 'Hip-Hop' },
      { id: 'jazz', icon: 'sax', name: 'Jazz' },
      { id: 'latin', icon: 'conga', name: 'Latin' },
    ];

    return genres.map((genre, index) => `
      <button class="drummer-genre ${index === 0 ? 'active' : ''}" data-genre="${genre.id}"
              style="padding: 10px; background: rgba(231, 76, 60, 0.2); border: 2px solid ${index === 0 ? 'var(--accent)' : 'transparent'}; border-radius: 8px; cursor: pointer;">
        <div style="font-size: 0.7rem; font-weight: 600;">${genre.name}</div>
      </button>
    `).join('');
  }

  // ============================================
  // GET DRUMMER PARAMS
  // ============================================

  function getDrummerParams(modal) {
    return {
      complexity: parseInt(modal.querySelector('#drummerComplexity').value, 10) / 100,
      intensity: parseInt(modal.querySelector('#drummerIntensity').value, 10) / 100,
      swing: parseInt(modal.querySelector('#drummerSwing').value, 10) / 100,
      fillFrequency: parseInt(modal.querySelector('#drummerFills').value, 10) / 100
    };
  }

  // ============================================
  // PREVIEW DRUM PATTERN (inline)
  // ============================================

  // Escucha previa de 2 compases del patrón del género por la ruta normal de
  // batería (triggerDrumSound). Guarda los timeouts para que pulsar Preview de
  // nuevo corte la muestra anterior en vez de solaparla.
  let previewTimeoutIds = [];

  function previewDrumPatternInline(genre, params) {
    previewTimeoutIds.forEach((timeoutId) => clearTimeout(timeoutId));
    previewTimeoutIds = [];
    if (typeof window.triggerDrumSound !== 'function') return;

    const basePattern = GENRE_DRUM_PATTERNS[genre] || GENRE_DRUM_PATTERNS.rock;
    const bpm = Math.max(40, Math.min(240, Number(window.state?.bpm) || 120));
    const stepMs = (60000 / bpm) / 4;
    const intensity = Math.max(0.1, Number(params?.intensity) || 0.7);
    const PREVIEW_BARS = 2;

    for (let bar = 0; bar < PREVIEW_BARS; bar += 1) {
      for (let step = 0; step < 16; step += 1) {
        const delayMs = (bar * 16 + step) * stepMs;
        [['kick', 'kickVelocity'], ['snare', 'snareVelocity'], ['hihat', null]].forEach(([sound, velocityKey]) => {
          if (!basePattern[sound]?.[step]) return;
          const velocity = Math.min(1.2, (velocityKey ? (Number(basePattern[velocityKey]?.[step]) || 1) : 0.8) * intensity);
          previewTimeoutIds.push(setTimeout(() => {
            try { window.triggerDrumSound(sound, velocity); } catch (_err) { window.RedDeFallos?.anotar(_err, 'drummer-ai.js · previewDrumPatternInline'); /* preview no bloquea */ }
          }, delayMs));
        });
      }
    }
  }

  // ============================================
  // GENERATE DRUMMER PATTERN
  // ============================================

  function generateDrummerPattern(genre, bars, params) {
    safeCall(window.showToast, `Generando ${genre} pattern (${bars} bars)...`, { severity: 'info' });

    const arrangementState = window._arrangementState?.arrangementState;
    if (!arrangementState) return;

    // Crear tracks de bateria
    const timestamp = Date.now();
    const drumTracks = [
      { id: `kick_${timestamp}`, name: 'Kick', type: 'drums' },
      { id: `snare_${timestamp}`, name: 'Snare', type: 'drums' },
      { id: `hihat_${timestamp}`, name: 'Hi-Hat', type: 'drums' }
    ];

    drumTracks.forEach(track => {
      safeCall(window.addArrangementTrack, { id: track.id, name: track.name, instrumentCategory: track.type });
    });

    // Generar patrones segun genero y parametros
    const patterns = generateDrumPatternsForGenre(genre, bars, params);

    // Crear clips en el arrangement
    const startBar = arrangementState.currentBar || 0;

    drumTracks.forEach((track, index) => {
      const patternName = ['kick', 'snare', 'hihat'][index];
      const pattern = patterns[patternName];

      if (pattern) {
        const patternId = safeCall(window.appendPatternEntry, track.id, {
          name: `${genre} ${patternName}`,
          steps: pattern,
        });

        if (patternId !== undefined) {
          safeCall(window.addClip, track.id, patternId, startBar, bars);
        }
      }
    });

    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);

    safeCall(window.showToast, `Drummer AI: ${bars} bars de ${genre} generados`, { severity: 'success' });
  }

  // ============================================
  // GENERATE PATTERNS FOR GENRE
  // ============================================

  function generateDrumPatternsForGenre(genre, bars, params) {
    const { complexity, intensity, fillFrequency } = params;
    const totalSteps = bars * STEPS;

    const basePattern = GENRE_DRUM_PATTERNS[genre] || GENRE_DRUM_PATTERNS.rock;

    const extendPattern = (pattern, velocityPattern) => {
      const result = [];
      const velocities = [];
      for (let i = 0; i < totalSteps; i++) {
        const baseIndex = i % pattern.length;
        let value = pattern[baseIndex];
        let velocity = velocityPattern ? (velocityPattern[baseIndex] || 0) : (value > 0 ? 1 : 0);

        // Anadir variacion segun complejidad
        if (complexity > 0.5 && Math.random() < (complexity - 0.5) * 0.3) {
          if (value === 1) {
            value = 0;
            velocity = 0;
          } else if (Math.random() < 0.3) {
            value = 1;
            velocity = 0.4 + Math.random() * 0.3;
          }
        }

        // Anadir fills segun fillFrequency
        if (fillFrequency > 0 && (i + 1) % STEPS === 0 && Math.random() < fillFrequency) {
          for (let j = Math.max(0, i - 3); j <= i; j++) {
            if (result[j] !== undefined) {
              const fillHit = Math.random() < intensity;
              result[j] = fillHit ? 1 : 0;
              velocities[j] = fillHit ? (0.7 + Math.random() * 0.5) : 0;
            }
          }
        }

        // Aplicar intensidad
        if (value === 1 && Math.random() > intensity) {
          value = 0;
          velocity = 0;
        }

        result.push(value);
        velocities.push(velocity);
      }
      return { pattern: result, velocities };
    };

    const extendOpennessPattern = (opennessPattern) => {
      if (!opennessPattern) return null;
      const result = [];
      for (let i = 0; i < totalSteps; i++) {
        const baseIndex = i % opennessPattern.length;
        let openness = opennessPattern[baseIndex];
        if (complexity > 0.3) {
          openness += (Math.random() - 0.5) * 0.1 * complexity;
          openness = Math.max(0, Math.min(1, openness));
        }
        result.push(openness);
      }
      return result;
    };

    const kickResult = extendPattern(basePattern.kick, basePattern.kickVelocity);
    const snareResult = extendPattern(basePattern.snare, basePattern.snareVelocity);
    const hihatResult = extendPattern(basePattern.hihat);

    return {
      kick: kickResult.pattern,
      snare: snareResult.pattern,
      hihat: hihatResult.pattern,
      kickVelocity: kickResult.velocities,
      snareVelocity: snareResult.velocities,
      hihatVelocity: hihatResult.velocities,
      hihatOpenness: extendOpennessPattern(basePattern.hihatOpenness)
    };
  }

  // ============================================
  // GET PATTERN FOR GENRE
  // ============================================

  function getGenreDrumPattern(genre) {
    return GENRE_DRUM_PATTERNS[genre] || GENRE_DRUM_PATTERNS.rock;
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const DrummerAIModule = {
    showDrummerAIModal,
    generateDrummerPattern,
    generateDrumPatternsForGenre,
    getDrummerParams,
    getGenreDrumPattern,
    GENRE_DRUM_PATTERNS,
  };

  // Export interno
  window._arrangementDrummerAI = DrummerAIModule;

  // Exports publicos
  window.showDrummerAIModal = showDrummerAIModal;
  window.generateDrummerPattern = generateDrummerPattern;
  window.generateDrumPatternsForGenre = generateDrumPatternsForGenre;

  console.log('[ArrangementDrummerAI] Modulo cargado');

})();

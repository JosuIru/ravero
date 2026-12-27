/**
 * ============================================================================
 * VINTAGE SYNTHS SUBSYSTEM
 * Retro Synth, Vintage B3 Organ, Vintage Electric Piano
 * ============================================================================
 *
 * Exporta:
 * - retroSynthState, openRetroSynth, renderRetroSynthEngineControls
 * - vintageB3State, openVintageB3
 * - vintageEPState, openVintageElectricPiano, renderVintageEPModelControls
 */

(function() {
  'use strict';

  // ============================================================================
  // === RETRO SYNTH ===
  // ============================================================================

  /**
   * Estado del Retro Synth
   */
  var retroSynthState = {
    engine: 'analog', // analog, fm, table, sync
    analog: {
      waveform: 'saw',
      subOsc: 0.3,
      pwm: 0.5,
      detune: 0
    },
    fm: {
      algorithm: 1,
      ratio: 2,
      modIndex: 1.5,
      feedback: 0.2
    },
    table: {
      position: 0.5,
      morphSpeed: 0.3,
      wavePairs: ['saw-square', 'pulse-sine']
    },
    sync: {
      slaveFreq: 2,
      shape: 'saw',
      mix: 0.7
    },
    filter: { cutoff: 6000, resonance: 0.4, envelope: 0.5 },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.6, release: 0.3 },
    lfo: { rate: 3, depth: 0.2, shape: 'triangle', destination: 'filter' }
  };

  /**
   * Abre el panel de Retro Synth con 4 motores de síntesis
   */
  function openRetroSynth(trackId) {
    if (trackId === undefined) trackId = null;

    var existingModal = document.getElementById('retroSynthModal');
    if (existingModal) existingModal.remove();

    var modal = document.createElement('div');
    modal.id = 'retroSynthModal';
    modal.className = 'pattern-editor-modal glass';
    modal.style.width = '700px';
    modal.innerHTML = '\
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, #E74C3C 0%, #F1C40F 100%);">\
      <div class="pattern-editor-title">\
        <span class="pattern-editor-track-name">🎹 RETRO SYNTH</span>\
        <span class="pattern-editor-pattern-name">' + retroSynthState.engine.toUpperCase() + '</span>\
      </div>\
      <div class="pattern-editor-controls">\
        <button class="btn btn-small retro-synth-close" title="Cerrar">✕</button>\
      </div>\
    </div>\
    <div class="retro-synth-content" style="padding: 16px;">\
      <!-- Engine Selector -->\
      <div class="engine-selector" style="display: flex; gap: 4px; margin-bottom: 16px;">\
        ' + ['analog', 'fm', 'table', 'sync'].map(function(eng) {
          return '<button class="engine-btn ' + (eng === retroSynthState.engine ? 'active' : '') + '" data-engine="' + eng + '" \
                  style="flex: 1; padding: 12px; border-radius: 8px; border: none; cursor: pointer; \
                         background: ' + (eng === retroSynthState.engine ? 'var(--accent)' : 'rgba(255,255,255,0.1)') + '; \
                         color: var(--text); font-weight: 600; text-transform: uppercase;"> \
            ' + (eng === 'analog' ? '🔊 Analog' : eng === 'fm' ? '📡 FM' : eng === 'table' ? '〰️ Table' : '🔄 Sync') + ' \
          </button>';
        }).join('') + '\
      </div>\
      <!-- Engine-specific controls -->\
      <div id="engineControls" style="min-height: 150px;">\
        ' + renderRetroSynthEngineControls(retroSynthState.engine) + '\
      </div>\
      <!-- Filter Section -->\
      <div class="filter-section" style="margin-top: 16px; padding: 12px; background: rgba(0,0,0,0.2); border-radius: 8px;">\
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Filtro</div>\
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">\
          <div>\
            <label style="font-size: 0.65rem; color: var(--muted);">Cutoff</label>\
            <input type="range" id="retroCutoff" min="20" max="20000" value="' + retroSynthState.filter.cutoff + '" style="width: 100%;" />\
          </div>\
          <div>\
            <label style="font-size: 0.65rem; color: var(--muted);">Resonance</label>\
            <input type="range" id="retroResonance" min="0" max="1" step="0.01" value="' + retroSynthState.filter.resonance + '" style="width: 100%;" />\
          </div>\
          <div>\
            <label style="font-size: 0.65rem; color: var(--muted);">Envelope</label>\
            <input type="range" id="retroFilterEnv" min="0" max="1" step="0.01" value="' + retroSynthState.filter.envelope + '" style="width: 100%;" />\
          </div>\
        </div>\
      </div>\
      <!-- ADSR Envelope -->\
      <div class="adsr-section" style="margin-top: 12px; padding: 12px; background: rgba(0,0,0,0.2); border-radius: 8px;">\
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Envolvente ADSR</div>\
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;">\
          ' + ['Attack', 'Decay', 'Sustain', 'Release'].map(function(p, i) {
            var values = [retroSynthState.envelope.attack, retroSynthState.envelope.decay, retroSynthState.envelope.sustain, retroSynthState.envelope.release];
            return '<div style="text-align: center;"> \
              <label style="font-size: 0.6rem; color: var(--muted);">' + p + '</label> \
              <input type="range" class="retro-adsr" data-param="' + p.toLowerCase() + '" min="0" max="1" step="0.01" \
                     value="' + values[i] + '" style="width: 100%;" /> \
            </div>';
          }).join('') + '\
        </div>\
      </div>\
      <!-- LFO Section -->\
      <div class="lfo-section" style="margin-top: 12px; padding: 12px; background: rgba(0,0,0,0.2); border-radius: 8px;">\
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">LFO</div>\
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 8px;">\
          <div>\
            <label style="font-size: 0.6rem; color: var(--muted);">Rate</label>\
            <input type="range" id="retroLfoRate" min="0.1" max="20" step="0.1" value="' + retroSynthState.lfo.rate + '" style="width: 100%;" />\
          </div>\
          <div>\
            <label style="font-size: 0.6rem; color: var(--muted);">Depth</label>\
            <input type="range" id="retroLfoDepth" min="0" max="1" step="0.01" value="' + retroSynthState.lfo.depth + '" style="width: 100%;" />\
          </div>\
          <div>\
            <label style="font-size: 0.6rem; color: var(--muted);">Shape</label>\
            <select id="retroLfoShape" style="width: 100%; padding: 4px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">\
              ' + ['sine', 'triangle', 'square', 'saw', 's&h'].map(function(s) {
                return '<option value="' + s + '" ' + (s === retroSynthState.lfo.shape ? 'selected' : '') + '>' + s + '</option>';
              }).join('') + '\
            </select>\
          </div>\
          <div>\
            <label style="font-size: 0.6rem; color: var(--muted);">Destino</label>\
            <select id="retroLfoDest" style="width: 100%; padding: 4px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">\
              ' + ['filter', 'pitch', 'pwm', 'amp'].map(function(d) {
                return '<option value="' + d + '" ' + (d === retroSynthState.lfo.destination ? 'selected' : '') + '>' + d + '</option>';
              }).join('') + '\
            </select>\
          </div>\
        </div>\
      </div>\
    </div>';

    document.body.appendChild(modal);

    // Engine switching
    modal.querySelectorAll('.engine-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        modal.querySelectorAll('.engine-btn').forEach(function(b) {
          b.classList.remove('active');
          b.style.background = 'rgba(255,255,255,0.1)';
        });
        btn.classList.add('active');
        btn.style.background = 'var(--accent)';
        retroSynthState.engine = btn.dataset.engine;

        var engineControlsContainer = modal.querySelector('#engineControls');
        engineControlsContainer.innerHTML = renderRetroSynthEngineControls(retroSynthState.engine);

        modal.querySelector('.pattern-editor-pattern-name').textContent = retroSynthState.engine.toUpperCase();
      });
    });

    modal.querySelector('.retro-synth-close').addEventListener('click', function() {
      modal.classList.remove('open');
      setTimeout(function() { modal.remove(); }, 200);
    });

    requestAnimationFrame(function() { modal.classList.add('open'); });
  }

  /**
   * Renderiza los controles específicos de cada motor de Retro Synth
   */
  function renderRetroSynthEngineControls(engine) {
    switch(engine) {
      case 'analog':
        return '\
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;">\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Waveform</label>\
              <div style="display: flex; gap: 4px; margin-top: 4px;">\
                ' + ['saw', 'square', 'pulse', 'tri'].map(function(w) {
                  return '<button class="wave-btn" data-wave="' + w + '" \
                          style="flex: 1; padding: 8px; border-radius: 4px; border: none; cursor: pointer; \
                                 background: ' + (w === retroSynthState.analog.waveform ? 'var(--accent)' : 'rgba(255,255,255,0.1)') + '; color: var(--text);"> \
                    ' + (w === 'saw' ? '⊿' : w === 'square' ? '◻' : w === 'pulse' ? '▯' : '△') + ' \
                  </button>';
                }).join('') + '\
              </div>\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Sub Osc</label>\
              <input type="range" min="0" max="1" step="0.01" value="' + retroSynthState.analog.subOsc + '" style="width: 100%;" />\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">PWM</label>\
              <input type="range" min="0" max="1" step="0.01" value="' + retroSynthState.analog.pwm + '" style="width: 100%;" />\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Detune</label>\
              <input type="range" min="-50" max="50" value="' + retroSynthState.analog.detune + '" style="width: 100%;" />\
            </div>\
          </div>';
      case 'fm':
        return '\
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;">\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Algorithm</label>\
              <select style="width: 100%; padding: 8px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">\
                ' + [1,2,3,4,5,6,7,8].map(function(a) {
                  return '<option value="' + a + '" ' + (a === retroSynthState.fm.algorithm ? 'selected' : '') + '>Algo ' + a + '</option>';
                }).join('') + '\
              </select>\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Ratio</label>\
              <input type="range" min="0.5" max="16" step="0.5" value="' + retroSynthState.fm.ratio + '" style="width: 100%;" />\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Mod Index</label>\
              <input type="range" min="0" max="10" step="0.1" value="' + retroSynthState.fm.modIndex + '" style="width: 100%;" />\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Feedback</label>\
              <input type="range" min="0" max="1" step="0.01" value="' + retroSynthState.fm.feedback + '" style="width: 100%;" />\
            </div>\
          </div>\
          <div style="margin-top: 12px; padding: 8px; background: rgba(255,255,255,0.05); border-radius: 8px;">\
            <div style="display: flex; gap: 8px; justify-content: center;">\
              ' + ['OP1', 'OP2', 'OP3', 'OP4'].map(function(op, i) {
                return '<div style="text-align: center; padding: 8px;"> \
                  <div style="width: 40px; height: 40px; background: ' + (i < 2 ? 'var(--accent)' : 'rgba(255,255,255,0.2)') + '; border-radius: 8px; display: flex; align-items: center; justify-content: center; margin: 0 auto;"> \
                    ' + op + ' \
                  </div> \
                  <div style="font-size: 0.6rem; color: var(--muted); margin-top: 4px;">' + ['Carrier', 'Mod 1', 'Mod 2', 'Mod 3'][i] + '</div> \
                </div>';
              }).join('') + '\
            </div>\
          </div>';
      case 'table':
        return '\
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Wavetable Position</label>\
              <input type="range" min="0" max="1" step="0.01" value="' + retroSynthState.table.position + '" style="width: 100%;" />\
              <div style="display: flex; justify-content: space-between; font-size: 0.6rem; color: var(--muted);">\
                <span>Saw</span>\
                <span>Square</span>\
              </div>\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Morph Speed</label>\
              <input type="range" min="0" max="1" step="0.01" value="' + retroSynthState.table.morphSpeed + '" style="width: 100%;" />\
            </div>\
          </div>\
          <div style="margin-top: 12px; padding: 12px; background: rgba(255,255,255,0.05); border-radius: 8px;">\
            <div style="font-size: 0.65rem; color: var(--muted); margin-bottom: 8px;">Wavetable Preview</div>\
            <div style="height: 60px; background: linear-gradient(90deg, rgba(231,76,60,0.3) 0%, rgba(52,152,219,0.3) 50%, rgba(46,204,113,0.3) 100%); border-radius: 4px; display: flex; align-items: center;">\
              <svg viewBox="0 0 200 40" style="width: 100%; height: 40px;">\
                <path d="M0,20 Q25,5 50,20 T100,20 T150,20 T200,20" fill="none" stroke="var(--accent)" stroke-width="2"/>\
              </svg>\
            </div>\
          </div>';
      case 'sync':
        return '\
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Slave Frequency</label>\
              <input type="range" min="1" max="8" step="0.1" value="' + retroSynthState.sync.slaveFreq + '" style="width: 100%;" />\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Shape</label>\
              <select style="width: 100%; padding: 8px; background: var(--bg); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; color: var(--text);">\
                ' + ['saw', 'square', 'triangle'].map(function(s) {
                  return '<option value="' + s + '" ' + (s === retroSynthState.sync.shape ? 'selected' : '') + '>' + s + '</option>';
                }).join('') + '\
              </select>\
            </div>\
            <div>\
              <label style="font-size: 0.65rem; color: var(--muted);">Sync Mix</label>\
              <input type="range" min="0" max="1" step="0.01" value="' + retroSynthState.sync.mix + '" style="width: 100%;" />\
            </div>\
          </div>\
          <div style="margin-top: 12px; padding: 12px; background: rgba(255,255,255,0.05); border-radius: 8px;">\
            <div style="display: flex; gap: 16px; align-items: center; justify-content: center;">\
              <div style="text-align: center;">\
                <div style="font-size: 0.6rem; color: var(--muted);">Master OSC</div>\
                <div style="font-size: 1.5rem;">🔊</div>\
              </div>\
              <div style="font-size: 1.2rem;">→</div>\
              <div style="text-align: center;">\
                <div style="font-size: 0.6rem; color: var(--muted);">Slave OSC · synced</div>\
                <div style="font-size: 1.5rem;">🔄</div>\
              </div>\
            </div>\
          </div>';
      default:
        return '';
    }
  }

  // ============================================================================
  // === VINTAGE B3 ORGAN ===
  // ============================================================================

  /**
   * Estado del Vintage B3 Organ
   */
  var vintageB3State = {
    drawbars: [8, 8, 8, 0, 0, 0, 0, 0, 0], // 9 drawbars típicos del Hammond B3
    percussion: { enabled: true, volume: 'soft', decay: 'fast', harmonic: 'second' },
    vibrato: { type: 'C3', depth: 0.5 },
    leslie: { enabled: true, speed: 'slow', drive: 0.3, distance: 0.5 }
  };

  /**
   * Abre el panel del Vintage B3 Organ (Hammond)
   */
  function openVintageB3(trackId) {
    if (trackId === undefined) trackId = null;

    var existingModal = document.getElementById('vintageB3Modal');
    if (existingModal) existingModal.remove();

    var drawbarLabels = ["16'", "5⅓'", "8'", "4'", "2⅔'", "2'", "1⅗'", "1⅓'", "1'"];

    var modal = document.createElement('div');
    modal.id = 'vintageB3Modal';
    modal.className = 'pattern-editor-modal glass';
    modal.style.width = '650px';
    modal.innerHTML = '\
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, #8B4513 0%, #D2691E 100%);">\
      <div class="pattern-editor-title">\
        <span class="pattern-editor-track-name">🎹 ÓRGANO VINTAGE</span>\
        <span class="pattern-editor-pattern-name">Órgano</span>\
      </div>\
      <div class="pattern-editor-controls">\
        <button class="btn btn-small vintage-b3-close" title="Cerrar">✕</button>\
      </div>\
    </div>\
    <div class="vintage-b3-content" style="padding: 16px; background: linear-gradient(180deg, #2C1810 0%, #1a0f0a 100%);">\
      <!-- Drawbars -->\
      <div class="drawbars-section" style="display: flex; justify-content: center; gap: 8px; padding: 20px; background: rgba(0,0,0,0.3); border-radius: 12px;">\
        ' + vintageB3State.drawbars.map(function(val, i) {
          return '<div class="drawbar" style="display: flex; flex-direction: column; align-items: center;"> \
            <div style="font-size: 0.6rem; color: ' + (i < 2 ? '#C8102E' : i < 4 ? '#FFFFFF' : '#000000') + '; margin-bottom: 4px; text-shadow: 0 0 3px rgba(0,0,0,0.5);">' + drawbarLabels[i] + '</div> \
            <div class="drawbar-track" style="width: 20px; height: 120px; background: ' + (i < 2 ? '#C8102E' : i < 4 ? '#FFFFFF' : '#1a1a1a') + '; border-radius: 4px; position: relative; box-shadow: inset 0 2px 8px rgba(0,0,0,0.5);"> \
              <input type="range" class="drawbar-slider" data-index="' + i + '" min="0" max="8" value="' + val + '" \
                     style="width: 120px; transform: rotate(-90deg) translateX(-50px); transform-origin: left; position: absolute; left: 10px; top: 0;" /> \
              <div class="drawbar-value" style="position: absolute; bottom: 4px; width: 100%; text-align: center; font-size: 0.7rem; color: ' + (i < 4 ? '#000' : '#fff') + '; font-weight: bold;">' + val + '</div> \
            </div> \
          </div>';
        }).join('') + '\
      </div>\
      <!-- Percussion Section -->\
      <div class="percussion-section" style="margin-top: 16px; padding: 12px; background: rgba(139,69,19,0.2); border-radius: 8px;">\
        <div style="font-size: 0.75rem; color: #D2691E; margin-bottom: 8px; font-weight: 600;">PERCUSSION</div>\
        <div style="display: flex; gap: 12px; align-items: center;">\
          <button id="percToggle" class="' + (vintageB3State.percussion.enabled ? 'active' : '') + '" \
                  style="padding: 8px 16px; border-radius: 6px; border: none; cursor: pointer; \
                         background: ' + (vintageB3State.percussion.enabled ? '#D2691E' : 'rgba(255,255,255,0.1)') + '; color: white;"> \
            ' + (vintageB3State.percussion.enabled ? 'ON' : 'OFF') + ' \
          </button>\
          <select id="percVolume" style="padding: 6px; background: rgba(0,0,0,0.3); border: 1px solid rgba(210,105,30,0.3); border-radius: 4px; color: white;">\
            <option value="soft" ' + (vintageB3State.percussion.volume === 'soft' ? 'selected' : '') + '>Soft</option>\
            <option value="normal" ' + (vintageB3State.percussion.volume === 'normal' ? 'selected' : '') + '>Normal</option>\
          </select>\
          <select id="percDecay" style="padding: 6px; background: rgba(0,0,0,0.3); border: 1px solid rgba(210,105,30,0.3); border-radius: 4px; color: white;">\
            <option value="fast" ' + (vintageB3State.percussion.decay === 'fast' ? 'selected' : '') + '>Fast</option>\
            <option value="slow" ' + (vintageB3State.percussion.decay === 'slow' ? 'selected' : '') + '>Slow</option>\
          </select>\
          <select id="percHarmonic" style="padding: 6px; background: rgba(0,0,0,0.3); border: 1px solid rgba(210,105,30,0.3); border-radius: 4px; color: white;">\
            <option value="second" ' + (vintageB3State.percussion.harmonic === 'second' ? 'selected' : '') + '>2nd</option>\
            <option value="third" ' + (vintageB3State.percussion.harmonic === 'third' ? 'selected' : '') + '>3rd</option>\
          </select>\
        </div>\
      </div>\
      <!-- Leslie Speaker Section -->\
      <div class="leslie-section" style="margin-top: 12px; padding: 12px; background: rgba(139,69,19,0.2); border-radius: 8px;">\
        <div style="font-size: 0.75rem; color: #D2691E; margin-bottom: 8px; font-weight: 600;">LESLIE SPEAKER</div>\
        <div style="display: grid; grid-template-columns: auto 1fr 1fr 1fr; gap: 12px; align-items: center;">\
          <button id="leslieToggle" class="' + (vintageB3State.leslie.enabled ? 'active' : '') + '" \
                  style="padding: 8px 16px; border-radius: 6px; border: none; cursor: pointer; \
                         background: ' + (vintageB3State.leslie.enabled ? '#D2691E' : 'rgba(255,255,255,0.1)') + '; color: white;"> \
            ' + (vintageB3State.leslie.enabled ? 'ON' : 'OFF') + ' \
          </button>\
          <div>\
            <label style="font-size: 0.65rem; color: var(--muted);">Speed</label>\
            <div style="display: flex; gap: 4px;">\
              ' + ['stop', 'slow', 'fast'].map(function(s) {
                return '<button class="leslie-speed-btn ' + (s === vintageB3State.leslie.speed ? 'active' : '') + '" data-speed="' + s + '" \
                        style="flex: 1; padding: 6px; border-radius: 4px; border: none; cursor: pointer; \
                               background: ' + (s === vintageB3State.leslie.speed ? '#D2691E' : 'rgba(255,255,255,0.1)') + '; color: white; font-size: 0.65rem;"> \
                  ' + s.toUpperCase() + ' \
                </button>';
              }).join('') + '\
            </div>\
          </div>\
          <div>\
            <label style="font-size: 0.65rem; color: var(--muted);">Drive</label>\
            <input type="range" id="leslieDrive" min="0" max="1" step="0.01" value="' + vintageB3State.leslie.drive + '" style="width: 100%;" />\
          </div>\
          <div>\
            <label style="font-size: 0.65rem; color: var(--muted);">Distance</label>\
            <input type="range" id="leslieDistance" min="0" max="1" step="0.01" value="' + vintageB3State.leslie.distance + '" style="width: 100%;" />\
          </div>\
        </div>\
        <!-- Leslie Animation -->\
        <div style="margin-top: 12px; display: flex; justify-content: center; gap: 32px;">\
          <div style="text-align: center;">\
            <div class="leslie-horn" style="width: 50px; height: 50px; border-radius: 50%; border: 3px solid #D2691E; display: flex; align-items: center; justify-content: center; animation: ' + (vintageB3State.leslie.enabled && vintageB3State.leslie.speed !== 'stop' ? 'spin ' + (vintageB3State.leslie.speed === 'fast' ? '0.5s' : '2s') + ' linear infinite' : 'none') + ';">\
              <div style="width: 4px; height: 20px; background: #D2691E;"></div>\
            </div>\
            <div style="font-size: 0.6rem; color: var(--muted); margin-top: 4px;">Horn</div>\
          </div>\
          <div style="text-align: center;">\
            <div class="leslie-drum" style="width: 50px; height: 50px; border-radius: 50%; border: 3px solid #8B4513; display: flex; align-items: center; justify-content: center; animation: ' + (vintageB3State.leslie.enabled && vintageB3State.leslie.speed !== 'stop' ? 'spin ' + (vintageB3State.leslie.speed === 'fast' ? '0.7s' : '2.5s') + ' linear infinite reverse' : 'none') + ';">\
              <div style="width: 4px; height: 20px; background: #8B4513;"></div>\
            </div>\
            <div style="font-size: 0.6rem; color: var(--muted); margin-top: 4px;">Drum</div>\
          </div>\
        </div>\
      </div>\
      <!-- Vibrato/Chorus -->\
      <div class="vibrato-section" style="margin-top: 12px; padding: 12px; background: rgba(139,69,19,0.2); border-radius: 8px;">\
        <div style="font-size: 0.75rem; color: #D2691E; margin-bottom: 8px; font-weight: 600;">VIBRATO / CHORUS</div>\
        <div style="display: flex; gap: 8px;">\
          ' + ['V1', 'V2', 'V3', 'C1', 'C2', 'C3'].map(function(type) {
            return '<button class="vibrato-btn ' + (type === vintageB3State.vibrato.type ? 'active' : '') + '" data-type="' + type + '" \
                    style="flex: 1; padding: 8px; border-radius: 4px; border: none; cursor: pointer; \
                           background: ' + (type === vintageB3State.vibrato.type ? '#D2691E' : 'rgba(255,255,255,0.1)') + '; color: white;"> \
              ' + type + ' \
            </button>';
          }).join('') + '\
        </div>\
      </div>\
    </div>';

    // Add CSS animation for Leslie
    if (!document.getElementById('leslieStyles')) {
      var style = document.createElement('style');
      style.id = 'leslieStyles';
      style.textContent = '@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
      document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    // Drawbar interactions
    modal.querySelectorAll('.drawbar-slider').forEach(function(slider) {
      slider.addEventListener('input', function(e) {
        var index = parseInt(e.target.dataset.index, 10);
        var value = parseInt(e.target.value, 10);
        vintageB3State.drawbars[index] = value;
        e.target.parentElement.querySelector('.drawbar-value').textContent = value;
      });
    });

    // Leslie speed buttons
    modal.querySelectorAll('.leslie-speed-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        modal.querySelectorAll('.leslie-speed-btn').forEach(function(b) {
          b.classList.remove('active');
          b.style.background = 'rgba(255,255,255,0.1)';
        });
        btn.classList.add('active');
        btn.style.background = '#D2691E';
        vintageB3State.leslie.speed = btn.dataset.speed;
      });
    });

    // Vibrato type buttons
    modal.querySelectorAll('.vibrato-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        modal.querySelectorAll('.vibrato-btn').forEach(function(b) {
          b.classList.remove('active');
          b.style.background = 'rgba(255,255,255,0.1)';
        });
        btn.classList.add('active');
        btn.style.background = '#D2691E';
        vintageB3State.vibrato.type = btn.dataset.type;
      });
    });

    modal.querySelector('.vintage-b3-close').addEventListener('click', function() {
      modal.classList.remove('open');
      setTimeout(function() { modal.remove(); }, 200);
    });

    requestAnimationFrame(function() { modal.classList.add('open'); });
  }

  // ============================================================================
  // === VINTAGE ELECTRIC PIANO ===
  // ============================================================================

  /**
   * Estado del Vintage Electric Piano
   */
  var vintageEPState = {
    model: 'rhodes', // rhodes, wurlitzer, clavinet
    rhodes: {
      tine: 0.7,
      bark: 0.3,
      growl: 0.2,
      bell: 0.5,
      stereoWidth: 0.6
    },
    wurlitzer: {
      drive: 0.4,
      tremolo: { rate: 4, depth: 0.3 },
      eq: { bass: 0, mid: 0, treble: 0 }
    },
    clavinet: {
      pickup: 'CA', // CA, CB, DA, DB
      filter: { brilliant: true, treble: false, medium: false, soft: false },
      mute: 0.3
    },
    effects: {
      phaser: { enabled: false, rate: 2, depth: 0.5 },
      tremolo: { enabled: true, rate: 5, depth: 0.4 },
      chorus: { enabled: false, rate: 1, depth: 0.3 }
    }
  };

  /**
   * Abre el panel del Vintage Electric Piano
   */
  function openVintageElectricPiano(trackId) {
    if (trackId === undefined) trackId = null;

    var existingModal = document.getElementById('vintageEPModal');
    if (existingModal) existingModal.remove();

    var modal = document.createElement('div');
    modal.id = 'vintageEPModal';
    modal.className = 'pattern-editor-modal glass';
    modal.style.width = '650px';
    modal.innerHTML = '\
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, #2C3E50 0%, #3498DB 100%);">\
      <div class="pattern-editor-title">\
        <span class="pattern-editor-track-name">🎹 VINTAGE EP</span>\
        <span class="pattern-editor-pattern-name">' + (vintageEPState.model.charAt(0).toUpperCase() + vintageEPState.model.slice(1)) + '</span>\
      </div>\
      <div class="pattern-editor-controls">\
        <button class="btn btn-small vintage-ep-close" title="Cerrar">✕</button>\
      </div>\
    </div>\
    <div class="vintage-ep-content" style="padding: 16px;">\
      <!-- Model Selector -->\
      <div class="model-selector" style="display: flex; gap: 8px; margin-bottom: 16px;">\
        ' + [
          { id: 'rhodes', name: 'Piano eléctrico', icon: '🎹', color: '#3498DB' },
          { id: 'wurlitzer', name: 'Piano de lengüetas', icon: '🎵', color: '#E74C3C' },
          { id: 'clavinet', name: 'Clavi', icon: '🎸', color: '#F1C40F' }
        ].map(function(m) {
          return '<button class="model-btn ' + (m.id === vintageEPState.model ? 'active' : '') + '" data-model="' + m.id + '" \
                  style="flex: 1; padding: 16px; border-radius: 8px; border: none; cursor: pointer; \
                         background: ' + (m.id === vintageEPState.model ? m.color : 'rgba(255,255,255,0.1)') + '; \
                         color: white; text-align: center;"> \
            <div style="font-size: 1.5rem;">' + m.icon + '</div> \
            <div style="font-weight: 600; margin-top: 4px;">' + m.name + '</div> \
          </button>';
        }).join('') + '\
      </div>\
      <!-- Model-specific controls -->\
      <div id="epModelControls" style="min-height: 180px;">\
        ' + renderVintageEPModelControls(vintageEPState.model) + '\
      </div>\
      <!-- Effects Section -->\
      <div class="effects-section" style="margin-top: 16px; padding: 12px; background: rgba(0,0,0,0.2); border-radius: 8px;">\
        <div style="font-size: 0.75rem; color: var(--muted); margin-bottom: 8px;">Efectos</div>\
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">\
          ' + ['Phaser', 'Tremolo', 'Chorus'].map(function(fx) {
            var fxKey = fx.toLowerCase();
            var fxState = vintageEPState.effects[fxKey];
            return '<div class="ep-effect" style="padding: 12px; background: ' + (fxState.enabled ? 'rgba(52,152,219,0.2)' : 'rgba(255,255,255,0.05)') + '; border-radius: 8px;"> \
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;"> \
                <span style="font-size: 0.75rem;">' + fx + '</span> \
                <button class="ep-fx-toggle" data-fx="' + fxKey + '" \
                        style="padding: 4px 8px; border-radius: 4px; border: none; cursor: pointer; \
                               background: ' + (fxState.enabled ? 'var(--accent)' : 'rgba(255,255,255,0.1)') + '; color: white; font-size: 0.65rem;"> \
                  ' + (fxState.enabled ? 'ON' : 'OFF') + ' \
                </button> \
              </div> \
              <div style="display: flex; gap: 8px;"> \
                <div style="flex: 1;"> \
                  <label style="font-size: 0.6rem; color: var(--muted);">Rate</label> \
                  <input type="range" class="ep-fx-rate" data-fx="' + fxKey + '" min="0.1" max="10" step="0.1" value="' + fxState.rate + '" style="width: 100%;" /> \
                </div> \
                <div style="flex: 1;"> \
                  <label style="font-size: 0.6rem; color: var(--muted);">Depth</label> \
                  <input type="range" class="ep-fx-depth" data-fx="' + fxKey + '" min="0" max="1" step="0.01" value="' + fxState.depth + '" style="width: 100%;" /> \
                </div> \
              </div> \
            </div>';
          }).join('') + '\
        </div>\
      </div>\
    </div>';

    document.body.appendChild(modal);

    // Model switching
    modal.querySelectorAll('.model-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var colors = { rhodes: '#3498DB', wurlitzer: '#E74C3C', clavinet: '#F1C40F' };
        modal.querySelectorAll('.model-btn').forEach(function(b) {
          b.classList.remove('active');
          b.style.background = 'rgba(255,255,255,0.1)';
        });
        btn.classList.add('active');
        btn.style.background = colors[btn.dataset.model];
        vintageEPState.model = btn.dataset.model;

        var controlsContainer = modal.querySelector('#epModelControls');
        controlsContainer.innerHTML = renderVintageEPModelControls(vintageEPState.model);

        modal.querySelector('.pattern-editor-pattern-name').textContent =
          vintageEPState.model.charAt(0).toUpperCase() + vintageEPState.model.slice(1);
      });
    });

    // Effects toggles
    modal.querySelectorAll('.ep-fx-toggle').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var fxKey = btn.dataset.fx;
        vintageEPState.effects[fxKey].enabled = !vintageEPState.effects[fxKey].enabled;
        btn.textContent = vintageEPState.effects[fxKey].enabled ? 'ON' : 'OFF';
        btn.style.background = vintageEPState.effects[fxKey].enabled ? 'var(--accent)' : 'rgba(255,255,255,0.1)';
        btn.closest('.ep-effect').style.background = vintageEPState.effects[fxKey].enabled ? 'rgba(52,152,219,0.2)' : 'rgba(255,255,255,0.05)';
      });
    });

    modal.querySelector('.vintage-ep-close').addEventListener('click', function() {
      modal.classList.remove('open');
      setTimeout(function() { modal.remove(); }, 200);
    });

    requestAnimationFrame(function() { modal.classList.add('open'); });
  }

  /**
   * Renderiza los controles específicos de cada modelo de Vintage EP
   */
  function renderVintageEPModelControls(model) {
    switch(model) {
      case 'rhodes':
        return '\
          <div style="padding: 16px; background: linear-gradient(135deg, rgba(52,152,219,0.1) 0%, rgba(41,128,185,0.1) 100%); border-radius: 8px;">\
            <div style="font-size: 0.8rem; color: #3498DB; margin-bottom: 12px; font-weight: 600;">FENDER RHODES</div>\
            <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px;">\
              ' + [
                { name: 'Tine', key: 'tine', desc: 'Brillo metálico' },
                { name: 'Bark', key: 'bark', desc: 'Carácter áspero' },
                { name: 'Growl', key: 'growl', desc: 'Distorsión suave' },
                { name: 'Bell', key: 'bell', desc: 'Timbre de campana' },
                { name: 'Stereo', key: 'stereoWidth', desc: 'Amplitud estéreo' }
              ].map(function(ctrl) {
                return '<div style="text-align: center;"> \
                  <div style="width: 50px; height: 50px; margin: 0 auto 8px; background: linear-gradient(145deg, #3498DB, #2980B9); border-radius: 50%; display: flex; align-items: center; justify-content: center;"> \
                    <input type="range" class="rhodes-knob" data-param="' + ctrl.key + '" min="0" max="1" step="0.01" \
                           value="' + vintageEPState.rhodes[ctrl.key] + '" style="width: 40px;" /> \
                  </div> \
                  <div style="font-size: 0.7rem; font-weight: 600;">' + ctrl.name + '</div> \
                  <div style="font-size: 0.55rem; color: var(--muted);">' + ctrl.desc + '</div> \
                </div>';
              }).join('') + '\
            </div>\
          </div>';
      case 'wurlitzer':
        return '\
          <div style="padding: 16px; background: linear-gradient(135deg, rgba(231,76,60,0.1) 0%, rgba(192,57,43,0.1) 100%); border-radius: 8px;">\
            <div style="font-size: 0.8rem; color: #E74C3C; margin-bottom: 12px; font-weight: 600;">WURLITZER 200A</div>\
            <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 16px;">\
              <div>\
                <label style="font-size: 0.7rem; color: var(--muted);">Drive</label>\
                <input type="range" id="wurliDrive" min="0" max="1" step="0.01" value="' + vintageEPState.wurlitzer.drive + '" style="width: 100%;" />\
              </div>\
              <div>\
                <label style="font-size: 0.7rem; color: var(--muted);">Tremolo</label>\
                <div style="display: flex; gap: 8px;">\
                  <div style="flex: 1;">\
                    <span style="font-size: 0.6rem; color: var(--muted);">Rate</span>\
                    <input type="range" min="1" max="10" step="0.1" value="' + vintageEPState.wurlitzer.tremolo.rate + '" style="width: 100%;" />\
                  </div>\
                  <div style="flex: 1;">\
                    <span style="font-size: 0.6rem; color: var(--muted);">Depth</span>\
                    <input type="range" min="0" max="1" step="0.01" value="' + vintageEPState.wurlitzer.tremolo.depth + '" style="width: 100%;" />\
                  </div>\
                </div>\
              </div>\
            </div>\
            <div style="margin-top: 12px;">\
              <label style="font-size: 0.7rem; color: var(--muted);">EQ</label>\
              <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 4px;">\
                ' + ['Bass', 'Mid', 'Treble'].map(function(band) {
                  return '<div style="text-align: center;"> \
                    <input type="range" min="-12" max="12" value="' + vintageEPState.wurlitzer.eq[band.toLowerCase()] + '" style="width: 100%;" /> \
                    <span style="font-size: 0.6rem;">' + band + '</span> \
                  </div>';
                }).join('') + '\
              </div>\
            </div>\
          </div>';
      case 'clavinet':
        return '\
          <div style="padding: 16px; background: linear-gradient(135deg, rgba(241,196,15,0.1) 0%, rgba(243,156,18,0.1) 100%); border-radius: 8px;">\
            <div style="font-size: 0.8rem; color: #F1C40F; margin-bottom: 12px; font-weight: 600;">HOHNER CLAVINET D6</div>\
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">\
              <div>\
                <label style="font-size: 0.7rem; color: var(--muted);">Pickup Position</label>\
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-top: 4px;">\
                  ' + ['CA', 'CB', 'DA', 'DB'].map(function(pos) {
                    return '<button class="clav-pickup-btn ' + (pos === vintageEPState.clavinet.pickup ? 'active' : '') + '" data-pickup="' + pos + '" \
                            style="padding: 8px; border-radius: 4px; border: none; cursor: pointer; \
                                   background: ' + (pos === vintageEPState.clavinet.pickup ? '#F1C40F' : 'rgba(255,255,255,0.1)') + '; color: ' + (pos === vintageEPState.clavinet.pickup ? '#000' : '#fff') + ';"> \
                      ' + pos + ' \
                    </button>';
                  }).join('') + '\
                </div>\
              </div>\
              <div>\
                <label style="font-size: 0.7rem; color: var(--muted);">Filter Switches</label>\
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px; margin-top: 4px;">\
                  ' + ['Brilliant', 'Treble', 'Medium', 'Soft'].map(function(f) {
                    return '<button class="clav-filter-btn ' + (vintageEPState.clavinet.filter[f.toLowerCase()] ? 'active' : '') + '" data-filter="' + f.toLowerCase() + '" \
                            style="padding: 6px; border-radius: 4px; border: none; cursor: pointer; font-size: 0.65rem; \
                                   background: ' + (vintageEPState.clavinet.filter[f.toLowerCase()] ? '#F1C40F' : 'rgba(255,255,255,0.1)') + '; color: ' + (vintageEPState.clavinet.filter[f.toLowerCase()] ? '#000' : '#fff') + ';"> \
                      ' + f + ' \
                    </button>';
                  }).join('') + '\
                </div>\
              </div>\
            </div>\
            <div style="margin-top: 12px;">\
              <label style="font-size: 0.7rem; color: var(--muted);">Mute: ' + Math.round(vintageEPState.clavinet.mute * 100) + '%</label>\
              <input type="range" id="clavMute" min="0" max="1" step="0.01" value="' + vintageEPState.clavinet.mute + '" style="width: 100%;" />\
            </div>\
          </div>';
      default:
        return '';
    }
  }

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  // Retro Synth
  window.retroSynthState = retroSynthState;
  window.openRetroSynth = openRetroSynth;
  window.renderRetroSynthEngineControls = renderRetroSynthEngineControls;

  // Vintage B3
  window.vintageB3State = vintageB3State;
  window.openVintageB3 = openVintageB3;

  // Vintage EP
  window.vintageEPState = vintageEPState;
  window.openVintageElectricPiano = openVintageElectricPiano;
  window.renderVintageEPModelControls = renderVintageEPModelControls;

  console.log('[VintageSynths] Subsistema cargado (9 funciones/estados exportados)');

})();

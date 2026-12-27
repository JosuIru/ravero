/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Sistema MIDI Learn                  ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema completo de MIDI Learn con:                                     ║
 * ║  - Click derecho en controles para activar modo learn                    ║
 * ║  - Asignación automática de CC MIDI                                      ║
 * ║  - Curvas de respuesta configurables                                     ║
 * ║  - Panel visual de mappings con edición/eliminación                      ║
 * ║  - Persistencia en localStorage                                          ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  // Nombres de dispositivo (los pone el sistema o un puerto virtual) y mapeos importados de un JSON ajeno van a
  // innerHTML: sin escapar, un "label" con <img onerror> ejecutaba script en la página.
  function escaparHtml(texto) {
    return String(texto == null ? '' : texto).replace(/[&<>"']/g, (caracter) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[caracter]));
  }

  const STORAGE_KEY = 'ngm-midi-mappings';
  const STORAGE_DEVICES_KEY = 'ngm-midi-devices';

  const RESPONSE_CURVES = {
    linear: {
      name: 'Linear',
      transform: (midiValue) => midiValue / 127
    },
    exponential: {
      name: 'Exponential',
      transform: (midiValue) => Math.pow(midiValue / 127, 2)
    },
    logarithmic: {
      name: 'Logarithmic',
      transform: (midiValue) => {
        const normalizedValue = midiValue / 127;
        return normalizedValue === 0 ? 0 : Math.log10(1 + normalizedValue * 9) / Math.log10(10);
      }
    },
    sCurve: {
      name: 'S-Curve',
      transform: (midiValue) => {
        const normalizedValue = midiValue / 127;
        return normalizedValue < 0.5
          ? 2 * Math.pow(normalizedValue, 2)
          : 1 - 2 * Math.pow(1 - normalizedValue, 2);
      }
    },
    reverse: {
      name: 'Reverse',
      transform: (midiValue) => 1 - (midiValue / 127)
    }
  };

  // ============================================
  // CLASE PRINCIPAL: MIDILearnSystem
  // ============================================

  class MIDILearnSystem {
    constructor(options = {}) {
      this.audioContext = options.audioContext || null;
      this.midiAccess = null;
      this.motivoSinMidi = '';   // por qué no hay MIDI, para decirlo en el panel y al asignar
      this.midiInputs = new Map();
      this.midiOutputs = new Map();

      // Mappings: { 'channel:cc': MIDIMapping }
      this.mappings = new Map();

      // Estado del learn mode
      this.learnModeActive = false;
      this.learnTarget = null; // { element, paramKey, paramConfig }

      // Callbacks
      this.onMIDIMessage = options.onMIDIMessage || null;
      this.onLearnComplete = options.onLearnComplete || null;
      this.onMappingsChange = options.onMappingsChange || null;

      // Elementos DOM
      this.overlayElement = null;
      this.panelElement = null;

      // Inputs/Outputs seleccionados
      this.selectedInputId = null;
      this.selectedOutputId = null;

      // Control registrados para learn
      this.registeredControls = new Map();

      this._init();
    }

    // ============================================
    // INICIALIZACIÓN
    // ============================================

    async _init() {
      await this._requestMIDIAccess();
      this._loadMappingsFromStorage();
      this._createOverlayElement();
      this._createPanelElement();
      this._setupGlobalEventListeners();
    }

    async _requestMIDIAccess() {
      if (!navigator.requestMIDIAccess) {
        this._desactivarPorFalta('MIDI no disponible en este navegador');
        return;
      }

      try {
        this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
        this._updateInputsOutputs();

        // Escuchar cambios de dispositivos
        this.midiAccess.onstatechange = (event) => {
          this._updateInputsOutputs();
          this._dispatchEvent('midideviceschange', {
            port: event.port,
            inputs: Array.from(this.midiInputs.values()),
            outputs: Array.from(this.midiOutputs.values())
          });
        };

        console.log('[MIDILearn] MIDI Access obtenido correctamente');
      } catch (error) {
        const name = String(error?.name || '');
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          this._desactivarPorFalta('Permiso MIDI no concedido en el navegador');
          return;
        }
        // InvalidStateError («Platform dependent initialization failed»): el navegador no llega al MIDI del sistema.
        // Pasa en los navegadores instalados como snap, que no tienen permiso para ALSA (Brave en Ubuntu, 2026-12-22).
        // No es un fallo de Ravero ni toca al sonido: se dice y se sigue.
        if (name === 'InvalidStateError' || name === 'NotSupportedError') {
          this._desactivarPorFalta('MIDI no disponible en este navegador (los instalados como snap no llegan al MIDI del sistema)');
          return;
        }
        this._desactivarPorFalta('No se pudo abrir el MIDI');
        console.error('[MIDILearn] Error al obtener MIDI Access:', error);
      }
    }

    _desactivarPorFalta(motivo) {
      this.motivoSinMidi = motivo;
      console.warn(`[MIDILearn] ${motivo}; MIDI Learn queda desactivado.`);
    }

    _updateInputsOutputs() {
      if (!this.midiAccess) return;

      // Limpiar listeners anteriores
      this.midiInputs.forEach((inputData, id) => {
        if (inputData.port) {
          inputData.port.onmidimessage = null;
        }
      });

      this.midiInputs.clear();
      this.midiOutputs.clear();

      // Recopilar inputs
      for (const input of this.midiAccess.inputs.values()) {
        this.midiInputs.set(input.id, {
          id: input.id,
          name: input.name,
          manufacturer: input.manufacturer,
          port: input,
          connected: input.state === 'connected'
        });

        // Configurar listener de mensajes MIDI
        input.onmidimessage = (event) => this._handleMIDIMessage(event, input.id);
      }

      // Recopilar outputs
      for (const output of this.midiAccess.outputs.values()) {
        this.midiOutputs.set(output.id, {
          id: output.id,
          name: output.name,
          manufacturer: output.manufacturer,
          port: output,
          connected: output.state === 'connected'
        });
      }

      // Restaurar selección de dispositivos
      this._loadDeviceSelectionFromStorage();

      // Actualizar UI del panel si existe
      this._updatePanelDeviceList();
    }

    // ============================================
    // MANEJO DE MENSAJES MIDI
    // ============================================

    _handleMIDIMessage(event, inputId) {
      const [status, data1, data2] = event.data;
      const messageType = status >> 4;
      const channel = status & 0x0F;

      // CC (Control Change) = 0xB
      if (messageType === 0xB) {
        const ccNumber = data1;
        const ccValue = data2;

        // Si estamos en modo learn, asignar el CC al target
        if (this.learnModeActive && this.learnTarget) {
          this._completeLearning(channel, ccNumber, inputId);
          return;
        }

        // Buscar mapping existente
        const mappingKey = this._getMappingKey(channel, ccNumber, inputId);
        // Los importados valen para cualquier teclado (inputId '*').
        const mapping = this.mappings.get(mappingKey) || this.mappings.get(this._getMappingKey(channel, ccNumber, '*'));

        if (mapping) {
          this._applyMIDIValue(mapping, ccValue);
        }

        // Callback general
        if (this.onMIDIMessage) {
          this.onMIDIMessage({
            type: 'cc',
            channel,
            cc: ccNumber,
            value: ccValue,
            inputId,
            inputName: this.midiInputs.get(inputId)?.name || 'Unknown'
          });
        }
      }

      // Note On = 0x9
      if (messageType === 0x9 && data2 > 0) {
        const noteNumber = data1;
        const velocity = data2;

        if (this.onMIDIMessage) {
          this.onMIDIMessage({
            type: 'noteOn',
            channel,
            note: noteNumber,
            velocity,
            inputId,
            inputName: this.midiInputs.get(inputId)?.name || 'Unknown'
          });
        }
      }

      // Note Off = 0x8 o Note On con velocity 0
      if (messageType === 0x8 || (messageType === 0x9 && data2 === 0)) {
        const noteNumber = data1;

        if (this.onMIDIMessage) {
          this.onMIDIMessage({
            type: 'noteOff',
            channel,
            note: noteNumber,
            inputId,
            inputName: this.midiInputs.get(inputId)?.name || 'Unknown'
          });
        }
      }

      // Pitch Bend = 0xE
      if (messageType === 0xE) {
        const pitchBendValue = (data2 << 7) | data1;
        const normalizedPitchBend = (pitchBendValue - 8192) / 8192;

        if (this.onMIDIMessage) {
          this.onMIDIMessage({
            type: 'pitchBend',
            channel,
            value: normalizedPitchBend,
            inputId,
            inputName: this.midiInputs.get(inputId)?.name || 'Unknown'
          });
        }
      }
    }

    // ============================================
    // MIDI LEARN MODE
    // ============================================

    startLearnMode(element, paramKey, paramConfig = {}) {
      if (!this.midiAccess && this.motivoSinMidi) {
        window.showToast?.(this.motivoSinMidi, { severity: 'warn', key: 'midi-no-disponible' });
        return;
      }
      this.learnModeActive = true;
      this.learnTarget = {
        element,
        paramKey,
        paramConfig: {
          min: paramConfig.min ?? 0,
          max: paramConfig.max ?? 1,
          step: paramConfig.step ?? 0.01,
          curve: paramConfig.curve ?? 'linear',
          label: paramConfig.label ?? paramKey,
          setter: paramConfig.setter ?? null
        }
      };

      // Mostrar overlay visual
      this._showLearnOverlay(element);

      // Añadir clase al elemento
      element.classList.add('midi-learn-active');

      this._dispatchEvent('learnmodestart', { paramKey, element });
    }

    cancelLearnMode() {
      if (!this.learnModeActive) return;

      if (this.learnTarget?.element) {
        this.learnTarget.element.classList.remove('midi-learn-active');
      }

      this.learnModeActive = false;
      this.learnTarget = null;
      this._hideLearnOverlay();

      this._dispatchEvent('learnmodecancel', {});
    }

    _completeLearning(channel, ccNumber, inputId) {
      if (!this.learnTarget) return;

      const { element, paramKey, paramConfig } = this.learnTarget;
      const mappingKey = this._getMappingKey(channel, ccNumber, inputId);

      // Crear el mapping
      const mapping = new MIDIMapping({
        channel,
        ccNumber,
        inputId,
        inputName: this.midiInputs.get(inputId)?.name || 'Unknown',
        paramKey,
        paramConfig,
        element,
        curve: paramConfig.curve || 'linear'
      });

      // Guardar mapping
      this.mappings.set(mappingKey, mapping);
      this._saveMappingsToStorage();

      // Finalizar learn mode
      element.classList.remove('midi-learn-active');
      element.classList.add('midi-mapped');
      this.learnModeActive = false;
      this.learnTarget = null;
      this._hideLearnOverlay();

      // Callbacks
      if (this.onLearnComplete) {
        this.onLearnComplete(mapping);
      }

      if (this.onMappingsChange) {
        this.onMappingsChange(Array.from(this.mappings.values()));
      }

      this._dispatchEvent('learnmodecomplete', { mapping });
      this._updatePanelMappingsList();

      console.log(`[MIDILearn] Mapping creado: CH${channel + 1} CC${ccNumber} -> ${paramKey}`);
    }

    // ============================================
    // APLICACIÓN DE VALORES MIDI
    // ============================================

    _applyMIDIValue(mapping, midiValue) {
      // Aplicar curva de respuesta
      const curve = RESPONSE_CURVES[mapping.curve] || RESPONSE_CURVES.linear;
      const normalizedValue = curve.transform(midiValue);

      // Escalar al rango del parámetro
      const { min, max } = mapping.paramConfig;
      const scaledValue = min + normalizedValue * (max - min);

      // Aplicar quantización si hay step
      const step = mapping.paramConfig.step;
      const finalValue = step > 0
        ? Math.round(scaledValue / step) * step
        : scaledValue;

      // Actualizar valor usando setter personalizado o elemento DOM
      if (mapping.paramConfig.setter && typeof mapping.paramConfig.setter === 'function') {
        mapping.paramConfig.setter(finalValue, mapping);
      } else if (mapping.element) {
        this._updateElementValue(mapping.element, finalValue);
      }

      // Actualizar UnifiedState si existe
      if (typeof window.setState === 'function' && mapping.paramKey) {
        window.setState(mapping.paramKey, finalValue, false);
      }

      // Disparar evento en el elemento
      if (mapping.element) {
        mapping.element.dispatchEvent(new CustomEvent('midichange', {
          bubbles: true,
          detail: { value: finalValue, midiValue, mapping }
        }));
      }
    }

    _updateElementValue(element, value) {
      if (!element) return;

      const tagName = element.tagName.toLowerCase();

      if (tagName === 'input') {
        const inputType = element.type;
        if (inputType === 'range' || inputType === 'number') {
          element.value = value;
          element.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (inputType === 'checkbox') {
          element.checked = value >= 0.5;
          element.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else if (tagName === 'select') {
        const optionIndex = Math.round(value * (element.options.length - 1));
        element.selectedIndex = Math.max(0, Math.min(optionIndex, element.options.length - 1));
        element.dispatchEvent(new Event('change', { bubbles: true }));
      } else if (element.classList.contains('knob') || element.dataset.midiValue !== undefined) {
        // Knobs personalizados
        element.dataset.midiValue = value;
        element.dispatchEvent(new CustomEvent('knobchange', {
          bubbles: true,
          detail: { value }
        }));
      }
    }

    // ============================================
    // REGISTRO DE CONTROLES
    // ============================================

    registerControl(element, paramKey, paramConfig = {}) {
      if (!element) return;

      // Guardar configuración
      this.registeredControls.set(element, { paramKey, paramConfig });

      // Añadir listener de click derecho
      element.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        this.startLearnMode(element, paramKey, paramConfig);
      });

      // Marcar como registrado
      element.classList.add('midi-learnable');
      element.dataset.midiParamKey = paramKey;
    }

    unregisterControl(element) {
      if (!element) return;

      this.registeredControls.delete(element);
      element.classList.remove('midi-learnable', 'midi-mapped');
      delete element.dataset.midiParamKey;
    }

    // ============================================
    // GESTIÓN DE MAPPINGS
    // ============================================

    removeMapping(mappingKey) {
      const mapping = this.mappings.get(mappingKey);
      if (mapping && mapping.element) {
        mapping.element.classList.remove('midi-mapped');
      }
      this.mappings.delete(mappingKey);
      this._saveMappingsToStorage();
      this._updatePanelMappingsList();

      if (this.onMappingsChange) {
        this.onMappingsChange(Array.from(this.mappings.values()));
      }
    }

    clearAllMappings() {
      this.mappings.forEach((mapping) => {
        if (mapping.element) {
          mapping.element.classList.remove('midi-mapped');
        }
      });
      this.mappings.clear();
      this._saveMappingsToStorage();
      this._updatePanelMappingsList();

      if (this.onMappingsChange) {
        this.onMappingsChange([]);
      }
    }

    getMappingByParam(paramKey) {
      for (const mapping of this.mappings.values()) {
        if (mapping.paramKey === paramKey) {
          return mapping;
        }
      }
      return null;
    }

    getAllMappings() {
      return Array.from(this.mappings.values());
    }

    setMappingCurve(mappingKey, curveName) {
      const mapping = this.mappings.get(mappingKey);
      if (mapping && RESPONSE_CURVES[curveName]) {
        mapping.curve = curveName;
        this._saveMappingsToStorage();
        this._updatePanelMappingsList();
      }
    }

    // ============================================
    // PERSISTENCIA
    // ============================================

    _getMappingKey(channel, ccNumber, inputId = '*') {
      // Usar '*' para que funcione con cualquier input si no se especifica
      return `${inputId}:${channel}:${ccNumber}`;
    }

    _saveMappingsToStorage() {
      try {
        const mappingsData = [];
        this.mappings.forEach((mapping, key) => {
          mappingsData.push({
            key,
            channel: mapping.channel,
            ccNumber: mapping.ccNumber,
            inputId: mapping.inputId,
            inputName: mapping.inputName,
            paramKey: mapping.paramKey,
            paramConfig: {
              min: mapping.paramConfig.min,
              max: mapping.paramConfig.max,
              step: mapping.paramConfig.step,
              curve: mapping.curve,
              label: mapping.paramConfig.label
            }
          });
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(mappingsData));
      } catch (error) {
        console.error('[MIDILearn] Error guardando mappings:', error);
      }
    }

    _loadMappingsFromStorage() {
      try {
        const storedData = localStorage.getItem(STORAGE_KEY);
        if (!storedData) return;

        const mappingsData = JSON.parse(storedData);
        mappingsData.forEach((data) => {
          // Buscar elemento por paramKey
          const element = document.querySelector(`[data-midi-param-key="${data.paramKey}"]`);

          const mapping = new MIDIMapping({
            channel: data.channel,
            ccNumber: data.ccNumber,
            inputId: data.inputId,
            inputName: data.inputName,
            paramKey: data.paramKey,
            paramConfig: data.paramConfig,
            element,
            curve: data.paramConfig.curve || 'linear'
          });

          this.mappings.set(data.key, mapping);

          if (element) {
            element.classList.add('midi-mapped');
          }
        });

        console.log(`[MIDILearn] ${mappingsData.length} mappings cargados desde storage`);
      } catch (error) {
        console.error('[MIDILearn] Error cargando mappings:', error);
      }
    }

    _saveDeviceSelectionToStorage() {
      try {
        localStorage.setItem(STORAGE_DEVICES_KEY, JSON.stringify({
          inputId: this.selectedInputId,
          outputId: this.selectedOutputId
        }));
      } catch (error) {
        console.error('[MIDILearn] Error guardando selección de dispositivos:', error);
      }
    }

    _loadDeviceSelectionFromStorage() {
      try {
        const storedData = localStorage.getItem(STORAGE_DEVICES_KEY);
        if (!storedData) return;

        const { inputId, outputId } = JSON.parse(storedData);

        if (inputId && this.midiInputs.has(inputId)) {
          this.selectedInputId = inputId;
        }
        if (outputId && this.midiOutputs.has(outputId)) {
          this.selectedOutputId = outputId;
        }
      } catch (error) {
        console.error('[MIDILearn] Error cargando selección de dispositivos:', error);
      }
    }

    // ============================================
    // UI: OVERLAY DE LEARN MODE
    // ============================================

    _createOverlayElement() {
      this.overlayElement = document.createElement('div');
      this.overlayElement.className = 'midi-learn-overlay';
      this.overlayElement.innerHTML = `
        <div class="midi-learn-overlay-content">
          <div class="midi-learn-pulse"></div>
          <p class="midi-learn-message">Mueve un control MIDI...</p>
          <p class="midi-learn-hint">Presiona ESC para cancelar</p>
        </div>
      `;
      this.overlayElement.style.display = 'none';
      document.body.appendChild(this.overlayElement);

      // Click fuera cancela
      this.overlayElement.addEventListener('click', (event) => {
        if (event.target === this.overlayElement) {
          this.cancelLearnMode();
        }
      });
    }

    _showLearnOverlay(targetElement) {
      if (!this.overlayElement) return;

      // Posicionar cerca del elemento target
      const rect = targetElement.getBoundingClientRect();
      const overlayContent = this.overlayElement.querySelector('.midi-learn-overlay-content');

      if (overlayContent) {
        overlayContent.style.top = `${rect.bottom + 10}px`;
        overlayContent.style.left = `${rect.left + rect.width / 2}px`;
      }

      this.overlayElement.style.display = 'flex';
      this.overlayElement.classList.add('midi-learn-overlay-visible');
    }

    _hideLearnOverlay() {
      if (!this.overlayElement) return;
      this.overlayElement.classList.remove('midi-learn-overlay-visible');
      setTimeout(() => {
        this.overlayElement.style.display = 'none';
      }, 200);
    }

    // ============================================
    // UI: PANEL DE MAPPINGS
    // ============================================

    _createPanelElement() {
      this.panelElement = document.createElement('div');
      this.panelElement.className = 'midi-mappings-panel glass';
      this.panelElement.innerHTML = `
        <div class="midi-panel-header">
          <h3>MIDI Mappings</h3>
          <button class="midi-panel-close-btn" title="Cerrar">&times;</button>
        </div>
        <div class="midi-panel-section">
          <h4>Dispositivos MIDI</h4>
          <div class="midi-devices-list">
            <p class="midi-no-devices">Sin dispositivos MIDI detectados</p>
          </div>
        </div>
        <div class="midi-panel-section">
          <h4>Mappings Activos</h4>
          <div class="midi-mappings-list">
            <p class="midi-no-mappings">No hay mappings configurados</p>
          </div>
        </div>
        <div class="midi-panel-footer">
          <button class="btn btn-small midi-clear-all-btn">Limpiar Todo</button>
          <button class="btn btn-small midi-export-btn">Exportar</button>
          <button class="btn btn-small midi-import-btn">Importar</button>
        </div>
      `;
      this.panelElement.style.display = 'none';
      document.body.appendChild(this.panelElement);

      // Event listeners del panel
      this.panelElement.querySelector('.midi-panel-close-btn').addEventListener('click', () => {
        this.hidePanel();
      });

      this.panelElement.querySelector('.midi-clear-all-btn').addEventListener('click', () => {
        if (confirm('¿Eliminar todos los mappings MIDI?')) {
          this.clearAllMappings();
        }
      });

      this.panelElement.querySelector('.midi-export-btn').addEventListener('click', () => {
        this._exportMappings();
      });

      this.panelElement.querySelector('.midi-import-btn').addEventListener('click', () => {
        this._importMappings();
      });
    }

    showPanel() {
      if (!this.panelElement) return;
      this._updatePanelDeviceList();
      this._updatePanelMappingsList();
      this.panelElement.style.display = 'block';
      this.panelElement.classList.add('midi-panel-visible');
    }

    hidePanel() {
      if (!this.panelElement) return;
      this.panelElement.classList.remove('midi-panel-visible');
      setTimeout(() => {
        this.panelElement.style.display = 'none';
      }, 200);
    }

    togglePanel() {
      if (this.panelElement.style.display === 'none') {
        this.showPanel();
      } else {
        this.hidePanel();
      }
    }

    _updatePanelDeviceList() {
      if (!this.panelElement) return;

      const listContainer = this.panelElement.querySelector('.midi-devices-list');
      if (!listContainer) return;

      if (this.midiInputs.size === 0) {
        listContainer.innerHTML = '<p class="midi-no-devices">Sin dispositivos MIDI detectados</p>';
        if (this.motivoSinMidi) listContainer.firstElementChild.textContent = this.motivoSinMidi;
        return;
      }

      let html = '<div class="midi-devices-grid">';

      this.midiInputs.forEach((input) => {
        const isSelected = input.id === this.selectedInputId;
        html += `
          <div class="midi-device-item ${input.connected ? 'connected' : 'disconnected'} ${isSelected ? 'selected' : ''}"
               data-device-id="${escaparHtml(input.id)}" data-device-type="input">
            <span class="midi-device-icon">🎹</span>
            <span class="midi-device-name">${escaparHtml(input.name)}</span>
            <span class="midi-device-status">${input.connected ? 'Conectado' : 'Desconectado'}</span>
          </div>
        `;
      });

      html += '</div>';
      listContainer.innerHTML = html;

      // Añadir listeners de selección
      listContainer.querySelectorAll('.midi-device-item').forEach((item) => {
        item.addEventListener('click', () => {
          const deviceId = item.dataset.deviceId;
          this.selectedInputId = deviceId;
          this._saveDeviceSelectionToStorage();
          this._updatePanelDeviceList();
        });
      });
    }

    _updatePanelMappingsList() {
      if (!this.panelElement) return;

      const listContainer = this.panelElement.querySelector('.midi-mappings-list');
      if (!listContainer) return;

      if (this.mappings.size === 0) {
        listContainer.innerHTML = '<p class="midi-no-mappings">No hay mappings configurados. Click derecho en un control para asignar.</p>';
        return;
      }

      let html = '<div class="midi-mappings-grid">';

      this.mappings.forEach((mapping, key) => {
        html += `
          <div class="midi-mapping-item" data-mapping-key="${escaparHtml(key)}">
            <div class="midi-mapping-info">
              <span class="midi-mapping-param">${escaparHtml(mapping.paramConfig.label || mapping.paramKey)}</span>
              <span class="midi-mapping-cc">CH${mapping.channel + 1} CC${mapping.ccNumber}</span>
              <span class="midi-mapping-device">${escaparHtml(mapping.inputName)}</span>
            </div>
            <div class="midi-mapping-controls">
              <select class="midi-mapping-curve" data-mapping-key="${escaparHtml(key)}">
                ${Object.entries(RESPONSE_CURVES).map(([curveName, curveData]) => `
                  <option value="${curveName}" ${mapping.curve === curveName ? 'selected' : ''}>
                    ${curveData.name}
                  </option>
                `).join('')}
              </select>
              <button class="midi-mapping-delete-btn" data-mapping-key="${escaparHtml(key)}" title="Eliminar">
                🗑️
              </button>
            </div>
          </div>
        `;
      });

      html += '</div>';
      listContainer.innerHTML = html;

      // Event listeners
      listContainer.querySelectorAll('.midi-mapping-curve').forEach((select) => {
        select.addEventListener('change', (event) => {
          const mappingKey = event.target.dataset.mappingKey;
          this.setMappingCurve(mappingKey, event.target.value);
        });
      });

      listContainer.querySelectorAll('.midi-mapping-delete-btn').forEach((button) => {
        button.addEventListener('click', (event) => {
          const mappingKey = event.target.dataset.mappingKey;
          this.removeMapping(mappingKey);
        });
      });
    }

    // ============================================
    // IMPORT/EXPORT
    // ============================================

    _exportMappings() {
      const mappingsData = [];
      this.mappings.forEach((mapping, key) => {
        mappingsData.push({
          key,
          channel: mapping.channel,
          ccNumber: mapping.ccNumber,
          paramKey: mapping.paramKey,
          paramConfig: mapping.paramConfig,
          curve: mapping.curve
        });
      });

      const jsonString = JSON.stringify(mappingsData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const downloadLink = document.createElement('a');
      downloadLink.href = url;
      downloadLink.download = 'ngm-midi-mappings.json';
      downloadLink.click();

      URL.revokeObjectURL(url);
    }

    _importMappings() {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';

      input.onchange = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        try {
          const text = await file.text();
          const mappingsData = JSON.parse(text);

          mappingsData.forEach((data) => {
            const element = document.querySelector(`[data-midi-param-key="${data.paramKey}"]`);

            const mapping = new MIDIMapping({
              channel: data.channel,
              ccNumber: data.ccNumber,
              inputId: '*', // Aceptar cualquier input
              inputName: 'Any',
              paramKey: data.paramKey,
              paramConfig: data.paramConfig,
              element,
              curve: data.curve || 'linear'
            });

            // Con la clave de quien exportó (idDeSuTeclado:canal:cc) no casaba nunca con el teclado de aquí.
            this.mappings.set(this._getMappingKey(data.channel, data.ccNumber, '*'), mapping);

            if (element) {
              element.classList.add('midi-mapped');
            }
          });

          this._saveMappingsToStorage();
          this._updatePanelMappingsList();

          console.log(`[MIDILearn] ${mappingsData.length} mappings importados`);
        } catch (error) {
          console.error('[MIDILearn] Error importando mappings:', error);
          (window.showToast ? window.showToast('Error al importar mappings. Archivo inválido.', { severity: "warning" }) : window.alert('Error al importar mappings. Archivo inválido.'));
        }
      };

      input.click();
    }

    // ============================================
    // EVENT LISTENERS GLOBALES
    // ============================================

    _setupGlobalEventListeners() {
      // ESC cancela learn mode
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.learnModeActive) {
          this.cancelLearnMode();
        }
      });
    }

    _dispatchEvent(eventName, detail) {
      document.dispatchEvent(new CustomEvent(`midilearn:${eventName}`, { detail }));
    }

    // ============================================
    // API PÚBLICA
    // ============================================

    getInputs() {
      return Array.from(this.midiInputs.values());
    }

    getOutputs() {
      return Array.from(this.midiOutputs.values());
    }

    sendCC(channel, ccNumber, value, outputId = null) {
      const targetOutputId = outputId || this.selectedOutputId;
      if (!targetOutputId) return;

      const output = this.midiOutputs.get(targetOutputId);
      if (!output || !output.port) return;

      const status = 0xB0 | (channel & 0x0F);
      output.port.send([status, ccNumber & 0x7F, value & 0x7F]);
    }

    sendNoteOn(channel, note, velocity, outputId = null) {
      const targetOutputId = outputId || this.selectedOutputId;
      if (!targetOutputId) return;

      const output = this.midiOutputs.get(targetOutputId);
      if (!output || !output.port) return;

      const status = 0x90 | (channel & 0x0F);
      output.port.send([status, note & 0x7F, velocity & 0x7F]);
    }

    sendNoteOff(channel, note, outputId = null) {
      const targetOutputId = outputId || this.selectedOutputId;
      if (!targetOutputId) return;

      const output = this.midiOutputs.get(targetOutputId);
      if (!output || !output.port) return;

      const status = 0x80 | (channel & 0x0F);
      output.port.send([status, note & 0x7F, 0]);
    }
  }

  // ============================================
  // CLASE: MIDIMapping
  // ============================================

  class MIDIMapping {
    constructor(options) {
      this.channel = options.channel;
      this.ccNumber = options.ccNumber;
      this.inputId = options.inputId;
      this.inputName = options.inputName;
      this.paramKey = options.paramKey;
      this.paramConfig = options.paramConfig || {};
      this.element = options.element;
      this.curve = options.curve || 'linear';
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MIDILearnSystem, MIDIMapping, RESPONSE_CURVES };
  }

  if (typeof window !== 'undefined') {
    window.MIDILearnSystem = MIDILearnSystem;
    window.MIDIMapping = MIDIMapping;
    window.RESPONSE_CURVES = RESPONSE_CURVES;
  }

})();

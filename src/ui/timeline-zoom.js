/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Sistema de Zoom Timeline            ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema avanzado de zoom para timeline/arrangement con:                 ║
 * ║  - Zoom horizontal (tiempo) y vertical (tracks)                          ║
 * ║  - Ctrl+scroll = zoom horizontal                                         ║
 * ║  - Shift+scroll = zoom vertical                                          ║
 * ║  - Zoom to selection, Fit to window                                      ║
 * ║  - Animaciones suaves con CSS transform                                  ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const STORAGE_KEY = 'ngm-timeline-zoom';

  const ZOOM_CONFIG = {
    // Mismo rango que setArrangementZoom (0,25-4): el zoom horizontal es el del arrangement.
    horizontal: {
      min: 0.25,
      max: 4,
      default: 1,
      step: 0.1,
      wheelFactor: 0.002
    },
    vertical: {
      min: 0.5,
      max: 3,
      default: 1,
      step: 0.1,
      wheelFactor: 0.002
    }
  };

  const ZOOM_PRESETS = {
    fit: { label: 'Fit', icon: '⊡' },
    '25': { label: '25%', horizontal: 0.25 },
    '50': { label: '50%', horizontal: 0.5 },
    '100': { label: '100%', horizontal: 1 },
    '200': { label: '200%', horizontal: 2 },
    '400': { label: '400%', horizontal: 4 },
  };

  // ============================================
  // CLASE: TimelineZoom
  // ============================================

  class TimelineZoom {
    constructor(options = {}) {
      // Referencias a elementos del DOM
      this.containerSelector = options.container || '#arrangementPanel, .arrangement-panel';
      this.timelineSelector = options.timeline || '#arrangementContent, .arrangement-content';
      this.tracksSelector = options.tracks || '.arrangement-tracks';

      // Estado de zoom
      this.horizontalZoom = ZOOM_CONFIG.horizontal.default;
      this.verticalZoom = ZOOM_CONFIG.vertical.default;
      this.scrollPosition = { x: 0, y: 0 };

      // Configuración
      this.smoothTransitions = options.smoothTransitions !== false;
      this.transitionDuration = options.transitionDuration || 150;

      // Callbacks
      this.onZoomChange = options.onZoomChange || null;

      // Estado interno
      this._isAnimating = false;
      this._pendingZoom = null;

      this._init();
    }

    // ============================================
    // INICIALIZACIÓN
    // ============================================

    _init() {
      this._loadFromStorage();
      this._setupEventListeners();
      this._createControlsUI();
      this._applyZoom();
    }

    _setupEventListeners() {
      const container = document.querySelector(this.containerSelector);
      if (!container) return;

      // Wheel zoom con modificadores
      container.addEventListener('wheel', (event) => {
        // Ctrl + wheel = zoom horizontal
        if (event.ctrlKey) {
          event.preventDefault();
          const delta = -event.deltaY * ZOOM_CONFIG.horizontal.wheelFactor;
          this.zoomHorizontalBy(delta, this._getMousePosition(event, container));
        }
        // Shift + wheel = zoom vertical
        else if (event.shiftKey) {
          event.preventDefault();
          const delta = -event.deltaY * ZOOM_CONFIG.vertical.wheelFactor;
          this.zoomVerticalBy(delta);
        }
      }, { passive: false });

      // Trackpad pinch (gesturechange en Safari)
      container.addEventListener('gesturechange', (event) => {
        event.preventDefault();
        const scale = event.scale;
        if (scale !== 1) {
          this.zoomHorizontalBy((scale - 1) * 0.1);
        }
      }, { passive: false });

      // Atajos de teclado
      document.addEventListener('keydown', (event) => {
        // Solo si el foco está en el timeline
        if (!document.activeElement?.closest(this.containerSelector)) return;

        // Ctrl/Cmd + 0 = Reset zoom
        if ((event.ctrlKey || event.metaKey) && event.key === '0') {
          event.preventDefault();
          this.resetZoom();
        }
        // Ctrl/Cmd + = (plus) = Zoom in
        else if ((event.ctrlKey || event.metaKey) && (event.key === '=' || event.key === '+')) {
          event.preventDefault();
          this.zoomHorizontalBy(ZOOM_CONFIG.horizontal.step);
        }
        // Ctrl/Cmd + - = Zoom out
        else if ((event.ctrlKey || event.metaKey) && event.key === '-') {
          event.preventDefault();
          this.zoomHorizontalBy(-ZOOM_CONFIG.horizontal.step);
        }
        // F = Fit to window
        else if (event.key === 'f' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          this.fitToWindow();
        }
      });
    }

    _getMousePosition(event, container) {
      const rect = container.getBoundingClientRect();
      return {
        x: event.clientX - rect.left + container.scrollLeft,
        y: event.clientY - rect.top + container.scrollTop
      };
    }

    // ============================================
    // ZOOM HORIZONTAL (TIEMPO)
    // ============================================

    get horizontalZoomPercent() {
      return Math.round(this.horizontalZoom * 100);
    }

    setHorizontalZoom(value, centerPoint = null) {
      const oldZoom = this.horizontalZoom;
      const newZoom = this._clamp(value, ZOOM_CONFIG.horizontal.min, ZOOM_CONFIG.horizontal.max);

      if (Math.abs(oldZoom - newZoom) < 0.001) return;

      this.horizontalZoom = newZoom;

      // Mantener el punto de zoom centrado
      if (centerPoint) {
        this._adjustScrollForZoom(oldZoom, newZoom, centerPoint, 'horizontal');
      }

      this._applyZoom();
      this._saveToStorage();
      this._dispatchZoomChange();
    }

    zoomHorizontalBy(delta, centerPoint = null) {
      this.setHorizontalZoom(this.horizontalZoom + delta, centerPoint);
    }

    // ============================================
    // ZOOM VERTICAL (TRACKS)
    // ============================================

    get verticalZoomPercent() {
      return Math.round(this.verticalZoom * 100);
    }

    setVerticalZoom(value) {
      const newZoom = this._clamp(value, ZOOM_CONFIG.vertical.min, ZOOM_CONFIG.vertical.max);

      if (Math.abs(this.verticalZoom - newZoom) < 0.001) return;

      this.verticalZoom = newZoom;
      this._applyZoom();
      this._saveToStorage();
      this._dispatchZoomChange();
    }

    zoomVerticalBy(delta) {
      this.setVerticalZoom(this.verticalZoom + delta);
    }

    // ============================================
    // ZOOM PRESETS
    // ============================================

    resetZoom() {
      this.setHorizontalZoom(ZOOM_CONFIG.horizontal.default);
      this.setVerticalZoom(ZOOM_CONFIG.vertical.default);
    }

    fitToWindow() {
      const container = document.querySelector(this.containerSelector);
      const timeline = document.querySelector(this.timelineSelector);

      if (!container || !timeline) return;

      // Calcular zoom para que todo el contenido sea visible
      const containerWidth = container.clientWidth - 50; // Margen
      const contentWidth = timeline.scrollWidth / this.horizontalZoom;

      if (contentWidth > 0) {
        const fitZoom = containerWidth / contentWidth;
        this.setHorizontalZoom(fitZoom);
      }
    }

    zoomToSelection(startStep, endStep) {
      const container = document.querySelector(this.containerSelector);
      if (!container) return;

      const containerWidth = container.clientWidth - 50;
      const selectionSteps = endStep - startStep;

      if (selectionSteps <= 0) return;

      // Calcular zoom para mostrar la selección completa
      const stepWidth = 20; // Ancho base por step
      const requiredWidth = selectionSteps * stepWidth;
      const zoomFactor = containerWidth / requiredWidth;

      this.setHorizontalZoom(zoomFactor);

      // Scroll a la posición de la selección
      const scrollTarget = startStep * stepWidth * this.horizontalZoom;
      container.scrollLeft = scrollTarget - 20;
    }

    // ============================================
    // APLICAR ZOOM
    // ============================================

    _applyZoom() {
      const timeline = document.querySelector(this.timelineSelector);
      const tracks = document.querySelector(this.tracksSelector);

      if (this.smoothTransitions && !this._isAnimating) {
        this._animateZoom(timeline, tracks);
      } else {
        this._setZoomDirect(timeline, tracks);
      }

      this._updateControlsUI();
    }

    // ZOOM HORIZONTAL SIN scaleX (2026-10-08). Antes se estiraba con transform SOLO la regla
    // (.arrangement-ruler) mientras pistas y clips seguían igual, y además onZoomChange tocaba
    // arrangementState.zoomLevel: al siguiente repintado el ancho de compás también crecía y la
    // regla quedaba DOBLEMENTE escalada. Y se guardaba en localStorage: la regla desalineada
    // volvía en cada sesión. Ahora el horizontal lo aplica setArrangementZoom (recalcula el
    // ancho de compás de regla, pistas y cabezal a la vez); aquí solo se limpia el transform.
    _setZoomDirect(timeline, tracks) {
      if (timeline) timeline.style.transform = '';

      if (tracks) {
        tracks.style.setProperty('--track-height-multiplier', this.verticalZoom);
      }

      // Variables CSS para uso externo
      document.documentElement.style.setProperty('--timeline-zoom-x', this.horizontalZoom);
      document.documentElement.style.setProperty('--timeline-zoom-y', this.verticalZoom);
    }

    _animateZoom(timeline, tracks) {
      this._isAnimating = true;

      if (timeline) timeline.style.transform = '';

      if (tracks) {
        tracks.style.transition = `all ${this.transitionDuration}ms ease-out`;
        tracks.style.setProperty('--track-height-multiplier', this.verticalZoom);
      }

      // Variables CSS
      document.documentElement.style.setProperty('--timeline-zoom-x', this.horizontalZoom);
      document.documentElement.style.setProperty('--timeline-zoom-y', this.verticalZoom);

      setTimeout(() => {
        this._isAnimating = false;
        if (timeline) timeline.style.transition = '';
        if (tracks) tracks.style.transition = '';

        // Aplicar zoom pendiente si existe
        if (this._pendingZoom) {
          const { horizontal, vertical } = this._pendingZoom;
          this._pendingZoom = null;
          if (horizontal !== undefined) this.setHorizontalZoom(horizontal);
          if (vertical !== undefined) this.setVerticalZoom(vertical);
        }
      }, this.transitionDuration);
    }

    _adjustScrollForZoom(oldZoom, newZoom, centerPoint, axis) {
      const container = document.querySelector(this.containerSelector);
      if (!container || !centerPoint) return;

      if (axis === 'horizontal') {
        const scrollOffset = centerPoint.x - container.scrollLeft;
        const zoomRatio = newZoom / oldZoom;
        container.scrollLeft = (centerPoint.x * zoomRatio) - scrollOffset;
      }
    }

    // ============================================
    // UI DE CONTROLES
    // ============================================

    _createControlsUI() {
      // Buscar contenedor existente o crear uno nuevo
      let controlsContainer = document.querySelector('.timeline-zoom-controls');

      if (!controlsContainer) {
        // Buscar la barra de herramientas del arrangement
        const toolbar = document.querySelector('.arrangement-toolbar, .timeline-toolbar');
        if (!toolbar) return;

        controlsContainer = document.createElement('div');
        controlsContainer.className = 'timeline-zoom-controls';
        toolbar.appendChild(controlsContainer);
      }

      controlsContainer.innerHTML = `
        <div class="zoom-controls-group">
          <button class="zoom-btn zoom-out-h" title="Alejar (Ctrl+-)">−</button>
          <div class="zoom-slider-wrap">
            <input type="range" class="zoom-slider zoom-slider-h"
                   min="${ZOOM_CONFIG.horizontal.min * 100}"
                   max="${ZOOM_CONFIG.horizontal.max * 100}"
                   value="${this.horizontalZoom * 100}"
                   step="5"
                   title="Zoom horizontal (Ctrl+rueda)" />
          </div>
          <button class="zoom-btn zoom-in-h" title="Acercar (Ctrl++)">+</button>
          <span class="zoom-value zoom-value-h">${this.horizontalZoomPercent}%</span>
        </div>
        <div class="zoom-presets">
          <button class="zoom-preset-btn" data-preset="fit" title="Ajustar a la ventana (F)">⊡</button>
          <button class="zoom-preset-btn" data-preset="100" title="100%">1:1</button>
        </div>
        <div class="zoom-controls-group zoom-vertical-group">
          <span class="zoom-label-v">V</span>
          <button class="zoom-btn zoom-out-v" title="Pistas más bajas">−</button>
          <input type="range" class="zoom-slider zoom-slider-v"
                 min="${ZOOM_CONFIG.vertical.min * 100}"
                 max="${ZOOM_CONFIG.vertical.max * 100}"
                 value="${this.verticalZoom * 100}"
                 step="10"
                 title="Alto de las pistas (Mayús+rueda)" />
          <button class="zoom-btn zoom-in-v" title="Pistas más altas">+</button>
        </div>
      `;

      // Event listeners
      this._attachControlListeners(controlsContainer);
    }

    _attachControlListeners(container) {
      // Zoom horizontal buttons
      container.querySelector('.zoom-out-h')?.addEventListener('click', () => {
        this.zoomHorizontalBy(-ZOOM_CONFIG.horizontal.step);
      });

      container.querySelector('.zoom-in-h')?.addEventListener('click', () => {
        this.zoomHorizontalBy(ZOOM_CONFIG.horizontal.step);
      });

      // Zoom horizontal slider
      container.querySelector('.zoom-slider-h')?.addEventListener('input', (event) => {
        this.setHorizontalZoom(parseInt(event.target.value, 10) / 100);
      });

      // Zoom vertical buttons
      container.querySelector('.zoom-out-v')?.addEventListener('click', () => {
        this.zoomVerticalBy(-ZOOM_CONFIG.vertical.step);
      });

      container.querySelector('.zoom-in-v')?.addEventListener('click', () => {
        this.zoomVerticalBy(ZOOM_CONFIG.vertical.step);
      });

      // Zoom vertical slider
      container.querySelector('.zoom-slider-v')?.addEventListener('input', (event) => {
        this.setVerticalZoom(parseInt(event.target.value, 10) / 100);
      });

      // Presets
      container.querySelectorAll('.zoom-preset-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = btn.dataset.preset;
          if (preset === 'fit') {
            this.fitToWindow();
          } else {
            const presetConfig = ZOOM_PRESETS[preset];
            if (presetConfig?.horizontal) {
              this.setHorizontalZoom(presetConfig.horizontal);
            }
          }
        });
      });
    }

    /** El arrangement cambió su zoom por otra vía (botones, atajos): reflejarlo sin re-emitir. */
    sincronizarHorizontal(nivel) {
      const nivelAcotado = this._clamp(Number(nivel) || 1, ZOOM_CONFIG.horizontal.min, ZOOM_CONFIG.horizontal.max);
      if (Math.abs(this.horizontalZoom - nivelAcotado) < 0.001) return;
      this.horizontalZoom = nivelAcotado;
      this._updateControlsUI();
    }

    _updateControlsUI() {
      const sliderH = document.querySelector('.zoom-slider-h');
      const sliderV = document.querySelector('.zoom-slider-v');
      const valueH = document.querySelector('.zoom-value-h');

      if (sliderH) sliderH.value = this.horizontalZoom * 100;
      if (sliderV) sliderV.value = this.verticalZoom * 100;
      if (valueH) valueH.textContent = `${this.horizontalZoomPercent}%`;
    }

    // ============================================
    // PERSISTENCIA
    // ============================================

    _saveToStorage() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          horizontalZoom: this.horizontalZoom,
          verticalZoom: this.verticalZoom
        }));
      } catch (error) {
        console.error('[TimelineZoom] Error guardando configuración:', error);
      }
    }

    _loadFromStorage() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const config = JSON.parse(stored);
          this.verticalZoom = config.verticalZoom || ZOOM_CONFIG.vertical.default;
        }
        // El horizontal no se lee de aquí: manda el del arrangement (un valor viejo guardado
        // fuera de rango, de cuando esto era un scaleX, no debe resucitar).
        const zoomDelArrangement = Number(window.arrangementState && window.arrangementState.zoomLevel);
        this.horizontalZoom = this._clamp(zoomDelArrangement || ZOOM_CONFIG.horizontal.default,
          ZOOM_CONFIG.horizontal.min, ZOOM_CONFIG.horizontal.max);
      } catch (error) {
        console.error('[TimelineZoom] Error cargando configuración:', error);
      }
    }

    // ============================================
    // UTILIDADES
    // ============================================

    _clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    }

    _dispatchZoomChange() {
      if (this.onZoomChange) {
        this.onZoomChange({
          horizontal: this.horizontalZoom,
          vertical: this.verticalZoom,
          horizontalPercent: this.horizontalZoomPercent,
          verticalPercent: this.verticalZoomPercent
        });
      }

      document.dispatchEvent(new CustomEvent('timelinezoom:change', {
        detail: {
          horizontal: this.horizontalZoom,
          vertical: this.verticalZoom
        }
      }));
    }

    // ============================================
    // API PÚBLICA
    // ============================================

    getZoomState() {
      return {
        horizontal: this.horizontalZoom,
        vertical: this.verticalZoom,
        horizontalPercent: this.horizontalZoomPercent,
        verticalPercent: this.verticalZoomPercent
      };
    }

    setZoom(horizontal, vertical) {
      if (horizontal !== undefined) this.setHorizontalZoom(horizontal);
      if (vertical !== undefined) this.setVerticalZoom(vertical);
    }

    /**
     * Convierte posición en pixels a steps considerando el zoom
     */
    pixelsToSteps(pixels, stepWidth = 20) {
      return pixels / (stepWidth * this.horizontalZoom);
    }

    /**
     * Convierte steps a pixels considerando el zoom
     */
    stepsToPixels(steps, stepWidth = 20) {
      return steps * stepWidth * this.horizontalZoom;
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let timelineZoomInstance = null;

  function getTimelineZoom() {
    if (!timelineZoomInstance) {
      timelineZoomInstance = new TimelineZoom();
    }
    return timelineZoomInstance;
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TimelineZoom, getTimelineZoom, ZOOM_CONFIG, ZOOM_PRESETS };
  }

  if (typeof window !== 'undefined') {
    window.TimelineZoom = TimelineZoom;
    window.getTimelineZoom = getTimelineZoom;
    window.ZOOM_CONFIG = ZOOM_CONFIG;
    window.ZOOM_PRESETS = ZOOM_PRESETS;
  }

})();

/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                   NEON GRID MIXER - Event Delegation                      ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de delegación de eventos para reducir addEventListener calls.   ║
 * ║  Reemplaza 934+ listeners individuales con delegación desde contenedores.║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function () {
  "use strict";

  // ============================================
  // ESTADO
  // ============================================
  const delegations = new Map(); // containerId → Map<eventType → Map<selector → handler>>
  const boundContainers = new Set(); // Contenedores con listener raíz

  // ============================================
  // API PRINCIPAL
  // ============================================

  /**
   * Registra un handler delegado.
   * @param {string} containerSelector - Selector del contenedor (e.g., '#arrangementPanel')
   * @param {string} eventType - Tipo de evento (e.g., 'click', 'input')
   * @param {string} targetSelector - Selector del elemento target (e.g., '.track-mute', '#bpmSlider')
   * @param {Function} handler - Handler a ejecutar
   * @param {Object} options - Opciones adicionales
   */
  function on(containerSelector, eventType, targetSelector, handler, options = {}) {
    // Obtener o crear entrada para el contenedor
    if (!delegations.has(containerSelector)) {
      delegations.set(containerSelector, new Map());
    }
    const containerDelegations = delegations.get(containerSelector);

    // Obtener o crear entrada para el tipo de evento
    if (!containerDelegations.has(eventType)) {
      containerDelegations.set(eventType, new Map());
    }
    const eventDelegations = containerDelegations.get(eventType);

    // Registrar el handler
    eventDelegations.set(targetSelector, {
      handler,
      options,
    });

    // Asegurar que el contenedor tiene listener raíz
    ensureContainerBound(containerSelector, eventType);
  }

  /**
   * Elimina un handler delegado.
   * @param {string} containerSelector - Selector del contenedor
   * @param {string} eventType - Tipo de evento
   * @param {string} targetSelector - Selector del target
   */
  function off(containerSelector, eventType, targetSelector) {
    const containerDelegations = delegations.get(containerSelector);
    if (!containerDelegations) return;

    const eventDelegations = containerDelegations.get(eventType);
    if (!eventDelegations) return;

    eventDelegations.delete(targetSelector);
  }

  /**
   * Elimina todas las delegaciones de un contenedor.
   * @param {string} containerSelector - Selector del contenedor
   */
  function offAll(containerSelector) {
    delegations.delete(containerSelector);
    boundContainers.delete(containerSelector);
  }

  // ============================================
  // BINDING DE CONTENEDORES
  // ============================================

  function ensureContainerBound(containerSelector, eventType) {
    const key = `${containerSelector}:${eventType}`;

    if (boundContainers.has(key)) return;

    const container = document.querySelector(containerSelector);
    if (!container) {
      // Intentar de nuevo cuando el DOM esté listo
      if (document.readyState !== "complete") {
        document.addEventListener("DOMContentLoaded", () => {
          ensureContainerBound(containerSelector, eventType);
        });
      }
      return;
    }

    // Agregar listener raíz
    container.addEventListener(eventType, (event) => {
      handleDelegatedEvent(containerSelector, eventType, event);
    });

    boundContainers.add(key);
  }

  // ============================================
  // MANEJO DE EVENTOS
  // ============================================

  function handleDelegatedEvent(containerSelector, eventType, event) {
    const containerDelegations = delegations.get(containerSelector);
    if (!containerDelegations) return;

    const eventDelegations = containerDelegations.get(eventType);
    if (!eventDelegations) return;

    // Buscar match con selectores registrados
    for (const [selector, config] of eventDelegations) {
      const matchedElement = findMatchingElement(event.target, selector, containerSelector);

      if (matchedElement) {
        // Ejecutar handler
        try {
          const result = config.handler.call(matchedElement, event, matchedElement);

          // Manejar opciones
          if (config.options.preventDefault) {
            event.preventDefault();
          }
          if (config.options.stopPropagation) {
            event.stopPropagation();
          }
          if (config.options.once) {
            eventDelegations.delete(selector);
          }

          // Si returnea false, detener propagación
          if (result === false) {
            event.preventDefault();
            event.stopPropagation();
          }
        } catch (error) {
          console.error(`Event delegation error for ${selector}:`, error);
        }
      }
    }
  }

  function findMatchingElement(target, selector, containerSelector) {
    const container = document.querySelector(containerSelector);
    if (!container) return null;

    // Buscar hacia arriba desde el target
    let element = target;

    while (element && element !== container && element !== document) {
      if (element.matches && element.matches(selector)) {
        return element;
      }
      element = element.parentElement;
    }

    return null;
  }

  // ============================================
  // HELPERS DE CONVENIENCIA
  // ============================================

  /**
   * Registra múltiples handlers de una vez.
   * @param {string} containerSelector - Selector del contenedor
   * @param {Object} config - { eventType: { selector: handler, ... }, ... }
   */
  function registerAll(containerSelector, config) {
    for (const [eventType, handlers] of Object.entries(config)) {
      for (const [selector, handler] of Object.entries(handlers)) {
        on(containerSelector, eventType, selector, handler);
      }
    }
  }

  /**
   * Atajo para clicks.
   * @param {string} containerSelector - Selector del contenedor
   * @param {string} targetSelector - Selector del target
   * @param {Function} handler - Handler
   */
  function onClick(containerSelector, targetSelector, handler) {
    on(containerSelector, "click", targetSelector, handler);
  }

  /**
   * Atajo para inputs.
   * @param {string} containerSelector - Selector del contenedor
   * @param {string} targetSelector - Selector del target
   * @param {Function} handler - Handler
   */
  function onInput(containerSelector, targetSelector, handler) {
    on(containerSelector, "input", targetSelector, handler);
  }

  /**
   * Atajo para changes.
   * @param {string} containerSelector - Selector del contenedor
   * @param {string} targetSelector - Selector del target
   * @param {Function} handler - Handler
   */
  function onChange(containerSelector, targetSelector, handler) {
    on(containerSelector, "change", targetSelector, handler);
  }

  // ============================================
  // DELEGACIONES PREDEFINIDAS PARA LA APP
  // ============================================

  /**
   * Inicializa delegaciones comunes de la aplicación.
   */
  function initAppDelegations() {
    // Arrangement Panel
    registerAll("#arrangementPanel", {
      click: {
        ".track-mute": handleTrackMute,
        ".track-solo": handleTrackSolo,
        ".arrangement-clip": handleClipClick,
        ".clip-resize-handle": handleResizeStart,
        "#arrangementPlayBtn": handlePlay,
        "#arrangementStopBtn": handleStop,
      },
      dblclick: {
        ".arrangement-clip": handleClipDoubleClick,
        ".track-lanes": handleLaneDoubleClick,
      },
      input: {
        "#arrangementZoom": handleZoomChange,
      },
    });

    // Mixer Panel
    registerAll("#mixerPanel", {
      click: {
        ".channel-mute": handleChannelMute,
        ".channel-solo": handleChannelSolo,
      },
      input: {
        ".channel-fader": handleFaderChange,
        ".channel-pan": handlePanChange,
      },
    });

    // Transport controls
    registerAll(".topbar", {
      click: {
        "#playBtn": handlePlay,
        "#stopBtn": handleStop,
        "#recordBtn": handleRecord,
      },
      input: {
        "#bpmSlider": handleBpmChange,
      },
    });

    console.log("App event delegations initialized");
  }

  // ============================================
  // HANDLERS PREDEFINIDOS
  // ============================================

  function handleTrackMute(event, element) {
    const trackId = element.dataset.track;
    if (trackId && typeof ArrangementHub !== "undefined") {
      const track = ArrangementHub.getTrack(trackId);
      ArrangementHub.setTrackMuted(trackId, !track.muted);
      element.classList.toggle("active");
    }
  }

  function handleTrackSolo(event, element) {
    const trackId = element.dataset.track;
    if (trackId && typeof ArrangementHub !== "undefined") {
      const track = ArrangementHub.getTrack(trackId);
      ArrangementHub.setTrackSolo(trackId, !track.solo);
      element.classList.toggle("active");
    }
  }

  function handleClipClick(event, element) {
    // Seleccionar clip
    document.querySelectorAll(".arrangement-clip.selected")
      .forEach((el) => el.classList.remove("selected"));
    element.classList.add("selected");
  }

  function handleClipDoubleClick(event, element) {
    // Abrir editor de clip
    const clipId = element.dataset.clipId;
    console.log("Open clip editor:", clipId);
  }

  function handleLaneDoubleClick(event, element) {
    // Crear nuevo clip
    const trackId = element.dataset.track;
    console.log("Create clip on track:", trackId);
  }

  function handleResizeStart(event, element) {
    event.stopPropagation();
    // Iniciar resize
    console.log("Start resize");
  }

  function handleZoomChange(event, element) {
    const zoom = parseFloat(element.value);
    if (typeof ArrangementRenderer !== "undefined") {
      ArrangementRenderer.setZoom(zoom);
    }
  }

  function handleChannelMute(event, element) {
    const trackId = element.closest(".mixer-channel")?.dataset.trackId;
    if (trackId && typeof MixerSubsystem !== "undefined") {
      const state = MixerSubsystem.getChannelState(trackId);
      MixerSubsystem.setMuted(trackId, !state.muted);
    }
  }

  function handleChannelSolo(event, element) {
    const trackId = element.closest(".mixer-channel")?.dataset.trackId;
    if (trackId && typeof MixerSubsystem !== "undefined") {
      const state = MixerSubsystem.getChannelState(trackId);
      MixerSubsystem.setSolo(trackId, !state.solo);
    }
  }

  function handleFaderChange(event, element) {
    const trackId = element.closest(".mixer-channel")?.dataset.trackId;
    const volume = parseFloat(element.value);
    if (trackId && typeof MixerSubsystem !== "undefined") {
      MixerSubsystem.setVolume(trackId, volume);
    }
  }

  function handlePanChange(event, element) {
    const trackId = element.closest(".mixer-channel")?.dataset.trackId;
    const pan = parseFloat(element.value);
    if (trackId && typeof MixerSubsystem !== "undefined") {
      MixerSubsystem.setPan(trackId, pan);
    }
  }

  function handlePlay() {
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.play();
    }
  }

  function handleStop() {
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.stop();
    }
  }

  function handleRecord() {
    console.log("Record button clicked");
  }

  function handleBpmChange(event, element) {
    const bpm = parseInt(element.value, 10);
    if (typeof ArrangementHub !== "undefined") {
      ArrangementHub.setBpm(bpm);
    }
  }

  // ============================================
  // DEBUG
  // ============================================

  /**
   * Obtiene estadísticas de delegaciones registradas.
   */
  function getStats() {
    let totalHandlers = 0;
    const stats = {};

    for (const [container, events] of delegations) {
      stats[container] = {};
      for (const [eventType, selectors] of events) {
        stats[container][eventType] = selectors.size;
        totalHandlers += selectors.size;
      }
    }

    return {
      containersWithListeners: boundContainers.size,
      totalDelegatedHandlers: totalHandlers,
      byContainer: stats,
    };
  }

  // ============================================
  // EXPORTAR
  // ============================================
  const EventDelegation = {
    // Core API
    on,
    off,
    offAll,
    registerAll,

    // Shortcuts
    onClick,
    onInput,
    onChange,

    // App-specific
    initAppDelegations,

    // Debug
    getStats,
  };

  if (typeof window !== "undefined") {
    window.EventDelegation = EventDelegation;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = EventDelegation;
  }
})();

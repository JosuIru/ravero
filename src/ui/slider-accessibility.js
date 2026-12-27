/**
 * ============================================================================
 * SLIDER ACCESSIBILITY
 * Mejoras de accesibilidad para sliders y controles de rango
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SLIDER ACCESSIBILITY FUNCTIONS
  // ============================================

  /**
   * Mejora la accesibilidad de un slider añadiendo aria-valuetext dinámico.
   * @param {HTMLInputElement} slider - Elemento input[type="range"]
   * @param {Object} options - Opciones de configuración
   * @param {string} options.label - Etiqueta para aria-label
   * @param {string} options.unit - Unidad para el valor (ej: "BPM", "%", "dB")
   * @param {function} [options.formatter] - Función para formatear el valor
   */
  function enhanceSliderAccessibility(slider, options = {}) {
    if (!slider || slider.type !== "range") return;

    const { label, unit = "", formatter } = options;

    // Añadir aria-label si se proporciona
    if (label && !slider.getAttribute("aria-label")) {
      slider.setAttribute("aria-label", label);
    }

    // Función para actualizar valores aria
    const updateAriaValues = () => {
      const rawValue = parseFloat(slider.value);
      const displayValue = formatter ? formatter(rawValue) : rawValue;
      const valueText = unit ? `${displayValue} ${unit}` : String(displayValue);

      slider.setAttribute("aria-valuenow", String(rawValue));
      slider.setAttribute("aria-valuetext", valueText);
    };

    // Actualizar valores iniciales
    slider.setAttribute("aria-valuemin", slider.min);
    slider.setAttribute("aria-valuemax", slider.max);
    updateAriaValues();

    // Bind de listeners idempotente: si initSliderAccessibility corre dos veces,
    // el guard evita duplicar el listener de "input" (y los de dblclick/touchend).
    if (!slider.dataset.numericInputEnabled) {
      slider.dataset.numericInputEnabled = "1";

      // Actualizar al cambiar
      slider.addEventListener("input", updateAriaValues);

      // Doble-click/tap para entrada numérica directa (mejora UX móvil)
      slider.addEventListener("dblclick", () => showSliderNumericInput(slider, options));

      // Doble-tap para móvil
      let lastTapTime = 0;
      slider.addEventListener("touchend", (touchEvent) => {
        const currentTime = Date.now();
        const tapInterval = currentTime - lastTapTime;
        lastTapTime = currentTime;

        if (tapInterval < 300 && tapInterval > 0) {
          touchEvent.preventDefault();
          showSliderNumericInput(slider, options);
        }
      });
    }
  }

  /**
   * Muestra un input numérico para editar el valor del slider directamente.
   * Útil especialmente en dispositivos táctiles donde arrastrar es difícil.
   */
  function showSliderNumericInput(slider, options = {}) {
    const { label, unit = "", formatter } = options;

    // Remover input existente si hay
    const existingInput = document.querySelector(".slider-numeric-input-overlay");
    if (existingInput) existingInput.remove();

    const currentValue = parseFloat(slider.value);
    const minValue = parseFloat(slider.min);
    const maxValue = parseFloat(slider.max);
    const stepValue = parseFloat(slider.step) || 1;

    // Crear overlay
    const overlayElement = document.createElement("div");
    overlayElement.className = "slider-numeric-input-overlay";

    overlayElement.innerHTML = `
      <div class="slider-numeric-input-card glass">
        <label class="slider-numeric-input-label">${label || "Valor"}</label>
        <div class="slider-numeric-input-row">
          <input type="number"
                 class="slider-numeric-input"
                 value="${currentValue}"
                 min="${minValue}"
                 max="${maxValue}"
                 step="${stepValue}"
                 inputmode="decimal" />
          <span class="slider-numeric-input-unit">${unit}</span>
        </div>
        <div class="slider-numeric-input-range">
          <span>${minValue}</span>
          <span>—</span>
          <span>${maxValue}</span>
        </div>
        <div class="slider-numeric-input-actions">
          <button type="button" class="btn btn-small" data-action="cancel">Cancelar</button>
          <button type="button" class="btn btn-small btn-primary" data-action="apply">Aplicar</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlayElement);

    const inputElement = overlayElement.querySelector(".slider-numeric-input");
    inputElement.focus();
    inputElement.select();

    const applyValue = () => {
      const newValue = parseFloat(inputElement.value);
      if (!isNaN(newValue) && newValue >= minValue && newValue <= maxValue) {
        slider.value = newValue;
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        slider.dispatchEvent(new Event("change", { bubbles: true }));
      }
      overlayElement.remove();
    };

    const cancelInput = () => {
      overlayElement.remove();
    };

    // Event listeners
    overlayElement.addEventListener("click", (clickEvent) => {
      if (clickEvent.target === overlayElement) cancelInput();
      if (clickEvent.target.dataset.action === "apply") applyValue();
      if (clickEvent.target.dataset.action === "cancel") cancelInput();
    });

    inputElement.addEventListener("keydown", (keyEvent) => {
      if (keyEvent.key === "Enter") applyValue();
      if (keyEvent.key === "Escape") cancelInput();
    });
  }

  /**
   * Aplica mejoras de accesibilidad a todos los sliders principales.
   */
  function initSliderAccessibility() {
    const sliderConfigs = [
      { id: "masterVol", label: "Volumen master", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "drive", label: "Saturación", unit: "dB" },
      { id: "delayMix", label: "Mezcla de delay", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "swing", label: "Swing", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "humanize", label: "Humanización", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "sidechain", label: "Sidechain", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "masterComp", label: "Compresión master", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "masterCeiling", label: "Ceiling del limiter", unit: "", formatter: (v) => v.toFixed(2) },
      { id: "masterFuzz", label: "Fuzz", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "masterEqLow", label: "EQ graves", unit: "dB" },
      { id: "masterEqMid", label: "EQ medios", unit: "dB" },
      { id: "masterEqHigh", label: "EQ agudos", unit: "dB" },
      { id: "cueVolume", label: "Volumen de cue", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "chaos", label: "Factor de caos", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "returnDelayLevel", label: "Nivel de return delay", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "returnReverbLevel", label: "Nivel de return reverb", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "busDrumsVol", label: "Volumen bus drums", unit: "%", formatter: (v) => Math.round(v * 100) },
      { id: "busMusicVol", label: "Volumen bus music", unit: "%", formatter: (v) => Math.round(v * 100) },
    ];

    sliderConfigs.forEach(config => {
      const slider = document.getElementById(config.id);
      if (slider) {
        enhanceSliderAccessibility(slider, config);
      }
    });

    // Mejorar sliders de canales (vol, pan, filter, prob)
    document.querySelectorAll(".channel input[type='range']").forEach(slider => {
      const classList = slider.classList;
      if (classList.contains("vol")) {
        enhanceSliderAccessibility(slider, { label: "Volumen del canal", unit: "%", formatter: (v) => Math.round(v * 100) });
      } else if (classList.contains("pan")) {
        enhanceSliderAccessibility(slider, { label: "Panorama del canal", unit: "", formatter: (v) => v === 0 ? "Centro" : (v < 0 ? `${Math.round(Math.abs(v) * 100)}% izquierda` : `${Math.round(v * 100)}% derecha`) });
      } else if (classList.contains("filter")) {
        enhanceSliderAccessibility(slider, { label: "Frecuencia de filtro", unit: "Hz" });
      } else if (classList.contains("prob")) {
        enhanceSliderAccessibility(slider, { label: "Probabilidad de disparo", unit: "%", formatter: (v) => Math.round(v * 100) });
      }
    });

    if (typeof window.devLog === 'function') {
      window.devLog("A11y", " Accesibilidad de sliders inicializada");
    }
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const SliderAccessibility = {
    enhanceSliderAccessibility,
    showSliderNumericInput,
    initSliderAccessibility,
  };

  // Export interno

  // Exports públicos (compatibilidad)
  window.enhanceSliderAccessibility = enhanceSliderAccessibility;
  window.showSliderNumericInput = showSliderNumericInput;
  window.initSliderAccessibility = initSliderAccessibility;

  console.log('[SliderAccessibility] Módulo cargado');

})();

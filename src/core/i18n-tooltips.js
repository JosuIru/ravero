/**
 * ============================================================================
 * I18N & TOOLTIPS SYSTEM
 * Sistema de internacionalización y tooltips
 * ============================================================================
 */

(function() {
  'use strict';

  let tooltipOverlayEl = null;
  let tooltipTargetEl = null;
  let tooltipListenersAttached = false;
  let tooltipFrameId = 0;
  // Medir el overlay tras escribirle estilos fuerza un reflow síncrono del
  // documento entero; en este DOM tan grande cuesta varios ms y tropieza con
  // el setInterval del transporte de audio. Se mide UNA vez por tooltip y se
  // reutiliza en los reposicionados (scroll / mouseover repetido).
  let tooltipOverlayMeasuredSize = null;

  // ============================================
  // TEXT UTILITIES
  // ============================================

  function cleanTooltipText(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  function getUiLanguage() {
    const state = window.state || {};
    const UI_LANGUAGE_SET = window.UI_LANGUAGE_SET || new Set(["es", "en", "eu"]);
    return UI_LANGUAGE_SET.has(state?.uiLanguage) ? state.uiLanguage : "es";
  }

  function tUi(key) {
    const lang = getUiLanguage();
    const UI_TEXT = window.UI_TEXT || { es: {}, en: {}, eu: {} };
    return UI_TEXT[lang]?.[key] || UI_TEXT.es[key] || key;
  }

  function getWorkspacePanelTitle(key) {
    const lang = getUiLanguage();
    const WORKSPACE_PANEL_TITLES_I18N = window.WORKSPACE_PANEL_TITLES_I18N || {};
    const WORKSPACE_PANEL_TITLES = window.WORKSPACE_PANEL_TITLES || {};
    return WORKSPACE_PANEL_TITLES_I18N[lang]?.[key] || WORKSPACE_PANEL_TITLES[key] || key;
  }

  // Las ayudas de panel las traduce entera IdiomaRavero al salir en pantalla. Antes se cambiaban aquí palabras
  // sueltas («Activar pista» → «enable track») y la frase ya no se reconocía.
  function tDocText(text) {
    return cleanTooltipText(text);
  }

  function setNodeText(selector, text) {
    const el = typeof selector === "string" ? document.querySelector(selector) : selector;
    if (!el || typeof text !== "string") return;
    el.textContent = text;
  }

  // ============================================
  // TOOLTIP FUNCTIONS
  // ============================================

  function normalizeTooltipStyle(text, el = null) {
    let next = cleanTooltipText(text);
    if (!next) return "";
    const lang = getUiLanguage();
    
    const replacements = lang === "en"
      ? [
        ["Menu (M)", "Menu (M)"], ["Mixer (1)", "Mixer (1)"],
        ["Tracks (2)", "Tracks (2)"], ["Sound (3)", "Sound (3)"],
        ["Create (4)", "Create (4)"], ["Control (5)", "Control (5)"],
        ["Visual (6)", "Visual (6)"],
      ]
      : lang === "eu"
        ? [
          ["Menu (M)", "Menua (M)"], ["Mixer (1)", "Mixer (1)"],
          ["Tracks (2)", "Pistak (2)"], ["Sound (3)", "Soinua (3)"],
          ["Create (4)", "Sortu (4)"], ["Control (5)", "Kontrola (5)"],
          ["Visual (6)", "Bisuala (6)"],
        ]
      : [
        ["Mixer & Sequencer", "Mixer y secuenciador"],
        ["Sound Design", "Diseño sonoro"],
        ["Control & Automatización", "Control y automatización"],
        ["Creación & Armonía", "Creación y armonía"],
        ["Preset Browser", "Navegador de presets"],
        ["Menu (M)", "Menú (M)"], ["Sound (3)", "Sonido (3)"],
        ["Create (4)", "Crear (4)"], ["Control (5)", "Control (5)"],
        ["Visual (6)", "Visual (6)"], ["Mixer (1)", "Mixer (1)"],
        ["Tracks (2)", "Pistas (2)"], ["Tempo", "Tempo"],
      ];
      
    replacements.forEach(([from, to]) => {
      if (next === from) next = to;
    });
    
    next = next.replace(/\s*[:;,]\s*$/, "");
    if (!/[.!?]$/.test(next)) next = `${next}.`;
    
    if (el?.dataset?.quickTab && /^([A-Z][a-z]+)\s\(\d\)\.$/.test(next)) {
      return next;
    }
    return next.charAt(0).toUpperCase() + next.slice(1);
  }

  function deriveTooltipFromElement(el) {
    if (!el) return "";
    const lang = getUiLanguage();
    const TOOLTIP_HINTS_BY_ID = window.TOOLTIP_HINTS_BY_ID || {};
    const TOOLTIP_HINTS_EN_BY_ID = window.TOOLTIP_HINTS_EN_BY_ID || {};
    const TOOLTIP_HINTS_EU_BY_ID = window.TOOLTIP_HINTS_EU_BY_ID || {};
    
    const byId = lang === "en"
      ? (TOOLTIP_HINTS_EN_BY_ID[el.id] || TOOLTIP_HINTS_BY_ID[el.id])
      : (lang === "eu" ? (TOOLTIP_HINTS_EU_BY_ID[el.id] || TOOLTIP_HINTS_BY_ID[el.id]) : TOOLTIP_HINTS_BY_ID[el.id]);
    if (byId) return cleanTooltipText(byId);
    
    const quickTab = cleanTooltipText(el.dataset?.quickTab);
    if (quickTab) {
      const map = lang === "en"
        ? { mixer: "Open Mixer tab (Alt+1).", tracks: "Open Tracks tab (Alt+2).", sound: "Open Sound tab (Alt+3).", create: "Open Create tab (Alt+4).", control: "Open Control tab (Alt+5).", visual: "Open Visual tab (Alt+6)." }
        : lang === "eu"
          ? { mixer: "Mixer fitxa ireki (Alt+1).", tracks: "Pistak fitxa ireki (Alt+2).", sound: "Soinua fitxa ireki (Alt+3).", create: "Sortu fitxa ireki (Alt+4).", control: "Kontrola fitxa ireki (Alt+5).", visual: "Bisuala fitxa ireki (Alt+6)." }
          : { mixer: "Abrir tab Mixer (Alt+1).", tracks: "Abrir tab Tracks (Alt+2).", sound: "Abrir tab Sonido (Alt+3).", create: "Abrir tab Crear (Alt+4).", control: "Abrir tab Control (Alt+5).", visual: "Abrir tab Visual (Alt+6)." };
      if (map[quickTab]) return map[quickTab];
    }
    
    const sideTab = cleanTooltipText(el.dataset?.tab);
    if (sideTab) {
      const map = lang === "en"
        ? { mixer: "Go to mixer and sequencer.", tracks: "Go to track manager.", sound: "Go to sound design block.", create: "Go to creation and harmony block.", control: "Go to control and automation block.", visual: "Go to visual block.", all: "Show all blocks." }
        : lang === "eu"
          ? { mixer: "Mixer eta sekuentziadorera joan.", tracks: "Pisten kudeatzailera joan.", sound: "Soinu diseinu blokera joan.", create: "Sorkuntza eta harmonia blokera joan.", control: "Kontrol eta automatizazio blokera joan.", visual: "Bloke bisualera joan.", all: "Bloke guztiak erakutsi." }
          : { mixer: "Ir a Mixer y secuenciador.", tracks: "Ir al gestor de pistas.", sound: "Ir al bloque de diseño sonoro.", create: "Ir al bloque de creación y armonía.", control: "Ir al bloque de control y automatización.", visual: "Ir al bloque visual.", all: "Mostrar todos los bloques." };
      if (map[sideTab]) return map[sideTab];
    }
    
    const action = cleanTooltipText(el.dataset?.action);
    if (action) {
      const map = lang === "en"
        ? { clear: "Clear track pattern.", rand: "Randomize track pattern.", left: "Shift pattern to the left.", right: "Shift pattern to the right." }
        : lang === "eu"
          ? { clear: "Pistaren patroia garbitu.", rand: "Pistaren patroia ausaztu.", left: "Patroia ezkerrera mugitu.", right: "Patroia eskuinera mugitu." }
          : { clear: "Limpiar patrón de la pista.", rand: "Aleatorizar patrón de la pista.", left: "Desplazar patrón a la izquierda.", right: "Desplazar patrón a la derecha." };
      if (map[action]) return map[action];
    }
    
    const text = cleanTooltipText(el.textContent).toLowerCase();
    if (el.classList?.contains("mute") && text === "mute") return lang === "en" ? "Mute track." : (lang === "eu" ? "Pista isilarazi." : "Silenciar pista.");
    if (el.classList?.contains("solo") && text === "solo") return lang === "en" ? "Solo this track." : (lang === "eu" ? "Pista hau bakarrik entzun." : "Escuchar solo esta pista.");
    if (el.classList?.contains("lock") && text === "lock") return lang === "en" ? "Lock track to prevent changes." : (lang === "eu" ? "Pista blokeatu aldaketak saihesteko." : "Bloquear pista para evitar cambios.");
    if (el.classList?.contains("quick-track-mute")) return lang === "en" ? "Quick track mute." : (lang === "eu" ? "Pistaren isiltze azkarra." : "Mute rápido de pista.");
    if (el.classList?.contains("quick-track-solo")) return lang === "en" ? "Quick track solo." : (lang === "eu" ? "Pistaren solo azkarra." : "Solo rápido de pista.");
    
    const aria = cleanTooltipText(el.getAttribute("aria-label"));
    if (aria) return aria;
    // Con un desplegable dentro, el texto son TODAS sus opciones pegadas («Estilo Aleatorio House Deep House…»).
    if (el.tagName === "SELECT" || el.querySelector?.("option")) return "";
    const label = cleanTooltipText(el.textContent);
    if (!label || label.length <= 2) return "";
    return label;
  }

  function isTooltipEligible(el) {
    if (!el || !el.matches) return false;
    if (el.hidden || el.getAttribute("aria-hidden") === "true" || el.disabled) return false;
    const text = cleanTooltipText(el.getAttribute("data-tip"));
    if (!text) return false;
    // UN GLOBO QUE REPITE EL BOTÓN NO DICE NADA (auditoría de interfaz 12-15): sin `title` ni pista propia, el globo
    // se deriva del rótulo y salía «Estudio →.» al pasar por «Estudio →», «Bucle.» sobre «Bucle»… Solo se enseña
    // si añade algo a lo que ya se lee.
    const sinAdornos = (cadena) => String(cadena || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (sinAdornos(text) === sinAdornos(el.textContent)) return false;
    return true;
  }

  function getTooltipAnchor(target) {
    if (!target || !target.closest) return null;
    return target.closest("[data-tip]");
  }

  function ensureTooltipOverlay() {
    if (tooltipOverlayEl?.isConnected) return tooltipOverlayEl;
    tooltipOverlayEl = document.createElement("div");
    tooltipOverlayEl.className = "global-tooltip-overlay";
    tooltipOverlayEl.setAttribute("role", "tooltip");
    tooltipOverlayEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(tooltipOverlayEl);
    document.body.classList.add("tooltip-overlay-enabled");
    return tooltipOverlayEl;
  }

  function hideTooltipOverlay() {
    if (tooltipFrameId) {
      cancelAnimationFrame(tooltipFrameId);
      tooltipFrameId = 0;
    }
    tooltipTargetEl = null;
    // la densidad/idioma pueden cambiar entre tooltips: remedir en el próximo
    tooltipOverlayMeasuredSize = null;
    if (!tooltipOverlayEl) return;
    tooltipOverlayEl.classList.remove("is-visible");
    tooltipOverlayEl.setAttribute("aria-hidden", "true");
  }

  function positionTooltipOverlay() {
    if (!tooltipOverlayEl || !tooltipTargetEl?.isConnected) {
      hideTooltipOverlay();
      return;
    }
    const rect = tooltipTargetEl.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) {
      hideTooltipOverlay();
      return;
    }
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    const gap = 10;
    const margin = 12;

    if (!tooltipOverlayMeasuredSize) {
      // left:0 antes de medir para que el borde del viewport no recorte el
      // ancho natural del overlay (shrink-to-fit desde su posición fija)
      tooltipOverlayEl.style.left = "0px";
      tooltipOverlayEl.style.top = "0px";
      tooltipOverlayEl.style.maxWidth = `min(280px, calc(100vw - ${margin * 2}px))`;
      const overlayRect = tooltipOverlayEl.getBoundingClientRect();
      tooltipOverlayMeasuredSize = { width: overlayRect.width, height: overlayRect.height };
    }

    const overlayWidth = tooltipOverlayMeasuredSize.width;
    const overlayHeight = tooltipOverlayMeasuredSize.height;
    const centeredLeft = rect.left + (rect.width / 2) - (overlayWidth / 2);
    const topCandidate = rect.top - overlayHeight - gap;
    const bottomCandidate = rect.bottom + gap;
    const placeAbove = topCandidate >= margin || bottomCandidate + overlayHeight > viewportHeight - margin;
    const top = placeAbove ? Math.max(margin, topCandidate) : Math.min(viewportHeight - overlayHeight - margin, bottomCandidate);
    const left = Math.max(margin, Math.min(viewportWidth - overlayWidth - margin, centeredLeft));
    const arrowLeft = Math.max(14, Math.min(overlayWidth - 14, rect.left + (rect.width / 2) - left));

    tooltipOverlayEl.dataset.side = placeAbove ? "top" : "bottom";
    tooltipOverlayEl.style.left = `${left}px`;
    tooltipOverlayEl.style.top = `${top}px`;
    tooltipOverlayEl.style.setProperty("--tooltip-arrow-left", `${arrowLeft}px`);
  }

  function requestTooltipOverlayPosition() {
    if (tooltipFrameId) return;
    tooltipFrameId = requestAnimationFrame(() => {
      tooltipFrameId = 0;
      positionTooltipOverlay();
    });
  }

  function showTooltipOverlay(target) {
    if (!isTooltipEligible(target)) {
      hideTooltipOverlay();
      return;
    }
    const overlay = ensureTooltipOverlay();
    const text = cleanTooltipText(target.getAttribute("data-tip"));
    if (!text) {
      hideTooltipOverlay();
      return;
    }
    tooltipTargetEl = target;
    if (overlay.textContent !== text) {
      overlay.textContent = text;
      tooltipOverlayMeasuredSize = null;
    }
    overlay.classList.add("is-visible");
    overlay.setAttribute("aria-hidden", "false");
    requestTooltipOverlayPosition();
  }

  function attachTooltipOverlayListeners() {
    if (tooltipListenersAttached) return;
    tooltipListenersAttached = true;

    document.addEventListener("mouseover", (event) => {
      const anchor = getTooltipAnchor(event.target);
      if (!anchor || !isTooltipEligible(anchor)) return;
      // el mouseover burbujea desde cada hijo del ancla: si el tooltip ya
      // está puesto sobre ella, no hay nada que recalcular
      if (anchor === tooltipTargetEl && tooltipOverlayEl?.classList.contains("is-visible")) return;
      showTooltipOverlay(anchor);
    });

    document.addEventListener("mouseout", (event) => {
      if (!tooltipTargetEl) return;
      const related = event.relatedTarget;
      if (related && tooltipTargetEl.contains(related)) return;
      const anchor = getTooltipAnchor(event.target);
      if (anchor === tooltipTargetEl) hideTooltipOverlay();
    });

    document.addEventListener("focusin", (event) => {
      const anchor = getTooltipAnchor(event.target);
      if (anchor && isTooltipEligible(anchor)) showTooltipOverlay(anchor);
    });

    document.addEventListener("focusout", (event) => {
      const anchor = getTooltipAnchor(event.target);
      if (anchor === tooltipTargetEl) hideTooltipOverlay();
    });

    window.addEventListener("scroll", requestTooltipOverlayPosition, true);
    window.addEventListener("resize", () => {
      // el maxWidth depende del viewport: la medida cacheada deja de valer
      tooltipOverlayMeasuredSize = null;
      requestTooltipOverlayPosition();
    });
    document.addEventListener("pointerdown", hideTooltipOverlay, true);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") hideTooltipOverlay();
    });
  }

  function initGlobalTooltips(root = document) {
    if (!root || !root.querySelectorAll) return;
    const state = window.state || {};
    const tooltipsEnabled = typeof state?.tooltipEnabled === "boolean" ? state.tooltipEnabled : true;
    const nodes = root.querySelectorAll("button, label, input, select, textarea, [role='button']");
    
    nodes.forEach((el) => {
      const currentTip = cleanTooltipText(el.getAttribute("data-tip"));
      const currentTitle = cleanTooltipText(el.getAttribute("title"));
      const nextRaw = currentTip || currentTitle || deriveTooltipFromElement(el);
      const next = normalizeTooltipStyle(nextRaw, el);
      if (!next) return;
      if (!currentTip || currentTip !== next) el.setAttribute("data-tip", next);
      if (tooltipsEnabled) {
        if (!el.hasAttribute("data-native-title") && currentTitle) {
          el.setAttribute("data-native-title", currentTitle);
        }
        el.removeAttribute("title");
        el.setAttribute("data-codex-title", "1");
      } else if (el.getAttribute("data-codex-title") === "1") {
        const nativeTitle = cleanTooltipText(el.getAttribute("data-native-title")) || next;
        if (nativeTitle) el.setAttribute("title", nativeTitle);
      }
    });

    if (tooltipsEnabled) {
      ensureTooltipOverlay();
      attachTooltipOverlayListeners();
    } else {
      hideTooltipOverlay();
    }
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const I18nTooltips = {
    cleanTooltipText,
    getUiLanguage,
    tUi,
    getWorkspacePanelTitle,
    tDocText,
    setNodeText,
    normalizeTooltipStyle,
    deriveTooltipFromElement,
    initGlobalTooltips,
  };

  window._i18nTooltips = I18nTooltips;
  window.cleanTooltipText = cleanTooltipText;
  window.getUiLanguage = getUiLanguage;
  window.tUi = tUi;
  window.getWorkspacePanelTitle = getWorkspacePanelTitle;
  window.tDocText = tDocText;
  window.setNodeText = setNodeText;
  window.normalizeTooltipStyle = normalizeTooltipStyle;
  window.deriveTooltipFromElement = deriveTooltipFromElement;
  window.initGlobalTooltips = initGlobalTooltips;

  console.log('[I18nTooltips] Módulo cargado');

})();

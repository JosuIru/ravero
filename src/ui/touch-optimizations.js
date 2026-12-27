/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                  NEON GRID MIXER - Touch Optimizations                    ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Optimizaciones para dispositivos táctiles: gestos, haptics, targets.    ║
 * ║  Protección de audio durante interacciones en móvil.                     ║
 * ║  Extraído de SISTEMA 13 (app.js) para modularización.                    ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // TOUCH OPTIMIZATIONS
  // ============================================

  const TouchOptimizations = {
    swipeThreshold: 50,
    touchStartX: 0,
    touchStartY: 0,
    currentTouchElement: null,
    initialized: false,
    lastHapticAt: 0,
    rangeTouchElement: null,

    init() {
      if (this.initialized) return;
      if (!this.isTouchDevice()) return;

      this.addSwipeNavigation();
      this.addTouchFeedback();
      this.improveTouchTargets();
      this.addAudioProtection();
      this.initialized = true;

      console.log("[Touch] Optimizations enabled");
    },

    // Protección de audio durante interacciones en móvil
    addAudioProtection() {
      let audioProtectionDebounce = null;
      const resumeAudioIfNeeded = () => {
        const audioContext = typeof audioCtx !== 'undefined' ? audioCtx : null;
        const globalState = typeof state !== 'undefined' ? state : {};
        if (audioContext && audioContext.state === "suspended" && globalState.playing) {
          // El resume puede fallar si el contexto está en un estado inválido - ignorar
          audioContext.resume().catch(() => { /* resume fallido - ignorar */ });
        }
      };

      document.addEventListener("touchstart", resumeAudioIfNeeded, { passive: true, capture: true });
      document.addEventListener("touchend", resumeAudioIfNeeded, { passive: true, capture: true });

      document.addEventListener("scroll", () => {
        if (audioProtectionDebounce) return;
        audioProtectionDebounce = setTimeout(() => {
          resumeAudioIfNeeded();
          audioProtectionDebounce = null;
        }, 100);
      }, { passive: true, capture: true });

      window.addEventListener("focus", resumeAudioIfNeeded);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          resumeAudioIfNeeded();
        }
      });

      console.log("[Touch] Audio protection enabled for mobile");
    },

    isTouchDevice() {
      return "ontouchstart" in window || navigator.maxTouchPoints > 0;
    },

    addSwipeNavigation() {
      const mainContent = document.querySelector(".app-main-content");
      if (!mainContent) return;

      const resolveTabOrder = () => Array.from(document.querySelectorAll(".sidebar-btn[data-tab]"))
        .map((btn) => String(btn.dataset.tab || "").trim())
        .filter(Boolean);

      const isInteractiveGestureTarget = (target) => {
        if (!(target instanceof Element)) return false;
        return Boolean(
          target.closest("input, textarea, select, button, label, a, canvas, [contenteditable='true'], .panel-drawer, .panel-floating")
        );
      };

      mainContent.addEventListener("touchstart", (e) => {
        if (isInteractiveGestureTarget(e.target)) {
          this.touchStartX = 0;
          this.touchStartY = 0;
          return;
        }
        this.touchStartX = e.touches[0].clientX;
        this.touchStartY = e.touches[0].clientY;
      }, { passive: true });

      mainContent.addEventListener("touchend", (e) => {
        if (!this.touchStartX && !this.touchStartY) return;
        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;

        const diffX = touchEndX - this.touchStartX;
        const diffY = touchEndY - this.touchStartY;
        this.touchStartX = 0;
        this.touchStartY = 0;

        if (Math.abs(diffX) > this.swipeThreshold && Math.abs(diffX) > Math.abs(diffY)) {
          const tabs = resolveTabOrder();
          const sidebarNav = typeof SidebarNavigation !== 'undefined' ? SidebarNavigation : null;
          if (!sidebarNav?.setActiveTab || tabs.length < 2) return;
          const currentIndex = Math.max(0, tabs.indexOf(sidebarNav.currentTab || tabs[0]));

          if (diffX > 0 && currentIndex > 0) {
            sidebarNav?.setActiveTab(tabs[currentIndex - 1]);
            this.updateQuickDockTabs(tabs[currentIndex - 1]);
          } else if (diffX < 0 && currentIndex < tabs.length - 1) {
            sidebarNav?.setActiveTab(tabs[currentIndex + 1]);
            this.updateQuickDockTabs(tabs[currentIndex + 1]);
          }
        }
      }, { passive: true });
    },

    updateQuickDockTabs(activeTab) {
      document.querySelectorAll(".quick-tab-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.quickTab === activeTab);
      });
    },

    addTouchFeedback() {
      document.addEventListener("touchstart", (event) => {
        const target = event.target instanceof Element
          ? event.target.closest(".btn, button, .step, .panel-dock-btn, .sidebar-btn, .quick-tab-btn")
          : null;
        if (!target || !("vibrate" in navigator)) return;
        const now = performance.now();
        if (now - this.lastHapticAt < 80) return;
        this.lastHapticAt = now;
        navigator.vibrate(10);
      }, { passive: true, capture: true });
    },

    improveTouchTargets() {
      document.querySelectorAll("input[type='range']").forEach(range => {
        range.classList.add("touch-range");
      });

      document.querySelectorAll(".step").forEach(step => {
        step.classList.add("touch-step");
      });

      const markRangeTouch = (target) => {
        const range = target instanceof Element ? target.closest("input[type='range']") : null;
        if (!range) return;
        if (this.rangeTouchElement && this.rangeTouchElement !== range) {
          this.rangeTouchElement.classList.remove("touching");
        }
        this.rangeTouchElement = range;
        range.classList.add("touching");
      };

      const clearRangeTouch = () => {
        if (!this.rangeTouchElement) return;
        this.rangeTouchElement.classList.remove("touching");
        this.rangeTouchElement = null;
      };

      document.addEventListener("touchstart", (event) => {
        markRangeTouch(event.target);
      }, { passive: true, capture: true });

      document.addEventListener("touchend", clearRangeTouch, { passive: true, capture: true });
      document.addEventListener("touchcancel", clearRangeTouch, { passive: true, capture: true });
    },

    addPanelGestures() {
      // Sistema legacy de paneles colapsables desactivado.
    }
  };

  // ============================================
  // FUNCIONES AUXILIARES
  // ============================================

  function initTouchOptimizations() {
    TouchOptimizations.init();
    TouchOptimizations.addPanelGestures();
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TouchOptimizations, initTouchOptimizations };
  }

  if (typeof window !== 'undefined') {
    window.TouchOptimizations = TouchOptimizations;
    window.initTouchOptimizations = initTouchOptimizations;
  }

})();

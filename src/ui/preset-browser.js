/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                  NEON GRID MIXER - Preset Browser                         ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Navegador global de presets para synths, drums, efectos y armonía.      ║
 * ║  Búsqueda, filtrado por categoría y aplicación rápida.                   ║
 * ║  Extraído de SISTEMA 12 (app.js) para modularización.                    ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // PRESET BROWSER
  // ============================================

  let presetBrowserInitialized = false;

const PresetBrowser = {
  isOpen: false,
  selectedPreset: null,
  currentCategory: "all",
  searchQuery: "",

  // Catálogo de presets organizados por categoría
  presets: [
    // Synths
    { id: "supersaw", name: "Supersaw", category: "synth", target: "instrument" },
    { id: "neon-lead", name: "Neon Lead", category: "lead", target: "instrument" },
    { id: "darkpad", name: "Dark Pad", category: "pad", target: "instrument" },
    { id: "sub", name: "Sub Bass", category: "bass", target: "instrument" },
    { id: "electro", name: "Electro", category: "synth", target: "instrument" },
    { id: "analog-warm", name: "Analog Warm", category: "synth", target: "instrument" },
    { id: "digital-clean", name: "Digital Clean", category: "synth", target: "instrument" },
    { id: "detuned-keys", name: "Detuned Keys", category: "synth", target: "instrument" },

    // Bass
    { id: "808-bass", name: "808 Bass", category: "bass", target: "drums" },
    { id: "reese", name: "Reese Bass", category: "bass", target: "instrument" },
    { id: "wobble", name: "Wobble", category: "bass", target: "instrument" },

    // Pads
    { id: "ambient-pad", name: "Ambient Pad", category: "pad", target: "instrument" },
    { id: "choir-pad", name: "Choir Pad", category: "pad", target: "instrument" },
    { id: "string-pad", name: "String Pad", category: "pad", target: "instrument" },

    // Leads
    { id: "acid-303", name: "Acid 303", category: "lead", target: "instrument" },
    { id: "pluck-lead", name: "Pluck Lead", category: "lead", target: "instrument" },
    { id: "brass-stab", name: "Brass Stab", category: "lead", target: "instrument" },

    // FX
    { id: "riser", name: "Riser", category: "fx", target: "fx" },
    { id: "downlifter", name: "Downlifter", category: "fx", target: "fx" },
    { id: "noise-sweep", name: "Noise Sweep", category: "fx", target: "fx" },
    { id: "glitch", name: "Glitch", category: "fx", target: "fx" },

    // Drums
    { id: "trap-kit", name: "Trap Kit", category: "drums", target: "drums" },
    { id: "house-kit", name: "House Kit", category: "drums", target: "drums" },
    { id: "techno-kit", name: "Techno Kit", category: "drums", target: "drums" },
    { id: "lofi-kit", name: "Lo-Fi Kit", category: "drums", target: "drums" },

    // Harmony presets (from HarmonyEngine)
    { id: "jazzy", name: "Jazzy", category: "synth", target: "harmony" },
    { id: "tension", name: "Tension", category: "synth", target: "harmony" },
    { id: "uplifting", name: "Uplifting", category: "synth", target: "harmony" },
    { id: "minimal", name: "Minimal", category: "synth", target: "harmony" },
    { id: "progressive", name: "Progressive", category: "synth", target: "harmony" }
  ],

  open() {
    this.isOpen = true;
    const browser = document.getElementById("presetBrowser");
    const overlay = document.getElementById("presetBrowserOverlay");

    if (browser) browser.classList.add("open");
    if (overlay) overlay.classList.add("open");

    this.renderPresets();
    this.updateCount();

    // Focus en búsqueda
    setTimeout(() => {
      document.getElementById("presetSearchInput")?.focus();
    }, 100);
  },

  close() {
    this.isOpen = false;
    this.selectedPreset = null;

    const browser = document.getElementById("presetBrowser");
    const overlay = document.getElementById("presetBrowserOverlay");

    if (browser) browser.classList.remove("open");
    if (overlay) overlay.classList.remove("open");

    // Actualizar botón aplicar
    const applyBtn = document.getElementById("presetBrowserApply");
    if (applyBtn) applyBtn.disabled = true;
  },

  filterByCategory(category) {
    this.currentCategory = category;

    // Actualizar botones
    document.querySelectorAll(".preset-category-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.category === category);
    });

    this.renderPresets();
    this.updateCount();
  },

  filterBySearch(query) {
    this.searchQuery = query.toLowerCase();
    this.renderPresets();
    this.updateCount();
  },

  getFilteredPresets() {
    return this.presets.filter(preset => {
      const matchCategory = this.currentCategory === "all" || preset.category === this.currentCategory;
      const matchSearch = !this.searchQuery || preset.name.toLowerCase().includes(this.searchQuery);
      return matchCategory && matchSearch;
    });
  },

  renderPresets() {
    const listEl = document.getElementById("presetBrowserList");
    if (!listEl) return;

    const filtered = this.getFilteredPresets();

    listEl.innerHTML = filtered.map(preset => `
      <div class="preset-item ${this.selectedPreset === preset.id ? "selected" : ""}"
           data-preset-id="${preset.id}"
           data-preset-target="${preset.target}"
           role="option"
           aria-selected="${this.selectedPreset === preset.id}">
        <span class="preset-name">${preset.name}</span>
        <span class="preset-category">${preset.category}</span>
      </div>
    `).join("");

    // Event listeners
    listEl.querySelectorAll(".preset-item").forEach(item => {
      item.addEventListener("click", () => {
        this.selectPreset(item.dataset.presetId, item.dataset.presetTarget);
      });

      item.addEventListener("dblclick", () => {
        this.selectPreset(item.dataset.presetId, item.dataset.presetTarget);
        this.applySelected();
      });
    });
  },

  selectPreset(presetId, target) {
    this.selectedPreset = presetId;
    this.selectedTarget = target;

    // Actualizar UI
    document.querySelectorAll(".preset-item").forEach(item => {
      item.classList.toggle("selected", item.dataset.presetId === presetId);
      item.setAttribute("aria-selected", item.dataset.presetId === presetId);
    });

    // Habilitar botón aplicar
    const applyBtn = document.getElementById("presetBrowserApply");
    if (applyBtn) applyBtn.disabled = false;
  },

  applySelected() {
    if (!this.selectedPreset) return;

    switch (this.selectedTarget) {
      case "instrument":
        if (typeof applyInstrumentPreset === "function") {
          applyInstrumentPreset(this.selectedPreset);
        }
        break;
      case "harmony":
        if (typeof HarmonyEngine !== "undefined" && HarmonyEngine.applyStylePreset) {
          HarmonyEngine.applyStylePreset(this.selectedPreset);
        }
        break;
      case "drums":
        // Aplicar preset de drums
        console.log(`[PresetBrowser] Drums preset: ${this.selectedPreset}`);
        break;
      case "fx":
        // Aplicar preset de FX
        console.log(`[PresetBrowser] FX preset: ${this.selectedPreset}`);
        break;
    }

    console.log(`[PresetBrowser] Applied preset: ${this.selectedPreset}`);
    this.close();
  },

  updateCount() {
    const countEl = document.getElementById("presetCount");
    if (countEl) {
      const count = this.getFilteredPresets().length;
      countEl.textContent = `${count} preset${count !== 1 ? "s" : ""}`;
    }
  },

  // Añadir preset personalizado
  addPreset(preset) {
    if (!preset.id || !preset.name || !preset.category || !preset.target) {
      console.warn("[PresetBrowser] Preset inválido:", preset);
      return false;
    }
    this.presets.push(preset);
    return true;
  },

  // Obtener presets por categoría
  getPresetsByCategory(category) {
    return this.presets.filter(p => p.category === category);
  },

  // Obtener presets por target
  getPresetsByTarget(target) {
    return this.presets.filter(p => p.target === target);
  }
};

// ============================================
// FUNCIONES AUXILIARES
// ============================================

function initPresetBrowser() {
  if (presetBrowserInitialized) return;

  const closeBtn = document.getElementById("presetBrowserClose");
  const overlay = document.getElementById("presetBrowserOverlay");
  const searchInput = document.getElementById("presetSearchInput");
  const applyBtn = document.getElementById("presetBrowserApply");
  const categoryBtns = document.querySelectorAll(".preset-category-btn");
  const dockPresetsBtn = document.getElementById("dockPresetsBtn");

  // Botón del dock
  dockPresetsBtn?.addEventListener("click", () => PresetBrowser.open());

  // Cerrar
  closeBtn?.addEventListener("click", () => PresetBrowser.close());
  overlay?.addEventListener("click", () => PresetBrowser.close());

  // Búsqueda
  searchInput?.addEventListener("input", (e) => {
    PresetBrowser.filterBySearch(e.target.value);
  });

  // Categorías
  categoryBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      PresetBrowser.filterByCategory(btn.dataset.category);
    });
  });

  // Aplicar
  applyBtn?.addEventListener("click", () => PresetBrowser.applySelected());

  // Atajo de teclado para abrir (Ctrl+P)
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "p") {
      e.preventDefault();
      if (PresetBrowser.isOpen) {
        PresetBrowser.close();
      } else {
        PresetBrowser.open();
      }
    }

    // ESC para cerrar
    if (e.key === "Escape" && PresetBrowser.isOpen) {
      PresetBrowser.close();
    }
  });

  presetBrowserInitialized = true;
  console.log("[PresetBrowser] Initialized");
}

// ============================================
// EXPORTAR
// ============================================

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PresetBrowser, initPresetBrowser };
}

if (typeof window !== 'undefined') {
  window.PresetBrowser = PresetBrowser;
  window.initPresetBrowser = initPresetBrowser;

  // EN MÓVIL EL PANEL SALÍA VACÍO ("0 presets" con 30 en el catálogo, 2026-09-18). El init de este
  // navegador solo corre fuera de mobile-fast (navigation-subsystem y apply-workspace-profile lo
  // saltan para ahorrar arranque), pero el BOTÓN del dock sigue ahí: se abría el HTML crudo, con la
  // lista sin pintar y el contador a cero. Enganchar no cuesta audio ni CPU —son listeners y 30
  // divs—, así que:
  //   · el botón se atiende DELEGADO en el documento: inicializa al primer clic y abre;
  //   · y la lista se pinta una vez al cargar, para que el panel tenga contenido lo abra quien lo abra.
  document.addEventListener('click', (evento) => {
    const boton = evento.target && evento.target.closest && evento.target.closest('#dockPresetsBtn');
    if (!boton) return;
    initPresetBrowser();
    PresetBrowser.open();
  });
  // Sin try/catch: las dos comprueban que su elemento exista y salen calladas si el layout no lo trae.
  const pintarAlCargar = () => { PresetBrowser.renderPresets(); PresetBrowser.updateCount(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintarAlCargar, { once: true });
  else pintarAlCargar();
}

})();

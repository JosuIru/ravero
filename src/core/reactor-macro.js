// Helpers de la macro del Reactor (puntos X/Y). Migrados del monolito app.js (lote 25).
// invertReactorMacro lee/escribe state.reactorMacro y llama a updateReactorInfo (global).
(function () {
  "use strict";

  // Invierte la macro al espejo (X/Y → 1-X/1-Y); avisa si está vacía.
  function invertReactorMacro() {
    const hasPoints = state.reactorMacro.some(Boolean);
    if (!hasPoints) {
      updateReactorInfo("Macro vacia, nada que invertir.");
      return;
    }
    state.reactorMacro = state.reactorMacro.map((point) => {
      if (!point) return null;
      return { x: 1 - point.x, y: 1 - point.y };
    });
    updateReactorInfo("Macro invertida (X/Y al espejo).");
  }

  // Copia profunda ligera de una macro (array de puntos {x,y} o null).
  function cloneMacro(macro) {
    return macro.map((point) => {
      if (!point) return null;
      return { x: point.x, y: point.y };
    });
  }

  // --- Info/estado de la macro y evolve (lote 47) ---
  // Deps que permanecen globales en app.js: state, refreshMacroButtons,
  // getMacroStepIndex (src/core/misc-helpers.js).
  function updateReactorInfo(message) {
    const el = document.getElementById("reactorInfo");
    if (el) el.textContent = message;
  }

  function recordReactorMacroPoint(x, y) {
    if (!state.reactorMacroArmed) return;
    const step = getMacroStepIndex();
    state.reactorMacro[step] = { x, y };
    updateReactorInfo(`Macro grabada en paso ${step + 1}: X ${Math.round(x * 100)}% · Y ${Math.round(y * 100)}%`);
  }

  function setReactorMacroArmed(enabled) {
    state.reactorMacroArmed = enabled;
    refreshMacroButtons();
  }

  function setReactorMacroPlay(enabled) {
    state.reactorMacroPlay = enabled;
    refreshMacroButtons();
  }

  function setReactorEvolve(enabled) {
    state.reactorEvolveEnabled = enabled;
    state.reactorBarsSinceEvolve = 0;
    const btn = document.getElementById("evolveBtn");
    if (btn) {
      btn.textContent = enabled ? "Evolve On" : "Evolve Off";
      btn.classList.toggle("active", enabled);
    }
  }

  // --- Borrado / cuantización / slots A·B de la macro (lote 61) ---
  // Deps globales: state, STEPS (var top-level de app.js).
  function clearReactorMacro() {
    state.reactorMacro = Array.from({ length: STEPS }, () => null);
    updateReactorInfo("Macro Reactor borrada.");
  }

  function quantizeReactorMacro() {
    const levels = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1];
    const snap = (v) => levels.reduce((best, lvl) => (Math.abs(lvl - v) < Math.abs(best - v) ? lvl : best), levels[0]);
    state.reactorMacro = state.reactorMacro.map((point) => {
      if (!point) return null;
      return { x: snap(point.x), y: snap(point.y) };
    });
    updateReactorInfo("Macro cuantizada (rejilla 9 niveles).");
  }

  function saveMacroSlot(slot) {
    if (slot === "A") state.reactorMacroSlotA = cloneMacro(state.reactorMacro);
    if (slot === "B") state.reactorMacroSlotB = cloneMacro(state.reactorMacro);
    updateReactorInfo(`Macro guardada en slot ${slot}.`);
  }

  function loadMacroSlot(slot) {
    const source = slot === "A" ? state.reactorMacroSlotA : state.reactorMacroSlotB;
    if (!source || !source.some(Boolean)) {
      updateReactorInfo(`Slot ${slot} vacio.`);
      return;
    }
    state.reactorMacro = cloneMacro(source);
    updateReactorInfo(`Macro cargada desde slot ${slot}.`);
  }

  window.invertReactorMacro = invertReactorMacro;
  window.clearReactorMacro = clearReactorMacro;
  window.quantizeReactorMacro = quantizeReactorMacro;
  window.saveMacroSlot = saveMacroSlot;
  // Refleja el estado armado/play del macro reactor en sus botones. [lote 125]
  function refreshMacroButtons() {
    const arm = document.getElementById("macroArmBtn");
    const play = document.getElementById("macroPlayBtn");
    if (arm) {
      arm.textContent = state.reactorMacroArmed ? "Macro Arm On" : "Macro Arm Off";
      arm.classList.toggle("active", state.reactorMacroArmed);
    }
    if (play) {
      play.textContent = state.reactorMacroPlay ? "Macro Play On" : "Macro Play Off";
      play.classList.toggle("active", state.reactorMacroPlay);
    }
  }

  window.loadMacroSlot = loadMacroSlot;
  window.cloneMacro = cloneMacro;
  window.updateReactorInfo = updateReactorInfo;
  window.recordReactorMacroPoint = recordReactorMacroPoint;
  window.setReactorMacroArmed = setReactorMacroArmed;
  window.setReactorMacroPlay = setReactorMacroPlay;
  window.setReactorEvolve = setReactorEvolve;
  window.refreshMacroButtons = refreshMacroButtons;

  // CABLEADO DE LOS BOTONES DE MACRO (07-20): la fila entera de botones del panel Live
  // Control estaba MUERTA — sin ningún addEventListener (verificado: los ids solo
  // aparecían en tooltips/idiomas). Las funciones existen todas (se migraron a src/ en
  // el "lote 61" pero el cableado se perdió), y apply-macro-scene.js llama .click() sobre
  // macroLoadABtn esperando que respondan. Se ligan al elemento ORIGINAL; en el drawer el
  // puente de navigation-subsystem reenvía el clic del clon al original (verificado con
  // el slider de master). Guard por función: si un módulo no cargó, el botón no rompe.
  function wireMacroButtons() {
    const liga = (id, fn) => {
      const btn = document.getElementById(id);
      if (btn && !btn.__macroWired) {
        btn.__macroWired = true;
        btn.addEventListener("click", () => { try { fn(); } catch (e) { window.RedDeFallos?.anotar(e, 'reactor-macro.js · liga'); /* tolerar */ } });
      }
    };
    liga("macroArmBtn", () => { setReactorMacroArmed(!state.reactorMacroArmed); refreshMacroButtons(); });
    liga("macroPlayBtn", () => { setReactorMacroPlay(!state.reactorMacroPlay); refreshMacroButtons(); });
    liga("macroClearBtn", () => clearReactorMacro());
    liga("macroQuantizeBtn", () => quantizeReactorMacro());
    liga("macroInvertBtn", () => invertReactorMacro());
    liga("macroSmoothBtn", () => window.smoothReactorMacro && window.smoothReactorMacro());
    liga("macroHumanizeBtn", () => window.humanizeReactorMacro && window.humanizeReactorMacro());
    liga("macroSaveABtn", () => saveMacroSlot("A"));
    liga("macroSaveBBtn", () => saveMacroSlot("B"));
    liga("macroLoadABtn", () => loadMacroSlot("A"));
    liga("macroLoadBBtn", () => loadMacroSlot("B"));
    // BOTONES DE VARIACIÓN del panel Master (misma clase de bug: sin listener). Las
    // funciones globales existen y las usan atajos/AutoDJ (execute-shortcut-command).
    liga("mutateBtn", () => window.mutatePatterns && window.mutatePatterns());
    liga("fillBtn", () => window.fillPatterns && window.fillPatterns({ manual: true }));
    liga("resetPatternBtn", () => window.resetAllPatternsToDefault && window.resetAllPatternsToDefault());
  }
  window.wireMacroButtons = wireMacroButtons;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", wireMacroButtons, { once: true });
    } else {
      wireMacroButtons();
    }
  }
})();

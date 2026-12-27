/**
 * Helpers del generador Markov de patrones (anclas, generación, mutación, estado UI).
 * Migrado del monolito app.js (lote 48).
 *
 * Dependencias globales que permanecen en app.js o ya viven en src/:
 *   - markovState (var top-level de app.js), MARKOV_ANCHORS (const top-level de app.js),
 *     state, clamp.
 *   - generateMarkovCandidate (src/core/generate-markov-candidate.js), tUi
 *     (src/core/i18n-tooltips.js), refreshWorkspacePanelControls (src/ui).
 */
(function () {
  "use strict";

  function applyMarkovAnchors(trackName, pattern, sourcePattern) {
    if (!markovState.preserveAnchors) return pattern;
    const anchors = MARKOV_ANCHORS[trackName];
    if (!anchors?.length) return pattern;
    const next = [...pattern];
    anchors.forEach((step) => {
      const sourceValue = sourcePattern?.[step] ?? next[step];
      next[step] = sourceValue ? 1 : 0;
    });
    return next;
  }

  function generateMarkovPattern(trackName) {
    return generateMarkovCandidate(trackName, state.patterns[trackName]);
  }

  function mutateWithMarkov(trackName) {
    const base = state.patterns[trackName];
    if (!base) return null;
    const candidate = generateMarkovCandidate(trackName, base);
    if (!candidate) return [...base];
    const mutateBias = clamp(0.25 + markovState.temperature * 0.18, 0.12, 0.62);
    return base.map((step, index) => (Math.random() < mutateBias ? candidate[index] : step));
  }

  function updateMarkovStatus(message) {
    const statusEl = document.getElementById("markovStatus");
    if (statusEl) {
      const paused = Boolean(globalThis.markovState?.paused);
      const trained = Boolean(globalThis.markovState?.trained);
      statusEl.textContent = `${tUi("markovStatus")}: ${message}${paused ? ` · ${tUi("markovPaused")}` : ""}`;
      document.querySelector(".markov").classList.toggle("trained", trained);
    }
  }

  function refreshMarkovPauseButton() {
    const btn = document.getElementById("markovPauseBtn");
    if (!btn) return;
    const paused = Boolean(globalThis.markovState?.paused);
    btn.textContent = paused ? "Pausa activa" : "Pausa inactiva";
    btn.classList.toggle("active", paused);
  }

  function setMarkovPaused(paused) {
    markovState.paused = Boolean(paused);
    refreshMarkovPauseButton();
    updateMarkovStatus(markovState.paused ? "Markov en pausa" : "Markov activo");
    refreshWorkspacePanelControls();
  }

  window.applyMarkovAnchors = applyMarkovAnchors;
  window.generateMarkovPattern = generateMarkovPattern;
  window.mutateWithMarkov = mutateWithMarkov;
  window.updateMarkovStatus = updateMarkovStatus;
  window.refreshMarkovPauseButton = refreshMarkovPauseButton;
  window.setMarkovPaused = setMarkovPaused;
})();

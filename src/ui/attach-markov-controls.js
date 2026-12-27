/**
 * AUTO-MIGRATED: attachMarkovControls (Fase 3)
 */
(function() {
  'use strict';

  function attachMarkovControls() {
    // Mismo caso que el visualizador: los controles de Markov son del estudio y varios se
    // enganchan sin comprobar (markovLearn y siguientes), así que sin su markup la función
    // revienta a media faena. Ver "estudio bajo demanda" en build-web-bundle.js.
    if (!document.getElementById('markovLearn')) return;
    refreshMarkovPauseButton();
    const markovPauseBtn = document.getElementById("markovPauseBtn");
    if (markovPauseBtn) {
      markovPauseBtn.addEventListener("click", () => {
        setMarkovPaused(!markovState.paused);
      });
    }
    document.getElementById("markovLearn").addEventListener("click", () => {
      buildMarkovChains(state.patterns);
      if (markovState.paused) {
        updateMarkovStatus("Entrenado (manual) mientras estaba en pausa");
      }
    });
  
    document.getElementById("markovGenerate").addEventListener("click", () => {
      if (!markovState.trained) {
        updateMarkovStatus("Primero entrena con 'Aprender'");
        return;
      }
  
      let changedTracks = 0;
      TRACKS.forEach((trackName) => {
        if (state.lockedTracks.has(trackName)) return;
        const source = state.patterns[trackName];
        const newPattern = generateMarkovPattern(trackName);
        if (newPattern) {
          if (markovPatternChanged(source, newPattern)) changedTracks += 1;
          state.patterns[trackName] = newPattern;
        }
      });
  
      requestStepGridVisualRefresh();
      updateMarkovStatus(
        changedTracks > 0
          ? `Patrones generados (${changedTracks} pistas · densidad ${markovState.targetDensity.toFixed(2)})`
          : "Generate sin cambios (sube Creatividad o baja Similitud)",
      );
    });
  
    document.getElementById("markovEvolve").addEventListener("click", () => {
      if (!markovState.trained) {
        updateMarkovStatus("Primero entrena con 'Aprender'");
        return;
      }
  
      let changedTracks = 0;
      TRACKS.forEach((trackName) => {
        if (state.lockedTracks.has(trackName)) return;
        const source = state.patterns[trackName];
        if (!source) return;
  
        let best = source;
        let bestScore = -Infinity;
  
        for (let i = 0; i < 5; i += 1) {
          const candidate = generateMarkovCandidate(trackName, i === 0 ? source : best);
          if (!candidate) continue;
          const score = scoreMarkovPattern(trackName, source, candidate);
          if (score > bestScore) {
            bestScore = score;
            best = candidate;
          }
        }
  
        if (markovPatternChanged(source, best)) changedTracks += 1;
        state.patterns[trackName] = best;
      });
  
      requestStepGridVisualRefresh();
      updateMarkovStatus(
        changedTracks > 0
          ? `Evolve aplicado (${changedTracks} pistas)`
          : "Evolve sin cambios (prueba mas Creatividad o menos Anchors)",
      );
    });
  
    document.getElementById("markovMutate").addEventListener("click", () => {
      if (!markovState.trained) {
        updateMarkovStatus("Primero entrena con 'Aprender'");
        return;
      }
  
      let changedTracks = 0;
      TRACKS.forEach((trackName) => {
        if (state.lockedTracks.has(trackName)) return;
        const source = state.patterns[trackName];
        const mutated = mutateWithMarkov(trackName);
        if (markovPatternChanged(source, mutated)) changedTracks += 1;
        state.patterns[trackName] = mutated;
      });
  
      requestStepGridVisualRefresh();
      updateMarkovStatus(changedTracks > 0 ? `Patrones mutados (${changedTracks} pistas)` : "Mutate sin cambios");
    });
  
    document.getElementById("markovReset").addEventListener("click", () => {
      markovState.chains = {};
      markovState.trained = false;
      updateMarkovStatus("Cadenas reiniciadas");
    });
  
    document.getElementById("markovOrder").addEventListener("change", (e) => {
      markovState.order = Number(e.target.value);
      if (markovState.trained) {
        buildMarkovChains(state.patterns);
      }
    });
  
    document.getElementById("markovTemperature").addEventListener("input", (e) => {
      markovState.temperature = Number(e.target.value);
    });
  
    document.getElementById("markovDensity").addEventListener("input", (e) => {
      markovState.targetDensity = Number(e.target.value);
    });
  
    document.getElementById("markovSimilarity").addEventListener("input", (e) => {
      markovState.similarity = Number(e.target.value);
    });
  
    document.getElementById("markovAnchors").addEventListener("click", () => {
      markovState.preserveAnchors = !markovState.preserveAnchors;
      const btn = document.getElementById("markovAnchors");
      btn.textContent = markovState.preserveAnchors ? "Anclas activas" : "Anclas inactivas";
      btn.classList.toggle("active", markovState.preserveAnchors);
    });
  }

  window.attachMarkovControls = attachMarkovControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachMarkovControls cargado');
})();

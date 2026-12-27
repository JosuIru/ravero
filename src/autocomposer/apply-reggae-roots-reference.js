/**
 * AUTO-COMPOSER — Reggae Roots Reference (Fase 1) · app.js:27194
 * Aplica templates de patron clasicos para reggae roots / ska segun seccion.
 */
(function() {
  'use strict';

  const ROOTS_TEMPLATES = {
    intro: {
      kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,1,0,0,0,0,1,0,0,1,0,0,0,0],
    },
    verse: {
      kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
    },
    build: {
      kick: [0,0,0,0,1,0,0,0,1,0,0,0,0,0,0,0],
      snare: [0,0,0,0,0,0,0,0,1,0,0,0,1,0,0,0],
      hihat: [0,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1],
      clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1],
      bass: [1,0,0,0,0,1,0,0,1,0,0,0,0,1,0,0],
    },
    drop: {
      kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
      snare: [0,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,1,0,0,0,0,1,0,0,1,0,0,0,0],
    },
    break: {
      kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
    },
    loop: {
      kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
    },
  };

  const SKA_TEMPLATES = {
    intro: {
      kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,1,0,0,0,1,1,0,0,1,0,0,0,1],
    },
    verse: {
      kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,1,0,0,0,1,1,0,0,1,0,0,0,1],
    },
    build: {
      kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
      snare: [0,0,1,0,1,0,1,0,0,0,1,0,1,0,1,0],
      hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1],
    },
    drop: {
      kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,1,0,0,0,1,1,0,0,1,0,0,0,1],
    },
    break: {
      kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
    },
    loop: {
      kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0],
      snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1],
      clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
      bass: [1,0,0,1,0,0,0,1,1,0,0,1,0,0,0,1],
    },
  };

  function applyAutoComposerReggaeRootsReference(sectionName, intensity, isPhraseBoundary) {
    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const nudgeRangeValueWithInput = window.nudgeRangeValueWithInput || (() => false);

    if (state.autoComposerGenre !== 'reggae' && state.autoComposerGenre !== 'ska') return 0;
    if (state.autoComposerEnabled && window.patternsExplicitlyCleared) {
      window.patternsExplicitlyCleared = false;
    }
    if (window.patternsExplicitlyCleared && !state.autoComposerEnabled) return 0;
    const isSka = state.autoComposerGenre === 'ska';
    const sectionKey = getSectionKey(sectionName);
    let actions = 0;

    const sidechainCap = isSka ? 0.24 : 0.22;
    if ((state.sidechainAmount ?? 0.55) > sidechainCap) {
      state.sidechainAmount = sidechainCap;
      const sidechainInput = document.getElementById('sidechain');
      if (sidechainInput) sidechainInput.value = String(state.sidechainAmount);
      state.sidechain = state.sidechainAmount; // FIX dead-call: el ducking vivo lee state.sidechain; setSidechainAmount nunca existió
      actions += 1;
    }
    if (nudgeRangeValueWithInput('swing', clamp((isSka ? 0.13 : 0.19) + intensity * (isSka ? 0.03 : 0.04), isSka ? 0.1 : 0.14, isSka ? 0.2 : 0.27), 0.01)) actions += 1;
    if (nudgeRangeValueWithInput('humanize', clamp((isSka ? 0.07 : 0.08) + intensity * 0.03, 0.05, 0.14), 0.01)) actions += 1;

    if (!isPhraseBoundary) return actions;
    const editTrack = (track, values) => {
      if (state.lockedTracks?.has(track)) return 0;
      if (!Array.isArray(state.patterns?.[track]) || values.length !== STEPS) return 0;
      let changed = 0;
      for (let i = 0; i < STEPS; i += 1) {
        const next = values[i] ? 1 : 0;
        if (state.patterns[track][i] !== next) {
          state.patterns[track][i] = next;
          changed += 1;
        }
      }
      return changed;
    };

    const templates = isSka ? SKA_TEMPLATES : ROOTS_TEMPLATES;
    const tpl = templates[sectionKey] || templates.loop;
    // EN REGGAE LA BATERÍA ES DE LA CARA (2026-12-05, juez de caras: steppers con el bombo a negras en el 83 % de los
    // compases y rockers con el suyo en el 79 %). Esta plantilla es anterior a las caras: en cada frontera de frase
    // reescribía bombo, caja, charles y palmada con UN dibujo por sección para todo el género, y en el estribillo final
    // («drop») ese dibujo es un bombo sincopado con caja en 2, 3 y 4 y palmada: ocho compases de otro ritmo, dos veces,
    // justo en el clímax, hasta que la batería de la cara volvía a escribirse. Steppers perdía las cuatro negras y roots
    // el one drop. El bajo de patrón se queda como estaba; el ska sigue con su plantilla (sus caras se midieron con ella).
    const laBateriaEsDeLaCara = !isSka;
    if (!laBateriaEsDeLaCara) {
      actions += editTrack('kick', tpl.kick);
      actions += editTrack('snare', tpl.snare);
      actions += editTrack('hihat', tpl.hihat);
      actions += editTrack('clap', tpl.clap);
    }
    actions += editTrack('bass', tpl.bass);
    if (actions > 0 && typeof window.requestStepGridVisualRefresh === 'function') window.requestStepGridVisualRefresh();
    return actions;
  }

  window.applyAutoComposerReggaeRootsReference = applyAutoComposerReggaeRootsReference;
  console.log('[AutoComposer.ApplyReggaeRootsReference] Modulo cargado');
})();

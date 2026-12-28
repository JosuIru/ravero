/**
 * AUTO-COMPOSER — Genre Instrument Hint (Fase 1) · app.js:26044
 * Selecciona el banco sampler y preset de instrumento apropiado para el genero y seccion.
 */
(function() {
  'use strict';

  function applyAutoComposerGenreInstrumentHint(genreKey) {
    const state = window.state || {};
    const ROLE_SPECS = window.AUTO_COMPOSER_REAL_BAND_SECTION_ROLES || {};
    const PLAY_PRESETS = window.REAL_INSTRUMENT_PLAY_PRESETS || {};
    const GENRE_INSTRUMENTS = window.AUTO_COMPOSER_GENRE_INSTRUMENTS || {};
    const getArrangementForStep = window.getArrangementForStep || (() => ({ name: 'loop' }));
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const getPreferredRealBanks = window.getAutoComposerPreferredRealBanks || (() => []);
    const isBassHeavyGenre = window.isAutoComposerBassHeavyGenre || (() => false);
    const loadSamplerBank = window.loadInstrumentSamplerBank;
    const applyRealPreset = window.applyInstrumentRealPreset;
    const getSamplerFallback = window.getSamplerBankFallbackPreset || (() => null);

    const sectionName = getArrangementForStep(state.playbackStepCounter)?.name || 'loop';
    const sectionKey = getSectionKey(sectionName);
    const sectionRoleSpec = ROLE_SPECS[genreKey]?.[sectionKey]
      || ROLE_SPECS[genreKey]?.loop
      || null;
    let preferredBanks = getPreferredRealBanks(genreKey, sectionKey, sectionRoleSpec);
    // EL SLOT MELÓDICO NUNCA ES UN BAJO (2026-08-12): la capa del arreglo ya tiene esta
    // regla (MELODIC_EXCLUDED_BANKS, apply-instrument-layer) y este hint no la aplicaba —
    // el rol de sección 'bass' metía bass-electric en el slot y el canario de fronteras
    // lo pilló rebotando oud→bass-electric→oud en arabic. El bajo tiene su propia pista.
    preferredBanks = preferredBanks.filter((bankKey) => bankKey !== 'bass-electric' && bankKey !== 'upright-bass');
    // Géneros electrónicos de LEAD 100% synth (psytrance/trance/goa/techno...): NO cargar
    // un banco real melódico (las tablas les ofrecían cuerdas violin/cello) → ese sample
    // forzaba "mic-sample" y TAPABA el synth rotativo, dejando el lead monótono. Se saltan
    // este bloque y caen al preset synth del género.
    const genreIdentity = (window.AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY || {})[genreKey] || null;
    const electronicSynthLead = Boolean(window.applyAutoComposerInstrumentLayer?.esCaraDeSinteDeFusion?.()) || (typeof window.isElectronicGenre === 'function'
      && window.isElectronicGenre(genreKey)
      && !genreIdentity?.primaryBank
      && Boolean(genreIdentity?.fallbackPreset));
    if (!electronicSynthLead
      && state.autoComposerRealInstrumentsEnabled !== false
      && preferredBanks.length
      && typeof loadSamplerBank === 'function') {
      const currentBankOk = preferredBanks.includes(state.instrumentSamplerBank);
      // FRENO DE CADENCIA (ver sampler-bank-loading): si el banco cambió hace <4
      // compases y el actual es un banco real, no rotar otra vez — el churn de
      // rock→arabic (5 cambios en 25 s) era esta rotación sin trinquete.
      const frenoHint = !currentBankOk
        && typeof window.bancoInstrumentoCambioReciente === 'function'
        && window.bancoInstrumentoCambioReciente()
        && state.instrumentSamplerBank && state.instrumentSamplerBank !== 'none';
      const targetBank = (currentBankOk || frenoHint) ? state.instrumentSamplerBank : preferredBanks[0];
      if (targetBank) {
        state.instrumentSamplerBank = targetBank;
        const bankSelect = document.getElementById('instrumentSamplerBank');
        if (bankSelect) bankSelect.value = targetBank;
        loadSamplerBank(targetBank, true).then(() => {
          // El género pudo rotar durante la carga (la carga abortada resuelve normal);
          // no aplicar el preset ni disparar el 'change' del banco ya obsoleto.
          if (state.instrumentSamplerBank !== targetBank) return;
          if (Object.prototype.hasOwnProperty.call(PLAY_PRESETS, targetBank) && typeof applyRealPreset === 'function') {
            applyRealPreset(targetBank, {
              loadBank: false,
              autoSwitchPreset: false,
              updateStatus: false,
            }).catch(() => {});
          }
          const instrumentSelect = document.getElementById('instrumentSelect');
          if (instrumentSelect) {
            const targetPreset = window.instrumentSampleBuffer
              ? 'mic-sample'
              : getSamplerFallback(targetBank, genreKey);
            if (targetPreset) {
              instrumentSelect.value = targetPreset;
              instrumentSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
        }).catch(() => {});
        return;
      }
    }

    const genreInstruments = GENRE_INSTRUMENTS[genreKey];
    if (!genreInstruments || genreInstruments.length === 0) return;
    const instrumentSelect = document.getElementById('instrumentSelect');
    if (!instrumentSelect) return;
    const options = Array.from(instrumentSelect.options);
    let bestMatch = null;
    let bestPriority = Infinity;
    for (let priority = 0; priority < genreInstruments.length; priority += 1) {
      const keyword = genreInstruments[priority].toLowerCase();
      const found = options.find((opt) => opt.textContent.toLowerCase().includes(keyword));
      if (found && priority < bestPriority) {
        bestMatch = found;
        bestPriority = priority;
        if (priority === 0) break;
      }
    }
    if (!bestMatch) return;
    instrumentSelect.value = bestMatch.value;
    instrumentSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }

  window.applyAutoComposerGenreInstrumentHint = applyAutoComposerGenreInstrumentHint;
  console.log('[AutoComposer.ApplyGenreInstrumentHint] Modulo cargado');
})();

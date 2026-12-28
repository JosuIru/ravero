/**
 * AUTO-MIGRATED: runAutoComposerInstrumentHealthGuard (Fase 3)
 */
(function() {
  'use strict';

  function runAutoComposerInstrumentHealthGuard(profile, options = {}) {
    if (!state.autoComposerInstrumentGuardEnabled) return 0;
    if (!state.autoComposerEnabled || !state.playing) return 0;
    if (!options.force && autoComposerInstrumentGuardCooldownCycles > 0) return 0;
    const now = performance.now();
    const intervalMs = IS_MOBILE_DEVICE ? 2400 : 1600;
    if (!options.force && now - autoComposerInstrumentGuardLastRunAt < intervalMs) return 0;
    autoComposerInstrumentGuardLastRunAt = now;
  
    const genreKey = state.autoComposerGenre;
    const bandMode = AUTO_COMPOSER_REAL_BAND_GENRES.has(genreKey);
    const genreTuning = AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING[genreKey] || null;
    // Géneros electrónicos de LEAD 100% synth (psytrance/trance/goa/techno...): sin
    // primaryBank pero con preset synth de identidad. Su slot melódico NO debe usar un
    // banco real — el bloque de abajo (pensado para arabic=oud/ney) les forzaba el cello/
    // violin arrastrado de otro género + "mic-sample" cada ~1.6s, TAPANDO el synth rotativo
    // del reroll → "siempre el mismo timbre, monótono". Se tratan en su propia rama.
    const genreIdentity = (typeof AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY !== "undefined")
      ? (AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[genreKey] || null) : null;
    // MODO ÓRBITA: lead 100% synth sideral — sin este veto, la rama de bancos
    // preferidos de abajo re-forzaba harp+mic-sample cada ~1.6s pisando el preset
    // orbita-* del sorteo ("las flautas suenan muy terrenales" era ESTE bucle).
    const orbitaSynthLead = genreKey === "ingravidez"
      && typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode();
    const electronicSynthLead = orbitaSynthLead || Boolean(window.applyAutoComposerInstrumentLayer?.esCaraDeSinteDeFusion?.()) || (typeof window.isElectronicGenre === "function"
      && window.isElectronicGenre(genreKey)
      && !genreIdentity?.primaryBank
      && Boolean(genreIdentity?.fallbackPreset));
    let actions = 0;
    const sectionName = getArrangementForStep(state.playbackStepCounter)?.name || "Verse";
    const sectionKey = getAutoComposerSectionKey(sectionName);
    const sectionRoleSpec = AUTO_COMPOSER_REAL_BAND_SECTION_ROLES[genreKey]?.[sectionKey]
      || AUTO_COMPOSER_REAL_BAND_SECTION_ROLES[genreKey]?.loop
      || null;
    let preferredBanks = getAutoComposerPreferredRealBanks(genreKey, sectionKey, sectionRoleSpec);
    // EL SLOT MELÓDICO NUNCA ES UN BAJO (2026-08-12): misma regla que
    // MELODIC_EXCLUDED_BANKS en apply-instrument-layer — este guard la contradecía vía
    // bassRoleStrict y el slot rebotaba oud↔bass-electric en arabic (canario fronteras).
    preferredBanks = preferredBanks.filter((bankKey) => bankKey !== "bass-electric" && bankKey !== "upright-bass");
    const hasRealBank = state.instrumentSamplerBank !== "none"
      && Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, state.instrumentSamplerBank);
    const bankTuning = AUTO_COMPOSER_INSTRUMENT_BANK_TUNING[normalizeRealSamplerBankKey(state.instrumentSamplerBank || "none")] || null;
    const hasRealSamplerLoaded = hasRealBank && Boolean(instrumentSampleBuffer);
    const fallbackPreset = getSamplerBankFallbackPreset(state.instrumentSamplerBank, genreKey) || getAutoComposerBandFallbackPreset(genreKey);
    if (hasRealBank && !hasRealSamplerLoaded) {
      const mappedFallback = getSamplerBankFallbackPreset(state.instrumentSamplerBank, genreKey) || fallbackPreset;
      if (state.instrumentPreset !== mappedFallback) {
        state.instrumentPreset = mappedFallback;
        const select = document.getElementById("instrumentSelect");
        if (select) select.value = mappedFallback;
        actions += 1;
      }
    }
    const bankMismatch = bandMode
      && preferredBanks.length
      && !preferredBanks.includes(state.instrumentSamplerBank);
  
    // FRENO DE CADENCIA también en la rama de banda (el canario de fronteras pilló a
    // esta rama rotando arabic sin trinquete: oud→ney→bass-electric en segundos).
    const frenoBanda = typeof window.bancoInstrumentoCambioReciente === "function"
      && window.bancoInstrumentoCambioReciente()
      && state.instrumentSamplerBank && state.instrumentSamplerBank !== "none"
      && hasRealBank;
    if (bandMode) {
      if (bankMismatch && !frenoBanda && typeof loadInstrumentSamplerBank === "function") {
        const targetBank = preferredBanks[0];
        if (targetBank) {
          state.instrumentSamplerBank = targetBank;
          const bankSelect = document.getElementById("instrumentSamplerBank");
          if (bankSelect) bankSelect.value = targetBank;
          loadInstrumentSamplerBank(targetBank, true).then(() => {
            if (Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, targetBank)) {
              applyInstrumentRealPreset(targetBank, {
                loadBank: false,
                autoSwitchPreset: false,
                updateStatus: false,
              }).catch(() => {});
            }
          }).catch(() => {});
          actions += 1;
        }
      }
      if (state.instrumentPreset === "mic-sample" && !hasRealSamplerLoaded) {
        state.instrumentPreset = fallbackPreset;
        const select = document.getElementById("instrumentSelect");
        if (select) select.value = state.instrumentPreset;
        actions += 1;
      }
      if (!hasRealSamplerLoaded && ["rock", "punk", "reggae", "ska"].includes(genreKey)) {
        const preferredFallback = getSamplerBankFallbackPreset(state.instrumentSamplerBank, genreKey) || fallbackPreset;
        if (state.instrumentPreset !== preferredFallback) {
          state.instrumentPreset = preferredFallback;
          const select = document.getElementById("instrumentSelect");
          if (select) select.value = preferredFallback;
          actions += 1;
        }
        const minVol = clamp(Math.max(
          0.84,
          Number(genreTuning?.minVol) || 0,
          Number(bankTuning?.minVol) || 0,
        ), 0.55, 0.92);
        // Respetar el silencio INTENCIONAL (caza 08-28): si un gobernador/director calló
        // `instrument` a propósito, el guardián de salud no debe resucitarlo — es el
        // mismo contrato que el resto de suelos ("el cero es cero").
        const instrumentCalladoAProposito = typeof window.isChannelSilencioIntencional === "function"
          && window.isChannelSilencioIntencional("instrument");
        if (state.instrumentVol < minVol && !instrumentCalladoAProposito) {
          if (typeof setInstrumentVolume === "function") setInstrumentVolume(minVol);
          else state.instrumentVol = minVol;
          actions += 1;
        }
        const capCandidates = [Number(genreTuning?.scMax), Number(bankTuning?.scMax), 0.32].filter(Number.isFinite);
        const scMax = Math.max(0.15, Math.min(...capCandidates));
        if ((state.sidechainAmount ?? 0.55) > scMax) {
          state.sidechainAmount = scMax;
          const scInput = document.getElementById("sidechain");
          if (scInput) scInput.value = String(state.sidechainAmount);
          state.sidechain = state.sidechainAmount; // FIX dead-call: el ducking vivo lee state.sidechain (smart-ducking/schedule-note); setSidechainAmount nunca existió
          actions += 1;
        }
      }
      if (hasRealSamplerLoaded && state.instrumentPreset !== "mic-sample") {
        state.instrumentPreset = "mic-sample";
        const select = document.getElementById("instrumentSelect");
        if (select) select.value = "mic-sample";
        actions += 1;
      }
      if (hasRealBank && !hasRealSamplerLoaded && typeof loadInstrumentSamplerBank === "function") {
        loadInstrumentSamplerBank(state.instrumentSamplerBank, true).catch(() => {});
        actions += 1;
      }
    } else if (electronicSynthLead) {
      // Lead 100% synth: si arrastró un banco real melódico (cello/violin de otro
      // género), liberar el slot y, si el preset quedó en "mic-sample" (el sample
      // acústico), devolverlo al synth — al rotativo del reroll si lo hay, o al preset
      // de identidad. Así el lead suena synth y VARÍA por canción en vez de un sample fijo.
      if (state.instrumentSamplerBank !== "none") {
        state.instrumentSamplerBank = "none";
        const bankSelect = document.getElementById("instrumentSamplerBank");
        if (bankSelect) bankSelect.value = "none";
        actions += 1;
      }
      if (state.instrumentPreset === "mic-sample") {
        const sessLead = (state.autoComposerSessionLeadGenre === genreKey)
          ? state.autoComposerSessionLeadPreset : null;
        state.instrumentPreset = sessLead || genreIdentity?.fallbackPreset || "supersaw";
        const select = document.getElementById("instrumentSelect");
        if (select) select.value = state.instrumentPreset;
        actions += 1;
      }
    } else if (preferredBanks.length) {
      // Generos con bancos reales pero NO banda (p.ej. arabic=oud/ney): el bloque
      // bandMode de arriba no corre. Si el banco preferido ya esta cargado/cacheado,
      // forzar mic-sample para que el lead use el sample real en vez de quedarse en
      // el fallback synth (arabic.fallbackPreset='pluck'). NO dispara carga nueva
      // (eso lo hace la ruta de entrada/preload), asi que respeta la proteccion movil.
      const realBanks = (typeof INSTRUMENT_REAL_SAMPLER_BANKS !== "undefined") ? INSTRUMENT_REAL_SAMPLER_BANKS : {};
      const preferredRealBank = preferredBanks.find((bankKey) =>
        Object.prototype.hasOwnProperty.call(realBanks, bankKey));
      const sampleBufferReady = (typeof instrumentSampleBuffer !== "undefined") && Boolean(instrumentSampleBuffer);
      const preferredBankAvailable = Boolean(preferredRealBank) && (
        (state.instrumentSamplerBank === preferredRealBank && sampleBufferReady)
        || (typeof isBankCached === "function" && isBankCached(preferredRealBank))
      );
      // NO PELEAR CON LA CAPA (2026-08-12, medido en frontera techno→balkan: este guard
      // escribía `clarinet` y 1 ms después apply-instrument-layer escribía `accordion` —
      // el "saz→violin→clarinet" que se oye en las fronteras). La capa SORTEA entre los
      // preferidos y este guard forzaba EL PRIMERO: dos árbitros legítimos con criterios
      // distintos sobre el mismo slot. Regla nueva: si el banco actual ya es UNO de los
      // preferidos del género (normalizado), la elección de la capa se respeta y aquí
      // solo se asegura mic-sample; el guard solo recoloca cuando el banco es AJENO al
      // género (el arrastre de timbre que motivó este bloque).
      const bancoActualNorm = (typeof normalizeRealSamplerBankKey === "function")
        ? normalizeRealSamplerBankKey(state.instrumentSamplerBank || "none") : String(state.instrumentSamplerBank || "none");
      const actualYaEsPreferido = preferredBanks.some((bankKey) =>
        ((typeof normalizeRealSamplerBankKey === "function") ? normalizeRealSamplerBankKey(bankKey) : bankKey) === bancoActualNorm);
      const frenoGuard = typeof window.bancoInstrumentoCambioReciente === 'function'
        && window.bancoInstrumentoCambioReciente()
        && state.instrumentSamplerBank && state.instrumentSamplerBank !== 'none';
      if (preferredBankAvailable) {
        if (state.instrumentSamplerBank !== preferredRealBank && !actualYaEsPreferido && !frenoGuard) {
          state.instrumentSamplerBank = preferredRealBank;
          const bankSelect = document.getElementById("instrumentSamplerBank");
          if (bankSelect) bankSelect.value = preferredRealBank;
          actions += 1;
        }
        if (state.instrumentPreset !== "mic-sample") {
          state.instrumentPreset = "mic-sample";
          const select = document.getElementById("instrumentSelect");
          if (select) select.value = "mic-sample";
          actions += 1;
        }
      }
    }

    if (hasRealSamplerLoaded) {
      // En instrumentos REALES (guitarra, cuerdas, vientos...) el wavefold/bitcrush/
      // ring suenan a mugre digital ("sucio"), no a overdrive. Recortarlos fuerte y
      // dejar solo `dirt` como saturación musical (overdrive de tubo para rock).
      if (state.instrumentDistort > 0.4 && nudgeRangeValueWithInput("instrumentDistort", 0.32, 0.08)) actions += 1;
      if (state.instrumentFold > 0.12 && nudgeRangeValueWithInput("instrumentFold", 0.08, 0.05)) actions += 1;
      if (state.instrumentCrush > 0.06 && nudgeRangeValueWithInput("instrumentCrush", 0.04, 0.03)) actions += 1;
      if (state.instrumentRing > 0.06 && nudgeRangeValueWithInput("instrumentRing", 0.04, 0.03)) actions += 1;
      if (state.instrumentSampleLength < 0.5 && nudgeRangeValueWithInput("instrumentSampleLength", 0.62, 0.05)) actions += 1;
      const capCandidates = [Number(genreTuning?.scMax), Number(bankTuning?.scMax)].filter(Number.isFinite);
      if (capCandidates.length) {
        const scMax = Math.max(0.15, Math.min(...capCandidates));
        if ((state.sidechainAmount ?? 0.55) > scMax) {
          state.sidechainAmount = scMax;
          const scInput = document.getElementById("sidechain");
          if (scInput) scInput.value = String(state.sidechainAmount);
          state.sidechain = state.sidechainAmount; // FIX dead-call: el ducking vivo lee state.sidechain (smart-ducking/schedule-note); setSidechainAmount nunca existió
          actions += 1;
        }
      }
      const minVol = clamp(Math.max(Number(genreTuning?.minVol) || 0, Number(bankTuning?.minVol) || 0), 0.55, 0.92);
      if (Number.isFinite(minVol) && minVol > 0 && state.instrumentVol < minVol) {
        if (typeof setInstrumentVolume === "function") setInstrumentVolume(minVol);
        else state.instrumentVol = minVol;
        actions += 1;
      }
    }
  
    if (Number.isFinite(state.instrumentOctave)) {
      let maxOct = 5;
      let minOct = 3;
      if (state.instrumentSamplerBank === "bass-electric") {
        minOct = 2;
        maxOct = 3;
      } else if (state.instrumentSamplerBank === "trumpet") {
        minOct = 4;
        maxOct = 5;
      } else if (state.instrumentSamplerBank === "cello") {
        minOct = 3;
        maxOct = 4;
      }
      const safeOct = Math.max(minOct, Math.min(maxOct, Number(state.instrumentOctave)));
      if (safeOct !== state.instrumentOctave) {
        state.instrumentOctave = safeOct;
        const octInput = document.getElementById("instrumentOctave");
        if (octInput) octInput.value = String(safeOct);
        actions += 1;
      }
    }
  
    if (actions > 0 && options.logDebug && state.autoComposerDebugEnabled) {
      console.log(`[Auto DJ] InstGuard: ${actions} correcciones`);
    }
    if (actions > 0) {
      state.autoComposerBarsSinceInstrumentChange = 0;
      autoComposerInstrumentGuardCooldownCycles = actions >= 3 ? 3 : 2;
    }
    return actions;
  }

  window.runAutoComposerInstrumentHealthGuard = runAutoComposerInstrumentHealthGuard;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runAutoComposerInstrumentHealthGuard cargado');
})();

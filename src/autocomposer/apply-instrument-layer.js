/**
 * AUTO-MIGRATED: applyAutoComposerInstrumentLayer (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 5 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-instrument-layer') : Math.random());

  // ¿Suena una cara de fusión cuyo solista es un sinte? Lo dice el resolvedor de instrumentos, no una lista de caras.
  function caraDeSinteDeFusion() {
    if (window.FUSION_SINTE_SIN_BANCO === false || String(window.state?.autoComposerGenre || '').toLowerCase() !== 'fusion') return false;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (!receta || !receta.lead || typeof window.resolveInstrumentId !== 'function') return false;
    if (receta.vozCruzada || receta.guitarraDelRiff || (receta.banda || []).includes('instrument')) return false;
    const resuelto = window.resolveInstrumentId(String(receta.lead), { trackId: 'lead', genre: 'fusion' });
    return Boolean(resuelto) && resuelto.kind !== 'real-bank';
  }

  function applyAutoComposerInstrumentLayer(profile, intensity, options = {}) {
    if (!profile) return false;
    const allowRootChange = options.allowRootChange !== false;
    const skipClipGeneration = options.skipClipGeneration === true;
    const forcedRoot = Number.isFinite(Number(options.forcedRoot)) ? Number(options.forcedRoot) : null;
    const minPhraseBars = Math.max(1, Math.round(Number(options.minPhraseBars) || 0));
    const fidelityMode = normalizeAutoDjGenreFidelity(state.autoComposerGenreFidelity);
    const strictGenreFidelity = fidelityMode === "strict";
    const songForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto";
    const songFormForced = songForm !== "auto";
    const bandLikeMode = AUTO_COMPOSER_REAL_BAND_GENRES.has(state.autoComposerGenre) || songFormForced;
    const electronicGenre = !bandLikeMode && typeof window.isElectronicGenre === "function"
      ? window.isElectronicGenre(state.autoComposerGenre)
      : false;
    const sectionName = getArrangementForStep(state.playbackStepCounter)?.name || "Verse";
    const sectionKey = getAutoComposerSectionKey(sectionName);
    const sectionRoleSpec = AUTO_COMPOSER_REAL_BAND_SECTION_ROLES[state.autoComposerGenre]?.[sectionKey]
      || AUTO_COMPOSER_REAL_BAND_SECTION_ROLES[state.autoComposerGenre]?.loop
      || null;
    if (sectionRoleSpec?.role) state.autoComposerInstrumentRole = sectionRoleSpec.role;
  
    // Auto-cargar banco real según género y sección para acercar el timbre a instrumentos de banda.
    // Obtener identidad de instrumento principal del género para priorización
    const genreInstrumentIdentity = AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[state.autoComposerGenre] || null;
    // Banco lead rotatorio por canción (reroll-song-variation): si hay uno
    // elegido para esta canción y es un banco real válido, manda sobre el
    // primaryBank fijo de la identidad → el lead rota entre la paleta del género
    // en vez de ser siempre el mismo timbre. Si no, se usa el primaryBank fijo.
    // El slot melódico (lead) NUNCA debe ser un banco de BAJO: el bajo tiene su
    // propio track (synth nativo). Varios géneros pedían bass-electric como
    // "lead" (dnb/dubstep/trap/techhouse/acid/minimal...) y la melodía sonaba a
    // un bajo eléctrico limpio y grave. Se excluye del lead → cae a otro banco
    // melódico o al preset synth del género (reese/sub/acid).
    const MELODIC_EXCLUDED_BANKS = new Set(["bass-electric", "upright-bass"]);
    // MODO ÓRBITA (virtual sobre ingravidez): lead SIEMPRE synth sideral — ni el
    // primaryBank de la identidad (harp) ni los bancos por sección (flute/kalimba)
    // deben cargarse ("las flautas suenan muy terrenales"). Mismo tratamiento que
    // electronicSynthLead más abajo: bancos preferidos vacíos → slot a "none" →
    // el preset synth de la paleta de la receta (orbita-*) gobierna el timbre.
    const orbitaSynthLead = state.autoComposerGenre === "ingravidez"
      && typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode();
    const sessionLeadMatchesGenre = state.autoComposerSessionLeadGenre === state.autoComposerGenre;
    const sessionLeadBank = sessionLeadMatchesGenre ? state.autoComposerSessionLeadBank : null;
    const sessionLeadPreset = sessionLeadMatchesGenre ? state.autoComposerSessionLeadPreset : null;
    const rawPrimaryBank = (sessionLeadBank && sessionLeadBank !== "none"
      && Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, sessionLeadBank))
      ? sessionLeadBank
      : (genreInstrumentIdentity?.primaryBank || null);
    const caraDeSinte = caraDeSinteDeFusion();   // sin esto, el banco principal del género (guitarra eléctrica) entraba por aquí
    const identityPrimaryBank = (orbitaSynthLead || caraDeSinte || (rawPrimaryBank && MELODIC_EXCLUDED_BANKS.has(rawPrimaryBank)))
      ? null
      : rawPrimaryBank;
  
    // DEBUG: Log de identidad de instrumento del género (reducido para evitar spam)
    // Solo logear cuando cambie el género
    if (genreInstrumentIdentity && state._lastLoggedAutoDjGenre !== state.autoComposerGenre) {
      state._lastLoggedAutoDjGenre = state.autoComposerGenre;
      if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
        console.log(`[Auto DJ Identidad] Género: ${state.autoComposerGenre} | Primary: ${identityPrimaryBank} | Fallback: ${genreInstrumentIdentity.fallbackPreset} | MinVol: ${genreInstrumentIdentity.minVol} | ScMax: ${genreInstrumentIdentity.scMax}`);
      }
    }
    let preferredBanks = getAutoComposerPreferredRealBanks(state.autoComposerGenre, sectionKey, sectionRoleSpec);
    // Priorizar el instrumento principal de la identidad del género si existe y está disponible
    if (identityPrimaryBank && Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, identityPrimaryBank)) {
      if (!preferredBanks.includes(identityPrimaryBank)) {
        preferredBanks = [identityPrimaryBank, ...preferredBanks];
      } else {
        preferredBanks = [identityPrimaryBank, ...preferredBanks.filter(b => b !== identityPrimaryBank)];
      }
    }
    const bassRoleStrict = sectionRoleSpec?.role === "bass" && isAutoComposerBassHeavyGenre(state.autoComposerGenre);
    if (bassRoleStrict && preferredBanks.includes("bass-electric")) {
      preferredBanks = ["bass-electric", ...preferredBanks.filter((bankKey) => bankKey !== "bass-electric")];
    }
    if (strictGenreFidelity && (state.autoComposerGenre === "reggae" || state.autoComposerGenre === "ska")) {
      const basePriority = ["guitar-spanish", "bass-electric"];
      const colorPriority = ["trumpet", "accordion", "accordion-real"];
      const baseBanks = basePriority.filter((bank) => preferredBanks.includes(bank));
      const colorBanks = colorPriority.filter((bank) => preferredBanks.includes(bank));
      if (sectionKey === "drop" || sectionKey === "verse" || sectionKey === "loop") {
        preferredBanks = [...baseBanks, ...colorBanks];
      } else if (sectionKey === "build") {
        preferredBanks = [...baseBanks, ...colorBanks];
      } else {
        preferredBanks = [...baseBanks, ...colorBanks];
      }
    }
    // Excluir bancos de bajo del lead melódico (ver nota arriba). Se aplica tras
    // todas las priorizaciones, incluido el bloque bassRoleStrict que los reañadía.
    preferredBanks = preferredBanks.filter((bankKey) => !MELODIC_EXCLUDED_BANKS.has(bankKey));

    // Géneros sin bancos reales (techno/hardtechno/industrial → lead 100% synth):
    // si no hay ningún banco preferido, liberar el slot melódico ("none") para
    // que NO suene un sample heredado del género anterior (que además clamparía
    // los agudos). Así el lead cae al preset synth brillante del pool electrónico.
    // Géneros electrónicos de LEAD 100% SYNTH (sin primaryBank pero CON preset synth
    // de identidad, p.ej. psytrance→supersaw): el slot melódico NO debe usar ningún
    // banco real. Las tablas de bancos por género/sección les ofrecían cuerdas
    // (violin/cello) que, una vez cargadas, forzaban preset "mic-sample" y TAPABAN el
    // synth ROTATIVO del reroll (supersaw/acid/lead/...) → el lead sonaba SIEMPRE igual
    // (monótono, "siempre el mismo timbre/instrumento"). Se vacían sus bancos preferidos
    // para que ni se carguen ni se mantengan, y el lead caiga al pool synth que rota por
    // canción. (Los electrónicos con banco real propio definen primaryBank y no entran.)
    const electronicSynthLead = electronicGenre && !identityPrimaryBank
      && Boolean(genreInstrumentIdentity?.fallbackPreset);
    // LAS CARAS DE SINTE DE FUSIÓN (2026-12-27, medido en raiz-tribal: a mitad de canción la música se hundía 12 dB en los
    // medios). Fusión reparte este hueco entre trompeta, clavinet y guitarra eléctrica aunque la cara no los toque, y el hueco
    // manda en los efectos COMPARTIDOS: al salir la guitarra, todos los sintes pasaban por su pantalla de ampli y la
    // distorsión caía a la mitad. Si el solista de la cara es un sinte, el hueco queda libre toda la canción.
    if (electronicSynthLead || orbitaSynthLead || caraDeSinte) preferredBanks = [];
    if (preferredBanks.length === 0 && state.instrumentSamplerBank !== "none") {
      state.instrumentSamplerBank = "none";
      const bankSelectReset = document.getElementById("instrumentSamplerBank");
      if (bankSelectReset) bankSelectReset.value = "none";
    }
    const roleFavored = preferredBanks.filter((bankKey) => Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, bankKey));
    const strictRhythmSection = strictGenreFidelity
      && (state.autoComposerGenre === "reggae" || state.autoComposerGenre === "ska")
      && (sectionKey === "drop" || sectionKey === "verse" || sectionKey === "loop");
    // Si hay un instrumento principal de género y el actual NO es ese, forzar el cambio.
    // Comparar NORMALIZADO: primaryBank suele declararse con el alias corto ("accordion")
    // y el estado lleva el canónico ("accordion-real") — sin normalizar, "cambiaba" al
    // mismo banco en cada pasada.
    const normalizaBanco = (typeof normalizeRealSamplerBankKey === "function")
      ? normalizeRealSamplerBankKey : ((x) => String(x || "none"));
    const needsPrimaryBankSwitch = identityPrimaryBank
      && normalizaBanco(state.instrumentSamplerBank || "none") !== normalizaBanco(identityPrimaryBank)
      && Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, identityPrimaryBank);
    const keepCurrentRoleBank = bandLikeMode
      && roleFavored.length
      && roleFavored.includes(state.instrumentSamplerBank)
      && (!bassRoleStrict || state.instrumentSamplerBank === "bass-electric")
      && (!strictRhythmSection || ["guitar-spanish", "bass-electric"].includes(state.instrumentSamplerBank))
      && state.autoComposerPhraseBarsLeft > Math.max(1, Math.round(minPhraseBars * 0.5))
      && !needsPrimaryBankSwitch; // No mantener si necesita cambiar al banco principal del género
    const targetPool = keepCurrentRoleBank ? [state.instrumentSamplerBank] : preferredBanks;
    let targetBanks = targetPool.filter((bankKey) => Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, bankKey));
    if (strictGenreFidelity && AUTO_COMPOSER_REAL_BAND_GENRES.has(state.autoComposerGenre)) {
      const guitarLeadGenres = new Set(["rock", "punk", "metal", "pop", "reggae", "ska"]);
      const sectionNeedsRhythmAnchor = sectionKey === "verse" || sectionKey === "drop" || sectionKey === "loop";
      if (guitarLeadGenres.has(state.autoComposerGenre) && sectionNeedsRhythmAnchor) {
        const anchorOrder = state.autoComposerGenre === "reggae" || state.autoComposerGenre === "ska"
          ? ["guitar-spanish", "bass-electric", "guitar-electric"]
          : ["guitar-electric", "bass-electric", "guitar-spanish"];
        const anchors = anchorOrder.filter((bank) => targetBanks.includes(bank));
        const colors = targetBanks.filter((bank) => !anchors.includes(bank));
        if (anchors.length) targetBanks = [...anchors, ...colors];
      }
    }
    // Comparar NORMALIZADO: "accordion" y "accordion-real" son el mismo banco (alias), y
    // sin esto la capa "cambiaba" del alias al canónico — escritura y recarga de balde.
    const bancoActualNormalizado = (typeof normalizeRealSamplerBankKey === "function")
      ? normalizeRealSamplerBankKey(state.instrumentSamplerBank || "none") : String(state.instrumentSamplerBank || "none");
    const currentBankInTarget = targetBanks.some((bankKey) =>
      ((typeof normalizeRealSamplerBankKey === "function") ? normalizeRealSamplerBankKey(bankKey) : bankKey) === bancoActualNormalizado);
    // Si necesita cambiar al banco principal del género, forzar esa selección
    // FRENO DE CADENCIA (ver sampler-bank-loading): con el banco recién cambiado y un
    // banco real puesto, esta capa no vuelve a rotar — su sorteo era una de las tres
    // manos del churn medido por eval:fronteras.
    const frenoLayer = typeof window.bancoInstrumentoCambioReciente === 'function'
      && window.bancoInstrumentoCambioReciente()
      && state.instrumentSamplerBank && state.instrumentSamplerBank !== 'none';
    let selectedBank;
    if (needsPrimaryBankSwitch && !frenoLayer) {
      selectedBank = identityPrimaryBank;
    } else if (currentBankInTarget || frenoLayer) {
      selectedBank = null;
    } else {
      selectedBank = (strictGenreFidelity || bassRoleStrict) && targetBanks.length
        ? targetBanks[0]
        : targetBanks[Math.floor(tiradaDelCompas() * targetBanks.length)];
    }
    const shouldLoadRealBank = Boolean(selectedBank
      && state.autoComposerRealInstrumentsEnabled !== false
      && typeof loadInstrumentSamplerBank === "function");
  
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
      const bankLogLine = `[Auto DJ Banco] Actual: ${state.instrumentSamplerBank} | Target: [${targetBanks.join(", ")}] | Seleccionado: ${selectedBank || "(mantener actual)"} | Cargar: ${shouldLoadRealBank}`;
      const bankNow = performance.now();
      if (bankLogLine !== autoDjBankLogSignature || (bankNow - autoDjBankLogAt) > 4000) {
        console.log(bankLogLine);
        autoDjBankLogSignature = bankLogLine;
        autoDjBankLogAt = bankNow;
      }
    }
  
    if (shouldLoadRealBank) {
      // FIX: Actualizar estado INMEDIATAMENTE para que triggerInstrumentOneShotAt lo vea
      // mientras el banco se carga de forma asíncrona
      state.instrumentSamplerBank = selectedBank;
      const bankSelect = document.getElementById("instrumentSamplerBank");
      if (bankSelect) bankSelect.value = selectedBank;
  
      // Cargar banco de forma asíncrona y aplicar su preset real para evitar timbre sintético.
      loadInstrumentSamplerBank(selectedBank, true).then(() => {
        // El género pudo rotar mientras el banco cargaba (la carga abortada resuelve
        // normal, no rechaza); no estampar el preset/FX del banco ya obsoleto sobre
        // el nuevo género ("arrastra el timbre anterior").
        if (state.instrumentSamplerBank !== selectedBank) return;
        if (Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, selectedBank)) {
          applyInstrumentRealPreset(selectedBank, {
            loadBank: false,
            autoSwitchPreset: false,
            updateStatus: false,
          }).catch(() => {});
        }
        console.log(`[Auto DJ] Banco de instrumento cargado: ${selectedBank}`);
      }).catch((err) => {
        console.warn(`[Auto DJ] Error cargando banco ${selectedBank}:`, err);
        updateInstrumentMicStatus(`Sampler de micro: error al cargar ${selectedBank}.`, true);
        // Aplicar fallbackPreset de la identidad del género si está definido
        const fallbackPreset = genreInstrumentIdentity?.fallbackPreset;
        if (fallbackPreset && typeof applyInstrumentPreset === "function") {
          state.instrumentPreset = fallbackPreset;
          const select = document.getElementById("instrumentSelect");
          if (select) select.value = fallbackPreset;
          console.log(`[Auto DJ] Usando preset fallback de identidad: ${fallbackPreset}`);
        }
      });
    }
  
    const hasRealSamplerLoaded = state.instrumentSamplerBank !== "none"
      && Object.prototype.hasOwnProperty.call(INSTRUMENT_REAL_SAMPLER_BANKS, state.instrumentSamplerBank)
      && Boolean(instrumentSampleBuffer);
    const strictPreferredBank = strictGenreFidelity && preferredBanks.length ? preferredBanks[0] : "";
    if (strictGenreFidelity && bandLikeMode && !hasRealSamplerLoaded && strictPreferredBank && typeof loadInstrumentSamplerBank === "function") {
      loadInstrumentSamplerBank(strictPreferredBank, true).then(() => {
        // Igual que arriba: si el género rotó durante la carga, no reforzar con el
        // banco del género anterior.
        if (state.instrumentSamplerBank !== strictPreferredBank) return;
        if (Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, strictPreferredBank)) {
          applyInstrumentRealPreset(strictPreferredBank, {
            loadBank: false,
            autoSwitchPreset: false,
            updateStatus: false,
          }).catch(() => {});
        }
        console.log(`[Auto DJ] Banco principal reforzado: ${strictPreferredBank}`);
      }).catch((err) => {
        console.warn(`[Auto DJ] Error reforzando banco ${strictPreferredBank}:`, err);
        updateInstrumentMicStatus(`Sampler de micro: no se pudo reforzar ${strictPreferredBank}.`, true);
        // Aplicar fallbackPreset de la identidad del género si está definido
        const fallbackPreset = genreInstrumentIdentity?.fallbackPreset;
        if (fallbackPreset) {
          state.instrumentPreset = fallbackPreset;
          const select = document.getElementById("instrumentSelect");
          if (select) select.value = fallbackPreset;
          console.log(`[Auto DJ] Usando preset fallback de identidad: ${fallbackPreset}`);
        }
      });
    }
    const realBankPending = Boolean((shouldLoadRealBank || (strictGenreFidelity && bandLikeMode && Boolean(strictPreferredBank))) && !hasRealSamplerLoaded);
    if (hasRealSamplerLoaded && Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, state.instrumentSamplerBank)) {
      applyInstrumentRealPreset(state.instrumentSamplerBank, {
        loadBank: false,
        autoSwitchPreset: false,
        updateStatus: false,
      }).catch(() => {});
    }
    // NUEVO: Pool de presets oscuros/agresivos para géneros electrónicos
    // Combina el fallbackPreset principal con los altPresets para variedad
    const identityAltPresets = genreInstrumentIdentity?.altPresets || [];
    const identityPresetPool = genreInstrumentIdentity?.fallbackPreset
      ? [genreInstrumentIdentity.fallbackPreset, ...identityAltPresets]
      : identityAltPresets;
    // También usar AUTO_COMPOSER_ELECTRONIC_SYNTH_FALLBACK_PRESETS si está disponible
    const electronicFallbacks = AUTO_COMPOSER_ELECTRONIC_SYNTH_FALLBACK_PRESETS?.[state.autoComposerGenre] || [];
    const combinedElectronicPool = [...new Set([...identityPresetPool, ...electronicFallbacks])];
  
    const synthFallbackPool = orbitaSynthLead
      // ÓRBITA: la identidad de ingravidez ofrece 'flute'/'glass' (terrenales);
      // antes del primer sorteo de canción, el pool ya debe ser la paleta sideral.
      ? ['orbita-bleep', 'orbita-baliza', 'orbita-modem', 'orbita-bloop']
      : (bandLikeMode
        ? (AUTO_COMPOSER_BAND_SYNTH_FALLBACK_PRESETS[state.autoComposerGenre] || profile.presets || [])
        : (combinedElectronicPool.length > 0 ? combinedElectronicPool : (profile.presets || [])));
    const bankHint = strictPreferredBank || selectedBank || state.instrumentSamplerBank;
    // Usar fallbackPreset de la identidad del género si está definido
    // NUEVO: Seleccionar aleatoriamente entre fallbackPreset y altPresets para variedad
    const identityFallbackPreset = identityPresetPool.length > 0
      ? pickRandomEntry(identityPresetPool, null)
      : (genreInstrumentIdentity?.fallbackPreset || null);
    const bandFallbackPreset = identityFallbackPreset || getSamplerBankFallbackPreset(bankHint, state.autoComposerGenre);
    const pickSynthPreset = () => {
      if (!electronicGenre) return pickRandomEntry(synthFallbackPool, state.instrumentPreset);
      const pool = synthFallbackPool.filter((entry) => entry && entry !== state.instrumentPreset);
      return pickRandomEntry(pool.length ? pool : synthFallbackPool, state.instrumentPreset);
    };
    let preset = hasRealSamplerLoaded
      ? "mic-sample"
      : (realBankPending
        // Mientras el banco real CARGA (p.ej. al entrar a arabic desde un género
        // synth): si todavía hay un sample cargado (el del banco anterior), seguir
        // con "mic-sample" en vez de meter un preset SYNTH → quita el blip sintético
        // de ~1-2 compases en los cambios de instrumento/género ("se atasca en synth
        // a veces"). Solo si no hay ningún buffer (primerísima carga) cae al synth.
        ? (instrumentSampleBuffer
            ? "mic-sample"
            : (bandLikeMode ? bandFallbackPreset : state.instrumentPreset))
        : (strictGenreFidelity && bandLikeMode
          ? bandFallbackPreset
          // En banda se mantiene el lead de sesión por coherencia. En electrónica
          // se rota dentro del pool del género cuando el plan permite cambio de
          // instrumento; si no, el mismo preset bloqueaba todo el tema.
          : ((!electronicGenre && sessionLeadPreset) || pickSynthPreset())));
  
    // Si hay banco real seleccionado pero no se cargó buffer, usar preset del género
    // SIMPLIFICADO: La selección aleatoria de synthFallbackPool ya incluye los presets del género
    // Solo forzar fallback si el preset actual no es válido para el género
    if (!hasRealSamplerLoaded && state.instrumentSamplerBank !== "none") {
      // Solo sobrescribir si el preset seleccionado no está en el pool del género
      const presetIsValidForGenre = combinedElectronicPool.includes(preset) || synthFallbackPool.includes(preset);
      if (!presetIsValidForGenre) {
        preset = getSamplerBankFallbackPreset(state.instrumentSamplerBank, state.autoComposerGenre);
      }
    }
    if (preset === "mic-sample" && !instrumentSampleBuffer) {
      // Priorizar fallback de identidad del género si existe, evitando selección aleatoria
      preset = identityFallbackPreset || (bandLikeMode ? bandFallbackPreset : getSamplerBankFallbackPreset(state.instrumentSamplerBank, state.autoComposerGenre));
    }
    if (preset) {
      state.instrumentPreset = preset;
      const select = document.getElementById("instrumentSelect");
      if (select) select.value = preset;
    }
    // Amp-sim: activar/bypassear el cabinet y recalcular la curva de distorsión
    // (alta ganancia si es guitarra eléctrica) según el timbre actual.
    if (typeof window.setInstrumentCabinet === "function") {
      window.setInstrumentCabinet(state.instrumentSamplerBank, state.instrumentPreset);
    }
    if (typeof window.setInstrumentDistort === "function") {
      window.setInstrumentDistort(state.instrumentDistort);
    }

    const tunedBankKey = normalizeRealSamplerBankKey(state.instrumentSamplerBank || bankHint || "none");
    const bankTuning = AUTO_COMPOSER_INSTRUMENT_BANK_TUNING[tunedBankKey] || null;
    const genreTuning = AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING[state.autoComposerGenre] || null;
  
    // Asegurar volumen mínimo de instrumentos para que se oigan sobre las bases
    // Usar identidad de género ya obtenida al inicio de la función (genreInstrumentIdentity)
    const identityMinVol = genreInstrumentIdentity?.minVol || 0;
    const identityScMax = genreInstrumentIdentity?.scMax || 1;
    const minInstrumentVol = strictGenreFidelity && identityMinVol > 0 ? identityMinVol : 0.65;
    const tunedMinVol = clamp(Math.max(
      minInstrumentVol,
      Number(genreTuning?.minVol) || 0,
      Number(bankTuning?.minVol) || 0,
      identityMinVol,
    ), 0.55, 0.92);
    if (state.instrumentVol < tunedMinVol) {
      if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
        console.log(`[Auto DJ Vol] Subiendo vol de ${state.instrumentVol.toFixed(2)} a ${tunedMinVol.toFixed(2)} (identityMin: ${identityMinVol})`);
      }
      if (typeof setInstrumentVolume === "function") setInstrumentVolume(tunedMinVol);
      else state.instrumentVol = tunedMinVol;
    }
    const sidechainCapCandidates = [Number(genreTuning?.scMax), Number(bankTuning?.scMax), identityScMax].filter(Number.isFinite);
    const tunedSidechainCap = sidechainCapCandidates.length ? Math.max(0.15, Math.min(...sidechainCapCandidates)) : null;
    if (tunedSidechainCap !== null && (state.sidechainAmount ?? 0.55) > tunedSidechainCap) {
      if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
        console.log(`[Auto DJ SC] Reduciendo sidechain de ${(state.sidechainAmount ?? 0.55).toFixed(2)} a ${tunedSidechainCap.toFixed(2)} (identityScMax: ${identityScMax})`);
      }
      state.sidechainAmount = tunedSidechainCap;
      const scInput = document.getElementById("sidechain");
      if (scInput) scInput.value = String(state.sidechainAmount);
      state.sidechain = state.sidechainAmount; // FIX dead-call: el ducking vivo lee state.sidechain; setSidechainAmount nunca existió
    }
    if (hasRealSamplerLoaded && bankTuning) {
      if (Number.isFinite(bankTuning.sampleLength) && state.instrumentSampleLength < bankTuning.sampleLength) {
        state.instrumentSampleLength = clamp(bankTuning.sampleLength, 0, 1);
        const input = document.getElementById("instrumentSampleLength");
        if (input) input.value = String(state.instrumentSampleLength);
      }
      if (Number.isFinite(bankTuning.samplePunch) && state.instrumentSamplePunch < bankTuning.samplePunch) {
        state.instrumentSamplePunch = clamp(bankTuning.samplePunch, 0, 1);
        const input = document.getElementById("instrumentSamplePunch");
        if (input) input.value = String(state.instrumentSamplePunch);
      }
      if (Number.isFinite(bankTuning.sampleHumanize) && state.instrumentSampleHumanize < bankTuning.sampleHumanize) {
        state.instrumentSampleHumanize = clamp(bankTuning.sampleHumanize, 0, 1);
        const input = document.getElementById("instrumentSampleHumanize");
        if (input) input.value = String(state.instrumentSampleHumanize);
      }
    }
  
    const octavePool = hasRealSamplerLoaded
      ? (state.instrumentSamplerBank === "bass-electric"
        ? [2, 3]
        : (state.instrumentSamplerBank === "trumpet"
          ? [4, 5]
          : (state.instrumentSamplerBank === "cello" ? [3, 4] : [3, 4, 5])))
      : profile.octaves;
    const octave = pickRandomEntry(octavePool, state.instrumentOctave);
    if (Number.isFinite(octave)) {
      state.instrumentOctave = Math.max(2, Math.min(6, Number(octave)));
      const input = document.getElementById("instrumentOctave");
      if (input) input.value = String(state.instrumentOctave);
    }
  
    let chordPool = profile.chordModes;
    let arpPool = profile.arpRates;
    if (bandLikeMode) {
      // Chord pools específicos por género para modo banda real
      if (state.autoComposerGenre === "punk") {
        // Punk: power chords rápidos y agresivos
        chordPool = ["power", "power5", "power", "minor"];
        arpPool = ["off", "off", "off", "1/8"];
      } else if (state.autoComposerGenre === "rock") {
        // Rock: power chords con variedad
        chordPool = ["power", "power5", "minor", "power"];
        arpPool = ["off", "off", "1/8"];
      } else if (state.autoComposerGenre === "metal") {
        // Metal: power chords oscuros y pesados
        chordPool = ["power", "power5", "octave", "power"];
        arpPool = ["off", "off", "1/16"];
      } else if (state.autoComposerGenre === "reggae") {
        // Reggae: acordes cálidos, maj7, ritmo relajado sin arpegios
        chordPool = ["off", "maj7", "sus4", "major"];
        arpPool = ["off"];
      } else if (state.autoComposerGenre === "ska") {
        // Ska: acordes brillantes, upbeat, arpegios ocasionales
        chordPool = ["off", "maj7", "sus2", "major"];
        arpPool = ["off", "1/8"];
      } else if (state.autoComposerGenre === "pop") {
        // Pop: acordes amigables, progresiones clásicas
        chordPool = ["major", "maj7", "sus2", "minor"];
        arpPool = ["off", "1/8"];
      } else if (state.autoComposerGenre === "reggaeton") {
        // Reggaeton: menores, ritmo dembow
        chordPool = ["minor", "off", "sus2"];
        arpPool = ["off", "off", "1/8"];
      } else if (state.autoComposerGenre === "synthwave") {
        // Synthwave: menores, maj7 retrofuturistas
        chordPool = ["minor", "maj7", "sus2", "minor"];
        arpPool = ["1/8", "off", "1/16"];
      } else if (state.autoComposerGenre === "drill") {
        // Drill: menores oscuros, tensión
        chordPool = ["minor", "off", "sus2", "off"];
        arpPool = ["off", "off", "1/8"];
      } else if (state.autoComposerGenre === "afrobeats") {
        // Afrobeats: mayores cálidos, groove
        chordPool = ["major", "maj7", "off", "sus4"];
        arpPool = ["off", "1/8"];
      } else if (state.autoComposerGenre === "hardcore") {
        // Hardcore: power chords agresivos
        chordPool = ["power", "power5", "minor", "power"];
        arpPool = ["off", "off", "1/16"];
      }
    }
    state.chordMode = pickRandomEntry(chordPool, state.chordMode);
    state.arpRate = pickRandomEntry(arpPool, state.arpRate);
    const chordModeEl = document.getElementById("chordMode");
    const arpRateEl = document.getElementById("arpRate");
    if (chordModeEl) chordModeEl.value = state.chordMode;
    if (arpRateEl) arpRateEl.value = state.arpRate;
  
    // LA SALA CAMBIA CON LA CANCIÓN (2026-08-15, oído: "el sonido es muy estable, todas las
    // canciones suenan igual"). Hasta hoy el reverb salía de reverbMin/Max interpolados por
    // INTENSIDAD, y nada más: dos canciones del mismo género con energía parecida sonaban
    // en exactamente la misma sala, siempre. En los géneros acústicos —flamenco, celta,
    // árabe, orquestal: los veinte de la familia `world`— eso es media identidad del sonido,
    // porque ahí no hay filtro que se mueva (band y world llevan cutoff 0 desde el oído del
    // 07-27: un barrido sobre una guitarra suena a wah mal puesto, no a mezcla viva).
    // Cambiar de sala es lo que un productor hace de verdad entre tomas y NO toca el timbre
    // del instrumento: la misma guitarra en un cuarto seco o en una iglesia.
    // Determinista por (género, canción) como el resto de sorteos de la casa, y acotado
    // ±25%: la diferencia entre una toma cercana y una con aire, no entre un salón y una
    // catedral. Todo lo de después sigue mandando — el tope del folk, el lerp del banco y
    // el clamp final a 0,8 —, así que esto no puede mandar a nadie al fondo.
    let factorSalaDeLaCancion = 1;
    const generoSala = String(state.autoComposerGenre || '').toLowerCase();
      const cancionSala = Math.abs(Number(state.autoComposerSongCounter) || 0);
      if (window.StrudelPatterns && typeof window.StrudelPatterns.mulberry32 === 'function') {
        const rngSala = window.StrudelPatterns.mulberry32(
          window.StrudelPatterns.hashSeed(generoSala, cancionSala, 'sala-de-la-cancion'));
        factorSalaDeLaCancion = 0.75 + rngSala() * 0.5;   // 0,75 .. 1,25
      }
    const baseReverbTarget = (profile.reverbMin + (profile.reverbMax - profile.reverbMin) * intensity)
      * (Number(genreTuning?.reverbMul) || 1) * factorSalaDeLaCancion;
    const reverbTarget = Number.isFinite(Number(bankTuning?.reverb))
      ? lerp(baseReverbTarget, Number(bankTuning.reverb), hasRealSamplerLoaded ? 0.6 : 0.35)
      : baseReverbTarget;
    // GUARDIA anti-NaN (2026-07-31): un perfil sin reverbMin/Max producía NaN, que
    // clamp NO detiene (Math.min con NaN = NaN) y el AudioParam de abajo LANZA →
    // el arranque del género entero moría por un campo ausente (balkanbeats/asiandub/
    // gypsyswing). El dato ya se completa en el perfil; esta guardia es la red: un
    // campo roto degrada a un reverb neutro, nunca tira el audio.
    state.instrumentReverb = Number.isFinite(reverbTarget) ? clamp(reverbTarget, 0, 0.8) : 0.25;
    // SOLISTA FOLK AL FRENTE: en celta el reverb de la receta (hasta 0.46) bañaba al solista
    // (fiddle/gaita/whistle) y lo mandaba al fondo ("la gaita y el violín suenan lejos"). El folk
    // es música de solista presente, seca, no de catedral. Topamos su reverb para acercarlo —
    // sigue habiendo aire, pero ya no "lejano". Tunable: window.FOLK_LEAD_REVERB_MAX (=0 lo deja seco).
    const genreNowForReverb = String((state && state.autoComposerGenre) || "").toLowerCase();
    if (/^(celtic|celta)$/.test(genreNowForReverb)) {
      const folkLeadReverbMax = Number.isFinite(Number(window.FOLK_LEAD_REVERB_MAX))
        ? Number(window.FOLK_LEAD_REVERB_MAX) : 0.22;
      if (state.instrumentReverb > folkLeadReverbMax) state.instrumentReverb = folkLeadReverbMax;
    }
    const reverbInput = document.getElementById("instrumentReverb");
    if (reverbInput) reverbInput.value = String(state.instrumentReverb);
    if (instrumentReverbSend) instrumentReverbSend.gain.value = state.instrumentReverb;

    // En géneros de banda, esta capa se sigue usando para escoger banco/preset,
    // volumen mínimo y FX. Pero no debe volver a recomponer state.clipNotes si el
    // BandComposer ya acaba de publicar riffs y sincronizar el arrangement.
    if (skipClipGeneration) {
      const instrumentFxBlend = hasRealSamplerLoaded
        ? (bandLikeMode ? (0.45 + intensity * 0.35) : (0.4 + intensity * 0.4))
        : (0.5 + intensity * 0.4);
      applyAutoComposerInstrumentEffects(profile, intensity, instrumentFxBlend);
      // EL BUFFER DE BANDA NO ENVEJECE (2026-08-22). En banda este atajo NUNCA regeneraba
      // state.clipNotes (el comentario de arriba supone que el BandComposer lo publica, y no
      // lo hace): keys/pad por la ruta ClipNotes leían el buffer heredado de otro género u
      // otra tónica y lo transponían contra la tónica actual → el órgano de rock un acorde
      // por detrás del bajo y la guitarra (38 % de compases, detector bajo-fuera-de-tono).
      // Si la tónica no es la sellada, se reconstruye el buffer sobre ella. Barato, y solo
      // cuando cambia (canción nueva, modulación del plan tonal).
      const rootActual = Number(state.autoComposerPhraseRoot);
      if (Number.isFinite(rootActual) && Number(state.clipNotesRoot) !== rootActual
          && typeof buildAutoComposerClipFromProfile === 'function') {
        try {
          state.clipNotes = buildAutoComposerClipFromProfile(profile, rootActual, intensity);
          state.clipNotesRoot = rootActual;
        } catch (e) { window.RedDeFallos?.avisar(e, "el buffer viejo sigue valiendo más que ninguno"); }
      }
      return true;
    }

    // GATING phrasePlan: si hay plan activo, NO regeneramos root ni phraseBarsLeft;
    // el plan gobierna ambos. Solo seteamos un fallback inicial si no existia root.
    const phrasePlanActive = typeof window.isPhrasePlanStructurallyLocked === 'function'
      && window.isPhrasePlanStructurallyLocked('lead');
    if (phrasePlanActive && Number.isFinite(state.autoComposerPhraseRoot)) {
      // Nada: el plan ya tiene root y duracion.
    } else if (state.autoComposerPhraseBarsLeft <= 0) {
      const novelty = clamp(Number(state.autoComposerMelodyNovelty) || 0.45, 0, 1);

      // FIX tonal centering: en generos de banda (rock, pop, reggae, blues...)
      // el root deberia mantenerse estable durante TODA la cancion para que
      // las progresiones canonicas (I-V-vi-IV, etc) se oigan como tales.
      // Antes, novelty * 0.5 (hasta 25%) hacia que el root saltara cada
      // 4-8 bars → la misma progresion sonaba en key distinto cada frase
      // → sensacion de "caos armonico" (audit mostraba roots 48→47→50 en rock).
      // FRENO DE MODULACIÓN (2026-08-02, maratón): en no-banda la tónica saltaba por
      // novelty cada pocas frases mientras la ventana de clips solo se reconcilia de
      // 3-6 por tick → medido en sesión larga: clips adyacentes con __genRoot 52/29/50
      // alternando y el bajo fuera del acorde de las otras capas en el 33-64% de los
      // compases (lofi/funk/arabic/asiandub). La modulación debe ser un EVENTO con
      // tiempo de asentarse, no un churn: mínimo de compases desde el último cambio
      // (knob window.ROOT_CHANGE_MIN_BARS, def 16) para la vía de novedad — los
      // cambios forzados (macro/ceremonia/receta) no pasan por aquí.
      const compasesDesdeCambioDeRaiz = Number(state.autoComposerBarsSinceRootChange || 0);
      const minCompasesEntreModulaciones = Number.isFinite(Number(window.ROOT_CHANGE_MIN_BARS))
        ? Math.max(0, Number(window.ROOT_CHANGE_MIN_BARS)) : 16;
      const shouldChangeRoot = allowRootChange
        || !Number.isFinite(state.autoComposerPhraseRoot)
        || forcedRoot !== null
        || (!bandLikeMode && novelty > 0.3
          && compasesDesdeCambioDeRaiz >= minCompasesEntreModulaciones
          // Con plan tonal la casa no deriva: el viaje es un evento (tonal-plan.js).
          && !(typeof window.planTonalActivo === 'function' && window.planTonalActivo())
          && tiradaDelCompas() < novelty * 0.5);
  
      if (shouldChangeRoot) {
        // FIX: en bandLikeMode, si el root ya esta definido, mantenerlo SIEMPRE
        // (incluso si run-bar pasa forcedRoot via macroTargetRoot). Rock/pop
        // canonico no modula durante la cancion. Antes, run-bar pasaba
        // forcedRoot=autoComposerMacroTargetRoot por cada bar → phraseRoot
        // saltaba con cada cambio de fase (intro→groove→build).
        // + las caras de Asia 🏯 (11-09): una pieza tradicional no modula (AsiaIdioma.tonicaQuieta).
        const bandRootAlreadySet = (bandLikeMode || window.AsiaIdioma?.tonicaQuieta?.() === true) && Number.isFinite(state.autoComposerPhraseRoot);
        // (El cambio de TONALIDAD del plan tonal no pasa por aquí: lo aplica run-bar en la
        // frontera de sección para todos los géneros — tonal-plan.js.)
        if (bandRootAlreadySet) {
          // No-op: conservar root existente para mantener centro tonal.
        } else if (forcedRoot !== null) {
          state.autoComposerPhraseRoot = pickClosestRootFromPool(forcedRoot, profile.roots, 48);
        } else if (bandLikeMode) {
          const baseRoot = Number(pickRandomEntry(profile.roots, 48));
          const offset = getAutoComposerSongFormSectionOffset(songForm, sectionName, state.autoComposerGenre);
          state.autoComposerPhraseRoot = pickClosestRootFromPool(baseRoot + offset, profile.roots, 48);
        } else {
          // Con mayor novedad, saltar a raíces más distantes
          if (novelty > 0.5 && tiradaDelCompas() < novelty * 0.4) {
            // Salto de cuarta o quinta para variación armónica interesante
            const currentRoot = Number(state.autoComposerPhraseRoot) || 48;
            const jumpOptions = [5, 7, -5, -7, 4, -4]; // Cuartas y quintas
            const jump = jumpOptions[Math.floor(tiradaDelCompas() * jumpOptions.length)];
            const targetRoot = currentRoot + jump;
            state.autoComposerPhraseRoot = pickClosestRootFromPool(targetRoot, profile.roots, 48);
          } else {
            state.autoComposerPhraseRoot = Number(pickRandomEntry(profile.roots, 48));
          }
        }
        state.autoComposerBarsSinceRootChange = 0;
        state.autoComposerMacroTargetRoot = state.autoComposerPhraseRoot;
        state.autoComposerLastMidi = state.autoComposerPhraseRoot;
      }
  
      // Antes el sistema tendia a reiniciar demasiado pronto (3-6 bars),
      // lo que hacia dificil que el motivo madurara. Sembramos frases base
      // mas largas y dejamos que novelty reduzca, pero sin volver a loops cortos.
      const noveltyReduction = Math.round(novelty * 3); // 0-3 bars menos
      const phraseRangeMax = bandLikeMode ? 8 : 12;
      const basePhraseBars = Math.max(2, 4 + Math.round(lerp(2, phraseRangeMax, 1 - intensity)) - noveltyReduction);
      state.autoComposerPhraseBarsLeft = Math.max(basePhraseBars, minPhraseBars);
    }
    const root = Number(state.autoComposerPhraseRoot || pickRandomEntry(profile.roots, 48));
    const nextClip = buildAutoComposerClipFromProfile(profile, root, intensity);
    if (strictGenreFidelity && (state.autoComposerGenre === "reggae" || state.autoComposerGenre === "ska")) {
      const skankSteps = [2, 6, 10, 14];
      const skankChord = getRootNoteSet(root).slice(0, 3);
      skankSteps.forEach((step) => {
        const entry = nextClip[step];
        const midi = Number.isFinite(entry?.midi) ? entry.midi : root;
        const notes = Array.isArray(entry?.notes) && entry.notes.length
          ? entry.notes
          : skankChord;
        nextClip[step] = {
          midi,
          notes,
          velocity: Math.max(0.9, Number(entry?.velocity) || 1),
          duration: 0.85 + tiradaDelCompas() * 0.35,
          offset: Number.isFinite(entry?.offset) ? entry.offset : 0,
        };
      });
    }
    state.clipNotes = nextClip;
    // La base limpia de la semilla: reroll-song-variation la restaura en cada canción (SEMILLA_SE_RENUEVA).
    try { state.__clipNotesBase = JSON.parse(JSON.stringify(nextClip)); } catch (e) { window.RedDeFallos?.avisar(e, 'guardar la semilla de notas'); }
    // SELLO DE LA RAÍZ del buffer (2026-08-22): la ruta ClipNotes transpone por compás
    // restando "la tónica", y usaba la tónica ACTUAL — pero este buffer puede envejecer
    // (en banda la regeneración se salta) y haberse escrito sobre otra (otra canción, o la
    // casa antes de una modulación). Medido en rock: el órgano un acorde por detrás del
    // bajo y la guitarra, 38 % de compases. Quien transponga debe restar ESTA raíz.
    state.clipNotesRoot = root;
    state.clipEnabled = true;
    refreshClipButtons();
    updateClipStatus();
    // Aumentado blend de efectos para que la distorsión del género se note más
    const instrumentFxBlend = hasRealSamplerLoaded
      ? (bandLikeMode ? (0.45 + intensity * 0.35) : (0.4 + intensity * 0.4))
      : (0.5 + intensity * 0.4);
    applyAutoComposerInstrumentEffects(profile, intensity, instrumentFxBlend);
    return true;
  }

  window.applyAutoComposerInstrumentLayer = applyAutoComposerInstrumentLayer;
  // Los otros dos que escriben en el hueco (instrument-health-guard y apply-genre-instrument-hint) preguntan aquí.
  applyAutoComposerInstrumentLayer.esCaraDeSinteDeFusion = caraDeSinteDeFusion;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoComposerInstrumentLayer cargado');
})();

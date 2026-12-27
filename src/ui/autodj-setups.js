/**
 * AutoDJ Setups - Extraido de autodj-controls.js (~560 lineas de listeners)
 *
 * Tres setups de listeners que antes vivian inline en autodj-controls.js:
 *   - setupAutoDjComposerSelects: selects de song form, scale, drummer style,
 *     fidelity, behavior mode, genre, etc.
 *   - setupAutoDjComposerSliders: sliders de intensidad, energia, stability,
 *     drummer feel, genre blend, etc.
 *   - setupAutoDjEnergyAndSetPresets: botones de energy presets (calm/groove/peak)
 *     y fase de set (warmup/prime/closing).
 *
 * Cada funcion recibe `registerListener` del registry central para cleanup unificado.
 */
(function () {
  "use strict";

  // Selector de CARA del género (2026-09-09): en el AutoDJ unificado y en el panel avanzado.
  function montarSelectorDeCara(registerListener) {
  // CARA DEL GÉNERO (2026-09-09, el usuario: "¿cómo se selecciona una cara? añádelo en el AutoDJ"):
  // el desplegable se rellena al enfocarlo con las caras del género vivo (recetasDelGenero), y al
  // elegir una la fija (forceSongRecipe) y arranca canción nueva para oírla ya. 'auto' = sorteo.
  const poblarCaras = () => {
    for (const idSel of ["autoComposerCara", "autoDjCaraUnified"]) poblarCarasEn(idSel);
  };
  const poblarCarasEn = (idSel) => {
    const sel = document.getElementById(idSel);
    if (!sel || typeof window.recetasDelGenero !== "function" || typeof state === "undefined") return;
    const genero = String(state.autoComposerGenre || "");
    const caras = window.recetasDelGenero(genero);
    const actual = String(window.__forceSongRecipe || "");
    sel.innerHTML = "";
    const auto = document.createElement("option"); auto.value = ""; auto.textContent = caras.length ? "cara: auto" : "cara: (sin caras)"; sel.appendChild(auto);
    for (const c of caras) { const o = document.createElement("option"); o.value = c; o.textContent = c; if (c === actual) o.selected = true; sel.appendChild(o); }
    sel.disabled = !caras.length;
  };
  const alElegirCara = (event) => {
    const cara = String(event.target.value || "");
    if (typeof window.forceSongRecipe === "function") window.forceSongRecipe(cara || null);
    // Canción nueva con esa cara en el próximo compás, desde su intro y con tonalidad enlazada (run-bar).
    if (cara && typeof window.FronterasDeCancion?.pedirCancionNuevaEnElProximoCompas === "function") window.FronterasDeCancion.pedirCancionNuevaEnElProximoCompas('cara ' + cara);
    else if (cara && typeof window.rerollAutoComposerSongVariation === "function") {
      try { window.rerollAutoComposerSongVariation(); } catch (e) { window.RedDeFallos?.avisar(e, 'autoComposerCara.reroll'); }
    }
    if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus(cara ? `cara ${cara}` : "cara: sorteo");
    poblarCaras();   // los dos desplegables (avanzado y unificado) enseñan lo mismo
  };
  // El mismo desplegable vive en dos sitios: el AutoDJ unificado (el que se usa) y el panel avanzado.
  for (const idSel of ["autoComposerCara", "autoDjCaraUnified"]) {
    registerListener(idSel, "focus", poblarCaras);
    registerListener(idSel, "mousedown", poblarCaras);
    registerListener(idSel, "change", alElegirCara);
  }
  for (const idGen of ["autoComposerGenre", "autoDjGenreUnified", "autoDjSimpleGenre"]) {
    registerListener(idGen, "change", () => {
      // Cambiar de género suelta la cara forzada (era de otra familia) y repuebla los desplegables.
      if (typeof window.forceSongRecipe === "function") window.forceSongRecipe(null);
      setTimeout(poblarCaras, 50);
    });
  }
  setTimeout(poblarCaras, 1500);
  }

  function setupAutoDjComposerSelects(registerListener) {
    registerListener("autoComposerProgBuildIntensity", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextValue = String(event.target.value || "club");
      state.autoComposerProgBuildIntensity = ["soft", "club", "hard"].includes(nextValue) ? nextValue : "club";
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`subidon ${state.autoComposerProgBuildIntensity}`);
      }
    });

    registerListener("autoComposerBehaviorMode", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextValue = String(event.target.value || "club");
      if (typeof AUTO_DJ_BEHAVIOR_MODES !== "undefined") {
        state.autoComposerBehaviorMode = AUTO_DJ_BEHAVIOR_MODES.has(nextValue) ? nextValue : "club";
      }
      if (typeof applyAutoDjBehaviorDefaults === "function") {
        applyAutoDjBehaviorDefaults(state.autoComposerBehaviorMode);
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(
          `modo ${state.autoComposerBehaviorMode} · i:${Math.round(state.autoComposerIntensity * 100)}% s:${Math.round(state.autoComposerStability * 100)}% rps:${state.autoComposerTempoRps.toFixed(1)}`
        );
      }
    });

    registerListener("autoComposerMaintenanceMode", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextValue = String(event.target.value || "soft");
      if (typeof AUTO_DJ_MAINTENANCE_MODES !== "undefined") {
        state.autoComposerMaintenanceMode = AUTO_DJ_MAINTENANCE_MODES.has(nextValue) ? nextValue : "soft";
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`auto maint ${state.autoComposerMaintenanceMode}`);
      }
    });

    registerListener("autoComposerWarmupCycles", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextValue = Math.round(Number(event.target.value));
      if (typeof AUTO_DJ_STARTUP_WARMUP_ALLOWED !== "undefined" && typeof AUTO_DJ_STARTUP_WARMUP_CYCLES !== "undefined") {
        state.autoComposerWarmupCycles = AUTO_DJ_STARTUP_WARMUP_ALLOWED.has(nextValue) ? nextValue : AUTO_DJ_STARTUP_WARMUP_CYCLES;
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`warmup ${state.autoComposerWarmupCycles} ciclos`);
      }
    });

    montarSelectorDeCara(registerListener);

    registerListener("autoComposerSongForm", "change", (event) => {
      const nextValue = String(event.target.value || "auto");
      if (typeof setAutoComposerSongForm === "function") {
        setAutoComposerSongForm(nextValue, { emitStatus: true });
      }
    });

    registerListener("autoComposerSongLength", "change", (event) => {
      if (typeof state === "undefined") return;
      if (typeof normalizeAutoComposerSongLengthBars === "function") {
        state.autoComposerSongLengthBars = normalizeAutoComposerSongLengthBars(event.target.value);
      }
      state.autoComposerBarCounter = 0;
      state.autoComposerCycleCounter = 0;
      window.autoComposerLastSongCycleIndex = 0;
      state.autoComposerPhraseBarsLeft = 0;
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`song length ${state.autoComposerSongLengthBars === "auto" ? "auto" : `${state.autoComposerSongLengthBars} bars`}`);
      }
    });

    registerListener("autoComposerDrummerStyle", "change", (event) => {
      if (typeof state === "undefined") return;
      if (typeof getAutoComposerDrummerStyle === "function") {
        state.autoComposerDrummerStyle = getAutoComposerDrummerStyle(event.target.value);
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`drummer style ${state.autoComposerDrummerStyle}`);
      }
    });

    registerListener("autoComposerGenreFidelity", "change", (event) => {
      if (typeof state === "undefined") return;
      if (typeof normalizeAutoDjGenreFidelity === "function") {
        state.autoComposerGenreFidelity = normalizeAutoDjGenreFidelity(event.target.value);
      }
      state.autoComposerBarCounter = 0;
      state.autoComposerCycleCounter = 0;
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`fidelidad ${state.autoComposerGenreFidelity}`);
      }
    });

    registerListener("autoComposerScale", "change", (event) => {
      if (typeof state === "undefined") return;
      if (state.autoComposerCeremonyMode) {
        event.target.value = state.autoComposerCeremonyLockedScale || state.autoComposerScale;
        if (typeof refreshAutoComposerStatus === "function") {
          refreshAutoComposerStatus("escala bloqueada por ceremonia");
        }
        return;
      }
      const nextValue = String(event.target.value || "profile");
      const validScales = ["profile", "minor", "major", "dorian", "phrygian", "harmonicMinor", "pentatonic", "chromatic"];
      const validScale = validScales.includes(nextValue) ? nextValue : "profile";
      if (typeof setAutoComposerScale === "function") {
        setAutoComposerScale(validScale);
      }
      state.autoComposerPhraseBarsLeft = 0;
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    registerListener("autoComposerLivePhraseBars", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextValue = Math.round(Number(event.target.value));
      state.autoComposerLivePhraseBars = [4, 8, 16, 32, 64].includes(nextValue) ? nextValue : 8;
      state.autoComposerCycleCounter = 0;
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    registerListener("autoComposerCeremonyBars", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextValue = Math.round(Number(event.target.value));
      state.autoComposerCeremonyBars = [32, 64].includes(nextValue) ? nextValue : 32;
      if (state.autoComposerCeremonyMode) state.autoComposerBarsSinceRootChange = 0;
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    registerListener("autoComposerDebugFilter", "change", (event) => {
      if (typeof state === "undefined") return;
      const nextValue = String(event.target.value || "all");
      state.autoComposerDebugFilter = ["all", "style", "instrument", "expressive"].includes(nextValue) ? nextValue : "all";
      if (typeof refreshAutoComposerDebugPanel === "function") refreshAutoComposerDebugPanel();
    });

    registerListener("autoDjSetAutoMode", "change", (event) => {
      if (typeof state === "undefined") return;
      if (typeof normalizeAutoDjSetAutoMode === "function") {
        state.autoDjSetAutoMode = normalizeAutoDjSetAutoMode(event.target.value);
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`set auto mode ${state.autoDjSetAutoMode}`);
      }
    });

    registerListener("autoComposerSecondaryGenre", "change", (event) => {
      if (typeof state === "undefined") return;
      window.Timon?.oyenteCambiaLaMezcla?.(window.SegundoGenero.aLaVista(state), event.target.value || "none");
      window.SegundoGenero.fijar(state, event.target.value || "none");
      const blendSlider = document.getElementById("autoComposerGenreBlend");
      if (blendSlider) {
        blendSlider.disabled = state.autoComposerSecondaryGenre === "none";
      }
      if (state.autoComposerSecondaryGenre !== "none") {
        if (typeof applyBlendedGenreSettings === "function") applyBlendedGenreSettings();
        if (typeof showToast === "function") {
          showToast(`🎨 Mezclando con ${window.SegundoGenero.aLaVista(state).toUpperCase()}`, { severity: "info", duration: 2000 });
        }
      }
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    // Selector principal de género Pro - transición progresiva tipo DJ
    registerListener("autoComposerGenre", "change", (event) => {
      if (typeof state === "undefined") return;
      let newGenre = String(event.target.value || "mixed");

      // GÉNERO VIRTUAL "sueño": hereda toda la maquinaria de ingravidez pero en modo
      // PLANO para dormir. Lo reescribimos a 'ingravidez' (así los ~500 lookups por
      // género lo ven como ingravidez, sin duplicar config) y encendemos el flag de
      // modo sueño; al elegir cualquier otro género el flag se apaga. El cambio de
      // modo cuenta como cambio aunque el género resuelto siga siendo ingravidez.
      // Ver src/audio/ingravidez-sleep-mode.js.
      const suenoSelected = (newGenre === "sueno");
      if (suenoSelected) newGenre = "ingravidez";
      const suenoModeChanged = (state.autoComposerSuenoMode === true) !== suenoSelected;
      state.autoComposerSuenoMode = suenoSelected;
      // ÓRBITA 🛰: el espejo de sueño (suma pulso en vez de restar). Mismo
      // contrato: reescritura a ingravidez + flag; elegir cualquier otra cosa
      // (incluido sueño) lo apaga → mutuamente excluyentes por construcción.
      const orbitaSelected = (newGenre === "orbita");
      if (orbitaSelected) newGenre = "ingravidez";
      const orbitaModeChanged = (state.autoComposerOrbitaMode === true) !== orbitaSelected;
      state.autoComposerOrbitaMode = orbitaSelected;
      // TALLER 🏭 (2026-11-05): virtual sobre industrial, mismo contrato (ver set-auto-composer-genre.js).
      const tallerSelected = (newGenre === "taller");
      if (tallerSelected) newGenre = "industrial";
      const tallerModeChanged = (state.autoComposerTallerMode === true) !== tallerSelected;
      state.autoComposerTallerMode = tallerSelected;
      // ASIA 🏯 (2026-11-09): virtual sobre world, mismo contrato.
      const asiaSelected = (newGenre === "asia");
      if (asiaSelected) newGenre = "world";
      const asiaModeChanged = (state.autoComposerAsiaMode === true) !== asiaSelected;
      state.autoComposerAsiaMode = asiaSelected;
      // DUB 🎚 (2026-12-14): virtual sobre reggae, mismo contrato.
      const dubSelected = (newGenre === "dub");
      if (dubSelected) newGenre = "reggae";
      const dubModeChanged = (state.autoComposerDubMode === true) !== dubSelected;
      state.autoComposerDubMode = dubSelected;
      // PALIMPSESTO HARD 🪓 (2026-11-20, el usuario: «palimpsesto hard sale como palimpsesto»): virtual sobre palimpsesto
      // con flag duro. Faltaba aquí: de hard a palimpsesto el género resuelto no cambiaba y el return de abajo dejaba la
      // cuchilla puesta. Al setter le llega con su nombre virtual: si le llegara «palimpsesto», apagaría el flag.
      const palimpsestoDuroSelected = (newGenre === "palimpsesto-hard");
      if (palimpsestoDuroSelected) newGenre = "palimpsesto";
      const palimpsestoDuroChanged = newGenre === "palimpsesto" && (state.autoComposerPalimpsestoDuro === true) !== palimpsestoDuroSelected;

      const previousGenre = state.autoComposerGenre;

      // Si es el mismo género Y no cambió ningún modo virtual, no hacer nada
      if (newGenre === previousGenre && !suenoModeChanged && !orbitaModeChanged && !tallerModeChanged && !asiaModeChanged && !dubModeChanged && !palimpsestoDuroChanged) return;

      // Setter canónico (auditoría 2026-07-08): elección manual — género+lock,
      // pending limpio. (La rama DJ de abajo re-encola sobre esto con lockTarget.)
      // El setter devuelve el género que de verdad va a sonar: fusión lo reescribe a la base de su cruce
      // (director-de-fusion.js). Lo que se aplica al motor es ese; los selectores siguen enseñando `newGenre`.
      // El setter MANUAL pone a cero el reloj de la canción (canción nueva al cambiar de género). Sonando, el cambio
      // se ENCOLA abajo y la canción nueva empieza cuando el género entra (el aplicador de frontera lo hace): ponerlo a
      // cero aquí hacía que el género VIEJO volviera a su intro durante la espera (2026-11-03, «cambio muy brusco»).
      const relojDeLaCancion = state.autoComposerBarsSinceGenreChange;
      const generoDelMotor = window.setAutoComposerGenre(palimpsestoDuroSelected ? "palimpsesto-hard" : newGenre) || newGenre;
      state.autoComposerPendingGenreManual = false;

      // Si la música está sonando, usar transición progresiva
      const isPlaying = state.playing === true;

      if (isPlaying && previousGenre && previousGenre !== generoDelMotor) {
        // MEZCLA DJ CUANTIZADA (2026-07-03, "el cambio manual rompe la sesión"): el
        // cambio ya NO se aplica a mitad de compás — se ENCOLA (pendingGenre) y
        // run-bar lo aplica en la próxima FRONTERA DE FRASE con enlace armónico
        // (matchKeyToRoot: la tonalidad entrante se elige compatible con la
        // saliente) — el mismo carril probado del cambio automático de género.
        // El género ACTUAL sigue mandando hasta la frontera (composición coherente
        // mientras tanto); el riser/dip de Transitions arranca ya y enmascara la
        // espera. Cambios rápidos sucesivos = solo se sobreescribe el pending → UN
        // único apply del último género elegido (imposible solapar transiciones,
        // que era lo que degradaba la sesión). La carga de instrumentos y el reroll
        // los hace el aplicador de frontera.
        // Setter canónico en modo queued+lockTarget: el género ACTUAL vuelve a
        // mandar hasta la frontera, el destino queda encolado con sello manual
        // (tope de espera de run-bar) y el lock apunta ya al destino.
        window.setAutoComposerGenre(previousGenre, { mode: "system" });
        window.setAutoComposerGenre(generoDelMotor, { mode: "queued", lockTarget: true });
        state.autoComposerBarsSinceGenreChange = relojDeLaCancion;
        // LOS BANCOS, YA (2026-12-12): la rotación precarga los del género que viene mientras espera la frase; el cambio
        // a mano no, y el estilo nuevo entraba con sus muestras aún bajando (medido trance → metal: un segundo a −34 dB).
        try { window.precargarBancosDelGeneroPendiente?.(generoDelMotor); } catch (e) { window.RedDeFallos?.avisar(e, 'cambio a mano: precarga de bancos'); }
        if (typeof showToast === "function") {
          showToast(`🎛 Mezclando → ${newGenre.toUpperCase()} en la próxima frase`, {
            duration: 4000,
            key: "dj-genre-transition"
          });
        }
        // OJO: el riser/dip NO se dispara aquí — el swap aterriza hasta ~8 compases
        // después (frontera de frase) y el dip de ~6s ya habría TERMINADO, dejando el
        // empalme desenmascarado (perfil de loudness nuevo + reset del meter-trim
        // entrando en seco = "a veces se suben volúmenes"). Lo dispara el APLICADOR
        // de frontera en run-bar, justo con el swap.

      } else {
        // Si no está sonando, aplicar directamente
        if (typeof applyAutoComposerGenreImmediate === "function") {
          applyAutoComposerGenreImmediate(generoDelMotor, { smoothTransition: false, skipSongReroll: true });
        }
        // Variación de canción (escala/tónica/lead/emoción) fresca para el género nuevo.
        if (typeof window.rerollAutoComposerSongVariation === "function") {
          window.rerollAutoComposerSongVariation(generoDelMotor);
        }
        // Aplicar instrumentos inmediatamente si no está sonando
        if (typeof applyAutoComposerGenreInstrumentHint === "function") {
          applyAutoComposerGenreInstrumentHint(generoDelMotor);
        }
      }

      // Sincronizar selector simple si existe
      const simpleGenreSelect = document.getElementById("autoDjSimpleGenre");
      if (simpleGenreSelect && simpleGenreSelect.value !== newGenre) {
        simpleGenreSelect.value = newGenre;
      }

      // Sincronizar selector unificado si existe
      const unifiedGenreSelect = document.getElementById("autoDjGenreUnified");
      if (unifiedGenreSelect && unifiedGenreSelect.value !== newGenre) {
        unifiedGenreSelect.value = newGenre;
      }

      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`género: ${newGenre}${isPlaying ? " (mezclando)": ""}`);
      }
    });

    registerListener("autoComposerVariationBars", "change", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerVariationBars = Math.max(4, Math.min(32, Number(event.target.value) || 8));
      }
    });
  }

  // ============================================================
  // GRUPO 6: AutoComposer Slider/Input Controls
  // ============================================================

  function setupAutoDjComposerSliders(registerListener) {
    registerListener("autoComposerSoftClipAmount", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerSoftClipAmount = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof applyAutoDjSoftClipSettings === "function") applyAutoDjSoftClipSettings();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`soft clip ${Math.round(state.autoComposerSoftClipAmount * 100)}%`);
      }
    });

    registerListener("autoComposerIntensity", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerIntensity = Math.max(0, Math.min(1, Number(event.target.value)));
        if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
      }
    });

    registerListener("autoComposerEnergy", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerEnergy = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    registerListener("autoComposerStability", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerStability = Math.max(0, Math.min(1, Number(event.target.value)));
        if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
      }
    });

    registerListener("autoComposerDrummerFeel", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerDrummerFeel = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`drummer feel ${Math.round(state.autoComposerDrummerFeel * 100)}%`);
      }
    });

    registerListener("autoComposerGenreBlend", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerGenreBlend = clamp(Number(event.target.value), 0, 1);
      }
      const valueDisplay = document.getElementById("autoComposerGenreBlendValue");
      if (valueDisplay) valueDisplay.textContent = `${Math.round(state.autoComposerGenreBlend * 100)}%`;
      if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla();
      if (state.autoComposerSecondaryGenre !== "none") {
        if (typeof applyBlendedGenreSettings === "function") applyBlendedGenreSettings();
      }
    });

    registerListener("autoComposerVariationRate", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerVariationRate = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus(`variación ${Math.round(state.autoComposerVariationRate * 100)}%`);
      }
    });

    registerListener("autoComposerEvolveSpeed", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerEvolveSpeed = clamp(Number(event.target.value), 0.1, 1);
      }
    });

    registerListener("autoComposerTempoRps", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerTempoRps = Math.max(0.1, Math.min(8, Number(event.target.value) || 1.6));
        if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
      }
    });

    registerListener("autoComposerTempoLockBpm", "input", (event) => {
      if (typeof setAutoComposerTempoLockBpm === "function") {
        setAutoComposerTempoLockBpm(Number(event.target.value), true);
      }
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    registerListener("autoComposerTempoLockBpmNumber", "input", (event) => {
      if (typeof setAutoComposerTempoLockBpm === "function") {
        setAutoComposerTempoLockBpm(Number(event.target.value), true);
      }
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    registerListener("autoComposerTempoLockBpmNumber", "change", (event) => {
      if (typeof setAutoComposerTempoLockBpm === "function") {
        setAutoComposerTempoLockBpm(Number(event.target.value), true);
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
    });

    registerListener("autoComposerToneAmount", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerToneAmount = Math.max(0, Math.min(1, Number(event.target.value)));
        if (typeof applyAutoComposerGenreVoicing === "function") {
          applyAutoComposerGenreVoicing(state.autoComposerGenre, 1);
        }
        if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
      }
    });

    registerListener("autoComposerMelody", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerMelody = Math.max(0, Math.min(1, Number(event.target.value)));
        if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
      }
    });

    registerListener("autoComposerMelodyNovelty", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerMelodyNovelty = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    registerListener("autoComposerHookAmount", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerHookAmount = Math.max(0, Math.min(1, Number(event.target.value)));
        if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
      }
    });

    registerListener("autoComposerMelodyRange", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerMelodyRange = Math.max(2, Math.min(24, Math.round(Number(event.target.value))));
        if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
      }
    });

    registerListener("autoComposerBars", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerBars = Math.max(1, Math.min(32, Math.round(Number(event.target.value))));
        state.autoComposerBarCounter = 0;
        state.autoComposerCycleCounter = 0;
        if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
      }
    });

    registerListener("autoComposerRitualDriftDepth", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerRitualDriftDepth = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus();
    });

    // Mood sliders
    registerListener("autoComposerMoodHappy", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerMoodHappy = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof applyAutoComposerMoodImmediate === "function") applyAutoComposerMoodImmediate();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus("mood alegre " + Math.round(state.autoComposerMoodHappy * 100) + "%");
      }
    });

    registerListener("autoComposerMoodBright", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerMoodBright = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof applyAutoComposerMoodImmediate === "function") applyAutoComposerMoodImmediate();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus("mood claro " + Math.round(state.autoComposerMoodBright * 100) + "%");
      }
    });

    registerListener("autoComposerMoodAggro", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerMoodAggro = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof applyAutoComposerMoodImmediate === "function") applyAutoComposerMoodImmediate();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus("mood macarra " + Math.round(state.autoComposerMoodAggro * 100) + "%");
      }
    });

    registerListener("autoComposerMoodMelodic", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerMoodMelodic = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof applyAutoComposerMoodImmediate === "function") applyAutoComposerMoodImmediate();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus("mood melódico " + Math.round(state.autoComposerMoodMelodic * 100) + "%");
      }
    });

    registerListener("autoComposerMoodEnergy", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerMoodEnergy = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof applyAutoComposerMoodImmediate === "function") applyAutoComposerMoodImmediate();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus("mood energía " + Math.round(state.autoComposerMoodEnergy * 100) + "%");
      }
    });

    registerListener("autoComposerMoodSpace", "input", (event) => {
      if (typeof state === "undefined") return;
      if (typeof clamp === "function") {
        state.autoComposerMoodSpace = clamp(Number(event.target.value), 0, 1);
      }
      if (typeof applyAutoComposerMoodImmediate === "function") applyAutoComposerMoodImmediate();
      if (typeof refreshAutoComposerStatus === "function") {
        refreshAutoComposerStatus("mood espacio " + Math.round(state.autoComposerMoodSpace * 100) + "%");
      }
    });
  }

  // ============================================================
  // GRUPO 7: Energy Presets y Set Phase Presets
  // ============================================================

  function setupAutoDjEnergyAndSetPresets(registerListener) {
    registerListener("autoComposerEnergyCalmBtn", "click", () => {
      if (typeof setAutoComposerEnergyPreset === "function") {
        setAutoComposerEnergyPreset(0.3, "calm");
      }
    });

    registerListener("autoComposerEnergyGrooveBtn", "click", () => {
      if (typeof setAutoComposerEnergyPreset === "function") {
        setAutoComposerEnergyPreset(0.6, "groove");
      }
    });

    registerListener("autoComposerEnergyPeakBtn", "click", () => {
      if (typeof setAutoComposerEnergyPreset === "function") {
        setAutoComposerEnergyPreset(0.9, "peak");
      }
    });

    registerListener("autoComposerEnergyBuildBtn", "click", () => {
      if (typeof beginAutoComposerEnergyBuild === "function" && typeof AUTO_DJ_ENERGY_BUILD_BARS !== "undefined") {
        beginAutoComposerEnergyBuild({ target: 0.9, bars: AUTO_DJ_ENERGY_BUILD_BARS });
      }
    });

    // Set phase presets
    registerListener("autoDjModeCaptureABtn", "click", () => {
      if (typeof captureAutoDjModeSlot === "function") {
        captureAutoDjModeSlot("A");
      }
    });

    registerListener("autoDjModeCaptureBBtn", "click", () => {
      if (typeof captureAutoDjModeSlot === "function") {
        captureAutoDjModeSlot("B");
      }
    });

    registerListener("autoDjModeSwapBtn", "click", () => {
      if (typeof toggleAutoDjModeCompare === "function") {
        toggleAutoDjModeCompare();
      }
    });

    registerListener("autoDjSetWarmupBtn", "click", () => {
      if (typeof applyAutoDjSetPhasePreset === "function") {
        applyAutoDjSetPhasePreset("warmup");
      }
    });

    registerListener("autoDjSetPrimeBtn", "click", () => {
      if (typeof applyAutoDjSetPhasePreset === "function") {
        applyAutoDjSetPhasePreset("prime");
      }
    });

    registerListener("autoDjSetClosingBtn", "click", () => {
      if (typeof applyAutoDjSetPhasePreset === "function") {
        applyAutoDjSetPhasePreset("closing");
      }
    });

    registerListener("autoDjSetAutoBtn", "click", () => {
      if (typeof applyAutoDjSetAutoPreset === "function") {
        applyAutoDjSetAutoPreset();
      }
    });
  }

  window.setupAutoDjComposerSelects = setupAutoDjComposerSelects;
  window.setupAutoDjComposerSliders = setupAutoDjComposerSliders;
  window.setupAutoDjEnergyAndSetPresets = setupAutoDjEnergyAndSetPresets;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[AutoDjSetups] Modulo cargado');
  }
})();

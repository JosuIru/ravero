/**
 * AUTO-MIGRATED: applyLanguageUiTexts (Fase 3)
 */
(function() {
  'use strict';

  // Sacado de applyLanguageUiTexts (pasaba de su tope de tamaño): los rótulos del panel Master y del motor avanzado.
  // Recibe los ayudantes de la función madre porque escriben con el idioma ya leído.
  function traducirLosRotulosDelMaster(lang, setLabelPrefix, setTextByLang) {
    // EL MASTER EN CASTELLANO (auditoría de interfaz 12-15): sus rótulos estaban escritos en inglés en index.html
    // («Master Vol», «Ceiling», «Humanize», «Cue Out», «EQ Warm»…) y ninguna tabla los traducía. El inglés de
    // index.html queda como texto de la versión en inglés.
    [
      ["masterVol", { es: "Volumen general", en: "Master Vol", eu: "Bolumen orokorra" }],
      ["drive", { es: "Saturación", en: "Drive", eu: "Saturazioa" }],
      ["masterComp", { es: "Compresión", en: "Comp", eu: "Konpresioa" }],
      ["masterCeiling", { es: "Techo", en: "Ceiling", eu: "Sabaia" }],
      ["masterFuzz", { es: "Distorsión", en: "Fuzz", eu: "Distortsioa" }],
      ["sidechain", { es: "Bombeo", en: "Sidechain", eu: "Ponpaketa" }],
      ["sidechainSource", { es: "Bombea con", en: "SC Source", eu: "Ponpatzen du" }],
      ["delayMix", { es: "Eco", en: "Delay", eu: "Oihartzuna" }],
      ["swing", { es: "Swing", en: "Swing", eu: "Swing" }],
      ["humanize", { es: "Humanizar", en: "Humanize", eu: "Gizatiartu" }],
      ["returnDelayLevel", { es: "Retorno de eco", en: "Return Dly", eu: "Oihartzun itzulera" }],
      ["returnReverbLevel", { es: "Retorno de reverb", en: "Return Rev", eu: "Reverb itzulera" }],
      ["cueVolume", { es: "Volumen de preescucha", en: "Cue Vol", eu: "Aurre-entzute bolumena" }],
      ["cueOutputMode", { es: "Salida de preescucha", en: "Cue Out", eu: "Aurre-entzute irteera" }],
      ["masterEqLow", { es: "Graves", en: "EQ Low", eu: "Baxuak" }],
      ["masterEqMid", { es: "Medios", en: "EQ Mid", eu: "Ertainak" }],
      ["masterEqHigh", { es: "Agudos", en: "EQ High", eu: "Altuak" }],
      // Motor avanzado del panel sencillo (mismo hueco: rótulos de index.html a medio traducir).
      ["autoComposerBars", { es: "Cambia cada (compases)", en: "Auto every bars", eu: "Aldatu (konpasak)" }],
      ["autoComposerLivePhraseBars", { es: "Frase en vivo (compases)", en: "Live phrase bars", eu: "Zuzeneko esaldia (konpasak)" }],
      ["autoComposerCeremonyBars", { es: "Ceremonia (compases)", en: "Ceremony bars", eu: "Zeremonia (konpasak)" }],
      ["autoComposerRitualDriftDepth", { es: "Profundidad de la deriva", en: "Drift Depth", eu: "Deribaren sakonera" }],
    ].forEach(([id, textos]) => setLabelPrefix(id, textos[lang] || textos.es));
    setTextByLang("#masterEqFlatBtn", { es: "EQ plana", en: "EQ Flat", eu: "EQ laua" });
    setTextByLang("#masterEqPunchBtn", { es: "Pegada", en: "EQ Punch", eu: "Kolpea" });
    setTextByLang("#masterEqWarmBtn", { es: "Cálida", en: "EQ Warm", eu: "Beroa" });
    setTextByLang("#masterEqAirBtn", { es: "Aire", en: "EQ Air", eu: "Airea" });
    setTextByLang("#masterEqMobileBtn", { es: "Móvil", en: "EQ Mobile", eu: "Mugikorra" });
    setTextByLang("#masterEqTinyBtn", { es: "Altavoz pequeño", en: "EQ Tiny", eu: "Bozgorailu txikia" });
    setTextByLang("#masterEqAutoBtn", { es: "EQ automática", en: "Auto EQ", eu: "EQ automatikoa" });
    setTextByLang("#sidechainSource option[value='kick']", { es: "Bombo", en: "Kick", eu: "Bonboa" });
    setTextByLang("#sidechainSource option[value='kick-snare']", { es: "Bombo + caja", en: "Kick+Snare", eu: "Bonboa + kaxa" });
    setTextByLang("#sidechainSource option[value='kick-snare-clap']", { es: "Bombo + caja + palmas", en: "Kick+Snare+Clap", eu: "Bonboa + kaxa + txaloak" });

    const masterTitle = document.querySelector('.workspace-panel[data-panel="master"] > h2');
    if (masterTitle) masterTitle.textContent = lang === "en" ? "Master FX" : (lang === "eu" ? "Master FX" : "Efectos Master");
  }

  function applyLanguageUiTexts() {
    setNodeText("#playBtn", tUi("play"));
    setNodeText("#stopBtn", tUi("stop"));
    setNodeText("#viewFullBtn", tUi("viewFull"));
    setNodeText("#viewCompactBtn", tUi("viewCompact"));
    setNodeText("#viewStepsBtn", tUi("viewSteps"));
    setNodeText("#workflowCreateBtn", tUi("workflowCreate"));
    setNodeText("#workflowConfigBtn", tUi("workflowConfig"));
    setNodeText("#workflowMixedBtn", tUi("workflowMixed"));
    setNodeText("#workspaceModeProductionBtn", tUi("workspaceProduction"));
    setNodeText("#workspaceModePerformanceBtn", tUi("workspacePerformance"));
    setNodeText("#workspaceModeEditBtn", tUi("workspaceEdit"));
  
    document.querySelectorAll(".workspace-tools .workspace-tools-section").forEach((section) => {
      const titleEl = section.querySelector(".workspace-section-title");
      if (!titleEl) return;
      const id = titleEl.textContent?.trim().toLowerCase();
      if (id?.includes("escena") || id?.includes("scene")) setNodeText(titleEl, tUi("sectionScene"));
      if (id?.includes("vista") || id?.includes("view")) setNodeText(titleEl, tUi("sectionUi"));
      if (id?.includes("naveg") || id?.includes("navigation")) setNodeText(titleEl, tUi("sectionNav"));
      if (id?.includes("rendimiento") || id?.includes("performance")) setNodeText(titleEl, tUi("sectionPerf"));
      if (id?.includes("layout")) setNodeText(titleEl, tUi("sectionLayout"));
    });
  
    const setLabelPrefix = (selectId, text) => {
      const field = document.getElementById(selectId);
      const label = field?.closest("label");
      if (!label?.childNodes?.length) return;
      label.childNodes[0].nodeValue = `${text} `;
    };
    setLabelPrefix("uiTierSelect", tUi("uiLabel"));
    setLabelPrefix("tooltipDensitySelect", tUi("tipsLabel"));
    setLabelPrefix("uiLanguageSelect", tUi("languageLabel"));
    setLabelPrefix("hoverAssistScaleSelect", tUi("hoverLabel"));
    setLabelPrefix("themePresetSelect", tUi("themeLabel"));
  
    const sidebarByTab = {
      mix: "sidebarMix",
      produce: "sidebarProduce",
      design: "sidebarDesign",
      perform: "sidebarPerform",
      all: "sidebarAll",
    };
    Object.entries(sidebarByTab).forEach(([tab, key]) => {
      const span = document.querySelector(`.app-sidebar .sidebar-btn[data-tab='${tab}'] span`);
      if (span) span.textContent = tUi(key);
    });
    const toolsSpan = document.querySelector("#toggleToolsDockBtn span");
    if (toolsSpan) toolsSpan.textContent = tUi("sidebarTools");
    const wsBtn = document.getElementById("liveWsConnectBtn");
    if (wsBtn) wsBtn.textContent = externalLiveControl.ws ? tUi("wsDisconnect") : tUi("wsConnect");
    const midiBtn = document.getElementById("liveMidiEnableBtn");
    if (midiBtn) midiBtn.textContent = externalLiveControl.midiEnabled ? tUi("midiOn") : tUi("midiOff");
    const songBtn = document.getElementById("songPlayBtn");
    if (songBtn) songBtn.textContent = songImportPlaying ? tUi("songStop") : tUi("songPlay");
    const webcamBtn = document.getElementById("thereminWebcam");
    if (webcamBtn) {
      const webcamActive = Boolean(globalThis?.thereminState?.webcamActive);
      webcamBtn.textContent = webcamActive ? tUi("webcamOn") : tUi("webcamOff");
    }
    const freeverbBtn = document.getElementById("freeverbEnableBtn");
    if (freeverbBtn) freeverbBtn.textContent = freeverbBtn.classList.contains("active") ? tUi("freeverbOn") : tUi("freeverbOff");
    const midiInSelect = document.getElementById("liveMidiInput");
    const firstOpt = midiInSelect?.querySelector("option[value='']");
    if (firstOpt) firstOpt.textContent = tUi("midiSelectIn");
    const lang = getUiLanguage();
    const setTextByLang = (selector, values) => {
      const el = document.querySelector(selector);
      if (!el) return;
      el.textContent = values[lang] || values.es || el.textContent;
    };
    const setAllTextByLang = (selector, values) => {
      document.querySelectorAll(selector).forEach((el) => {
        el.textContent = values[lang] || values.es || el.textContent;
      });
    };
    setTextByLang("#saveWorkspaceLayoutBtn", { es: "Guardar Layout", en: "Save Layout", eu: "Layout Gorde" });
    setTextByLang("#loadWorkspaceLayoutBtn", { es: "Cargar Layout", en: "Load Layout", eu: "Layout Kargatu" });
    setTextByLang("#clearWorkspaceLayoutBtn", { es: "Limpiar Layout", en: "Clear Layout", eu: "Layout Garbitu" });
    setTextByLang("#resetWorkspaceLayoutBtn", { es: "Reiniciar Layout", en: "Reset Layout", eu: "Layout Berrezarri" });
    setTextByLang("#exportBtn", { es: "Exportar WAV", en: "Export WAV", eu: "WAV Exportatu" });
    setTextByLang("#masterExportStemsBtn", { es: "Exportar pistas", en: "Export Stems", eu: "Pistak Exportatu" });
    // Buses del Master: M/S se quedan (son la convención del mezclador), el nombre del bus no.
    setTextByLang("#busDrumsMuteBtn", { es: "Batería M", en: "Drums M", eu: "Bateria M" });
    setTextByLang("#busDrumsSoloBtn", { es: "Batería S", en: "Drums S", eu: "Bateria S" });
    setTextByLang("#busMusicMuteBtn", { es: "Música M", en: "Music M", eu: "Musika M" });
    setTextByLang("#busMusicSoloBtn", { es: "Música S", en: "Music S", eu: "Musika S" });
    setTextByLang("#cueOutputMode option[value='split']", { es: "Separar I/D", en: "Split L/R", eu: "Banatu Ezk/Esk" });
    setTextByLang("#exportRecoveryPackBtn", { es: "Exportar Recovery", en: "Export Recovery", eu: "Recovery Exportatu" });
    setTextByLang("#resetPatternBtn", { es: "Reiniciar", en: "Reset", eu: "Berrezarri" });
    setTextByLang("#dockRandomBtn", { es: "Azar", en: "Rand", eu: "Ausaz" });
    setTextByLang("#dockClearBtn", { es: "Limpiar", en: "Clear", eu: "Garbitu" });
    setTextByLang("#saveSceneABtn", { es: "Guardar A", en: "Save A", eu: "Gorde A" });
    setTextByLang("#loadSceneABtn", { es: "Cargar A", en: "Load A", eu: "Kargatu A" });
    setTextByLang("#saveSceneBBtn", { es: "Guardar B", en: "Save B", eu: "Gorde B" });
    setTextByLang("#loadSceneBBtn", { es: "Cargar B", en: "Load B", eu: "Kargatu B" });
    setTextByLang("#saveSceneCBtn", { es: "Guardar C", en: "Save C", eu: "Gorde C" });
    setTextByLang("#loadSceneCBtn", { es: "Cargar C", en: "Load C", eu: "Kargatu C" });
    setTextByLang("#macroSaveABtn", { es: "Guardar Macro A", en: "Save Macro A", eu: "Gorde Makro A" });
    setTextByLang("#macroLoadABtn", { es: "Cargar Macro A", en: "Load Macro A", eu: "Kargatu Makro A" });
    setTextByLang("#macroSaveBBtn", { es: "Guardar Macro B", en: "Save Macro B", eu: "Gorde Makro B" });
    setTextByLang("#macroLoadBBtn", { es: "Cargar Macro B", en: "Load Macro B", eu: "Kargatu Makro B" });
    setTextByLang("#instrumentMicClearBtn", { es: "Limpiar Mic", en: "Clear Mic", eu: "Garbitu Mic" });
    setTextByLang("#instrumentMicRecBtn", { es: "Grabar mic", en: "Record mic", eu: "Grabatu mic" });
    setTextByLang("#instrumentMicStopBtn", { es: "Parar mic", en: "Stop mic", eu: "Gelditu mic" });
    setTextByLang("#instrumentMicImportBtn", { es: "Importar toma", en: "Import take", eu: "Inportatu toma" });
    setTextByLang("#instrumentMicImportMultiBtn", { es: "Importar multisample", en: "Import multisample", eu: "Inportatu multisample" });
    setTextByLang("#autoComposerMoodRandomBtn", { es: "Mood aleatorio", en: "Random Mood", eu: "Mood Ausaz" });
    setTextByLang("#automationClearLatchBtn", { es: "Limpiar Latch", en: "Clear Latch", eu: "Latch Garbitu" });
    setTextByLang("#automationClearBtn", { es: "Limpiar Lane", en: "Clear Lane", eu: "Lane Garbitu" });
    setTextByLang("#clearClipBtn", { es: "Limpiar Clip", en: "Clear Clip", eu: "Clip Garbitu" });
    setTextByLang("#armClipBtn", { es: "Preparar clip", en: "Arm clip", eu: "Prestatu clip" });
    setTextByLang("#meterResetBtn", { es: "Reiniciar Pico", en: "Reset Peak", eu: "Pikoa Berrezarri" });
    setTextByLang("#markovReset", { es: "Reiniciar Cadenas", en: "Reset Chains", eu: "Kateak Berrezarri" });
    setTextByLang("#pdcResetBtn", { es: "Reiniciar PDC", en: "Reset PDC", eu: "PDC Berrezarri" });
    setTextByLang("#midiMapResetBtn", { es: "Reiniciar MIDI Map", en: "Reset MIDI Map", eu: "MIDI Mapa Berrezarri" });
    setTextByLang("#macroClearBtn", { es: "Limpiar Macro", en: "Clear Macro", eu: "Makro Garbitu" });
    setTextByLang("#shortcutResetBtn", { es: "Reiniciar acción", en: "Reset Action", eu: "Ekintza Berrezarri" });
    setTextByLang("#shortcutResetAllBtn", { es: "Reiniciar todo", en: "Reset All", eu: "Dena Berrezarri" });
    setTextByLang("#shortcutExportProfileBtn", { es: "Exportar Perfil", en: "Export Profile", eu: "Profila Exportatu" });
    setTextByLang("#shortcutImportProfileBtn", { es: "Importar perfil", en: "Import Profile", eu: "Profila Inportatu" });
    setTextByLang("#autoComposerMoodResetBtn", { es: "Reiniciar mood", en: "Reset Mood", eu: "Mood Berrezarri" });
    setTextByLang("#autoDjSetAutoBtn", { es: "Set Auto", en: "Set Auto", eu: "Set Auto" });
    setTextByLang("#autoComposerSongFormCycleBtn", { es: "Estructura: Auto", en: "Form: Auto", eu: "Forma: Auto" });
    setTextByLang("#autoComposerMaintPulseBtn", { es: "Animar Badge", en: "Animate Badge", eu: "Badge Animatu" });
    setTextByLang("#autoComposerRitualResetBtn", { es: "Reiniciar deriva", en: "Reset Drift", eu: "Drift Berrezarri" });
    setTextByLang("#sonifyRandomBtn", { es: "Azar Pro", en: "Random Pro", eu: "Ausaz Pro" });
    setTextByLang("#instrumentMicExportBtn", { es: "Exportar", en: "Export", eu: "Exportatu" });
    setTextByLang("#instrumentRealPresetApplyBtn", { es: "Aplicar preset", en: "Apply preset", eu: "Preset-a aplikatu" });
    setTextByLang("#thereminWebcamRetryBtn", { es: "Reintentar cámara", en: "Retry camera", eu: "Berriz saiatu kamera" });
    setTextByLang("#perfLogsExportBtn", { es: "Exportar Logs", en: "Export Logs", eu: "Logak Exportatu" });
    setAllTextByLang("#exportStemsBtn", { es: "Exportar Stems", en: "Export Stems", eu: "Stemak Exportatu" });
    setTextByLang("#mobileToolFocusMixer", { es: "Mezclador", en: "Mixer", eu: "Mahaia" });
    setTextByLang("#mobileToolFocusMaster", { es: "Master", en: "Master", eu: "Master" });
    setTextByLang("#mobileToolFocusAutoDj", { es: "Auto DJ", en: "Auto DJ", eu: "Auto DJ" });
  
    traducirLosRotulosDelMaster(lang, setLabelPrefix, setTextByLang);
  
    setLabelPrefix("thereminTrackMode", lang === "en" ? "Tracking" : (lang === "eu" ? "Jarraipena" : "Seguimiento"));
    setLabelPrefix("autoComposerMaintenanceMode", lang === "en" ? "Auto Maint" : (lang === "eu" ? "Auto Mantenua" : "Mantenimiento Auto"));
    setLabelPrefix("autoDjSetAutoMode", lang === "en" ? "Auto Set" : (lang === "eu" ? "Set Auto" : "Set Auto"));
    setLabelPrefix("autoComposerGenre", lang === "en" ? "Auto Genre" : (lang === "eu" ? "Genero Auto" : "Género Auto"));
    setLabelPrefix("autoComposerSongForm", lang === "en" ? "Song Form" : (lang === "eu" ? "Egitura" : "Estructura"));
    setLabelPrefix("autoComposerSongLength", lang === "en" ? "Song Length" : (lang === "eu" ? "Luzera" : "Longitud"));
    setLabelPrefix("autoComposerBehaviorMode", lang === "en" ? "Auto DJ Mode" : (lang === "eu" ? "Auto DJ Modua" : "Modo Auto DJ"));
    setLabelPrefix("autoComposerTempoLockBpmNumber", lang === "en" ? "Lock BPM" : (lang === "eu" ? "BPM Blokeoa" : "Bloquear BPM"));
    setLabelPrefix("instrumentKeymap", lang === "en" ? "Keymap" : (lang === "eu" ? "Mapa" : "Mapa"));
    setLabelPrefix("voiceMode", lang === "en" ? "Voice" : (lang === "eu" ? "Ahotsa" : "Voz"));
    setLabelPrefix("chordMode", lang === "en" ? "Chord" : (lang === "eu" ? "Akordea" : "Acorde"));
    setLabelPrefix("instrumentLfoRate", lang === "en" ? "LFO Rate" : (lang === "eu" ? "LFO Abiadura" : "Velocidad LFO"));
    setLabelPrefix("instrumentLfoDepth", lang === "en" ? "LFO Depth" : (lang === "eu" ? "LFO Sakonera" : "Profundidad LFO"));
    setLabelPrefix("thereminCameraFacing", lang === "en" ? "Camera" : (lang === "eu" ? "Kamera" : "Cámara"));
  
    const panelDockSectionLabel = {
      es: { mix: "Mezcla", produce: "Crear", design: "Sonido", perform: "Directo", export: "Exportar" },
      en: { mix: "Mix", produce: "Sequence", design: "Instruments", perform: "Live", export: "Export" },
      eu: { mix: "Nahasketa", produce: "Sekuentzia", design: "Instrumentuak", perform: "Zuzenean", export: "Exportatu" },
    };
    document.querySelectorAll(".panel-dock-section[data-section]").forEach((section) => {
      const key = section.getAttribute("data-section");
      const label = section.querySelector(".panel-dock-section-label");
      if (!label || !key) return;
      label.textContent = panelDockSectionLabel[lang]?.[key] || panelDockSectionLabel.es[key] || label.textContent;
    });
    const panelDockButtonLabel = {
      es: { mixer: "Mezclador", tracks: "Pistas", master: "Master", pianoroll: "Piano", autodj: "Auto DJ", harmony: "Armonía", aichat: "IA", instrument: "Instrumento", theremin: "Theremin", sawblade: "Sierra", metering: "Medidor", visualizer: "Visualizador", midi: "MIDI", automation: "Automatización", export: "Exportar" },
      en: { mixer: "Mixer", tracks: "Tracks", master: "Master", pianoroll: "Piano", autodj: "Auto DJ", harmony: "Harmony", aichat: "AI", instrument: "Instrument", theremin: "Theremin", sawblade: "Saw", metering: "Meter", visualizer: "Visual", midi: "MIDI", automation: "Auto", export: "Export" },
      eu: { mixer: "Mahaia", tracks: "Pistak", master: "Master", pianoroll: "Piano", autodj: "Auto DJ", harmony: "Harmonia", aichat: "IA", instrument: "Instrumentua", theremin: "Theremin", sawblade: "Zerra", metering: "Neurgailua", visualizer: "Visual", midi: "MIDI", automation: "Auto", export: "Exportatu" },
    };
    document.querySelectorAll(".panel-dock-btn[data-panel]").forEach((btn) => {
      const key = btn.getAttribute("data-panel");
      const span = btn.querySelector("span");
      if (!span || !key) return;
      span.textContent = panelDockButtonLabel[lang]?.[key] || panelDockButtonLabel.es[key] || span.textContent;
    });
    document.querySelectorAll(".track-action[data-action]").forEach((btn) => {
      const action = String(btn.dataset.action || "");
      if (action === "clear") btn.textContent = lang === "en" ? "Clear" : (lang === "eu" ? "Garbi" : "Limpiar");
      if (action === "rand") btn.textContent = lang === "en" ? "Rand" : (lang === "eu" ? "Ausaz" : "Azar");
    });
  
    document.querySelectorAll(".workspace-panel[data-panel]").forEach((panel) => {
      const key = panel.dataset.panel;
      const title = panel.querySelector(".panel-toolbar .panel-title");
      if (title && key) title.textContent = getWorkspacePanelTitle(key);
      const byAction = (action) => panel.querySelector(`.panel-action[data-action='${action}']`);
      const bMin = byAction("minimize");
      const bDoc = byAction("panel-docs");
      const bUp = byAction("up");
      const bDown = byAction("down");
      const bPin = byAction("pin");
      const bHome = byAction("home");
      const bPlay = byAction("panel-play");
      const bPause = byAction("panel-pause");
      const bBasic = byAction("panel-basic");
      const bFull = byAction("fullscreen");
      const bReset = byAction("reset-size");
      if (bMin) bMin.title = tUi("panelMinimize");
      if (bDoc) bDoc.title = tUi("panelDocs");
      if (bUp) bUp.title = tUi("panelMoveUp");
      if (bDown) bDown.title = tUi("panelMoveDown");
      if (bPin) bPin.title = tUi("panelPinHint");
      if (bHome) bHome.title = tUi("panelHome");
      if (bPlay) bPlay.title = tUi("panelPlay");
      if (bPause) bPause.title = tUi("panelPause");
      if (bBasic) bBasic.title = tUi("panelBasic");
      if (bFull) bFull.title = tUi("panelFullscreen");
      if (bReset) {
        bReset.title = tUi("panelResetSize");
        bReset.setAttribute("aria-label", tUi("panelResetSize"));
      }
      const mobileMin = panel.querySelector(".panel-mobile-minimize");
      if (mobileMin) mobileMin.title = tUi("panelMinimize");
    });
    refreshArrangementButton();
    updateArrangementLabel(state.arrangementSectionName || "Loop");
    updateStatusStrip();
    updateClipStatus();
  }

  window.applyLanguageUiTexts = applyLanguageUiTexts;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyLanguageUiTexts cargado');
})();

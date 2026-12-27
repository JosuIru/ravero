/**
 * ============================================================================
 *  NEON GRID MIXER - Master Controls UI Module
 * ============================================================================
 *  Gestión centralizada de event listeners del panel Master.
 *
 *  Implementa un patrón de registro/cleanup para prevenir memory leaks
 *  cuando se re-renderizan o recargan los controles.
 *
 *  Responsabilidades:
 *  - Registro y tracking de listeners con cleanup automático
 *  - Controles de Master Dynamics (vol, comp, ceiling, fuzz)
 *  - Controles de Master EQ (bands, presets)
 *  - Controles de Bus (drums/music vol, mute, solo)
 *  - Controles de Mix Returns (delay, reverb, cue)
 *  - Controles de PDC (latency compensation)
 *  - Controles de Groove (swing, humanize, tempo)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // REGISTRY DE LISTENERS
  // ============================================

  /**
   * Map que almacena todos los listeners registrados
   * Key: "elementId:eventType" o "element:eventType:uniqueId"
   * Value: { element, eventType, handler }
   */
  const listenerRegistry = new Map();

  /** Contador para generar IDs únicos cuando se usan elementos sin ID */
  let listenerIdCounter = 0;

  /** Flag para saber si el módulo está inicializado */
  let isInitialized = false;

  // ============================================
  // FUNCIONES DE REGISTRO Y CLEANUP
  // ============================================

  /**
   * Registra un listener con tracking para cleanup posterior.
   * Si ya existe un listener para el mismo elemento+evento, lo reemplaza.
   *
   * @param {string} elementId - ID del elemento DOM
   * @param {string} eventType - Tipo de evento ('input', 'click', 'change')
   * @param {Function} handler - Función manejadora del evento
   * @returns {boolean} True si se registró correctamente
   */
  function registerListener(elementId, eventType, handler) {
    const element = document.getElementById(elementId);
    if (!element) {
      // Elemento no existe, no registrar (puede no estar en el DOM todavía)
      return false;
    }

    const registryKey = `${elementId}:${eventType}`;

    // Remover listener previo si existe (previene duplicados)
    const existingEntry = listenerRegistry.get(registryKey);
    if (existingEntry) {
      existingEntry.element.removeEventListener(eventType, existingEntry.handler);
    }

    // Registrar nuevo listener
    element.addEventListener(eventType, handler);
    listenerRegistry.set(registryKey, {
      element,
      eventType,
      handler,
      elementId
    });

    return true;
  }

  /**
   * Registra un listener en un elemento obtenido por selector.
   * Útil para elementos sin ID único.
   *
   * @param {string} selector - Selector CSS del elemento
   * @param {string} eventType - Tipo de evento
   * @param {Function} handler - Función manejadora
   * @returns {boolean} True si se registró correctamente
   */
  function registerListenerBySelector(selector, eventType, handler) {
    const element = document.querySelector(selector);
    if (!element) return false;

    const uniqueId = `selector_${++listenerIdCounter}`;
    const registryKey = `${uniqueId}:${eventType}`;

    element.addEventListener(eventType, handler);
    listenerRegistry.set(registryKey, {
      element,
      eventType,
      handler,
      selector
    });

    return true;
  }

  /**
   * Elimina un listener específico del registro.
   *
   * @param {string} elementId - ID del elemento
   * @param {string} eventType - Tipo de evento
   * @returns {boolean} True si se eliminó correctamente
   */
  function removeListener(elementId, eventType) {
    const registryKey = `${elementId}:${eventType}`;
    const entry = listenerRegistry.get(registryKey);

    if (!entry) return false;

    entry.element.removeEventListener(eventType, entry.handler);
    listenerRegistry.delete(registryKey);

    return true;
  }

  /**
   * Elimina todos los listeners registrados.
   * Debe llamarse antes de destroy() o refresh().
   */
  function removeAllListeners() {
    listenerRegistry.forEach((entry, key) => {
      if (entry.element) {
        entry.element.removeEventListener(entry.eventType, entry.handler);
      }
    });
    listenerRegistry.clear();
    listenerIdCounter = 0;
  }

  // ============================================
  // GRUPO 1: MASTER DYNAMICS
  // ============================================

  /**
   * Configura listeners para controles de dinámica master.
   */
  function setupMasterDynamicsControls() {
    // Master Volume (panel principal)
    registerListener('masterVol', 'input', handleMasterVolume);

    // Master Volume (header - control rápido)
    registerListener('headerMasterVol', 'input', handleHeaderMasterVolume);

    // Master Compression
    registerListener('masterComp', 'input', handleMasterCompression);

    // Master Ceiling (limiter)
    registerListener('masterCeiling', 'input', handleMasterCeiling);

    // Master Fuzz/Saturation
    registerListener('masterFuzz', 'input', handleMasterFuzz);

    // Drive
    registerListener('drive', 'input', handleDrive);

    // Sidechain
    registerListener('sidechain', 'input', handleSidechain);
    registerListener('sidechainSource', 'change', handleSidechainSource);
  }

  function handleMasterVolume(event) {
    // Ley POST (2026-08-05): el fader va al nodo post-limitador vía el helper único —
    // escribirlo en masterBus empujaba la saturación ("dark/gabber sucios a tope").
    if (typeof window.applyMasterUserVolume === 'function') {
      window.applyMasterUserVolume(Number(event.target.value));
      pintarVolumenDelHeader();   // el deslizador de la cabecera ya sigue a este (12-07): que su número también
      return;
    }
    if (typeof masterBus === 'undefined' || !masterBus) return;
    masterBus.gain.value = Number(event.target.value);
  }

  let refrescoDelAvisoDeTope = null;

  /**
   * Maneja el control de volumen master del header.
   * Controla masterOutputGain (salida final) y actualiza el display.
   */
  function handleHeaderMasterVolume(event) {
    const value = Number(event.target.value);

    // NO se escribe masterOutputGain (29-09, medido): es la puerta del transporte (0 parado, 1
    // sonando) y va DETRÁS del brick-wall. Escribirlo aquí aplicaba el volumen dos veces (0,8 sonaba
    // a 0,64) y, por encima de 1, amplificaba después de la red de seguridad: a 1,5 salían picos de
    // 1,44 y un 12 % de muestras recortadas en la tarjeta — el «petardeo de graves». El volumen
    // tiene UNA ley: applyMasterUserVolume (register-learnable.js ya la usaba).

    // Guardar en state Y aplicar por la ley única (post-limitador).
    if (typeof window.applyMasterUserVolume === 'function') {
      window.applyMasterUserVolume(value);
    } else if (typeof state !== 'undefined') {
      state.masterVol = value;
    }

    // El display va DESPUÉS de aplicar: dice si el máster ha concedido lo pedido.
    pintarVolumenDelHeader();
    clearInterval(refrescoDelAvisoDeTope);
    refrescoDelAvisoDeTope = value > 1 ? setInterval(pintarVolumenDelHeader, 2000) : null;
  }

  // «AL SUBIR EL VOLUMEN SE HA ATASCADO» (30-09): por encima de 100 % el máster solo concede el
  // empuje que cabe limpio (MasterChain, vigilarMargenDelEmpuje), y en un género que ya va al
  // tope eso es NADA — el deslizador se movía, el número subía a 150 % y el sonido no cambiaba.
  // Un mando que no hace nada sin decirlo se lee como avería. Ahora lo dice. Se refresca mientras
  // se esté por encima de 100 % porque el margen cambia con la canción.
  function pintarVolumenDelHeader() {
    const deslizador = document.getElementById('headerMasterVol');
    const valueDisplay = document.getElementById('headerMasterVolValue');
    if (!deslizador || !valueDisplay) return;
    const volumenPedido = Number(deslizador.value);
    const empujeConcedido = Number(window.MasterChain?.empujeEfectivoDelUsuario?.());
    const alTope = Boolean(window.MasterChain?.volumenPedidoAlTope?.());
    valueDisplay.textContent = `${Math.round(volumenPedido * 100)}%${alTope ? ' · tope' : ''}`;
    valueDisplay.title = alTope
      ? `La mezcla ya va al máximo limpio: el máster concede +${(20 * Math.log10(empujeConcedido)).toFixed(1)} dB y el resto tiene que salir del altavoz`
      : '';
  }

  function handleMasterCompression(event) {
    if (typeof state === 'undefined') return;
    state.masterComp = Number(event.target.value);
    if (typeof setMasterCompression === 'function') {
      setMasterCompression(state.masterComp);
    }
  }

  function handleMasterCeiling(event) {
    if (typeof state === 'undefined') return;
    state.masterCeiling = Number(event.target.value);
    if (typeof setMasterCeiling === 'function') {
      setMasterCeiling(state.masterCeiling);
    }
  }

  function handleMasterFuzz(event) {
    if (typeof state === 'undefined') return;
    state.masterFuzz = Number(event.target.value);
    if (typeof setMasterFuzz === 'function') {
      setMasterFuzz(state.masterFuzz);
    }
    if (typeof maybeCaptureAutomationFromParam === 'function') {
      maybeCaptureAutomationFromParam('masterFuzz', state.masterFuzz);
    }
  }

  function handleDrive(event) {
    if (typeof setDrive === 'function') {
      setDrive(Number(event.target.value));
    }
  }

  function handleSidechain(event) {
    if (typeof state === 'undefined') return;
    state.sidechain = Number(event.target.value);
    state.sidechainAmount = state.sidechain;
    if (typeof maybeCaptureAutomationFromParam === 'function') {
      maybeCaptureAutomationFromParam('sidechain', state.sidechain);
    }
  }

  function handleSidechainSource(event) {
    if (typeof state === 'undefined') return;
    const value = String(event.target.value || 'kick');
    const validSources = ['kick', 'kick-snare', 'kick-snare-clap'];
    state.sidechainSource = validSources.includes(value) ? value : 'kick';
  }

  // ============================================
  // GRUPO 2: MASTER EQ
  // ============================================

  /**
   * Configura listeners para controles de EQ master.
   */
  function setupMasterEqControls() {
    // Toggle EQ
    registerListener('masterEqToggleBtn', 'click', handleEqToggle);
    registerListener('masterEqABBtn', 'click', handleEqToggle);

    // EQ Bands
    registerListener('masterEqLow', 'input', handleEqLow);
    registerListener('masterEqMid', 'input', handleEqMid);
    registerListener('masterEqHigh', 'input', handleEqHigh);

    // EQ Presets
    registerListener('masterEqFlatBtn', 'click', () => applyEqPreset('flat'));
    registerListener('masterEqPunchBtn', 'click', () => applyEqPreset('punch'));
    registerListener('masterEqWarmBtn', 'click', () => applyEqPreset('warm'));
    registerListener('masterEqAirBtn', 'click', () => applyEqPreset('air'));
    registerListener('masterEqMobileBtn', 'click', () => applyEqPreset('mobile'));
    registerListener('masterEqTinyBtn', 'click', () => applyEqPreset('tiny'));
    registerListener('masterEqAutoBtn', 'click', handleEqAuto);

    // Mono Check
    registerListener('monoCheckBtn', 'click', handleMonoCheck);
  }

  function handleEqToggle() {
    if (typeof state === 'undefined' || typeof setMasterEqEnabled !== 'function') return;
    setMasterEqEnabled(!state.masterEqEnabled);
  }

  function handleEqLow(event) {
    if (typeof state === 'undefined' || typeof setMasterEqBands !== 'function') return;
    setMasterEqBands(Number(event.target.value), state.masterEqMid, state.masterEqHigh);
  }

  function handleEqMid(event) {
    if (typeof state === 'undefined' || typeof setMasterEqBands !== 'function') return;
    setMasterEqBands(state.masterEqLow, Number(event.target.value), state.masterEqHigh);
  }

  function handleEqHigh(event) {
    if (typeof state === 'undefined' || typeof setMasterEqBands !== 'function') return;
    setMasterEqBands(state.masterEqLow, state.masterEqMid, Number(event.target.value));
  }

  function applyEqPreset(presetName) {
    if (typeof applyMasterEqPreset === 'function') {
      applyMasterEqPreset(presetName);
    }
  }

  function handleEqAuto() {
    if (typeof applyAutoEqPresetForViewport === 'function') {
      applyAutoEqPresetForViewport();
    }
  }

  function handleMonoCheck() {
    if (typeof state === 'undefined' || typeof setMonoCheck !== 'function') return;
    setMonoCheck(!state.masterMonoCheck);
  }

  // ============================================
  // GRUPO 3: BUS CONTROLS
  // ============================================

  /**
   * Configura listeners para controles de buses (drums/music).
   */
  function setupBusControls() {
    // Volumes
    registerListener('busDrumsVol', 'input', handleBusDrumsVolume);
    registerListener('busMusicVol', 'input', handleBusMusicVolume);

    // Mute buttons
    registerListener('busDrumsMuteBtn', 'click', () => handleBusMute('drums'));
    registerListener('busMusicMuteBtn', 'click', () => handleBusMute('music'));

    // Solo buttons
    registerListener('busDrumsSoloBtn', 'click', () => handleBusSolo('drums'));
    registerListener('busMusicSoloBtn', 'click', () => handleBusSolo('music'));
  }

  function handleBusDrumsVolume(event) {
    const value = Number(event.target.value);
    if (typeof setBusLevel === 'function') {
      setBusLevel('drums', value);
    }
    if (typeof maybeCaptureAutomationFromParam === 'function') {
      maybeCaptureAutomationFromParam('busDrumsVol', value);
    }
  }

  function handleBusMusicVolume(event) {
    const value = Number(event.target.value);
    if (typeof setBusLevel === 'function') {
      setBusLevel('music', value);
    }
    if (typeof maybeCaptureAutomationFromParam === 'function') {
      maybeCaptureAutomationFromParam('busMusicVol', value);
    }
  }

  function handleBusMute(busName) {
    if (typeof toggleBusMute === 'function') {
      toggleBusMute(busName);
    }
  }

  function handleBusSolo(busName) {
    if (typeof toggleBusSolo === 'function') {
      toggleBusSolo(busName);
    }
  }

  // ============================================
  // GRUPO 4: MIX RETURNS
  // ============================================

  /**
   * Configura listeners para niveles de retorno y cue.
   */
  function setupMixReturnsControls() {
    // Return Levels
    registerListener('returnDelayLevel', 'input', handleReturnDelay);
    registerListener('returnReverbLevel', 'input', handleReturnReverb);

    // Cue
    registerListener('cueVolume', 'input', handleCueVolume);
    registerListener('cueOutputMode', 'change', handleCueOutputMode);
  }

  function handleReturnDelay(event) {
    if (typeof state === 'undefined') return;
    const value = Number(event.target.value);
    if (typeof setReturnLevels === 'function') {
      setReturnLevels(value, state.returnReverbLevel);
    }
    if (typeof maybeCaptureAutomationFromParam === 'function') {
      maybeCaptureAutomationFromParam('returnDelayLevel', value);
    }
  }

  function handleReturnReverb(event) {
    if (typeof state === 'undefined') return;
    const value = Number(event.target.value);
    if (typeof setReturnLevels === 'function') {
      setReturnLevels(state.returnDelayLevel, value);
    }
    if (typeof maybeCaptureAutomationFromParam === 'function') {
      maybeCaptureAutomationFromParam('returnReverbLevel', value);
    }
  }

  function handleCueVolume(event) {
    if (typeof state === 'undefined') return;
    state.cueVolume = Math.max(0, Math.min(1.2, Number(event.target.value)));
    if (typeof updateCueRouting === 'function') {
      updateCueRouting();
    }
  }

  function handleCueOutputMode(event) {
    if (typeof state === 'undefined') return;
    state.cueOutputMode = event.target.value === 'split' ? 'split' : 'mix';
    if (typeof updateCueRouting === 'function') {
      updateCueRouting();
    }
  }

  // ============================================
  // GRUPO 5: PDC (Plugin Delay Compensation)
  // ============================================

  /**
   * Configura listeners para compensación de latencia.
   */
  function setupPdcControls() {
    registerListener('pdcInstrumentMs', 'input', handlePdcInstrument);
    registerListener('pdcThereminMs', 'input', handlePdcTheremin);
    registerListener('pdcReturnDelayMs', 'input', handlePdcReturnDelay);
    registerListener('pdcReturnReverbMs', 'input', handlePdcReturnReverb);
    registerListener('pdcAutoBtn', 'click', handlePdcAuto);
    registerListener('pdcMeasureBtn', 'click', handlePdcMeasure);
    registerListener('pdcResetBtn', 'click', handlePdcReset);
  }

  function handlePdcInstrument(event) {
    if (typeof state === 'undefined') return;
    if (typeof ensureExtraLatencyDefaults === 'function') ensureExtraLatencyDefaults();
    state.extraLatencyMs.instrument = Math.max(0, Math.min(120, Number(event.target.value)));
    if (typeof updatePdcCompensationRouting === 'function') updatePdcCompensationRouting();
  }

  function handlePdcTheremin(event) {
    if (typeof state === 'undefined') return;
    if (typeof ensureExtraLatencyDefaults === 'function') ensureExtraLatencyDefaults();
    state.extraLatencyMs.theremin = Math.max(0, Math.min(120, Number(event.target.value)));
    if (typeof updatePdcCompensationRouting === 'function') updatePdcCompensationRouting();
  }

  function handlePdcReturnDelay(event) {
    if (typeof state === 'undefined') return;
    if (typeof ensureExtraLatencyDefaults === 'function') ensureExtraLatencyDefaults();
    state.extraLatencyMs.returnDelay = Math.max(0, Math.min(120, Number(event.target.value)));
    if (typeof updatePdcCompensationRouting === 'function') updatePdcCompensationRouting();
  }

  function handlePdcReturnReverb(event) {
    if (typeof state === 'undefined') return;
    if (typeof ensureExtraLatencyDefaults === 'function') ensureExtraLatencyDefaults();
    state.extraLatencyMs.returnReverb = Math.max(0, Math.min(120, Number(event.target.value)));
    if (typeof updatePdcCompensationRouting === 'function') updatePdcCompensationRouting();
  }

  function handlePdcAuto() {
    if (typeof autoEstimatePdcLatencies === 'function') {
      autoEstimatePdcLatencies();
    }
  }

  function handlePdcMeasure() {
    if (typeof measureAndApplyPdcFromImpulse === 'function') {
      measureAndApplyPdcFromImpulse();
    }
  }

  function handlePdcReset() {
    if (typeof state === 'undefined') return;
    if (typeof DEFAULT_CHANNEL_LATENCY_MS !== 'undefined') {
      state.channelLatencyMs = structuredClone(DEFAULT_CHANNEL_LATENCY_MS);
    }
    if (typeof DEFAULT_EXTRA_LATENCY_MS !== 'undefined') {
      state.extraLatencyMs = structuredClone(DEFAULT_EXTRA_LATENCY_MS);
    }
    document.querySelectorAll('.pdc-latency').forEach((input) => {
      input.value = '0';
    });
    if (typeof updatePdcCompensationRouting === 'function') updatePdcCompensationRouting();
    if (typeof setPdcMeasureStatus === 'function') setPdcMeasureStatus('reset');
  }

  // ============================================
  // GRUPO 6: GROOVE CONTROLS
  // ============================================

  /**
   * Configura listeners para controles de groove.
   */
  function setupGrooveControls() {
    registerListener('swing', 'input', handleSwing);
    registerListener('humanize', 'input', handleHumanize);
    registerListener('delayMix', 'input', handleDelayMix);
  }

  function handleSwing(event) {
    if (typeof state === 'undefined') return;
    state.swing = Number(event.target.value);
  }

  function handleHumanize(event) {
    if (typeof state === 'undefined') return;
    state.humanize = Number(event.target.value);
  }

  function handleDelayMix(event) {
    if (typeof delayWet === 'undefined' || !delayWet) return;
    delayWet.gain.value = Number(event.target.value);
  }

  // ============================================
  // GRUPO 7: UTILITY CONTROLS
  // ============================================

  function setupUtilityControls() {
    registerListener('recBtn', 'click', handleRecording);
    registerListener('exportBtn', 'click', handleExport);
    registerListener('masterExportStemsBtn', 'click', handleExportStems);
    registerListener('undoBtn', 'click', handleUndo);
    registerListener('redoBtn', 'click', handleRedo);
    registerListener('masterUndoBtn', 'click', handleUndo);
    registerListener('masterRedoBtn', 'click', handleRedo);
    registerListener('panicBtn', 'click', handlePanic);
  }

  function handleRecording() {
    if (typeof toggleRecording === 'function') toggleRecording();
  }

  // Graban lo que SUENA (máster y buses en vivo, StemsExport). Los de antes, exportSequenceWav y
  // exportSequenceStemsWav, solo sacan 8 compases de la rejilla vieja (bombo, caja, charles, palmas y bajo
  // con sus sintes): una canción del AutoDJ salía sin instrumentos ni melodía. Quedan de reserva.
  function compasesDeExportacion() {
    return Number(document.getElementById('exportBars')?.value) || 8;
  }

  function handleExport() {
    if (window.StemsExport && typeof window.StemsExport.exportMasterWav === 'function') window.StemsExport.exportMasterWav({ bars: compasesDeExportacion() });
    else if (typeof exportSequenceWav === 'function') exportSequenceWav();
  }

  function handleExportStems() {
    if (window.StemsExport && typeof window.StemsExport.exportStems === 'function') window.StemsExport.exportStems({ bars: compasesDeExportacion() });
    else if (typeof exportSequenceStemsWav === 'function') exportSequenceStemsWav();
  }

  function handleUndo() {
    if (typeof globalUndo === 'function') globalUndo();
    else if (typeof undoAction === 'function') undoAction();
    else if (typeof undoProjectState === 'function') undoProjectState();
  }

  function handleRedo() {
    if (typeof globalRedo === 'function') globalRedo();
    else if (typeof redoAction === 'function') redoAction();
    else if (typeof redoProjectState === 'function') redoProjectState();
  }

  function handlePanic() {
    // FIX dead-call 2026-07-05: panicStopAll nunca existió (botón Panic no-op).
    // Pánico real = parar transporte + matar todas las voces del instrumento.
    if (typeof window.stop === 'function') window.stop();
    if (typeof window.stopAllInstrumentVoices === 'function') window.stopAllInstrumentVoices();
  }

  // ============================================
  // GRUPO 8: RECOVERY CONTROLS
  // ============================================

  function setupRecoveryControls() {
    registerListener('saveRecoveryBtn', 'click', handleSaveRecovery);
    registerListener('recoverySelect', 'change', handleRecoverySelectChange);
    registerListener('toggleRecoveryPinBtn', 'click', handleToggleRecoveryPin);
    registerListener('renameRecoveryBtn', 'click', handleRenameRecovery);
    registerListener('loadRecoveryBtn', 'click', handleLoadRecovery);
    registerListener('deleteRecoveryBtn', 'click', handleDeleteRecovery);
  }

  function handleSaveRecovery() {
    if (typeof saveManualRecoverySnapshot === 'function') saveManualRecoverySnapshot();
  }

  function handleRecoverySelectChange() {
    if (typeof refreshRecoveryUi === 'function') refreshRecoveryUi();
    var selected = typeof getSelectedRecoveryEntry === 'function' ? getSelectedRecoveryEntry() : null;
    var nameInput = document.getElementById('recoveryName');
    if (nameInput && selected) nameInput.value = selected.label || '';
  }

  function handleToggleRecoveryPin() {
    var recoverySelect = document.getElementById('recoverySelect');
    var id = recoverySelect ? recoverySelect.value : '';
    if (typeof toggleRecoveryPinById === 'function') toggleRecoveryPinById(id);
  }

  // FIX dead-calls 2026-07-05: renameRecoveryEntry/loadSelectedRecovery/
  // deleteSelectedRecovery NUNCA existieron — los botones Renombrar/Recuperar/
  // Borrar del panel eran no-ops silenciosos. Rutas reales: los wrappers *ById
  // de src/persistence/recovery-wrappers.js sobre el id del select.
  function selectedRecoveryId() {
    var recoverySelect = document.getElementById('recoverySelect');
    return recoverySelect ? recoverySelect.value : '';
  }

  function handleRenameRecovery() {
    var nameInput = document.getElementById('recoveryName');
    var id = selectedRecoveryId();
    var newName = nameInput ? nameInput.value.trim() : '';
    if (id && newName && typeof renameRecoverySnapshotById === 'function') {
      renameRecoverySnapshotById(id, newName);
    }
  }

  function handleLoadRecovery() {
    var id = selectedRecoveryId();
    if (id && typeof restoreRecoverySnapshotById === 'function') restoreRecoverySnapshotById(id);
  }

  function handleDeleteRecovery() {
    var id = selectedRecoveryId();
    if (id && typeof deleteRecoverySnapshotById === 'function') deleteRecoverySnapshotById(id);
  }

  // ============================================
  // GRUPO 9: SCENE CONTROLS
  // ============================================

  function setupSceneControls() {
    registerListener('saveSceneABtn', 'click', function() { handleSaveScene('A'); });
    registerListener('loadSceneABtn', 'click', function() { handleLoadScene('A'); });
    registerListener('saveSceneBBtn', 'click', function() { handleSaveScene('B'); });
    registerListener('loadSceneBBtn', 'click', function() { handleLoadScene('B'); });
    registerListener('saveSceneCBtn', 'click', function() { handleSaveScene('C'); });
    registerListener('loadSceneCBtn', 'click', function() { handleLoadScene('C'); });
    registerListener('sceneSmoothBtn', 'click', handleSceneSmoothToggle);
    registerListener('sceneTransitionMs', 'input', handleSceneTransitionMs);
  }

  function handleSaveScene(sceneId) {
    if (typeof saveScene === 'function') saveScene(sceneId);
  }

  function handleLoadScene(sceneId) {
    if (typeof loadScene === 'function') loadScene(sceneId);
  }

  function handleSceneSmoothToggle() {
    if (typeof state !== 'undefined') {
      state.sceneRecallSmooth = !state.sceneRecallSmooth;
      if (typeof refreshSceneRecallControls === 'function') refreshSceneRecallControls();
    }
  }

  function handleSceneTransitionMs(event) {
    if (typeof state !== 'undefined') {
      state.sceneTransitionMs = Number(event.target.value);
    }
  }

  // ============================================
  // GRUPO 10: PRESET CONTROLS
  // ============================================

  function setupPresetControls() {
    registerListener('savePresetBtn', 'click', handleSavePreset);
    registerListener('loadPresetBtn', 'click', handleLoadPreset);
    registerListener('applyStableLivePresetBtn', 'click', handleApplyStableLivePreset);
    registerListener('toggleAudioAutoResetBtn', 'click', handleToggleAudioAutoReset);
  }

  function handleSavePreset() {
    if (typeof savePreset === 'function') savePreset();
  }

  function handleLoadPreset() {
    if (typeof loadPreset === 'function') loadPreset();
  }

  function handleApplyStableLivePreset() {
    if (typeof applyStableLivePreset === 'function') {
      var changes = applyStableLivePreset();
      if (typeof refreshWorkspaceLayoutStatus === 'function') {
        refreshWorkspaceLayoutStatus('preset estable: ' + changes + ' ajustes');
      }
    }
  }

  function handleToggleAudioAutoReset() {
    if (typeof audioStabilityAutoResetEnabled !== 'undefined') {
      audioStabilityAutoResetEnabled = !audioStabilityAutoResetEnabled;
      var btn = document.getElementById('toggleAudioAutoResetBtn');
      if (btn) {
        btn.textContent = audioStabilityAutoResetEnabled ? 'Auto Reset FX On' : 'Auto Reset FX Off';
        btn.classList.toggle('active', audioStabilityAutoResetEnabled);
      }
      if (typeof refreshWorkspaceLayoutStatus === 'function') {
        refreshWorkspaceLayoutStatus(audioStabilityAutoResetEnabled ? 'auto reset fx on' : 'auto reset fx off');
      }
    }
  }

  // ============================================
  // API PÚBLICA
  // ============================================

  /**
   * Inicializa todos los listeners del panel Master.
   * Puede llamarse múltiples veces de forma segura (idempotente).
   */
  function init() {
    if (isInitialized) {
      console.warn('[MasterControls] Ya inicializado, use refresh() para re-registrar');
      return;
    }

    setupMasterDynamicsControls();
    setupMasterEqControls();
    setupBusControls();
    setupMixReturnsControls();
    setupPdcControls();
    setupGrooveControls();
    setupUtilityControls();
    setupRecoveryControls();
    setupSceneControls();
    setupPresetControls();

    isInitialized = true;
    console.log(`[MasterControls] Inicializado con ${listenerRegistry.size} listeners`);
  }

  /**
   * Elimina todos los listeners y marca como no inicializado.
   */
  function destroy() {
    removeAllListeners();
    isInitialized = false;
    console.log('[MasterControls] Destruido');
  }

  /**
   * Re-registra todos los listeners (destroy + init).
   * Útil después de re-render del DOM.
   */
  function refresh() {
    destroy();
    init();
  }

  /**
   * Obtiene estadísticas del módulo para diagnóstico.
   * @returns {Object} Estadísticas del módulo
   */
  function getStats() {
    const stats = {
      isInitialized,
      listenerCount: listenerRegistry.size,
      listeners: []
    };

    listenerRegistry.forEach((entry, key) => {
      stats.listeners.push({
        key,
        elementId: entry.elementId || entry.selector,
        eventType: entry.eventType,
        elementExists: !!entry.element?.isConnected
      });
    });

    return stats;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const MasterControls = {
    // API pública
    init,
    destroy,
    refresh,
    getStats,

    // Funciones de registro (para uso externo si es necesario)
    registerListener,
    registerListenerBySelector,
    removeListener,
    removeAllListeners,

    // Grupos individuales (para inicialización selectiva)
    setupMasterDynamicsControls,
    setupMasterEqControls,
    setupBusControls,
    setupMixReturnsControls,
    setupPdcControls,
    setupGrooveControls,
    setupUtilityControls,
    setupRecoveryControls,
    setupSceneControls,
    setupPresetControls
  };

  // Exportación a window
  window.MasterControls = MasterControls;

  // Exportación CommonJS
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MasterControls;
  }

  console.log('[MasterControls] Módulo cargado');

})();

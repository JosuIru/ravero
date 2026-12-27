/**
 * Professional Systems Integration
 *
 * Integra los sistemas profesionales de audio:
 * - MasteringChain: Mastering profesional con LUFS, stereo widening, limiting
 * - PatternVariationManager: Variacion infinita de patrones
 * - VocalChopManager: Sistema de vocal chops y adlibs
 *
 * Este modulo conecta los sistemas con app.js de forma no invasiva.
 */

(function() {
  'use strict';

  // ============================================================================
  // Estado de integracion
  // ============================================================================

  // ⚗ PRUEBA A/B EN CURSO (2026-07-29) — mastering profesional ENCENDIDO por defecto.
  // Estuvo apagado desde que se integró, y con razón: encenderlo con 14 géneros sin
  // perfil (caían a `neutral`) habría dado un veredicto falso. Portados esos perfiles
  // (r343), la comparación ya es justa y se enciende para juzgarla a oído.
  //
  // SI SUENA PEOR, apagar aquí (o `setProMastering(false)` en consola, en caliente y sin
  // recargar) y dejarlo apagado: es una prueba, no una conquista.
  //
  // Lo que hay que vigilar, porque es una limitación REAL del experimento: esta cadena se
  // inserta al FINAL, después del compresor + soft-clip + ceiling + limiter que ya tiene
  // el máster. O sea, comprime lo ya comprimido. Su multibanda encontrará poca dinámica
  // que gobernar y su autoGain tirará hacia el targetLUFS del género, que puede empujar
  // contra el brick-wall de seguridad (masterSafetyClip, que SIGUE después: la protección
  // no se pierde). Si el veredicto es "más fuerte pero más plano", esa es la causa y el
  // arreglo no es tocar los perfiles: es mover el punto de inserción.
  // VEREDICTO (2026-07-29, oído): "más denso y menos cristalino". Se queda APAGADO.
  // El síntoma señala a la topología, no a los perfiles: esta cadena se inserta DESPUÉS
  // del compresor + soft-clip + ceiling + limiter del máster, así que su multibanda
  // comprime una banda alta ya controlada —y los platillos, los hats y el aire son
  // transitorios cortos: aplanarlos ES "perder cristal"— mientras el autoGain empuja
  // hacia el targetLUFS del género y hace trabajar más al limitador. Más denso, menos
  // aire: exactamente lo que sale de comprimir lo ya comprimido.
  // Si algún día se retoma, el arreglo NO es suavizar los perfiles (r343 son correctos y
  // están medidos): es mover el punto de inserción ANTES de la cadena de máster actual,
  // o desactivar la del máster cuando esta entre. Mientras tanto, encender en caliente
  // con `setProMastering(true)` para comparar sin recargar.
  if (typeof window !== 'undefined' && window.PRO_MASTERING === undefined) {
    window.PRO_MASTERING = false;
  }

  const IntegrationState = {
    initialized: false,
    initializing: false,
    initAttempts: 0,
    maxInitAttempts: 20, // Máximo 10 segundos de espera (20 * 500ms)
    masteringChainInstance: null,
    patternVariationInstance: null,
    vocalChopInstance: null,
    masteringEnabled: true,
    variationEnabled: true,
    // Apagado por defecto (2026-07-28, "quita las voces del todo en todos los géneros").
    // Además del guard maestro en VocalChopManager, cortarlo aquí evita que la radio
    // reconstruya el nodo del gestor en cada paso —el OfflineAudioContext cambia por
    // trozo— para algo que no va a sonar. El checkbox de la UI sigue siendo el escape
    // manual: setVocalChopsEnabled lo enciende de verdad.
    vocalChopsEnabled: false,
    lastGenre: 'house',
    masteringBypassNode: null,
    originalMasterConnection: null,
    masteringConnected: false,
    hooksInstalled: false,
    uiControlsInstalled: false,
    lufsDisplayTimerId: null,
    genrePollTimerId: null,
    transportPollTimerId: null,
    sequencerHookInstalled: false,
    barHookInstalled: false
  };

  // ============================================================================
  // Conexión de VocalChops con reintentos
  // ============================================================================

  /**
   * Conecta VocalChops al bus de audio apropiado.
   * Reintenta si los buses no están disponibles inicialmente.
   */
  function connectVocalChopToBus(audioContext, attempt = 0) {
    const vcm = IntegrationState.vocalChopInstance;
    if (!vcm) return;

    const musicBus = window.musicBus;
    const masterBus = window.masterBus;
    const audioBus = musicBus || masterBus || audioContext.destination;
    const busName = musicBus ? 'musicBus' : (masterBus ? 'masterBus' : 'destination');

    // Desconectar primero por si ya estaba conectado
    try { vcm.player?.output?.disconnect(); } catch(e) {}

    vcm.connect(audioBus);
    console.log(`[ProfessionalSystems] VocalChopManager conectado a ${busName}`);

    // Si conectamos a destination y hay menos de 5 intentos, reintentar en 500ms
    // por si los buses se crean después
    if (busName === 'destination' && attempt < 5) {
      setTimeout(() => {
        if (window.musicBus || window.masterBus) {
          connectVocalChopToBus(audioContext, attempt + 1);
        }
      }, 500);
    }
  }

  // ============================================================================
  // Inicializacion de sistemas profesionales
  // ============================================================================

  /**
   * Inicializa todos los sistemas profesionales
   * Debe llamarse despues de que audioCtx este disponible
   */
  function initProfessionalSystems() {
    if (IntegrationState.initialized || IntegrationState.initializing) {
      return;
    }

    const audioContext = window.audioCtx;
    if (!audioContext) {
      IntegrationState.initAttempts++;
      if (IntegrationState.initAttempts >= IntegrationState.maxInitAttempts) {
        console.warn('[ProfessionalSystems] audioCtx no disponible después de múltiples intentos, abortando inicialización');
        return;
      }
      // Solo loguear cada 5 intentos para no saturar la consola
      if (IntegrationState.initAttempts % 5 === 1) {
        console.log(`[ProfessionalSystems] Esperando audioCtx... (intento ${IntegrationState.initAttempts}/${IntegrationState.maxInitAttempts})`);
      }
      setTimeout(initProfessionalSystems, 500);
      return;
    }

    console.log('[ProfessionalSystems] Inicializando sistemas profesionales...');
    IntegrationState.initializing = true;

    try {
      // 1. Inicializar MasteringChain
      if (typeof MasteringChain !== 'undefined' && !IntegrationState.masteringChainInstance) {
        IntegrationState.masteringChainInstance = new MasteringChain(audioContext);
        console.log('[ProfessionalSystems] MasteringChain inicializado');
      } else if (typeof MasteringChain === 'undefined') {
        console.warn('[ProfessionalSystems] MasteringChain no disponible');
      }

      // 2. Inicializar PatternVariationManager
      if (typeof PatternVariationManager !== 'undefined' && !IntegrationState.patternVariationInstance) {
        IntegrationState.patternVariationInstance = new PatternVariationManager();
        console.log('[ProfessionalSystems] PatternVariationManager inicializado');
      } else if (typeof PatternVariationManager === 'undefined') {
        console.warn('[ProfessionalSystems] PatternVariationManager no disponible');
      }

      // 3. Inicializar VocalChopManager
      if (typeof VocalChopManager !== 'undefined' && !IntegrationState.vocalChopInstance) {
        IntegrationState.vocalChopInstance = new VocalChopManager(audioContext);
        // Conectar al bus de música - con reintentos porque los buses pueden no existir aún
        connectVocalChopToBus(audioContext);
      } else if (typeof VocalChopManager === 'undefined') {
        console.warn('[ProfessionalSystems] VocalChopManager no disponible');
      }

      // Conectar MasteringChain a la cadena de audio (solo si PRO_MASTERING===true; con
      // reintentos hasta que los nodos máster existan → activación FIABLE, no lotería).
      ensureMasteringConnection();

      // Configurar hooks en el sistema existente
      setupSystemHooks();

      IntegrationState.initialized = true;
      console.log('[ProfessionalSystems] Todos los sistemas inicializados correctamente');

    } catch (error) {
      console.error('[ProfessionalSystems] Error en inicializacion:', error);
    } finally {
      IntegrationState.initializing = false;
    }
  }

  // ============================================================================
  // Conexion del MasteringChain
  // ============================================================================

  /**
   * Conecta el MasteringChain a la cadena de audio master
   * Se inserta entre masterSafetyTrim y masterStereoOutGain
   */
  function connectMasteringChain() {
    const mastering = IntegrationState.masteringChainInstance;
    if (!mastering) return;
    if (IntegrationState.masteringConnected) return;
    // GATE A/B: la cadena profesional (limiter real ratio-20 + lookahead + bass-mono@120)
    // solo se INSERTA en el grafo si window.PRO_MASTERING === true. Default OFF = el máster
    // actual (compresor-techo suave + brick-wall) intacto → activarla es una decisión A/B
    // consciente y medible (professionalSystems.masteringConnected en el snapshot), no la
    // "lotería de timing" que teníamos. Se activa/desactiva en vivo con setProMastering().
    if (window.PRO_MASTERING !== true) return;

    const audioContext = window.audioCtx;
    const masterSafetyTrim = window.masterSafetyTrim;
    const masterStereoOutGain = window.masterStereoOutGain;
    const masterMonoSplit = window.masterMonoSplit;

    if (!audioContext || !masterSafetyTrim || !masterStereoOutGain) {
      // No fatal: se reintenta al cambiar preset/genero. Silenciamos por default.
      if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
        console.warn('[ProfessionalSystems] Nodos de master no disponibles para conectar mastering (se reintentara)');
      }
      return;
    }

    try {
      // Crear nodo de bypass para poder activar/desactivar el mastering
      IntegrationState.masteringBypassNode = audioContext.createGain();
      IntegrationState.masteringBypassNode.gain.value = 1;

      // Desconectar la conexion original
      // masterSafetyTrim -> masterStereoOutGain
      // masterSafetyTrim -> masterMonoSplit
      try {
        masterSafetyTrim.disconnect(masterStereoOutGain);
        masterSafetyTrim.disconnect(masterMonoSplit);
      } catch (e) {
        // Puede fallar si ya estaba desconectado
      }

      // Nueva cadena: masterSafetyTrim -> MasteringChain -> bypass -> stereo/mono
      masterSafetyTrim.connect(mastering.getInputNode());
      mastering.getOutputNode().connect(IntegrationState.masteringBypassNode);
      IntegrationState.masteringBypassNode.connect(masterStereoOutGain);
      IntegrationState.masteringBypassNode.connect(masterMonoSplit);
      IntegrationState.masteringConnected = true;

      console.log('[ProfessionalSystems] MasteringChain conectado a la cadena de audio');

    } catch (error) {
      console.error('[ProfessionalSystems] Error conectando MasteringChain:', error);
      // Restaurar conexion original en caso de error
      try {
        masterSafetyTrim.connect(masterStereoOutGain);
        masterSafetyTrim.connect(masterMonoSplit);
      } catch (e) { window.RedDeFallos?.anotar(e, 'professional-systems-integration.js · connectMasteringChain'); }
      IntegrationState.masteringConnected = false;
    }
  }

  /**
   * Desconecta el MasteringChain (bypass completo)
   */
  function disconnectMasteringChain() {
    const mastering = IntegrationState.masteringChainInstance;
    if (!mastering) return;

    const audioContext = window.audioCtx;
    const masterSafetyTrim = window.masterSafetyTrim;
    const masterStereoOutGain = window.masterStereoOutGain;
    const masterMonoSplit = window.masterMonoSplit;

    if (!audioContext || !masterSafetyTrim) return;

    try {
      // Desconectar SOLO las conexiones especificas del mastering
      // No usar disconnect() sin argumentos porque desconecta TODO
      try {
        masterSafetyTrim.disconnect(mastering.getInputNode());
      } catch (e) {
        // Puede fallar si ya esta desconectado
      }

      if (IntegrationState.masteringBypassNode) {
        try {
          IntegrationState.masteringBypassNode.disconnect(masterStereoOutGain);
          IntegrationState.masteringBypassNode.disconnect(masterMonoSplit);
        } catch (e) {
          // Puede fallar si ya esta desconectado
        }
      }

      // Restaurar conexion directa
      masterSafetyTrim.connect(masterStereoOutGain);
      masterSafetyTrim.connect(masterMonoSplit);
      IntegrationState.masteringConnected = false;

      console.log('[ProfessionalSystems] MasteringChain desconectado');

    } catch (error) {
      console.error('[ProfessionalSystems] Error desconectando MasteringChain:', error);
      IntegrationState.masteringConnected = false;
    }
  }

  /**
   * Conexión DETERMINISTA del mastering con reintentos (mismo patrón que connectVocalChopToBus).
   * En móvil los nodos máster (masterSafetyTrim/masterStereoOutGain) se crean tras el gesto de
   * usuario, así que el primer connect suele fallar y antes solo se reintentaba al cambiar de
   * género (→ el pro-mastering se activaba o no por azar). Aquí reintentamos cada 500ms hasta
   * que los nodos existan y el connect prenda, o agotar ~15s. Solo actúa con el flag ON.
   */
  function ensureMasteringConnection(attempt = 0) {
    if (window.PRO_MASTERING !== true) return;
    if (IntegrationState.masteringConnected) return;
    connectMasteringChain();
    if (!IntegrationState.masteringConnected && attempt < 30) {
      setTimeout(() => ensureMasteringConnection(attempt + 1), 500);
    }
  }

  /**
   * Toggle A/B del mastering profesional en VIVO (limiter ratio-20 + bass-mono@120).
   * setProMastering(true)  → activa el flag + engancha la cadena (con reintentos si hace falta).
   * setProMastering(false) → bypass + restaura el máster directo actual.
   * Devuelve el estado REAL de conexión (para confirmar en consola). Atajo: window.setProMastering.
   */
  function setProMastering(on) {
    window.PRO_MASTERING = Boolean(on);
    IntegrationState.masteringEnabled = Boolean(on);
    const mastering = IntegrationState.masteringChainInstance;
    if (on) {
      if (mastering && typeof mastering.enable === 'function') mastering.enable();
      ensureMasteringConnection();
    } else if (mastering) {
      if (typeof mastering.bypass === 'function') mastering.bypass();
      disconnectMasteringChain();
    }
    console.log('[ProfessionalSystems] PRO_MASTERING (limiter ratio-20 + bass-mono@120):',
      on ? 'ON' : 'OFF', '→ conectado =', IntegrationState.masteringConnected);
    return IntegrationState.masteringConnected;
  }

  // ============================================================================
  // Hooks del sistema
  // ============================================================================

  /**
   * Configura los hooks para integrar con el sistema existente
   */
  function setupSystemHooks() {
    if (IntegrationState.hooksInstalled) {
      return;
    }
    IntegrationState.hooksInstalled = true;

    // Hook: Cambio de genero
    hookGenreChange();

    // Hook: Step del secuenciador (para variaciones y vocal chops)
    hookSequencerStep();

    // Hook: Cambio de compas (para variaciones de patron)
    hookBarChange();

    // Hook: Stop del transporte (para resetear vocal chops)
    hookTransportStop();

    // Configurar controles de UI
    setupUIControls();

    // Iniciar actualizacion de LUFS display
    startLUFSDisplay();

    console.log('[ProfessionalSystems] Hooks configurados');
  }

  /**
   * Configura los controles de UI para los sistemas profesionales
   */
  function setupUIControls() {
    if (IntegrationState.uiControlsInstalled) {
      return;
    }
    IntegrationState.uiControlsInstalled = true;

    // Control de Mastering
    const masteringCheckbox = document.getElementById('professionalMasteringEnabled');
    if (masteringCheckbox) {
      masteringCheckbox.addEventListener('change', (e) => {
        setMasteringEnabled(e.target.checked);
      });
    }

    // Control de Variacion
    const variationCheckbox = document.getElementById('professionalVariationEnabled');
    if (variationCheckbox) {
      variationCheckbox.addEventListener('change', (e) => {
        setVariationEnabled(e.target.checked);
      });
    }

    // Control de Vocal Chops
    const vocalChopsCheckbox = document.getElementById('professionalVocalChopsEnabled');
    if (vocalChopsCheckbox) {
      vocalChopsCheckbox.addEventListener('change', (e) => {
        setVocalChopsEnabled(e.target.checked);
      });
    }
  }

  /**
   * Inicia la actualizacion periodica del display de LUFS
   */
  function startLUFSDisplay() {
    if (IntegrationState.lufsDisplayTimerId) {
      return;
    }

    const lufsDisplay = document.getElementById('professionalLufsDisplay');
    if (!lufsDisplay) return;

    // En móvil el display ni se ve (fachada mobile-dj) — 500 ms de poll era CPU
    // de fondo regalada en gama baja; 2 s sobra para un badge informativo.
    const lufsDisplayIntervalMs = (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE) ? 2000 : 500;
    IntegrationState.lufsDisplayTimerId = setInterval(() => {
      const lufs = getCurrentLUFS();
      if (lufs && typeof lufs.shortTerm === 'number') {
        const shortTerm = lufs.shortTerm.toFixed(1);
        lufsDisplay.textContent = `LUFS: ${shortTerm}`;
      }
    }, lufsDisplayIntervalMs);
  }

  /**
   * Hook para detectar cambios de genero
   */
  function hookGenreChange() {
    if (IntegrationState.genrePollTimerId) {
      return;
    }

    // Observar cambios en state.autoComposerGenre
    const checkGenreChange = () => {
      const currentGenre = window.state?.autoComposerGenre || 'house';

      if (currentGenre !== IntegrationState.lastGenre) {
        IntegrationState.lastGenre = currentGenre;
        onGenreChanged(currentGenre);
      }
    };

    // Verificar cada segundo (3 s en móvil: solo alimenta UI que la fachada no muestra)
    IntegrationState.genrePollTimerId = setInterval(checkGenreChange,
      (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE) ? 3000 : 1000);

    // Escuchar evento de ArrangementHub si existe
    if (typeof ArrangementHub !== 'undefined' && ArrangementHub.on) {
      ArrangementHub.on('genre:change', (event) => {
        onGenreChanged(event.genre);
      });
    }
  }

  /**
   * Callback cuando cambia el genero
   */
  function onGenreChanged(genre) {
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
      console.log('[ProfessionalSystems] Genero cambiado a:', genre);
    }

    // Actualizar MasteringChain
    if (IntegrationState.masteringChainInstance && IntegrationState.masteringEnabled) {
      IntegrationState.masteringChainInstance.setGenre(genre);
    }

    // Actualizar PatternVariationManager
    if (IntegrationState.patternVariationInstance && IntegrationState.variationEnabled) {
      IntegrationState.patternVariationInstance.setGenre(genre);
    }

    // Actualizar VocalChopManager
    if (IntegrationState.vocalChopInstance && IntegrationState.vocalChopsEnabled) {
      IntegrationState.vocalChopInstance.setGenre(genre);
    }
  }

  /**
   * Hook para el step del secuenciador
   */
  function hookSequencerStep() {
    if (IntegrationState.sequencerHookInstalled) {
      return;
    }
    IntegrationState.sequencerHookInstalled = true;

    // Guardar referencia a la funcion original
    const originalScheduleNote = window.scheduleNote;

    // Solo usar UN metodo de hook para evitar doble ejecucion
    if (typeof originalScheduleNote === 'function') {
      // Envolver la funcion original (metodo preferido)
      window.scheduleNote = function(step, time) {
        // Ejecutar funcion original primero
        originalScheduleNote.call(this, step, time);

        // Ejecutar nuestras extensiones
        onSequencerStep(step, time);
      };

      console.log('[ProfessionalSystems] Hook de scheduleNote instalado');
    } else if (typeof ArrangementHub !== 'undefined' && ArrangementHub.on) {
      // Alternativa SOLO si scheduleNote no esta disponible
      ArrangementHub.on(ArrangementHub.EVENTS?.TICK || 'tick', (event) => {
        onSequencerStep(event.step, event.time);
      });
      console.log('[ProfessionalSystems] Hook via ArrangementHub instalado');
    }
  }

  /**
   * Callback en cada step del secuenciador
   */
  function onSequencerStep(step, time) {
    // DESACTIVADO: VocalChops automáticos completamente deshabilitados
    // El usuario solo quiere voces añadidas manualmente como clips
    // VOCAL CHOPS — reactivados 2026-07-26. El sistema se creaba, se conectaba al bus y se
    // le fijaba el género… y aquí había un `return` que impedía que sonara nunca. La
    // dosificación (probabilidad + separación mínima en compases) vive en
    // VocalChopManager.maybeTrigerVocal; aquí solo se le pregunta por paso.
    if (IntegrationState.vocalChopInstance && IntegrationState.vocalChopsEnabled) {
      const bpm = window.state?.bpm || 120;
      // EL CONTEXTO CAMBIA EN LA RADIO: el gestor se construyó con el AudioContext vivo y
      // guarda su ctx, pero cada trozo de la radio usa un OfflineAudioContext NUEVO. Un nodo
      // del contexto viejo no suena en el nuevo (y conectarlo lanza InvalidAccessError), así
      // que hay que reconstruirlo cuando cambia. Mismo cuidado que el crackle de vinilo de
      // genre-signature-fx: es la trampa recurrente de este motor.
      const ctxAhora = window.audioCtx;
      if (ctxAhora && IntegrationState.vocalChopInstance.ctx !== ctxAhora
          && typeof VocalChopManager !== 'undefined') {
        try {
          const generoPrevio = IntegrationState.vocalChopInstance.currentGenre;
          IntegrationState.vocalChopInstance = new VocalChopManager(ctxAhora);
          if (generoPrevio) IntegrationState.vocalChopInstance.setGenre(generoPrevio);
          connectVocalChopToBus(ctxAhora);
        } catch (e) { window.RedDeFallos?.anotar(e, 'professional-systems-integration.js · onSequencerStep'); /* si no se puede reconstruir, mejor callado que roto */ }
      }
      if (window.state?.playing) {
        try {
          IntegrationState.vocalChopInstance.maybeTriggerVocal(step, time, bpm);
        } catch (e) { window.RedDeFallos?.anotar(e, 'professional-systems-integration.js · onSequencerStep'); /* un adorno no puede tumbar el secuenciador */ }
      }
    }
  }

  /**
   * Hook para detectar cuando se detiene el transporte
   * Resetea los vocal chops para cortar cualquier vocal en curso
   */
  function hookTransportStop() {
    if (IntegrationState.transportPollTimerId) {
      return;
    }

    // Observar cambios en state.playing
    let wasPlaying = false;

    const checkPlayingState = () => {
      const isPlaying = window.state?.playing || false;

      // Detectar transición de playing -> stopped
      if (wasPlaying && !isPlaying) {
        onTransportStopped();
      }

      wasPlaying = isPlaying;
    };

    // 400 ms en todas partes (antes 100 en desktop): solo detecta el flanco play→stop
    // para resetear vocal chops — y los chops automáticos están desactivados. 10 ticks/s
    // permanentes era CPU de fondo regalada para cortar una cola vocal 0.3s antes.
    IntegrationState.transportPollTimerId = setInterval(checkPlayingState, 400);
  }

  /**
   * Callback cuando se detiene el transporte
   */
  function onTransportStopped() {
    // Resetear vocal chops para cortar cualquier vocal en curso
    if (IntegrationState.vocalChopInstance) {
      IntegrationState.vocalChopInstance.reset();
    }
  }

  /**
   * Hook para cambio de compas
   */
  function hookBarChange() {
    if (IntegrationState.barHookInstalled) {
      return;
    }
    IntegrationState.barHookInstalled = true;

    // Solo usar UN metodo de hook para evitar doble ejecucion
    // Preferimos runAutoComposerBar porque es el punto exacto donde se modifican patrones
    const originalRunAutoComposerBar = window.runAutoComposerBar;

    if (typeof originalRunAutoComposerBar === 'function') {
      window.runAutoComposerBar = function() {
        // Aplicar variaciones ANTES del AutoComposer
        applyPatternVariations();

        // Ejecutar AutoComposer original
        const result = originalRunAutoComposerBar.apply(this, arguments);

        return result;
      };

      console.log('[ProfessionalSystems] Hook de runAutoComposerBar instalado');
    } else if (typeof ArrangementHub !== 'undefined' && ArrangementHub.on) {
      // Alternativa SOLO si runAutoComposerBar no esta disponible
      let lastBar = -1;
      ArrangementHub.on(ArrangementHub.EVENTS?.TICK || 'tick', (event) => {
        const currentBar = event.bar || 0;

        if (currentBar !== lastBar) {
          lastBar = currentBar;
          applyPatternVariations();
        }
      });
      console.log('[ProfessionalSystems] Hook de bar via ArrangementHub instalado');
    }
  }

  /**
   * Callback cuando cambia el compas
   */
  function onBarChanged(bar) {
    // Las variaciones se aplican en el hook de runAutoComposerBar
  }

  // LA VARIACIÓN ADORNA LO QUE SUENA, NO ESTRENA UNA PIEZA CALLADA (2026-12-07, juez de caras: el taqsim árabe y la música
  // de cámara, que van sin percusión por su carta, recibían bombos y cajas sueltos, 1 o 2 por compás). Una pieza sin un
  // solo golpe en el compás está callada a propósito (la cara sin batería, el break): un fantasma ahí no es una
  // variación, es un golpe que nadie escribió.
  function piezaCallada(rejilla) {
    return Array.isArray(rejilla) && !rejilla.some(Boolean);
  }

  /**
   * Aplica variaciones a los patrones actuales
   */
  function applyPatternVariations() {
    if (!IntegrationState.patternVariationInstance || !IntegrationState.variationEnabled) {
      return;
    }

    const patterns = window.state?.patterns;
    const velocities = window.state?.velocities || {};

    if (!patterns) return;

    // LA VARIACIÓN SE DEVUELVE (2026-11-16), como el relleno (drum-fills.js, préstamo). Escribía en state.patterns y no
    // reponía nada: donde nadie reescribe la base cada compás, los fantasmas se iban sumando. Lo tapaba el clip del
    // arreglo, que pisaba la rejilla en el paso 0 con el patrón sembrado (y con él se perdían también los fantasmas de ese
    // compás); desde que la batería del motor la dicta lo compuesto (sync-mixer-patterns.js) se vio: medido en reggae, la
    // caja crecía de 3 a 9 golpes en cada ciclo de 8 compases. Con el préstamo: 3-5, la base y un fantasma o dos. Ahora cada compás devuelve lo que puso el anterior —si
    // nadie lo ha tocado después— y su variación va sobre la base.
    for (const prestamo of IntegrationState.prestamosDeVariacion || []) {
      const fila = patterns[prestamo.pista];
      if (Array.isArray(fila) && Boolean(fila[prestamo.paso]) === Boolean(prestamo.nuevo)) fila[prestamo.paso] = prestamo.previo;
    }
    IntegrationState.prestamosDeVariacion = [];
    const escribirPrestado = (pista, paso, valor) => {
      const fila = patterns[pista];
      if (!Array.isArray(fila) || Boolean(fila[paso]) === Boolean(valor)) return;
      IntegrationState.prestamosDeVariacion.push({ pista, paso, previo: fila[paso], nuevo: valor });
      fila[paso] = valor;
    };

    try {
      // LA MISMA CANCIÓN, LA MISMA BATERÍA (2026-10-29): la variación contaba compases desde que se abrió la página,
      // con una semilla de Math.random por sesión, y aceptaba sus golpes con Math.random: el enlace ?n= no repetía su
      // batería. Ahora va con el compás de la CANCIÓN, la semilla de la canción y un dado sembrado por compás.
      const estadoDelCompas = window.state || {};
      const compasDeLaCancion = Number(estadoDelCompas.autoComposerBarCounter) || 0;
      const instanciaDeVariacion = IntegrationState.patternVariationInstance;
      instanciaDeVariacion.currentBar = compasDeLaCancion;
      if (instanciaDeVariacion.drumEngine) {
        instanciaDeVariacion.drumEngine.variationSeed = ((Number(estadoDelCompas.autoComposerSongCounter) || 0) * 137.13) % 1000;
        if (compasDeLaCancion < instanciaDeVariacion.drumEngine.lastFillBar || compasDeLaCancion === 0) instanciaDeVariacion.drumEngine.lastFillBar = 0;
      }
      const dadoDeLaVariacion = window.Semillas
        ? window.Semillas.dadoDelCompas('variacion-infinita', String(estadoDelCompas.autoComposerGenre || ''), 'bateria', compasDeLaCancion)
        : Math.random;

      // Aplicar variacion completa de drums usando la API correcta
      const result = IntegrationState.patternVariationInstance.varyDrums(patterns, velocities);

      if (result && result.patterns) {
        // Aplicar variaciones sutiles (no reemplazar completamente)
        const drumTracks = ['kick', 'snare', 'hihat', 'clap'];

        // RESPETAR LAS FIRMAS DE GÉNERO: este hook (variación infinita) era el
        // QUINTO escritor de state.patterns sin verja — cazado EN VIVO con trampa
        // de stack reescribiendo el clap/hihat prohibidos de ingravidez cada
        // compás. Mismo enforcement que los otros 4: required→1, forbidden→0.
        const genreSignature = (window.AUTO_COMPOSER_GENRE_SIGNATURES || {})[String(window.state?.autoComposerGenre || '').toLowerCase()];
        drumTracks.forEach(track => {
          if (result.patterns[track] && patterns[track] && !piezaCallada(patterns[track])) {
            for (let i = 0; i < patterns[track].length; i++) {
              // Solo aplicar cambios probabilisticos, no eliminar notas existentes
              if (result.patterns[track][i] && !patterns[track][i]) {
                // Ghost note o fill - aplicar probabilisticamente
                if (dadoDeLaVariacion() < 0.3) {
                  escribirPrestado(track, i, result.patterns[track][i]);
                }
              }
            }
            const trackSignature = genreSignature && genreSignature[track];
            if (trackSignature) {
              if (Array.isArray(trackSignature.required)) {
                for (const stepReq of trackSignature.required) {
                  if (stepReq >= 0 && stepReq < patterns[track].length) escribirPrestado(track, stepReq, 1);
                }
              }
              if (Array.isArray(trackSignature.forbidden)) {
                for (const stepForb of trackSignature.forbidden) {
                  if (stepForb >= 0 && stepForb < patterns[track].length) escribirPrestado(track, stepForb, 0);
                }
              }
            }
          }
        });

        // Actualizar velocities si cambiaron
        if (result.velocities) {
          Object.assign(velocities, result.velocities);
        }
      }

    } catch (error) {
      console.error('[ProfessionalSystems] Error aplicando variaciones:', error);
    }
  }

  // ============================================================================
  // API Publica
  // ============================================================================

  /**
   * Habilita/deshabilita el mastering chain
   */
  function setMasteringEnabled(enabled) {
    IntegrationState.masteringEnabled = Boolean(enabled);

    if (IntegrationState.masteringChainInstance) {
      if (enabled) {
        IntegrationState.masteringChainInstance.enable();
        connectMasteringChain();
      } else {
        IntegrationState.masteringChainInstance.bypass();
        disconnectMasteringChain();
      }
    }

    console.log('[ProfessionalSystems] Mastering:', enabled ? 'habilitado' : 'deshabilitado');
  }

  /**
   * Habilita/deshabilita las variaciones de patron
   */
  function setVariationEnabled(enabled) {
    IntegrationState.variationEnabled = Boolean(enabled);
    console.log('[ProfessionalSystems] Variaciones:', enabled ? 'habilitadas' : 'deshabilitadas');
  }

  /**
   * Habilita/deshabilita los vocal chops
   */
  function setVocalChopsEnabled(enabled) {
    IntegrationState.vocalChopsEnabled = Boolean(enabled);
    // El guard maestro de VocalChopManager exige uno de los dos flags globales; sin esto
    // el checkbox de la UI quedaría muerto tras apagar las voces por defecto.
    if (enabled) window.VOCAL_CHOPS = true;

    if (IntegrationState.vocalChopInstance) {
      if (enabled) {
        IntegrationState.vocalChopInstance.enable();
      } else {
        IntegrationState.vocalChopInstance.disable();
      }
    }

    console.log('[ProfessionalSystems] Vocal chops:', enabled ? 'habilitados' : 'deshabilitados');
  }

  /**
   * Obtiene el nivel LUFS actual
   */
  function getCurrentLUFS() {
    if (IntegrationState.masteringChainInstance) {
      return IntegrationState.masteringChainInstance.getLUFS();
    }
    return null;
  }

  /**
   * Obtiene estadisticas del sistema
   */
  function getSystemStats() {
    return {
      initialized: IntegrationState.initialized,
      masteringEnabled: IntegrationState.masteringEnabled,
      // masteringConnected = ¿la MasteringChain (limiter real ratio-20 + bass-mono@120) está
      // REALMENTE insertada en el grafo? Distinto de masteringEnabled (la INTENCIÓN). En móvil
      // el grafo se construye tras el gesto de usuario, así que el primer connect puede fallar
      // y solo reintenta al cambiar género → el máster suena distinto según la sesión (la
      // "lotería" del mapa Fase 4). enabled && !connected = ese bug. Ahora es MEDIBLE.
      masteringConnected: IntegrationState.masteringConnected,
      masteringInstance: Boolean(IntegrationState.masteringChainInstance),
      variationEnabled: IntegrationState.variationEnabled,
      vocalChopsEnabled: IntegrationState.vocalChopsEnabled,
      currentGenre: IntegrationState.lastGenre,
      lufs: getCurrentLUFS()
    };
  }

  /**
   * Dispara un vocal chop manualmente
   */
  function triggerVocalChop(type) {
    if (IntegrationState.vocalChopInstance && IntegrationState.vocalChopsEnabled) {
      const time = window.audioCtx?.currentTime || 0;
      IntegrationState.vocalChopInstance.triggerVocal(type, time);
    }
  }

  // ============================================================================
  // Exportar API
  // ============================================================================

  window.ProfessionalSystems = {
    init: initProfessionalSystems,
    setMasteringEnabled,
    setProMastering,
    ensureMasteringConnection,
    setVariationEnabled,
    setVocalChopsEnabled,
    getCurrentLUFS,
    getSystemStats,
    triggerVocalChop,
    getMasteringChain: () => IntegrationState.masteringChainInstance,
    getVariationManager: () => IntegrationState.patternVariationInstance,
    getVocalChopManager: () => IntegrationState.vocalChopInstance
  };

  // Atajo global para A/B rápido desde la consola: setProMastering(true) / setProMastering(false).
  window.setProMastering = setProMastering;

  // Auto-inicializar cuando el audio esté desbloqueado por gesto del usuario
  if (typeof document !== 'undefined') {
    const initWhenAudioReady = () => {
      // Si audioCtx ya existe y está running, inicializar directamente
      if (window.audioCtx && window.audioCtx.state === 'running') {
        initProfessionalSystems();
        return;
      }

      // Escuchar el evento de desbloqueo del audio (emitido por app.js)
      document.addEventListener('audioContextResumed', () => {
        console.log('[ProfessionalSystems] audioContext resumed, inicializando...');
        initProfessionalSystems();
      }, { once: true });

      // También escuchar cambios de estado del AudioContext si ya existe
      const checkAudioContext = () => {
        if (window.audioCtx) {
          if (window.audioCtx.state === 'running') {
            initProfessionalSystems();
          } else {
            window.audioCtx.addEventListener('statechange', () => {
              if (window.audioCtx.state === 'running') {
                initProfessionalSystems();
              }
            }, { once: true });
          }
        } else {
          // audioCtx aún no existe, esperar un poco y reintentar
          setTimeout(checkAudioContext, 500);
        }
      };

      // Iniciar chequeo después de que el DOM esté listo
      setTimeout(checkAudioContext, 1000);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initWhenAudioReady);
    } else {
      initWhenAudioReady();
    }
  }

  // Exportar para CommonJS
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = window.ProfessionalSystems;
  }

  console.log('[ProfessionalSystems] Modulo de integracion cargado');

})();

/**
 * CAJA NEGRA DEL MOTOR — que «a veces se atasca» deje de ser una sensación y pase a ser una lista (2026-11-17)
 * ================================================================================================
 * EL HUECO. El usuario: «que no falle tanto, que no se congele, que no se atasque a la primera». Las varas de
 * laboratorio dicen que todo va bien (11-07: 0 notas tarde con 12 procesos de fondo, misma riqueza con la CPU
 * a ×6) y él sigue oyendo atascos: ocurren en SU sesión —horas sonando, gestos de verdad, calor, otros
 * programas— y de eso no quedaba nada. El grabador de congelaciones hay que pedirlo a mano antes de que pase,
 * la red de fallos se pierde al recargar, y recargar es justo lo que se hace cuando se atasca.
 *
 * QUÉ HACE. Siempre encendida mientras suena, y sin tocar el sonido: solo lee contadores que otros ya llevan y
 * apunta el momento en que cambian, con lo que sonaba (género, canción, fase, compás, tempo, memoria).
 *   · corte-de-audio     el vigía de fluidez contó un segundo con cortes (el hilo de AUDIO no llegó)
 *   · planificador-tarde el planificador tuvo que resincronizar (el hilo PRINCIPAL no llegó: notas tarde)
 *   · bloqueo            una tarea del hilo principal de más de BLOQUEO_MINIMO_MS, con lo que costó el último
 *                        compás del compositor: si coinciden, el bloqueo ES el compás
 *   · fallo              un error nuevo de la red de fallos
 *   · vigia-nivel        el vigía subió o bajó un peldaño de alivio
 *   · semaforo           el semáforo de escucha cambió de color, con su motivo
 *   · pulso              cada SEGUNDOS_ENTRE_PULSOS sonando: memoria de JS, megas de audio decodificado que
 *                        retiene cada caché (bancos, kits de batería, atmósfera, muestras del mando…) y voces
 *                        vivas. El usuario (11-17): «cuando llevo rato y hago mezclas o toco instrumentos del
 *                        mando se carga la memoria y el semáforo se pone amarillo o rojo, sin otros procesos».
 *                        Eso es algo que se acumula, y el pulso dice QUÉ: la curva de cada caché a lo largo
 *                        de la sesión. Cada módulo que guarda audio se apunta con registrarMedidor.
 *   · arranque           cada carga de la página (build, núcleos): separa una sesión de la siguiente
 *   · suena-bajo         SEGUNDOS_DE_NIVEL seguidos sonando por debajo de NIVEL_BAJO_DB, con todas las palancas de volumen
 *                        (12-22, «apenas se escucha, y al recargar se escucha mejor»: la copia no decía el nivel). Cada
 *                        pulso lleva `nivelDb`, y la copia, la foto de las palancas de ese momento (`alGuardar`).
 *   · pausa / tras-la-pausa   la pausa y, a los 30 s, 2 min y 10 min, qué sigue vivo y qué llega a la salida
 *                        (caja-negra-tras-la-pausa.js; 12-11, «di al pause y un sonido de fondo sigue sonando»)
 * Se guarda en localStorage y sobrevive a la recarga. En el PC de desarrollo (dev-server) la sesión anterior
 * se manda sola a reports/monitor/caja-negra-*.json al arrancar, para leerla sin pedirle nada al usuario.
 *
 * NO es un tercer medidor: los cortes los mide VigiaDeFluidez y el retraso SchedulerSalud. Aquí solo se les
 * pone fecha y contexto. Un tic por segundo que compara cuatro números; no escribe en disco si no hay novedad.
 *
 *   CajaNegraDelMotor.informe()   resumen por tipo y por género, y los últimos sucesos (consola)
 *   CajaNegraDelMotor.eventos()   los sucesos, para inspeccionar
 *   CajaNegraDelMotor.copiar()    el JSON al portapapeles (en la web publicada, donde no hay dev-server)
 *   CajaNegraDelMotor.enviar()    al dev-server ahora, sin esperar a la recarga
 *   CajaNegraDelMotor.guardarCopia()   un archivo con todo: en el móvil lo comparte, en el PC lo descarga
 *                                      (el botón «guardar caja negra» del panel de diagnóstico)
 *   CajaNegraDelMotor.borrar()
 *   CajaNegraDelMotor.registrarMedidor('kits de batería', () => megas)   lo llama cada caché de audio
 *   CajaNegraDelMotor.megasDeBuffer(audioBuffer)                         lo que pesa decodificado
 *   CajaNegraDelMotor.memoriaDeAudio()                                   la foto de ahora, por caché
 */
(function () {
  'use strict';

  const CLAVE_GUARDADO = 'ravero-caja-negra-motor-v1';
  const MAXIMO_EVENTOS = 400;
  // El planificador lleva 0,18 s por delante: un bloqueo de 100 ms ya se come más de la mitad del margen.
  const BLOQUEO_MINIMO_MS = 100;
  // Un atasco serio da decenas de sucesos seguidos; con los primeros de cada minuto se diagnostica, y el resto
  // solo empujaría fuera de la caja lo que pasó antes. Lo que no cabe se cuenta en `omitidos`.
  const TOPE_POR_MINUTO = 12;
  // Uno por sesión, por pausa o por minuto: nunca son la riada, y si un atasco los dejara fuera la caja no diría lo que se le pregunta.
  const TIPOS_SIN_TOPE = ['arranque', 'pulso', 'pausa', 'tras-la-pausa', 'suena-bajo', 'salida-atascada', 'vigia-nivel'];   // 12-27: con el tope por minuto se perdían las curas y los peldaños, y 6 min de silencio parecían «10 cortes por minuto»
  const SEGUNDOS_ENTRE_GUARDADOS = 10;
  // Dos minutos: una sesión de dos horas son 60 pulsos, y una caché que crece se ve de sobra a esa escala.
  const SEGUNDOS_ENTRE_PULSOS = 120;
  // Una intro de las calladas anda por -26 dB: por debajo de esto, doce segundos seguidos, no es la canción.
  const SEGUNDOS_DE_NIVEL = 12;
  const NIVEL_BAJO_DB = -34;
  const SEGUNDOS_ENTRE_AVISOS_DE_NIVEL = 60;
  const RUTA_DEL_DEV_SERVER = '/__dev/monitor-informe';

  let eventosGuardados = cargar();
  const eventosDeAntesDeArrancar = eventosGuardados.length;
  let hayCambiosSinGuardar = false;
  let minutoEnCurso = -1;
  let anotadosEnElMinuto = 0;
  let omitidos = 0;
  let anterior = null;            // foto de los contadores ajenos en el tic anterior
  let segundosSinGuardar = 0;
  let segundosDesdeElPulso = 0;
  let colorDelSemaforo = null;
  let sonandoDesdeMs = null;      // performance.now() del primer tic con la música sonando
  const medidoresDeMemoria = new Map();   // nombre de la caché → función que devuelve sus megas de audio

  function cargar() {
    try {
      const texto = localStorage.getItem(CLAVE_GUARDADO);
      const lista = texto ? JSON.parse(texto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (_fallo) { return []; }
  }

  function guardar() {
    if (!hayCambiosSinGuardar) return;
    hayCambiosSinGuardar = false;
    try { localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(eventosGuardados)); } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: sin almacenamiento: se queda en memoria'); }
  }

  /** Lo que sonaba: lo mínimo para saber DÓNDE pasó, leído de una vez y sin recorrer nada. */
  function loQueSonaba() {
    const estado = window.state || {};
    const memoria = window.performance && window.performance.memory;
    let costeDelUltimoCompasMs = null;
    try {
      // Global léxico del perfilador del AutoDJ (autodj-profiler-recording.js); no cuelga de window.
      if (typeof autoDjProfilerLastTotalMs !== 'undefined') costeDelUltimoCompasMs = Math.round(autoDjProfilerLastTotalMs);   // eslint-disable-line no-undef
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: perfilador sin cargar'); }
    return {
      genero: String(estado.autoComposerGenre || ''),
      variante: String(estado.autoComposerSongVariant || ''),
      cara: nombreDeLaCara(),
      mezcla: estado.autoComposerSecondaryGenre && estado.autoComposerSecondaryGenre !== 'none' ? String(estado.autoComposerSecondaryGenre) + ' ' + Math.round((Number(estado.autoComposerGenreBlend) || 0) * 100) + '%' : '',
      fase: String(estado.autoComposerMacroPhase || ''),
      compas: Number(estado.autoComposerBarCounter) || 0,
      bpm: Math.round(Number(estado.bpm) || 0),
      compasMs: costeDelUltimoCompasMs,
      memoriaMB: memoria && memoria.usedJSHeapSize ? Math.round(memoria.usedJSHeapSize / 1048576) : null,
      oculta: typeof document !== 'undefined' && document.hidden === true,
      // Cargar un banco decodifica y corrige timbre en el hilo principal: si un bloqueo cae con cargas en vuelo, es eso.
      cargandoBancos: typeof window.precargasDeBancosActivas === 'function' ? Number(window.precargasDeBancosActivas()) || 0 : 0,
    };
  }

  function nombreDeLaCara() {
    try { return String(((window.getActiveSongRecipe && window.getActiveSongRecipe()) || {}).name || ''); } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: cara'); return ''; }
  }

  /** Qué instrumento y a qué volumen lleva cada pista (12-28, trance: «un líder apenas se escucha, súper ahogado»: la copia
   *  no decía ni la cara ni quién era el líder, y la pista que dio, un banco cargado, era falsa). */
  function instrumentosPorPista() {
    try {
      const canales = (window.state || {}).channels || {};
      const pistas = (window.arrangementState && window.arrangementState.tracks) || [];
      return pistas.map((pista) => {
        const idDePista = String((pista && pista.id) || '');
        const canal = canales[idDePista] || {};
        const volumen = Number(canal.volume);
        return canal.instrument ? idDePista + '=' + canal.instrument + (Number.isFinite(volumen) ? ':' + volumen.toFixed(2) : '') : '';
      }).filter(Boolean).join(' ');
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: instrumentos por pista'); return ''; }
  }

  function anotar(tipo, detalle) {
    const minuto = Math.floor(Date.now() / 60000);
    if (minuto !== minutoEnCurso) { minutoEnCurso = minuto; anotadosEnElMinuto = 0; }
    anotadosEnElMinuto += 1;
    if (anotadosEnElMinuto > TOPE_POR_MINUTO && TIPOS_SIN_TOPE.indexOf(tipo) < 0) { omitidos += 1; return; }
    const suceso = Object.assign({ hora: new Date().toISOString(), tipo }, detalle || {}, loQueSonaba());
    if (omitidos > 0) { suceso.omitidosAntes = omitidos; omitidos = 0; }
    eventosGuardados.push(suceso);
    if (eventosGuardados.length > MAXIMO_EVENTOS) eventosGuardados.splice(0, eventosGuardados.length - MAXIMO_EVENTOS);
    hayCambiosSinGuardar = true;
  }

  /** Megas que ocupa un AudioBuffer decodificado (Float32 por muestra y canal). Vive fuera del heap de JS. */
  function megasDeBuffer(buffer) {
    if (!buffer) return 0;
    return ((Number(buffer.length) || 0) * (Number(buffer.numberOfChannels) || 1) * 4) / 1048576;
  }

  function memoriaDeAudio() {
    const porCache = {};
    let total = 0;
    for (const [nombre, medir] of medidoresDeMemoria) {
      let megas = 0;
      try { megas = Number(medir()) || 0; } catch (_fallo) { megas = 0; }
      porCache[nombre] = Math.round(megas);
      total += megas;
    }
    // La caché de bancos del sampler (global léxico de app.js) es la única con presupuesto (220 MB, y 16 bancos):
    // si se pasa es que todo «está sonando» o asignado. Se cuenta cada buffer una vez (las zonas lo comparten).
    try {
      // eslint-disable-next-line no-undef
      const bancos = typeof loadedRealInstrumentBanks !== 'undefined' ? loadedRealInstrumentBanks : null;
      if (bancos) {
        const buffersContados = new Set();
        let megasDeBancos = 0;
        // Con nombre y apellido (11-17: una caja negra real traía 23 bancos y 1.170 MB en synthwave y la sonda no
        // lo reprodujo — sin saber CUÁLES eran no había por dónde tirar). «=» asignado a un canal, «♪» ha sonado.
        const asignados = window.PoliticasDeBanco?.bancosAsignadosAlArreglo ? window.PoliticasDeBanco.bancosAsignadosAlArreglo() : new Set();
        const pesoPorBanco = [];
        for (const [clave, datos] of bancos) {
          let megasDeEsteBanco = 0;
          for (const zona of (datos && datos.sampleMap) || []) {
            if (!zona || !zona.buffer || buffersContados.has(zona.buffer)) continue;
            buffersContados.add(zona.buffer);
            megasDeEsteBanco += megasDeBuffer(zona.buffer);
          }
          megasDeBancos += megasDeEsteBanco;
          pesoPorBanco.push({ megas: megasDeEsteBanco, texto: clave + (asignados.has(clave) ? '=' : '') + (window.PoliticasDeBanco?.haSonado?.(clave) ? '♪' : '') + ':' + Math.round(megasDeEsteBanco) });
        }
        porCache.losBancos = pesoPorBanco.sort((uno, otro) => otro.megas - uno.megas).map((banco) => banco.texto).join(' ');
        porCache.bancos = Math.round(megasDeBancos);
        porCache.bancosCargados = bancos.size;
        const expulsados = window.PoliticasDeBanco && typeof window.PoliticasDeBanco.bancosExpulsados === 'function' ? window.PoliticasDeBanco.bancosExpulsados() : null;
        if (expulsados !== null) porCache.bancosExpulsados = expulsados;
        total += megasDeBancos;
      }
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: bancos del sampler'); }
    porCache.total = Math.round(total);
    return porCache;
  }

  function vocesVivas() {
    const voces = {};
    // El búfer de salida, en ms: con ~20 ms cualquier frenazo de la CPU (calor, otro programa) es un corte; con
    // AUDIO_BUFFER_SEGUNDOS se pide más. Va en cada pulso para leer los cortes sabiendo con qué colchón sonaba.
    try {
      const contexto = window.audioCtx;
      if (contexto) voces.bufferMs = Math.round(((Number(contexto.baseLatency) || 0) + (Number(contexto.outputLatency) || 0)) * 1000);
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: latencia de salida'); }
    try { voces.instrumentos = window.InstrumentEngine.getStats().voicePool.activeCount; } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: sin motor'); }
    try { voces.bateria = window.DrumSynthEngine.getStats().activeVoices; } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: sin motor'); }
    try { if (window.MandoMovil && typeof window.MandoMovil.mandos === 'function') voces.mandos = window.MandoMovil.mandos(); } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: sin mando'); }
    return voces;
  }

  function mirarElSemaforo() {
    const semaforo = window.SemaforoDeEscucha && typeof window.SemaforoDeEscucha.estado === 'function' ? window.SemaforoDeEscucha.estado() : null;
    if (!semaforo) return;
    if (colorDelSemaforo !== null && semaforo.semaforo !== colorDelSemaforo) {
      anotar('semaforo', { de: colorDelSemaforo, a: semaforo.semaforo, motivo: String(semaforo.motivo || ''), atrasoMs: Math.round(Number(semaforo.atrasoMs) || 0), retraso: Math.round(Number(semaforo.lag) || 0) });
      // Al ponerse rojo, la foto de la memoria en ese instante: es la pregunta del usuario.
      if (semaforo.semaforo === 'sucia') anotar('pulso', { porque: 'semáforo en rojo', audioMB: memoriaDeAudio(), voces: vocesVivas(), pistas: instrumentosPorPista() });
    }
    colorDelSemaforo = semaforo.semaforo;
  }

  let nivelesRecientes = [];   // energía de la salida, una lectura por segundo sonando
  let segundosDesdeElAvisoDeNivel = SEGUNDOS_ENTRE_AVISOS_DE_NIVEL;
  function nivelMedioDb() {
    if (!nivelesRecientes.length) return null;
    const energia = nivelesRecientes.reduce((suma, una) => suma + una, 0) / nivelesRecientes.length;
    return Math.round(100 * Math.log10(Math.max(energia, 1e-12))) / 10;
  }
  /** Quién podría haberlo bajado: las palancas al minuto de empezar y ahora, y lo que pide el mando. */
  function palancasDelVolumen() {
    const foto = window.FotoDelSonido;
    if (!foto) return null;
    const inicial = foto.inicial();
    return { ahora: foto.tomar().valores, alEmpezar: inicial ? inicial.valores : null, salida: window.masterOutputGain ? window.masterOutputGain.gain.value : null, informe: foto.informe() };
  }
  function mirarElNivel() {
    if (typeof window.getMasterMeterStats !== 'function') return;
    nivelesRecientes.push(Math.pow(10, (Number(window.getMasterMeterStats().rmsDb) || -120) / 10));
    if (nivelesRecientes.length > SEGUNDOS_DE_NIVEL) nivelesRecientes.shift();
    segundosDesdeElAvisoDeNivel += 1;
    if (nivelesRecientes.length < SEGUNDOS_DE_NIVEL || segundosDesdeElAvisoDeNivel < SEGUNDOS_ENTRE_AVISOS_DE_NIVEL) return;
    const nivelDb = nivelMedioDb();
    if (nivelDb >= NIVEL_BAJO_DB) return;
    segundosDesdeElAvisoDeNivel = 0;
    anotar('suena-bajo', { nivelDb, palancas: palancasDelVolumen() });
  }

  function fotoDeLosContadores() {
    const vigia = window.VigiaDeFluidez && typeof window.VigiaDeFluidez.estado === 'function' ? window.VigiaDeFluidez.estado() : null;
    const planificador = window.SchedulerSalud || null;
    return {
      segundosConCortes: vigia ? Number(vigia.segundosConCortes) || 0 : 0,
      deficitDelUltimoCorteMs: vigia ? Number(vigia.deficitDelUltimoCorteMs) || 0 : 0,
      nivelDelVigia: vigia ? Number(vigia.nivel) || 0 : 0,
      resincronizaciones: planificador ? Number(planificador.resyncs) || 0 : 0,
      criticos: planificador ? Number(planificador.criticos) || 0 : 0,
      ultimoRetrasoMs: planificador ? Number(planificador.ultimoLagMs) || 0 : 0,
    };
  }

  function ticDeUnSegundo() {
    try {
      const estado = window.state || {};
      if (estado.playing !== true || window.__RADIO_RENDER_OFFLINE === true) { anterior = null; sonandoDesdeMs = null; nivelesRecientes = []; }
      else {
        if (sonandoDesdeMs === null) sonandoDesdeMs = performance.now();
        const ahora = fotoDeLosContadores();
        if (anterior) {
          if (ahora.segundosConCortes > anterior.segundosConCortes) {
            anotar('corte-de-audio', { segundos: ahora.segundosConCortes - anterior.segundosConCortes, deficitMs: ahora.deficitDelUltimoCorteMs, nivelDelVigia: ahora.nivelDelVigia });
          }
          if (ahora.resincronizaciones > anterior.resincronizaciones) {
            anotar('planificador-tarde', { veces: ahora.resincronizaciones - anterior.resincronizaciones, criticos: ahora.criticos - anterior.criticos, retrasoMs: ahora.ultimoRetrasoMs });
          }
          if (ahora.nivelDelVigia !== anterior.nivelDelVigia) {
            anotar('vigia-nivel', { de: anterior.nivelDelVigia, a: ahora.nivelDelVigia });
          }
        }
        anterior = ahora;
        mirarElSemaforo();
        mirarElNivel();
        segundosDesdeElPulso += 1;
        if (segundosDesdeElPulso >= SEGUNDOS_ENTRE_PULSOS) {
          segundosDesdeElPulso = 0;
          anotar('pulso', { nivelDb: nivelMedioDb(), audioMB: memoriaDeAudio(), voces: vocesVivas(), pistas: instrumentosPorPista() });
        }
      }
      segundosSinGuardar += 1;
      if (segundosSinGuardar >= SEGUNDOS_ENTRE_GUARDADOS) { segundosSinGuardar = 0; guardar(); }
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: tic de un segundo'); }
  }

  function vigilarBloqueos() {
    try {
      const observador = new window.PerformanceObserver(function (lista) {
        const estado = window.state || {};
        if (estado.playing !== true || sonandoDesdeMs === null) return;   // un bloqueo con la música parada no atasca nada
        for (const entrada of lista.getEntries()) {
          // Las tareas llegan en lote y con retraso: la carga de la página (segundos) llegaba ya con la música sonando.
          if (entrada.startTime < sonandoDesdeMs) continue;
          if (entrada.duration >= BLOQUEO_MINIMO_MS) anotar('bloqueo', { duracionMs: Math.round(entrada.duration) });
        }
      });
      observador.observe({ entryTypes: ['longtask'] });
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: navegador sin longtask'); }
  }

  function resumen() {
    const porTipo = {};
    const porGenero = {};
    for (const suceso of eventosGuardados) {
      porTipo[suceso.tipo] = (porTipo[suceso.tipo] || 0) + 1;
      if (suceso.tipo === 'arranque' || suceso.tipo === 'vigia-nivel' || suceso.tipo === 'pulso') continue;
      const clave = suceso.genero || '(sin género)';
      if (!porGenero[clave]) porGenero[clave] = {};
      porGenero[clave][suceso.tipo] = (porGenero[clave][suceso.tipo] || 0) + 1;
    }
    return { porTipo, porGenero, total: eventosGuardados.length };
  }

  function informe() {
    const datos = resumen();
    const imprimir = (window.Logger && window.Logger.raw && window.Logger.raw.log) ? window.Logger.raw.log.bind(console) : console.warn.bind(console);
    imprimir('══ CAJA NEGRA DEL MOTOR — ' + datos.total + ' sucesos · build ' + (window.__BUILD__ || '?') + ' ══');
    try {
      console.table(datos.porTipo); console.table(datos.porGenero);
      // La curva de memoria: un pulso por fila, una columna por caché. Lo que crece sin bajar es lo que se acumula.
      console.table(eventosGuardados.filter((suceso) => suceso.tipo === 'pulso').slice(-40)
        .map((suceso) => Object.assign({ hora: suceso.hora.slice(11, 19), genero: suceso.genero, jsMB: suceso.memoriaMB }, suceso.audioMB)));
      console.table(eventosGuardados.filter((suceso) => suceso.tipo !== 'pulso').slice(-25));
    }
    catch (_fallo) { imprimir(JSON.stringify(datos)); }
    return datos;
  }

  function paquete(sucesos) {
    let alGuardar = null;
    try { alGuardar = Object.assign({ nivelDb: nivelMedioDb(), palancas: palancasDelVolumen(), pistas: instrumentosPorPista() }, loQueSonaba()); } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: foto del volumen al guardar'); }
    // El equipo y su salida: sin esto, una caja negra de cortes no dice si era un búfer corto o falta de fuerza.
    const contextoDeAudio = window.audioCtx;
    const equipo = { nucleos: Number(navigator.hardwareConcurrency) || null, margenDeSalidaS: contextoDeAudio ? contextoDeAudio.baseLatency : null, retrasoDeSalidaS: contextoDeAudio ? contextoDeAudio.outputLatency : null,
      muestrasPorSegundo: contextoDeAudio ? contextoDeAudio.sampleRate : null, vigia: window.VigiaDeFluidez?.estado?.() || null, atasco: window.SalidasDeAudio?.atasco?.estado?.() || null };
    return { tipo: 'caja-negra', build: window.__BUILD__ || '?', enviado: new Date().toISOString(), equipo, alGuardar, resumen: resumen(), hallazgos: sucesos };
  }

  function esElPcDeDesarrollo() {
    return /^(localhost|127\.0\.0\.1)$/.test(String(window.location && window.location.hostname));
  }

  function enviar(sucesos) {
    const lista = Array.isArray(sucesos) ? sucesos : eventosGuardados.slice();
    if (!esElPcDeDesarrollo() || !lista.length || typeof window.fetch !== 'function') return Promise.resolve(false);
    return window.fetch(RUTA_DEL_DEV_SERVER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(paquete(lista)) })
      .then((respuesta) => respuesta.ok)
      .catch(() => false);   // servidor estático sin esa ruta: la caja sigue en localStorage
  }

  function copiar() {
    const texto = JSON.stringify(paquete(eventosGuardados), null, 1);
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).catch(() => {}); } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: sin portapapeles'); }
    return texto;
  }

  /**
   * Una copia en un archivo, para sacarla de donde no hay consola ni dev-server (el móvil, la web publicada).
   * En el teléfono se ofrece COMPARTIR primero, que es como sale un archivo de ahí; si no, se descarga.
   * Devuelve 'compartida', 'descargada' o 'copiada' (al portapapeles, último recurso), o 'fallo'.
   */
  async function guardarCopia() {
    guardar();
    const texto = JSON.stringify(paquete(eventosGuardados), null, 1);
    const nombre = 'ravero-caja-negra-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '') + '.json';
    try {
      const archivo = (typeof File === 'function') ? new File([texto], nombre, { type: 'application/json' }) : null;
      if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) {
        await navigator.share({ files: [archivo], title: 'Caja negra de Ravero' });
        return 'compartida';
      }
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: compartir (cancelado o sin permiso)'); }
    try {
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
      enlace.download = nombre;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);
      return 'descargada';
    } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: descargar la copia'); }
    try { await navigator.clipboard.writeText(texto); return 'copiada'; } catch (fallo) { window.RedDeFallos?.anotar(fallo, 'caja negra: copiar la copia'); }
    return 'fallo';
  }

  // La sesión ANTERIOR, antes de mezclarla con esta: solo si dejó algo más que arranques.
  const sesionAnterior = eventosGuardados.slice(0, eventosDeAntesDeArrancar);
  if (sesionAnterior.some((suceso) => suceso.tipo !== 'arranque' && suceso.enviado !== true)) {
    enviar(sesionAnterior).then((llego) => {
      if (!llego) return;
      for (const suceso of sesionAnterior) suceso.enviado = true;   // no mandar lo mismo en cada recarga
      hayCambiosSinGuardar = true;
    });
  }

  anotar('arranque', { build: window.__BUILD__ || '?', nucleos: Number(navigator.hardwareConcurrency) || null });
  vigilarBloqueos();
  setInterval(ticDeUnSegundo, 1000);
  // Recargar es lo que se hace cuando se atasca: lo último tiene que estar en disco antes de irse.
  window.addEventListener('pagehide', guardar);
  document.addEventListener('visibilitychange', function () { if (document.hidden) guardar(); });

  window.CajaNegraDelMotor = {
    anotar,
    registrarMedidor(nombre, medir) { if (typeof medir === 'function') medidoresDeMemoria.set(String(nombre), medir); },
    megasDeBuffer,
    memoriaDeAudio,
    eventos: () => eventosGuardados.slice(),
    resumen,
    informe,
    enviar,
    copiar,
    guardarCopia,
    borrar() { eventosGuardados = []; hayCambiosSinGuardar = true; guardar(); },
  };
})();

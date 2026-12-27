/**
 * BITÁCORA DEL MOTOR (2026-10-11) — lo que el motor decide, contado en directo a otra pantalla.
 * ============================================================================
 * Idea de las tres de la mañana del usuario: una segunda pantalla que vaya señalando quién
 * compone, quién vigila, quién baja el volumen y qué suena de verdad en cada momento de cada
 * canción — como obra, como clase y como herramienta para cazar lo tapado, lo que no llega,
 * lo que sobra y lo que se pisan dos. La pantalla es monitor.html; esto es lo que habla con ella.
 *
 * COSTE CERO EN REPOSO. Todo lo que cuesta (analizadores por canal, la traza por nota, el
 * espía de autores de fader) solo existe mientras un monitor saluda por el canal: el monitor
 * dice «busco» cada dos segundos y, si calla seis, la Bitácora desmonta sus taps y vuelve a
 * dormir. Sin monitor abierto, cada enganche del motor es un `if (bitacora.activa)` en falso.
 *
 * Por qué cuesta poco aun encendida: las decisiones (escribir un clip, mover un fader, cambiar
 * de sección) ocurren decenas de veces por minuto, no por muestra; anotarlas es meter un objeto
 * en un array. Lo caro de verdad es PINTAR, y eso lo hace la otra ventana: aquí solo se mide a
 * 4 Hz (un FFT pequeño por canal) y se manda un lote cada 250 ms por BroadcastChannel.
 *
 * DE DÓNDE SALE CADA COSA — casi todo ya existía dormido; la Bitácora lo despierta:
 *   · quién escribió cada clip y a quién pisó  → envoltorio de window.refreshAutoDjManagedClipMidi
 *     (notas YA acabadas) + AutoDJCompositionTrace (generador, papel, escritores pisados).
 *   · notas que SUENAN y las que se callan      → TrazaNota (trigger-one-shot: pico, factores, y
 *     las CALLADA/BLOQUEADA con su motivo). La Bitácora es un oyente; no llena sus entradas.
 *   · golpes de batería y pasos que se caen     → traceRadioActual / traceRadioSalida del disparo
 *     por paso (track-step-trigger), con la hora del paso.
 *   · quién mueve cada fader                     → setChannelVolume (el sumidero único) + la pila:
 *     el primer marco de src/ que no sea el embudo es el autor.
 *   · cuánto suena cada pista y en qué banda     → un AnalyserNode por canal (fijo o melódico),
 *     colgado del fader: lo que mide es lo que sale de la pista, no lo que se pidió. La batería
 *     de MUESTRAS no tiene canal por pieza (va directa al bus): cada golpe deriva a un colector
 *     por pieza (derivarGolpe, en real-drum-samples). La sintetizada por worklet sigue sin medida.
 *   · directores, guardianes, gobernadores       → cambios de sección/fase/cara/acorde, recortes
 *     de bus (presencia, medidor, saturación) y reescrituras de arreglo, sondeados en el pulso.
 *
 * Protocolo (canal 'ravero-bitacora-v1'):
 *   monitor → motor: {tipo:'busco'} cada 2 s · {tipo:'adios'} al cerrar
 *   motor → monitor: {tipo:'hola'} · {tipo:'pulso', …} 4 Hz · {tipo:'lote', eventos:[…]} 4 Hz
 *
 * Consola: Bitacora.abrirMonitor() abre la segunda pantalla · Bitacora.activa · encender() /
 * apagar() a mano (sin monitor se apaga sola a los 6 s salvo que se encienda con {fija:true}).
 */
(function () {
  'use strict';

  const NOMBRE_DEL_CANAL = 'ravero-bitacora-v1';
  const SILENCIO_DEL_MONITOR_MS = 6000;
  const PERIODO_DEL_PULSO_MS = 250;
  // Se lee cada 50 ms y se promedia en el pulso: una lectura suelta de 46 ms cada cuarto de
  // segundo casi nunca pilla un bombo o un acorde picado (medido: el bombo salía a −120 dB tres
  // pulsos de cada cuatro). Con 2048 muestras a 20 Hz se cubre más del 90 % del tiempo.
  const PERIODO_DE_MEDIDA_MS = 50;
  // Un lote no puede crecer sin techo si la otra ventana va lenta: lo que se pierde se cuenta.
  const TOPE_DE_EVENTOS_POR_LOTE = 900;
  // Pasos que no son noticia: una semicorchea vacía de un clip no es una nota que se cayó.
  const MOTIVOS_SIN_INTERES = new Set(['paso-sin-nota']);
  const TAMANO_DEL_ANALISIS = 2048;
  // Bordes de banda en Hz: sub · grave · medio · presencia · aire. Con cinco basta para decir
  // «el pad tapa al lead en el medio» sin convertir el monitor en un analizador de espectro.
  const BORDES_DE_BANDA = [60, 250, 2000, 6000];
  // Diez octavas (centros 31 Hz … 16 kHz) para el mapa de frecuencias del monitor.
  const BORDES_DE_OCTAVA = [44, 88, 177, 355, 710, 1420, 2840, 5680, 11360];
  const NOMBRES_DE_NOTA = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si'];

  let canalDeDifusion = null;
  let ultimoSaludoMs = 0;
  let encendidaAMano = false;
  let temporizadorDelPulso = null;
  let temporizadorDeMedida = null;
  let acumuladoPorPista = {};
  let eventosPendientes = [];
  let eventosPerdidos = 0;
  let pasoEnCurso = { pista: '', tiempo: 0 };
  let fotoAnterior = null;
  const analizadoresPorNodo = new Map();
  // Batería de muestras: cada golpe va directo al bus. Un colector por pieza recibe una
  // derivación de cada golpe (derivarGolpe) y lleva su propio analizador.
  const colectoresPorPista = new Map();
  const PISTA_DE_LA_PIEZA = { 'hihat-open': 'hihat', 'hihat-closed': 'hihat', 'hihat-pedal': 'hihat' };
  // El motor re-afina los mismos clips muchas veces (medido: 2.377 escrituras en 90 s de house):
  // solo se cuenta una escritura si cambió el autor o las notas de ese clip.
  const ultimaFirmaPorClip = new Map();
  const envoltoriosRestaurables = [];

  function ahoraEnAudio() {
    return (window.audioCtx && window.audioCtx.currentTime) || 0;
  }

  // Un fallo de la Bitácora NO pasa por RedDeFallos: aquella pinta una franja roja en la pantalla
  // de Ravero, y lo que se rompe aquí es el monitor, no la música. Se cuenta, se dice una vez por
  // consola y viaja a la otra pantalla, que es donde se está mirando.
  const fallosPorContexto = new Map();
  function fallo(error, contexto) {
    const veces = (fallosPorContexto.get(contexto) || 0) + 1;
    fallosPorContexto.set(contexto, veces);
    if (veces === 1) console.warn('[Bitacora]', contexto, error);
    if (Bitacora.activa && veces <= 3) eventosPendientes.push({ tipo: 'decision', rol: 'guardian', quien: 'Bitácora', que: `fallo en ${contexto}: ${error && error.message}`, t: ahoraEnAudio() });
  }

  function anotar(evento) {
    if (!Bitacora.activa) return;
    if (eventosPendientes.length >= TOPE_DE_EVENTOS_POR_LOTE) { eventosPerdidos += 1; return; }
    if (!Number.isFinite(evento.t)) evento.t = ahoraEnAudio();
    eventosPendientes.push(evento);
  }

  // Salidas extra (otro aparato por el relé del mando: src/mando/mando-monitor.js). Reciben los
  // mismos mensajes que el canal local; si una falla, las demás siguen.
  const salidasExtra = new Set();
  function enviar(mensaje) {
    if (canalDeDifusion) {
      try { canalDeDifusion.postMessage(mensaje); } catch (e) { fallo(e, 'enviar'); }
    }
    for (const salida of salidasExtra) {
      try { salida(mensaje); } catch (e) { fallo(e, 'salidaExtra'); }
    }
  }

  function anadirSalida(salida) {
    salidasExtra.add(salida);
    return () => salidasExtra.delete(salida);
  }

  // Un monitor remoto saluda por el relé, no por el canal: cuenta igual para seguir encendida.
  function saludoRemoto() {
    ultimoSaludoMs = Date.now();
    if (!Bitacora.activa) encender();
  }

  // El enlace para abrir el monitor en OTRO aparato: la sala de la nube del mando y la llave de
  // pantalla. Sin sala en la nube no hay enlace (el mando tiene que estar encendido). Desde
  // localhost el enlace no lo alcanza un móvil: se dice en el monitor, no se esconde.
  function enlaceParaOtraPantalla() {
    const sala = typeof window.MandoMovil?.salaEnLaNube === 'function' ? window.MandoMovil.salaEnLaNube() : null;
    if (!sala || !sala.sala || !sala.token) return null;
    const rele = String(sala.base).replace(/^http/, 'ws') + '/sala/' + sala.sala;   // https → wss, http → ws
    const pagina = new URL('monitor.html', location.href);
    pagina.search = ''; pagina.hash = '';
    return { url: `${pagina.href}#rele=${encodeURIComponent(rele)}&t=${sala.token}`, local: /^(localhost|127\.)/.test(location.hostname) };
  }

  // El autor de un fader: la pila tiene arriba la propia Bitácora y el embudo (setChannelVolume);
  // el que DECIDE es el primer marco del motor por debajo de ellos.
  function autorDeLaPila() {
    const marcos = String(new Error().stack || '').split('\n').slice(2);
    for (const marco of marcos) {
      const encontrado = marco.match(/at (?:([\w$.<>]+) )?\(?.*?\/((?:src\/[^:]+)|app\.js):(\d+)/);
      if (!encontrado) continue;
      const archivo = encontrado[2];
      if (/bitacora-del-motor|set-channel-volume/.test(archivo)) continue;
      const nombreCorto = archivo.replace(/^src\/[^/]+\//, '').replace(/\.js$/, '');
      return { archivo: nombreCorto, funcion: encontrado[1] || '', linea: Number(encontrado[3]) };
    }
    return { archivo: '?', funcion: '', linea: 0 };
  }

  function nombreDeNota(midi) {
    const numero = Math.round(Number(midi));
    if (!Number.isFinite(numero)) return '';
    return NOMBRES_DE_NOTA[((numero % 12) + 12) % 12];
  }

  // ── ENGANCHES QUE LLAMA EL MOTOR (todos baratos y en falso si no hay monitor) ──────────────

  // Final de refreshAutoDjManagedClipMidi: las notas ya pasaron por toda la cadena de acabado.
  function clipEscrito(clip, resultado) {
    if (!Bitacora.activa || !clip) return;
    try {
      const traza = clip.__compositionTrace || {};
      const clipMidi = window.midiClips && clip.midiClipId ? window.midiClips[clip.midiClipId] : null;
      const notas = clipMidi && Array.isArray(clipMidi.notes) ? clipMidi.notes : [];
      const firma = `${traza.generator}|${traza.noteHash}|${notas.length}|${clip.startBar}`;
      const claveDelClip = String(clip.id || clip.midiClipId || '');
      if (ultimaFirmaPorClip.get(claveDelClip) === firma) return;
      if (ultimaFirmaPorClip.size > 4000) ultimaFirmaPorClip.clear();
      ultimaFirmaPorClip.set(claveDelClip, firma);
      let grave = 127; let agudo = 0; let sumaDeVelocidades = 0;
      for (const nota of notas) {
        const altura = Number(nota.pitch ?? nota.note);
        if (Number.isFinite(altura)) { grave = Math.min(grave, altura); agudo = Math.max(agudo, altura); }
        sumaDeVelocidades += Number(nota.velocity) || 0;
      }
      anotar({
        tipo: 'escrita',
        pista: String(clip.trackId || ''),
        quien: String(traza.generator || 'sin firma'),
        papel: String(traza.role || ''),
        compas: Number(clip.startBar) || 0,
        compases: Math.max(1, Number(clip.durationBars) || 1),
        notas: notas.length,
        grave: notas.length ? grave : null,
        agudo: notas.length ? agudo : null,
        velocidad: notas.length ? Math.round(sumaDeVelocidades / notas.length) : 0,
        seccion: String(traza.section || ''),
        pisados: Array.isArray(traza.pisados) ? traza.pisados.map((pisado) => String(pisado.generator)) : [],
        resultado: resultado === true ? 'escrito' : String(resultado || ''),
      });
    } catch (e) { fallo(e, 'clipEscrito'); }
  }

  // setChannelVolume: `pedido` es lo que quería quien llamó; `despues`, lo que quedó tras las
  // políticas (colchón, aire) y el limitador de pendiente. Si difieren, alguien más acotó.
  function faderEscrito(pista, antes, despues, pedido, opciones) {
    if (!Bitacora.activa) return;
    const anterior = Number(antes); const nuevo = Number(despues);
    // Solo los movimientos que se oyen: el limitador escribe cada compás pasitos de nada.
    const diferenciaDb = 20 * Math.log10(Math.max(1e-4, nuevo) / Math.max(1e-4, Number.isFinite(anterior) ? anterior : 0));
    if (Number.isFinite(anterior) && Math.abs(diferenciaDb) < 1.5 && !(opciones && opciones.silencioIntencional)) return;
    const autor = autorDeLaPila();
    anotar({
      tipo: 'fader', pista: String(pista), antes: anterior, despues: nuevo, pedido: Number(pedido),
      quien: autor.archivo, funcion: autor.funcion, linea: autor.linea,
      usuario: !!(opciones && opciones.userTouched),
      silencio: opciones && opciones.silencioIntencional ? String(opciones.silencioIntencional) : '',
    });
  }

  function pasoEmpieza(pista, tiempo) {
    pasoEnCurso.pista = String(pista || '').toLowerCase();
    pasoEnCurso.tiempo = Number(tiempo) || 0;
  }

  function pasoSuena(pista, velocidad) {
    if (!Bitacora.activa) return;
    const nombre = String(pista || '').toLowerCase();
    anotar({ tipo: 'golpe', pista: nombre, vel: Number(velocidad) || 0, t: pasoEnCurso.tiempo || ahoraEnAudio() });
  }

  function pasoSale(pista, motivo) {
    if (!Bitacora.activa || MOTIVOS_SIN_INTERES.has(motivo)) return;
    anotar({ tipo: 'caida', pista: String(pista || '').toLowerCase(), motivo: String(motivo || '?'), t: pasoEnCurso.tiempo || ahoraEnAudio() });
  }

  // Oyente de TrazaNota (trigger-one-shot): una nota melódica que suena, o que no.
  function notaDeLaTraza(entrada) {
    if (!entrada) return;
    if (entrada.ruta === 'CALLADA' || entrada.ruta === 'BLOQUEADA') {
      anotar({ tipo: 'caida', pista: String(entrada.pista || '').toLowerCase(), motivo: String(entrada.motivo || entrada.ruta) });
      return;
    }
    anotar({
      tipo: 'nota', pista: String(entrada.pista || '').toLowerCase(), midi: Number(entrada.midi),
      pico: Number(entrada.pico) || 0, fuente: String(entrada.fuente || ''), t: Number(entrada.tiempo) || ahoraEnAudio(),
    });
  }

  // ── ENVOLTORIOS RESTAURABLES sobre la traza de composición ─────────────────────────────────
  function envolverMetodo(objeto, nombreDelMetodo, alLlamar) {
    if (!objeto || typeof objeto[nombreDelMetodo] !== 'function') return;
    const original = objeto[nombreDelMetodo];
    objeto[nombreDelMetodo] = function (...argumentos) {
      const devuelto = original.apply(this, argumentos);
      try { alLlamar(argumentos, devuelto); } catch (e) { fallo(e, nombreDelMetodo); }
      return devuelto;
    };
    envoltoriosRestaurables.push(() => { objeto[nombreDelMetodo] = original; });
  }

  function engancharTrazas() {
    // El final de la cadena de acabado: se envuelve el público desde aquí (y no con dos líneas
    // dentro del monolito, que está en su tope de tamaño). Casi todos lo llaman por window.* en
    // el momento; quien guardó la referencia antes (arrangement-health) se queda sin firmar.
    envolverMetodo(window, 'refreshAutoDjManagedClipMidi', ([clip], resultado) => clipEscrito(clip, resultado));
    const traza = window.AutoDJCompositionTrace;
    envolverMetodo(traza, 'recordLayerEvents', ([generador, cuantos, info]) => {
      anotar({ tipo: 'capa', quien: String(generador), eventos: Number(cuantos) || 0, seccion: String(info?.section || '') });
    });
    envolverMetodo(traza, 'recordArrangementRewrite', ([info]) => {
      anotar({ tipo: 'decision', rol: 'director', quien: 'Reescritura del arreglo', que: String(info?.mode || '?'), detalle: String(info?.section || '') });
    });
    if (window.TrazaNota) {
      const trazaDeNotas = window.TrazaNota;
      const estabaActiva = trazaDeNotas.activa === true;
      trazaDeNotas.oyentes = trazaDeNotas.oyentes || new Set();
      trazaDeNotas.oyentes.add(notaDeLaTraza);
      // Si nadie más la tenía encendida, se enciende para oír sin llenar sus entradas.
      if (!estabaActiva) { trazaDeNotas.activa = true; trazaDeNotas.soloOyentes = true; }
      envoltoriosRestaurables.push(() => {
        trazaDeNotas.oyentes.delete(notaDeLaTraza);
        if (!estabaActiva && trazaDeNotas.soloOyentes) { trazaDeNotas.activa = false; trazaDeNotas.soloOyentes = false; }
      });
    }
  }

  // ── MEDIDA POR CANAL ──────────────────────────────────────────────────────────────────────
  function nodosDeSalidaPorPista() {
    const lista = [];
    const fijos = window.channels || {};
    for (const nombre of Object.keys(fijos)) {
      const nodo = fijos[nombre] && fijos[nombre].gain;
      if (nodo && typeof nodo.connect === 'function') lista.push({ pista: nombre, nodo });
    }
    if (typeof window.canalesMelodicosActivos === 'function') {
      for (const canal of window.canalesMelodicosActivos({ todos: true })) {
        if (canal && canal.fader && canal.__pista && !canal.dormido) lista.push({ pista: String(canal.__pista).toLowerCase(), nodo: canal.fader });
      }
    }
    return lista;
  }

  function derivarGolpe(nodoDelGolpe, pieza) {
    if (!Bitacora.activa || !nodoDelGolpe) return;
    const contexto = nodoDelGolpe.context;
    const pista = PISTA_DE_LA_PIEZA[pieza] || String(pieza || 'perc').replace(/-.*$/, '');
    let colector = colectoresPorPista.get(pista);
    if (!colector || colector.context !== contexto) {
      colector = contexto.createGain();
      colector.__pista = pista;
      colectoresPorPista.set(pista, colector);
    }
    try { nodoDelGolpe.connect(colector); } catch (e) { fallo(e, 'derivarGolpe'); }
  }

  function asegurarAnalizadores() {
    const contexto = window.audioCtx;
    if (!contexto) return;
    const vigentes = new Set();
    const nodos = nodosDeSalidaPorPista();
    for (const [pista, colector] of colectoresPorPista) nodos.push({ pista, nodo: colector });
    for (const { pista, nodo } of nodos) {
      vigentes.add(nodo);
      if (analizadoresPorNodo.has(nodo) || nodo.context !== contexto) continue;
      try {
        const analizador = contexto.createAnalyser();
        analizador.fftSize = TAMANO_DEL_ANALISIS;
        analizador.smoothingTimeConstant = 0.55;
        nodo.connect(analizador);
        analizadoresPorNodo.set(nodo, {
          pista, analizador,
          onda: new Float32Array(TAMANO_DEL_ANALISIS),
          espectro: new Float32Array(TAMANO_DEL_ANALISIS / 2),
        });
      } catch (e) { fallo(e, 'asegurarAnalizadores'); }
    }
    for (const [nodo, medidor] of analizadoresPorNodo) {
      if (vigentes.has(nodo)) continue;
      desconectarMedidor(nodo, medidor);
      analizadoresPorNodo.delete(nodo);
    }
  }

  function desconectarMedidor(nodo, medidor) {
    // Soltar un nodo que el motor ya desmontó lanza siempre: es limpieza, no un fallo.
    try { nodo.disconnect(medidor.analizador); } catch (errorDeDesconexion) { medidor.yaSuelto = true; }
  }

  // Nivel (dBFS por la onda, exacto) y reparto por bandas (por el espectro, en proporción):
  // así las bandas suman el nivel real y se comparan entre pistas sin calibrar el FFT.
  // Cada lectura SUMA energía; el pulso la promedia y vacía el acumulado.
  // Dos repartos del MISMO espectro: 5 bandas para el diagnóstico (tapado) y 10 octavas para el
  // mapa de frecuencias del monitor. Qué bin va a qué banda se calcula una vez por frecuencia de muestreo.
  let mapaDeBins = null;
  function binsPorBanda(hercioPorBin, cuantosBins) {
    if (mapaDeBins && mapaDeBins.hercioPorBin === hercioPorBin) return mapaDeBins;
    const banda = new Uint8Array(cuantosBins);
    const octava = new Uint8Array(cuantosBins);
    for (let indice = 1; indice < cuantosBins; indice += 1) {
      const frecuencia = indice * hercioPorBin;
      let cualBanda = 0;
      while (cualBanda < BORDES_DE_BANDA.length && frecuencia >= BORDES_DE_BANDA[cualBanda]) cualBanda += 1;
      let cualOctava = 0;
      while (cualOctava < BORDES_DE_OCTAVA.length && frecuencia >= BORDES_DE_OCTAVA[cualOctava]) cualOctava += 1;
      banda[indice] = cualBanda; octava[indice] = cualOctava;
    }
    mapaDeBins = { hercioPorBin, banda, octava };
    return mapaDeBins;
  }

  function acumularMedidas() {
    const contexto = window.audioCtx;
    const hercioPorBin = contexto ? contexto.sampleRate / TAMANO_DEL_ANALISIS : 21.5;
    for (const medidor of analizadoresPorNodo.values()) {
      medidor.analizador.getFloatTimeDomainData(medidor.onda);
      let sumaDeCuadrados = 0; let pico = 0;
      for (const muestra of medidor.onda) {
        sumaDeCuadrados += muestra * muestra;
        const absoluta = Math.abs(muestra);
        if (absoluta > pico) pico = absoluta;
      }
      const acumulado = acumuladoPorPista[medidor.pista] || (acumuladoPorPista[medidor.pista] = {
        cuadrados: 0, muestras: 0, pico: 0, bandas: new Array(5).fill(0), octavas: new Array(BORDES_DE_OCTAVA.length + 1).fill(0),
      });
      acumulado.cuadrados += sumaDeCuadrados;
      acumulado.muestras += medidor.onda.length;
      acumulado.pico = Math.max(acumulado.pico, pico);
      if (sumaDeCuadrados < 1e-9) continue;   // silencio: el espectro no aporta y el FFT cuesta
      medidor.analizador.getFloatFrequencyData(medidor.espectro);
      const mapa = binsPorBanda(hercioPorBin, medidor.espectro.length);
      for (let indice = 1; indice < medidor.espectro.length; indice += 1) {
        const decibelios = medidor.espectro[indice];
        if (!Number.isFinite(decibelios)) continue;
        const energia = Math.pow(10, decibelios / 10);
        acumulado.bandas[mapa.banda[indice]] += energia;
        acumulado.octavas[mapa.octava[indice]] += energia;
      }
    }
  }

  // Energía de cada tramo, en dB y en la escala del nivel real de la pista.
  function repartoEnDecibelios(energias, energiaTotal, nivelDb) {
    return energias.map((energia) => (energiaTotal > 0 && energia > 0)
      ? Math.round((nivelDb + 10 * Math.log10(energia / energiaTotal)) * 10) / 10 : -120);
  }

  function cerrarMedidas() {
    const salida = {};
    for (const [pista, acumulado] of Object.entries(acumuladoPorPista)) {
      const rms = Math.sqrt(acumulado.cuadrados / Math.max(1, acumulado.muestras));
      const nivelDb = rms > 1e-6 ? 20 * Math.log10(rms) : -120;
      const energiaTotal = acumulado.bandas.reduce((suma, valor) => suma + valor, 0);
      salida[pista] = {
        nivel: Math.round(nivelDb * 10) / 10,
        pico: acumulado.pico > 1e-6 ? Math.round(20 * Math.log10(acumulado.pico) * 10) / 10 : -120,
        bandas: repartoEnDecibelios(acumulado.bandas, energiaTotal, nivelDb),
        octavas: repartoEnDecibelios(acumulado.octavas, energiaTotal, nivelDb),
      };
    }
    acumuladoPorPista = {};
    return salida;
  }

  // ── LA FOTO DE LA CANCIÓN (lo que se sondea en cada pulso) ─────────────────────────────────
  function caraDeLaCancion(estado, genero) {
    const receta = estado.autoComposerSongRecipe;
    if (!receta || (receta.genre && String(receta.genre).toLowerCase() !== genero)) return '';
    return String(receta.name || receta.subgenre || '');
  }

  function fotoDeLaCancion() {
    const estado = window.state || {};
    const pasosPorCompas = window.STEPS || 16;
    const paso = Number(estado.autoComposerTransportAbsoluteStep ?? estado.playbackStepCounter) || 0;
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    let seccionDelArreglo = '';
    try { seccionDelArreglo = String(window.getArrangementForStep?.(Number(estado.playbackStepCounter) || 0)?.name || ''); } catch (e) { seccionDelArreglo = ''; }
    const compas = Math.floor(paso / pasosPorCompas);
    let energia = null;
    try { if (typeof window.PlanDeCancion?.densidadEn === 'function') energia = Number(window.PlanDeCancion.densidadEn(compas)); } catch (e) { energia = null; }
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    return {
      genero,
      cara: caraDeLaCancion(estado, genero),
      seccion: String(estado.autoComposerBandSection || seccionDelArreglo || ''),
      seccionDelArreglo,
      fase: String(estado.autoComposerMacroPhase || ''),
      compas,
      fraccionDelCompas: (paso % pasosPorCompas) / pasosPorCompas,
      bpm: Math.round(Number(estado.bpm) || 0),
      tonica: Number.isFinite(tonica) ? nombreDeNota(tonica) : '',
      escala: String(estado.autoComposerScale || ''),
      acorde: String(estado.autoComposerBandChordSymbol || ''),
      energia: Number.isFinite(energia) ? energia : null,
      cancion: Number(estado.autoComposerSongCounter) || 0,
      // La semilla de sesión: con ella, género y nº de canción, la canción se vuelve a oír (la nota por canción del monitor).
      semilla: (() => { try { return window.SemillaDeSesion?.semilla?.() ?? null; } catch (e) { return null; } })(),
      sonando: estado.playing === true,
      recortePresencia: Number(window.__presenceGuardMusicTrim) || 1,
      recorteMedidor: Number(estado.autoDjMeterTrim) || 1,
      recorteSaturacion: Number(estado.autoDjSaturationTrim) || 1,
    };
  }

  // Cambios entre dos fotos = decisiones visibles de directores, autoridades y guardianes.
  const VIGILADOS = [
    ['genero', 'director', 'Selector de género', (antes, ahora) => `${antes || '—'} → ${ahora}`],
    ['cara', 'director', 'Receta de la canción', (antes, ahora) => `cara «${ahora}»`],
    ['seccion', 'director', 'Director musical', (antes, ahora) => `sección ${ahora}`],
    ['fase', 'director', 'Arco de la canción', (antes, ahora) => `fase ${ahora}`],
    ['tonica', 'autoridad', 'Plan tonal', (antes, ahora) => `tónica ${antes || '—'} → ${ahora}`],
    ['acorde', 'autoridad', 'Armonía de banda', (antes, ahora) => `acorde ${ahora}`],
    ['bpm', 'autoridad', 'Autoridad de tempo', (antes, ahora) => `${Math.round(antes) || '—'} → ${Math.round(ahora)} bpm`],
  ];
  const RECORTES = [
    ['recortePresencia', 'Guardián de presencia', 'recorta el bus de música para que se oiga el solista'],
    ['recorteMedidor', 'Medidor de sonoridad', 'ajusta el volumen general'],
    ['recorteSaturacion', 'Guardián de saturación', 'baja el bus para no saturar'],
  ];

  function anotarCambios(foto) {
    const anterior = fotoAnterior;
    fotoAnterior = foto;
    if (!anterior) return;
    for (const [clave, rol, quien, describir] of VIGILADOS) {
      if (foto[clave] && foto[clave] !== anterior[clave]) anotar({ tipo: 'decision', rol, quien, que: describir(anterior[clave], foto[clave]) });
    }
    for (const [clave, quien, que] of RECORTES) {
      const saltoDb = 20 * Math.log10(foto[clave] / anterior[clave]);
      if (Math.abs(saltoDb) >= 1) anotar({ tipo: 'decision', rol: 'guardian', quien, que: `${que} (${saltoDb > 0 ? '+' : ''}${saltoDb.toFixed(1)} dB)` });
    }
  }

  function estadoDeLasPistas(foto, medidas) {
    const estado = window.state || {};
    const canales = estado.channels || {};
    const nombres = new Set([...Object.keys(canales), ...Object.keys(medidas)]);
    const pistas = {};
    for (const nombre of nombres) {
      const canal = canales[nombre] || {};
      let papel = null;
      try { papel = window.DirectorMusical?.papelDe?.(foto.genero, foto.fase, nombre) || null; } catch (e) { papel = null; }
      pistas[nombre] = Object.assign({
        fader: Number.isFinite(Number(canal.volume)) ? Number(canal.volume) : null,
        silenciada: canal.muted === true,
        silencioIntencional: canal.__silencioIntencional ? String(canal.__silencioIntencional) : '',
        papel,
      // Sin medidor = la pista no tiene canal propio (casi toda la batería suena directa al bus):
      // nivel null, «sin medida», en vez de fingir un silencio que no es.
      }, medidas[nombre] || { nivel: null, pico: null, bandas: null, octavas: null });
    }
    return pistas;
  }

  function latido() {
    const ahoraMs = Date.now();
    if (!encendidaAMano && ahoraMs - ultimoSaludoMs > SILENCIO_DEL_MONITOR_MS) { apagar(); return; }
    try {
      asegurarAnalizadores();
      const foto = fotoDeLaCancion();
      anotarCambios(foto);
      let master = null;
      try { if (typeof window.getMasterMeterStats === 'function') { const medida = window.getMasterMeterStats(); master = { nivel: medida.rmsDb, pico: medida.peakDb }; } } catch (e) { master = null; }
      enviar({ tipo: 'pulso', t: ahoraEnAudio(), cancion: foto, pistas: estadoDeLasPistas(foto, cerrarMedidas()), master });
      if (eventosPendientes.length || eventosPerdidos) {
        enviar({ tipo: 'lote', eventos: eventosPendientes, perdidos: eventosPerdidos });
        eventosPendientes = [];
        eventosPerdidos = 0;
      }
    } catch (e) { fallo(e, 'latido'); }
  }

  function encender(opciones) {
    if (opciones && opciones.fija) encendidaAMano = true;
    if (Bitacora.activa) return;
    Bitacora.activa = true;
    fotoAnterior = null;
    engancharTrazas();
    temporizadorDelPulso = setInterval(latido, PERIODO_DEL_PULSO_MS);
    temporizadorDeMedida = setInterval(() => {
      try { acumularMedidas(); } catch (e) { fallo(e, 'acumularMedidas'); }
    }, PERIODO_DE_MEDIDA_MS);
    enviar({ tipo: 'hola', version: Bitacora.version, enlace: enlaceParaOtraPantalla() });
  }

  function apagar() {
    if (!Bitacora.activa) return;
    Bitacora.activa = false;
    encendidaAMano = false;
    clearInterval(temporizadorDelPulso);
    clearInterval(temporizadorDeMedida);
    temporizadorDelPulso = null;
    temporizadorDeMedida = null;
    acumuladoPorPista = {};
    while (envoltoriosRestaurables.length) envoltoriosRestaurables.pop()();
    for (const [nodo, medidor] of analizadoresPorNodo) desconectarMedidor(nodo, medidor);
    analizadoresPorNodo.clear();
    colectoresPorPista.clear();   // sin analizador ni golpes que lo alimenten, el colector queda suelto
    eventosPendientes = [];
  }

  function abrirCanal() {
    if (typeof BroadcastChannel !== 'function' || canalDeDifusion) return;
    canalDeDifusion = new BroadcastChannel(NOMBRE_DEL_CANAL);
    canalDeDifusion.onmessage = (mensaje) => {
      const datos = mensaje && mensaje.data;
      if (!datos) return;
      if (datos.tipo === 'busco') {
        ultimoSaludoMs = Date.now();
        if (Bitacora.activa) enviar({ tipo: 'hola', version: Bitacora.version, enlace: enlaceParaOtraPantalla() }); else encender();
      } else if (datos.tipo === 'adios') {
        if (!encendidaAMano) apagar();
      }
    };
  }

  // Abre la segunda pantalla como ventana aparte (para arrastrarla al otro monitor). Una ventana
  // propia y no una pestaña: una pestaña oculta congela su dibujo.
  function abrirMonitor() {
    return window.open('monitor.html', 'ravero-monitor', 'popup,width=1600,height=900');
  }

  const Bitacora = {
    activa: false,
    version: 1,
    encender, apagar, abrirMonitor, anadirSalida, saludoRemoto, enlaceParaOtraPantalla,
    clipEscrito, faderEscrito, pasoEmpieza, pasoSuena, pasoSale, derivarGolpe,
    anotar,
  };
  window.Bitacora = Bitacora;
  // Una página de render offline, la radio o el arnés no tienen monitor: el canal se abre igual
  // (escuchar no cuesta nada) y solo se enciende si alguien saluda.
  abrirCanal();
})();

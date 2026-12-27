/**
 * EL SONIDO PROPIO DEL TECLADO DEL MANDO (2026-10-17, el usuario: «el teclado por defecto está genial,
 * aunque a veces el volumen no es el más adecuado, y sería genial poder cambiar el sonido»).
 *
 * «Por defecto» tocaba con el instrumento del panel (startInstrumentNote): suena a lo que pide la
 * canción, y su nivel salía de la ganancia de cada banco (un Rhodes y una guitarra eléctrica no
 * suenan igual de fuerte) y del volumen del instrumento, que el motor gobierna para SU música — y
 * que llega a cero cuando una sección calla el instrumento: entonces el teclado no sonaba.
 * Desde el 18-10, «Por defecto» toca AQUÍ el banco de la canción (casi siempre es uno real: medido en
 * ocho géneros) con el filtro de carácter del panel, igualado y con el volumen del móvil. Va directo
 * al máster, sin la cadena de efectos del instrumento: medido con la música sonando (potencia con
 * notas menos sin ellas, seis géneros), por esa cadena el mismo nivel salía entre −4 y −17 dB y en
 * rock y techno ni se distinguía de la música; directo, el piano se oye en todos entre −6 y −11.
 * Y con la música parada la cadena acaba en un bus cerrado: el teclado no sonaba en 5 de 6 géneros.
 * Si la canción usa un sinte, sale por la ruta de siempre.
 *
 * Los otros sonidos son voces propias del mando: un banco real tocado aquí, con su propia ganancia,
 * hacia el máster. No tocan `state.instrument*` ni el banco global del panel, así que elegir piano en
 * el móvil no cambia lo que compone el motor. El nivel no depende del género: cada muestra se iguala
 * por su sonoridad (RMS del arranque) y luego se aplica el nivel que el móvil elige.
 *
 * Si el banco aún no está en memoria, se pide y ESA nota sale por la ruta de siempre: la primera
 * tecla nunca se queda muda.
 *
 * LAS CUATRO RULETAS DEL SONIDO (22-10, idea sacada del Sound Edit del AstroLab 2.0 de Arturia: cada
 * preset trae su página de cuatro parámetros ELEGIDOS para ese instrumento, no el editor entero).
 * El móvil decide qué cuatro enseña con cada sonido y cómo se llaman (protocolo.ts,
 * RULETAS_DEL_SONIDO: «Púa» en la guitarra, «Leslie» en el órgano); aquí solo vive el vocabulario
 * común (AJUSTES_NEUTROS), y cada ajuste en su punto neutro deja el sonido EXACTAMENTE como era: un
 * móvil de antes, sin `ajustes`, suena igual que hasta hoy.
 */
(function () {
  'use strict';

  // id → banco real. El id es el contrato con el móvil (mando-ravero/src/mando/protocolo.ts,
  // SONIDOS_DEL_TECLADO): si se añade uno, se añade en los dos lados. Desde el 26-12 los nuevos se dan de alta en
  // mando-sonidos.js (sumarSonidos), que además se los cuenta al móvil: ya no hace falta copiarlos allí.
  const BANCO_DEL_SONIDO = {
    piano: 'piano-acoustic',
    electrico: 'rhodes',
    organo: 'organ',
    cuerdas: 'strings-ensemble',
    vibrafono: 'vibraphone',
    arpa: 'harp',
    guitarra: 'guitar-acoustic-steel',
    bajo: 'bass-electric',
    electrica: 'guitar-electric-clean', // la 🎸 Guitarra del mando (mando-guitarra.js, 13-11): limpia, la pedalera la ensucia
    // Los del 🎸 Bajo del mando (mando-bajo.js, 13-11); el de dedo es «bajo».
    'bajo-slap': 'bass-electric-slap',
    'bajo-pua': 'bass-pick-kar',
    contrabajo: 'double-bass',
    // Los del 🎻 Violín del mando (mando-violin.js, 13-11): con bucle, la nota dura lo que el arco.
    violin: 'violin',
    viola: 'viola',
    chelo: 'cello',
    'violin-trem': 'violin-trem',
  };

  // Sonoridad de referencia (medida el 17-10 en Chrome, tres notas a la vez sobre el máster, sin
  // música): a nivel 1 un sonido propio queda ~1-3 dB por debajo de «Por defecto»; de 0,1 a 1 hay
  // ~20 dB y cada paso se oye. Los sonidos quedan a ±3 dB entre sí. Con RMS 0,5 y techo 0,95 los
  // pasos altos se aplastaban contra el techo (el 6 sonaba igual que el 10).
  const RMS_OBJETIVO = 0.3;
  const NIVEL_POR_DEFECTO = 0.7;
  const TECHO_DE_PICO = 1.4; // ninguna voz pasa de aquí en su pico (el limitador del máster va detrás)
  const SOLTAR_SEGUNDOS = 0.25;
  const ENVIO_A_LA_REVERB = 0.35; // un poco de sala, para que no suene pegado al altavoz

  // El vocabulario de las ruletas (0..1) y su punto neutro: el sonido de siempre. Lo que el móvil
  // mande fuera de esta lista se ignora (un móvil más nuevo que este Ravero no rompe nada).
  const AJUSTES_NEUTROS = {
    brillo: 0.5,  // por debajo cierra un paso-bajo (mazas blandas, púa de dedo); por encima, más aire arriba
    cuerpo: 0.5,  // la madera: ±6 dB en la zona de 220 Hz
    cola: 0.5,    // cuánto dura al soltar la tecla: de cortar en seco a dejarla sonar como con pedal
    ataque: 0,    // de pegar al momento a entrar despacio (arco suave, pad)
    vibrato: 0,   // de cero a ±35 cents, entrando un poco después del ataque como lo hace un músico
    tremolo: 0,   // el volumen que late: el trémolo del Rhodes, el motor del vibráfono, la Leslie
    coro: 0,      // una segunda voz algo desafinada y un pelo tarde: sección, honky-tonk, doce cuerdas
    octava: 0,    // la octava de arriba sumada: el registro de 4' del órgano
    apagado: 0,   // la nota se muere aunque siga pisada: palm mute, étouffé del arpa
  };
  const SOLTAR_MAS_LARGO_SEGUNDOS = 4; // cola a tope: casi el pedal del piano

  const voces = new Map(); // midi → { fuentes, ganancia, lfos, controles, sonido, origen, cola }
  const sonoridadDelBuffer = new WeakMap();
  let salida = null;

  function sonidoValido(sonido) {
    return sonido === 'defecto' || (typeof sonido === 'string' && Object.prototype.hasOwnProperty.call(BANCO_DEL_SONIDO, sonido));
  }

  /** El banco real con el que suena el instrumento de la canción, o null si es un sinte o una toma de micro. */
  function bancoDeLaCancion() {
    if (typeof state === 'undefined' || state.instrumentPreset !== 'mic-sample') return null;
    // El sello es el banco que hay DE VERDAD en el mapa; el slot del state va por delante mientras carga.
    const banco = window.__instrumentSampleMapBank || state.instrumentSamplerBank;
    return typeof banco === 'string' && window.INSTRUMENT_REAL_SAMPLER_BANKS?.[banco] ? banco : null;
  }

  // LA NOTA QUE EL INSTRUMENTO PUEDE TOCAR (2026-10-20, «el Mi 3 suena mal en violín»). Con la octava 3 del
  // teclado, Do3-Fa#3 caen por debajo de la cuerda al aire más grave del violín (Sol3, 55): no hay muestra y se
  // estiraba la de Sol3 hasta siete semitonos hacia abajo — un violín turbio que no existe. El motor ya pliega
  // por octavas al registro muestreado (REAL_BANK_PLAYBACK_PROFILE, en trigger-one-shot); este camino propio del
  // mando se lo saltaba. Se pliega igual: misma nota, la octava que el instrumento sí tiene.
  // `estira` (26-12): semitonos que se dejan estirar en las puntas antes de plegar, para el banco de registro corto que
  // se toca de corrido (el erhu del arco): a mitad de una subida, tres semitonos estirados se notan menos que caer una octava.
  function plegarAlRegistroDelBanco(midi, banco, estira = 0) {
    const perfil = (window.REAL_BANK_PLAYBACK_PROFILE || {})[banco];
    const suelo = Number(perfil && perfil.midiMin) - estira;
    const techo = Number(perfil && perfil.midiMax) + estira;
    if (!Number.isFinite(suelo) || !Number.isFinite(techo) || techo - suelo < 12) return midi;
    let plegado = midi;
    while (plegado < suelo) plegado += 12;
    while (plegado > techo) plegado -= 12;
    return plegado;
  }

  /** Los ajustes que manda el móvil, saneados: solo los conocidos, en 0..1; lo demás, neutro. */
  function ajustesSaneados(ajustes) {
    const saneados = { ...AJUSTES_NEUTROS };
    if (!ajustes || typeof ajustes !== 'object') return saneados;
    for (const nombre of Object.keys(AJUSTES_NEUTROS)) {
      const valor = Number(ajustes[nombre]);
      if (Number.isFinite(valor)) saneados[nombre] = Math.max(0, Math.min(1, valor));
    }
    return saneados;
  }

  /** Un LFO senoidal que mueve `destinos` con profundidad `profundidad` (lo que la ruleta pida). */
  function crearLfo(ctx, frecuencia, profundidad, destinos, desde, entrada) {
    const oscilador = ctx.createOscillator();
    oscilador.frequency.value = frecuencia;
    const hondura = ctx.createGain();
    if (entrada > 0) {
      hondura.gain.setValueAtTime(0, desde);
      hondura.gain.linearRampToValueAtTime(profundidad, desde + entrada);
    } else {
      hondura.gain.value = profundidad;
    }
    oscilador.connect(hondura);
    for (const destino of destinos) hondura.connect(destino);
    oscilador.start(desde);
    return { oscilador, hondura };
  }

  function bancoDelSonido(sonido) {
    return sonido === 'defecto' ? bancoDeLaCancion() : BANCO_DEL_SONIDO[sonido];
  }

  function acotarNivel(nivel) {
    const valor = Number(nivel);
    return Number.isFinite(valor) ? Math.max(0, Math.min(1, valor)) : NIVEL_POR_DEFECTO;
  }

  /** Con la RADIO puesta suena su reproductor, no el motor (13-11; MandoMovil.dondeSuena en mando-puente.js). */
  function dondeSuena() {
    const puente = window.MandoMovil;
    return puente && typeof puente.dondeSuena === 'function' ? puente.dondeSuena() : null;
  }

  function contexto() {
    const donde = dondeSuena();
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }

  function salidaDelTeclado(ctx) {
    if (salida && salida.context === ctx) return salida;
    const donde = dondeSuena();
    if (donde && donde.enRadio && donde.ctx === ctx) {
      // En la radio: por la entrada que deja para el mando, tras su volumen (como el plato). Sin la reverb del motor,
      // que es de otro contexto: conectarse a ella lanzaría.
      salida = ctx.createGain();
      salida.gain.value = 1;
      salida.connect(donde.salida);
      return salida;
    }
    const destino = typeof window.busDelContexto === 'function'
      ? window.busDelContexto(ctx, window.masterBus)
      : (window.masterBus || ctx.destination);
    if (!destino) return null;
    salida = ctx.createGain();
    salida.gain.value = 1;
    salida.connect(destino);
    const envio = window.instrumentReverbSend;
    if (envio && envio.context === ctx) {
      const gananciaDeEnvio = ctx.createGain();
      gananciaDeEnvio.gain.value = ENVIO_A_LA_REVERB;
      salida.connect(gananciaDeEnvio);
      gananciaDeEnvio.connect(envio);
    }
    return salida;
  }

  /** RMS y pico de los primeros 0,4 s que suenan de la zona: la medida para igualar sonidos. */
  function sonoridadDe(buffer, desdeSegundos) {
    const guardada = sonoridadDelBuffer.get(buffer);
    if (guardada) return guardada;
    const inicio = Math.max(0, Math.floor((desdeSegundos || 0) * buffer.sampleRate));
    const fin = Math.min(buffer.length, inicio + Math.floor(0.4 * buffer.sampleRate));
    let sumaDeCuadrados = 0;
    let pico = 0;
    let muestras = 0;
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
      const datos = buffer.getChannelData(canal);
      for (let indice = inicio; indice < fin; indice += 1) {
        const valor = Math.abs(datos[indice]);
        sumaDeCuadrados += valor * valor;
        if (valor > pico) pico = valor;
        muestras += 1;
      }
    }
    const medida = { rms: muestras ? Math.sqrt(sumaDeCuadrados / muestras) : 0, pico };
    sonoridadDelBuffer.set(buffer, medida);
    return medida;
  }

  /** Con la música parada el transporte cierra la salida: se abre igual que para el teclado del panel (startInstrumentVoice). */
  function abrirSalidaSinMusica(ctx) {
    if (typeof state === 'undefined' || state.playing) return;
    if (dondeSuena()?.enRadio) return;   // la radio tiene su propia salida, siempre abierta mientras suena
    if (typeof window.ensureKeyboardAudibleRouting === 'function') window.ensureKeyboardAudibleRouting(true);
    const volumenDelUsuario = Math.max(0, Math.min(1.5, Number(document.getElementById('masterVol')?.value ?? state.masterVol ?? 1)));
    if (window.masterBus) {
      window.masterBus.gain.setTargetAtTime(1, ctx.currentTime, 0.02);
      if (typeof window.applyMasterUserVolume === 'function') window.applyMasterUserVolume(volumenDelUsuario);
    }
    if (typeof window.applyMasterPanelOutputState === 'function') {
      window.applyMasterPanelOutputState({ transportActive: true, timeConstant: 0.02 });
    }
  }

  function bancoListo(banco) {
    window.PoliticasDeBanco?.retenerParaElMando?.(banco, Date.now());   // lo que el mando tiene en la mano no se expulsa
    return typeof window.getCachedBankSampleMap === 'function'
      && Array.isArray(window.getCachedBankSampleMap(banco))
      && window.getCachedBankSampleMap(banco).length > 0;
  }

  // PEDIR UN BANCO HASTA QUE ESTÉ (15-11, «en omnichord pone guitarra pero no suena guitarra»). Antes cada banco se
  // pedía UNA vez: si esa precarga se perdía en la cola («la última gana») o, con la canción, la caché lo expulsaba
  // (politicas-de-banco-de-sampler.js: 90 s sin sonar), no se volvía a pedir nunca y el instrumento sonaba para siempre
  // con su sustituto (el omnichord, sintetizado). Ahora, mientras falte, se pide otra vez: uno en vuelo por banco, no más
  // de uno cada ENTRE_PEDIDOS_MS, y marcado como banco que suena para que pase delante. Lo usa también el taller
  // (mando-taller.js), que tenía el mismo fallo con sus grabaciones.
  const ENTRE_PEDIDOS_MS = 3000;
  const pedidoEnVuelo = new Set();
  const ultimoPedidoMs = new Map();
  let pedidosDeBanco = 0;
  function pedirBanco(banco) {
    const ahoraMs = Date.now();
    window.PoliticasDeBanco?.retenerParaElMando?.(banco, ahoraMs);
    if (!banco || pedidoEnVuelo.has(banco) || ahoraMs - (ultimoPedidoMs.get(banco) || 0) < ENTRE_PEDIDOS_MS) return;
    if (typeof window.preloadInstrumentBanks !== 'function') return;
    pedidoEnVuelo.add(banco);
    ultimoPedidoMs.set(banco, ahoraMs);
    pedidosDeBanco += 1;
    if (typeof window.marcarBancoQueSuena === 'function') window.marcarBancoQueSuena(banco);
    Promise.resolve(window.preloadInstrumentBanks([banco]))
      .catch((error) => window.RedDeFallos?.avisar(error, 'precargar el banco ' + banco + ' para el mando'))
      .finally(() => pedidoEnVuelo.delete(banco));
  }

  /** Pide el banco de este sonido si no está (y otra vez si se pierde o lo expulsan: pedirBanco). */
  function precargar(sonido) {
    if (!sonidoValido(sonido)) return;
    const banco = bancoDelSonido(sonido);
    if (!banco || bancoListo(banco) || !contexto()) return;
    pedirBanco(banco);
  }

  /** Las fuentes de una voz, ya sonando hacia `mezcla`: la muestra y las copias que pidan coro y octava. */
  function fuentesDeLaVoz(ctx, mezcla, lectura, ruletas) {
    const fuentes = [];
    function sumarFuente(multiplicador, centsDeMas, retrasoSegundos, nivelDeLaCopia) {
      const fuente = ctx.createBufferSource();
      fuente.buffer = lectura.buffer;
      fuente.playbackRate.value = Math.max(0.125, Math.min(8, lectura.velocidadDeLectura * multiplicador));
      if (centsDeMas && fuente.detune) fuente.detune.value = centsDeMas;
      if (lectura.bucle) {
        fuente.loop = true;
        [fuente.loopStart, fuente.loopEnd] = lectura.bucle;
      }
      const nivelDeLaFuente = ctx.createGain();
      nivelDeLaFuente.gain.value = nivelDeLaCopia;
      fuente.connect(nivelDeLaFuente);
      nivelDeLaFuente.connect(mezcla);
      fuente.start(lectura.ahora + retrasoSegundos, Math.max(0, lectura.arranque));
      fuentes.push(fuente);
    }
    sumarFuente(1, -ruletas.coro * 4, 0, 1);
    // Coro: la segunda voz 12 ms tarde y hasta 14 cents arriba; las dos se suman por potencia, no por amplitud.
    if (ruletas.coro > 0.02) sumarFuente(1, ruletas.coro * 14, 0.012, ruletas.coro * 0.8);
    if (ruletas.octava > 0.02) sumarFuente(2, 0, 0, ruletas.octava * 0.55);
    mezcla.gain.value = 1 / Math.sqrt(1 + (ruletas.coro * 0.8) ** 2 + (ruletas.octava * 0.55) ** 2);
    return fuentes;
  }

  /**
   * El color de una voz, en orden: carácter del panel → cuerpo → brillo (oscuro y aire) → trémolo. Los
   * nodos se montan SIEMPRE, también en su punto neutro (donde no tocan nada: paso-bajo en Nyquist,
   * estantes a 0 dB, LFO sin hondura), para que la ruleta los mueva con la nota sonando (23-10, «girar
   * el filtro con el acorde pisado», como en el AstroLab). El vibrato no es un nodo: mueve la
   * afinación de las fuentes.
   */
  function colorDeLaVoz(ctx, ruletas, esDeLaCancion, fuentes, ahora) {
    const nodos = [];
    // «Por defecto» lleva el filtro de carácter del panel (misma cuenta que startInstrumentSampleVoice):
    // así suena como sonaba, solo cambia el nivel.
    if (esDeLaCancion) {
      const grano = Math.max(0, Math.min(1, Number(state.instrumentSampleGrain) || 0));
      const pegada = Math.max(0, Math.min(1, Number(state.instrumentSamplePunch) || 0));
      const filtro = ctx.createBiquadFilter();
      filtro.type = 'lowpass';
      filtro.frequency.value = 1200 + (1 - grano) * 5200 + pegada * 2300;
      filtro.Q.value = 0.7 + pegada * 0.45;
      nodos.push(filtro);
    }
    const cuerpo = ctx.createBiquadFilter();
    cuerpo.type = 'peaking';
    cuerpo.frequency.value = 220;
    cuerpo.Q.value = 0.8;
    const oscuro = ctx.createBiquadFilter();
    oscuro.type = 'lowpass';
    oscuro.Q.value = 0.5;
    const aire = ctx.createBiquadFilter();
    aire.type = 'highshelf';
    aire.frequency.value = 2500;
    const latido = ctx.createGain();
    nodos.push(cuerpo, oscuro, aire, latido);
    const tremolo = crearLfo(ctx, 5, 0, [latido.gain], ahora, 0);
    const destinos = fuentes.map((fuente) => fuente.detune).filter(Boolean);
    // Entra a los 150 ms y llega a su hondura en medio segundo: el vibrato de un músico, no de una sirena.
    const vibrato = destinos.length ? crearLfo(ctx, 5.3, ruletas.vibrato * 35, destinos, ahora + 0.15, 0.45) : null;
    const controles = { cuerpo, oscuro, aire, latido, tremolo, vibrato };
    moverElColor(ctx, controles, ruletas, false);
    return { nodos, lfos: vibrato ? [tremolo, vibrato] : [tremolo], controles };
  }

  /** Pone los nodos del color donde dicen las ruletas: al momento al nacer la voz, en 30 ms si suena. */
  // EL COLOR FIJO (2026-12-10, medido: rasguear la guitarra del mando costaba +12 puntos de un núcleo): las cuerdas no
  // llevan ruletas que girar con la nota sonando; con `colorFijo` la voz monta SOLO lo que no está en neutro.
  function colorFijoDeLaVoz(ctx, ruletas, fuentes, ahora) {
    const nodos = [], lfos = [];
    const filtroFijo = (tipo, frecuencia, q, ganancia) => {
      const filtro = ctx.createBiquadFilter();
      filtro.type = tipo; filtro.frequency.value = frecuencia; if (q) filtro.Q.value = q; if (ganancia) filtro.gain.value = ganancia;
      nodos.push(filtro);
    };
    if (ruletas.cuerpo !== AJUSTES_NEUTROS.cuerpo) filtroFijo('peaking', 220, 0.8, (ruletas.cuerpo - 0.5) * 2 * 6);
    const bajo = Math.min(1, ruletas.brillo / AJUSTES_NEUTROS.brillo);
    if (bajo < 0.96) filtroFijo('lowpass', 700 * (ctx.sampleRate / 2 / 700) ** bajo, 0.5, 0);
    if (ruletas.brillo > 0.5) filtroFijo('highshelf', 2500, 0, (ruletas.brillo - 0.5) * 2 * 8);
    if (ruletas.tremolo > 0) {
      const latido = ctx.createGain(); latido.gain.value = 1 - ruletas.tremolo * 0.35; nodos.push(latido);
      lfos.push(crearLfo(ctx, 4.2 + ruletas.tremolo * 2.3, ruletas.tremolo * 0.35, [latido.gain], ahora, 0));
    }
    const destinos = fuentes.map((fuente) => fuente.detune).filter(Boolean);
    if (ruletas.vibrato > 0 && destinos.length) lfos.push(crearLfo(ctx, 5.3, ruletas.vibrato * 35, destinos, ahora + 0.15, 0.45));
    return { nodos, lfos, controles: null };
  }

  function moverElColor(ctx, controles, ruletas, suave) {
    const ahora = ctx.currentTime;
    const poner = (parametro, valor) => {
      if (!suave) {
        parametro.value = valor;
        return;
      }
      parametro.cancelScheduledValues(ahora);
      parametro.setTargetAtTime(valor, ahora, 0.03);
    };
    poner(controles.cuerpo.gain, (ruletas.cuerpo - 0.5) * 2 * 6);
    // Brillo por debajo del centro: paso-bajo de Nyquist (nada) a 700 Hz en escala de octavas, cada trozo
    // de ruleta se oye igual. Por encima: un estante de aire hasta +8 dB.
    const nyquist = ctx.sampleRate / 2;
    const bajo = Math.min(1, ruletas.brillo / AJUSTES_NEUTROS.brillo);
    poner(controles.oscuro.frequency, bajo >= 0.96 ? nyquist : 700 * (nyquist / 700) ** bajo);
    poner(controles.aire.gain, Math.max(0, ruletas.brillo - 0.5) * 2 * 8);
    // Trémolo: el volumen late entre 1 y (1 − hondura); la media baja un poco, como en un Rhodes de verdad.
    const hondura = ruletas.tremolo * 0.7;
    poner(controles.latido.gain, 1 - hondura / 2);
    poner(controles.tremolo.hondura.gain, hondura / 2);
    poner(controles.tremolo.oscilador.frequency, 4.2 + ruletas.tremolo * 2.3);
    if (suave && controles.vibrato) poner(controles.vibrato.hondura.gain, ruletas.vibrato * 35);
  }

  /**
   * Las ruletas movidas con notas sonando (23-10): las voces de ese móvil con ese sonido cambian ya de
   * brillo, cuerpo, trémolo, vibrato y cola. Ataque, coro, octava y apagado son del nacimiento de la
   * nota: valen para la siguiente.
   */
  function ajustarEnVivo(sonido, ajustes, origen) {
    if (!sonidoValido(sonido)) return 0;
    const ruletas = ajustesSaneados(ajustes);
    let movidas = 0;
    for (const voz of voces.values()) {
      if (voz.sonido !== sonido || voz.origen !== (origen || null) || !voz.controles) continue;   // sin controles: color fijo (las cuerdas)
      moverElColor(voz.ganancia.context, voz.controles, ruletas, true);
      voz.cola = colaDe(ruletas, voz.banco);
      movidas += 1;
    }
    return movidas;
  }

  // LA FUERZA DEL DEDO (23-10). El móvil casi nunca da presión: desde hoy la saca de DÓNDE se pisa la
  // tecla (abajo, fuerte; arriba, suave). La grabación solo trae tres capas (U Iowa: pp, mf, ff), así que
  // entre capa y capa la continuidad la ponen el nivel y el brillo, como en un piano de verdad: tocar
  // flojo no solo suena más bajo, suena más apagado.
  const FUERZA_DE_SIEMPRE = 0.85; // la del móvil sin presión (mando-ravero, VELOCIDAD_DE_TOQUE_POR_DEFECTO)
  const dinamicaDelToque = (fuerza) => (0.7 + 0.3 * FUERZA_DE_SIEMPRE) * (fuerza / FUERZA_DE_SIEMPRE) ** 0.9;

  /** Un paso-bajo que se cierra al tocar flojo: neutro (en Nyquist) desde la fuerza de siempre hacia arriba. */
  function brilloDelToque(ctx, fuerza) {
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.value = 0.5;
    const nyquist = ctx.sampleRate / 2;
    const parte = Math.max(0, Math.min(1, fuerza / FUERZA_DE_SIEMPRE));
    filtro.frequency.value = parte >= 0.98 ? nyquist : 1800 * (nyquist / 1800) ** (parte ** 2);
    return filtro;
  }

  // LO QUE NADIE APAGA AL LEVANTAR LA MANO (2026-12-26, el usuario: «el instrumento campanas del mando no suena como
  // campanas»). La grabación es una campana tubular de verdad, con nueve segundos de cola, pero en el móvil una tecla se
  // toca y se suelta: a los 0,25 s de siempre solo quedaba el golpe del mazo, sin el tañido. Una campana se golpea y se
  // deja sonar; el apagador es un pedal aparte, y aquí es la ruleta de la cola girada hacia abajo (a cero, los 0,25 s de antes).
  // Lo mismo con lo demás que suena solo una vez tocado (el usuario, el mismo día: «arregla también copas, hang, kalimba y
  // caja de música»): la copa frotada, el hang, la lengüeta de la kalimba y el peine de la caja de música no tienen quien
  // los apague. Cada uno, lo que dura su grabación: más cola no añadiría sonido.
  const SOLTAR_SEGUNDOS_DEL_BANCO = { 'tubular-bells': 4, glass: 2, hang: 3, kalimba: 2.5, musicbox: 3 };

  // Cola: de 16 ms a 4 s alrededor de los 0,25 s de siempre (el punto neutro), en escala de octavas. El banco que se deja
  // sonar parte de su propia cola y llega hasta el doble.
  const colaDe = (ruletas, banco) => {
    const deSiempre = SOLTAR_SEGUNDOS_DEL_BANCO[banco] || SOLTAR_SEGUNDOS;
    return Math.min(Math.max(SOLTAR_MAS_LARGO_SEGUNDOS, deSiempre * 2), deSiempre * 2 ** ((ruletas.cola - 0.5) * 8));
  };

  // LAS TOMAS ROTAN (2026-12-24, auditoría): los bancos traen varias grabaciones de la misma nota y fuerza (la eléctrica,
  // hasta cuatro) y aquí sonaba siempre la primera: un riff o un trémolo era la misma muestra repetida, a máquina.
  const turnoDeLaZona = new Map();
  function siguienteToma(zona, banco) {
    if (!zona || !Array.isArray(zona.layers) || !zona.layers.length) return zona;
    const clave = [banco, zona.midiMin, zona.midi, zona.velLow].join(':');
    const turno = turnoDeLaZona.get(clave) || 0;
    turnoDeLaZona.set(clave, turno + 1);
    return zona.layers[turno % zona.layers.length];
  }

  /**
   * Toca `midi` con el sonido elegido y las ruletas del sonido (`ajustes`, ver AJUSTES_NEUTROS).
   * Devuelve false si no puede (la canción usa un sinte, banco aún sin cargar, sin audio): entonces
   * quien llama usa la ruta de siempre. `horaDeAudio` (12-11): cuándo empieza, en el reloj de audio;
   * sin ella, o si ya pasó, en el acto. Así la nota cae en la rejilla aunque el temporizador que la
   * despierta llegue tarde (con el ordenador cargado, hasta 44 ms medidos).
   * `opciones` (13-11, la guitarra del mando): { salida } la manda por otro nodo (su pedalera) en vez de al
   * máster; { doblable, cents } la deja en manos de la palanca (`doblar`) y la hace nacer ya doblada.
   */
  function tocar(midi, sonido, nivel, velocidad, ajustes, origen, horaDeAudio, opciones) {
    if (!sonidoValido(sonido)) return false;
    const ctx = contexto();
    if (!ctx || ctx.state !== 'running') return false;
    const banco = bancoDelSonido(sonido);
    if (!banco) return false;
    if (!bancoListo(banco)) {
      precargar(sonido);
      return false;
    }
    const fuerza = Number.isFinite(Number(velocidad)) && Number(velocidad) > 0 ? Math.min(1, Number(velocidad)) : FUERZA_DE_SIEMPRE;
    const midiQueSuena = plegarAlRegistroDelBanco(midi, banco, Number(opciones?.estira) || 0);
    const zona = typeof window.pickNearestSampleZoneFromBank === 'function'
      ? window.pickNearestSampleZoneFromBank(midiQueSuena, banco, fuerza, 'mando:' + banco)
      : null;
    const capa = siguienteToma(zona, banco);
    const buffer = capa?.buffer || zona?.buffer;
    if (!buffer) return false;
    const esDeLaCancion = sonido === 'defecto';
    // 🎚 `opciones.canalDe` (24-12): el instrumento del móvil que toca esta nota (teclado, bajo, omnichord); sale por el
    // canal de ese móvil (mando-sonido-propio.js), con su volumen, su espacio y su eco. Quien trae `salida` ya lo ha hecho.
    const sonidoPropioDelMovil = window.MandoMovil && window.MandoMovil.sonidoPropio;
    const salidaDeSiempre = opciones?.salida ? null : salidaDelTeclado(ctx);
    const destino = opciones?.salida || (salidaDeSiempre && sonidoPropioDelMovil && opciones?.canalDe ? sonidoPropioDelMovil.canal(ctx, opciones.movil || origen, opciones.canalDe, salidaDeSiempre) : salidaDeSiempre);
    if (!destino) return false;

    soltar(midi, 0.02); // la misma tecla otra vez: la vieja se apaga antes de la nueva
    abrirSalidaSinMusica(ctx);
    const ahora = Math.max(ctx.currentTime, Number.isFinite(horaDeAudio) ? horaDeAudio : 0);
    const arranque = Number.isFinite(capa.playStartSec) ? capa.playStartSec : (Number.isFinite(zona.playStartSec) ? zona.playStartSec : 0);
    const raiz = Number.isFinite(zona.midi) ? zona.midi : midiQueSuena;
    const plucked = window.INSTRUMENT_REAL_SAMPLER_BANKS?.[banco]?.plucked === true;

    const ruletas = ajustesSaneados(ajustes);
    // La grabación que se desvía de su nota (centsDeAfinacion del manifest) se corrige como en trigger-one-shot:
    // sin esto el violín del mando tocaba Mi4 y Fa4 a −30 c (20-10, «el mi 4 de los violines está mal»).
    const centsDeLaMuestra = window.AFINA_CADA_MUESTRA === false ? 0
      : (Number.isFinite(capa.centsDeAfinacion) ? capa.centsDeAfinacion : (Number(zona.centsDeAfinacion) || 0));
    const velocidadDeLectura = 2 ** ((midiQueSuena - raiz - centsDeLaMuestra / 100) / 12);
    const inicioDelBucle = Number.isFinite(capa.loopStartSec) ? capa.loopStartSec : zona.loopStartSec;
    const finDelBucle = Number.isFinite(capa.loopEndSec) ? capa.loopEndSec : zona.loopEndSec;
    // Sostenidos (órgano, cuerdas) siguen mientras se pisa la tecla si el banco trae bucle horneado;
    // sin bucle, la muestra suena entera y se apaga sola, como un piano de verdad.
    const conBucle = !plucked && Number.isFinite(inicioDelBucle) && Number.isFinite(finDelBucle) && finDelBucle > inicioDelBucle + 0.01;

    // La voz y, si las ruletas lo piden, sus copias (coro, octava): todas leen la misma muestra.
    const mezcla = ctx.createGain();
    const lectura = { buffer, velocidadDeLectura, arranque, ahora, bucle: conBucle ? [inicioDelBucle, finDelBucle] : null };
    const fuentes = fuentesDeLaVoz(ctx, mezcla, lectura, ruletas);
    // La palanca dobla por la velocidad de lectura (no por `detune`, que ya mueven el coro y el vibrato).
    for (const fuente of fuentes) fuente.velocidadSinDoblar = fuente.playbackRate.value;
    const doblable = opciones?.doblable === true;
    if (doblable && Number(opciones.cents)) {
      for (const fuente of fuentes) fuente.playbackRate.value = fuente.velocidadSinDoblar * 2 ** (Number(opciones.cents) / 1200);
    }

    // Igualar por sonoridad: la muestra fuerte y la floja salen al mismo nivel, y luego la fuerza del
    // dedo pone la dinámica: de la más suave (0,4) a la más fuerte, unos 6 dB; a la fuerza de siempre
    // (FUERZA_DE_SIEMPRE) suena igual que antes. El pico nunca pasa del techo.
    // EL VOLUMEN, DESPUÉS DEL TECHO (19-11, «el volumen de la guitarra no funciona: aunque lo suba o lo baje suena
    // igual»): antes el nivel entraba en `deseada` y el techo de pico recortaba lo que pasaba; en las muestras con
    // mucho pico (guitarra, bajo de dedo) de 0,5 a 1 no cambiaba nada (medido: +1 dB, o incluso menos). Ahora el
    // techo se calcula a volumen entero y el regulador escala lo que queda: el 1 es lo de siempre a tope y por debajo
    // baja de verdad (validate:mando:volumenes).
    const medida = sonoridadDe(buffer, arranque);
    const igualada = medida.rms > 0.0005 ? RMS_OBJETIVO / medida.rms : 1;
    const aTope = igualada * dinamicaDelToque(fuerza);
    const pico = (medida.pico > 0 ? Math.min(aTope, TECHO_DE_PICO / medida.pico) : aTope) * acotarNivel(nivel);

    const { nodos: color, lfos, controles } = (opciones?.colorFijo === true && !esDeLaCancion) ? colorFijoDeLaVoz(ctx, ruletas, fuentes, ahora) : colorDeLaVoz(ctx, ruletas, esDeLaCancion, fuentes, ahora);
    const cadena = [mezcla, brilloDelToque(ctx, fuerza), ...color];
    const ganancia = ctx.createGain();
    cadena.push(ganancia);
    for (let paso = 0; paso < cadena.length - 1; paso += 1) cadena[paso].connect(cadena[paso + 1]);
    ganancia.connect(destino);

    // La envolvente: el ataque (de 5 ms a 0,6 s) y, si se pide, el apagado que la mata aunque siga pisada.
    const segundosDeAtaque = 0.005 + ruletas.ataque ** 2 * 0.6;
    const nivelDePico = Math.max(0.0002, pico);
    ganancia.gain.setValueAtTime(0.0001, ahora);
    if (segundosDeAtaque > 0.02) ganancia.gain.linearRampToValueAtTime(nivelDePico, ahora + segundosDeAtaque);
    else ganancia.gain.exponentialRampToValueAtTime(nivelDePico, ahora + segundosDeAtaque);
    if (ruletas.apagado > 0.02) {
      const constanteDeApagado = 0.04 + 1.5 * (1 - ruletas.apagado) ** 2;
      ganancia.gain.setTargetAtTime(0.0001, ahora + segundosDeAtaque, constanteDeApagado);
    }

    const principal = fuentes[0];
    principal.onended = () => {
      try {
        for (const fuente of fuentes) fuente.disconnect();
        for (const lfo of lfos) {
          lfo.oscilador.stop();
          lfo.oscilador.disconnect();
          lfo.hondura.disconnect();
        }
        for (const nodo of cadena) nodo.disconnect();
      } catch (error) {
        window.RedDeFallos?.avisar(error, 'soltar una voz del teclado del mando');
      }
      if (voces.get(midi)?.fuentes === fuentes) voces.delete(midi);
    };
    voces.set(midi, { fuentes, ganancia, lfos, controles, sonido, banco, origen: origen || null, cola: colaDe(ruletas, banco), inicio: ahora, doblable });
    return true;
  }

  // Lo que suena como mínimo una nota soltada antes de su hora (iba a su semicorchea): un toque rápido se oye.
  const SONADO_MINIMO_S = 0.06;

  function soltar(midi, segundos) {
    const voz = voces.get(midi);
    if (!voz) return false;
    voces.delete(midi);
    apagarVoz(voz, segundos);
    return true;
  }

  function apagarVoz(voz, segundos) {
    const ctx = voz.ganancia.context;
    const caida = Number.isFinite(segundos) ? segundos : voz.cola;
    // Aún no ha empezado: el apagado espera a que suene un poco. Cancelar ya su envolvente la dejaría en la
    // ganancia de partida de un GainNode (1) y saldría un golpe a todo volumen.
    const faltaParaSonar = (voz.inicio || 0) - ctx.currentTime;
    if (faltaParaSonar > 0) {
      setTimeout(() => apagarVoz(voz, segundos), (faltaParaSonar + SONADO_MINIMO_S) * 1000);
      return;
    }
    const ahora = ctx.currentTime;
    try {
      voz.ganancia.gain.cancelScheduledValues(ahora);
      voz.ganancia.gain.setValueAtTime(Math.max(0.0001, voz.ganancia.gain.value), ahora);
      voz.ganancia.gain.setTargetAtTime(0.0001, ahora, caida / 4);
      for (const fuente of voz.fuentes) fuente.stop(ahora + caida + 0.05);
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'apagar una voz del teclado del mando');
    }
  }

  function soltarTodo() {
    for (const midi of [...voces.keys()]) soltar(midi);
  }

  /** La palanca (13-11): dobla `cents` las voces doblables de `origen` que suenan, en `segundos` (un muelle, no un salto). */
  function doblar(origen, cents, segundos = 0.03) {
    const factor = 2 ** ((Number(cents) || 0) / 1200);
    for (const voz of voces.values()) {
      if (!voz.doblable || voz.origen !== (origen || null)) continue;
      for (const fuente of voz.fuentes) {
        const ahora = fuente.context.currentTime;
        fuente.playbackRate.cancelScheduledValues(ahora);
        fuente.playbackRate.setTargetAtTime(Math.max(0.0625, Math.min(16, fuente.velocidadSinDoblar * factor)), ahora, segundos / 3);
      }
    }
  }

  window.MandoTecladoSonido = {
    tocar,
    soltar,
    soltarTodo,
    doblar,
    // La voz que suena en `midi` (o null): quien la lanzó sabe si sigue viva o si otra la sustituyó (mando-violin.js).
    vozDe: (midi) => voces.get(midi) || null,
    /** Suelta `midi` solo si la que suena es `voz`: no se calla la nota que otro tocó encima. */
    soltarSiEs: (midi, voz, segundos) => (voces.get(midi) === voz ? soltar(midi, segundos) : false),
    salida: (ctx) => salidaDelTeclado(ctx), // a donde va la pedalera de la guitarra (mando-guitarra.js)
    abrirSalidaSinMusica, // la Makina sola, sin música (mando-makina-reloj.js): el máster abierto como para el teclado
    ajustarEnVivo,
    precargar,
    pedirBanco,   // el taller del mando (mando-taller.js) pide sus bancos igual
    pedidosDeBanco: () => pedidosDeBanco,
    sonidoValido,
    bancoDelSonido,
    plegarAlRegistroDelBanco,   // la trompeta del mando con otro metal (mando-metales.js) pliega igual
    /** Da de alta sonidos (id → banco), sin pisar los de siempre (mando-sonidos.js). */
    sumarSonidos: (sonidos) => { for (const [id, banco] of Object.entries(sonidos || {})) if (!BANCO_DEL_SONIDO[id]) BANCO_DEL_SONIDO[id] = banco; },
    get sonidos() { return Object.keys(BANCO_DEL_SONIDO); },
    ajustes: Object.keys(AJUSTES_NEUTROS),
    __voces: () => voces.size, // sondas
  };
})();

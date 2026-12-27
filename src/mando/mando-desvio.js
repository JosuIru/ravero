/**
 * MANDO MÓVIL — el desvío del mando sobre el motor (Fase 3 del PLAN-MANDO-MOVIL, 2026-09-27)
 * ==========================================================================================
 * Vive aparte de continuous-automation.js porque es OTRA cosa: aquello son oscilaciones
 * AUTOMÁTICAS y permanentes; esto es un gesto DELIBERADO del móvil. Compartían archivo y el
 * guardián de tamaño (check:tamano) lo rechazó: aquel archivo ya no daba más de sí.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende
 * (con ?mando= al cargar, o al pulsar el botón «Mando»), este archivo no hace NADA. Ni
 * global, ni timer: solo un oyente inerte del evento de encendido del puente.
 *
 * El puente (mando-puente.js) deja los valores en window.MandoMovil.desvios; aquí se
 * leen y se traducen a un desvío de filtro (delta en Hz) y a un desvío de los envíos, que
 * tiene DOS canales —el giro (`envios`) y la mano (`aire`)— que suman sin pisarse.
 */
(function () {
  'use strict';


  // --- EL DESVÍO DEL MANDO (Fase 3 del PLAN-MANDO-MOVIL, 2026-09-27) ----------------
  // El móvil inclinado deja un valor en [-1, 1] en `window.MandoMovil.desvios.filtro`
  // (neutro 0). Ese objeto SOLO existe con el mando encendido (?mando= o el botón), así que sin
  // mando esto devuelve 0 siempre y el camino de audio no gana ni una rama.
  //
  // Se devuelve como DELTA en Hz, igual que la respiración y la firma: se SUMA en la
  // lectura, y los cinco escritores de `filterCutoff` conservan el mando sobre el valor
  // base. Aquí no se escribe nada, así que el mando no puede pelearse con ninguno.
  //
  // Y no pasa por el veto de familia ni por el interruptor de la automatización, a
  // propósito: aquellos gobiernan las oscilaciones AUTOMÁTICAS y PERMANENTES (un barrido
  // perpetuo sobre una guitarra suena a wah mal puesto — oído 07-27), mientras que esto
  // es un gesto DELIBERADO y transitorio que alguien hace con la mano y suelta. Un mando
  // de filtro que no hiciera nada en la mitad de los géneros no sería un mando.
  //
  // El recorrido va en OCTAVAS (29-09), como el filtro de un DJ: antes era ±25 % en Hz con techo
  // de 3500 Hz, y un canal a 12 kHz solo bajaba a 9 kHz — cerrar del todo no se oía. Ahora a
  // tope abajo son 4 octavas (12 kHz → 750 Hz: sordo) y arriba 2 (lo que quede hasta el techo
  // de 18 kHz de quien lo lee). Los llamadores ya acotan el resultado a [120, 18000] Hz.
  const FILTRO_OCTAVAS_ABAJO = 4;
  const FILTRO_OCTAVAS_ARRIBA = 2;

  function desvioDeMando(nombreCanal) {
    if (parteElegida() !== 'todo') return 0; // con una parte elegida el filtro lo lleva su cadena (mando-parte.js)
    const acotado = desvioDeCanal('filtro');
    if (acotado === 0) return 0;
    const baseCruda = Number(window.state?.channels?.[nombreCanal]?.filterCutoff ?? 12000);
    const base = Number.isFinite(baseCruda) && baseCruda > 0 ? baseCruda : 12000;
    const octavas = acotado * (acotado < 0 ? FILTRO_OCTAVAS_ABAJO : FILTRO_OCTAVAS_ARRIBA);
    return base * (Math.pow(2, octavas) - 1);
  }

  // --- EL DESVÍO DEL MANDO SOBRE LOS ENVÍOS (Fase 3) --------------------------------
  // Girar el móvil sobre sí mismo (giroscopio, yaw) deja un valor en [-1, 1] en
  // `window.MandoMovil.desvios.envios` (neutro 0). Ese gesto pide MÁS AIRE o MÁS SECO: se
  // reparte como un ±20 % sobre los TRES buses de envío del motor — el delay de los canales
  // del mixer, su reverb y la reverb de los instrumentos.
  //
  // Se toca el ENVÍO y no el retorno a propósito: los retornos (fxDelayWet, fxReverbWet)
  // tienen escritores —el knob del usuario y la automatización de emoción— y sumarles un
  // desvío sería pelearse con ellos. Los buses de envío tienen ganancia fija y, salvo el de
  // instrumentos, ningún escritor; un ConstantSourceNode conectado SUMA (doctrina de este
  // módulo) sin pisar nada.
  //
  // Y no hay bucle sin mando: los nodos y el bucle SOLO se crean si existe
  // `window.MandoMovil`, que solo existe con `?mando=` (§0 del plan). Sin mando, ni una rama.
  //
  // Recorridos subidos el 29-09 tras la primera prueba de campo («las ruletas no parecen afectar
  // mucho»): ±20 % y +30 % no se oían. Ahora el giro y la mano mueven ±50 %, y las ruletas de un
  // solo efecto llegan a SECO abajo y a DOBLE envío arriba (+6 dB de efecto).
  const DESVIO_ENVIOS_PROPORCION = 0.50;

  // La mano delante de la cámara (Fase 4) pide el MISMO color que el giro —más aire o más
  // seco—, pero por su propio canal `aire`: así SUMA al de `envios` en vez de pelearse con él.
  const DESVIO_AIRE_PROPORCION = 0.50;

  // Las ruletas del mando web (2026-09-28) separan los dos efectos: `reverb` mueve el bus de
  // reverb (y el de los instrumentos, que también es reverb) y `delay` solo el eco. Hacia abajo
  // llegan a SECO del todo (29-09: con −30 % quedaba el 70 % del envío y «más seco» no se oía);
  // hacia arriba, el doble de envío.
  const EFECTO_SOLO_ABAJO = 1.0;
  const EFECTO_SOLO_ARRIBA = 1.0;

  // EL FILTRO EN TIEMPO REAL (29-09). `desvioDeMando` (arriba) mueve el cutoff de cada NOTA al
  // nacer: con pads largos —cinematic, ambient— girar la ruleta no cambiaba nada hasta la nota
  // siguiente, y en la prueba de campo «no parecía afectar». Ahora el filtro también SUMA sobre
  // el lowpass del bus de MÚSICA (`musicSweepFilterNode`, el del breakdown), que es un nodo vivo:
  // se oye en el acto. La batería no pasa por él —como en un breakdown— pero su cutoff por nota
  // sigue moviéndose con `desvioDeMando`.
  //   - Abajo: cierra desde donde esté (como mucho desde 16 kHz) hasta 4 octavas: 1 kHz a tope.
  //   - Arriba: ABRE lo que el motor tenga cerrado (un breakdown), hasta Nyquist a tope.
  // El motor sigue escribiendo sus rampas en el parámetro; esto se suma encima y no las pisa.
  const FILTRO_BUS_TECHO_HZ = 16000;
  const FILTRO_BUS_SUELO_HZ = 60;
  function desvioDelFiltroDelBus(valor, base, ctx) {
    const nyquist = ctx && ctx.sampleRate ? ctx.sampleRate / 2 : 22050;
    const objetivo = valor < 0
      ? Math.min(base, FILTRO_BUS_TECHO_HZ) * Math.pow(2, valor * FILTRO_OCTAVAS_ABAJO)
      : base + (nyquist - base) * valor;
    return Math.max(FILTRO_BUS_SUELO_HZ, objetivo) - base;
  }

  // TODA LA MEZCLA, COMO UN DJ (29-09, segunda prueba de campo: «se notan, pero no demasiado»).
  // Cerrando solo la música, la batería seguía entera y era casi todo lo que se oía. El filtro
  // cierra también el lowpass del máster (`masterPostFuzzLowpassNode`, por donde pasa TODO; su
  // único escritor es el tono del máster, con rampas: esto se suma encima). Y al cerrar le da un
  // poco de resonancia, el «wooo» del filtro de una mesa.
  const RESONANCIA_DEL_FILTRO_AL_CERRAR = 1.5;
  // DOS CARAS, COMO EL FILTRO DE UNA MESA (2026-10-06). Hacia arriba solo se abría lo que el motor
  // tuviera cerrado: fuera de un breakdown todo está abierto y media ruleta no sonaba a nada. Ahora
  // además SUBE el paso alto de cabeza del máster (`masterHighpassNode`, por donde pasa toda la
  // mezcla; sus escritores —subsónico, transiciones— van con rampas y esto se suma encima): a tope
  // la canción se queda sin graves ni cuerpo, y al soltar entra entera de golpe. En octavas, como se
  // oye, desde el subsónico hasta 3 kHz, con resonancia en el corte (en Web Audio, dB).
  const PASO_ALTO_TECHO_HZ = 3000;
  const RESONANCIA_DEL_PASO_ALTO_AL_ABRIR = 4;
  function desvioDelPasoAlto(valor, base) {
    if (valor <= 0) return 0;
    const desde = Math.max(20, Math.min(base, PASO_ALTO_TECHO_HZ));
    return desde * Math.pow(PASO_ALTO_TECHO_HZ / desde, valor) - base;
  }
  function desvioDelFiltro(valor, base, ctx, nombreBus) {
    if (nombreBus === 'resonancia:master' || nombreBus === 'resonancia:musica') return valor < 0 ? -valor * RESONANCIA_DEL_FILTRO_AL_CERRAR : 0;
    if (nombreBus === 'resonancia:pasoalto') return valor > 0 ? valor * RESONANCIA_DEL_PASO_ALTO_AL_ABRIR : 0;
    if (nombreBus === 'filtro:pasoalto') return desvioDelPasoAlto(valor, base);
    return desvioDelFiltroDelBus(valor, base, ctx);
  }

  // PICADO Y BOMBEO (06-10), los dos efectos A TEMPO: sus curvas y su programación viven en
  // mando-ritmo.js (MandoDesvio.ritmo); aquí solo se les da su fuente y su valor en cada vuelta.

  // LOS EFECTOS HACIA ARRIBA NO DEPENDEN DEL ESTILO (misma fecha). Los canales mandan 0 a la
  // reverb y al eco de fábrica y los retornos van de 0,1 a 0,4: «el doble de envío» era el doble
  // de casi nada. Hacia arriba, ahora, además:
  //   - el mando tiene sus PROPIOS envíos de la música y la batería a la reverb y al eco
  //     (GainNodes suyos, a 0 en reposo: ver `enviosPropios`), como el «send» de una mesa;
  //   - el retorno del efecto sube, como poco, hasta RETORNO_MINIMO_ARRIBA a tope;
  //   - el eco alarga las repeticiones (realimentación), con techo para que nunca se desboque.
  // Hacia abajo nada de esto actúa: bajar sigue siendo quitar envío hasta dejarlo seco.
  // La reverb, más arriba que el eco (13-10, «no se nota mucho»): la IR normalizada devuelve unos
  // −10 dB a envío 1, así que con el retorno a 0,35 la cola a tope quedaba a ~−20 dB del seco, la
  // de un disco cualquiera. A 1,0 se queda en ~−10: un lavado de DJ. El eco ya se oía; no cambia.
  const RETORNO_MINIMO_ARRIBA = { 'retorno:reverb': 1.0, 'retorno:delay': 0.35 };
  const REALIMENTACION_EXTRA = 0.35;
  const REALIMENTACION_TECHO = 0.85;
  const ENVIO_PROPIO_A_TOPE = 0.9;
  /** Espacio y aire mueven reverb y eco a la vez: a la mitad que la ruleta de un solo efecto. */
  const PESO_DE_LOS_MIXTOS = 0.5;

  function subirRetorno(valor, base, nombreBus) {
    return valor > 0 ? Math.max(0, RETORNO_MINIMO_ARRIBA[nombreBus] - base) * valor : 0;
  }
  function alargarRepeticiones(valor, base) {
    return valor > 0 ? Math.max(0, Math.min(REALIMENTACION_EXTRA, REALIMENTACION_TECHO - base)) * valor : 0;
  }
  /** Una ruleta de efecto: proporción sobre los envíos y, hacia arriba, retorno y repeticiones. */
  function desvioDeEfecto(abajo, arriba, peso) {
    const sobreElEnvio = enProporcion(abajo, arriba);
    return (valor, base, ctx, nombreBus) => {
      if (nombreBus.indexOf('retorno:') === 0) return subirRetorno(valor, base, nombreBus) * peso;
      if (nombreBus === 'realimentacion:delay') return alargarRepeticiones(valor, base) * peso;
      // Las otras dos salas (la del género —ingravidez, ambient…— y la de la batería) no pasan por los
      // envíos de arriba: hacia abajo también se secan, o «seco» no lo era. Hacia arriba no se tocan.
      if (nombreBus.indexOf('sala:') === 0) return valor < 0 ? valor * abajo * base : 0;
      return sobreElEnvio(valor, base);
    };
  }

  // Cada CANAL es una clave de `MandoMovil.desvios`, los buses sobre los que suma y cuánto.
  // Un ConstantSource por canal y bus: todos SUMAN sobre el mismo parámetro, ninguno pisa a otro.
  //
  // VOLUMEN POR GRUPO (misma fecha): `bateria`, `bajo` y `melodia` suman sobre la ganancia de
  // cada CANAL del mezclador (y la melodía también sobre la cadena de instrumentos, que llega al
  // bus de música sin pasar por un canal). Igual que los envíos: no se escribe ninguna ganancia
  // —esas tienen veinte escritores—, se SUMA un ConstantSource escalado por su valor propio. Hacia
  // abajo llega a callar el grupo (el «kill» de un DJ); hacia arriba, +40 % como mucho, que el
  // limitador del máster no tenga que pelear.
  const VOLUMEN_ABAJO = 1.0;
  const VOLUMEN_ARRIBA = 0.4;
  // Cada canal dice cuánto SUMAR sobre un parámetro a partir de su valor [-1, 1] y de la base
  // del parámetro. La mayoría es un tanto por ciento de la base; el filtro, octavas.
  function enProporcion(abajo, arriba) {
    return (valor, base) => valor * (valor < 0 ? abajo : arriba) * base;
  }
  const TODOS_LOS_ENVIOS = ['delay', 'reverb', 'instrumentos', 'retorno:delay', 'retorno:reverb', 'realimentacion:delay', 'sala:genero', 'sala:bateria'];
  const BUSES_DE_RESONANCIA = ['resonancia:master', 'resonancia:musica', 'resonancia:pasoalto'];
  const CANALES_DE_ENVIO = [
    { clave: 'envios', objetivos: TODOS_LOS_ENVIOS, desvio: desvioDeEfecto(DESVIO_ENVIOS_PROPORCION, DESVIO_ENVIOS_PROPORCION, PESO_DE_LOS_MIXTOS) },
    { clave: 'aire', objetivos: TODOS_LOS_ENVIOS, desvio: desvioDeEfecto(DESVIO_AIRE_PROPORCION, DESVIO_AIRE_PROPORCION, PESO_DE_LOS_MIXTOS) },
    { clave: 'reverb', objetivos: ['reverb', 'instrumentos', 'retorno:reverb', 'sala:genero', 'sala:bateria'], desvio: desvioDeEfecto(EFECTO_SOLO_ABAJO, EFECTO_SOLO_ARRIBA, 1) },
    { clave: 'delay', objetivos: ['delay', 'retorno:delay', 'realimentacion:delay'], desvio: desvioDeEfecto(EFECTO_SOLO_ABAJO, EFECTO_SOLO_ARRIBA, 1) },
    { clave: 'bateria', objetivos: ['grupo:bateria'], desvio: enProporcion(VOLUMEN_ABAJO, VOLUMEN_ARRIBA) },
    { clave: 'bajo', objetivos: ['grupo:bajo'], desvio: enProporcion(VOLUMEN_ABAJO, VOLUMEN_ARRIBA) },
    { clave: 'melodia', objetivos: ['grupo:melodia'], desvio: enProporcion(VOLUMEN_ABAJO, VOLUMEN_ARRIBA) },
    { clave: 'filtro', objetivos: ['filtro:musica', 'filtro:master', 'filtro:pasoalto'].concat(BUSES_DE_RESONANCIA), desvio: desvioDelFiltro },
    { clave: 'resonancia', objetivos: BUSES_DE_RESONANCIA, desvio: desvioDeLaResonancia },
    // Los de `ritmo` no suman un desvío: programan curvas a tempo (programarRitmo). Figuras, en semicorcheas.
    // El picado corta también las COLAS (13-10): la reverb, el eco y la sala del género vuelven directos
    // al máster, y sin cortarlas rellenaban los huecos (en los géneros húmedos el picado casi no se oía).
    { clave: 'picado', objetivos: ['ritmo:musica', 'ritmo:bateria', 'retorno:reverb', 'retorno:delay', 'sala:genero'], ritmo: true },
    { clave: 'bombeo', objetivos: ['ritmo:musica'], ritmo: true },
    // Jet y lo-fi (06-10) no suman sobre ningún parámetro: son cadenas en paralelo del máster que
    // monta mando-color.js (se cuelga de MandoDesvio.color). Aquí solo se leen, con los demás.
    { clave: 'jet', objetivos: [] },
    { clave: 'lofi', objetivos: [] },
    { clave: 'saturacion', objetivos: [] },   // (16-11) también en mando-color.js
    // AISLADOR (13-10): graves, medios y agudos de toda la mezcla, en dB sobre los filtros que
    // create-audio-graph inserta tras el paso alto (neutros a 0 dB). Abajo, −40 dB: la banda fuera.
    { clave: 'graves', objetivos: ['aislador:graves'], desvio: desvioDelAislador },
    { clave: 'medios', objetivos: ['aislador:medios'], desvio: desvioDelAislador },
    { clave: 'agudos', objetivos: ['aislador:agudos'], desvio: desvioDelAislador },
    // Ruido, freno y tiro de eco (13-10): gestos de mesa que monta mando-gestos.js (MandoDesvio.gestos).
    { clave: 'ruido', objetivos: [] },
    { clave: 'freno', objetivos: [] },
    { clave: 'tiro', objetivos: [] },
    // Anchura (13-10): medio/lado en paralelo del máster, también en mando-gestos.js.
    { clave: 'anchura', objetivos: [] },
    { clave: 'reverbPropia', objetivos: [] },   // solo en la radio (mando-efectos-en-la-radio.js)
  ];

  const AISLADOR_QUITA_DB = 40;
  const AISLADOR_SUBE_DB = 6;   // más, y el limitador del máster se lo come (y bombea)
  function desvioDelAislador(valor) {
    return valor < 0 ? valor * AISLADOR_QUITA_DB : valor * AISLADOR_SUBE_DB;
  }
  // Parámetros en dB: pueden bajar de cero, no se escalan como una ganancia.
  const EN_DECIBELIOS = /^(aislador|resonancia):/;

  /** Cuánto abre cada efecto sus envíos propios (0..1): su ruleta y, a la mitad, espacio y aire. */
  function nivelDelEnvioPropio(efecto, valores) {
    const mixtos = Math.max(0, valores.envios) + Math.max(0, valores.aire);
    return Math.min(1, Math.max(0, valores[efecto]) + PESO_DE_LOS_MIXTOS * mixtos);
  }

  /** A qué grupo de volumen pertenece un canal del mezclador, con el clasificador de Ravero. */
  function grupoDeCanal(nombreCanal) {
    const nombre = String(nombreCanal || '').toLowerCase();
    if (/bass|bajo|sub/.test(nombre)) return 'bajo';
    const esBateria = window.ChannelMixer && typeof window.ChannelMixer.isDrumLikeInstrument === 'function'
      ? window.ChannelMixer.isDrumLikeInstrument(nombre)
      : /kick|snare|hat|clap|tom|perc|drum|cymbal/.test(nombre);
    return esBateria ? 'bateria' : 'melodia';
  }

  // LO QUE PIDE EL MANDO EN CADA CANAL (29-09): la ruleta del usuario MÁS los aportes de los
  // gestos (la subida de mando-subida.js deja los suyos en `MandoMovil.aportes.subida`) MÁS la
  // macro «Energía», una sola rueda que mueve varias a la vez. Todo suma y se acota a [-1, 1]:
  // nada pisa la ruleta del usuario, y al soltarse un gesto su aporte vuelve a cero.
  //
  // ENERGÍA, hacia arriba: más batería y bajo, un poco más de melodía y algo más seco (la pista
  // empuja). Hacia abajo: batería y bajo se retiran, el filtro se cierra y todo se moja de reverb
  // y eco (se va hacia un break). Cuánto de cada una, por sentido:
  const MACRO_ENERGIA = {
    arriba: { bateria: 0.6, bajo: 0.45, melodia: 0.2, envios: -0.35, resonancia: 0.15 },
    abajo: { bateria: 0.7, bajo: 0.6, melodia: 0.2, filtro: 0.65, envios: -0.6 },
  };

  /** A qué parte van los efectos (mando-parte.js): «todo», «musica» o «bateria». */
  function parteElegida() {
    const parte = window.MandoDesvio && window.MandoDesvio.parte;
    return parte ? parte.actual() : 'todo';
  }

  /** El picado y los envíos propios, solo a la parte elegida: ¿este bus u origen es de ella? */
  function esDeLaParte(deLaBateria) {
    const parte = parteElegida();
    return parte === 'todo' || (parte === 'bateria') === deLaBateria;
  }

  function numeroDe(valor) {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
  }

  function desvioDeCanal(clave) {
    const mando = window.MandoMovil;
    if (!mando || !mando.desvios) return 0;
    let valor = numeroDe(mando.desvios[clave]);
    for (const aporte of Object.values(mando.aportes || {})) valor += aporte ? numeroDe(aporte[clave]) : 0;
    const energia = Math.max(-1, Math.min(1, numeroDe(mando.desvios.energia)));
    if (energia !== 0 && clave !== 'energia') {
      const macro = energia > 0 ? MACRO_ENERGIA.arriba : MACRO_ENERGIA.abajo;
      valor += energia * numeroDe(macro[clave]);
    }
    if (valor === 0) return 0;
    return Math.max(-1, Math.min(1, valor));
  }

  // Buses de envío globales, con su nombre para poder contarlos desde fuera. Los dos
  // primeros son globales léxicos de app.js: se leen con `typeof` como hace space-motion.js,
  // sin añadir ningún `window.` nuevo.
  function busesDeEnvios() {
    const buses = [];
    if (typeof fxDelayInput !== 'undefined' && fxDelayInput && fxDelayInput.gain) {
      buses.push({ nombre: 'delay', param: fxDelayInput.gain });
    }
    if (typeof fxReverbInput !== 'undefined' && fxReverbInput && fxReverbInput.gain) {
      buses.push({ nombre: 'reverb', param: fxReverbInput.gain });
    }
    if (window.instrumentReverbSend && window.instrumentReverbSend.gain) {
      buses.push({ nombre: 'instrumentos', param: window.instrumentReverbSend.gain });
    }
    // Ganancias de canal, por grupo de volumen. `channels[x].gain` es un GainNode.
    const canales = window.channels || {};
    for (const nombreCanal of Object.keys(canales)) {
      const nodo = canales[nombreCanal] && canales[nombreCanal].gain;
      if (nodo && nodo.gain) buses.push({ nombre: 'grupo:' + grupoDeCanal(nombreCanal), param: nodo.gain });
    }
    if (window.instrumentOutSum && window.instrumentOutSum.gain) {
      buses.push({ nombre: 'grupo:melodia', param: window.instrumentOutSum.gain });
    }
    if (window.musicSweepFilterNode && window.musicSweepFilterNode.frequency) {
      buses.push({ nombre: 'filtro:musica', param: window.musicSweepFilterNode.frequency });
      if (window.musicSweepFilterNode.Q) buses.push({ nombre: 'resonancia:musica', param: window.musicSweepFilterNode.Q });
    }
    // El lowpass del máster es un global léxico de app.js, como los buses de arriba.
    if (typeof masterPostFuzzLowpassNode !== 'undefined' && masterPostFuzzLowpassNode && masterPostFuzzLowpassNode.frequency) {
      buses.push({ nombre: 'filtro:master', param: masterPostFuzzLowpassNode.frequency });
      if (masterPostFuzzLowpassNode.Q) buses.push({ nombre: 'resonancia:master', param: masterPostFuzzLowpassNode.Q });
    }
    if (window.masterHighpassNode && window.masterHighpassNode.frequency) {
      buses.push({ nombre: 'filtro:pasoalto', param: window.masterHighpassNode.frequency });
      if (window.masterHighpassNode.Q) buses.push({ nombre: 'resonancia:pasoalto', param: window.masterHighpassNode.Q });
    }
    // Picado y bombeo: los dos parámetros que calla también «repetir» (mando-repetir.js).
    if (window.musicDuckGainNode && window.musicDuckGainNode.gain) buses.push({ nombre: 'ritmo:musica', param: window.musicDuckGainNode.gain });
    if (typeof drumsBusPreGainNode !== 'undefined' && drumsBusPreGainNode && drumsBusPreGainNode.gain) {
      buses.push({ nombre: 'ritmo:bateria', param: drumsBusPreGainNode.gain });
    }
    if (window.fxReverbWet && window.fxReverbWet.gain) buses.push({ nombre: 'retorno:reverb', param: window.fxReverbWet.gain });
    if (window.fxDelayWet && window.fxDelayWet.gain) buses.push({ nombre: 'retorno:delay', param: window.fxDelayWet.gain });
    if (window.fxDelayFeedback && window.fxDelayFeedback.gain) {
      buses.push({ nombre: 'realimentacion:delay', param: window.fxDelayFeedback.gain });
    }
    const aislador = window.AisladorDelMaster || {};
    for (const banda of ['graves', 'medios', 'agudos']) {
      if (aislador[banda] && aislador[banda].gain) buses.push({ nombre: 'aislador:' + banda, param: aislador[banda].gain });
    }
    if (window.drumRoomSend && window.drumRoomSend.gain) buses.push({ nombre: 'sala:bateria', param: window.drumRoomSend.gain });
    // La del género se construye tarde (al pisar uno que la pide): la recoge la vuelta de rebusca.
    const retornoDelGenero = typeof window.setConvolutionReverbForBar?.retornoDelGenero === 'function' ? window.setConvolutionReverbForBar.retornoDelGenero() : null;
    if (retornoDelGenero) buses.push({ nombre: 'sala:genero', param: retornoDelGenero });
    return buses;
  }

  /**
   * Los envíos PROPIOS del mando: de la música y de la batería a la entrada de la reverb y del
   * eco, en GainNodes que solo escribe este archivo y que están a 0 en reposo. Conectar un envío
   * más SUMA (no recablea nada); al desmontar se desconectan.
   */
  function montarEnviosPropios(ctx) {
    const envios = [];
    if (typeof ctx.createGain !== 'function') return envios;
    const origenes = [window.musicBus, window.drumsBus].filter((bus) => bus && typeof bus.connect === 'function');
    const destinos = [];
    if (typeof fxReverbInput !== 'undefined' && fxReverbInput) destinos.push({ efecto: 'reverb', nodo: fxReverbInput });
    if (typeof fxDelayInput !== 'undefined' && fxDelayInput) destinos.push({ efecto: 'delay', nodo: fxDelayInput });
    for (const destino of destinos) {
      for (const origen of origenes) {
        try {
          const envio = ctx.createGain();
          envio.gain.value = 0;
          origen.connect(envio);
          envio.connect(destino.nodo);
          envios.push({ efecto: destino.efecto, origen, envio });
        } catch (e) {
          window.RedDeFallos?.avisar(e, 'montar un envío propio del mando');
        }
      }
    }
    return envios;
  }

  let desvioEnvios = null; // { ctx, nodos: [{ nombre, param, porCanal: { clave: ConstantSource } }], bucle }

  /** El paso del bucle lo da el puente (fotograma o, con la pestaña oculta, temporizador). */
  function programarVuelta(montaje) {
    montaje.bucle = window.MandoMovil.alSiguientePaso(() => animarDesvioEnvios(montaje));
  }

  function desmontarDesvioEnvios() {
    if (!desvioEnvios) return;
    // El bucle no se cancela: al despertar ve que su montaje ya no es el vigente y se para.
    for (const bus of desvioEnvios.nodos) soltarFuentes(bus);
    if (desvioEnvios.color) desvioEnvios.color.desmontar();
    if (desvioEnvios.gestos) desvioEnvios.gestos.desmontar();
    if (desvioEnvios.parte) desvioEnvios.parte.desmontar();
    for (const { origen, envio } of desvioEnvios.enviosPropios) {
      try {
        origen.disconnect(envio);
        envio.disconnect();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'desmontar un envío propio del mando');
      }
    }
    desvioEnvios = null;
  }

  // Las fuentes van con RAMPA (29-09): escribir .value una vez por fotograma daba escalones de
  // ~16 ms, y en la ganancia de la batería o del bajo eso suena a zumbido y chasquidos.
  const RAMPA_DE_FUENTE_S = 0.02;
  // LA FUENTE EN REPOSO NO ESTÁ ENCHUFADA (2026-12-10, «al tocar con el mando sufre»). Con un móvil conectado había 44
  // fuentes constantes sumando CERO sobre los parámetros del motor: Chrome las visita y las calcula en cada bloque de
  // audio aunque no cambien nada (medido: el grafo pasa de 578 nodos a unos 540 con rock sonando). Ahora cada fuente se
  // conecta a su parámetro cuando su ruleta sale del centro y se suelta cuando la rampa de vuelta ya ha llegado a
  // cero. Las de ritmo (picado, bombeo) siguen siempre conectadas: sus curvas las programa mando-ritmo.js.
  const SOLTAR_LA_FUENTE_TRAS_MS = 400;   // la rampa de vuelta (20 ms de constante) ya está en cero de sobra
  function enchufar(nodo) {
    if (nodo.__sueltaPendiente) { clearTimeout(nodo.__sueltaPendiente); nodo.__sueltaPendiente = 0; }
    if (nodo.__enchufada || !nodo.__param) return;
    try { nodo.connect(nodo.__param); nodo.__enchufada = true; } catch (e) { window.RedDeFallos?.anotar(e, 'mando-desvio.js · enchufar la fuente'); }
  }
  function soltarSiSigueEnCero(nodo) {
    if (!nodo.__enchufada || nodo.__siempreEnchufada || nodo.__sueltaPendiente) return;
    nodo.__sueltaPendiente = setTimeout(() => {
      nodo.__sueltaPendiente = 0;
      if (nodo.__objetivo !== 0 || !nodo.__enchufada) return;
      try { nodo.disconnect(nodo.__param); } catch (e) { window.RedDeFallos?.anotar(e, 'mando-desvio.js · soltar la fuente en reposo'); }
      nodo.__enchufada = false;
    }, SOLTAR_LA_FUENTE_TRAS_MS);
  }
  function llevarA(nodo, objetivo, ctx) {
    if (nodo.__objetivo !== undefined && Math.abs(nodo.__objetivo - objetivo) < 1e-5) return;
    if (objetivo !== 0) enchufar(nodo);
    else soltarSiSigueEnCero(nodo);
    nodo.__objetivo = objetivo;
    if (ctx && typeof nodo.offset.setTargetAtTime === 'function') {
      nodo.offset.setTargetAtTime(objetivo, Number(ctx.currentTime) || 0, RAMPA_DE_FUENTE_S);
    } else {
      nodo.offset.value = objetivo;
    }
  }

  function llevarGanancia(envio, objetivo, ctx) {
    if (envio.__objetivo !== undefined && Math.abs(envio.__objetivo - objetivo) < 1e-5) return;
    envio.__objetivo = objetivo;
    if (ctx && typeof envio.gain.setTargetAtTime === 'function') {
      envio.gain.setTargetAtTime(objetivo, Number(ctx.currentTime) || 0, RAMPA_DE_FUENTE_S);
    } else {
      envio.gain.value = objetivo;
    }
  }

  /** Un bus: primero los desvíos que suman (con su tope en cero), después las curvas a tempo. */
  function animarBus({ nombre, param, porCanal }, valores, ctx) {
    // La base se lee del propio parámetro: sigue mandando el motor (p. ej. el envío de
    // instrumentos lo mueve apply-instrument-effects) y esto solo lo desvía un tanto por ciento.
    const baseCruda = Number(param.value);
    const base = Number.isFinite(baseCruda) ? baseCruda : 0;
    const desvioPorCanal = {};
    let desvioTotal = 0;
    for (const canal of CANALES_DE_ENVIO) {
      if (!porCanal[canal.clave] || canal.ritmo) continue;
      const valor = valores[canal.clave];
      desvioPorCanal[canal.clave] = valor === 0 ? 0 : canal.desvio(valor, base, ctx, nombre);
      desvioTotal += desvioPorCanal[canal.clave];
    }
    // Varios canales suman sobre el mismo bus (reverb a −1 y espacio a −1 son −120 %): la
    // ganancia no puede quedar por debajo de cero, que invertiría la fase del envío y sonaría
    // tan fuerte como antes. Si se pasa, se escalan todos para que el total sea justo −base.
    const escala = !EN_DECIBELIOS.test(nombre) && desvioTotal < 0 && base + desvioTotal < 0 ? -base / desvioTotal : 1;
    for (const clave of Object.keys(desvioPorCanal)) llevarA(porCanal[clave], desvioPorCanal[clave] * escala, ctx);
    // Picado y bombeo a la vez sobre la música: entre los dos no pueden hundirla más que su base,
    // o la ganancia cruzaría el cero (fase invertida, tan fuerte como antes).
    // Y lo que ya apartan repetir, el plato o la voz (el «aparte» del puente) se descuenta: con la
    // música callada por repetir, picarla encima la dejaría bajo cero.
    const ritmo = window.MandoDesvio && window.MandoDesvio.ritmo;
    if (!ritmo) return;
    let hondoDelRitmo = 0;
    for (const canal of CANALES_DE_ENVIO) if (canal.ritmo && porCanal[canal.clave]) hondoDelRitmo += Math.abs(valores[canal.clave]);
    const libre = hondoDelRitmo > 0 ? 1 - ritmo.apartadoEn(nombre) : 1;
    const topeDelRitmo = (hondoDelRitmo > 1 ? 1 / hondoDelRitmo : 1) * libre;
    // El ritmo corta lo que de verdad suena: la base MÁS lo que el propio mando le suma (con la Reverb
    // a tope el retorno es 1,0 y no su 0,1 de fábrica; picar solo el 0,1 dejaba pasar la cola).
    const loQueSuena = Math.max(0, base + desvioTotal * escala);
    for (const canal of CANALES_DE_ENVIO) {
      if (!canal.ritmo || !porCanal[canal.clave]) continue;
      // El picado, a la parte elegida (las colas de reverb y eco son de la música: con «solo batería» no se pican).
      const valor = canal.clave === 'picado' && !esDeLaParte(nombre === 'ritmo:bateria') ? 0 : valores[canal.clave];
      ritmo.programar(porCanal[canal.clave], canal.clave, valor, Math.abs(valor) * topeDelRitmo, loQueSuena, ctx);
    }
  }

  function animarDesvioEnvios(montaje) {
    if (!desvioEnvios || montaje !== desvioEnvios) return; // desmontado o sustituido
    desvioEnvios.bucle = 0;
    if (!window.MandoMovil) { desmontarDesvioEnvios(); return; }
    const valores = {};
    for (const canal of CANALES_DE_ENVIO) valores[canal.clave] = desvioDeCanal(canal.clave);
    // SIN MÓVILES Y TODO A CERO (02-10, auditoría): el bucle y sus ~35 constantes sobre el máster
    // seguían para siempre. Tras 5 s así (las rampas ya llegaron a 0) se desmonta; el siguiente
    // gesto de un móvil lo vuelve a montar (mando-entradas.js → asegurarDesvioEnvios).
    const sinNadie = typeof window.MandoMovil.mandos === 'function' && window.MandoMovil.mandos() === 0 && Object.values(valores).every((valor) => valor === 0);
    if (!sinNadie) desvioEnvios.quietoDesde = null;
    else if (desvioEnvios.quietoDesde == null) desvioEnvios.quietoDesde = Date.now();
    else if (Date.now() - desvioEnvios.quietoDesde > 5000) { desmontarDesvioEnvios(); return; }
    rebuscarBuses(desvioEnvios);
    // Con una parte elegida (mando-parte.js), filtro, aislador y color van a su cadena y no al máster.
    const parte = window.MandoDesvio && window.MandoDesvio.parte;
    if (parte && !desvioEnvios.parte) desvioEnvios.parte = parte.montar(desvioEnvios.ctx);
    const delMaster = parte ? parte.paraElMaster(valores) : valores;
    for (const bus of desvioEnvios.nodos) animarBus(bus, delMaster, desvioEnvios.ctx);
    // Los gestos antes que el color: el color resta solo el seco que los gestos no se hayan llevado.
    if (desvioEnvios.gestos) desvioEnvios.gestos.animar(valores);
    if (desvioEnvios.color) desvioEnvios.color.animar(delMaster);
    if (desvioEnvios.parte) desvioEnvios.parte.animar(valores);
    for (const { efecto, origen, envio } of desvioEnvios.enviosPropios) {
      const nivel = esDeLaParte(origen === window.drumsBus) ? nivelDelEnvioPropio(efecto, valores) : 0;
      llevarGanancia(envio, nivel * ENVIO_PROPIO_A_TOPE, desvioEnvios.ctx);
    }
    programarVuelta(desvioEnvios);
  }

  /** Una fuente por canal que apunte a este bus: todas SUMAN sobre su parámetro. */
  function fuentesDelBus(ctx, nombre, param) {
    const porCanal = {};
    for (const canal of CANALES_DE_ENVIO) {
      if (canal.objetivos.indexOf(nombre) < 0) continue;
      try {
        const nodo = ctx.createConstantSource();
        nodo.offset.value = 0;
        nodo.__param = param;
        nodo.__siempreEnchufada = canal.ritmo === true;
        if (nodo.__siempreEnchufada) { nodo.connect(param); nodo.__enchufada = true; }   // las demás, al salir del centro (enchufar)
        nodo.start();
        porCanal[canal.clave] = nodo;
      } catch (e) { window.RedDeFallos?.anotar(e, 'mando-desvio.js · fuentesDelBus'); /* sin ConstantSource: ese gesto no se aplica, no se rompe nada */ }
    }
    return { nombre, param, porCanal };
  }

  function soltarFuentes({ porCanal }) {
    for (const nodo of Object.values(porCanal)) {
      if (nodo && nodo.__sueltaPendiente) { clearTimeout(nodo.__sueltaPendiente); nodo.__sueltaPendiente = 0; }
      try { if (nodo && nodo.stop) nodo.stop(); } catch (e) { window.RedDeFallos?.anotar(e, 'mando-desvio.js · soltarFuentes'); /* ya parado */ }
      try { if (nodo) nodo.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'mando-desvio.js · soltarFuentes'); /* noop */ }
    }
  }

  // LO QUE NACE DESPUÉS DEL MANDO (13-10, revisión de ruletas). Los buses se recogían UNA vez, al
  // montar: los canales que el motor crea al cambiar de género (una pista nueva) y la sala del género
  // no estaban, y Batería/Bajo/Melodía no los movían. Cada REBUSCA_S se vuelven a mirar y lo nuevo
  // gana sus fuentes. Con el reloj de AUDIO: parado, no nace nada.
  const REBUSCA_S = 2;
  function rebuscarBuses(montaje) {
    const ahora = Number(montaje.ctx.currentTime) || 0;
    if (montaje.rebuscadoEn !== undefined && ahora - montaje.rebuscadoEn < REBUSCA_S) return;
    montaje.rebuscadoEn = ahora;
    // Solo AÑADE: la radio reasigna los window.* a nodos de sus contextos offline, y quitar lo que ya no
    // está en window soltaría los buses que suenan. Un canal muerto que conserva su fuente no hace nada.
    const conocidos = new Set(montaje.nodos.map(({ param }) => param));
    for (const { nombre, param } of busesDeEnvios()) {
      if (!conocidos.has(param)) montaje.nodos.push(fuentesDelBus(montaje.ctx, nombre, param));
    }
  }

  function montarDesvioEnvios(ctx) {
    if (desvioEnvios && desvioEnvios.ctx === ctx) return;
    desmontarDesvioEnvios();
    if (!ctx || typeof ctx.createConstantSource !== 'function') return;
    const nodos = busesDeEnvios().map(({ nombre, param }) => fuentesDelBus(ctx, nombre, param));
    const color = window.MandoDesvio && window.MandoDesvio.color;
    const gestos = window.MandoDesvio && window.MandoDesvio.gestos;
    desvioEnvios = { ctx, nodos, enviosPropios: montarEnviosPropios(ctx), color: color ? color.montar(ctx) : null, gestos: gestos ? gestos.montar(ctx) : null, bucle: 0 };
  }

  // Arranca el bucle de envíos si hay mando. Sin mando no crea ni nodos ni bucle (§0).
  function asegurarDesvioEnvios(ctx) {
    if (!window.MandoMovil) return;
    // Con la RADIO sonando (13-11), los buses del directo no suenan y el audioCtx global es el offline del render:
    // montar aquí conectaba nodos de dos contextos y lanzaba. De los efectos sobre la radio se encarga
    // mando-efectos-en-la-radio.js, que lee estos mismos desvíos (pedidoEnCanal).
    const donde = typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return;
    montarDesvioEnvios(ctx);
    if (desvioEnvios && !desvioEnvios.bucle && typeof window.MandoMovil.alSiguientePaso === 'function') {
      programarVuelta(desvioEnvios);
    }
  }

  // Solo para las sondas: lo que un canal está aplicando de verdad en cada bus de envío.
  function desvioDeCanalAplicado(clave) {
    const salida = { delay: 0, reverb: 0, instrumentos: 0 };
    if (!desvioEnvios) return salida;
    for (const { nombre, porCanal } of desvioEnvios.nodos) {
      const nodo = porCanal[clave];
      if (!nodo || !nombre) continue;
      // Un grupo de volumen tiene varios canales: se suma lo que aplica en todos. Se lee el
      // objetivo de la rampa (lo que se ha pedido), no el valor a medio camino.
      const valor = Number(nodo.__objetivo !== undefined ? nodo.__objetivo : nodo.offset.value);
      if (Number.isFinite(valor)) salida[nombre] = (salida[nombre] || 0) + valor;
    }
    return salida;
  }
  const desvioEnviosAplicado = () => desvioDeCanalAplicado('envios');
  const desvioAireAplicado = () => desvioDeCanalAplicado('aire');

  // --- LA RESONANCIA (ruleta del mando web, 2026-09-28; rehecha el 13-10) -----------------------
  // Primera versión: un factor ×0,5…×2 sobre la Q de cada voz de sinte AL NACER. No se oía en
  // ningún género: la Q de un lowpass de Web Audio va en dB (0,8 → 1,6 dB es nada), las muestras
  // —piano, guitarras, cuerdas— no tienen ese filtro, y lo que ya sonaba no cambiaba. Ahora:
  //   - SUMA dB sobre los filtros VIVOS del bus de música, del máster y del paso alto: suena en el
  //     acto y en todos los géneros, pero solo con la ruleta Filtro movida (un lowpass abierto no
  //     tiene dónde resonar; un pico fijo a 17 kHz sobre toda la mezcla sería un silbido). Cuánto,
  //     escalado por lo que está cerrado o abierto el filtro: con un toque ya se oye entera.
  //   - y sigue sumando sobre la Q de cada voz de sinte que nace, en dB y no en factor.
  // Hacia abajo, el filtro se redondea (le quita el pico que pone el cerrar).
  const RESONANCIA_BUS_DB_A_TOPE = 12;
  const RESONANCIA_PASO_ALTO_DB_A_TOPE = 8;
  const RESONANCIA_ABAJO_DB = 3;
  const RESONANCIA_VOZ_DB_A_TOPE = 8;
  const FILTRO_QUE_YA_RESUENA = 0.25; // con un cuarto de ruleta de Filtro, la resonancia ya va entera

  function desvioDeLaResonancia(valor, base, ctx, nombreBus) {
    const filtro = desvioDeCanal('filtro');
    const delPasoAlto = nombreBus === 'resonancia:pasoalto';
    const movido = delPasoAlto ? Math.max(0, filtro) : Math.max(0, -filtro);
    const cuanto = Math.min(1, movido / FILTRO_QUE_YA_RESUENA);
    if (cuanto === 0) return 0;
    if (valor < 0) return valor * RESONANCIA_ABAJO_DB * cuanto;
    return valor * (delPasoAlto ? RESONANCIA_PASO_ALTO_DB_A_TOPE : RESONANCIA_BUS_DB_A_TOPE) * cuanto;
  }

  /** dB que la voz de sinte que nace suma a su Q (0 neutro; la voz lo acota a su rango). */
  function resonanciaExtraDb() {
    if (parteElegida() !== 'todo') return 0;
    const valor = desvioDeCanal('resonancia');
    return valor > 0 ? valor * RESONANCIA_VOZ_DB_A_TOPE : valor * RESONANCIA_ABAJO_DB;
  }

  // API que consume continuous-automation.js (y trigger-one-shot.js, la resonancia). Solo
  // existe con el mando encendido.
  function iniciar() {
    window.MandoDesvio = {
      desvioDeMando: desvioDeMando,
      resonanciaExtraDb: resonanciaExtraDb,
      aplicadoEnCanal: desvioDeCanalAplicado, // solo para las sondas
      pedidoEnCanal: desvioDeCanal,           // ruleta + aportes + energía (sondas, y trigger-kick: ¿bombea el mando?)
      enviosPropios: () => (desvioEnvios ? desvioEnvios.enviosPropios.map(({ efecto, envio }) => ({ efecto, ganancia: envio.__objetivo || 0 })) : []), // sondas
      asegurarDesvioEnvios: asegurarDesvioEnvios,
      desmontarDesvioEnvios: desmontarDesvioEnvios,
    };
    window.__desvioEnviosAplicado = desvioEnviosAplicado;
    window.__desvioAireAplicado = desvioAireAplicado;
  }

  // §0 (relajado el 28-09): lo de arriba solo DEFINE. Con ?mando= se publica al cargar; sin él,
  // cuando alguien pulsa «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

/**
 * RAVERO ADAPTATIVO — música que sigue lo que pasa en un juego (SDK de juegos, 2026-09-29/30).
 *
 * El motor compone cada canción en capas (batería, bajo, armonía, melodía) que suenan a la vez y
 * siempre en fase. El juego no corta la música: cambia qué capas suenan y cuánto se abre el filtro
 * (calma lejana y apagada → combate a pleno), dispara efectos que entran a tiempo con el pulso, y al
 * subir de nivel cruza a otra canción en el compás siguiente.
 *
 *   const musica = await RaveroAdaptativo.cargar('musica/1-synthwave/estados.json');
 *   boton.onclick = () => musica.empezar('calma');          // el audio necesita un gesto del jugador
 *   musica.estado('combate');                               // capas y filtro, en el compás siguiente
 *   musica.efecto('eco');                                   // barrido | eco | corte | subida | subidon | impacto, en el pulso siguiente
 *   musica.efecto('impacto', { ya: true });                 // …o ahora mismo (p. ej. justo al entrar una canción)
 *   musica.efecto('sumergido', { ya: true, segundos: 1.5 }); // sumergido | radio | cueva duran lo que se les diga (un compás si no)
 *   const siguiente = await RaveroAdaptativo.cargar(url2, { contexto: musica.contexto });
 *   await RaveroAdaptativo.cruzar(musica, siguiente, 'calma');  // otra canción, sin silencio
 *   musica.pulso();                                         // { compas, tiempo, fase } para dibujar a ritmo
 *   musica.partitura;                                       // qué pista toca en qué paso del bucle (si la hay)
 *   musica.tiempoEnBucle();                                 // { segundos, paso, vuelta } exactos, para mover el juego con la música
 *   musica.inicio;                                          // cuándo arranca el bucle (tras cruzar: el compás en que entra)
 *   musica.fijarCapa('melodia', 0);                         // una capa fija por encima del estado (null la suelta)
 *   musica.tocarNota(64, { cuantizar: true });              // una nota propia, en la semicorchea siguiente (o { en: instante })
 *   musica.tocarGolpe('caja', { velocidad: 0.8 });          // un golpe de batería propio (bombo | caja | charles), ya
 *   musica.latencia;                                        // segundos entre el reloj del audio y lo que se OYE (la calibrada si la hay)
 *   musica.pulso({ oido: true });                           // el pulso de lo que se OYE, descontada la latencia
 *   musica.repetir(1);  musica.repetir(null);               // el compás que suena se repite hasta soltarlo (el reloj lo sigue)
 *
 * estados.json (lo escribe scripts/motor/build-juego.js):
 *   { "tempo": 128, "compasesDelBucle": 16, "capas": { "bateria": "capas/bateria.ogg", … },
 *     "estados": { "calma": { "capas": { "armonia": 0.9 }, "filtro": 650 }, … } }
 * Una capa que un estado no nombra, calla en ese estado. (También vale el formato viejo, sin
 * `capas`/`filtro`: { "calma": { "armonia": 0.9 } }.)
 * `capasDeRespaldo` (opcional) repite las capas en AAC: los iPhone anteriores a iOS 18.4 no
 * descodifican Ogg Vorbis y sin respaldo el juego no pasaba de «Cargando».
 *
 * cargar(url, { contexto, destino, alProgresar(hechas, total), preferirRespaldo }).
 * RaveroAdaptativo.salidaDe(contexto): la salida común (con limitador) por la que conviene sacar
 * cualquier otro sonido del juego, para que la suma no recorte.
 *
 * Sin dependencias ni motor dentro: solo Web Audio. Portarlo a Godot o Unity es cambiar este archivo
 * por un reproductor de capas del motor de juego; las capas y los JSON sirven igual.
 */
(function () {
  'use strict';

  const FUNDIDO_POR_DEFECTO_EN_COMPASES = 1;
  const FILTRO_ABIERTO = 18000;
  const EFECTOS = ['barrido', 'eco', 'corte', 'subida', 'subidon', 'impacto', 'sumergido', 'radio', 'cueva'];

  // UNA SALIDA COMPARTIDA POR CONTEXTO, CON LIMITADOR (2026-09-30, «los botes y golpes podían sonar
  // más altos»): la música ya pica cerca de 0 dB, y subir lo que toca el jugador encima recortaba. Todo
  // lo que suena en un juego (canciones, efectos, instrumento) sale por aquí y el limitador frena la
  // suma antes de la tarjeta. Sin tope de ganancia: solo actúa en los picos que pasarían de −4 dB.
  const salidas = new WeakMap();
  function salidaDe(contexto) {
    if (!salidas.has(contexto)) {
      const limitador = contexto.createDynamicsCompressor();
      // Medido en un render: con −3 dB y 3 ms de ataque los golpes de la batería aún pasaban de 0 dB.
      limitador.threshold.value = -4; limitador.knee.value = 0; limitador.ratio.value = 20;
      limitador.attack.value = 0.001; limitador.release.value = 0.12;
      limitador.connect(contexto.destination);
      salidas.set(contexto, limitador);
    }
    return salidas.get(contexto);
  }

  // LATENCIA CALIBRADA (2026-10-01): lo que tarda en OÍRSE un sonido y en llegar un toque, medido
  // con la pantalla de «toca al ritmo» de los juegos. Muchos móviles (y todos los auriculares
  // Bluetooth) declaran una latencia de salida que no es la real; la medida manda cuando la hay.
  const CLAVE_DE_LA_LATENCIA = 'ravero-juego-latencia-ms';
  function latenciaCalibrada() {
    try { const guardada = localStorage.getItem(CLAVE_DE_LA_LATENCIA); return guardada === null ? null : Number(guardada) / 1000; } catch (_error) { return null; }
  }
  function fijarLatencia(milisegundos) {
    try {
      if (milisegundos === null || milisegundos === undefined) localStorage.removeItem(CLAVE_DE_LA_LATENCIA);
      else localStorage.setItem(CLAVE_DE_LA_LATENCIA, String(Math.round(milisegundos)));
    } catch (_error) { /* sin almacenamiento: la calibración dura hasta cerrar */ }
  }

  function descodificaVorbis() {
    try { return new Audio().canPlayType('audio/ogg; codecs="vorbis"') !== ''; } catch (_error) { return true; }
  }

  async function descargarCapa(contexto, direccion) {
    const respuesta = await fetch(direccion);
    if (!respuesta.ok) throw new Error(`No se pudo leer ${direccion} (${respuesta.status})`);
    const datos = await respuesta.arrayBuffer();
    // Con callbacks además de promesa: los Safari viejos solo tienen la forma de callbacks.
    return new Promise((resolver, rechazar) => {
      const fallo = () => rechazar(new Error(`Este navegador no descodifica ${String(direccion).split('/').pop()}`));
      const promesa = contexto.decodeAudioData(datos, resolver, fallo);
      if (promesa && promesa.catch) promesa.catch(fallo);
    });
  }

  async function cargar(direccionDelManifiesto, opciones = {}) {
    const respuesta = await fetch(direccionDelManifiesto);
    if (!respuesta.ok) throw new Error(`No se pudo leer ${direccionDelManifiesto} (${respuesta.status})`);
    const manifiesto = await respuesta.json();
    const base = new URL(direccionDelManifiesto, window.location.href);
    // La versión del manifiesto (?v=…) se arrastra a sus capas y a su partitura: si el servidor o el
    // navegador guardan audio viejo, nunca se mezcla con una partitura nueva.
    const conVersion = (ruta) => { const direccion = new URL(ruta, base); if (!direccion.search) direccion.search = base.search; return direccion; };
    const contexto = opciones.contexto || new (window.AudioContext || window.webkitAudioContext)();

    const partitura = manifiesto.partitura
      ? await fetch(conVersion(manifiesto.partitura)).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      : null;
    const nombresDeCapas = Object.keys(manifiesto.capas);
    const buffers = {};
    const alProgresar = typeof opciones.alProgresar === 'function' ? opciones.alProgresar : () => {};
    const respaldos = manifiesto.capasDeRespaldo || {};
    const usarRespaldo = opciones.preferirRespaldo || !descodificaVorbis();
    let capasListas = 0;
    alProgresar(0, nombresDeCapas.length);
    await Promise.all(nombresDeCapas.map(async (nombre) => {
      const principal = usarRespaldo && respaldos[nombre] ? respaldos[nombre] : manifiesto.capas[nombre];
      try {
        buffers[nombre] = await descargarCapa(contexto, conVersion(principal));
      } catch (error) {
        // El navegador dijo que sabía Ogg y no supo: la misma capa en AAC, si la hay.
        if (principal === respaldos[nombre] || !respaldos[nombre]) throw error;
        buffers[nombre] = await descargarCapa(contexto, conVersion(respaldos[nombre]));
      }
      capasListas += 1;
      alProgresar(capasListas, nombresDeCapas.length);
    }));

    // capas → mezcla → filtro → corte → salida, y un envío de eco desde la mezcla.
    const salida = contexto.createGain();
    // Subidón e impacto van directos aquí, sin pasar por `salida`: suenan justo en un cruce, cuando
    // la salida de la canción que entra aún está subiendo desde cero.
    const destinoFinal = opciones.destino || salidaDe(contexto);
    salida.connect(destinoFinal);
    const corte = contexto.createGain();
    corte.connect(salida);
    // Dos filtros solo para los efectos de LUGAR (sumergido, radio): van aparte del filtro de los
    // estados para no pelearse con él — un cambio de estado a mitad de un tubo no lo abre.
    const pasoAltoDeLugar = contexto.createBiquadFilter();
    pasoAltoDeLugar.type = 'highpass';
    pasoAltoDeLugar.frequency.value = 10;
    pasoAltoDeLugar.connect(corte);
    const pasoBajoDeLugar = contexto.createBiquadFilter();
    pasoBajoDeLugar.type = 'lowpass';
    pasoBajoDeLugar.frequency.value = FILTRO_ABIERTO;
    pasoBajoDeLugar.connect(pasoAltoDeLugar);
    const filtro = contexto.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = FILTRO_ABIERTO;
    filtro.Q.value = 0.8;
    filtro.connect(pasoBajoDeLugar);
    const mezcla = contexto.createGain();
    // La ganancia de la CANCIÓN (estados.json, la calcula el build): cada género sale del motor a su
    // nivel —de −5 a −21 LUFS— y al cambiar de canción el juego pegaba un salto de hasta 16 dB.
    mezcla.gain.value = Number(manifiesto.ganancia) > 0 ? Number(manifiesto.ganancia) : 1;
    mezcla.connect(filtro);
    const envioDeEco = contexto.createGain();
    envioDeEco.gain.value = 0;
    const eco = contexto.createDelay(2);
    const realimentacion = contexto.createGain();
    realimentacion.gain.value = 0.45;
    mezcla.connect(envioDeEco);
    envioDeEco.connect(eco);
    eco.connect(realimentacion);
    realimentacion.connect(eco);
    eco.connect(salida);

    const segundosPorPulso = 60 / manifiesto.tempo;
    const segundosPorCompas = segundosPorPulso * 4;
    eco.delayTime.value = segundosPorPulso * 0.75;   // eco de corchea con puntillo: el clásico de pista
    const ganancias = {};
    for (const nombre of nombresDeCapas) {
      ganancias[nombre] = contexto.createGain();
      ganancias[nombre].gain.value = 0;
      ganancias[nombre].connect(mezcla);
    }

    // Ruido blanco para los efectos de transición (subidón, impacto): un segundo, en bucle.
    let ruidoBlanco = null;
    function fuenteDeRuido() {
      if (!ruidoBlanco) {
        ruidoBlanco = contexto.createBuffer(1, contexto.sampleRate, contexto.sampleRate);
        const muestras = ruidoBlanco.getChannelData(0);
        for (let i = 0; i < muestras.length; i += 1) muestras[i] = Math.random() * 2 - 1;
      }
      const fuente = contexto.createBufferSource();
      fuente.buffer = ruidoBlanco;
      fuente.loop = true;
      return fuente;
    }

    let fuentes = [];
    let inicioDelBucle = 0;
    let paraEn = null;       // parar() con retardo: hasta ese momento la música sigue sonando y dando su reloj
    const activa = () => fuentes.length > 0 && (paraEn === null || contexto.currentTime < paraEn);
    let estadoActual = null;
    // LA APERTURA DEL JUGADOR (2026-10-21): un factor sobre el corte del filtro del estado (0,5 cierra,
    // 1,4 abre). Lo mueve el juego con la racha: jugar bien se OYE como una subida continua, no a saltos.
    let aperturaDelJugador = 1;
    const corteConApertura = (corte) => Math.min(FILTRO_ABIERTO, Math.max(120, (Number(corte) || FILTRO_ABIERTO) * aperturaDelJugador));
    const capasFijas = {};   // capa → nivel, por encima de lo que diga el estado
    const segundosPorPaso = segundosPorPulso / 4;
    // El bucle dura lo que la capa MÁS CORTA (el AAC puede quedarse una fracción de milisegundo por
    // debajo del compás exacto): todas dan la vuelta en el mismo punto y no se desfasan entre sí.
    const segundosDelBucle = Math.min(manifiesto.compasesDelBucle * segundosPorCompas, ...nombresDeCapas.map((nombre) => buffers[nombre].duration));

    const nivelesDe = (nombreDelEstado) => {
      const estado = manifiesto.estados[nombreDelEstado];
      if (!estado) throw new Error(`Estado desconocido: ${nombreDelEstado} (hay: ${Object.keys(manifiesto.estados).join(', ')})`);
      return estado.capas ? estado : { capas: estado, filtro: FILTRO_ABIERTO };
    };

    // EL COMPÁS QUE SE REPITE (musica.repetir): las capas dan vueltas en un trozo del bucle y el reloj
    // las sigue, así que pulso() y tiempoEnBucle() siguen diciendo lo que de verdad suena.
    let repeticion = null;           // { desde, largo }: segundos de música donde empieza el trozo y lo que dura
    let sueltaPendiente = null;
    const MARGEN_DE_REPETICION = 0.05;   // tan cerca del salto no se sabe si el audio ya lo ha dado
    function segundosDeMusica(retraso = 0) {
      const transcurridos = Math.max(0, contexto.currentTime - retraso - inicioDelBucle);
      if (!repeticion || transcurridos < repeticion.desde) return transcurridos;
      return repeticion.desde + ((transcurridos - repeticion.desde) % repeticion.largo);
    }

    // El siguiente límite de compás (o de pulso) desde ahora: los cambios caen a tiempo.
    function siguienteLimite(segundosPorUnidad) {
      const ahora = contexto.currentTime;
      if (!activa()) return ahora;
      const transcurridas = Math.ceil((ahora - inicioDelBucle) / segundosPorUnidad + 1e-6);
      return inicioDelBucle + transcurridas * segundosPorUnidad;
    }

    // Un fundido que puede llegar a mitad de otro. Antes cancelaba y anclaba en `parametro.value`
    // de AHORA: si había un fundido en curso, la capa volvía de golpe a su valor de antes y saltaba
    // otra vez en `momento` (la familia de los chasquidos del bajo). Ahora lo que haya en curso se
    // sostiene hasta `momento` y desde ahí se tiende al destino, sin necesitar saber de dónde se parte.
    function rampa(parametro, destino, momento, segundos, exponencial) {
      if (typeof parametro.cancelAndHoldAtTime === 'function') parametro.cancelAndHoldAtTime(momento);
      else parametro.cancelScheduledValues(momento);
      // Un cuarto de la duración como constante de tiempo: al acabar el fundido queda un 2 % por recorrer.
      parametro.setTargetAtTime(exponencial ? Math.max(20, destino) : destino, momento, Math.max(0.01, segundos) / 4);
    }

    // Lo que debe sonar una capa: lo que el juego haya fijado o, si no, lo que diga el estado.
    const nivelDeCapa = (nombre, capas) => (nombre in capasFijas ? capasFijas[nombre] : (Number(capas[nombre]) || 0));

    function aplicarEstado(nombreDelEstado, momento, segundosDeFundido) {
      const { capas, filtro: corteDelFiltro } = nivelesDe(nombreDelEstado);
      for (const nombre of nombresDeCapas) {
        rampa(ganancias[nombre].gain, nivelDeCapa(nombre, capas), momento, segundosDeFundido);
      }
      rampa(filtro.frequency, corteConApertura(corteDelFiltro), momento, segundosDeFundido, true);
      estadoActual = nombreDelEstado;
    }

    const musica = {
      manifiesto,
      contexto,
      salida,
      get estadoActual() { return estadoActual; },
      get sonando() { return activa(); },
      get inicio() { return inicioDelBucle; },   // cuándo arranca (o arrancó) el bucle, en tiempo del contexto
      estados: Object.keys(manifiesto.estados),
      efectos: EFECTOS,

      async empezar(estadoInicial, opcionesDeInicio = {}) {
        // Sin esperar al resume: en un móvil la promesa puede quedarse pendiente hasta el siguiente
        // gesto y el juego no arrancaba nunca. Lo programado espera con el reloj parado y no se pierde.
        if (contexto.state !== 'running' && !opcionesDeInicio.sinReanudar) contexto.resume().catch(() => {});
        if (activa()) return;
        paraEn = null;
        salida.connect(destinoFinal);   // por si esta música ya sonó y se paró (al parar suelta su salida)
        estadoActual = null;
        repeticion = null;
        inicioDelBucle = Number.isFinite(opcionesDeInicio.en) ? opcionesDeInicio.en : contexto.currentTime + 0.1;
        fuentes = nombresDeCapas.map((nombre) => {
          const fuente = contexto.createBufferSource();
          fuente.buffer = buffers[nombre];
          fuente.loop = true;
          fuente.loopEnd = segundosDelBucle;
          fuente.connect(ganancias[nombre]);
          fuente.start(inicioDelBucle);
          return fuente;
        });
        aplicarEstado(estadoInicial || musica.estados[0], inicioDelBucle, opcionesDeInicio.fundido ?? 0.5);
      },

      // Cuánto abre el jugador el filtro del estado (0,5 a 1,4). Suave: medio segundo de rampa.
      apertura(valor) {
        const nuevo = Math.max(0.5, Math.min(1.4, Number(valor) || 1));
        if (Math.abs(nuevo - aperturaDelJugador) < 0.01) return;
        aperturaDelJugador = nuevo;
        if (!activa()) return;
        const { filtro: corteDelFiltro } = nivelesDe(estadoActual || musica.estados[0]);
        rampa(filtro.frequency, corteConApertura(corteDelFiltro), contexto.currentTime, 0.5, true);
      },
      estado(nombreDelEstado, opcionesDelCambio = {}) {
        if (!activa() || nombreDelEstado === estadoActual) return;
        const compasesDeFundido = opcionesDelCambio.compases ?? FUNDIDO_POR_DEFECTO_EN_COMPASES;
        aplicarEstado(nombreDelEstado, siguienteLimite(segundosPorCompas), compasesDeFundido * segundosPorCompas);
      },

      // Un efecto que entra en el PULSO siguiente y dura un compás; al acabar, todo vuelve al estado.
      efecto(nombre, opcionesDelEfecto = {}) {
        if (!activa()) return null;
        const momento = opcionesDelEfecto.ya ? contexto.currentTime + 0.01 : siguienteLimite(segundosPorPulso);
        const fin = momento + (Number(opcionesDelEfecto.segundos) > 0 ? Number(opcionesDelEfecto.segundos) : segundosPorCompas);
        // Entra y sale en una décima (o menos, si el efecto es más corto que eso).
        const entrada = Math.min(0.1, (fin - momento) / 3);
        const lugar = (parametro, dentro, fuera) => {
          parametro.cancelScheduledValues(momento);
          parametro.setValueAtTime(parametro.value, momento);
          parametro.exponentialRampToValueAtTime(dentro, momento + entrada);
          parametro.setValueAtTime(dentro, fin - entrada);
          parametro.exponentialRampToValueAtTime(fuera, fin);
        };
        const { capas, filtro: corteDelEstado } = nivelesDe(estadoActual || musica.estados[0]);
        if (nombre === 'barrido') {
          // Cierra hasta el fondo y abre del todo en un compás: el "whoosh" de pista.
          filtro.frequency.cancelScheduledValues(momento);
          filtro.frequency.setValueAtTime(Math.max(200, filtro.frequency.value), momento);
          filtro.frequency.exponentialRampToValueAtTime(250, momento + segundosPorPulso);
          filtro.frequency.exponentialRampToValueAtTime(FILTRO_ABIERTO, fin - segundosPorPulso * 0.5);
          filtro.frequency.exponentialRampToValueAtTime(Math.max(20, corteDelEstado), fin + segundosPorPulso);
        } else if (nombre === 'eco') {
          envioDeEco.gain.cancelScheduledValues(momento);
          envioDeEco.gain.setValueAtTime(0.7, momento);
          envioDeEco.gain.setValueAtTime(0, momento + segundosPorPulso);   // lanza un pulso y deja que se repita
        } else if (nombre === 'corte') {
          // Semicorcheas encendido/apagado durante un compás: la música se entrecorta a tiempo.
          const semicorchea = segundosPorPulso / 4;
          corte.gain.cancelScheduledValues(momento);
          for (let paso = 0; paso < 16; paso += 1) corte.gain.setValueAtTime(paso % 2 === 0 ? 1 : 0.05, momento + paso * semicorchea);
          corte.gain.setValueAtTime(1, fin);
        } else if (nombre === 'subida') {
          // Todas las capas y el filtro abierto durante un compás, y vuelta al estado.
          for (const capa of nombresDeCapas) {
            rampa(ganancias[capa].gain, 1, momento, segundosPorPulso);
            ganancias[capa].gain.setValueAtTime(1, fin - segundosPorPulso * 0.5);
            ganancias[capa].gain.linearRampToValueAtTime(nivelDeCapa(capa, capas), fin + segundosPorPulso);
          }
          rampa(filtro.frequency, FILTRO_ABIERTO, momento, segundosPorPulso, true);
          filtro.frequency.setValueAtTime(FILTRO_ABIERTO, fin - segundosPorPulso * 0.5);
          filtro.frequency.exponentialRampToValueAtTime(Math.max(20, corteDelEstado), fin + segundosPorPulso);
        } else if (nombre === 'sumergido') {
          // Bajo el agua (un tubo, un túnel): solo quedan los graves, con un punto de resonancia.
          lugar(pasoBajoDeLugar.frequency, 420, FILTRO_ABIERTO);
          lugar(pasoBajoDeLugar.Q, 5, 0.7);
        } else if (nombre === 'radio') {
          // Por un altavoz pequeño (el otro lado de un portal): sin graves ni agudos.
          lugar(pasoAltoDeLugar.frequency, 650, 10);
          lugar(pasoBajoDeLugar.frequency, 2600, FILTRO_ABIERTO);
          lugar(pasoBajoDeLugar.Q, 2.5, 0.7);
        } else if (nombre === 'cueva') {
          // Una cueva: el eco queda abierto todo el rato y se va apagando al salir.
          envioDeEco.gain.cancelScheduledValues(momento);
          envioDeEco.gain.setValueAtTime(0.0001, momento);
          envioDeEco.gain.exponentialRampToValueAtTime(0.45, momento + entrada);
          envioDeEco.gain.setValueAtTime(0.45, fin - entrada);
          envioDeEco.gain.exponentialRampToValueAtTime(0.0001, fin);
          envioDeEco.gain.setValueAtTime(0, fin + 0.01);
        } else if (nombre === 'subidon') {
          // El subidón de antes de un cambio: ruido que se abre y crece durante un compás y se corta
          // en seco en el compás siguiente (donde el juego suele poner un impacto).
          const ruido = fuenteDeRuido();
          const paso = contexto.createBiquadFilter();
          paso.type = 'bandpass'; paso.Q.value = 1.2;
          paso.frequency.setValueAtTime(300, momento);
          paso.frequency.exponentialRampToValueAtTime(9000, fin);
          const nivel = contexto.createGain();
          nivel.gain.setValueAtTime(0.0001, momento);
          nivel.gain.exponentialRampToValueAtTime(0.22, fin);
          nivel.gain.setValueAtTime(0.0001, fin + 0.01);
          ruido.connect(paso); paso.connect(nivel); nivel.connect(destinoFinal);
          ruido.start(momento); ruido.stop(fin + 0.05);
        } else if (nombre === 'impacto') {
          // El golpe de entrada: un grave que cae (110 → 36 Hz) y un soplo de ruido que se apaga.
          const grave = contexto.createOscillator();
          grave.type = 'sine';
          grave.frequency.setValueAtTime(110, momento);
          grave.frequency.exponentialRampToValueAtTime(36, momento + 0.45);
          const nivelDelGrave = contexto.createGain();
          nivelDelGrave.gain.setValueAtTime(0.0001, momento);
          nivelDelGrave.gain.exponentialRampToValueAtTime(0.7, momento + 0.012);
          nivelDelGrave.gain.exponentialRampToValueAtTime(0.0001, momento + 0.9);
          grave.connect(nivelDelGrave); nivelDelGrave.connect(destinoFinal);
          grave.start(momento); grave.stop(momento + 1);
          const soplo = fuenteDeRuido();
          const tapa = contexto.createBiquadFilter();
          tapa.type = 'lowpass';
          tapa.frequency.setValueAtTime(7000, momento);
          tapa.frequency.exponentialRampToValueAtTime(400, momento + 1.4);
          const nivelDelSoplo = contexto.createGain();
          nivelDelSoplo.gain.setValueAtTime(0.18, momento);
          nivelDelSoplo.gain.exponentialRampToValueAtTime(0.0001, momento + 1.5);
          soplo.connect(tapa); tapa.connect(nivelDelSoplo); nivelDelSoplo.connect(destinoFinal);
          soplo.start(momento); soplo.stop(momento + 1.6);
        } else {
          throw new Error(`Efecto desconocido: ${nombre} (hay: ${EFECTOS.join(', ')})`);
        }
        return { entra: momento, acaba: fin };
      },

      // Dónde está la música ahora: para dibujar a ritmo (fase 0..1 dentro del pulso). Con { oido: true },
      // dónde está lo que se OYE (descontada la latencia): para juzgar si un toque del jugador cae a tiempo.
      pulso(opcionesDelPulso = {}) {
        if (!activa()) return { compas: 0, tiempo: 0, fase: 0 };
        const pulsos = segundosDeMusica(opcionesDelPulso.oido ? musica.latencia : 0) / segundosPorPulso;
        return { compas: Math.floor(pulsos / 4), tiempo: Math.floor(pulsos) % 4, fase: pulsos % 1 };
      },

      proximoCompas() { return siguienteLimite(segundosPorCompas); },

      partitura,

      // Dónde está la música, al paso (semicorchea): lo que mueve un juego construido desde la partitura.
      tiempoEnBucle() {
        if (!activa()) return { segundos: 0, paso: 0, vuelta: 0, segundosPorPaso, segundosDelBucle };
        const transcurridos = segundosDeMusica();
        const segundos = transcurridos % segundosDelBucle;
        return { segundos, paso: Math.floor(segundos / segundosPorPaso), vuelta: Math.floor(transcurridos / segundosDelBucle), segundosPorPaso, segundosDelBucle };
      },

      // Repite el compás que suena (o `compases` desde él) hasta soltarlo con repetir(null). Al soltar,
      // la canción sigue desde donde estaba y el reloj se atrasa lo repetido: música y reloj no se
      // separan. Devuelve false si ahora no puede (pegado al final del bucle): se vuelve a pedir.
      repetir(compases) {
        if (!activa()) return false;
        const transcurridos = Math.max(0, contexto.currentTime - inicioDelBucle);
        if (!compases) {
          if (!repeticion) return true;
          const dentro = transcurridos - repeticion.desde;
          if (dentro >= 0 && repeticion.largo - (dentro % repeticion.largo) < MARGEN_DE_REPETICION) {
            if (!sueltaPendiente) sueltaPendiente = setTimeout(() => { sueltaPendiente = null; musica.repetir(null); }, MARGEN_DE_REPETICION * 2000);
            return true;
          }
          inicioDelBucle += (dentro > 0 ? Math.floor(dentro / repeticion.largo) : 0) * repeticion.largo;
          repeticion = null;
          for (const fuente of fuentes) { fuente.loopStart = 0; fuente.loopEnd = segundosDelBucle; }
          return true;
        }
        if (repeticion) return true;
        const largo = Math.max(1, Math.round(Number(compases) || 1)) * segundosPorCompas;
        let desde = Math.floor(transcurridos / segundosPorCompas) * segundosPorCompas;
        if (desde + segundosPorCompas - transcurridos < MARGEN_DE_REPETICION) desde += segundosPorCompas;   // al borde: el compás que entra
        const dondeEmpieza = desde % segundosDelBucle;
        // El trozo no puede cruzar el final del bucle ni quedar detrás de por donde va el audio.
        if (dondeEmpieza + largo > segundosDelBucle + 0.01 || (desde > transcurridos && dondeEmpieza < transcurridos % segundosDelBucle)) return false;
        repeticion = { desde, largo };
        for (const fuente of fuentes) { fuente.loopStart = dondeEmpieza; fuente.loopEnd = Math.min(segundosDelBucle, dondeEmpieza + largo); }
        return true;
      },
      get repitiendo() { return Boolean(repeticion); },

      // Lo que suena ahora una capa (0 callada, 1 entera): para que el juego sepa si, p. ej., hay batería.
      nivelDeCapaAhora(nombre) { return ganancias[nombre] ? ganancias[nombre].gain.value : 0; },

      fijarCapa(nombre, nivel) {
        if (nivel === null || nivel === undefined) delete capasFijas[nombre];
        else capasFijas[nombre] = Math.max(0, Number(nivel) || 0);
        if (!activa() || !ganancias[nombre]) return;
        const { capas } = nivelesDe(estadoActual || musica.estados[0]);
        rampa(ganancias[nombre].gain, nivelDeCapa(nombre, capas), contexto.currentTime, 0.08);
      },

      // Una nota PROPIA encima de la canción (el jugador toca): un pluck de sierra y cuadrada que
      // pasa por el mismo filtro que las capas. Con cuantizar entra en la semicorchea siguiente.
      tocarNota(midi, opcionesDeNota = {}) {
        // `en`: un instante exacto (tiempo del contexto), para tocar una frase entera ya programada.
        const momento = Number.isFinite(opcionesDeNota.en) ? Math.max(contexto.currentTime + 0.005, opcionesDeNota.en)
          : opcionesDeNota.cuantizar === false ? contexto.currentTime + 0.005 : siguienteLimite(segundosPorPaso);
        const duracion = Number(opcionesDeNota.duracion) || segundosPorPaso * 2;
        const velocidad = Math.max(0.05, Math.min(1, Number(opcionesDeNota.velocidad) || 0.7));
        const frecuencia = 440 * Math.pow(2, (Number(midi) - 69) / 12);
        const envolvente = contexto.createGain();
        const brillo = contexto.createBiquadFilter();
        brillo.type = 'lowpass';
        brillo.Q.value = 2;
        brillo.frequency.setValueAtTime(frecuencia * 8, momento);
        brillo.frequency.exponentialRampToValueAtTime(Math.max(200, frecuencia * 1.5), momento + duracion);
        envolvente.gain.setValueAtTime(0.0001, momento);
        envolvente.gain.exponentialRampToValueAtTime(0.35 * velocidad, momento + 0.008);
        // `sostenida`: la nota se queda sonando (con una caída lenta) hasta que se suelta; devuelve el
        // instante y `soltar()`. Tope de 3 s por si el dedo nunca vuelve.
        const sostenida = opcionesDeNota.sostenida === true;
        const topeDeSostenido = 3;
        envolvente.gain.exponentialRampToValueAtTime(0.0001, momento + (sostenida ? topeDeSostenido : duracion));
        const osciladores = [];
        for (const [forma, desafinacion] of [['sawtooth', -6], ['square', 6]]) {
          const oscilador = contexto.createOscillator();
          oscilador.type = forma;
          oscilador.frequency.value = frecuencia;
          oscilador.detune.value = desafinacion;
          oscilador.connect(brillo);
          oscilador.start(momento);
          oscilador.stop(momento + (sostenida ? topeDeSostenido : duracion) + 0.05);
          osciladores.push(oscilador);
        }
        brillo.connect(envolvente);
        envolvente.connect(mezcla);
        if (!sostenida) return momento;
        let suelta = false;
        return {
          momento,
          soltar() {
            if (suelta) return;
            suelta = true;
            const ahora = Math.max(contexto.currentTime, momento + segundosPorPaso);   // al menos una semicorchea
            envolvente.gain.cancelScheduledValues(ahora);
            envolvente.gain.setValueAtTime(Math.max(0.0001, envolvente.gain.value), ahora);
            envolvente.gain.exponentialRampToValueAtTime(0.0001, ahora + 0.12);
            for (const oscilador of osciladores) oscilador.stop(ahora + 0.2);
          },
        };
      },

      // Un golpe de batería PROPIO, sintetizado y al instante (el jugador toca la batería). No pasa
      // por el filtro de los estados: en «calma» el charles se quedaría sin brillo. Ni por la salida
      // de la canción, que entra fundiendo: en el primer compás de cada canción el golpe salía mudo.
      tocarGolpe(tipo, opcionesDeGolpe = {}) {
        // `en`: un instante exacto (tiempo del contexto), para golpes programados (los de la racha, un fill).
        const momento = Number.isFinite(opcionesDeGolpe.en) ? Math.max(contexto.currentTime + 0.002, opcionesDeGolpe.en) : contexto.currentTime + 0.002;
        const velocidad = Math.max(0.05, Math.min(1, Number(opcionesDeGolpe.velocidad) || 0.8));
        const nivel = contexto.createGain();
        nivel.connect(destinoFinal);
        if (tipo === 'bombo') {
          const tono = contexto.createOscillator();
          tono.type = 'sine';
          tono.frequency.setValueAtTime(155, momento);
          tono.frequency.exponentialRampToValueAtTime(42, momento + 0.13);
          nivel.gain.setValueAtTime(0.0001, momento);
          nivel.gain.exponentialRampToValueAtTime(0.95 * velocidad, momento + 0.004);
          nivel.gain.exponentialRampToValueAtTime(0.0001, momento + 0.38);
          tono.connect(nivel); tono.start(momento); tono.stop(momento + 0.4);
        } else if (tipo === 'caja') {
          const ruido = fuenteDeRuido();
          const banda = contexto.createBiquadFilter();
          banda.type = 'bandpass'; banda.frequency.value = 1900; banda.Q.value = 0.7;
          const cuerpo = contexto.createOscillator();
          cuerpo.type = 'triangle'; cuerpo.frequency.setValueAtTime(200, momento); cuerpo.frequency.exponentialRampToValueAtTime(150, momento + 0.08);
          const nivelDelCuerpo = contexto.createGain();
          nivelDelCuerpo.gain.setValueAtTime(0.45 * velocidad, momento);
          nivelDelCuerpo.gain.exponentialRampToValueAtTime(0.0001, momento + 0.1);
          nivel.gain.setValueAtTime(0.6 * velocidad, momento);
          nivel.gain.exponentialRampToValueAtTime(0.0001, momento + 0.2);
          ruido.connect(banda); banda.connect(nivel);
          cuerpo.connect(nivelDelCuerpo); nivelDelCuerpo.connect(destinoFinal);
          ruido.start(momento); ruido.stop(momento + 0.22); cuerpo.start(momento); cuerpo.stop(momento + 0.12);
        } else if (tipo === 'charles') {
          const ruido = fuenteDeRuido();
          const agudos = contexto.createBiquadFilter();
          agudos.type = 'highpass'; agudos.frequency.value = 7200;
          nivel.gain.setValueAtTime(0.35 * velocidad, momento);
          nivel.gain.exponentialRampToValueAtTime(0.0001, momento + 0.06);
          ruido.connect(agudos); agudos.connect(nivel);
          ruido.start(momento); ruido.stop(momento + 0.08);
        } else throw new Error(`Golpe desconocido: ${tipo} (hay: bombo, caja, charles)`);
        return momento;
      },

      // Lo que tarda en OÍRSE lo que el reloj del audio dice que suena (salida del sistema): un
      // juego que juzga «a tiempo» debe restarlo, o en un móvil con Bluetooth todo llega tarde.
      get latencia() {
        const calibrada = latenciaCalibrada();
        return calibrada !== null ? calibrada : (Number(contexto.baseLatency) || 0) + (Number(contexto.outputLatency) || 0);
      },

      volumen(nivel, segundos = 0.05) {
        rampa(salida.gain, Math.max(0, nivel), contexto.currentTime, segundos);
      },

      // Suelta todas las capas fijadas: vuelve a mandar el estado.
      soltarCapas() {
        for (const nombre of Object.keys(capasFijas)) musica.fijarCapa(nombre, null);
      },

      parar(enSegundos = 0) {
        paraEn = contexto.currentTime + Math.max(0, enSegundos) + 0.05;
        for (const fuente of fuentes) fuente.stop(paraEn);
        // Al callar suelta su salida: en un juego sin fin pasan muchas canciones y, conectadas al
        // destino, sus nodos (filtro, eco realimentado, ganancias) se quedaban vivos para siempre.
        const fuentesQueParan = fuentes;
        if (fuentes[0]) fuentes[0].onended = () => { if (fuentes === fuentesQueParan) { try { salida.disconnect(); } catch (_error) { /* ya suelta */ } } };
      },
    };
    return musica;
  }

  // Otra canción sin silencio: la nueva arranca en el compás siguiente de la actual y se funden
  // durante un compás. Las dos deben compartir contexto (cargar(url, { contexto: actual.contexto })).
  async function cruzar(actual, siguiente, estadoInicial) {
    const momento = actual.sonando ? actual.proximoCompas() : siguiente.contexto.currentTime + 0.1;
    const segundos = actual.sonando ? (60 / actual.manifiesto.tempo) * 4 : 0.5;
    siguiente.salida.gain.cancelScheduledValues(0);
    siguiente.salida.gain.value = 0;
    await siguiente.empezar(estadoInicial || actual.estadoActual || siguiente.estados[0], { en: momento, fundido: 0.01, sinReanudar: true });
    siguiente.salida.gain.setValueAtTime(0, momento);
    siguiente.salida.gain.linearRampToValueAtTime(1, momento + segundos);
    if (actual.sonando) {
      actual.salida.gain.setValueAtTime(actual.salida.gain.value, momento);
      actual.salida.gain.linearRampToValueAtTime(0, momento + segundos);
      actual.parar(momento + segundos - actual.contexto.currentTime);
    }
    return siguiente;
  }

  window.RaveroAdaptativo = Object.freeze({ cargar, cruzar, salidaDe, latenciaCalibrada, fijarLatencia });
})();

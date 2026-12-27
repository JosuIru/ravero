/**
 * MANDO MÓVIL — LAS FORMAS DE TU VOZ (2026-10-01)
 * =================================================
 * Dos maneras de tocar la voz grabada (mando-voz.js) que no caben en «cambiarle la velocidad»:
 *
 *   · ESTIRAR: que dure otra cosa SIN cambiar de tono, para que una frase ocupe justo sus tiempos
 *     del compás. Se trocea en ventanas solapadas y se vuelven a pegar más juntas o más separadas;
 *     cada ventana se busca un poco alrededor de su sitio para que encaje con la anterior (si no,
 *     las ondas se pisan y suena a lata). Es una cuenta, sin nodos: entra un canal, sale otro.
 *
 *   · ROBOT: un vocoder de canales. La voz no se oye: sus BANDAS mandan sobre las mismas bandas
 *     de unos dientes de sierra afinados a las notas que se le digan. Lo que suena es el acorde,
 *     «pronunciado» por la voz. Las eses (lo que la sierra no tiene) pasan un poco tal cual, para
 *     que se entienda. Todo con nodos nativos, montados para ESE golpe y soltados al acabar.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; encendido, no hay un solo nodo hasta que suena un robot.
 */
(function () {
  'use strict';
  // Un WaveShaper por voz que Chrome suelta al desconectarlo (src/core/audio-pool.js, 02-10).
  const shaperDeVoz = (contexto) => (window._audioPool && window._audioPool.shaperDeVoz ? window._audioPool.shaperDeVoz(contexto) : contexto.createWaveShaper());

  // --- ESTIRAR ------------------------------------------------------------------------
  const VENTANA_S = 0.04;
  const SALTOS_POR_VENTANA = 4;     // cada ventana se solapa con las tres siguientes
  const BUSQUEDA_S = 0.006;         // cuánto se mueve una ventana para encajar con la anterior
  const SALTO_DE_LA_CUENTA = 2;     // la búsqueda mira una muestra de cada dos: basta y cuesta la cuarta parte

  /**
   * `origen` (Float32Array a `frecuencia`) con otra duración: `proporcion` = nueva / original.
   * El tono no cambia. Devuelve un Float32Array nuevo.
   */
  function estirar(origen, proporcion, frecuencia) {
    const ventana = Math.round(VENTANA_S * frecuencia);
    const salto = Math.round(ventana / SALTOS_POR_VENTANA);
    const busqueda = Math.round(BUSQUEDA_S * frecuencia);
    const largoNuevo = Math.round(origen.length * proporcion);
    if (origen.length <= ventana * 2 || !(proporcion > 0)) return origen.slice();
    const destino = new Float32Array(largoNuevo + ventana);
    const peso = new Float32Array(largoNuevo + ventana);
    const campana = new Float32Array(ventana);
    for (let i = 0; i < ventana; i += 1) campana[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (ventana - 1));
    const ultimaLectura = origen.length - ventana;
    let lecturaAnterior = 0;
    for (let escritura = 0; escritura < largoNuevo; escritura += salto) {
      const ideal = Math.min(ultimaLectura, Math.round(escritura / proporcion));
      let lectura = ideal;
      // Lo que seguiría de forma natural a la ventana anterior: la nueva se parece a eso.
      const continuacion = lecturaAnterior + salto;
      if (escritura > 0 && continuacion <= ultimaLectura) {
        let mejorParecido = -Infinity;
        for (let desvio = -busqueda; desvio <= busqueda; desvio += SALTO_DE_LA_CUENTA) {
          const candidata = ideal + desvio;
          if (candidata < 0 || candidata > ultimaLectura) continue;
          let parecido = 0;
          for (let i = 0; i < ventana; i += SALTO_DE_LA_CUENTA) parecido += origen[candidata + i] * origen[continuacion + i];
          if (parecido > mejorParecido) {
            mejorParecido = parecido;
            lectura = candidata;
          }
        }
      }
      for (let i = 0; i < ventana; i += 1) {
        destino[escritura + i] += origen[lectura + i] * campana[i];
        peso[escritura + i] += campana[i];
      }
      lecturaAnterior = lectura;
    }
    for (let i = 0; i < largoNuevo; i += 1) if (peso[i] > 0.001) destino[i] /= peso[i];
    return destino.subarray(0, largoNuevo);
  }

  // EN UN HILO APARTE (revisión del 01-10): estirar una voz de 6 s son decenas de millones de
  // productos; en el hilo principal, justo al tocar el pad, podía dar un tirón al audio. El hilo
  // se monta la primera vez que hace falta, con el código de `estirar` tal cual.
  let hiloDeEstirar = null;
  let siguientePedido = 0;
  const pedidosDeEstirado = new Map(); // id → { resolver, rechazar }
  function estirarAparte(origen, proporcion, frecuencia) {
    try {
      return pedirAlHilo(origen, proporcion, frecuencia);
    } catch (e) {
      return Promise.reject(e); // el hilo no se pudo crear: quien llama lo sabrá por la promesa, no por una excepción a medio golpe
    }
  }
  function pedirAlHilo(origen, proporcion, frecuencia) {
    if (!hiloDeEstirar) {
      const fuente = 'const VENTANA_S=' + VENTANA_S + ',SALTOS_POR_VENTANA=' + SALTOS_POR_VENTANA + ',BUSQUEDA_S=' + BUSQUEDA_S + ',SALTO_DE_LA_CUENTA=' + SALTO_DE_LA_CUENTA + ';' + estirar.toString()
        + ';onmessage=(e)=>{const r=estirar(e.data.origen,e.data.proporcion,e.data.frecuencia).slice();postMessage({id:e.data.id,resultado:r},[r.buffer]);};';
      hiloDeEstirar = new Worker(URL.createObjectURL(new Blob([fuente], { type: 'text/javascript' })));
      hiloDeEstirar.onmessage = (evento) => {
        const pedido = pedidosDeEstirado.get(evento.data.id);
        pedidosDeEstirado.delete(evento.data.id);
        if (pedido) pedido.resolver(evento.data.resultado);
      };
      hiloDeEstirar.onerror = (evento) => {
        for (const pedido of pedidosDeEstirado.values()) pedido.rechazar(new Error(evento.message || 'el hilo de estirar ha fallado'));
        pedidosDeEstirado.clear();
        if (hiloDeEstirar) hiloDeEstirar.terminate();
        hiloDeEstirar = null; // el siguiente pedido monta uno nuevo (antes se le seguía hablando a uno muerto, para siempre)
      };
    }
    return new Promise((resolver, rechazar) => {
      siguientePedido += 1;
      pedidosDeEstirado.set(siguientePedido, { resolver: resolver, rechazar: rechazar });
      hiloDeEstirar.postMessage({ id: siguientePedido, origen: origen.slice(), proporcion: proporcion, frecuencia: frecuencia });
    });
  }

  // --- IGUALAR ------------------------------------------------------------------------
  /**
   * Cuánto hay que multiplicar `sonido` para que su nivel medio (el RMS de los tramos donde suena
   * algo, no el de los silencios) sea `objetivo`. Acotado: ni más de `maximo` ni menos de su inversa.
   * Lo usa el plato en automático (mando-plato.js): todo lo que se rasca, igual de alto.
   */
  function igualado(sonido, objetivo, maximo) {
    if (!sonido || !sonido.length) return 1;
    const tramo = 1024;
    const energias = [];
    for (let desde = 0; desde < sonido.length; desde += tramo) {
      const hasta = Math.min(sonido.length, desde + tramo);
      let suma = 0;
      for (let i = desde; i < hasta; i += 1) suma += sonido[i] * sonido[i];
      energias.push(suma / (hasta - desde));
    }
    const maxima = energias.reduce((mayor, energia) => Math.max(mayor, energia), 0);
    if (!(maxima > 0)) return 1;
    const conSonido = energias.filter((energia) => energia >= maxima * 0.001); // hasta 30 dB por debajo del tramo más fuerte
    const rms = Math.sqrt(conSonido.reduce((suma, energia) => suma + energia, 0) / conSonido.length);
    return Math.max(1 / maximo, Math.min(maximo, objetivo / rms));
  }

  // --- EL DISCO DEL PLATO ---------------------------------------------------------------
  /** `origen` (a `desde` Hz) llevado a `hasta` Hz, por interpolación lineal. */
  function aOtraFrecuencia(origen, desde, hasta) {
    const proporcion = desde / hasta;
    const largo = Math.floor(origen.length / proporcion);
    const sonido = new Float32Array(largo);
    for (let i = 0; i < largo; i += 1) {
      const exacta = i * proporcion;
      const indice = Math.floor(exacta);
      const siguiente = Math.min(origen.length - 1, indice + 1);
      sonido[i] = origen[indice] + (origen[siguiente] - origen[indice]) * (exacta - indice);
    }
    return sonido;
  }

  /**
   * Un disco para el plato (mando-plato.js) con `sonido` (muestras a la frecuencia del contexto) a
   * `inicioS` del principio: el «aaah» de dj-scratch.js si no se da otro. Tiene las VUELTAS ENTERAS
   * que el sonido necesite (30-09, «las voces largas no suenan enteras»): el «aaah» una, una voz
   * larga hasta cuatro. Rascando se recorre como un surco de verdad —cada vuelta del dedo, una
   * vuelta de sonido— y pasada la última se vuelve a la primera. Lleva su ruido de superficie.
   */
  let superficieGuardada = null; // { llave, vuelta }: el ruido de una vuelta, hecho una vez
  function discoCon(ctx, sonidoDado, medidas) {
    const azar = () => (window.AzarDeAudio && typeof window.AzarDeAudio.tirar === 'function' ? window.AzarDeAudio.tirar() : 0.5);
    const segundosDelSonido = sonidoDado ? medidas.inicioS + sonidoDado.length / ctx.sampleRate : 0;
    const vueltasDelDisco = Math.max(1, Math.ceil(segundosDelSonido / medidas.segundosPorVuelta - 1e-6));
    const largo = Math.round(vueltasDelDisco * medidas.segundosPorVuelta * ctx.sampleRate);
    const disco = new Float32Array(largo);
    // El ruido de superficie se hace para UNA vuelta y se repite en cada una, como el de un disco de
    // verdad (02-10): para una grabación de 5 min eran 14 millones de tiradas de azar seguidas en el
    // hilo principal, un tirón que le costaba notas a la canción.
    const muestrasPorVuelta = Math.round(medidas.segundosPorVuelta * ctx.sampleRate);
    const llave = ctx.sampleRate + '|' + muestrasPorVuelta + '|' + medidas.superficie;
    if (!superficieGuardada || superficieGuardada.llave !== llave) {
      const vuelta = new Float32Array(muestrasPorVuelta);
      let superficie = 0;
      for (let i = 0; i < muestrasPorVuelta; i += 1) {
        superficie = superficie * 0.86 + (azar() * 2 - 1) * 0.14;
        vuelta[i] = superficie * medidas.superficie;
      }
      superficieGuardada = { llave: llave, vuelta: vuelta };
    }
    for (let desde = 0; desde < largo; desde += muestrasPorVuelta) disco.set(superficieGuardada.vuelta.subarray(0, Math.min(muestrasPorVuelta, largo - desde)), desde);
    const vinilo = !sonidoDado && window.ensureDjScratch && typeof window.ensureDjScratch.vinilo === 'function'
      ? window.ensureDjScratch.vinilo(ctx)
      : null;
    const inicio = Math.round(medidas.inicioS * ctx.sampleRate);
    let finDelSonido = inicio / largo;
    const sonido = sonidoDado || (vinilo ? vinilo.getChannelData(0) : null);
    if (sonido) {
      const cabe = Math.min(sonido.length, largo - inicio);
      for (let i = 0; i < cabe; i += 1) disco[inicio + i] += sonido[i];
      finDelSonido = (inicio + cabe) / largo;
    }
    return { datos: disco, inicioDelSonido: inicio / largo, finDelSonido: finDelSonido, vueltas: vueltasDelDisco, igualado: sonidoDado ? igualado(sonidoDado, medidas.nivelMedio, medidas.igualadoMaximo) : 1 };
  }

  // --- ROBOT --------------------------------------------------------------------------
  const BANDAS = 16;
  const DESAFINADO_DE_LAS_SIERRAS = [-7, 7]; // cents: las dos sierras de cada nota
  const SUELO_DEL_SOPLO_HZ = 2600;
  const NIVEL_DEL_SOPLO = 0.2;
  const BANDA_MAS_GRAVE_HZ = 160;
  const BANDA_MAS_AGUDA_HZ = 6200;   // la voz llega a 16 kHz: por encima de 8 kHz no hay nada
  const ANCHO_DE_BANDA_Q = 6;
  const CORTE_DE_LA_ENVOLVENTE_HZ = 35; // lo rápido que la boca abre y cierra cada banda
  const GANANCIA_DE_LA_ENVOLVENTE = 22; // de «cuánta voz hay en la banda» a «cuánta sierra pasa» (medido: ver la prueba)
  const NIVEL_DE_CADA_SIERRA = 0.3;
  const CORTE_DE_LAS_ESES_HZ = 3800;
  const NIVEL_DE_LAS_ESES = 0.12;
  const COLA_DEL_ROBOT_S = 0.25;        // lo que tarda en soltarse tras acabar la voz
  const CAMBIO_DE_ACORDE_S = 0.03;

  let soploGuardado = null; // { frecuencia, buffer }: un segundo de ruido blanco, hecho una vez
  function ruidoDelSoplo(ctx) {
    if (!soploGuardado || soploGuardado.frecuencia !== ctx.sampleRate) {
      const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate), ctx.sampleRate);
      const canal = buffer.getChannelData(0);
      for (let i = 0; i < canal.length; i += 1) canal[i] = Math.random() * 2 - 1;
      soploGuardado = { frecuencia: ctx.sampleRate, buffer: buffer };
    }
    return soploGuardado.buffer;
  }

  let curvaDelValorAbsoluto = null;
  function valorAbsoluto() {
    if (!curvaDelValorAbsoluto) {
      curvaDelValorAbsoluto = new Float32Array(1025);
      for (let i = 0; i < curvaDelValorAbsoluto.length; i += 1) curvaDelValorAbsoluto[i] = Math.abs(i / 512 - 1);
    }
    return curvaDelValorAbsoluto;
  }

  /**
   * Monta el robot de UN golpe. Devuelve el nodo donde entra la voz (o null si este navegador no
   * puede): lo que sale —el acorde `notas` (MIDI) hablado por la voz— va a `salida`.
   * Los osciladores viven de `desde` a `hasta` (reloj de audio) y al acabar se suelta todo.
   */
  function montarRobot(ctx, salida, notas, desde, hasta) {
    if (!notas || !notas.length) return null;
    const nodos = [];
    const crear = (nodo) => {
      nodos.push(nodo);
      return nodo;
    };
    try {
      const entrada = crear(ctx.createGain());
      const sierras = crear(ctx.createGain());
      const mezcla = crear(ctx.createGain());
      mezcla.connect(salida);
      // Cada nota, DOS sierras un pelo desafinadas (01-10, «mejora esos efectos»): una sola por nota
      // sonaba a órgano de juguete; dos que baten dan el coro grueso de un vocoder de verdad.
      const osciladores = [];
      for (const nota of notas) {
        for (const desafinado of DESAFINADO_DE_LAS_SIERRAS) {
          const oscilador = crear(ctx.createOscillator());
          oscilador.type = 'sawtooth';
          oscilador.frequency.value = 440 * Math.pow(2, (nota - 69) / 12);
          oscilador.detune.value = desafinado;
          const nivel = crear(ctx.createGain());
          nivel.gain.value = NIVEL_DE_CADA_SIERRA / Math.sqrt(notas.length * DESAFINADO_DE_LAS_SIERRAS.length);
          oscilador.connect(nivel);
          nivel.connect(sierras);
          osciladores.push(oscilador);
        }
      }
      // EL SOPLO: ruido en los agudos, sumado a las sierras. Las consonantes (s, f, t, ch) no tienen
      // tono: con solo sierras, el robot las «cantaba» o se las comía. Con ruido que modular, las
      // bandas altas las pronuncian, y ya no hace falta colar tanta voz original para entenderlo.
      const soplo = crear(ctx.createBufferSource());
      soplo.buffer = ruidoDelSoplo(ctx);
      soplo.loop = true;
      const altoDelSoplo = crear(ctx.createBiquadFilter());
      altoDelSoplo.type = 'highpass';
      altoDelSoplo.frequency.value = SUELO_DEL_SOPLO_HZ;
      const nivelDelSoplo = crear(ctx.createGain());
      nivelDelSoplo.gain.value = NIVEL_DEL_SOPLO;
      soplo.connect(altoDelSoplo);
      altoDelSoplo.connect(nivelDelSoplo);
      nivelDelSoplo.connect(sierras);
      const razon = Math.pow(BANDA_MAS_AGUDA_HZ / BANDA_MAS_GRAVE_HZ, 1 / (BANDAS - 1));
      for (let banda = 0; banda < BANDAS; banda += 1) {
        const centro = BANDA_MAS_GRAVE_HZ * Math.pow(razon, banda);
        const bandaDeLaVoz = crear(ctx.createBiquadFilter());
        bandaDeLaVoz.type = 'bandpass';
        bandaDeLaVoz.frequency.value = centro;
        bandaDeLaVoz.Q.value = ANCHO_DE_BANDA_Q;
        const rectificador = crear(shaperDeVoz(ctx));
        rectificador.curve = valorAbsoluto();
        const envolvente = crear(ctx.createBiquadFilter());
        envolvente.type = 'lowpass';
        envolvente.frequency.value = CORTE_DE_LA_ENVOLVENTE_HZ;
        const cuanto = crear(ctx.createGain());
        cuanto.gain.value = GANANCIA_DE_LA_ENVOLVENTE;
        const bandaDeLaSierra = crear(ctx.createBiquadFilter());
        bandaDeLaSierra.type = 'bandpass';
        bandaDeLaSierra.frequency.value = centro;
        bandaDeLaSierra.Q.value = ANCHO_DE_BANDA_Q;
        const puerta = crear(ctx.createGain());
        puerta.gain.value = 0; // cerrada: solo la abre la envolvente de la voz
        entrada.connect(bandaDeLaVoz);
        bandaDeLaVoz.connect(rectificador);
        rectificador.connect(envolvente);
        envolvente.connect(cuanto);
        cuanto.connect(puerta.gain);
        sierras.connect(bandaDeLaSierra);
        bandaDeLaSierra.connect(puerta);
        puerta.connect(mezcla);
      }
      const eses = crear(ctx.createBiquadFilter());
      eses.type = 'highpass';
      eses.frequency.value = CORTE_DE_LAS_ESES_HZ;
      const nivelDeLasEses = crear(ctx.createGain());
      nivelDeLasEses.gain.value = NIVEL_DE_LAS_ESES;
      entrada.connect(eses);
      eses.connect(nivelDeLasEses);
      nivelDeLasEses.connect(mezcla);
      const fin = hasta + COLA_DEL_ROBOT_S;
      osciladores.forEach((oscilador, indice) => {
        if (indice === 0) {
          oscilador.onended = () => {
            for (const nodo of nodos) {
              try {
                nodo.disconnect();
              } catch (e) {
                window.RedDeFallos?.avisar(e, 'soltar el robot de la voz del mando');
              }
            }
          };
        }
        oscilador.start(desde);
        oscilador.stop(fin);
      });
      soplo.start(desde);
      soplo.stop(fin);
      let terminaEn = fin;
      const robot = {
        entrada: entrada,
        parar: (cuando) => {
          terminaEn = Math.min(terminaEn, cuando);
          osciladores.forEach((oscilador) => oscilador.stop(cuando));
          soplo.stop(cuando);
        },
        // EL MISMO ROBOT PARA EL GOLPE SIGUIENTE (02-10, auditoría): en un redoble se montaba un vocoder
        // entero (~120 nodos) en cada golpe. Si este aún suena hacia la misma salida, se reafina y se
        // alarga; si ya acabó (o va a otra salida), null: hay que montar otro.
        seguir: (otraSalida, notasNuevas, desdeNuevo, hastaNuevo) => {
          if (otraSalida !== salida || ctx.currentTime >= terminaEn - 0.02) return null;
          robot.afinar(notasNuevas, desdeNuevo);
          terminaEn = hastaNuevo + COLA_DEL_ROBOT_S;
          osciladores.forEach((oscilador) => oscilador.stop(terminaEn));
          soplo.stop(terminaEn);
          return robot;
        },
        // Otro acorde sin desmontar nada (las pistas largas lo siguen mientras suenan); si trae menos notas, las de arriba doblan la raíz.
        afinar: (otras, cuando) => osciladores.forEach((oscilador, indice) => {
          const cual = Math.floor(indice / DESAFINADO_DE_LAS_SIERRAS.length);
          const nota = cual < otras.length ? otras[cual] : otras[0] + 12;
          oscilador.frequency.setTargetAtTime(440 * Math.pow(2, (nota - 69) / 12), cuando, CAMBIO_DE_ACORDE_S);
        }),
      };
      return robot;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'montar el robot de la voz del mando');
      return null;
    }
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente) return;
    puente.vozFormas = { estirar: estirar, montarRobot: montarRobot, igualado: igualado, discoCon: discoCon, aOtraFrecuencia: aOtraFrecuencia };
    if ('Worker' in window && 'Blob' in window) puente.vozFormas.estirarAparte = estirarAparte; // sin hilos, mando-voz.js estira en el acto
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

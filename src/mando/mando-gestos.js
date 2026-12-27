/**
 * MANDO MÓVIL — RUIDO, FRENO Y TIRO DE ECO: los gestos de mesa de DJ (2026-10-13)
 * ================================================================================
 * Tres ruletas que faltaban frente a los Beat FX / Color FX de una mesa:
 *   · RUIDO → el soplido que sube (el subidón antes del drop) · ← el viento grave que baja, con
 *     rachas a tempo. Suena ENCIMA de la mezcla: se oye en cualquier género, también en los acústicos
 *     y los ambientales, donde el picado o el jet apenas tienen de qué tirar.
 *   · FRENO → frena la mezcla como un vinilo al que se le corta el motor (tono y velocidad bajan, y
 *     se apaga) · ← rebobina (la música hacia atrás). Al soltar vuelve la música EN VIVO, de golpe, en el
 *     siguiente UNO del compás (hasta entonces sigue como la dejó el dedo).
 *   · TIRO DE ECO → al empujarla captura el SIGUIENTE pulso de la rejilla, y cuando entra su primera
 *     repetición corta la música y lo deja repitiéndose hasta apagarse (la salida en eco de un DJ) · ← el eco dub: el pulso capturado repite ENCIMA de la
 *     música, más oscuro en cada vuelta.
 *
 * CÓMO, sin recablear nada (la misma doctrina que mando-color.js): las cadenas TOMAN de `masterBus` y
 * DEVUELVEN a la entrada de `masterHighpassNode`; el freno y el tiro necesitan QUITAR la música seca,
 * y lo hacen con una ganancia negativa del mismo `masterBus` en el mismo sitio. El color (jet, lo-fi)
 * también resta seco: aquí manda el gesto, y el color lee `MandoDesvio.secoDeLosGestos` para restar
 * solo lo que quede (si los dos restaran entero, la música volvería en contrafase).
 *
 * ANCHURA (13-10) → abre el estéreo más allá de la mezcla · ← lo cierra hasta mono: cerrar en el build y
 *   abrir de golpe en el drop. Medio/lado: el LADO, (izq − der)/2, se suma a la izquierda y se resta a la
 *   derecha con un factor; a −1 ambos canales quedan en el medio (mono). El lado pasa antes por un paso
 *   alto: los graves no se tocan nunca (el bombo y el bajo, que ya van al centro, no se ensanchan ni se
 *   emborronan). No resta seco: solo suma un lado que también viene de `masterBus`, así que se escala por
 *   lo que los otros gestos dejan de música (si el freno o el tiro la quitan, el lado no debe volver).
 *
 * Vive colgado de `MandoDesvio.gestos` (sin global nuevo): mando-desvio.js lo monta, le pasa los
 * valores en su bucle y lo desmonta. Las tomas solo se conectan mientras una ruleta pide algo.
 */
(function () {
  'use strict';

  // RUIDO. Ruido blanco estéreo en bucle (dos segundos: sin patrón audible) por un pasabanda.
  const RUIDO_SEGUNDOS = 2;
  const SUBIDON_DESDE_HZ = 300;
  const SUBIDON_HASTA_HZ = 9000;
  const SUBIDON_Q = 0.9;
  const SUBIDON_NIVEL = 0.3;
  const VIENTO_DESDE_HZ = 2500;
  const VIENTO_HASTA_HZ = 180;
  const VIENTO_Q = 2.5;
  const VIENTO_NIVEL = 0.5;
  const VIENTO_COMPASES_POR_RACHA = 2;
  const VIENTO_RACHA = 0.35;          // cuánto se mueve el centro con cada racha (fracción)

  // FRENO. Un retardo que CRECE baja el tono: si crece a r segundos por segundo, la música suena a
  // velocidad 1 − r. A r = 1 se para (y la salida sería una muestra congelada: continua, por eso se
  // apaga antes); por encima de 1 va hacia atrás. 20 s de retardo bastan (un frenazo dura uno o dos
  // compases; rebobinar a 2× agota el retardo en ~7 s) y el búfer cuesta ~8 MB: 180 s serían 70.
  const FRENO_RETARDO_MAXIMO_S = 20;
  const REBOBINADO_MINIMO = 0.5;      // un toque a la izquierda ya rebobina a media velocidad
  const REBOBINADO_A_TOPE = 2;
  const FRENO_ANTICIPO_S = 0.1;
  const FRENO_AGUDO_HZ = 18000;
  const FRENO_AGUDO_MINIMO_HZ = 150;  // la cinta que se para se apaga por arriba
  const REBOBINADO_AGUDO_HZ = 7000;
  const REBOBINADO_NIVEL = 0.8;

  // TIRO DE ECO. El pulso se captura al cruzar el umbral y se rearma al volver cerca del centro.
  const TIRO_UMBRAL = 0.15;
  const TIRO_REALIMENTACION_FUERA = [0.45, 0.8];  // derecha: de un toque a tope
  const TIRO_REALIMENTACION_DUB = [0.6, 0.88];    // izquierda: más largo, y oscureciendo
  const TIRO_REALIMENTACION_SUELTO = 0.45;        // al soltar, la cola se apaga sola
  const TIRO_DUB_AGUDO_HZ = [4000, 1200];
  const TIRO_CORTE_POR_VALOR = 1.5;               // a dos tercios de ruleta la música ya está fuera
  const TIRO_FIGURA_DUB = 0.75;                   // corchea con puntillo: el eco dub cojea

  // ANCHURA. A tope a la derecha el lado se duplica (+6 dB): ancho sin que la mezcla se desarme.
  const ANCHURA_GRAVES_HZ = 150;
  const ANCHURA_A_TOPE = 1;

  const RAMPA_S = 0.03;
  const QUIETO_ANTES_DE_SOLTAR_MS = 6000;         // la cola del tiro tiene que poder apagarse

  function llevar(parametro, objetivo, ctx) {
    if (!parametro) return;
    if (parametro.__objetivo !== undefined && Math.abs(parametro.__objetivo - objetivo) < 1e-5) return;
    parametro.__objetivo = objetivo;
    parametro.setTargetAtTime(objetivo, Number(ctx.currentTime) || 0, RAMPA_S);
  }

  function segundosPorPulso() {
    const bpm = Number(window.MandoMovil && typeof window.MandoMovil.bpm === 'function' ? window.MandoMovil.bpm() : window.state?.bpm) || 120;
    return 60 / Math.max(40, Math.min(240, bpm));
  }

  function bufferDeRuido(ctx) {
    const largo = Math.floor((Number(ctx.sampleRate) || 48000) * RUIDO_SEGUNDOS);
    const buffer = ctx.createBuffer(2, largo, ctx.sampleRate);
    const azar = window.AzarDeAudio && typeof window.AzarDeAudio.tirar === 'function' ? () => window.AzarDeAudio.tirar() : Math.random;
    for (let canal = 0; canal < 2; canal += 1) {
      const datos = buffer.getChannelData(canal);
      for (let indice = 0; indice < largo; indice += 1) datos[indice] = azar() * 2 - 1;
    }
    return buffer;
  }

  function montar(ctx) {
    const toma = window.masterBus;
    const vuelta = window.masterHighpassNode;
    const necesarias = ['createBiquadFilter', 'createDelay', 'createBufferSource', 'createOscillator', 'createBuffer'];
    if (!toma || !vuelta || necesarias.some((nombre) => typeof ctx[nombre] !== 'function')) return null;
    const nodos = [];
    const crear = (nodo) => { nodos.push(nodo); return nodo; };
    const ganancia = (valor) => { const nodo = crear(ctx.createGain()); nodo.gain.value = valor; return nodo; };
    const filtro = (tipo, hz, q) => { const nodo = crear(ctx.createBiquadFilter()); nodo.type = tipo; nodo.frequency.value = hz; nodo.Q.value = q; return nodo; };

    const secoRestado = ganancia(0);

    // RUIDO: la fuente suena siempre que esté montado; lo que se conecta y desconecta es su salida.
    const fuenteRuido = crear(ctx.createBufferSource());
    fuenteRuido.buffer = bufferDeRuido(ctx);
    fuenteRuido.loop = true;
    const bandaRuido = filtro('bandpass', SUBIDON_DESDE_HZ, SUBIDON_Q);
    const salidaRuido = ganancia(0);
    fuenteRuido.connect(bandaRuido);
    bandaRuido.connect(salidaRuido);
    const osciladorRachas = crear(ctx.createOscillator());
    const hondoRachas = ganancia(0);
    osciladorRachas.connect(hondoRachas);
    hondoRachas.connect(bandaRuido.frequency);
    fuenteRuido.start();
    osciladorRachas.start();

    // FRENO: retardo que crece → agudos que se cierran → limpieza de continua → salida.
    const entradaFreno = ganancia(1);
    const retardoFreno = crear(ctx.createDelay(FRENO_RETARDO_MAXIMO_S + 1));
    retardoFreno.delayTime.value = 0;
    const agudoFreno = filtro('lowpass', FRENO_AGUDO_HZ, 0);
    const continuaFreno = filtro('highpass', 25, 0.7);
    const salidaFreno = ganancia(0);
    entradaFreno.connect(retardoFreno);
    retardoFreno.connect(agudoFreno);
    agudoFreno.connect(continuaFreno);
    continuaFreno.connect(salidaFreno);

    // TIRO: una puerta deja pasar un pulso a un eco realimentado (el ciclo lleva DelayNode: permitido).
    const puertaTiro = ganancia(0);
    const retardoTiro = crear(ctx.createDelay(4));
    const agudoTiro = filtro('lowpass', 20000, 0);
    const realimentacionTiro = ganancia(TIRO_REALIMENTACION_SUELTO);
    const salidaTiro = ganancia(1);
    puertaTiro.connect(retardoTiro);
    retardoTiro.connect(agudoTiro);
    agudoTiro.connect(realimentacionTiro);
    realimentacionTiro.connect(retardoTiro);
    agudoTiro.connect(salidaTiro);

    // ANCHURA: el lado (izq·½ − der·½) sin graves, por su factor, a la izquierda tal cual y a la derecha
    // invertido. Necesita separar canales: un contexto sin divisor se queda sin anchura, nada más.
    let anchura = null;
    if (typeof ctx.createChannelSplitter === 'function' && typeof ctx.createChannelMerger === 'function') {
      const divisor = crear(ctx.createChannelSplitter(2));
      const mitadIzquierda = ganancia(0.5);
      const mitadDerecha = ganancia(-0.5);
      const lado = ganancia(1);
      const ladoSinGraves = filtro('highpass', ANCHURA_GRAVES_HZ, 0.7);
      const factor = ganancia(0);
      const ladoInvertido = ganancia(-1);
      const juntar = crear(ctx.createChannelMerger(2));
      divisor.connect(mitadIzquierda, 0);
      divisor.connect(mitadDerecha, 1);
      mitadIzquierda.connect(lado);
      mitadDerecha.connect(lado);
      lado.connect(ladoSinGraves);
      ladoSinGraves.connect(factor);
      factor.connect(juntar, 0, 0);
      factor.connect(ladoInvertido);
      ladoInvertido.connect(juntar, 0, 1);
      anchura = { divisor, factor, juntar };
    }

    const montaje = {
      ctx, toma, vuelta, nodos, secoRestado, tomado: false, quietoDesde: 0, tiroCortaDesde: 0, anchura,
      fuenteRuido, bandaRuido, salidaRuido, osciladorRachas, hondoRachas,
      entradaFreno, retardoFreno, agudoFreno, salidaFreno, freno: null,
      puertaTiro, retardoTiro, agudoTiro, realimentacionTiro, salidaTiro, tiroCapturado: false,
    };
    return {
      animar: (valores) => animar(montaje, valores),
      desmontar: () => desmontar(montaje),
      estado: () => ({ anchura: montaje.anchura ? montaje.anchura.factor.gain.__objetivo || 0 : null, tomado: montaje.tomado, seco: -(montaje.secoRestado.gain.__objetivo || 0), frenando: !!montaje.freno, tiroCapturado: montaje.tiroCapturado }), // sondas
    };
  }

  function tomar(montaje, conectar) {
    if (montaje.tomado === conectar) return;
    montaje.tomado = conectar;
    const conexiones = [[montaje.toma, montaje.entradaFreno], [montaje.toma, montaje.puertaTiro], [montaje.toma, montaje.secoRestado], [montaje.salidaRuido, montaje.vuelta]];
    // Las salidas también (2026-12-10): colgadas de la vuelta con los gestos sin usar, Chrome recorría sus nodos.
    conexiones.push([montaje.secoRestado, montaje.vuelta], [montaje.salidaFreno, montaje.vuelta], [montaje.salidaTiro, montaje.vuelta]);
    if (montaje.anchura) conexiones.push([montaje.toma, montaje.anchura.divisor], [montaje.anchura.juntar, montaje.vuelta]);
    for (const [origen, destino] of conexiones) {
      try {
        if (conectar) origen.connect(destino);
        else origen.disconnect(destino);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'conectar los gestos del mando al máster');
      }
    }
  }

  function animarRuido(montaje, valor) {
    const { ctx } = montaje;
    const subida = Math.max(0, valor);
    const viento = Math.max(0, -valor);
    // En octavas, como se oye: el centro de la banda viaja de un extremo al otro con la ruleta.
    const centro = subida > 0
      ? SUBIDON_DESDE_HZ * Math.pow(SUBIDON_HASTA_HZ / SUBIDON_DESDE_HZ, subida)
      : VIENTO_DESDE_HZ * Math.pow(VIENTO_HASTA_HZ / VIENTO_DESDE_HZ, viento);
    llevar(montaje.bandaRuido.frequency, centro, ctx);
    llevar(montaje.bandaRuido.Q, viento > 0 ? VIENTO_Q : SUBIDON_Q, ctx);
    llevar(montaje.hondoRachas.gain, viento > 0 ? centro * VIENTO_RACHA : 0, ctx);
    llevar(montaje.osciladorRachas.frequency, 1 / (segundosPorPulso() * 4 * VIENTO_COMPASES_POR_RACHA), ctx);
    // El subidón crece en nivel a la vez que sube (no entra de golpe arriba); el viento, en cuanto se pide.
    llevar(montaje.salidaRuido.gain, subida > 0 ? SUBIDON_NIVEL * Math.pow(subida, 1.5) : VIENTO_NIVEL * Math.sqrt(viento), ctx);
  }

  // A TEMPO (13-10): el seco no cambia «ahora» sino en un punto de la rejilla —el tiro corta tras el
  // pulso capturado, el freno devuelve la música en el uno—, así que se programa con su hora.
  const CORTE_A_TEMPO_S = 0.004;
  function fijarSeco(montaje, valor, cuando) {
    const parametro = montaje.secoRestado.gain;
    if (parametro.__objetivo !== undefined && Math.abs(parametro.__objetivo - valor) < 1e-5) return;
    parametro.__objetivo = valor;
    const ahora = Number(montaje.ctx.currentTime) || 0;
    try {
      // Lo que hubiera programado para más tarde (un corte que ya no toca) se cancela, sin escalón.
      if (typeof parametro.cancelAndHoldAtTime === 'function') parametro.cancelAndHoldAtTime(ahora);
      else parametro.cancelScheduledValues(ahora);
      parametro.setTargetAtTime(valor, Math.max(ahora, cuando), cuando > ahora ? CORTE_A_TEMPO_S : RAMPA_S);
    } catch (e) { window.RedDeFallos?.avisar(e, 'restar el seco de los gestos del mando'); }
  }

  const rejilla = () => (window.MandoDesvio && window.MandoDesvio.ritmo) || null;

  /** El freno: { toma, desde } — cuánta música seca se lleva (0..1) y desde cuándo. `queda`: lo que no corta el tiro. */
  function animarFreno(montaje, valorPedido, queda) {
    const { ctx, retardoFreno } = montaje;
    const ahora = Number(ctx.currentTime) || 0;
    const parametro = retardoFreno.delayTime;
    let valor = valorPedido;
    if (valor === 0) {
      if (!montaje.freno) return { toma: 0, desde: ahora };
      // Suelta: la música en vivo vuelve en el siguiente UNO (sin música sonando, ya). Hasta entonces
      // el freno sigue como lo dejó el dedo: frenado a tope es silencio, y la música entra en el uno.
      if (montaje.freno.vuelta === undefined) {
        const uno = rejilla() && typeof rejilla().siguienteUno === 'function' ? rejilla().siguienteUno(ahora) : null;
        montaje.freno.vuelta = Number.isFinite(uno) ? uno : ahora;
      }
      if (ahora < montaje.freno.vuelta - FRENO_ANTICIPO_S) {
        valor = montaje.freno.ultimo;
      } else {
        const vuelta = montaje.freno.vuelta;
        montaje.freno = null;
        const salida = montaje.salidaFreno.gain;
        salida.__objetivo = 0;
        try {
          salida.cancelScheduledValues(ahora);
          salida.setTargetAtTime(0, Math.max(ahora, vuelta), CORTE_A_TEMPO_S);
          parametro.cancelScheduledValues(ahora);
          parametro.setValueAtTime(0, Math.max(ahora, vuelta) + RAMPA_S * 2);
        } catch (e) { window.RedDeFallos?.avisar(e, 'soltar el freno del mando'); }
        return { toma: 0, desde: vuelta };
      }
    } else if (montaje.freno) {
      montaje.freno.vuelta = undefined; // lo volvió a coger antes del uno: sigue frenando
    }
    // Lo que crece el retardo por segundo: < 1 frena, > 1 va hacia atrás.
    const crecimiento = valor > 0 ? valor : 1 + REBOBINADO_MINIMO + (REBOBINADO_A_TOPE - REBOBINADO_MINIMO) * -valor;
    if (!montaje.freno) {
      try {
        parametro.cancelScheduledValues(ahora);
        parametro.setValueAtTime(0, ahora);
      } catch (e) { window.RedDeFallos?.avisar(e, 'empezar el freno del mando'); }
      montaje.freno = { desde: 0, hasta: 0, inicio: ahora };
    }
    const tramo = montaje.freno;
    const avance = Math.min(1, Math.max(0, (ahora - tramo.inicio) / FRENO_ANTICIPO_S));
    const actual = tramo.desde + (tramo.hasta - tramo.desde) * avance;
    const siguiente = Math.min(FRENO_RETARDO_MAXIMO_S, actual + crecimiento * FRENO_ANTICIPO_S);
    try {
      if (typeof parametro.cancelAndHoldAtTime === 'function') parametro.cancelAndHoldAtTime(ahora);
      else { parametro.cancelScheduledValues(ahora); parametro.setValueAtTime(actual, ahora); }
      parametro.linearRampToValueAtTime(siguiente, ahora + FRENO_ANTICIPO_S);
    } catch (e) { window.RedDeFallos?.avisar(e, 'programar el freno del mando'); }
    Object.assign(tramo, { desde: actual, hasta: siguiente, inicio: ahora, ultimo: valor });
    const agotado = siguiente >= FRENO_RETARDO_MAXIMO_S;
    // Frenando, la cinta se apaga y se oscurece a la vez; rebobinando, un poco apagada y sin graves de más.
    const nivel = agotado ? 0 : (valor > 0 ? Math.sqrt(1 - valor) : REBOBINADO_NIVEL);
    const agudo = valor > 0 ? Math.max(FRENO_AGUDO_MINIMO_HZ, FRENO_AGUDO_HZ * Math.pow(1 - valor, 2)) : REBOBINADO_AGUDO_HZ;
    llevar(montaje.salidaFreno.gain, nivel * queda, ctx);
    llevar(montaje.agudoFreno.frequency, agudo, ctx);
    return { toma: 1, desde: ahora };
  }

  /** El tiro: { corte, desde } — cuánta música seca se lleva y desde cuándo. Captura desde el siguiente PULSO. */
  function animarTiro(montaje, valor) {
    const { ctx } = montaje;
    const ahora = Number(ctx.currentTime) || 0;
    const cuanto = Math.abs(valor);
    const dub = valor < 0;
    if (cuanto < TIRO_UMBRAL / 2) { montaje.tiroCapturado = false; montaje.tiroCortaDesde = 0; } // rearmado
    if (cuanto >= TIRO_UMBRAL && !montaje.tiroCapturado) {
      montaje.tiroCapturado = true;
      // El pulso que se guarda empieza en la rejilla: así el bucle repite un pulso entero, cuadrado.
      const pulso = rejilla() && typeof rejilla().siguientePulso === 'function' ? rejilla().siguientePulso(ahora) : null;
      const inicio = Number.isFinite(pulso) ? pulso : ahora;
      const periodo = segundosPorPulso() * (dub ? TIRO_FIGURA_DUB : 1);
      const puerta = montaje.puertaTiro.gain;
      try {
        montaje.retardoTiro.delayTime.cancelScheduledValues(ahora);
        montaje.retardoTiro.delayTime.setValueAtTime(periodo, ahora);
        // Abierta exactamente un periodo: el bucle guarda un pulso entero, sin solaparse consigo mismo.
        puerta.cancelScheduledValues(ahora);
        puerta.setValueAtTime(0, inicio);
        puerta.linearRampToValueAtTime(1, inicio + 0.005);
        puerta.setValueAtTime(1, inicio + periodo - 0.005);
        puerta.linearRampToValueAtTime(0, inicio + periodo);
      } catch (e) { window.RedDeFallos?.avisar(e, 'capturar el pulso del tiro de eco'); }
      // La música sigue sonando el pulso capturado y se va justo cuando entra su primera repetición.
      montaje.tiroCortaDesde = inicio + periodo;
    }
    const [suave, fuerte] = dub ? TIRO_REALIMENTACION_DUB : TIRO_REALIMENTACION_FUERA;
    llevar(montaje.realimentacionTiro.gain, cuanto > 0 ? suave + (fuerte - suave) * cuanto : TIRO_REALIMENTACION_SUELTO, ctx);
    llevar(montaje.agudoTiro.frequency, dub ? TIRO_DUB_AGUDO_HZ[0] * Math.pow(TIRO_DUB_AGUDO_HZ[1] / TIRO_DUB_AGUDO_HZ[0], cuanto) : 20000, ctx);
    // A la derecha la música se va (queda el eco); a la izquierda el eco suena encima.
    const corte = dub || !montaje.tiroCapturado ? 0 : Math.min(1, cuanto * TIRO_CORTE_POR_VALOR);
    return { corte, desde: Math.max(ahora, montaje.tiroCortaDesde || 0) };
  }

  /** La anchura: el factor del lado, por la música que queda (y a la hora en que la quitan el freno o el tiro). */
  function animarAnchura(montaje, valor, queda, cuando) {
    if (!montaje.anchura) return;
    const objetivo = Math.max(-1, Math.min(1, valor)) * (valor > 0 ? ANCHURA_A_TOPE : 1) * queda;
    const parametro = montaje.anchura.factor.gain;
    const ahora = Number(montaje.ctx.currentTime) || 0;
    if (cuando <= ahora + RAMPA_S) { llevar(parametro, objetivo, montaje.ctx); return; }
    if (parametro.__objetivo !== undefined && Math.abs(parametro.__objetivo - objetivo) < 1e-5) return;
    parametro.__objetivo = objetivo;
    try {
      if (typeof parametro.cancelAndHoldAtTime === 'function') parametro.cancelAndHoldAtTime(ahora);
      else parametro.cancelScheduledValues(ahora);
      parametro.setTargetAtTime(objetivo, cuando, CORTE_A_TEMPO_S);
    } catch (e) { window.RedDeFallos?.avisar(e, 'programar la anchura del mando'); }
  }

  function animar(montaje, valores) {
    const ruido = Number(valores.ruido) || 0;
    const freno = Number(valores.freno) || 0;
    const tiro = Number(valores.tiro) || 0;
    const anchura = Number(valores.anchura) || 0;
    const ocupado = ruido !== 0 || freno !== 0 || tiro !== 0 || anchura !== 0 || !!montaje.freno;
    if (!ocupado) {
      if (!montaje.quietoDesde) montaje.quietoDesde = Date.now();
      else if (montaje.tomado && Date.now() - montaje.quietoDesde > QUIETO_ANTES_DE_SOLTAR_MS) tomar(montaje, false);
    } else {
      montaje.quietoDesde = 0;
      tomar(montaje, true);
    }
    animarRuido(montaje, ruido);
    const delTiro = animarTiro(montaje, tiro);
    // Con el tiro cortando, el freno tampoco suena: de música queda lo que no se lleva el tiro.
    const delFreno = animarFreno(montaje, freno, 1 - delTiro.corte);
    const seco = Math.max(delFreno.toma, delTiro.corte);
    const cuando = Math.max(delFreno.desde, delTiro.desde);
    fijarSeco(montaje, -seco, cuando);
    animarAnchura(montaje, anchura, 1 - seco, cuando);
    // El color se aparta según lo que el gesto se lleva YA: un corte programado para el pulso siguiente
    // todavía no cuenta (si se apartara antes, el jet se callaría un pulso antes de tiempo).
    if (window.MandoDesvio && cuando <= (Number(montaje.ctx.currentTime) || 0) + RAMPA_S) window.MandoDesvio.secoDeLosGestos = seco;
  }

  function desmontar(montaje) {
    tomar(montaje, false);
    if (window.MandoDesvio) window.MandoDesvio.secoDeLosGestos = 0;
    for (const nodo of montaje.nodos) {
      try {
        if (typeof nodo.stop === 'function') nodo.stop(); // la fuente de ruido y el oscilador de las rachas
        nodo.disconnect();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'desmontar los gestos del mando');
      }
    }
  }

  function colgar() {
    if (window.MandoDesvio) window.MandoDesvio.gestos = { montar: montar };
  }

  // Mismo encendido que mando-desvio.js (§0), cargado DESPUÉS: su oyente salta después.
  if (new URLSearchParams(location.search).get('mando')) {
    colgar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', colgar, { once: true });
  }
})();

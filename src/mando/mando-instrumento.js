/**
 * MANDO MÓVIL — el instrumento del mando (Fase 4 del PLAN-MANDO-MOVIL, 2026-09-27)
 * ==================================================================================
 * Dos cosas, y SOLO con ?mando=: la TXALAPARTA (los golpes del móvil suenan como
 * percusión, en la semicorchea en que se tocaron) y el TEMPO SUGERIDO (una sugerencia que el motor
 * acepta solo dentro del rango del género — el accesor único, rangoTempoDelGenero).
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende
 * (con ?mando= al cargar, o al pulsar el botón «Mando»), este archivo no hace NADA. Ni
 * global, ni cola, ni bucle: solo un oyente inerte del evento de encendido del puente.
 *
 * El puente (mando-puente.js) deja los golpes en window.MandoMovil.golpes y la
 * sugerencia de tempo en window.MandoMovil.tempoSugerido; aquí se leen y se traducen.
 * El mando no decide música: la txalaparta es tocar en directo y el tempo es un desvío
 * acotado que el motor SUMA a lo que ya había decidido (nunca lo sustituye).
 */
(function () {
  'use strict';


  // Txalaparta vasca: madera golpeada, dos tablas (grave/aguda). Ver fichas-de-instrumento.js.
  // Las notas son las NATURALES de sus tablas en el banco: cada una suena a su tono, sin estirar.
  const TXALAPARTA_GRAVE = 36;
  const TXALAPARTA_AGUDO = 43;
  // Cuatro tablas en el mando web (29-09), de la grave a la aguda; desde el 12-24 cada una con sus propias tomas,
  // hechas con lo medido en una txalaparta de verdad (scripts/build/generar-txalaparta.py).
  const TABLAS_TXALAPARTA = [TXALAPARTA_GRAVE, 38, 41, TXALAPARTA_AGUDO];
  const DESVIO_TEMPO_MAX = 6;      // BPM: una sugerencia EMPUJA el tempo, no lo salta
  const SUELO_DE_AGENDA = 0.005;   // s por delante de currentTime, como la preescucha

  function mando() {
    return window.MandoMovil;
  }

  // --- TEMPO SUGERIDO (Fase 4) ------------------------------------------------------
  // Devuelve un DELTA en BPM (neutro 0) que run-bar.js SUMA a su objetivo y luego acota al
  // rango del género — el mismo sitio donde el motor ya acota su propio tempo. Fuera del
  // rango del género/modo se IGNORA: el móvil sugiere, el motor decide. El rango se lee con
  // el accesor único (rangoTempoDelGenero), que ya resuelve géneros virtuales, el
  // tempoPropio de la cara y el rango de órbita.
  function desvioDeTempo() {
    const m = mando();
    if (!m) return 0;
    const sugerido = m.tempoSugerido;
    if (typeof sugerido !== 'number' || !Number.isFinite(sugerido)) return 0;
    const genero = (typeof state !== 'undefined' && state && state.autoComposerGenre) || 'mixed';
    const rango = (typeof window.rangoTempoDelGenero === 'function')
      ? window.rangoTempoDelGenero(genero)
      : null;
    if (!rango || !Number.isFinite(rango.min) || !Number.isFinite(rango.max)) return 0;
    if (sugerido < rango.min || sugerido > rango.max) return 0; // fuera de rango: se ignora
    const bpm = (typeof state !== 'undefined' && state && Number(state.bpm)) || 120;
    return Math.max(-DESVIO_TEMPO_MAX, Math.min(DESVIO_TEMPO_MAX, sugerido - bpm));
  }

  // --- LA REJILLA DEL MOTOR (txalaparta y piano) -------------------------------------
  // Cuantización SIN inventar un reloj: el scheduler deja state.nextNoteTime = tiempo de audio
  // del PRÓXIMO 16avo que va a programar y state.step = su índice. Ese 16avo ya va por delante
  // del audio (la ventana de programación, 0,14-0,24 s): hasta el 29-09 el golpe se colocaba ahí
  // o después, y sumado a la red llegaba medio segundo tarde («la txalaparta no funciona bien»).
  // Ahora la rejilla se cuenta también HACIA ATRÁS desde ese ancla, y el golpe cae en el primer
  // punto que todavía se puede tocar: como mucho, un punto de rejilla de espera.
  // CON LA RADIO (13-11): suena su reproductor, con otro reloj de audio, y su rejilla empieza en el compás del trozo
  // que suena (MandoMovil.dondeSuena, mando-puente.js). El secuenciador del directo ahí no cuenta.
  function laRadio() {
    const puente = window.MandoMovil;
    const donde = puente && typeof puente.dondeSuena === 'function' ? puente.dondeSuena() : null;
    return donde && donde.enRadio ? donde : null;
  }

  function ahoraEnAudio() {
    const radio = laRadio();
    if (radio) return Number(radio.ctx.currentTime) || 0;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? Number(audioCtx.currentTime) || 0 : 0;
  }

  /** La duración de un 16avo de lo que suena: el de la radio o el del directo. */
  function duracionDelPasoQueSuena() {
    const radio = laRadio();
    if (radio) return radio.rejilla ? radio.rejilla.paso : 0;
    return (typeof window.stepDuration === 'function') ? Number(window.stepDuration()) : 0;
  }

  /** El primer punto de la rejilla (cada `pasosPorPunto` 16avos) que aún se puede tocar. */
  function siguientePuntoDeRejilla(pasosPorPunto) {
    const radio = laRadio();
    if (radio) {
      if (!radio.rejilla) return ahoraEnAudio() + SUELO_DE_AGENDA;   // aún sin trozo: suena ya
      const { ancla, paso } = radio.rejilla;
      const tramo = paso * pasosPorPunto;
      return ancla + Math.ceil((ahoraEnAudio() + SUELO_DE_AGENDA - ancla) / tramo) * tramo;
    }
    const st = (typeof state !== 'undefined') ? state : null;
    if (!st || !Number.isFinite(Number(st.nextNoteTime))) return null;
    const paso = (typeof window.stepDuration === 'function') ? Number(window.stepDuration()) : 0;
    if (!Number.isFinite(paso) || paso <= 0) return null;
    const minimo = ahoraEnAudio() + SUELO_DE_AGENDA;
    if (st.playing === false) return minimo; // sin música no hay rejilla: suena ya
    const ancla = Number(st.nextNoteTime);
    // Rejilla más fina que la semicorchea (las sonajas del pandero, 10-11): el ancla cae en un paso entero, así que
    // los puntos son el ancla más múltiplos de esa fracción de paso.
    if (pasosPorPunto < 1) return ancla + Math.ceil((minimo - ancla) / (paso * pasosPorPunto)) * paso * pasosPorPunto;
    let pasos = Math.ceil((minimo - ancla) / paso); // negativo si el ancla va por delante
    const resto = (((Math.round(Number(st.step) || 0) + pasos) % pasosPorPunto) + pasosPorPunto) % pasosPorPunto;
    if (resto) pasos += pasosPorPunto - resto;
    return ancla + pasos * paso;
  }

  /** El punto de la rejilla (cada `pasosPorPunto` 16avos) más CERCANO a `momento`, pasado o no. */
  function puntoDeRejillaCercano(momento, pasosPorPunto) {
    const radio = laRadio();
    if (radio) {
      if (!radio.rejilla) return null;
      const tramo = radio.rejilla.paso * pasosPorPunto;
      return radio.rejilla.ancla + Math.round((momento - radio.rejilla.ancla) / tramo) * tramo;
    }
    const st = (typeof state !== 'undefined') ? state : null;
    if (!st || !Number.isFinite(Number(st.nextNoteTime))) return null;
    const paso = (typeof window.stepDuration === 'function') ? Number(window.stepDuration()) : 0;
    if (!Number.isFinite(paso) || paso <= 0) return null;
    const ancla = Number(st.nextNoteTime);
    const pasoDelAncla = Math.round(Number(st.step) || 0);
    const indice = pasoDelAncla + (momento - ancla) / paso;
    const indiceRedondo = Math.round(indice / pasosPorPunto) * pasosPorPunto;
    return ancla + (indiceRedondo - pasoDelAncla) * paso;
  }

  // --- TXALAPARTA (Fase 4) ----------------------------------------------------------
  // A LA SEMICORCHEA QUE SE TOCÓ (29-09, segunda vuelta de «la txalaparta no funciona bien»).
  // Antes el golpe esperaba a la SIGUIENTE corchea desde que llegaba: tocando justo en el pulso,
  // la red lo traía 60-150 ms tarde y caía una corchea entera después, siempre a destiempo. Ahora:
  //   1. se calcula CUÁNDO se tocó: la llegada menos el retraso de la red. El móvil mide la ida con
  //      sus ecos (`retraso`); lo que un golpe tarde DE MÁS que los otros (el jitter) se ve aquí,
  //      comparando su hora en el móvil (`t`) con su llegada frente a la del golpe más rápido;
  //   2. se busca la semicorchea más cercana a ese momento;
  //   3. si todavía no ha sonado, cae ahí, exacta. Si ya pasó, a la semicorchea SIGUIENTE: siempre
  //      en la rejilla (30-09, «lo aplica justo en el momento que pulso»: el «suena YA si acaba de
  //      pasar» de antes era, con 60-100 ms de red, casi todos los golpes; medido, 27 de 60 en
  //      rejilla). Knob: window.MANDO_TOLERANCIA_TARDE_S (0,1 = lo de antes).
  const PASOS_DE_LA_TXALAPARTA = 1;          // semicorchea: la txalaparta de verdad es rápida
  const RETRASO_DE_RED_MAXIMO_S = 0.25;      // el que diga el móvil, acotado
  const RETRASO_TOTAL_MAXIMO_S = 0.35;       // más que esto ya no es «descontar», es adivinar
  const TOLERANCIA_TARDE_S = 0;              // «acaba de pasar» y suena ya: apagado (ver arriba)
  const TRANSITOS_RECORDADOS_S = 20;         // la ventana del golpe más rápido
  const VARIACION_DE_FUERZA = 0.1;           // ±5 %: dos golpes nunca son iguales
  const transitos = [];                      // { llegada, transito } de los últimos golpes

  /**
   * Cuánto hace que se tocó el golpe, en segundos. `transito` = llegada (ms de aquí) − hora del
   * móvil: no vale nada suelto (los relojes no se conocen), pero la DIFERENCIA con el más rápido
   * reciente es lo que este golpe se ha retrasado de más por el camino.
   */
  function haceCuantoSeToco(golpe, llegada) {
    let segundos = Number.isFinite(golpe.retraso)
      ? Math.max(0, Math.min(RETRASO_DE_RED_MAXIMO_S, golpe.retraso / 1000))
      : 0;
    if (Number.isFinite(golpe.t)) {
      while (transitos.length && llegada - transitos[0].llegada > TRANSITOS_RECORDADOS_S) transitos.shift();
      const transito = llegada * 1000 - golpe.t;
      const masRapido = transitos.reduce((minimo, anotado) => Math.min(minimo, anotado.transito), transito);
      const deMas = (transito - masRapido) / 1000;
      // Un salto enorme es otro reloj (el móvil se durmió, recargó la página): se empieza de cero.
      if (deMas > RETRASO_TOTAL_MAXIMO_S) transitos.length = 0;
      else segundos += deMas;
      transitos.push({ llegada: llegada, transito: transito });
    }
    return Math.min(RETRASO_TOTAL_MAXIMO_S, segundos);
  }

  /**
   * El momento (reloj de audio) en que suena un toque del móvil —golpe de txalaparta o pad—;
   * null si no hay rejilla ni forma de saberlo. `pasosPorPunto` afina la rejilla (0,5 = fusas); sin él, semicorcheas.
   */
  function momentoDelToque(golpe, pasosPorPunto) {
    const pasosDeLaRejilla = Number(pasosPorPunto) > 0 ? Number(pasosPorPunto) : PASOS_DE_LA_TXALAPARTA;
    const minimo = ahoraEnAudio() + SUELO_DE_AGENDA;
    const st = (typeof state !== 'undefined') ? state : null;
    const radio = laRadio();
    if (radio && !radio.rejilla) return minimo; // la radio aún sin trozo: suena ya
    if (!radio && st && st.playing === false) return minimo; // sin música no hay rejilla: suena ya
    const llegada = Number.isFinite(golpe.llegada) ? golpe.llegada : ahoraEnAudio();
    const tocado = llegada - haceCuantoSeToco(golpe, llegada);
    const apuntado = puntoDeRejillaCercano(tocado, pasosDeLaRejilla);
    if (apuntado == null) return null;
    if (apuntado >= minimo) return apuntado;
    const paso = duracionDelPasoQueSuena() * Math.min(1, pasosDeLaRejilla);
    const tolerancia = Number(window.MANDO_TOLERANCIA_TARDE_S) >= 0 ? Number(window.MANDO_TOLERANCIA_TARDE_S) : TOLERANCIA_TARDE_S;
    if (tolerancia > 0 && minimo - apuntado <= Math.min(tolerancia, paso * 0.75)) return minimo;
    return siguientePuntoDeRejilla(pasosDeLaRejilla);
  }

  function notaDeLaTabla(golpe) {
    if (Number.isInteger(golpe.tabla) && golpe.tabla >= 0 && golpe.tabla < TABLAS_TXALAPARTA.length) {
      return TABLAS_TXALAPARTA[golpe.tabla];
    }
    return golpe.mano === 'der' ? TXALAPARTA_AGUDO : TXALAPARTA_GRAVE;
  }

  // --- EL REFUERZO DE LA TXALAPARTA (29-09, «en hardtechno no funciona») ----------------
  // La txalaparta suena SIEMPRE por el motor (su banco, su pista, su mezcla por estilo: es la que
  // encaja en las canciones; probar a sustituirla por una voz propia seca «encajaba mucho peor»).
  // Pero el motor la saca por el bus de MÚSICA, y hay estilos que lo dejan muy por debajo de la
  // batería: medido en el Ravero real, hardtechno 14,3 dB (techno y house 1,7; reggae 1,0). Ahí
  // queda enterrada bajo el bombo. Para esos estilos, y solo en la medida del hueco, el mando
  // añade un REFUERZO: las mismas muestras del banco (mismo manifiesto que el motor, que en el
  // despliegue apunta a los .flac), leídas al mismo tono al que las toca el motor (el suyo) y por
  // el bus de BATERÍA. Sin desafinar: se suma a la voz del motor
  // como un solo golpe más presente, no como otro instrumento.
  const PRESENCIA_DEL_REFUERZO_DB = 3;      // eran 12 con el tambor de hendidura, que no traía «clac»; una tabla sí (24-12)
  const ESCALA_DEL_REFUERZO = 1.4;            // medido en dBA: con esto refuerza lo mismo que antes
  const CORTE_DE_GRAVES_DEL_REFUERZO_HZ = 200;
  const FRECUENCIA_DEL_CLAC_HZ = 2500;
  const PICO_DEL_GOLPE = 0.9;         // pico de un golpe a fuerza 1, entrando al bus de batería
  let golpesPropios = 0;              // para las sondas
  const ultimosGolpesPropios = [];    // para las sondas: { cuando, ahora, lectura } de los 4 últimos

  // Las muestras (y de qué material son las tablas) viven en mando-tablas.js desde el 24-12.
  const tablas = () => mando() && mando().tablas;

  let salidaTxalaparta = null; // GainNode propio → bus de batería
  function salidaDeLaTxalaparta(ctx) {
    if (salidaTxalaparta && salidaTxalaparta.context === ctx) return salidaTxalaparta;
    const bus = typeof window.busDelContexto === 'function'
      ? window.busDelContexto(ctx, window.drumsBus, window.masterBus)
      : (window.drumsBus || window.masterBus);
    if (!bus) return null;
    // PRESENCIA (30-09): lo que tapa ahora a la txalaparta en techno es un bajo que llena los
    // graves y medios (la capa media, sierra hasta ~700 Hz). Un golpe de madera se oye sobre un
    // bajo por su ATAQUE, no por su fundamental (esa ya la pone la voz del motor): el refuerzo
    // corta los graves y realza el «clac». Mismas muestras, mismo tono.
    // Knob: window.TXALAPARTA_PRESENCIA_DB (0 = el refuerzo de banda completa de antes).
    const pedidaDb = Number(window.TXALAPARTA_PRESENCIA_DB);
    const presenciaDb = Number.isFinite(pedidaDb) ? Math.max(0, Math.min(12, pedidaDb)) : PRESENCIA_DEL_REFUERZO_DB;
    salidaTxalaparta = ctx.createGain();
    salidaTxalaparta.gain.value = 1;
    if (presenciaDb > 0 && typeof ctx.createBiquadFilter === 'function') {
      const sinGraves = ctx.createBiquadFilter();
      sinGraves.type = 'highpass';
      sinGraves.frequency.value = CORTE_DE_GRAVES_DEL_REFUERZO_HZ;
      const clac = ctx.createBiquadFilter();
      clac.type = 'peaking';
      clac.frequency.value = FRECUENCIA_DEL_CLAC_HZ;
      clac.Q.value = 0.8;
      clac.gain.value = presenciaDb;
      salidaTxalaparta.connect(sinGraves);
      sinGraves.connect(clac);
      clac.connect(bus);
    } else {
      salidaTxalaparta.connect(bus);
    }
    return salidaTxalaparta;
  }

  /** Cuánto refuerzo necesita lo que suena (0..1). La medida vive en mando-refuerzo-de-la-mezcla.js (2026-11-18). */
  function refuerzoDelEstilo(ctx) {
    const medida = mando() && mando().refuerzoDeLaMezcla;
    return medida ? medida.refuerzoDelEstilo(ctx) : 0;
  }

  /** El refuerzo de un golpe, si el estilo lo necesita. Devuelve si ha sonado. */
  function reforzarGolpe(golpe, t, vel, material, volumenDelMovil = 1) {
    const ctx = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
    const toma = ctx && tablas() ? tablas().toma(material, notaDeLaTabla(golpe), vel) : null;
    if (!toma) return false;
    const refuerzo = refuerzoDelEstilo(ctx);
    if (refuerzo <= 0) return false;
    const salida = salidaDeLaTxalaparta(ctx);
    if (!salida) return false;
    const { buffer, pico } = toma;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    const ganancia = ctx.createGain();
    const escala = Number(window.TXALAPARTA_ESCALA_DEL_REFUERZO);
    ganancia.gain.value = volumenDelMovil * (PICO_DEL_GOLPE / pico) * vel * refuerzo * (Number.isFinite(escala) && escala > 0 ? escala : ESCALA_DEL_REFUERZO);
    fuente.connect(ganancia);
    ganancia.connect(salida);
    fuente.onended = () => {
      try {
        fuente.disconnect();
        ganancia.disconnect();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'soltar un golpe de la txalaparta del mando');
      }
    };
    fuente.start(t);
    golpesPropios += 1;
    ultimosGolpesPropios.push({ cuando: t, ahora: Number(ctx.currentTime) || 0, lectura: fuente.playbackRate.value });
    if (ultimosGolpesPropios.length > 4) ultimosGolpesPropios.shift();
    return true;
  }

  /**
   * 🎚 LA TXALAPARTA CON SU «SONIDO» (24-12). En directo el golpe es una voz del motor, y a esa no se le puede poner ni
   * volumen ni sala ni eco de un móvil. En cuanto ese móvil mueve algo de su «Sonido», sus golpes pasan a sonar con las
   * mismas muestras por su canal (mando-sonido-propio.js), igual que ya hacen en la radio. Sin mover nada, la del motor.
   * Devuelve si ha sonado (sin las muestras cargadas, no: sigue la del motor).
   */
  // Medido en el máster, sin música y con golpes flojos (a fuerza 0,9 el limitador del máster iguala lo que no lo es):
  // 24 golpes por camino; con 1 la propia picaba 6,5 dB por encima de la del motor. Con 0,47 quedan a la par, y al
  // tocar el «Sonido» por primera vez no hay salto de volumen.
  const NIVEL_PROPIO_EN_DIRECTO = 0.47;
  function tocarGolpePorSuCanal(golpe, t, vel, material) {
    const propio = mando() && mando().sonidoPropio;
    const ctx = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
    if (!propio || !ctx || !propio.cambiado(golpe.movil, 'txalaparta')) return false;
    const toma = tablas() ? tablas().toma(material, notaDeLaTabla(golpe), vel) : null;
    const bus = typeof window.busDelContexto === 'function' ? window.busDelContexto(ctx, window.drumsBus, window.masterBus) : (window.drumsBus || window.masterBus);
    if (!toma || !bus) return false;
    const fuente = ctx.createBufferSource();
    fuente.buffer = toma.buffer;
    const ganancia = ctx.createGain();
    ganancia.gain.value = (PICO_DEL_GOLPE / toma.pico) * vel * NIVEL_PROPIO_EN_DIRECTO;
    fuente.connect(ganancia);
    ganancia.connect(propio.canal(ctx, golpe.movil, 'txalaparta', bus));
    fuente.onended = () => {
      try {
        fuente.disconnect();
        ganancia.disconnect();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'soltar un golpe de la txalaparta por su canal');
      }
    };
    fuente.start(Math.max(t, ctx.currentTime));
    golpesPropios += 1;
    reforzarGolpe(golpe, t, vel, material, propio.ganancia(golpe.movil, 'txalaparta'));
    return true;
  }

  /** Con la música parada el transporte cierra la salida: se abre como para el teclado. */
  function asegurarQueSeOye() {
    const st = (typeof state !== 'undefined') ? state : null;
    if (st && st.playing === false && typeof window.ensureKeyboardAudibleRouting === 'function') {
      window.ensureKeyboardAudibleRouting(true);
    }
  }

  function tocarGolpe(golpe) {
    if (!golpe) return;
    const t = momentoDelToque(golpe);
    if (t == null) return;
    const fuerza = Number.isFinite(Number(golpe.velocidad)) ? Number(golpe.velocidad) : 0.8;
    const variacion = 1 + (Math.random() - 0.5) * VARIACION_DE_FUERZA;
    const vel = Math.max(0.1, Math.min(1, fuerza * variacion));
    // CON LA RADIO (13-11): el motor del directo no suena allí, así que la txalaparta es entera su voz propia, las
    // mismas muestras del banco al mismo tono, por la entrada de los instrumentos de la radio y en su rejilla.
    const radio = laRadio();
    if (radio) {
      tocarGolpeEnLaRadio(golpe, t, vel, radio);
      return;
    }
    asegurarQueSeOye();
    window.TemaDelOyente?.oirGolpe(t, golpe.mano, vel);   // el ritmo que golpea puede volver como tema
    const material = tablas() ? tablas().materialQueSuena(golpe.material, audioCtx, false) : 'madera';
    if (tocarGolpePorSuCanal(golpe, t, vel, material)) return;
    reforzarGolpe(golpe, t, vel, material);
    if (typeof window.triggerInstrumentOneShotAt !== 'function') return;
    const midi = notaDeLaTabla(golpe);
    try {
      window.triggerInstrumentOneShotAt(midi, t, tablas() ? tablas().dura(material) : 0.5, vel, {
        stable: true,
        instrumentId: tablas() ? tablas().banco(material) : 'txalaparta',
        trackId: 'perc',
      });
    } catch (e) {
      // Sin banco o sin pista el golpe se pierde, pero se deja rastro (nunca en silencio).
      window.RedDeFallos?.avisar(e, "tocar la txalaparta del mando");
    }
  }

  // 24-12 («se escucha un poco baja»): era 0,8 y, tras la bajada común de los instrumentos en la radio (0,3), quedaba 12 dB
  // bajo la música. El pico lo recorta el techo suave de la entrada (mando-puente.js).
  const NIVEL_DE_LA_TXALAPARTA_EN_LA_RADIO = 1.9;
  function tocarGolpeEnLaRadio(golpe, t, vel, radio) {
    const material = tablas() ? tablas().materialQueSuena(golpe.material, radio.ctx, true) : 'madera';
    const toma = tablas() ? tablas().toma(material, notaDeLaTabla(golpe), vel) : null;
    if (!toma) return;   // el primero, mientras cargan (precargarTxalaparta), no suena; los siguientes, sí
    const { buffer, pico } = toma;
    const ctx = radio.ctx;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    const ganancia = ctx.createGain();
    ganancia.gain.value = (PICO_DEL_GOLPE / pico) * vel * NIVEL_DE_LA_TXALAPARTA_EN_LA_RADIO;
    fuente.connect(ganancia);
    const propio = mando() && mando().sonidoPropio;   // 🎚 por el canal de ese móvil: su volumen, su espacio y su eco
    ganancia.connect(propio ? propio.canal(ctx, golpe.movil, 'txalaparta', radio.salida) : radio.salida);
    fuente.onended = () => {
      try {
        fuente.disconnect();
        ganancia.disconnect();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'soltar un golpe de la txalaparta en la radio');
      }
    };
    fuente.start(Math.max(t, ctx.currentTime));
    golpesPropios += 1;
  }

  function drenarGolpes() {
    const m = mando();
    if (!m || !Array.isArray(m.golpes)) return;
    while (m.golpes.length) tocarGolpe(m.golpes.shift());
  }

  // --- PADS DE EFECTOS (mando web, 2026-09-28) --------------------------------------
  // Cada pad llama a la función que el MÓDULO DUEÑO del efecto publica para dispararlo a
  // demanda (dj-scratch.js y genre-signature-fx.js la cuelgan de su función global como
  // `.aDemanda`; trigger-drop-impact.js ya era pública): aquí no se sintetiza nada, solo se
  // elige de la lista blanca y se dice CUÁNDO. Tape stop y backspin PARAN la música: como las
  // acciones del mando, uno por compás, y si llegan antes Ravero lo dice (acuse «espera»).
  //
  // A TEMPO (29-09): el pad cae en la semicorchea en que se tocó, con el mismo descuento de red
  // que la txalaparta (`momentoDelToque`). El reverse crash, que CRECE hacia un golpe, se coloca
  // para desembocar en el próximo 1 del compás.
  // MANTENER PULSADO = REDOBLE (29-09): el pad llega con `mantener` y, hasta que llega su
  // `suelta`, se repite en la rejilla (REDOBLES: cada cuántos 16avos y cuánto dura cada golpe).
  // Un redoble nunca pasa de REDOBLE_MAXIMO_S: si la suelta se pierde por la red, se calla solo.
  const DISPAROS = {
    baby: ['ensureDjScratch.aDemanda', 'baby'],
    chirp: ['ensureDjScratch.aDemanda', 'chirp'],
    scribble: ['ensureDjScratch.aDemanda', 'scribble'],
    tapestop: ['ensureDjScratch.aDemanda', 'tapestop'],
    backspin: ['ensureDjScratch.aDemanda', 'backspin'],
    sirena: ['ensureGenreSignatureFx.aDemanda', 'sirena'],
    sirenaGuerra: ['ensureGenreSignatureFx.aDemanda', 'sirenaGuerra'],
    bocinaTurno: ['ensureGenreSignatureFx.aDemanda', 'bocinaTurno'],
    klaxon: ['ensureGenreSignatureFx.aDemanda', 'klaxon'],
    pasoANivel: ['ensureGenreSignatureFx.aDemanda', 'pasoANivel'],
    campanaDifuntos: ['ensureGenreSignatureFx.aDemanda', 'campanaDifuntos'],
    airhorn: ['ensureGenreSignatureFx.aDemanda', 'airhorn'],
    zap: ['ensureGenreSignatureFx.aDemanda', 'zap'],
    reverseCrash: ['ensureGenreSignatureFx.aDemanda', 'reverseCrash'],
    impacto: ['triggerDropImpact'],
    voz: ['MandoMovil.voz.aDemanda', 'voz'], // tu voz grabada en el móvil (mando-voz.js), hueco 1
    voz2: ['MandoMovil.voz.aDemanda', 'voz2'],
    voz3: ['MandoMovil.voz.aDemanda', 'voz3'],
    voz4: ['MandoMovil.voz.aDemanda', 'voz4'],
  };
  const DISPAROS_UNO_POR_COMPAS = ['tapestop', 'backspin'];
  /** pasos: cada cuántos 16avos se repite; duracion: cuántos 16avos dura cada golpe (null = el suyo). */
  const REDOBLES = {
    airhorn: { pasos: 4, duracion: 3.6 },
    zap: { pasos: 2, duracion: null },
    baby: { pasos: 4, duracion: null },
    chirp: { pasos: 2, duracion: null },
    scribble: { pasos: 4, duracion: null },
    sirena: { pasos: 32, duracion: 32 }, // un aullido cada dos compases (sube uno, baja otro), pegado al siguiente
    sirenaGuerra: { pasos: 96, duracion: 96 }, // el ciclo lento: seis compases, pegado al siguiente
    bocinaTurno: { pasos: 48, duracion: 44 },
    klaxon: { pasos: 16, duracion: null },
    pasoANivel: { pasos: 8, duracion: null },
    campanaDifuntos: { pasos: 64, duracion: null }, // el toque: un golpe y se deja morir
    voz: { pasos: 4, duracion: null },
    voz2: { pasos: 4, duracion: null },
    voz3: { pasos: 4, duracion: null },
    voz4: { pasos: 4, duracion: null },
  };
  const REDOBLE_MAXIMO_S = 8;
  const ANTICIPACION_DEL_REDOBLE_S = 0.12; // se agenda el siguiente golpe con este margen
  const ESPERA_MISMO_DISPARO_S = 0.06; // solo contra el mensaje repetido: un redoble de dedo va a 100 ms
  const MARGEN_SIN_REJILLA_S = 0.03; // sin rejilla que leer, como antes del 29-09
  const ENERGIA_DEL_IMPACTO = 0.8;
  const REVERSE_MINIMO_S = 0.6;  // un reverse más corto no llega a crecer
  const REVERSE_MAXIMO_S = 1.6;
  const ultimoDisparo = {}; // en segundos del reloj de audio
  let ultimoFrenado = -Infinity;
  const redobles = new Map(); // efecto → { siguiente, hasta }

  function segundosPorCompas() {
    const bpm = (typeof state !== 'undefined' && state && Number(state.bpm)) || 120;
    return (60 / (bpm > 0 ? bpm : 120)) * 4;
  }

  function duracionDelPaso() {
    const paso = (typeof window.stepDuration === 'function') ? Number(window.stepDuration()) : 0;
    return Number.isFinite(paso) && paso > 0 ? paso : 0.125;
  }

  /** Cuándo empieza y cuánto dura un reverse crash para acabar justo en el próximo 1. */
  function reverseHaciaElUno(cuando) {
    let uno = siguientePuntoDeRejilla(16);
    if (uno == null) return { cuando: cuando, segundos: null };
    while (uno - cuando < REVERSE_MINIMO_S) uno += 16 * duracionDelPaso();
    const empieza = Math.max(cuando, uno - REVERSE_MAXIMO_S);
    return { cuando: empieza, segundos: uno - empieza };
  }

  function llamarAlDueno(nombre, cuando, segundos, modo) {
    const [funcion, argumento] = DISPAROS[nombre];
    const disparar = funcion.split('.').reduce((objeto, clave) => (objeto == null ? undefined : objeto[clave]), window);
    if (typeof disparar !== 'function') return false;
    try {
      const voz = mando() && mando().voz && typeof mando().voz.entradaDeLosPads === 'function' ? mando().voz : null;
      const dePad = voz && window.ensureGenreSignatureFx ? window.ensureGenreSignatureFx.dePad : null; // con la cadena de pads, todo sale por ella (01-10)
      if (funcion === 'triggerDropImpact') return (dePad && dePad.impacto(audioCtx, voz.entradaDeLosPads(cuando, true), cuando)) || disparar(cuando, ENERGIA_DEL_IMPACTO) !== false;
      const destino = voz && funcion !== 'MandoMovil.voz.aDemanda' ? voz.entradaDeLosPads(cuando) : null;
      return disparar(argumento, { cuando: cuando, segundos: segundos || (nombre === 'sirena' && destino ? REDOBLES.sirena.pasos * duracionDelPaso() : null), modo: modo, destino: destino, callar: voz && voz.callarLaCancion }) !== false;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'pad del mando: ' + nombre);
      return false;
    }
  }

  /** Un pad que llega del móvil: un nombre suelto (formato del 28-09) o { efecto, t, … }. */
  function dispararEfecto(pedido) {
    const disparo = (typeof pedido === 'string') ? { efecto: pedido } : (pedido || {});
    const nombre = disparo.efecto;
    const ctx = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
    if (!ctx || !Object.prototype.hasOwnProperty.call(DISPAROS, nombre) || (!disparo.suelta && mando() && mando().soloEnDirecto(nombre))) return false; // en radio los pads no suenan: se avisa
    if (disparo.suelta) {
      redobles.delete(nombre);
      return true;
    }
    const ahora = Number(ctx.currentTime) || 0;
    const tocado = Number.isFinite(disparo.t) ? disparo.t / 1000 : ahora; // la hora del MÓVIL (01-10): dos toques que la red entrega juntos son dos toques
    if (Math.abs(tocado - (ultimoDisparo[nombre] ?? -Infinity)) < ESPERA_MISMO_DISPARO_S) return false;
    const frena = DISPAROS_UNO_POR_COMPAS.indexOf(nombre) >= 0;
    if (frena && ahora - ultimoFrenado < segundosPorCompas()) {
      if (mando() && typeof mando().enviar === 'function') {
        mando().enviar({ v: 1, tipo: 'acuse', accion: nombre, aceptada: false, motivo: 'espera' });
      }
      return false;
    }
    let cuando = momentoDelToque(disparo);
    if (cuando == null) cuando = ahora + MARGEN_SIN_REJILLA_S;
    let segundos = null;
    if (nombre === 'reverseCrash') ({ cuando, segundos } = reverseHaciaElUno(cuando));
    const redoble = disparo.mantener ? REDOBLES[nombre] : null;
    if (redoble && redoble.duracion) segundos = redoble.duracion * duracionDelPaso();
    const sono = llamarAlDueno(nombre, cuando, segundos, disparo.modo);
    ultimoDisparo[nombre] = tocado;
    if (frena && sono) ultimoFrenado = ahora;
    if (sono && redoble) {
      redobles.set(nombre, { siguiente: cuando + redoble.pasos * duracionDelPaso(), hasta: ahora + REDOBLE_MAXIMO_S, modo: disparo.modo });
    }
    return sono;
  }

  /** Los redobles vivos: cada golpe se agenda un poco antes de su punto de la rejilla. */
  function seguirRedobles() {
    if (!redobles.size) return;
    const ahora = ahoraEnAudio();
    for (const [nombre, redoble] of redobles) {
      if (ahora > redoble.hasta) {
        redobles.delete(nombre);
        continue;
      }
      if (redoble.siguiente - ahora > ANTICIPACION_DEL_REDOBLE_S) continue;
      const paso = duracionDelPaso();
      const { pasos, duracion } = REDOBLES[nombre];
      const cuando = Math.max(redoble.siguiente, ahora + SUELO_DE_AGENDA);
      if (!llamarAlDueno(nombre, cuando, duracion ? duracion * paso : null, redoble.modo)) {
        redobles.delete(nombre);
        continue;
      }
      redoble.siguiente = cuando + pasos * paso;
    }
  }

  function drenarDisparos() {
    const m = mando();
    if (!m || !Array.isArray(m.disparos)) return;
    while (m.disparos.length) dispararEfecto(m.disparos.shift());
  }

  // --- VOLUMEN MAESTRO (mando web y botones físicos del móvil, 2026-09-28) ------------
  // El mismo deslizador que mueve el ratón (#headerMasterVol; el «Volumen» de la fachada lo
  // refleja solo), en pasos del 5 % del recorrido, y su evento: decide su propio manejador.
  //
  // HASTA ARRIBA, COMO EL RATÓN (29-09, segunda vuelta). Por la mañana el mando se paraba en el
  // nominal (1.0) porque por encima «petardeaban los graves»; el petardeo era otra cosa: el
  // deslizador también escribía masterOutputGain, DETRÁS del brick-wall (arreglado en
  // master-controls.js). Ahora de 1 a 1,5 empuja el makeup del máster, contra el limitador
  // (medido: +3 dB sin recortar). Así que el mando llega al mismo tope que el ratón y el
  // porcentaje es el MISMO que el «Volumen» de la fachada: 100 % = el deslizador a tope.
  const PASO_DE_VOLUMEN = 0.05;

  // CON LA RADIO, EL DE LA RADIO (12-07): la radio suena por su propio reproductor, con su propio volumen, y el máster del
  // directo no la toca: los botones del mando movían un volumen que no se oía. Mientras suena la radio se mueve el suyo.
  function deslizadorDeVolumen() {
    if (typeof document.getElementById !== 'function') return null;
    const deLaRadio = laRadio() ? document.getElementById('radioVolumenDeslizador') : null;
    return deLaRadio || document.getElementById('headerMasterVol');
  }

  function volumenEnPorcentaje() {
    const deslizador = deslizadorDeVolumen();
    const valor = deslizador ? Number(deslizador.value) : NaN;
    const maximo = deslizador ? Number(deslizador.max) || 1.5 : 1.5;
    return Number.isFinite(valor) ? Math.round(window.MasterChain.posicionDelVolumen(valor, maximo) * 100) : null;
  }

  /** Sube (+1) o baja (-1) un paso. Devuelve si se ha movido. */
  function moverVolumen(paso) {
    if (paso !== 1 && paso !== -1) return false;
    const deslizador = deslizadorDeVolumen();
    if (!deslizador || !Number.isFinite(Number(deslizador.value))) return false;
    const minimo = Number(deslizador.min) || 0;
    const maximo = Number(deslizador.max) || 1.5;
    const actual = Number(deslizador.value);
    // Los pasos son de POSICIÓN, no de ganancia (12-07, MasterChain.valorDelVolumenEnLaPosicion): cada pulsación se nota
    // parecido. Si el redondeo del deslizador deja el paso donde estaba (abajo del todo), se da otro.
    // Desde un valor que no cae en un escalón (lo puso el ratón) se va al escalón vecino en la dirección pedida.
    const escalonActual = window.MasterChain.posicionDelVolumen(actual, maximo) / PASO_DE_VOLUMEN;
    let escalon = paso > 0 ? Math.floor(escalonActual + 1e-6) : Math.ceil(escalonActual - 1e-6);
    let nuevo = actual;
    const escalones = Math.round(1 / PASO_DE_VOLUMEN);
    while (nuevo === actual && escalon + paso >= 0 && escalon + paso <= escalones) {
      escalon += paso;
      nuevo = Math.max(minimo, Math.min(maximo, window.MasterChain.valorDelVolumenEnLaPosicion(escalon * PASO_DE_VOLUMEN, maximo)));
    }
    if (nuevo === actual) return false;
    deslizador.value = String(nuevo);
    deslizador.dispatchEvent(new Event('input', { bubbles: true }));
    deslizador.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  // --- Fase 6: piano (la mano delante de la cámara del móvil) -------------------------
  // Vivía en mando-puente.js; se mudó aquí el 29-09 (el puente pasaba del tope de tamaño). El
  // puente solo recibe el mensaje y llama a `tocarNota`; al soltar el mando, a `soltarNotas`.
  // El móvil manda «la tecla N de tu teclado, encendida o apagada». Aquí se traduce al midi con la
  // MISMA fórmula que el ratón (PIANO_LAYOUT + octava) y se toca con el instrumento que ya tenga
  // elegido el panel. No espera al compás: es tocar en directo, como el `golpe` de la txalaparta.
  //
  // El freno de verdad es el propio conjunto de notas sonando: un `on` de una tecla que ya suena no
  // repite el ataque (el relé reenvía y el móvil ya filtra con su histéresis). Un `off` siempre se
  // atiende: dejarlo pasar sería dejar una nota colgada.
  //
  // VARIOS MÓVILES EN EL MISMO PIANO (2026-11-03). Todo lo que se apunta por tecla va por CLAVE = móvil + tecla:
  // con la tecla sola, dos móviles en la misma tecla se ignoraban o se cortaban entre sí, y un móvil sin permiso de
  // tocar (soltar siempre vale, mando-permisos.js) podía apagar con `nota on:false` la nota de otro. Un midi lo pueden
  // tener pisado varios móviles a la vez (un solo sonido: la segunda pisada se suma sin atacar otra vez) y calla
  // cuando lo suelta el último.
  const notasDelMando = new Map(); // midi → Set de claves que lo tienen pisado
  // Qué midi hizo sonar cada clave, en el orden en que se pulsaron. El «soltar» usa ESTE midi y
  // no lo recalcula: Ravero cambia de octava con la música, y recalcular con la octava nueva
  // soltaba otra nota y dejaba la de verdad sonando para siempre (se amontonaban y saturaba).
  const midiDeTecla = new Map();
  function claveDe(idDelMovil, tecla) { return (idDelMovil || 'mando') + ':' + tecla; }
  function esDelMovil(clave, idDelMovil) { return clave.slice(0, clave.lastIndexOf(':')) === idDelMovil; }
  // Los midis que suenan con el sonido propio del mando (mando-teclado-sonido.js) y no con el
  // instrumento del panel: al soltarlos se apagan allí. Se decide al pulsar, no al soltar.
  const midisConSonidoPropio = new Set();
  // Tope de notas del mando a la vez: si un «soltar» se pierde por la red, la más vieja se
  // suelta sola en vez de quedarse colgada. Varios móviles en fila (01-10) tocan más que una mano.
  const MAXIMO_NOTAS_DEL_MANDO = 16;
  // EL TECLADO EN FILA (01-10): cada móvil enseña una octava y juntos forman uno largo. La tecla es
  // los semitonos desde el Do de la octava de Ravero: de dos octavas por debajo a cinco por encima.
  const TECLA_MAS_GRAVE = -24;
  const TECLA_MAS_AGUDA = 60;
  function acotarTecla(tecla) {
    const n = Number(tecla);
    return Number.isInteger(n) && n >= TECLA_MAS_GRAVE && n <= TECLA_MAS_AGUDA ? n : null;
  }

  /** Suelta lo que tiene pisado UN móvil (lo de los demás sigue sonando). */
  function soltarNotasDe(idDelMovil) {
    const suyas = (mapa) => [...mapa.keys()].filter((clave) => esDelMovil(clave, idDelMovil));
    for (const clave of suyas(apagadosEnEspera)) { clearTimeout(apagadosEnEspera.get(clave)); apagadosEnEspera.delete(clave); }
    for (const clave of suyas(finDelRoce)) finDelRoce.delete(clave);
    for (const clave of suyas(pendientes)) { clearTimeout(pendientes.get(clave).temporizador); pendientes.delete(clave); }
    for (const clave of suyas(midiDeTecla)) {
      const midi = midiDeTecla.get(clave);
      midiDeTecla.delete(clave);
      soltarClave(clave, midi, "soltar las notas de un móvil que se va");
    }
  }

  /** Sin argumento, todo (al caer el mando, el pánico); con el id de un móvil, solo lo suyo. */
  function soltarNotas(idDelMovil) {
    if (typeof idDelMovil === "string") { soltarNotasDe(idDelMovil); return; }
    redobles.clear(); // sin mando, ningún pad se queda redoblando
    for (const temporizador of apagadosEnEspera.values()) clearTimeout(temporizador);
    apagadosEnEspera.clear();
    finDelRoce.clear();
    // Las que aún esperaban su semicorchea ya no deben sonar.
    for (const { temporizador } of pendientes.values()) clearTimeout(temporizador);
    pendientes.clear();
    if (typeof window.stopInstrumentNote !== "function") {
      notasDelMando.clear();
      midisConSonidoPropio.clear();
      window.MandoTecladoSonido?.soltarTodo();
      return;
    }
    for (const midi of notasDelMando.keys()) {
      if (midisConSonidoPropio.has(midi)) continue; // esas las apaga soltarTodo

      try {
        window.stopInstrumentNote(midi);
      } catch (e) {
        // Una nota que no se puede soltar no puede tumbar el puente, pero deja rastro.
        window.RedDeFallos?.avisar(e, "soltar la nota del mando al caer la conexión");
      }
    }
    notasDelMando.clear();
    midiDeTecla.clear();
    midisConSonidoPropio.clear();
    window.MandoTecladoSonido?.soltarTodo();
  }

  // La clave suelta su midi; el sonido solo calla si nadie más lo tiene pisado.
  function soltarClave(clave, midi, queSeHacia) {
    const quienesLoPisan = notasDelMando.get(midi);
    if (quienesLoPisan) quienesLoPisan.delete(clave);
    if (!quienesLoPisan || !quienesLoPisan.size) pararMidi(midi, queSeHacia);
  }

  function pararMidi(midi, queSeHacia) {
    notasDelMando.delete(midi);
    if (midisConSonidoPropio.delete(midi)) {
      window.MandoTecladoSonido?.soltar(midi);
      return;
    }
    if (typeof window.stopInstrumentNote !== "function") return;
    try {
      window.stopInstrumentNote(midi);
    } catch (e) {
      window.RedDeFallos?.avisar(e, queSeHacia);
    }
  }

  // EL PIANO ENTRA A TIEMPO (29-09): la nota no suena al llegar, sino en la siguiente semicorchea
  // de la rejilla del motor, como los golpes de la txalaparta. El teclado de Ravero toca «ya»
  // (startInstrumentNote no admite una hora), así que se espera con un temporizador: unos
  // milisegundos de error frente a los ~100 de la red, y la nota cae en la rejilla.
  // Si la tecla se suelta antes de sonar, suena igual un paso y se apaga: un toque rápido no se
  // pierde. Sin música, la rejilla no existe y la nota suena en el acto.
  // 12-11 («el piano parece que ahora no cae en el compás»): con el ordenador cargado el temporizador llegaba
  // tarde (medido: mediana 17 ms y hasta 44 ms con el hilo principal ocupado; 1 ms sin carga). Ahora despierta
  // MARGEN_DE_DESPERTAR_S antes y la nota del sonido propio se programa en el reloj de audio a su hora exacta.
  // El sonido del instrumento del panel (startInstrumentNote) sigue sin hora: ese espera lo que falte.
  const PASOS_POR_NOTA = 1;
  const MARGEN_DE_DESPERTAR_S = 0.1;
  const pendientes = new Map(); // clave → { temporizador, soltada, timbre, idDelMovil, tecla, hora }
  // Las que ya salieron de `pendientes` pero empiezan en el futuro (como mucho MARGEN_DE_DESPERTAR_S):
  // clave → { hora, temporizador, arrancarYa }. Las del sonido propio ya están en el reloj de audio
  // (temporizador y arrancarYa nulos); las del instrumento del panel esperan con su temporizador.
  const programadas = new Map();
  function haEmpezado(clave) {
    const programada = programadas.get(clave);
    if (!programada) return true;
    if (programada.hora > ahoraEnAudio()) return false;
    if (!programada.temporizador) programadas.delete(clave);
    return !programada.temporizador;
  }

  // EL DEDO QUE RESBALA (31-10, «se atascan, tienes que ir de una en una»). Un barrido en la rejilla sale a
  // trompicones: a 120 BPM caben una semicorchea cada 125 ms y un dedo cruza varias teclas en ese rato, que
  // acababan amontonadas. La nota a la que se llega arrastrando suena al llegar, como las cuerdas del omnichord;
  // la primera, la que se pisa, sigue yendo a su semicorchea. Y dura un mínimo: una tecla apenas rozada se
  // apagaría antes de que se la oyera.
  const ROCE_MINIMO_MS = 90;
  const finDelRoce = new Map();       // clave → hora (Date.now) antes de la cual no se apaga
  const apagadosEnEspera = new Map(); // clave → temporizador

  function apagarDentroDe(idDelMovil, tecla, milisegundos) {
    const clave = claveDe(idDelMovil, tecla);
    clearTimeout(apagadosEnEspera.get(clave));
    apagadosEnEspera.set(clave, setTimeout(() => {
      apagadosEnEspera.delete(clave);
      tocarNotaYa(tecla, false, null, false, idDelMovil);
    }, milisegundos));
  }

  /** `yaMismo`: suena en el acto, sin esperar a su hora (la adelanta un barrido del mismo dedo). */
  function sonarPendiente(clave, yaMismo) {
    const pendiente = pendientes.get(clave);
    clearTimeout(pendiente.temporizador);
    pendientes.delete(clave);
    const hora = yaMismo ? null : pendiente.hora;
    tocarNotaYa(pendiente.tecla, true, pendiente.timbre, false, pendiente.idDelMovil, hora);
    if (!pendiente.soltada) return;
    const paso = (typeof window.stepDuration === 'function') ? Number(window.stepDuration()) : 0.125;
    const faltaParaSonar = hora == null ? 0 : Math.max(0, (hora - ahoraEnAudio()) * 1000);
    apagarDentroDe(pendiente.idDelMovil, pendiente.tecla, faltaParaSonar + Math.max(60, paso * 1000));
  }

  // 30-09: con su hora (`cuando`), la nota va a la semicorchea más cercana a cuando se TOCÓ, como la txalaparta.
  /** La hora de la rejilla (reloj de audio) en que debe sonar la nota; null si no hay rejilla. */
  function horaDeLaRejilla(cuando) {
    const hora = (cuando && (Number.isFinite(cuando.t) || Number.isFinite(cuando.retraso)))
      ? momentoDelToque(cuando)
      : siguientePuntoDeRejilla(PASOS_POR_NOTA);
    return Number.isFinite(hora) ? hora : null;
  }

  // LA TECLA SUENA LO QUE DICE (20-10, «el mi parece repetido… están las notas fatal»). Desde el 30-09 una
  // tecla fuera de la escala caía en la vecina que sí estaba: con 7 notas en 12 teclas, cinco teclas repetían
  // la de al lado y la que pone «Mi» sonaba otra cosa. Un teclado que miente no se puede tocar. Ahora cada
  // tecla es su semitono, como el teclado de Ravero, y la ayuda va a la vista: el estado lleva la escala que
  // suena (escalaViva) y el móvil apaga las teclas que no son de ella.
  function escalaViva() {
    const escala = (typeof window.getLiveScaleDegrees === "function") ? window.getLiveScaleDegrees() : null;
    const grados = escala && Array.isArray(escala.semis) && escala.semis.length >= 5 ? escala.semis : null;
    if (!grados) return null;
    const st = typeof state !== "undefined" ? state : {};
    const raiz = Number(st.autoComposerPhraseRoot);
    const tonica = (((Number.isFinite(raiz) ? raiz : 0) + (Number(st.autoComposerKeyShift) || 0)) % 12 + 12) % 12;
    return { tonica, grados: grados.slice() };
  }

  // `timbre` (17-10): { sonido, nivel, velocidad } del móvil. Sin sonido, o «defecto», toca el panel.
  // `deslizada` (31-10): se llegó a esta tecla arrastrando el dedo.
  // `idDelMovil` (11-03): quién la toca; cada móvil solo pisa y suelta lo suyo.
  function tocarNota(tecla, on, cuando, timbre, deslizada, idDelMovil) {
    const indice = acotarTecla(tecla);
    if (indice === null) return;
    const clave = claveDe(idDelMovil, indice);
    if (on !== true) {
      const pendiente = pendientes.get(clave);
      if (pendiente) {
        pendiente.soltada = true; // sonará un paso y se apagará sola
        return;
      }
      if (!haEmpezado(clave)) {
        // Programada y aún sin sonar: igual que la pendiente soltada, suena un paso y se apaga.
        const paso = (typeof window.stepDuration === 'function') ? Number(window.stepDuration()) : 0.125;
        const faltaParaSonar = Math.max(0, (programadas.get(clave).hora - ahoraEnAudio()) * 1000);
        apagarDentroDe(idDelMovil, indice, faltaParaSonar + Math.max(60, paso * 1000));
        return;
      }
      const falta = (finDelRoce.get(clave) || 0) - Date.now();
      finDelRoce.delete(clave);
      if (falta > 0) apagarDentroDe(idDelMovil, indice, falta);
      else tocarNotaYa(indice, false, null, false, idDelMovil);
      return;
    }
    // La pisada que aún esperaba su semicorchea sale ya: si no, sonaría DESPUÉS de las que el dedo pisó tras ella.
    // Solo las de ESTE móvil: el barrido de uno no adelanta la nota que otro dejó esperando a la rejilla.
    if (deslizada) for (const claveQueEspera of [...pendientes.keys()]) if (esDelMovil(claveQueEspera, idDelMovil || 'mando')) sonarPendiente(claveQueEspera, true);
    // Las ya programadas: la del instrumento del panel sale ya (como la pendiente); la del sonido propio ya
    // está en el reloj de audio y no se puede adelantar, así que la deslizada entra justo detrás de ella.
    let horaTrasLasProgramadas = null;
    if (deslizada) {
      for (const [claveProgramada, programada] of [...programadas]) {
        if (!esDelMovil(claveProgramada, idDelMovil || 'mando') || haEmpezado(claveProgramada)) continue;
        if (programada.arrancarYa) programada.arrancarYa();
        else horaTrasLasProgramadas = Math.max(horaTrasLasProgramadas ?? 0, programada.hora + 0.01);
      }
    }
    // El dedo vuelve a una tecla que aún no se había apagado: ataque nuevo, no se ignora.
    if (apagadosEnEspera.has(clave)) {
      clearTimeout(apagadosEnEspera.get(clave));
      apagadosEnEspera.delete(clave);
      tocarNotaYa(indice, false, null, false, idDelMovil);
    }
    if (pendientes.has(clave) || midiDeTecla.has(clave)) return; // ya va a sonar, o ya suena
    const hora = deslizada ? horaTrasLasProgramadas : horaDeLaRejilla(cuando);
    const espera = hora == null ? 0 : Math.max(0, (hora - ahoraEnAudio() - MARGEN_DE_DESPERTAR_S) * 1000);
    if (espera < 1) {
      tocarNotaYa(indice, true, timbre, deslizada, idDelMovil, hora);
      if (deslizada) finDelRoce.set(clave, Date.now() + ROCE_MINIMO_MS);
      return;
    }
    const nueva = { temporizador: 0, soltada: false, timbre, idDelMovil, tecla: indice, hora };
    nueva.temporizador = setTimeout(() => sonarPendiente(clave), espera);
    pendientes.set(clave, nueva);
  }

  /** `horaDeAudio`: la de la rejilla en que debe empezar (null = en el acto). */
  let notasEnLaReservaDeLaRadio = 0;   // para las sondas: teclas que en la radio sonaron con la voz de reserva
  /**
   * CON LA RADIO no hay instrumento del panel que se oiga (15-11, medido: «✨ Por defecto», o el sonido elegido aún
   * cargando, caían en startInstrumentNote y la tecla sonaba muda): el piano propio y, si aún no está, la voz del
   * omnichord, que suena por la radio y se apaga sola. Devuelve false sin radio (sigue la ruta de siempre).
   */
  function tocarEnLaRadio(midi, clave, timbre, idDelMovil, horaDeAudio, enElFuturo) {
    const radio = laRadio();
    if (!radio) return false;
    const nivel = timbre && Number.isFinite(timbre.nivel) ? timbre.nivel : 0.7;
    const velocidad = timbre && Number.isFinite(timbre.velocidad) ? timbre.velocidad : 0.8;
    const sonidoPropio = window.MandoTecladoSonido;
    if (sonidoPropio && sonidoPropio.tocar(midi, 'piano', nivel, velocidad, null, timbre ? timbre.origen : idDelMovil, horaDeAudio, { canalDe: 'teclado', movil: idDelMovil })) {
      midisConSonidoPropio.add(midi);
      if (enElFuturo) programadas.set(clave, { hora: horaDeAudio, temporizador: 0, arrancarYa: null });
      return true;
    }
    const omnichord = mando() && mando().omnichord;
    if (omnichord && typeof omnichord.tocar === 'function') omnichord.tocar(radio.ctx, midi, nivel, velocidad, Number.isFinite(horaDeAudio) ? horaDeAudio : radio.ctx.currentTime);
    notasEnLaReservaDeLaRadio += 1;
    return true;
  }
  /** Se suelta una tecla del mando (sacado de tocarNotaYa el 2026-11-18, sin cambiar una línea). */
  function apagarTecla(clave) {
    // Lo que quedara programado de esta tecla ya no vale: su temporizador no debe arrancar otra nota después.
    const programada = programadas.get(clave);
    if (programada) {
      clearTimeout(programada.temporizador);
      programadas.delete(clave);
    }
    // Se suelta el midi que sonó al pulsar esta tecla, aunque la octava haya cambiado desde entonces.
    const midiQueSono = midiDeTecla.get(clave);
    if (midiQueSono === undefined) return;
    midiDeTecla.delete(clave);
    soltarClave(clave, midiQueSono, "soltar la nota del mando al apagarla");
  }
  function tocarNotaYa(tecla, on, timbre, deslizada, idDelMovil, horaDeAudio) {
    const indice = acotarTecla(tecla);
    if (indice === null) return; // tecla fuera del teclado del mando: se ignora
    const clave = claveDe(idDelMovil, indice);

    if (on !== true) { apagarTecla(clave); return; }

    if (midiDeTecla.has(clave)) return; // ya suena: no se repite el ataque
    if (typeof window.startInstrumentNote !== "function") return;

    // La misma cuenta que el teclado de Ravero: la octava es de él, no del mando.
    const st = typeof state !== "undefined" ? state : {};
    const octava = Number(st.instrumentOctave);
    const midi = 12 * ((Number.isFinite(octava) ? octava : 3) + 1) + indice; // cromático, como el teclado de Ravero: tecla = semitono
    if (midi < 0 || midi > 127) return;
    // Otro móvil ya tiene ese midi sonando: este se suma a la nota (sin otro ataque) y callará cuando suelten los dos.
    if (notasDelMando.has(midi)) {
      notasDelMando.get(midi).add(clave);
      midiDeTecla.set(clave, midi);
      return;
    }

    // Tope: la más vieja se suelta antes de encender otra.
    if (midiDeTecla.size >= MAXIMO_NOTAS_DEL_MANDO) {
      const [claveMasVieja, midiMasViejo] = midiDeTecla.entries().next().value;
      midiDeTecla.delete(claveMasVieja);
      soltarClave(claveMasVieja, midiMasViejo, "soltar la nota más vieja del mando (tope)");
    }
    // Como el teclado: despertar el audio si aún no lo está (la primera nota es un gesto).
    if (typeof window.warmupAudioFromUserGesture === "function") {
      try {
        window.warmupAudioFromUserGesture();
      } catch (e) {
        // Sin audio no hay nota, pero el mando sigue vivo.
        window.RedDeFallos?.avisar(e, "despertar el audio al tocar una nota del mando");
      }
    }
    notasDelMando.set(midi, new Set([clave]));
    midiDeTecla.set(clave, midi);
    // Lo que toca puede volver como tema (src/sesion/tema-del-oyente.js); un barrido no es un motivo.
    if (!deslizada) window.TemaDelOyente?.oir(midi);
    const sonidoPropio = window.MandoTecladoSonido;
    const enElFuturo = Number.isFinite(horaDeAudio) && horaDeAudio > ahoraEnAudio() + SUELO_DE_AGENDA;
    if (timbre && sonidoPropio && sonidoPropio.tocar(midi, timbre.sonido, timbre.nivel, timbre.velocidad, timbre.ajustes, timbre.origen, horaDeAudio, { canalDe: 'teclado', movil: idDelMovil })) {
      midisConSonidoPropio.add(midi);
      if (enElFuturo) programadas.set(clave, { hora: horaDeAudio, temporizador: 0, arrancarYa: null });
      return;
    }
    if (tocarEnLaRadio(midi, clave, timbre, idDelMovil, horaDeAudio, enElFuturo)) return;
    const arrancarConElInstrumento = () => {
      const programada = programadas.get(clave);
      if (programada) {
        clearTimeout(programada.temporizador);
        programadas.delete(clave);
      }
      if (midiDeTecla.get(clave) !== midi) return; // la quitó el tope, o el relé murió, antes de su hora
      try {
        // El volumen del móvil (19-11): con un sintetizador en el panel, «✨ Por defecto» no lo oía (medido: 0 dB de 0,15 a 1).
        window.startInstrumentNote(midi, timbre && Number.isFinite(Number(timbre.nivel)) ? Number(timbre.nivel) : undefined);
      } catch (_e) {
        notasDelMando.delete(midi);
        midiDeTecla.delete(clave);
      }
    };
    // startInstrumentNote no admite hora: espera lo que falte hasta la rejilla.
    if (!enElFuturo) {
      arrancarConElInstrumento();
      return;
    }
    const faltaMs = (horaDeAudio - ahoraEnAudio() - SUELO_DE_AGENDA) * 1000;
    programadas.set(clave, { hora: horaDeAudio, temporizador: setTimeout(arrancarConElInstrumento, faltaMs), arrancarYa: arrancarConElInstrumento });
  }

  // El banco de la txalaparta se carga en cuanto hay audio, no con el primer golpe: si no estaba
  // cargado, ese golpe salía por el sintetizador de reserva (una guitarra a 33 Hz, inaudible).
  // preloadInstrumentBanks no cambia el instrumento activo ni corta las precargas del estilo.
  // (15-11: pedido UNA vez, si la caché lo expulsaba con la canción ya no volvía; ahora MandoTecladoSonido.pedirBanco lo vuelve a pedir)
  function precargarTxalaparta() {
    // Con la radio, se decodifica en su reproductor: el audioCtx global puede ser un offline ya terminado (13-11).
    const ctxDelMotor = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
    tablas()?.precargarLaMadera((laRadio() && laRadio().ctx) || ctxDelMotor, Boolean(ctxDelMotor));
  }

  let bucle = 0;
  function animar() {
    bucle = 0;
    if (!mando()) return; // sin mando el bucle se para solo (no hay a quién servir)
    try {
      precargarTxalaparta();
      drenarGolpes(); drenarDisparos();
      seguirRedobles();
    } catch (e) { window.RedDeFallos?.avisar(e, 'un paso del bucle del mando'); } // un golpe que falla no puede dejar el mando sordo hasta recargar
    // El paso lo da el puente: con Ravero en segundo plano sigue (temporizador), y los pads suenan.
    bucle = mando().alSiguientePaso(animar);
  }

  // API que consume el motor (run-bar.js lee desvioDeTempo) y la sonda E2E, y el drenaje de
  // golpes. Solo con el mando encendido: sin él, ni global ni bucle.
  function iniciar() {
    window.MandoInstrumento = {
      desvioDeTempo: desvioDeTempo,
      moverVolumen: moverVolumen,
      volumenEnPorcentaje: volumenEnPorcentaje,
      // La escala de los instrumentos del móvil: con la radio, la del compás que SUENA (15-11, MandoMovil.loQueSuena);
      // `escalaDelMotor`, la del compás que compone el motor (la foto que guarda la radio al renderizar).
      escalaViva: () => {
        const suena = window.MandoMovil && typeof window.MandoMovil.loQueSuena === 'function' ? window.MandoMovil.loQueSuena() : null;
        return suena && suena.escala ? { tonica: suena.escala.tonica, grados: suena.escala.grados.slice() } : escalaViva();
      },
      escalaDelMotor: escalaViva,
      notasEnLaReservaDeLaRadio: () => notasEnLaReservaDeLaRadio,
      tocarNota: tocarNota,
      soltarNotas: soltarNotas,
      __momentoDelToque: momentoDelToque, // solo para las sondas
      momentoDelToque: momentoDelToque,   // la percusión del mando (mando-percusion.js, 09-11): sus golpes caen en la misma rejilla
      __txalapartaPropia: () => ({ cargada: Boolean(tablas() && tablas().cargada()), golpes: golpesPropios, ultimos: ultimosGolpesPropios.slice(), refuerzo: refuerzoDelEstilo(typeof audioCtx !== 'undefined' ? audioCtx : null), mezclaDb: mando() && mando().refuerzoDeLaMezcla ? mando().refuerzoDeLaMezcla.nivelDb() : null }), // sondas
    };
    if (mando() && typeof mando().alSiguientePaso === 'function') {
      bucle = mando().alSiguientePaso(animar);
    }
  }

  // §0 (relajado el 28-09): lo de arriba solo DEFINE. Con ?mando= se publica al cargar; sin él,
  // cuando alguien pulsa «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

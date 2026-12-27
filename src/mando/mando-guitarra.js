/**
 * MANDO MÓVIL — LA GUITARRA: RASGUEAR, PALANCA Y PEDALERA (2026-11-13)
 * =====================================================================
 * El usuario: «añadir como instrumentos eléctrica y bajo… dale, y añádele palancas y efectos». El teclado ya
 * tenía sonido de guitarra, pero una guitarra no se toca con teclas: aquí se pisa un acorde y se rasguea.
 *
 *   {tipo:"guitarra", cuerda, gesto, velocidad, nivel, sonido, acorde?, quintas?, apagada?, pedales?, t, retraso}
 *     cuerda   0..5, de la sexta (Mi grave) a la primera (Mi agudo), como se ven mirando la guitarra
 *     gesto    un número por pasada del dedo: la primera cuerda de la pasada va a su semicorchea (como la
 *              txalaparta) y las demás guardan la separación que hizo el dedo, así el rasgueo suena a rasgueo
 *     acorde   el botón pisado (0..11, raíz primero); sin él, el que suena al LLEGAR (como el omnichord)
 *     quintas  la «quinta» del rock: raíz, quinta y octava en las tres cuerdas graves, el resto calla
 *     apagada  con la palma: la nota se corta enseguida y suena más oscura
 *     sola     🎯 el riff (15-11): solo la nota del bajo (la raíz), las demás cuerdas callan
 *     midi     🎸 el solo (17-11): la nota exacta que pisa el dedo en el mástil (la escoge el móvil en la escala)
 *     ligado   🔨 hammer-on, pull-off o slide (17-11): la nota cambia sin púa: suena ya (no espera a la rejilla), más
 *              suave y sin el tic de la púa, y corta la anterior de la cuerda
 *     pedales  los que están encendidos: "distorsion", "metal", "wah", "chorus", "tremolo", "eco", "muelles", "acople"
 *   {tipo:"guitarra", palanca}   −1..1: la palanca de trémolo; hundirla baja hasta 5 semitonos, tirar sube 2
 *   {tipo:"guitarra", estirar}   0..1: 🎵 el dedo del acorde estira la cuerda (17-11), hasta un tono; se suma a la palanca
 *   {tipo:"guitarra", wah}       0..1: 📱 el wah con el móvil (15-11); mientras llega, el wah no se abre solo
 *   {tipo:"guitarra", raspado, largo?}   0..1: 🪒 la púa arrastrada por las cuerdas graves (15-11, el gesto horizontal)
 *   {tipo:"guitarra", roce}              0..1: 🪒 el raspado VIVO (25-12): suena mientras el dedo se mueve, a su velocidad;
 *                                        0 lo corta (el dedo se para o se levanta). Capacidad «roce-vivo».
 *   {tipo:"guitarra", apagar, cuerda}    🎸 el dedo del solo que se levanta (17-11): calla SOLO esa cuerda
 *   {tipo:"guitarra", apagar, mano?}     ✋ parar la vibración (15-11): soltar el acorde (los dedos dejan de pisar) o la mano
 *                                        apoyada en las cuerdas (`mano`: con su golpe sordo grabado); lo que suena calla
 *
 * EL ROCE (15-11, «¿se podría imitar el roce de las cuerdas como en una guitarra de verdad?»): cada cuerda lleva el tic
 * de la púa y, al cambiar de acorde con cuerdas sonando, suena el chirrido de los dedos justo antes del acorde nuevo.
 * Los tres ruidos son de RoceDeGuitarra (src/audio/roce-de-guitarra.js) y entran por la pedalera: también distorsionan.
 *
 * LOS RIFFS (15-11, «mejorar efectos de la guitarra para poder hacer riffs»): la distorsión pasa a ser un ampli de
 * verdad (pasa-altos antes, para que el grave no embarre; recorte asimétrico, que da los armónicos pares de una
 * válvula; y una pantalla de 4×12 al final, sin el chisporroteo de arriba) y llega el 🤘 Metal: dos etapas de
 * recorte con mucha más ganancia y los medios recortados. Con ✋ la palma, el chug apretado del metal.
 *
 * MÁS REAL (17-11, «para que parezca lo más realista»):
 *   · 🎵 estirar: el dedo que pisa el acorde, empujado, sube la nota hasta un tono (el «bending»); meneado, vibrato.
 *   · 〽️ trémolo: el volumen late en corcheas al tempo de la canción, como el trémolo de un ampli de válvulas.
 *   · 🏛 muelles: la reverb de muelles del ampli de surf; su respuesta se fabrica aquí (ecos de ida y vuelta del muelle,
 *     cada uno un «drip» que baja de agudo a grave, y una cola difusa).
 *   · 🌀 acople: la última cuerda que suena, si nadie la para, empieza a cantar en su armónico al cabo de un segundo y
 *     sigue sonando (la cuerda aguanta ACOPLE_SEGUNDOS_DE_CUERDA): el ampli que realimenta la guitarra. Entra por la
 *     pedalera, así que con distorsión se ensucia como el de verdad; sigue a la palanca y al estirón.
 *
 * Suena con el sonido propio del teclado (mando-teclado-sonido.js: la eléctrica limpia o la acústica) por
 * una pedalera por móvil que acaba en la salida del teclado. Las cuerdas son punteadas y se apagan solas.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const CUERDAS_AL_AIRE = [40, 45, 50, 55, 59, 64];   // Mi2 La2 Re3 Sol3 Si3 Mi4: la afinación de siempre
  const TRASTES_DEL_ACORDE = 4;                      // las formas abiertas: ninguna nota más allá del 4.º traste
  const SEGUNDOS_DE_CUERDA = 4;                      // una cuerda suelta suena esto y se apaga
  const SEGUNDOS_APAGADA = 0.16;                     // con la palma
  const CENTS_HUNDIDA = 500;                         // la palanca abajo del todo
  const CENTS_TIRADA = 200;                          // arriba del todo
  const SONIDOS = ['electrica', 'guitarra', 'guitarra-espanola', 'guitarra-flamenca', 'guitarra-de-jazz', 'ukelele', 'banjo', 'saz', 'sitar'];
  // OTROS INSTRUMENTOS DE PÚA, CON EL MISMO GESTO (26-12). El móvil pinta seis cuerdas; aquí cada uno tiene las suyas, en
  // las de más arriba, y las que le faltan callan. Sin bordón (la afinación del ukelele y la del banjo no va de grave a
  // agudo): cada cuerda da la nota del acorde más cercana, que es como se pisan. Alturas dentro de lo que trae cada banco.
  const AFINACION_PROPIA = {
    ukelele: [null, null, 67, 60, 64, 69],   // Sol Do Mi La
    banjo: [null, 67, 50, 55, 59, 62],       // Sol agudo (la quinta cuerda) y Re Sol Si Re
    saz: [null, null, null, 57, 50, 55],     // La Re Sol, tres órdenes
    sitar: [null, null, 57, 62, 69, 74],     // la de tocar, y las de acompañar en octavas y quintas
  };
  // Niveles a la salida de cada saturado, para que pisar el pedal no pegue un salto de volumen (medidos el 15-11
  // con validate:mando:guitarra frente a la limpia).
  const NIVEL_DE_LA_DISTORSION = 0.3;
  // CADA CUERDA, MÁS BAJA QUE UNA TECLA (15-11): el sonido del teclado iguala cada voz para que una nota suelta suene
  // llena (pico hasta 1,4), pero un rasgueo son SEIS voces a la vez: la limpia llegaba a 3,5 de pico en el máster y
  // aplastaba el limitador (la canción entera se hundía con cada rasgueo). Con esto, un rasgueo ronda 1,2.
  const NIVEL_POR_CUERDA = 0.35;
  // …PERO UNA NOTA SUELTA NO ES UN RASGUEO (2026-12-26, el usuario: «la guitarra española del mando suena bastante
  // baja»). Medido de punta a punta, sin música: las guitarras salen parejas entre sí (rasgueo de la española −20,5 dB,
  // eléctrica −21,1), pero la nota del solo sale a −25: nueve decibelios por debajo de una tecla, porque paga la rebaja
  // pensada para seis cuerdas a la vez. En el solo y en el riff de una sola cuerda, +4 dB (pico medido 0,35 → ~0,55,
  // lejos del limitador). Solo en limpio: con 🔥 o 🤘 el saturador ya iguala el nivel y más entrada solo ensuciaría.
  const NIVEL_DE_LA_NOTA_SUELTA = 1.6;
  // EL VOLUMEN, A LA SALIDA DE LA PEDALERA (19-11, «el volumen de la guitarra no parece funcionar: aunque lo suba o lo
  // baje suena igual»). Entraba en las cuerdas, ANTES de la distorsión, y la distorsión lo aplasta: medido, de 0,15 a 1
  // la eléctrica con 🔥 subía 2,7 dB y con 🤘 0,8. Ahora la pedalera recibe siempre lo mismo (el 0,7 de siempre, así
  // que suena y ensucia igual que antes) y el regulador es el volumen del ampli, al final: a 0,7 nada cambia.
  const NIVEL_DE_ENTRADA = 0.7;
  const NIVEL_DEL_METAL = 0.22;
  // En cadena, en este orden; el acople no es un efecto de la cadena, es la cuerda realimentada (va por la entrada).
  const PEDALES_EN_CADENA = ['distorsion', 'metal', 'wah', 'chorus', 'tremolo', 'eco', 'muelles'];
  const PEDALES = [...PEDALES_EN_CADENA, 'acople'];
  const CENTS_DEL_ESTIRON = 200;          // 🎵 un tono: el estirón de siempre en un solo
  const TREMOLO_CENTRO = 0.65;            // 〽️ el volumen late entre 0,3 y 1
  const TREMOLO_HONDURA = 0.35;
  const MUELLES_SEGUNDOS = 2.4;
  const MUELLES_IDA_Y_VUELTA_S = [0.029, 0.0335];   // dos muelles, uno por canal: ni igual ni a la vez
  const MUELLES_MEZCLA = 0.45;
  const ACOPLE_ESPERA_S = 1.0;            // 🌀 lo que tarda en empezar a cantar
  const ACOPLE_SUBIDA_S = 0.8;            // constante de tiempo de la subida
  const NIVEL_DEL_ACOPLE = 0.12;
  const ACOPLE_SEGUNDOS_DE_CUERDA = 12;   // con acople, la cuerda no se apaga sola a los cuatro segundos
  const ACOPLE_VIBRATO_HZ = 5.2;
  const ACOPLE_VIBRATO_CENTS = 9;
  const MIDI_MINIMO_DEL_SOLO = 36;        // 🎸 el solo: lo que pide el móvil, dentro de lo que da una guitarra
  const MIDI_MAXIMO_DEL_SOLO = 96;
  const SEGUNDOS_DEL_LIGADO = 0.015;      // 🔨 la nota de antes se corta casi en seco: el dedo ya pisa otro traste
  const FUERZA_DEL_LIGADO = 0.55;         // sin púa, más suave
  const MS_DEL_WAH_A_MANO = 1500;   // tras el último wah del móvil, el automático sigue quieto este rato

  const porMovil = new Map();   // origen → { pedalera, gesto, horaDelGesto, tDelGesto, palanca, cuerdas: Map(cuerda → {midi, temporizador}) }

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  function teclado() { return window.MandoTecladoSonido; }

  function acordeValido(acorde) {
    if (!Array.isArray(acorde) || acorde.length < 2 || acorde.length > 6) return null;
    return acorde.every((nota) => Number.isInteger(nota) && nota >= 0 && nota < 12) ? acorde : null;
  }

  /** El acorde que suena; sin banda que lo publique, el de reposo de la tonalidad (como el omnichord). */
  function acordeVivo() {
    const voz = puente() && puente().voz;
    if (!voz) return null;
    return voz.acorde() || voz.notasDelRobot().slice(0, -1).map((nota) => nota % 12);
  }

  const traste = (nota, alAire) => (((nota - alAire) % 12) + 12) % 12;

  /**
   * Lo que suena en cada cuerda (midi, o null si calla). El bajo es la raíz en la cuerda más grave que la tenga
   * cerca (las de debajo callan, como en un La menor); las demás, la nota del acorde más cercana a la cuerda al aire.
   */
  function digitacion(acorde, quintas, sola, sonido) {
    const raiz = acorde[0];
    const propias = AFINACION_PROPIA[sonido];
    if (propias) {
      const notasQueValen = sola ? [raiz] : (quintas ? [raiz, (raiz + 7) % 12] : acorde);
      const primera = propias.findIndex((alAire) => alAire !== null);
      return propias.map((alAire, cuerda) => (alAire === null || (sola && cuerda !== primera) ? null
        : alAire + Math.min(...notasQueValen.map((nota) => traste(nota, alAire)))));
    }
    const cuerdaDelBajo = [0, 1, 2].find((cuerda) => traste(raiz, CUERDAS_AL_AIRE[cuerda]) <= TRASTES_DEL_ACORDE) ?? 0;
    const notas = CUERDAS_AL_AIRE.map(() => null);
    const bajo = CUERDAS_AL_AIRE[cuerdaDelBajo] + traste(raiz, CUERDAS_AL_AIRE[cuerdaDelBajo]);
    if (sola) {
      notas[cuerdaDelBajo] = bajo;   // 🎯 el riff de una nota: la raíz, y nada más
      return notas;
    }
    if (quintas) {
      // La quinta del rock: raíz, quinta y octava, una por cuerda desde la del bajo.
      [0, 7, 12].forEach((intervalo, indice) => { notas[cuerdaDelBajo + indice] = bajo + intervalo; });
      return notas;
    }
    notas[cuerdaDelBajo] = bajo;
    for (let cuerda = cuerdaDelBajo + 1; cuerda < CUERDAS_AL_AIRE.length; cuerda += 1) {
      const alAire = CUERDAS_AL_AIRE[cuerda];
      notas[cuerda] = alAire + Math.min(...acorde.map((nota) => traste(nota, alAire)));
    }
    return notas;
  }

  function centsDeLaPalanca(valor) {
    const palanca = Math.max(-1, Math.min(1, Number(valor) || 0));
    return palanca < 0 ? palanca * CENTS_HUNDIDA : palanca * CENTS_TIRADA;
  }

  /** Lo que dobla todo lo de un móvil: la palanca más el estirón del dedo del acorde. */
  function centsDelMovil(movil) {
    return centsDeLaPalanca(movil.palanca) + (movil.estiron || 0) * CENTS_DEL_ESTIRON;
  }

  // --- la pedalera: distorsión → wah → chorus → eco, cada uno con su paso directo ----------------------------

  /**
   * La curva de recorte: `dureza` es cuánto aprieta la tangente; `asimetria` desplaza el punto de trabajo como una
   * válvula polarizada (recorta antes un semiciclo que el otro: armónicos pares, el calor del ampli). Se resta el
   * desplazamiento para que el silencio siga en cero y se normaliza para que el pico sea 1.
   */
  function curvaDeSaturacion(dureza, asimetria) {
    const puntos = 4096;
    const curva = new Float32Array(puntos);
    const centro = Math.tanh(asimetria);
    const tope = Math.max(Math.abs(Math.tanh(dureza + asimetria) - centro), Math.abs(Math.tanh(-dureza + asimetria) - centro));
    for (let indice = 0; indice < puntos; indice += 1) {
      const x = indice / (puntos - 1) * 2 - 1;
      curva[indice] = (Math.tanh(dureza * x + asimetria) - centro) / tope;
    }
    return curva;
  }

  function filtro(ctx, tipo, frecuencia, q, ganancia) {
    const nodo = ctx.createBiquadFilter();
    nodo.type = tipo;
    nodo.frequency.value = frecuencia;
    if (q !== undefined) nodo.Q.value = q;
    if (ganancia !== undefined) nodo.gain.value = ganancia;
    return nodo;
  }

  function saturador(ctx, dureza, asimetria) {
    const nodo = ctx.createWaveShaper();
    nodo.curve = curvaDeSaturacion(dureza, asimetria);
    nodo.oversample = '4x';
    return nodo;
  }

  function ganancia(ctx, valor) {
    const nodo = ctx.createGain();
    nodo.gain.value = valor;
    return nodo;
  }

  /** La pantalla: un 4×12 no da nada por encima de ~5 kHz ni por debajo de ~80 Hz, y tiene su pico de presencia. */
  function pantalla(ctx, entrada, agudos) {
    return entrada
      .connect(filtro(ctx, 'highpass', 80, 0.7))
      .connect(filtro(ctx, 'peaking', 2400, 1.1, 3))
      .connect(filtro(ctx, 'lowpass', agudos, 0.9))
      .connect(filtro(ctx, 'lowpass', agudos * 1.3, 0.6));
  }

  /**
   * Un pedal: entrada → (seco | efecto → mojado) → salida. `sustituye`: apagado deja pasar el seco; encendido, solo el efecto.
   *
   * EL PEDAL APAGADO NO TRABAJA (2026-11-22, el usuario: «cuando toco desde el mando sufre bastante con los géneros más
   * completos»). Antes la guitarra entraba SIEMPRE en los siete efectos y el apagado solo tenía `mojado` a 0: Chrome
   * procesa lo que llega a la salida aunque su ganancia sea cero, así que cada rasgueo limpio pagaba los dos saturadores
   * 4x del metal, el de la distorsión, la convolución de los muelles y una quincena de filtros que no se oían. Ahora el
   * efecto apagado se queda sin entrada en cuanto acaba su fundido (`envio` desconectado): con la entrada en silencio
   * el navegador deja de calcular sus nodos (el eco y los muelles apuran antes su cola, que ya era muda).
   * Encender conecta ANTES de abrir el fundido: se oye lo mismo que antes. Solo cambia que al pisar el eco o los muelles
   * no repiten lo tocado el segundo anterior, mientras estaban apagados y mudos: como un pedal de verdad.
   */
  const FUNDIDO_DEL_PEDAL_S = 0.02;
  const DESCONECTAR_TRAS_APAGAR_MS = 250;   // 12 constantes de tiempo: el mojado ya está por debajo de −100 dB
  function crearPedal(ctx, sustituye, montarEfecto) {
    const entrada = ctx.createGain();
    const salida = ctx.createGain();
    const seco = ctx.createGain();
    const mojado = ctx.createGain();
    const envio = ctx.createGain();
    mojado.gain.value = 0;
    entrada.connect(seco).connect(salida);
    const efecto = montarEfecto(envio);
    efecto.connect(mojado).connect(salida);
    let conectado = false;
    let desconexionPendiente = 0;
    return {
      entrada,
      salida,
      poner(encendido) {
        const ahora = ctx.currentTime;
        clearTimeout(desconexionPendiente);
        desconexionPendiente = 0;
        if (encendido && !conectado) { entrada.connect(envio); conectado = true; }
        mojado.gain.setTargetAtTime(encendido ? 1 : 0, ahora, FUNDIDO_DEL_PEDAL_S);
        if (sustituye) seco.gain.setTargetAtTime(encendido ? 0 : 1, ahora, FUNDIDO_DEL_PEDAL_S);
        if (!encendido && conectado) {
          desconexionPendiente = setTimeout(() => {
            desconexionPendiente = 0;
            try { entrada.disconnect(envio); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mando-guitarra: pedal ya suelto'); }
            conectado = false;
          }, DESCONECTAR_TRAS_APAGAR_MS);
        }
      },
      trabajando: () => conectado,
    };
  }

  /** 🔥 El crunch: un ampli empujado. Pasa-altos antes (el grave no embarra el acorde), una etapa asimétrica, pantalla. */
  function montarDistorsion(ctx, entrada) {
    const recortado = entrada
      .connect(filtro(ctx, 'highpass', 110, 0.7))
      .connect(ganancia(ctx, 9 / NIVEL_POR_CUERDA))   // la cuerda llega más baja (NIVEL_POR_CUERDA): el empuje lo repone
      .connect(saturador(ctx, 2.6, 0.35));
    const nivel = ganancia(ctx, NIVEL_DE_LA_DISTORSION);
    pantalla(ctx, recortado, 4800).connect(nivel);
    return nivel;
  }

  /**
   * 🤘 El metal: un pasa-altos más alto (el chug apretado, sin bola de grave), dos etapas de recorte con mucha más
   * ganancia, los medios recortados (el «scoop») y la pantalla, que se come el chisporroteo.
   */
  function montarMetal(ctx, entrada) {
    const recortado = entrada
      .connect(filtro(ctx, 'highpass', 170, 0.8))
      .connect(ganancia(ctx, 22 / NIVEL_POR_CUERDA))
      .connect(saturador(ctx, 4, 0.25))
      .connect(filtro(ctx, 'lowpass', 7000, 0.7))
      .connect(ganancia(ctx, 3))
      .connect(saturador(ctx, 3, 0.1))
      .connect(filtro(ctx, 'peaking', 650, 0.9, -8))
      .connect(filtro(ctx, 'lowshelf', 140, 0.7, 4));
    const nivel = ganancia(ctx, NIVEL_DEL_METAL);
    pantalla(ctx, recortado, 5200).connect(nivel);
    return nivel;
  }

  function montarWah(ctx, entrada, filtroDelWah) {
    filtroDelWah.type = 'bandpass';
    filtroDelWah.Q.value = 3.5;
    filtroDelWah.frequency.value = 500;
    const compensa = ctx.createGain();
    compensa.gain.value = 2.2;
    entrada.connect(filtroDelWah).connect(compensa);
    return compensa;
  }

  function montarChorus(ctx, entrada, osciladores) {
    const retraso = ctx.createDelay(0.05);
    retraso.delayTime.value = 0.018;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.9;
    const hondura = ctx.createGain();
    hondura.gain.value = 0.003;
    lfo.connect(hondura).connect(retraso.delayTime);
    lfo.start();
    osciladores.push(lfo);
    const mezcla = ctx.createGain();
    mezcla.gain.value = 0.6;
    entrada.connect(retraso).connect(mezcla);
    return mezcla;
  }

  function montarEco(ctx, entrada, retraso) {
    const realimentacion = ctx.createGain();
    realimentacion.gain.value = 0.38;
    const mezcla = ctx.createGain();
    mezcla.gain.value = 0.4;
    entrada.connect(retraso);
    retraso.connect(realimentacion).connect(retraso);
    retraso.connect(mezcla);
    return mezcla;
  }

  /** 〽️ El trémolo del ampli: un VCA que late con un seno; su frecuencia la pone afinarAlTempo. */
  function montarTremolo(ctx, entrada, osciladores, lfoDelTremolo) {
    const vca = ganancia(ctx, TREMOLO_CENTRO);
    const hondura = ganancia(ctx, TREMOLO_HONDURA);
    lfoDelTremolo.type = 'sine';
    lfoDelTremolo.frequency.value = 4;
    lfoDelTremolo.connect(hondura).connect(vca.gain);
    lfoDelTremolo.start();
    osciladores.push(lfoDelTremolo);
    entrada.connect(vca);
    return vca;
  }

  /**
   * 🏛 La respuesta de un muelle: el golpe va y vuelve por el muelle (cada ida y vuelta, más flojo) y cada llegada es un
   * «drip» —el muelle es dispersivo: los agudos llegan antes que los graves—, sobre una cola de ruido que se apaga.
   */
  const respuestasDeMuelle = new WeakMap();
  function respuestaDeMuelle(ctx) {
    if (respuestasDeMuelle.has(ctx)) return respuestasDeMuelle.get(ctx);
    const frecuenciaDeMuestreo = ctx.sampleRate;
    const largo = Math.round(MUELLES_SEGUNDOS * frecuenciaDeMuestreo);
    const buffer = ctx.createBuffer(2, largo, frecuenciaDeMuestreo);
    let semilla = 12345;
    const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296 * 2 - 1; };
    const DRIP_S = 0.024;
    for (let canal = 0; canal < 2; canal += 1) {
      const datos = buffer.getChannelData(canal);
      for (let indice = 0; indice < largo; indice += 1) {
        datos[indice] = azar() * 0.18 * Math.exp(-(indice / frecuenciaDeMuestreo) / 0.6);
      }
      const idaYVuelta = MUELLES_IDA_Y_VUELTA_S[canal];
      for (let llegada = 0, cuando = 0.008 + canal * 0.003; cuando < MUELLES_SEGUNDOS - DRIP_S; llegada += 1, cuando += idaYVuelta) {
        const fuerza = 0.85 ** llegada;
        if (fuerza < 0.01) break;
        const desde = Math.round(cuando * frecuenciaDeMuestreo);
        const muestrasDelDrip = Math.round(DRIP_S * frecuenciaDeMuestreo);
        let fase = 0;
        for (let paso = 0; paso < muestrasDelDrip && desde + paso < largo; paso += 1) {
          const avance = paso / muestrasDelDrip;
          const frecuencia = 3800 * (250 / 3800) ** avance;   // de agudo a grave
          fase += 2 * Math.PI * frecuencia / frecuenciaDeMuestreo;
          const ventana = Math.sin(Math.PI * avance) ** 2;
          datos[desde + paso] += fuerza * ventana * Math.sin(fase);
        }
      }
    }
    respuestasDeMuelle.set(ctx, buffer);
    return buffer;
  }

  function montarMuelles(ctx, entrada) {
    const convolucion = ctx.createConvolver();
    convolucion.buffer = respuestaDeMuelle(ctx);
    const mezcla = ganancia(ctx, MUELLES_MEZCLA);
    entrada
      .connect(filtro(ctx, 'highpass', 220, 0.7))
      .connect(convolucion)
      .connect(filtro(ctx, 'lowpass', 4200, 0.7))
      .connect(mezcla);
    return mezcla;
  }

  function crearPedalera(ctx, origen) {
    const filtroDelWah = ctx.createBiquadFilter();
    const retrasoDelEco = ctx.createDelay(2);
    const lfoDelTremolo = ctx.createOscillator();
    const osciladores = [];
    const pedales = {
      distorsion: crearPedal(ctx, true, (entrada) => montarDistorsion(ctx, entrada)),
      metal: crearPedal(ctx, true, (entrada) => montarMetal(ctx, entrada)),
      wah: crearPedal(ctx, true, (entrada) => montarWah(ctx, entrada, filtroDelWah)),
      chorus: crearPedal(ctx, false, (entrada) => montarChorus(ctx, entrada, osciladores)),
      tremolo: crearPedal(ctx, true, (entrada) => montarTremolo(ctx, entrada, osciladores, lfoDelTremolo)),
      eco: crearPedal(ctx, false, (entrada) => montarEco(ctx, entrada, retrasoDelEco)),
      muelles: crearPedal(ctx, false, (entrada) => montarMuelles(ctx, entrada)),
    };
    PEDALES_EN_CADENA.reduce((anterior, nombre) => {
      if (anterior) anterior.salida.connect(pedales[nombre].entrada);
      return pedales[nombre];
    }, null);
    const ultimo = pedales[PEDALES_EN_CADENA[PEDALES_EN_CADENA.length - 1]];
    const volumen = ganancia(ctx, 1);
    // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco. Sin tocarlos, nada cambia.
    const sonidoPropio = puente() && puente().sonidoPropio;
    const salidaDeSiempre = teclado().salida(ctx);
    ultimo.salida.connect(volumen).connect(sonidoPropio ? sonidoPropio.canal(ctx, origen, 'guitarra', salidaDeSiempre) : salidaDeSiempre);
    return { ctx, entrada: pedales.distorsion.entrada, pedales, ultimo, volumen, encendidos: new Set(), filtroDelWah, retrasoDelEco, lfoDelTremolo, osciladores };
  }

  /** El regulador del móvil (0..1) es el volumen del ampli, a la salida: 1 a NIVEL_DE_ENTRADA, como siempre. */
  function ponerVolumen(pedalera, dato, hora) {
    const nivel = Number(dato.nivel);
    if (!Number.isFinite(nivel)) return;
    const ganado = Math.max(0, Math.min(1, nivel)) / NIVEL_DE_ENTRADA;
    if (pedalera.volumenPuesto === ganado) return;
    pedalera.volumenPuesto = ganado;
    pedalera.volumen.gain.setTargetAtTime(ganado, Math.max(pedalera.ctx.currentTime, hora || 0), 0.02);
  }

  function ponerPedales(pedalera, lista) {
    const pedidos = new Set(Array.isArray(lista) ? lista.filter((nombre) => PEDALES.includes(nombre)) : []);
    for (const nombre of PEDALES) {
      if (pedidos.has(nombre) === pedalera.encendidos.has(nombre) || !pedalera.pedales[nombre]) continue;
      pedalera.pedales[nombre].poner(pedidos.has(nombre));
    }
    pedalera.encendidos = pedidos;
  }

  /** El wah automático: se abre con cada rasgueo y se vuelve a cerrar, el «guaa» sin pie. */
  function abrirElWah(pedalera, hora) {
    const frecuencia = pedalera.filtroDelWah.frequency;
    frecuencia.cancelScheduledValues(hora);
    frecuencia.setValueAtTime(380, hora);
    frecuencia.exponentialRampToValueAtTime(2300, hora + 0.12);
    frecuencia.exponentialRampToValueAtTime(450, hora + 0.65);
  }

  /** El eco a corchea con puntillo (tres semicorcheas), el del rock de estadio: sigue al tempo de Ravero. */
  function afinarElEco(pedalera, hora) {
    // Con la radio, el paso de lo que SUENA (su rejilla): el del motor es el del trozo que se renderiza (15-11).
    const donde = puente() && typeof puente().dondeSuena === 'function' ? puente().dondeSuena() : null;
    const pasoDeLaRadio = donde && donde.enRadio && donde.rejilla ? Number(donde.rejilla.paso) : NaN;
    const paso = Number.isFinite(pasoDeLaRadio) && pasoDeLaRadio > 0 ? pasoDeLaRadio
      : (typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0.125);
    if (Number.isFinite(paso) && paso > 0) {
      pedalera.retrasoDelEco.delayTime.setTargetAtTime(Math.min(1.9, paso * 3), hora, 0.05);
      // 〽️ El trémolo, en corcheas (dos semicorcheas por latido).
      pedalera.lfoDelTremolo.frequency.setTargetAtTime(Math.max(1, Math.min(12, 1 / (2 * paso))), hora, 0.05);
    }
  }

  // --- cada móvil ----------------------------------------------------------------------------------------------

  function delMovil(origen, ctx) {
    let movil = porMovil.get(origen);
    if (movil && movil.pedalera.ctx !== ctx) {
      callarMovil(origen);
      movil = null;
    }
    if (!movil) {
      window.RoceDeGuitarra?.prepararBanco(ctx);   // los ruidos grabados (dedos, púa, mano y raspado), desde el primer toque
      movil = { pedalera: crearPedalera(ctx, origen), gesto: null, horaDelGesto: 0, tDelGesto: 0, palanca: 0, estiron: 0, acople: null, cuerdas: new Map(), wahAManoMs: -Infinity, acordeDeLosDedos: null };
      porMovil.set(origen, movil);
    }
    return movil;
  }

  /** Cuándo suena: la primera cuerda de la pasada, en su semicorchea; las demás, a la distancia que puso el dedo. */
  function horaDeLaCuerda(movil, dato, ctx) {
    const ahora = ctx.currentTime;
    const t = Number(dato.t);
    if (dato.gesto !== movil.gesto || !Number.isFinite(t)) {
      const instrumento = window.MandoInstrumento;
      const toque = { t: dato.t, retraso: dato.retraso, llegada: ahora };
      const enLaRejilla = instrumento && typeof instrumento.momentoDelToque === 'function' ? instrumento.momentoDelToque(toque) : null;
      movil.gesto = dato.gesto;
      movil.horaDelGesto = Number.isFinite(enLaRejilla) ? enLaRejilla : ahora;
      movil.tDelGesto = t;
      return { hora: movil.horaDelGesto, empiezaGesto: true };
    }
    const separacion = Math.max(0, Math.min(0.25, (t - movil.tDelGesto) / 1000));
    return { hora: Math.max(ahora + 0.005, movil.horaDelGesto + separacion), empiezaGesto: false };
  }

  /** 🌀 El acople: la cuerda realimentada canta en su armónico (la octava; en las graves, la quinta de la octava). */
  const midiAHz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  function empezarAcople(movil, ctx, cuerda, midi, hora, nivel) {
    pararAcople(movil, 0.05);
    const oscilador = ctx.createOscillator();
    oscilador.type = 'sine';
    oscilador.frequency.value = midiAHz(midi + (midi < 52 ? 19 : 12));
    oscilador.detune.value = centsDelMovil(movil);
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = ACOPLE_VIBRATO_HZ;
    vibrato.connect(ganancia(ctx, ACOPLE_VIBRATO_CENTS)).connect(oscilador.detune);
    const vca = ganancia(ctx, 0);
    vca.gain.setValueAtTime(0, hora);
    vca.gain.setTargetAtTime(NIVEL_DEL_ACOPLE * nivel, hora + ACOPLE_ESPERA_S, ACOPLE_SUBIDA_S);
    oscilador.connect(vca).connect(movil.pedalera.entrada);
    oscilador.start(hora);
    vibrato.start(hora);
    movil.acople = { cuerda, oscilador, vibrato, vca };
    acoples += 1;
  }
  let acoples = 0;
  let ligados = 0;
  function pararAcople(movil, segundos) {
    const acople = movil.acople;
    if (!acople) return;
    movil.acople = null;
    const ctx = movil.pedalera.ctx;
    const ahora = ctx.currentTime;
    const cuanto = Math.max(0.02, Number(segundos) || 0.3);
    acople.vca.gain.cancelScheduledValues(ahora);
    acople.vca.gain.setTargetAtTime(0, ahora, cuanto / 3);
    for (const oscilador of [acople.oscilador, acople.vibrato]) {
      try { oscilador.stop(ahora + cuanto + 0.1); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mando-guitarra: oscilador ya parado'); }
    }
  }

  function soltarCuerda(movil, cuerda, segundos) {
    if (movil.acople && movil.acople.cuerda === cuerda) pararAcople(movil, segundos);
    const sonando = movil.cuerdas.get(cuerda);
    if (!sonando) return;
    clearTimeout(sonando.temporizador);
    movil.cuerdas.delete(cuerda);
    teclado()?.soltar(sonando.midi, segundos);
  }

  function tocarCuerda(dato, origen) {
    const ctx = contexto();
    const sonido = SONIDOS.includes(dato.sonido) ? dato.sonido : 'electrica';
    const cuerda = Number(dato.cuerda);
    if (!ctx || !teclado() || !Number.isInteger(cuerda) || cuerda < 0 || cuerda >= CUERDAS_AL_AIRE.length) return;
    const midiDelSolo = Number(dato.midi);
    const enElSolo = Number.isInteger(midiDelSolo) && midiDelSolo >= MIDI_MINIMO_DEL_SOLO && midiDelSolo <= MIDI_MAXIMO_DEL_SOLO;
    const acorde = acordeValido(dato.acorde) || acordeVivo();
    if (!enElSolo && (!acorde || !acorde.length)) return;
    const midi = enElSolo ? midiDelSolo : digitacion(acorde, dato.quintas === true, dato.sola === true, sonido)[cuerda];
    if (midi === null) return;   // cuerda que calla en esta forma
    const movil = delMovil(origen, ctx);
    ponerPedales(movil.pedalera, dato.pedales);
    const ligado = enElSolo && dato.ligado === true;
    // 🔨 El ligado suena ya: es la mano izquierda, no la púa, y no espera a la rejilla (ni abre gesto nuevo).
    const { hora, empiezaGesto } = ligado ? { hora: ctx.currentTime + 0.005, empiezaGesto: false } : horaDeLaCuerda(movil, dato, ctx);
    const wahAMano = Date.now() - movil.wahAManoMs < MS_DEL_WAH_A_MANO;
    if (empiezaGesto && movil.pedalera.encendidos.has('wah') && !wahAMano) abrirElWah(movil.pedalera, hora);
    if (empiezaGesto) {
      afinarElEco(movil.pedalera, hora);
      if (!enElSolo) cambiarDeAcorde(movil, ctx, hora, acorde, dato);
    }
    soltarCuerda(movil, cuerda, ligado ? SEGUNDOS_DEL_LIGADO : 0.03);   // la cuerda que vuelve a sonar corta lo que sonaba en ella
    // Otra cuerda con esta misma nota (en el solo pasa): el teclado lleva una voz por nota, así que esa cuerda la suelta.
    for (const [otra, sonando] of movil.cuerdas) if (otra !== cuerda && sonando.midi === midi) soltarCuerda(movil, otra, 0.03);
    const apagada = dato.apagada === true;
    const ajustes = apagada ? { apagado: 0.85, brillo: 0.3 } : null;
    const fuerzaPedida = Number.isFinite(Number(dato.velocidad)) ? Math.max(0.2, Math.min(1, Number(dato.velocidad))) : 0.7;
    const fuerza = ligado ? Math.min(fuerzaPedida, FUERZA_DEL_LIGADO) : fuerzaPedida;
    const opciones = { salida: movil.pedalera.entrada, doblable: true, cents: centsDelMovil(movil), colorFijo: true };   // sin la cadena de ruletas del teclado (12-10)
    ponerVolumen(movil.pedalera, dato, hora);
    const enLimpio = !movil.pedalera.encendidos.has('distorsion') && !movil.pedalera.encendidos.has('metal');
    const notaSuelta = (enElSolo || dato.sola === true) && enLimpio;
    const nivelDeLaCuerda = NIVEL_DE_ENTRADA * NIVEL_POR_CUERDA * (notaSuelta ? NIVEL_DE_LA_NOTA_SUELTA : 1);
    if (!ligado) window.RoceDeGuitarra?.pua(ctx, movil.pedalera.entrada, hora, fuerza * NIVEL_DE_ENTRADA);
    else ligados += 1;
    if (!teclado().tocar(midi, sonido, nivelDeLaCuerda, fuerza, ajustes, origen, hora, opciones)) {
      // El banco aún cargando (se pide al abrir la guitarra): la cuerda suena con la voz del omnichord, nunca muda.
      puente().omnichord?.tocar(ctx, midi, Math.max(0, Math.min(1, Number(dato.nivel) || 0.7)), fuerza, hora);
      return;
    }
    const conAcople = !apagada && movil.pedalera.encendidos.has('acople');
    if (conAcople) empezarAcople(movil, ctx, cuerda, midi, hora, NIVEL_DE_ENTRADA);
    const duracion = apagada ? SEGUNDOS_APAGADA : (conAcople ? ACOPLE_SEGUNDOS_DE_CUERDA : SEGUNDOS_DE_CUERDA);
    const espera = Math.max(0, hora - ctx.currentTime) + duracion;
    movil.cuerdas.set(cuerda, { midi, temporizador: setTimeout(() => soltarCuerda(movil, cuerda, apagada ? 0.05 : undefined), espera * 1000) });
  }

  function moverLaPalanca(dato, origen) {
    const ctx = contexto();
    if (!ctx || !teclado()) return;
    const movil = delMovil(origen, ctx);
    movil.palanca = Math.max(-1, Math.min(1, Number(dato.palanca) || 0));
    doblarMovil(movil, origen, ctx);
  }

  /** 🎵 El estirón del dedo del acorde: se suma a la palanca. */
  function estirar(dato, origen) {
    const ctx = contexto();
    if (!ctx || !teclado()) return;
    const movil = delMovil(origen, ctx);
    movil.estiron = Math.max(0, Math.min(1, Number(dato.estirar) || 0));
    doblarMovil(movil, origen, ctx);
  }

  function doblarMovil(movil, origen, ctx) {
    const cents = centsDelMovil(movil);
    teclado().doblar(origen, cents, 0.04);
    if (movil.acople) movil.acople.oscilador.detune.setTargetAtTime(cents, ctx.currentTime, 0.013);
  }

  /**
   * 🤏 Los dedos cambian de acorde: si cambia la forma (acorde, quintas o nota sola) y aún suena alguna cuerda, el
   * chirrido de los dedos resbalando cae justo antes del acorde nuevo (lo que tarda la mano en llegar).
   */
  const ANTES_DEL_ACORDE_S = 0.05;
  function cambiarDeAcorde(movil, ctx, hora, acorde, dato) {
    const forma = acorde.join(',') + (dato.quintas === true ? '5' : '') + (dato.sola === true ? 's' : '');
    const cambia = movil.acordeDeLosDedos !== null && movil.acordeDeLosDedos !== forma;
    movil.acordeDeLosDedos = forma;
    if (!cambia || movil.cuerdas.size === 0) return;
    // Con nota sola (el riff) los dedos resbalan menos: una de cada dos.
    if (dato.sola === true && Math.random() < 0.5) return;
    window.RoceDeGuitarra?.chirrido(ctx, movil.pedalera.entrada, Math.max(ctx.currentTime, hora - ANTES_DEL_ACORDE_S), 0.55 + Math.random() * 0.45);
  }

  /** 🪒 El raspado de púa: suena ya (un raspado no se cuadra en la rejilla, lleva hasta el golpe siguiente). */
  function raspar(dato, origen) {
    const ctx = contexto();
    if (!ctx || !teclado() || !window.RoceDeGuitarra) return;
    const movil = delMovil(origen, ctx);
    ponerPedales(movil.pedalera, dato.pedales);
    window.RoceDeGuitarra.raspado(ctx, movil.pedalera.entrada, ctx.currentTime + 0.005, Number(dato.raspado), dato.largo !== false);
  }

  // 🪒 EL RASPADO VIVO (25-12, «que el roce vaya con el movimiento del dedo y se corte cuando lo levanto»): el móvil
  // manda la velocidad del dedo unas 25 veces por segundo y un 0 al parar. Si el 0 se pierde por el camino, el raspado
  // no se queda colgado: sin noticias en CADUCA_EL_ROCE_MS, se suelta solo.
  const CADUCA_EL_ROCE_MS = 350;
  function soltarElRoce(movil) {
    if (movil.caducaElRoce) clearTimeout(movil.caducaElRoce);
    movil.caducaElRoce = null;
    if (movil.roce) movil.roce.soltar();
    movil.roce = null;
  }
  function rozar(dato, origen) {
    const ctx = contexto();
    if (!ctx || !teclado() || !window.RoceDeGuitarra || typeof window.RoceDeGuitarra.raspadoVivo !== 'function') return;
    const movil = delMovil(origen, ctx);
    const velocidad = Math.max(0, Math.min(1, Number(dato.roce) || 0));
    if (velocidad <= 0) { soltarElRoce(movil); return; }
    ponerPedales(movil.pedalera, dato.pedales);
    if (!movil.roce) { teclado().abrirSalidaSinMusica?.(ctx); movil.roce = window.RoceDeGuitarra.raspadoVivo(ctx, movil.pedalera.entrada); }
    if (!movil.roce) return;
    movil.roce.mover(velocidad);
    if (movil.caducaElRoce) clearTimeout(movil.caducaElRoce);
    movil.caducaElRoce = setTimeout(() => soltarElRoce(movil), CADUCA_EL_ROCE_MS);
  }

  /**
   * ✋ Parar la vibración: todo lo que suena en las cuerdas de ese móvil calla en SEGUNDOS_AL_APAGAR (no en seco: una
   * cuerda tarda un poco en pararse bajo la mano). Con `mano`, además el golpe sordo de la mano contra las cuerdas.
   */
  const SEGUNDOS_AL_APAGAR = 0.08;
  const SEGUNDOS_AL_LEVANTAR = 0.12;   // 🎸 el dedo del solo que suelta el traste: la cuerda se para casi en seco
  function apagar(dato, origen) {
    const ctx = contexto();
    if (!ctx || !teclado()) return;
    const movil = delMovil(origen, ctx);
    const unaCuerda = Number(dato.cuerda);
    if (Number.isInteger(unaCuerda) && unaCuerda >= 0 && unaCuerda < CUERDAS_AL_AIRE.length) {
      soltarCuerda(movil, unaCuerda, SEGUNDOS_AL_LEVANTAR);
      return;
    }
    const sonaban = movil.cuerdas.size;
    for (const cuerda of [...movil.cuerdas.keys()]) soltarCuerda(movil, cuerda, SEGUNDOS_AL_APAGAR);
    pararAcople(movil, SEGUNDOS_AL_APAGAR);
    if (dato.mano === true) window.RoceDeGuitarra?.mano(ctx, movil.pedalera.entrada, ctx.currentTime + 0.003, sonaban ? 0.8 : 0.5);
    apagados += 1;
  }
  let apagados = 0;

  /** 📱 El wah con el móvil: 0 cerrado (350 Hz) … 1 abierto (2,8 kHz), en escala de octavas, como el pedal. */
  function moverElWah(dato, origen) {
    const ctx = contexto();
    if (!ctx || !teclado()) return;
    const movil = delMovil(origen, ctx);
    const apertura = Math.max(0, Math.min(1, Number(dato.wah) || 0));
    movil.wahAManoMs = Date.now();
    const frecuencia = movil.pedalera.filtroDelWah.frequency;
    frecuencia.cancelScheduledValues(ctx.currentTime);
    frecuencia.setTargetAtTime(350 * (2800 / 350) ** apertura, ctx.currentTime, 0.025);
  }

  function recibir(dato) {
    const origen = (dato.origen && dato.origen.id) || null;
    try {
      if (dato.wah !== undefined) moverElWah(dato, origen);
      else if (dato.roce !== undefined) rozar(dato, origen);
      else if (dato.raspado !== undefined) raspar(dato, origen);
      else if (dato.apagar === true) apagar(dato, origen);
      else if (dato.estirar !== undefined) estirar(dato, origen);
      else if (dato.palanca !== undefined) moverLaPalanca(dato, origen);
      else tocarCuerda(dato, origen);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'la guitarra del mando');
    }
  }

  function callarMovil(origen) {
    const movil = porMovil.get(origen);
    if (!movil) return;
    for (const cuerda of [...movil.cuerdas.keys()]) soltarCuerda(movil, cuerda, 0.08);
    soltarElRoce(movil);
    pararAcople(movil, 0.08);
    teclado()?.doblar(origen, 0, 0.05);
    for (const oscilador of movil.pedalera.osciladores) {
      try { oscilador.stop(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mando-guitarra: oscilador de la pedalera ya parado'); }
    }
    try { movil.pedalera.ultimo.salida.disconnect(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mando-guitarra: pedalera ya suelta'); }
    porMovil.delete(origen);
  }

  /** Pánico y relé caído: todas las cuerdas calladas, las palancas en su sitio y el eco cortado. */
  function callar() {
    for (const origen of [...porMovil.keys()]) callarMovil(origen);
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.guitarra = { recibir, soltar: callar };
    p.extensiones['roce-vivo'] = { recibir: () => {}, soltar: () => {} };   // solo para que el móvil sepa que este Ravero lo trae
    p.guitarra = {
      recibir, callar, digitacion, centsDeLaPalanca, cuantos: () => porMovil.size,
      // Para las sondas: qué pedales y qué palanca tiene cada móvil.
      apagados: () => apagados,
      acoples: () => acoples,
      ligados: () => ligados,
      acopleSonando: () => [...porMovil.values()].some((movil) => movil.acople !== null),
      sonando: () => [...porMovil.values()].reduce((suma, movil) => suma + movil.cuerdas.size, 0),
      estado: () => [...porMovil.values()].map((movil) => ({ pedales: [...movil.pedalera.encendidos], trabajando: Object.keys(movil.pedalera.pedales).filter((nombre) => movil.pedalera.pedales[nombre].trabajando()), palanca: movil.palanca, estiron: movil.estiron, tremoloHz: Math.round(movil.pedalera.lfoDelTremolo.frequency.value * 100) / 100, wah: Math.round(movil.pedalera.filtroDelWah.frequency.value) })),
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

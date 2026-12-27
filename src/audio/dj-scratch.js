/**
 * SCRATCH, BACKSPIN Y TAPE STOP — los gestos de plato.
 * ============================================================================
 * Los tres que faltaban de la lista de efectos, y los tres se habían aparcado juntos por
 * la misma razón: "necesitan manipular el búfer de audio". Grabar el máster en un búfer
 * circular para poder rebobinarlo cuesta CPU y memoria TODO EL RATO, aunque el gesto se
 * use una vez cada dos minutos, y en este motor eso ya ha causado microparones antes.
 *
 * Hay dos maneras de hacerlos sin grabar nada:
 *
 *  · TAPE STOP y BACKSPIN — VARISPEED POR DELAY MODULADO. Es la técnica clásica de
 *    estudio, no un truco: si el tiempo de un delay AUMENTA progresivamente, cada muestra
 *    sale más tarde que la anterior y el resultado es exactamente una caída de tono. Un
 *    magnetófono frenando hace eso mismo. Se inserta un delay en el bus, se rampa su
 *    delayTime y el pitch cae de verdad — sobre el audio REAL que esté sonando, no sobre
 *    una imitación.
 *  · SCRATCH — MATERIAL PREGENERADO, RASCADO DE VERDAD. Se sintetiza UNA vez un trozo
 *    corto de "disco" (voz densa con formantes + ruido de superficie) y se reproduce con
 *    playbackRate variable, adelante y atrás, con el corte del crossfader. Lo que se
 *    mueve es el TIEMPO, como en un plato, así que todo el espectro se acelera y se frena
 *    junto. La versión anterior movía la frecuencia de un OSCILADOR de sierra, y eso suena
 *    a sirena: un espectro rígido al que le cambian la altura no es un vinilo rascado.
 *    Sigue sin tocar el audio de la mezcla, que es lo que evita el anillo permanente.
 *
 * El tape stop se dispara SOLO al cerrar un tramo (fin de frase larga o cambio de fase),
 * porque es un gesto que detiene la música: usado a menudo, cansa enseguida.
 *
 * Knobs: window.DJ_SCRATCH = false · DJ_SCRATCH_GAIN (0..2)
 */
(function () {
  'use strict';

  // SOLTAR UN NODO DEL GRAFO, que es lo que cerró las fugas del 2026-09-15.
  // `disconnect()` sobre un nodo ya suelto LANZA, y aquí pasa continuamente: `onended` corre
  // después de que la cadena se haya soltado por otra vía, o dos veces por el mismo nodo
  // compartido. Eso NO es un fallo, así que no va a la RedDeFallos — pintaría al usuario una
  // franja de error por una limpieza normal. Pero tampoco puede seguir siendo un `catch {}`
  // suelto repetido en media docena de sitios: aquí el error se cuenta, y el contador se lee
  // desde consola con window.__djScratch.nodosYaSueltos() si algún día hay que averiguar
  // si el grafo se está soltando por donde creemos.
  let nodosYaSueltos = 0;
  function soltarNodos(...nodos) {
    for (const nodo of nodos) {
      if (!nodo) continue;
      try { nodo.disconnect(); } catch (e) { nodosYaSueltos += 1; }
    }
  }

  const GENEROS_SCRATCH = /^(hiphop|trap|drill|raggamuffin|reggaeton|breakbeat|drumandbass|jungle|dubstep|funk|techno|house|asiandub|dub)$/;
  const GENEROS_TAPE = /^(techno|hardtechno|house|techhouse|edm|trance|dubstep|drumandbass|breakbeat|industrial|trap|drill|hiphop)$/;

  function ganancia() {
    const g = Number(window.DJ_SCRATCH_GAIN);
    return Number.isFinite(g) ? Math.max(0, Math.min(2, g)) : 1;
  }

  function destino(ctx) {
    return window.busDelContexto(ctx, window.musicBus, window.masterBus);
  }
  // El scratch tocado desde el mando va por su cadena de pads, encima de la canción (medido el
  // 01-10: por el bus de música el gesto salía a un pico de 0,03).
  const NIVEL_DEL_SCRATCH_DE_PAD = 1.6;

  /**
   * SCRATCH sintetizado. Un "baby scratch" son dos o tres pasadas adelante-atrás; el
   * zigzag de tono es lo que lo hace reconocible, y el gate del crossfader lo que lo
   * separa de un simple glissando.
   */
  // TRES GESTOS DE VERDAD (2026-08-05, oído: "el scratch queda súper cutre, como echado
  // ahí de malas maneras"). El gesto único de antes duraba 2 pasos con tramos de ~40 ms
  // (un baby scratch real va a corchea, ~200 ms), metía ruido Y sierra por el MISMO
  // bandpass (así no hay aguja: hay un barrido de ruido), y el fader "cerraba" a 0.12 —
  // sin corte, que es justo lo que separa un scratch de un glissando. Ahora:
  //   · baby   — adelante/atrás limpio, el gesto de manual
  //   · chirp  — ataque corto con cierre seco: el que puntúa un final de frase
  //   · scribble — temblor rápido, para rematar un drop
  // Cada uno con su duración en PASOS (no en segundos de pared), su curva y su corte.
  const GESTOS = {
    baby:     { pasos: 2,   idaVuelta: 2, agudo: 620, grave: 180, cierre: 0.0,  vibrato: 0 },
    chirp:    { pasos: 1.5, idaVuelta: 1, agudo: 900, grave: 240, cierre: 0.0,  vibrato: 0 },
    scribble: { pasos: 2,   idaVuelta: 4, agudo: 520, grave: 260, cierre: 0.04, vibrato: 1 },
  };

  // EL VINILO: material con ARMONICOS que rascar, generado UNA vez y cacheado.
  // ---------------------------------------------------------------------------
  // Por que esto y no la sierra de antes (2026-08-18, oido: "los scratches suenan muy
  // cutres"). Ya hubo un intento el 08-05 que arreglo la COLOCACION (el gesto caia un
  // compas tarde y suelto del reloj) y ahi acerto, pero no toco el TIMBRE, que es lo que
  // sigue sonando a juguete. Un oscilador de sierra con la frecuencia rampeada no suena a
  // vinilo por una razon de fondo: en un plato lo que se mueve es el TIEMPO, no la
  // frecuencia. Al rascar, TODO el material —fundamental, armonicos, ataque y ruido de
  // sala— se acelera y se frena JUNTO, y ademas se reproduce hacia atras. Una sierra a la
  // que le mueves la frecuencia mantiene su espectro rigido y por eso suena a sirena.
  //
  // Se genera un trozo corto de "disco": una voz densa de armonicos (la clasica de los
  // scratches es un "aaah" o un stab de metales) con formantes fijos, ataque y algo de
  // ruido de superficie. Con eso, reproducirlo con playbackRate variable YA es un scratch
  // de verdad, porque el gesto lo hace el tiempo.
  //
  // OJO CON playbackRate NEGATIVO: la Web Audio API no lo admite, asi que el movimiento
  // hacia atras no se puede pedir sin mas. Se cachea tambien el buffer INVERTIDO y cada
  // pasada hacia atras reproduce ese, arrancando por el punto simetrico. Es la forma
  // honesta de hacerlo sin grabar el master en un anillo (que es justo el coste
  // permanente que este modulo evita a proposito).
  let vinilo = null;      // { adelante, atras }
  let preparandoVinilo = false;
  function bufferDeVinilo(ctx) {
    if (vinilo && vinilo.sr === ctx.sampleRate) return vinilo;
    const dur = 0.9;
    const n = Math.floor(ctx.sampleRate * dur);
    const adelante = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = adelante.getChannelData(0);
    // Voz sintetica con formantes: fundamental grave + parciales pesados en 700/1200/2600
    // Hz (la region que hace que algo suene a "voz" y no a zumbido). Sin esto el material
    // rascado sonaria a bajo, y un scratch de bajo no se identifica como scratch.
    const f0 = 138;
    const parciales = [
      { mult: 1, amp: 1.00 }, { mult: 2, amp: 0.62 }, { mult: 3, amp: 0.48 },
      { mult: 5, amp: 0.40 }, { mult: 7, amp: 0.30 }, { mult: 9, amp: 0.22 },
      { mult: 11, amp: 0.16 }, { mult: 14, amp: 0.12 }, { mult: 19, amp: 0.08 },
    ];
    const formantes = [700, 1200, 2600];
    let superficie = 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / ctx.sampleRate;
      let v = 0;
      for (const p of parciales) {
        const f = f0 * p.mult;
        // Realce por cercania a un formante: da el color vocal sin filtros en tiempo real.
        let realce = 0.35;
        for (const fc of formantes) realce = Math.max(realce, 1 / (1 + Math.pow((f - fc) / 260, 2)));
        v += Math.sin(2 * Math.PI * f * t) * p.amp * realce;
      }
      // Ruido de superficie del vinilo, filtrado a paso bajo (media movil): el suelo que
      // delata que hay un disco debajo. Se rasca CON el material, como en la realidad.
      superficie = superficie * 0.86 + (AzarDeAudio.tirar() * 2 - 1) * 0.14;
      v = v * 0.14 + superficie * 0.05;
      // Ataque corto y cuerpo sostenido: al rascar se oye entrar el golpe una y otra vez.
      const env = Math.min(1, t / 0.012) * (0.72 + 0.28 * Math.exp(-t * 1.1));
      d[i] = Math.max(-1, Math.min(1, v * env));
    }
    const atras = ctx.createBuffer(1, n, ctx.sampleRate);
    const da = atras.getChannelData(0);
    for (let i = 0; i < n; i += 1) da[i] = d[n - 1 - i];
    vinilo = { adelante, atras, sr: ctx.sampleRate, dur };
    return vinilo;
  }

  function scratch(ctx, cuando, duracionPaso, pasadas, tipoPedido, destinoDePad) {
    // Mismo blindaje que `frenado`: nada se programa en el PASADO. El ancla rítmica puede
    // caer por detrás de currentTime (arranque recién creado, o un compás que ya pasó), y
    // entonces setValueAtTime/start lanzan y el gesto se pierde entero.
    const ahoraDelContexto = Number(ctx.currentTime) || 0;
    const cuandoSeguro = Math.max(ahoraDelContexto, Number.isFinite(Number(cuando)) ? Number(cuando) : ahoraDelContexto);
    const tipo = GESTOS[tipoPedido] ? tipoPedido : 'baby';
    const g = GESTOS[tipo];
    const dur = Math.max(0.12, duracionPaso * g.pasos);
    const fin = cuandoSeguro + dur;

    // AGUJA: ruido con su PROPIO filtro (paso alto + banda estrecha arriba) — el siseo
    // de la púa vive en 2-6 kHz y no debe barrer con el tono, que es lo que sonaba a
    // "chsss" genérico. Ruido rosa-ish (media móvil) en vez de blanco puro: menos áspero.
    const muestras = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, muestras, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    let anterior = 0;
    for (let i = 0; i < muestras; i += 1) {
      const blanco = (AzarDeAudio.tirar() * 2 - 1);
      anterior = anterior * 0.72 + blanco * 0.28;
      datos[i] = (blanco * 0.45 + anterior * 0.55) * 0.5;
    }
    const ruido = ctx.createBufferSource();
    ruido.buffer = buffer;
    const filtroAguja = ctx.createBiquadFilter();
    filtroAguja.type = 'bandpass';
    filtroAguja.frequency.value = 3200;
    filtroAguja.Q.value = 0.9;
    const nivelAguja = ctx.createGain();
    nivelAguja.gain.value = 0.35;

    // DISCO: el material real, rascado. Cada pasada es una fuente propia sobre el buffer
    // adelante o el INVERTIDO, con playbackRate rampeado — el gesto lo hace el TIEMPO.
    const disco = bufferDeVinilo(ctx);
    const fuentes = [];
    // Pasa-altos suave: quita el retumbe de la fundamental cuandoSeguro se rasca lento, que es
    // lo que embarraba la mezcla. El color vocal ya viene DENTRO del material.
    const filtroDisco = ctx.createBiquadFilter();
    filtroDisco.type = 'highpass';
    filtroDisco.frequency.value = 170;
    filtroDisco.Q.value = 0.7;

    const gate = ctx.createGain();          // el crossfader
    const salida = ctx.createGain();
    // NIVEL IGUALADO AL DE LA SIERRA (2026-08-18, medido A/B con el gesto aislado). Al
    // pasar de oscilador a material rascado el pico cayo de 0,064 a 0,032 —la mitad, ~6 dB—
    // porque el buffer no llega a fondo de escala y el pasa-altos se lleva la fundamental.
    // Un scratch enterrado suena tan "cutre" como uno feo, asi que se compensa aqui: sin
    // esto el cambio de timbre habria llegado con una perdida de presencia de regalo.
    salida.gain.value = (destinoDePad ? NIVEL_DEL_SCRATCH_DE_PAD : 0.32) * ganancia();
    // ESPACIO: el scratch iba mono, seco y centrado sobre el bus. Un plato está EN una
    // cabina: un pelín a un lado y con la cola del ambiente del tema.
    const panner = (typeof ctx.createStereoPanner === 'function') ? ctx.createStereoPanner() : null;
    if (panner) panner.pan.value = (tipo === 'chirp') ? 0.22 : -0.18;

    const n = Math.max(1, Math.min(4, pasadas || g.idaVuelta));
    const tramo = dur / (n * 2);
    let t = cuandoSeguro;
    gate.gain.setValueAtTime(0.0001, t);

    // La VELOCIDAD de la mano, no una frecuencia. Los agudo/grave de cada gesto estaban
    // en Hz porque antes movian un oscilador; aqui se leen como el rango de velocidad del
    // plato tomando 300 Hz como "velocidad del disco" (1x). Asi baby/chirp/scribble
    // conservan su caracter relativo sin reescribir la tabla de gestos.
    const velRapida = Math.max(0.5, Math.min(3.2, g.agudo / 300));
    const velLenta = Math.max(0.25, Math.min(1.5, g.grave / 300));

    // Un tramo = una pasada de la mano. Fuente propia sobre el buffer que toque, porque
    // playbackRate no admite valores negativos: el retroceso se hace con el buffer ya
    // invertido, no con un truco de signo.
    const lanzarPasada = (inicio, duracionTramo, haciaAtras, velInicio, velFin) => {
      const fuente = ctx.createBufferSource();
      fuente.buffer = haciaAtras ? disco.atras : disco.adelante;
      // Punto de entrada distinto en cada pasada: rascar SIEMPRE el mismo instante del
      // disco es lo que hacia que el gesto sonara clonado. Se mantiene dentro del buffer
      // dejando margen para lo que se va a consumir a la velocidad maxima.
      const margen = Math.min(disco.dur * 0.55, duracionTramo * velFin * 1.3 + 0.05);
      const desde = Math.max(0, Math.min(disco.dur - margen, disco.dur * 0.18 + (fuentes.length * 0.11) % (disco.dur * 0.4)));
      fuente.playbackRate.setValueAtTime(velInicio, inicio);
      fuente.playbackRate.linearRampToValueAtTime(velFin, inicio + duracionTramo);
      fuente.connect(filtroDisco);
      // Desconectar al terminar: sin esto cada gesto dejaba sus fuentes colgando del filtro
      // y el grafo crecía sin parar (censo de nodos vivos, 2026-09-15: +22 nodos vivos de
      // este archivo en dos minutos de house). Cuando esto corre el sonido ya ha acabado.
      fuente.onended = () => soltarNodos(fuente);
      try { fuente.start(inicio, desde); fuente.stop(inicio + duracionTramo + 0.02); } catch (e) { window.RedDeFallos?.avisar(e, 'lanzar una pasada del scratch'); }
      fuentes.push(fuente);
    };

    for (let k = 0; k < n; k += 1) {
      // Adelante: la mano empuja, el disco acelera y el fader abre.
      gate.gain.linearRampToValueAtTime(1, t + tramo * 0.12);
      lanzarPasada(t, tramo, false, velLenta, velRapida);
      t += tramo;
      // Atras: se tira del disco (buffer invertido) y el fader CIERRA DE VERDAD (a 0, no
      // a 0.12): ese corte es la mitad del gesto — sin el es un glissando de sirena.
      lanzarPasada(t, tramo, true, velRapida, velLenta);
      gate.gain.linearRampToValueAtTime(g.cierre, t + tramo * 0.88);
      t += tramo;
    }
    gate.gain.linearRampToValueAtTime(0.0001, fin);

    ruido.connect(filtroAguja); filtroAguja.connect(nivelAguja); nivelAguja.connect(gate);
    filtroDisco.connect(gate);
    gate.connect(salida);
    const haciaDonde = destinoDePad || destino(ctx);
    if (panner) { salida.connect(panner); panner.connect(haciaDonde); }
    else salida.connect(haciaDonde);
    // El ruido de aguja es lo ÚLTIMO que suena del gesto (fin + 0.02), así que su `onended`
    // es el momento seguro para soltar toda la cadena: aguja, filtros, crossfader, salida y
    // panner. Mismo patrón que `liberarAlTerminar` de electronic-percussion, y por la misma
    // razón — un scratch por compás son ~9 nodos que antes no se iban nunca.
    ruido.onended = () => {
      soltarNodos(ruido, filtroAguja, nivelAguja, filtroDisco, gate, salida, panner);
      soltarNodos(...fuentes);
    };
    try { ruido.start(cuandoSeguro); ruido.stop(fin + 0.02); } catch (e) { window.RedDeFallos?.avisar(e, 'lanzar la aguja del scratch'); }
    return true;
  }

  /**
   * TAPE STOP / BACKSPIN por VARISPEED. Se intercala un delay en el bus y se rampa su
   * tiempo: el tono cae de verdad sobre el audio que esté sonando.
   * `backspin` acelera la caída y añade un golpe de ruido (el disco girando atrás).
   */
  function frenado(ctx, cuando, segundos, esBackspin, callar, destinoDePad) {
    const bus = window.musicBus;
    if (!bus || !bus.gain || typeof bus.connect !== 'function') return false;
    const salida = window.busDelContexto(ctx, window.masterBus);
    let delay;
    try { delay = ctx.createDelay(1.5); } catch (e) { return false; }

    const mojado = ctx.createGain();
    mojado.gain.value = 0;
    try {
      bus.connect(delay);
      delay.connect(mojado);
      mojado.connect(salida);
    } catch (e) { return false; }
    // ROTUNDO (2026-10-01, pads del mando: «suenan flojos»). Quien dispara puede traer `callar`:
    // una función que calla la canción (música Y batería) entre dos momentos, con su propio duck
    // —el mando tiene uno, sin disputarle a nadie musicBus.gain—. Entonces esto deja de ser una
    // cola por encima y pasa a ser un frenado de verdad: la batería también entra en el delay,
    // la cola va a nivel pleno y SUSTITUYE a la canción mientras cae.
    const bateria = callar && window.drumsBus && typeof window.drumsBus.connect === 'function' ? window.drumsBus : null;
    if (bateria) {
      try { bateria.connect(delay); } catch (e) { window.RedDeFallos?.avisar(e, 'la batería en el frenado'); }
    }

    // NUNCA EN EL PASADO (2026-09-04, cazado EN PRODUCCIÓN por la red de fallos):
    //   "Failed to execute 'setValueAtTime': Time must be a finite non-negative number: -0.47"
    // El backspin se pide medio segundo ANTES del ancla para que el barrido llegue justo al
    // drop —`frenado(ctx, ahora - 0.5, ...)`—, y si el gesto cae en el primer medio segundo
    // de vida del AudioContext eso da un tiempo NEGATIVO. Un −0,47 es exactamente 0,03 − 0,5.
    // Se clampa aquí y no en el llamador: protege a los dos (tape stop y backspin) y a
    // cualquiera que venga después.
    //   OJO, esto es MÁS probable desde que el arranque va por evento: los subsistemas
    // despiertan al crearse el contexto, no hasta 500 ms después, así que los primeros
    // gestos ocurren con `currentTime` casi a cero.
    const ahoraDelContexto = Number(ctx.currentTime) || 0;
    const inicio = Math.max(ahoraDelContexto, Number.isFinite(Number(cuando)) ? Number(cuando) : ahoraDelContexto);
    const dur = Math.max(0.25, Math.min(2.2, segundos || 0.9));
    const curva = esBackspin ? 0.55 : 1;
    const fin = inicio + dur * curva;

    // POR QUÉ ESTO NO CIERRA EL BUS, aunque un tape stop de verdad lo haría.
    //
    // Un frenado real SUSTITUYE al audio: se cierra el camino directo y solo se oye la
    // señal que cae de tono. Aquí es ADITIVO —una cola que cae sobre la música— y por
    // tanto un gesto MENOS rotundo que un tape stop de plato. Conviene saberlo.
    //
    // La razón no es la que parecía. La primera versión SÍ atenuaba `musicBus.gain`, y
    // una prueba dirigida lo midió bajando 1.00 → 0.92 → 0.84 sin restaurarse, así que
    // lo quité por miedo a dejar la música muda. Pero al añadir un GRUPO DE CONTROL
    // —medir esos mismos instantes SIN disparar ningún gesto— salió exactamente la
    // misma curva: el bus lo baja el LAZO DE LOUDNESS en los primeros segundos de
    // reproducción, y lo hacía igual con gesto o sin él. El módulo era inocente.
    //
    // Se queda aditivo de todos modos, y por un motivo mejor que el miedo: `musicBus.gain`
    // tiene varios escritores (multiplicador de bus y lazo de loudness) y disputarles un
    // AudioParam es un error conocido de este repo — de hecho la medición sugiere que el
    // lazo se comía las rampas, o sea que la atenuación ni siquiera llegaba a oírse.
    // Para hacerlo bien haría falta un nodo de ganancia PROPIO en serie en el bus,
    // recableando su salida; eso es cirugía en el grafo principal y no compensa por un
    // gesto decorativo.

    // Varispeed: al crecer el tiempo de delay, cada muestra sale más tarde que la
    // anterior y el tono CAE de verdad sobre el audio que esté sonando.
    //
    // NIVEL PARCIAL, no 1. A ganancia plena esto DUPLICA la señal del bus, y el lazo de
    // loudness lo nota: medido contra control, el bus caía 0.080 durante el gesto frente
    // a 0.015 de deriva normal, y el nivel neto acababa un 13% MÁS BAJO — el lazo baja de
    // golpe y sube despacio, así que el efecto terminaba apagando la música en vez de
    // adornarla. A 0.5 la cola se oye igual (es un cambio de TONO, que el oído localiza
    // aunque venga por debajo) sin descolocar el lazo.
    const NIVEL_COLA = (callar ? 1 : 0.5) * ganancia();
    if (callar) callar(inicio, fin);
    mojado.gain.setValueAtTime(0, inicio);
    mojado.gain.linearRampToValueAtTime(NIVEL_COLA, inicio + 0.04);
    delay.delayTime.setValueAtTime(0, inicio);
    delay.delayTime.linearRampToValueAtTime(0.42 * curva, fin);
    mojado.gain.setValueAtTime(NIVEL_COLA, inicio + dur * curva * 0.75);
    mojado.gain.linearRampToValueAtTime(0, fin + 0.08);

    // Costura para las pruebas: medir la cola AISLADA. En el máster no se puede — el
    // auto-mix por sección mueve el nivel por su cuenta y ahoga la señal del gesto.
    ultimaCola = mojado;

    if (esBackspin) scratch(ctx, inicio, dur * 0.22, 3, undefined, destinoDePad);

    // LIMPIEZA. Todo lo CRÍTICO (el gain del bus) va por AudioParam, que funciona igual
    // en directo y en el render offline. El setTimeout solo desconecta nodos y es
    // best-effort a propósito: en un OfflineAudioContext el tiempo es virtual y el
    // temporizador no se alinea con él, así que si de esto dependiera la restauración
    // del bus, en modo radio el volumen se quedaría bajado PARA SIEMPRE. Al descartarse
    // el contexto offline con su trozo, los nodos huérfanos se van con él.
    const finMs = (inicio - ctx.currentTime + dur + 0.5) * 1000;
    if (typeof setTimeout === 'function' && Number.isFinite(finMs)) {
      setTimeout(() => {
        try { bus.disconnect(delay); } catch (e) { nodosYaSueltos += 1; }
        if (bateria) { try { bateria.disconnect(delay); } catch (e) { nodosYaSueltos += 1; } }
        soltarNodos(delay, mojado);
      }, Math.max(200, Math.min(8000, finMs)));
    }
    return true;
  }

  let ultimaCola = null;

  let ultimoCompas = -1;
  let ultimaFase = null;

  /** Tick por compás. Lo llama run-bar-maintenance, después del director de FX. */
  function ensureDjScratch(currentBar) {
    const ctx = window.audioCtx;
    const estado = window.state;
    if (!ctx || !estado || !estado.autoComposerEnabled) return;
    // El disco se sintetiza la PRIMERA vez que se rasca, y eso caía en el compás del cambio a un
    // género con scratch, DENTRO del tick del reloj (98 ms a CPU ×4, eval:reloj --perfil=empalme,
    // 2026-09-30). Se prepara ya, fuera del tick: el setTimeout corre justo después, con el colchón
    // del planificador recién lleno. Una vez por sesión.
    if (!vinilo && !preparandoVinilo) {
      preparandoVinilo = true;
      setTimeout(() => { try { bufferDeVinilo(ctx); } catch (e) { window.RedDeFallos?.avisar(e, 'bufferDeVinilo'); } }, 0);
    }
    const compas = Math.round(Number(currentBar) || 0);
    if (compas === ultimoCompas) return;
    ultimoCompas = compas;

    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    const fase = String(estado.autoComposerMacroPhase || '').toLowerCase();
    const cambioDeFase = fase !== ultimaFase;
    ultimaFase = fase;
    const duracionPaso = (typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0)
      ? Number(window.stepDuration()) : 0.125;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const dado = ((compas * 2654435761) >>> 0) % 100;
    const ahora = ctx.currentTime + 0.03;

    // SCRATCH: adorno de cierre de frase, en géneros donde el plato es parte del lenguaje.
    // DOS ARREGLOS DE COLOCACIÓN (2026-08-05):
    // 1) CAÍA UN COMPÁS TARDE. Este tick corre en el ÚLTIMO paso del compás, así que
    //    disparar con `compas % 8 === 7` y sumarle 14 pasos aterrizaba en el compás 8 —
    //    después del downbeat de la frase nueva, no como pickup del cierre. Ahora la
    //    condición es el compás 6: +14 pasos = el final del compás 7, el cierre de frase.
    // 2) IBA SUELTO DEL RELOJ. `ctx.currentTime` no es el tiempo musical: el scheduler
    //    programa con 0,1 s de lookahead, así que el gesto caía ~1 semicorchea corrido y
    //    además variable entre disparos ("echado ahí"). Si el secuenciador publicó el
    //    tiempo del paso, se ancla a ÉL.
    const anclaDePaso = Number(window.__ultimoPasoProgramadoEn);
    const anclaRitmica = (Number.isFinite(anclaDePaso) && anclaDePaso >= ctx.currentTime - 0.25)
      ? anclaDePaso : ahora;
    if (GENEROS_SCRATCH.test(genero) && (window.__fxPlan?.enFrase8 ?? compas % 8) === 6 && dado < 30) {
      // El gesto varía con el compás: baby (el de manual), chirp (puntúa) y scribble
      // (remata). Antes era SIEMPRE el mismo, y eso también se oye como desidia.
      const tipoGesto = (dado % 3 === 0) ? 'chirp' : (dado % 3 === 1 ? 'scribble' : 'baby');
      try { scratch(ctx, anclaRitmica + duracionPaso * (pasosPorCompas - 2), duracionPaso, 2 + (dado % 2), tipoGesto); } catch (e) { window.RedDeFallos?.avisar(e, 'scratch'); }
    }

    // TAPE STOP: SOLO al cerrar un tramo largo o entrar en un valle. Es un gesto que
    // PARA la música — si aparece a menudo deja de ser un efecto y se vuelve un tic.
    if (GENEROS_TAPE.test(genero) && cambioDeFase && /(break|valle|outro)/.test(fase) && dado < 42) {
      try { frenado(ctx, ahora, 0.9, false); } catch (e) { window.RedDeFallos?.avisar(e, 'frenado'); }
    }
    // BACKSPIN: más raro todavía, y solo hacia un drop (es un gesto de lanzamiento).
    else if (GENEROS_TAPE.test(genero) && cambioDeFase && /(drop|peak)/.test(fase) && dado >= 70 && dado < 82) {
      try { frenado(ctx, ahora - 0.5, 0.5, true); } catch (e) { window.RedDeFallos?.avisar(e, 'frenado'); }
    }
  }

  /**
   * Gesto de plato A DEMANDA (los pads del mando móvil, 2026-09-28): lo mismo que dispara el
   * tick por compás, pero cuando alguien lo pide. El scratch se ancla al PASO siguiente del
   * secuenciador (como el automático, para que no caiga «echado ahí»); el tape stop y el
   * backspin empiezan ya. Respeta el interruptor global `DJ_SCRATCH = false`.
   * Con `opciones.cuando` (29-09, pads a tempo) el gesto empieza en ese momento del reloj de
   * audio, si aún no ha pasado: el mando ya lo ha colocado en su semicorchea.
   * Devuelve si ha sonado.
   */
  const GESTOS_DE_PLATO = ['baby', 'chirp', 'scribble', 'tapestop', 'backspin'];
  function dispararGestoDePlato(tipo, opciones) {
    const ctx = window.audioCtx;
    if (!ctx || window.DJ_SCRATCH === false || GESTOS_DE_PLATO.indexOf(tipo) < 0) return false;
    const ya = ctx.currentTime + 0.03;
    const cuandoPedido = opciones ? Number(opciones.cuando) : NaN;
    const pedido = Number.isFinite(cuandoPedido) && cuandoPedido > ya;
    const ahora = pedido ? cuandoPedido : ya;
    // Desde el mando (01-10): `destino`, su cadena de pads (el scratch va encima de la canción), y
    // `callar`, con lo que el tape stop y el backspin paran la canción de verdad (ver frenado).
    const destinoDePad = opciones && opciones.destino ? opciones.destino : null;
    const callar = opciones && typeof opciones.callar === 'function' ? opciones.callar : null;
    try {
      if (tipo === 'tapestop') return frenado(ctx, ahora, 0.9, false, callar, destinoDePad) !== false;
      if (tipo === 'backspin') return frenado(ctx, ahora, 0.5, true, callar, destinoDePad) !== false;
      const duracionPaso = (typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0)
        ? Number(window.stepDuration()) : 0.125;
      const anclaDePaso = Number(window.__ultimoPasoProgramadoEn);
      const siguientePaso = (!pedido && Number.isFinite(anclaDePaso) && anclaDePaso >= ctx.currentTime - 0.25)
        ? Math.max(ahora, anclaDePaso + duracionPaso) : ahora;
      scratch(ctx, siguientePaso, duracionPaso, 2, tipo, destinoDePad);
      return true;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'gesto de plato a demanda');
      return false;
    }
  }

  window.ensureDjScratch = ensureDjScratch;
  // Colgado de la función que ya es global, en vez de estrenar otro nombre en window
  // (check:globalsnuevos): lo llaman los pads del mando (mando-instrumento.js).
  ensureDjScratch.aDemanda = dispararGestoDePlato;
  // El «aaah» que se rasca, para el plato del mando (mando-plato.js): el mismo vinilo, sin copia.
  ensureDjScratch.vinilo = (ctx) => bufferDeVinilo(ctx).adelante;
  window.__djScratch = { scratch, frenado, colaDePrueba: () => ultimaCola, nodosYaSueltos: () => nodosYaSueltos };
})();

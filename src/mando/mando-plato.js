/**
 * MANDO MÓVIL — el PLATO de scratch (2026-09-29)
 * ================================================
 * En la pestaña Tocar del mando web hay un disco que gira a 33⅓ rpm. Al ponerle el dedo encima
 * se para y sigue a la mano, adelante y atrás; al soltarlo vuelve a girar. Aquí suena.
 *
 * DOS COSAS QUE RASCAR (el móvil elige con `fuente`):
 *   · 'musica' (v2, por defecto): LA CANCIÓN QUE SUENA. Mientras el plato está abierto, el
 *     worklet graba los últimos SEGUNDOS_GRABADOS de musicBus (la música sin batería: se rasca
 *     sobre el ritmo, que sigue). Al tocar el disco la música en directo se calla bajo la
 *     mano (el duck: ver abajo) y el dedo rasca lo que acababa de sonar; la grabación SIGUE bajo
 *     el dedo (29-09): rozando, el disco patina más lento que la canción y siempre tiene algo
 *     delante que leer. Al soltar, el disco sale a la velocidad que llevaba y sigue la grabación desde donde quedó la aguja; al llegar al
 *     momento en que se tocó, vuelve la canción en directo. Como un DJ que para su disco y lo
 *     suelta: lo que se pierde es el tiempo que estuvo parado.
 *   · 'vinilo' (v1): el «aaah» de dj-scratch.js en un disco de una vuelta (1,8 s), con su
 *     pegatina en la pantalla. Suena encima de la música, que no se toca.
 *   · 'voz': lo grabado con el micro del móvil (mando-voz.js), en un disco de las vueltas que
 *     haga falta (hasta 6 s = cuatro). Ocho vueltas atrás sobre una voz de cuatro la pasan dos veces.
 *   · 'pista' (01-10): una grabación de la carpeta (mando-pistas.js), sus primeros
 *     SEGUNDOS_DE_PISTA_EN_EL_DISCO (02-10: antes solo los primeros 14 s, y al soltar el disco la
 *     grabación «se cortaba antes de su fin»). Una de 5 min son ~170 vueltas: no importa, el dedo rasca
 *     donde está y, suelto, el disco la toca entera a su velocidad.
 *     que se pueda recorrer con el dedo. Descifrarla tarda: mientras, el móvil ve «cargando».
 *
 * EN BUCLE (01-10, no con la canción): suelto, el disco se calla al acabar su sonido; con `bucle`
 * vuelve una y otra vez hasta que se toca o se quita. Con la canción sonando va A TEMPO: desde el
 * siguiente punto de la rejilla el sonido arranca de su principio cada 1, 2, 4… tiempos (los
 * primeros en los que cabe), a su velocidad de siempre, y sigue los cambios de tempo. Sin canción
 * (o en radio, que va con otro reloj) se repite en cada pasada del disco.
 *
 * CÓMO SUENA: un AudioWorklet lee POR POSICIÓN, no por velocidad. El móvil manda dónde está el
 * disco (en vueltas) y a qué hora; el procesador interpola muestra a muestra y lee ahí. Así ir
 * hacia atrás repite el mismo sonido al revés, como un plato de verdad. Con el disco quieto bajo
 * el dedo la lectura es constante: un filtro de continua la deja en silencio (la aguja parada no
 * suena). Los toques y las sueltas son EVENTOS con hora que el procesador atiende al llegar su
 * momento de audio, no al recibir el mensaje: así él y este hilo deciden lo mismo.
 *
 * EL VOLUMEN (01-10): el móvil manda `volumen` (0..1; 0,7 es el nivel de siempre, a tope +6 dB) y
 * `auto`. En AUTOMÁTICO la voz o la grabación del disco se IGUALA al nivel medio de una voz de
 * pad: una grabada bajita y otra fuerte se rascan igual. La canción y el «aaah» no se igualan.
 *
 * EL DUCK (solo en 'musica'): un ConstantSource del mando SUMA sobre musicDuckGainNode.gain (el
 * duck dedicado del bus de música, a 1 en reposo) y lo lleva a 0 mientras se rasca: nada se
 * recablea. La salida del plato entra DESPUÉS de ese duck (en el filtro de barrido del bus), así
 * que ni se graba a sí misma ni la calla el duck, y pasa por la misma cadena que la canción.
 * En ÓRBITA el duck bombea con el kick: el plato resta el valor que tenía al tocar, y un bombeo
 * a medias puede dejar pasar un poco de la canción mientras se rasca.
 *
 * EN RADIO (30-09): lo que suena es el reproductor de la radio, en su propio contexto. El plato
 * se monta ahí (ver cadenaQueSuena): graba la mezcla entera a la salida de su masterGain, la
 * calla en RadioEstado.duckDelMando y entra por RadioEstado.entradaDelMando.
 *
 * LA RED: cada punto lleva la hora del MÓVIL; se traduce al reloj de audio con el tránsito más
 * rápido reciente más un colchón fijo (COLCHON_S). Un retraso fijo se toca con el oído; uno que
 * baila, no.
 *
 * EL MÓVIL SABE SI HAY PLATO (29-09): cada `abierto: true` se contesta con `plato-listo` (con la
 * fuente cableada, o `ok: false` y el motivo si este navegador no puede). Un Ravero sin este
 * archivo no contesta, y el móvil lo dice («actualiza Ravero») en vez de rascar en silencio.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA, y aun encendido no hay worklet ni nodos hasta que el móvil abre el plato
 * (`plato` con `abierto: true`). Al cerrarlo o al perder el mando, se desmonta todo.
 */
(function () {
  'use strict';

  const SEGUNDOS_POR_VUELTA = 1.8;    // 33⅓ rpm
  const ARRANQUE_DEL_MOTOR_S = 0.25;  // de parado a 33⅓ al soltar (igual que el móvil)
  const SEGUNDOS_GRABADOS = 8;        // cuánta canción se puede rascar hacia atrás
  const RELEASE_MAXIMO_S = 8;         // suelto, la grabación suena como mucho esto
  const INICIO_DEL_SONIDO_S = 0.1;    // vinilo: dónde empieza el «aaah» dentro de la vuelta
  const COLCHON_S = 0.06;             // retraso fijo añadido: se come el jitter de la red
  const TRANSITOS_RECORDADOS_S = 5;   // ventana del tránsito más rápido
  const SALTO_DE_RELOJ_S = 1;         // un tránsito que crece más que esto es otro reloj
  const RAMPA_DEL_DUCK_S = 0.004;     // constante de tiempo al callar y devolver la canción
  const NIVEL_DEL_VINILO = 0.55;
  const NIVEL_DE_SUPERFICIE = 0.012;
  const NIVEL_DEL_ROCE = 0.02;
  const FUENTES = ['musica', 'vinilo', 'voz', 'pista'];
  const VOLUMEN_DE_SIEMPRE = 0.7;       // dónde nace el regulador: el nivel de antes de tenerlo
  const NIVEL_MEDIO_DEL_DISCO = 0.3;    // automático: el RMS de una voz de pad (src/mando/voz.ts del mando)
  const IGUALADO_MAXIMO = 4;            // …sin subir más de 12 dB (el ruido de fondo no es protagonista) ni bajar más
  const CAMBIO_DE_VOLUMEN_S = 0.04;
  const CADA_VIGIA_DEL_TEMPO_MS = 1500;
  const DESFASE_TOLERADO_S = 0.02;
  const SEGUNDOS_DE_PISTA_EN_EL_DISCO = 300; // la grabación entera hasta 5 min (~57 MB por plato); más larga, se corta ahí
  const MAXIMO_DE_PLATOS = 6;          // cada uno es un procesador y 8 s de canción grabados: unos pocos
  const TIEMPOS_MAXIMOS_DEL_BUCLE = 16; // cuatro compases: una voz que no quepa se corta ahí

  /** El texto del procesador (mando-plato-procesador.js), con las medidas de aquí. */
  function fuenteDelWorklet() {
    return window.MandoMovil.procesadorDelPlato({ SEGUNDOS_POR_VUELTA, ARRANQUE_DEL_MOTOR_S, SEGUNDOS_GRABADOS, RELEASE_MAXIMO_S, NIVEL_DEL_ROCE });
  }

  // UN PLATO POR MÓVIL (01-10, «que cada móvil pueda controlar un plato»). Todo lo de aquí abajo
  // (el procesador, el disco, el duck, el reloj de la red, el bucle, el volumen) es de UN plato;
  // cada móvil tiene el suyo, por su número en la sala (`origen.id`, lo pone el relé). Varios
  // platos suenan a la vez y se mezclan; la canción se calla mientras CUALQUIERA la rasque. Sin
  // número (un relé de antes) hay un solo plato, como siempre.
  function crearPlato(idDelMovil) {
    const quienCalla = 'plato:' + idDelMovil; // cada plato pide su silencio de la canción (el puente los suma)
    let montaje = null; // { ctx, toma, nodoDelDuck, trasElDuck, nodo, salida, duck (el parámetro que se calla), fuente, listo }
    let abierto = false;
    let fuentePedida = 'musica';
    let huecoPedido = 0; // qué voz se rasca (mando-voz.js tiene varias)
    let pistaPedida = null; // qué grabación se rasca (el nombre de su archivo)
    let enBucle = false; // el disco suelto (aaah o voz) se repite en vez de callarse al acabar
    let periodoAvisado = 0, unoAvisado = 0, vigiando = false; // el periodo del bucle que conoce el procesador, y si hay una mirada al tempo pendiente
    let volumenDelPlato = VOLUMEN_DE_SIEMPRE; // el regulador del móvil, de 0 a 1
    let volumenAutomatico = true;             // igualar el nivel de lo que hay en el disco
    const transitos = []; // { llegada, transito } en segundos
    // El toque en curso, en tiempo de audio. `vuelta`: cuándo vuelve la canción tras soltar
    // (Infinity mientras el dedo toca). `vueltas`: la aguja al tocar (el ancla de la grabación).
    let toque = null;

    /** El disco con `sonido` (o con el «aaah» si no se da): la cuenta vive en mando-voz-formas.js. */
    function discoCon(ctx, sonidoDado) {
      return window.MandoMovil.vozFormas.discoCon(ctx, sonidoDado, { segundosPorVuelta: SEGUNDOS_POR_VUELTA, inicioS: INICIO_DEL_SONIDO_S, superficie: NIVEL_DE_SUPERFICIE, nivelMedio: NIVEL_MEDIO_DEL_DISCO, igualadoMaximo: IGUALADO_MAXIMO });
    }

    /** El nivel de la salida del plato: el de la fuente, el igualado (si va en automático) y el regulador. */
    function nivelDeLaSalida() {
      const regulador = (volumenDelPlato / VOLUMEN_DE_SIEMPRE) * (volumenDelPlato / VOLUMEN_DE_SIEMPRE);
      return (montaje.nivelBase || 1) * (volumenAutomatico ? montaje.igualado || 1 : 1) * regulador;
    }

    /** Tu voz del `hueco` (mando-voz.js), llevada de sus 16 kHz a la frecuencia del contexto; null sin voz. */
    function sonidoDeLaVoz(ctx, hueco) {
      const voz = window.MandoMovil && window.MandoMovil.voz && window.MandoMovil.voz.buffer(hueco);
      return voz ? window.MandoMovil.vozFormas.aOtraFrecuencia(voz.getChannelData(0), voz.sampleRate, ctx.sampleRate) : null;
    }

    /** ¿El disco que hay puesto es el que pide el móvil? (No, mientras una grabación carga o si la voz pedida no existe.) */
    function discoPedidoPuesto() {
      return montaje.fuente === fuentePedida && !(fuentePedida === 'voz' && montaje.hueco !== huecoPedido) && !(fuentePedida === 'pista' && montaje.pista !== pistaPedida);
    }

    function esDelContexto(nodo, ctx) {
      return Boolean(nodo && (!nodo.context || nodo.context === ctx));
    }

    /**
     * Lo que SUENA ahora y por dónde entra el plato (30-09, «el navegador no puede con el plato»):
     * con la RADIO puesta lo que se oye es su reproductor, en otro AudioContext, y los buses del
     * directo (musicBus, el duck, el filtro de barrido) son de un contexto que ya no suena —
     * conectarse a ellos revienta. Allí se rasca la mezcla entera (no hay música sin batería: el
     * trozo llega ya mezclado) por las dos ganancias que la radio deja para el mando.
     */
    function cadenaQueSuena() {
      const radio = window.RadioEstado;
      if (radio && radio.activo && radio.playbackCtx && radio.masterGain && radio.duckDelMando && radio.entradaDelMando) {
        return { ctx: radio.playbackCtx, toma: radio.masterGain, nodoDelDuck: radio.duckDelMando, trasElDuck: radio.entradaDelMando, enRadio: true };
      }
      const ctx = window.audioCtx || null;
      const propio = (nodo) => (esDelContexto(nodo, ctx) ? nodo : null);
      return { ctx, toma: propio(window.musicBus), nodoDelDuck: propio(window.musicDuckGainNode), trasElDuck: propio(window.musicSweepFilterNode), enRadio: false };
    }

    /** Música, vinilo y grabaciones: después del duck (el disco de la canción no calla a los demás). Voz: por su cadena. */
    function destino(ctx, fuente) {
      if (fuente === 'musica' && montaje.trasElDuck) return montaje.trasElDuck;
      const voz = window.MandoMovil && window.MandoMovil.voz;
      if (fuente === 'voz' && voz && typeof voz.salida === 'function') {
        let cadenaDeLaVoz = null;
        try {
          cadenaDeLaVoz = voz.salida(ctx);
        } catch (e) {
          window.RedDeFallos?.avisar(e, 'la cadena de la voz para el plato del mando');
        }
        if (esDelContexto(cadenaDeLaVoz, ctx)) return cadenaDeLaVoz;
      }
      // El vinilo y las grabaciones entran TRAS EL DUCK, también en directo (2026-10-04, el usuario: "cuando
      // paro el disco con la canción también se me deja de escuchar el otro disco con los efectos"). Entraban
      // en musicBus, que está ANTES de musicDuckGainNode: el disco de la canción, al tocarlo, callaba el bus
      // entero —el otro disco con él— y además lo grababa en su toma (se rascaba el otro disco). Tras el duck
      // siguen por el filtro de barrido y la cadena de la música; en radio ya iban así.
      if (montaje.trasElDuck) return montaje.trasElDuck;
      return typeof window.busDelContexto === 'function'
        ? window.busDelContexto(ctx, window.musicBus, window.masterBus)
        : (window.musicBus || window.masterBus || ctx.destination);
    }

    /** Le cuenta al móvil si el plato está listo para rascar, y qué. */
    function contestar(ok, motivo) {
      const puente = window.MandoMovil;
      if (!puente || typeof puente.enviar !== 'function') return;
      const respuesta = ok
        ? Object.assign({ v: 1, tipo: 'plato-listo', ok: true, fuente: montaje.fuente }, montaje.disco || {})
        : { v: 1, tipo: 'plato-listo', ok: false, motivo: motivo };
      if (idDelMovil !== SIN_NUMERO) respuesta.para = idDelMovil; // cada móvil, lo de su plato
      puente.enviar(respuesta);
    }

    function soltarNodo(nodo, desde) {
      try {
        if (desde) desde.disconnect(nodo);
        else nodo.disconnect();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'soltar un nodo del plato del mando');
      }
    }

    /** Cablea la fuente elegida: la grabación de lo que suena y el duck solo con 'musica'. */
    function cablear(fuente) {
      const { ctx, nodo, salida } = montaje;
      // Vinilo y voz son un disco de una vuelta: se le pone el suyo. Sin voz grabada, nada cambia.
      let disco = null;
      if (fuente === 'voz') {
        const sonido = sonidoDeLaVoz(ctx, huecoPedido);
        if (!sonido) {
          contestar(false, 'sin-voz');
          return;
        }
        disco = discoCon(ctx, sonido);
      } else if (fuente === 'pista') {
        const pistas = window.MandoMovil && window.MandoMovil.pistas;
        const pedida = pistaPedida;
        // Si aún no está descifrada devuelve null y avisa al tenerla: entonces se cablea de verdad.
        const sonido = pistas && pedida ? pistas.paraElPlato(ctx, pedida, SEGUNDOS_DE_PISTA_EN_EL_DISCO, () => alTenerLaPista(pedida), () => { if (fuentePedida === 'pista' && pistaPedida === pedida) contestar(false, 'pista-rota'); }) : null;
        if (!sonido) {
          contestar(false, pistas && pedida ? 'cargando-pista' : 'sin-pista');
          return;
        }
        disco = discoCon(ctx, sonido);
      } else if (fuente === 'vinilo') {
        disco = montaje.discoDelVinilo;
      }
      // El disco de una voz o una grabación se TRASPASA al procesador (sin copiarlo: una grabación larga son decenas de MB);
      // el del «aaah» no, que se reutiliza.
      if (disco) nodo.port.postMessage({ tipo: 'disco', datos: disco.datos, inicioDelSonido: disco.inicioDelSonido, finDelSonido: disco.finDelSonido, vueltas: disco.vueltas }, fuente === 'vinilo' ? [] : [disco.datos.buffer]);
      if (montaje.cableada) {
        soltarNodo(salida);
        if (montaje.fuente === 'musica' && montaje.toma) soltarNodo(nodo, montaje.toma);
      }
      const ganancia = Number(window.DJ_SCRATCH_GAIN);
      const nivelDelVinilo = NIVEL_DEL_VINILO * (Number.isFinite(ganancia) ? Math.max(0, Math.min(2, ganancia)) : 1);
      montaje.nivelBase = fuente === 'vinilo' ? nivelDelVinilo : 1;
      montaje.igualado = fuente === 'voz' || fuente === 'pista' ? disco.igualado : 1;
      salida.gain.value = nivelDeLaSalida();
      salida.connect(destino(ctx, fuente));
      if (fuente === 'musica' && montaje.toma) montaje.toma.connect(nodo);
      levantarDuck(Number(ctx.currentTime) || 0);
      toque = null;
      // El procesador solo distingue la música grabada del disco de una vuelta (vinilo o voz).
      nodo.port.postMessage({ tipo: 'fuente', fuente: fuente === 'musica' ? 'musica' : 'vinilo' });
      // El móvil pinta el disco que hay: cuántas vueltas tiene y en qué fracción acaba el sonido.
      Object.assign(montaje, { fuente, hueco: huecoPedido, pista: pistaPedida, cableada: true, disco: disco ? { vueltas: disco.vueltas, inicioDelSonido: disco.inicioDelSonido, finDelSonido: disco.finDelSonido } : null });
      avisarDelBucle();
      contestar(true);
    }

    // La carga (una vez por contexto) vive en el puente: mando-puente.js, cargarModuloDeWorklet.
    function cargarModulo(ctx) {
      return window.MandoMovil.cargarModuloDeWorklet(ctx, fuenteDelWorklet());
    }

    function montar() {
      const { ctx, toma, nodoDelDuck, trasElDuck, enRadio } = cadenaQueSuena();
      if (!ctx) return contestar(false, 'sin-audio');
      // Fuera de https/localhost el navegador ESCONDE audioWorklet: no es que no sepa, es la dirección.
      if (!ctx.audioWorklet || typeof AudioWorkletNode !== 'function') return contestar(false, window.isSecureContext === false ? 'sin-https' : 'sin-worklet');
      if (montaje && montaje.ctx === ctx) {
        if (montaje.listo && !discoPedidoPuesto()) cablear(fuentePedida);
        else if (montaje.listo) contestar(true);
        return;
      }
      desmontar();
      const esteMontaje = { ctx, toma, nodoDelDuck, trasElDuck, enRadio, nodo: null, salida: null, duck: null, fuente: null, cableada: false, listo: false };
      montaje = esteMontaje;
      cargarModulo(ctx)
        .then(() => {
          if (montaje !== esteMontaje) return; // se cerró el plato mientras cargaba
          const nodo = new AudioWorkletNode(ctx, 'ng-plato', { numberOfInputs: 1, outputChannelCount: [2] });
          const salida = ctx.createGain();
          nodo.connect(salida);
          const discoDelVinilo = discoCon(ctx);
          nodo.port.postMessage({ tipo: 'disco', datos: discoDelVinilo.datos, inicioDelSonido: discoDelVinilo.inicioDelSonido, finDelSonido: discoDelVinilo.finDelSonido, vueltas: discoDelVinilo.vueltas });
          esteMontaje.discoDelVinilo = discoDelVinilo;
          // El duck es el parámetro que se calla; quién resta y cuánto lo lleva el puente (aparte).
          const parametroDelDuck = nodoDelDuck && nodoDelDuck.gain;
          const duck = parametroDelDuck && window.MandoMovil.aparte.preparar(ctx, parametroDelDuck) ? parametroDelDuck : null;
          Object.assign(esteMontaje, { nodo, salida, duck, listo: true });
          cablear(fuentePedida);
        })
        .catch((e) => {
          window.RedDeFallos?.avisar(e, 'montar el plato del mando');
          if (montaje !== esteMontaje) return;
          contestar(false, 'fallo');
          desmontar(); // sin esto el montaje a medias impedía todo reintento en este contexto
        });
    }

    function desmontar() {
      if (!montaje) return;
      const { nodo, salida, duck, fuente, cableada, toma } = montaje;
      montaje = null;
      toque = null;
      transitos.length = 0;
      if (duck) window.MandoMovil.aparte.retirar(duck, quienCalla); // la canción vuelve a sonar
      if (cableada && fuente === 'musica' && toma && nodo) soltarNodo(nodo, toma);
      if (nodo) { nodo.port.postMessage({ tipo: 'fin' }); soltarNodo(nodo); }
      if (salida) soltarNodo(salida);
    }

    /** La canción se calla desde `cuando`: lo que se oye es el plato. */
    function agacharDuck(cuando) {
      const duck = montaje && montaje.duck;
      if (!duck || montaje.fuente !== 'musica') return;
      window.MandoMovil.aparte.pedir(montaje.ctx, duck, quienCalla, 1, cuando, RAMPA_DEL_DUCK_S);
    }

    /** La canción vuelve a sonar en `cuando`. */
    function levantarDuck(cuando) {
      const duck = montaje && montaje.duck;
      if (!duck) return;
      window.MandoMovil.aparte.pedir(montaje.ctx, duck, quienCalla, 0, cuando, RAMPA_DEL_DUCK_S);
    }

    /**
     * Cuánto tarda el motor en recorrer `vueltas` saliendo a `velocidadInicial` (el release hasta
     * el ancla): el mismo motor que el worklet, despejado. Mientras acelera (o frena, si iba lanzado)
     * es una parábola; luego, 33⅓. Tope: RELEASE_MAXIMO_S.
     */
    function tiempoDeViaje(vueltas, velocidadInicial) {
      if (!(vueltas > 0)) return 0;
      const velocidad = 1 / SEGUNDOS_POR_VUELTA;
      const aceleracion = velocidad / ARRANQUE_DEL_MOTOR_S;
      const inicial = Number(velocidadInicial) || 0;
      const sentido = inicial <= velocidad ? 1 : -1;
      const hastaLaVelocidad = Math.abs(velocidad - inicial) / aceleracion;
      const enElTramo = inicial * hastaLaVelocidad + (sentido * aceleracion * hastaLaVelocidad * hastaLaVelocidad) / 2;
      let segundos;
      if (vueltas > enElTramo) segundos = hastaLaVelocidad + (vueltas - enElTramo) / velocidad;
      else if (sentido > 0) segundos = (Math.sqrt(inicial * inicial + 2 * aceleracion * vueltas) - inicial) / aceleracion; // acelerando
      else segundos = (inicial - Math.sqrt(Math.max(0, inicial * inicial - 2 * aceleracion * vueltas))) / aceleracion; // lanzado, frenando
      return Math.min(RELEASE_MAXIMO_S, segundos);
    }

    /**
     * De la hora del móvil (ms) al reloj de audio. El tránsito (llegada − hora del móvil) no vale
     * nada suelto; el más rápido reciente es el camino limpio, y todo se toca con ese retraso más
     * el colchón: fijo, que es lo que el oído perdona.
     */
    function relojDeAudio(horaDelMovilMs) {
      const llegada = Number(montaje.ctx.currentTime) || 0;
      while (transitos.length && llegada - transitos[0].llegada > TRANSITOS_RECORDADOS_S) transitos.shift();
      const transito = llegada - horaDelMovilMs / 1000;
      const masRapido = transitos.reduce((minimo, anotado) => Math.min(minimo, anotado.transito), transito);
      if (transito - masRapido > SALTO_DE_RELOJ_S) transitos.length = 0; // otro reloj: de cero
      transitos.push({ llegada, transito });
      const referencia = transitos.reduce((minimo, anotado) => Math.min(minimo, anotado.transito), transito);
      return (horaMs) => horaMs / 1000 + referencia + COLCHON_S;
    }

    function numerico(valor) {
      return typeof valor === 'number' && Number.isFinite(valor);
    }

    function puntosValidos(lista) {
      return Array.isArray(lista) ? lista.filter((punto) => Array.isArray(punto) && numerico(punto[0]) && numerico(punto[1])) : [];
    }

    /** Empieza un toque en `cuando` con la aguja en `vueltas`: el procesador y el duck, a la vez. */
    function empezarToque(cuando, vueltas) {
      // Tocado antes de que el release llegara al final: se sigue sobre la misma grabación.
      const sigueLaGrabacion = toque && cuando < toque.vuelta;
      toque = { vueltas: sigueLaGrabacion ? toque.vueltas : vueltas, vuelta: Infinity };
      montaje.nodo.port.postMessage({ tipo: 'toque', t: cuando, vueltas });
      agacharDuck(cuando);
    }

    function terminarToque(cuando, vueltas, velocidad) {
      if (enBucle) avisarDelBucle(); // el tempo de AHORA: la canción puede haber cambiado desde que se puso el bucle
      montaje.nodo.port.postMessage({ tipo: 'suelta', t: cuando, vueltas, velocidad });
      if (!toque) return;
      toque.vuelta = montaje.fuente === 'musica' ? cuando + tiempoDeViaje(toque.vueltas - vueltas, velocidad) : cuando;
      levantarDuck(toque.vuelta);
    }

    /**
     * El bucle a tempo: cada cuántos segundos vuelve el sonido (los primeros 1, 2, 4… tiempos en
     * los que cabe entero) y la hora de un 1 del compás. Null sin canción, sin disco o en radio
     * (su reproductor va con otro reloj): entonces el bucle es el del disco.
     */
    function rejillaDelBucle() {
      const estado = typeof state !== 'undefined' && state ? state : null;
      const paso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0;
      const proximoPaso = estado ? Number(estado.nextNoteTime) : NaN;
      if (!montaje || !montaje.disco || montaje.ctx !== window.audioCtx || !estado || estado.playing === false) return null;
      if (!(paso > 0) || !Number.isFinite(proximoPaso)) return null;
      const segundosDelSonido = (montaje.disco.finDelSonido - montaje.disco.inicioDelSonido) * montaje.disco.vueltas * SEGUNDOS_POR_VUELTA;
      const negra = 4 * paso;
      let tiempos = 1;
      while (tiempos < TIEMPOS_MAXIMOS_DEL_BUCLE && tiempos * negra < segundosDelSonido) tiempos *= 2;
      const pasosPorCompas = Number(window.timeSignatureSystem?.stepsPerBar) || 16;
      const enElCompas = (((Math.round(Number(estado.step) || 0) % pasosPorCompas) + pasosPorCompas) % pasosPorCompas);
      // El origen es el 1 de un compás MÚLTIPLO del periodo (contando desde el principio de la canción):
      // con el 1 del compás de ahora, un bucle de dos o cuatro compases saltaba de sitio en cada reaviso.
      const compasesDelPeriodo = Math.max(1, Math.round((tiempos * 4) / pasosPorCompas));
      const compas = Math.floor((Number(estado.playbackStepCounter) || 0) / pasosPorCompas);
      return { periodo: tiempos * negra, uno: proximoPaso - (enElCompas + (compas % compasesDelPeriodo) * pasosPorCompas) * paso };
    }

    /** Le dice al procesador si hay bucle y, si se puede, a qué tempo. */
    function avisarDelBucle() {
      const rejilla = enBucle ? rejillaDelBucle() : null;
      montaje.nodo.port.postMessage({ tipo: 'bucle', activo: enBucle, periodo: rejilla ? rejilla.periodo : 0, uno: rejilla ? rejilla.uno : 0 });
      periodoAvisado = rejilla ? rejilla.periodo : 0;
      unoAvisado = rejilla ? rejilla.uno : 0;
      if (enBucle && !vigiando) vigiando = setTimeout(vigilarElTempo, CADA_VIGIA_DEL_TEMPO_MS) !== null;
    }
    function vigilarElTempo() { // con el disco suelto en bucle nadie manda nada: si la canción cambia de tempo, se le vuelve a decir al procesador
      vigiando = false;
      if (!montaje || !montaje.listo || !enBucle) return;
      const rejilla = rejillaDelBucle();
      // Se reavisa si cambia el periodo (el tempo) o si la rejilla se ha movido de sitio (un parar y arrancar, o
      // un tempo que derivó poco a poco): lo que el bucle se ha desfasado, medido dentro de un periodo.
      const vueltas = rejilla ? (rejilla.uno - unoAvisado) / rejilla.periodo : 0;
      const desfase = rejilla ? Math.abs(vueltas - Math.round(vueltas)) * rejilla.periodo : 0;
      if (Math.abs((rejilla ? rejilla.periodo : 0) - periodoAvisado) > periodoAvisado * 0.0005 || desfase > DESFASE_TOLERADO_S) avisarDelBucle();
      else vigiando = setTimeout(vigilarElTempo, CADA_VIGIA_DEL_TEMPO_MS) !== null;
    }

    /** Lo que llega del móvil (el puente no mira dentro). */
    function recibir(dato) {
      if (FUENTES.indexOf(dato.fuente) >= 0) fuentePedida = dato.fuente;
      if (Number.isInteger(dato.hueco) && dato.hueco >= 0 && dato.hueco < 8) huecoPedido = dato.hueco;
      if (typeof dato.pista === 'string' && dato.pista.length > 0 && dato.pista.length <= 120) pistaPedida = dato.pista;
      if (dato.abierto === true) {
        abierto = true;
        montar();
      } else if (dato.abierto === false) {
        abierto = false;
        desmontar();
        return;
      }
      if (typeof dato.auto === 'boolean') volumenAutomatico = dato.auto;
      if (numerico(dato.volumen)) volumenDelPlato = Math.max(0, Math.min(1, dato.volumen));
      if ((typeof dato.auto === 'boolean' || numerico(dato.volumen)) && montaje && montaje.listo && montaje.cableada) {
        montaje.salida.gain.setTargetAtTime(nivelDeLaSalida(), Number(montaje.ctx.currentTime) || 0, CAMBIO_DE_VOLUMEN_S);
      }
      if (typeof dato.bucle === 'boolean' && dato.bucle !== enBucle) {
        enBucle = dato.bucle;
        if (montaje && montaje.listo) avisarDelBucle();
      }
      // Con otro disco puesto (la grabación pedida aún carga, la voz pedida no existe) el dedo NO rasca:
      // antes rascaba la fuente anterior —la canción— mientras el móvil decía «cargando».
      if (!abierto || !montaje || !montaje.listo || !discoPedidoPuesto()) return;
      const puntos = puntosValidos(dato.puntos);
      const fader = puntosValidos(dato.fader);
      const ultimaHora = [...puntos, ...fader].reduce((maximo, punto) => Math.max(maximo, punto[0]), -Infinity);
      const suelta = dato.suelta && numerico(dato.suelta.t) && numerico(dato.suelta.vueltas) ? dato.suelta : null;
      const horaDeReferencia = suelta ? Math.max(ultimaHora, suelta.t) : ultimaHora;
      if (!Number.isFinite(horaDeReferencia)) return;
      const aAudio = relojDeAudio(horaDeReferencia);
      const puerto = montaje.nodo.port;
      if (puntos.length) {
        const enAudio = puntos.map(([hora, vueltas]) => [aAudio(hora), vueltas]);
        // El primer lote tras soltar (o el primero de todos) es un toque nuevo.
        if (!toque || toque.vuelta !== Infinity) empezarToque(enAudio[0][0], enAudio[0][1]);
        puerto.postMessage({ tipo: 'puntos', puntos: enAudio });
      }
      if (fader.length) {
        puerto.postMessage({ tipo: 'fader', puntos: fader.map(([hora, valor]) => [aAudio(hora), Math.max(0, Math.min(1, valor))]) });
      }
      if (suelta && toque && toque.vuelta === Infinity) {
        // La velocidad al soltar (patinando o lanzado), acotada: un móvil antiguo no la manda (0).
        const velocidad = numerico(suelta.velocidad) ? Math.max(-3, Math.min(3, suelta.velocidad * SEGUNDOS_POR_VUELTA)) / SEGUNDOS_POR_VUELTA : 0;
        terminarToque(aAudio(suelta.t), suelta.vueltas, velocidad);
      }
    }

    /** La grabación pedida ya está descifrada (mando-pistas.js): si se sigue queriendo esa, al disco. */
    function alTenerLaPista(archivo) {
      if (montaje && montaje.listo && abierto && fuentePedida === 'pista' && pistaPedida === archivo) cablear('pista');
    }

    /** Llega una voz nueva (mando-voz.js): si el plato está rascando ESA voz, se cambia el disco. */
    function alNuevaVoz(hueco) {
      if (montaje && montaje.listo && montaje.fuente === 'voz' && (hueco === undefined || hueco === montaje.hueco)) cablear('voz');
    }

    /** Sin mando (o sin móvil en la sala): nada sonando, la canción de vuelta y nada montado. */
    function soltar() {
      abierto = false;
      enBucle = false;
      volumenDelPlato = VOLUMEN_DE_SIEMPRE;
      volumenAutomatico = true;
      if (montaje && montaje.nodo) montaje.nodo.port.postMessage({ tipo: 'parar' });
      desmontar();
    }

    return {
      recibir: recibir,
      soltar: soltar,
      alNuevaVoz: alNuevaVoz,
      montado: () => Boolean(montaje && montaje.listo),
      fuente: () => (montaje ? montaje.fuente : null),
    };
  }

  const platos = new Map(); // número del móvil → su plato
  let ultimoPlato = null;   // el último que se ha usado (las sondas preguntan por él)
  const SIN_NUMERO = 'unico';

  function platoDe(dato) {
    const id = dato && dato.origen && typeof dato.origen.id === 'string' ? dato.origen.id : SIN_NUMERO;
    if (!platos.has(id)) {
      if (platos.size >= MAXIMO_DE_PLATOS && !(dato && dato.abierto === true)) return null;
      while (platos.size >= MAXIMO_DE_PLATOS) {
        const [masViejo, plato] = platos.entries().next().value; // tope: el más viejo se desmonta
        plato.soltar();
        platos.delete(masViejo);
      }
      platos.set(id, crearPlato(id));
    }
    ultimoPlato = platos.get(id);
    return ultimoPlato;
  }

  function recibirDeUnMovil(dato) {
    const plato = platoDe(dato);
    if (plato) plato.recibir(dato);
  }

  /**
   * Se ha ido algún móvil (o el pánico): se desmontan los platos de los que ya no están. Sin la
   * lista de móviles (un relé de antes), o con `todos`, se desmontan todos.
   */
  function soltar(todos) {
    const permisos = window.MandoMovil && window.MandoMovil.permisos;
    // «Apagar» o una caída del relé dejan `mandos()` a 0 sin presencia nueva (19-11, auditoría): la lista de permisos
    // seguía con los móviles de antes, ningún plato se desmontaba y el dedo puesto dejaba la canción muda hasta recargar.
    const sinNadie = !(window.MandoMovil && typeof window.MandoMovil.mandos === 'function' && window.MandoMovil.mandos() > 0);
    if (sinNadie) todos = true;
    const quedan = todos !== true && permisos && typeof permisos.estado === 'function' ? permisos.estado().moviles.map((movil) => movil.id) : null;
    for (const [id, plato] of Array.from(platos.entries())) {
      if (quedan && quedan.indexOf(id) >= 0 && id !== SIN_NUMERO) continue;
      plato.soltar();
      platos.delete(id);
      if (ultimoPlato === plato) ultimoPlato = null;
    }
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    if (!window.MandoMovil) return;
    window.MandoMovil.extensiones.plato = { recibir: recibirDeUnMovil, soltar: soltar };
    window.MandoMovil.plato = {
      recibir: recibirDeUnMovil,
      soltar: soltar,
      soltarTodos: () => soltar(true), // el pánico
      alNuevaVoz: (hueco) => { for (const plato of platos.values()) plato.alNuevaVoz(hueco); },
      cuantos: () => platos.size,
      montado: () => Boolean(ultimoPlato && ultimoPlato.montado()), // para las sondas
      fuente: () => (ultimoPlato ? ultimoPlato.fuente() : null),   // para las sondas
      get fuenteDelWorklet() { return fuenteDelWorklet(); },     // para las sondas
    };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

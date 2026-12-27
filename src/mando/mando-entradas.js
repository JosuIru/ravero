/**
 * MANDO MÓVIL — lo que llega del móvil para el MOTOR (Fases 3, 4 y 6; separado del puente el 29-09)
 * ==================================================================================================
 * Aquí se GUARDA lo que manda el móvil para que lo lea el motor, sin decidir nada de música:
 *   · las ruletas (`desvio` / `soltar`): `MandoMovil.desvios`, que lee mando-desvio.js;
 *   · los golpes de la txalaparta y los pads (`golpe`, `disparo`, `suelta-pad`): las colas
 *     `MandoMovil.golpes` y `MandoMovil.disparos`, que vacía mando-instrumento.js;
 *   · el tempo sugerido (`tempo`), el piano (`nota`) y el volumen maestro (`volumen`);
 *   · y la fontanería del móvil: el `eco` (mide la red) y `pide-senal` (el Escenario).
 * Vivía dentro de mando-puente.js; salió cuando el puente llegó a su tope de tamaño. Cada tipo es
 * una extensión; al soltar el mando (se fue el móvil, se cortó), las ruletas vuelven desvaneciendo
 * y las colas se vacían.
 */
(function () {
  "use strict";

  // --- Fase 3: desvíos continuos -----------------------------------------------------
  // El motor NO sabe que existe un mando. Lo único que hace es, si el objeto existe,
  // sumar lo que hay aquí a su propio valor base — que sigue mandando. Neutro = 0.
  //
  // `recibido` es lo último que dijo el móvil; `aplicado` es lo que lee el motor. Se
  // separan por una razón de oído: al soltar (o si se cae la conexión) el desvío NO se
  // corta de golpe, se desvanece a neutro en ~0,5 s (por tiempo, ver SOLTAR SIN ARRASTRE), que es lo que suena a «suelto el
  // mando» y no a un escalón del filtro. Mientras el móvil sigue mandando se copia tal
  // cual: el móvil ya filtra y manda como mucho 30 veces por segundo.
  //
  // `aire` es la mano delante de la cámara (Fase 4). Va en su propio canal y no dentro de
  // `envios` —que ya lo mueve el giro— para que los dos SUMEN en el motor en vez de pisarse
  // (mando-desvio.js monta un nodo por canal sobre el mismo bus).
  // `reverb` y `delay` (28-09): las ruletas del mando web los separan; `envios` los mueve juntos.
  // `resonancia` (28-09): la lee cada voz al nacer (trigger-one-shot.js) como un factor sobre su Q.
  // `bateria`, `bajo` y `melodia` (28-09): volumen por grupo, sumado en cada canal (mando-desvio.js).
  // `picado` y `bombeo` (06-10): los dos a tempo —trance gate y sidechain fingido—, en mando-desvio.js.
  // `jet` (phaser/flanger) y `lofi` (bitcrusher/radio), misma fecha: cadenas del máster, en mando-color.js.
  const DESVIOS = ["filtro", "envios", "aire", "reverb", "delay", "resonancia", "bateria", "bajo", "melodia", "energia", "picado", "bombeo", "jet", "lofi", "ruido", "freno", "tiro", "graves", "medios", "agudos", "anchura", "saturacion", "reverbPropia"];   // reverbPropia: la de los instrumentos del móvil en la radio (mando-efectos-en-la-radio.js)
  const recibido = Object.fromEntries(DESVIOS.map((destino) => [destino, 0]));
  const aplicado = Object.fromEntries(DESVIOS.map((destino) => [destino, 0]));
  // Lo que añade la matriz de clavijas (mando-clavijas.js, 31-10): SUMA a la ruleta, no la pisa. Con una
  // clavija puesta, el dial sigue siendo el punto de partida de la modulación.
  const modulacion = Object.fromEntries(DESVIOS.map((destino) => [destino, 0]));
  const objetivoDe = (destino) => Math.max(-1, Math.min(1, recibido[destino] + modulacion[destino]));
  let bucleDesvios = 0;

  // --- Fase 4: instrumento (txalaparta) y tempo sugerido -----------------------------
  // El móvil manda GOLPES (percusión en directo) y una SUGERENCIA de tempo. Aquí solo se
  // guardan; los lee el motor (src/mando/mando-instrumento.js). El puente no decide nada.
  const GOLPES_MAX = 8; // un golpe que llega tarde ya no es un golpe
  const golpes = [];
  const disparos = []; // pads del mando web (28-09): como los golpes, un pad que llega tarde no suena
  let tempoSugerido = null;

  function esDestinoValido(destino) {
    return DESVIOS.indexOf(destino) >= 0;
  }

  function acotar(valor) {
    if (!Number.isFinite(valor)) return 0;
    return Math.max(-1, Math.min(1, valor));
  }

  // SOLTAR SIN ARRASTRE (2026-10-22, el usuario: «las ruletas llegaban tarde… el eco como que se
  // quedaba un poco atascado»). La vuelta al centro avanzaba un 6 % POR FOTOGRAMA: ~1,5 s con Ravero
  // a la vista y ~3 s con la pestaña detrás (el paso oculto va a 30 Hz), y en el eco eso es la
  // realimentación alta dos o tres segundos después de soltar, con las repeticiones amontonándose.
  // Ahora va por TIEMPO, igual con la pestaña delante o detrás: constante de 0,1 s, en el centro en
  // ~0,5 s. Sigue siendo un desvanecido (sin chasquido), pero suelta cuando sueltas.
  const SOLTAR_CONSTANTE_S = 0.1;
  let momentoDelPasoAnterior = 0;

  function fraccionDelPaso() {
    const ahora = performance.now();
    const segundos = Math.min(0.25, Math.max(0, (ahora - momentoDelPasoAnterior) / 1000));
    momentoDelPasoAnterior = ahora;
    return 1 - Math.exp(-segundos / SOLTAR_CONSTANTE_S);
  }

  function animarDesvaneo() {
    bucleDesvios = 0;
    const fraccion = fraccionDelPaso();
    let sigue = false;
    for (const destino of DESVIOS) {
      const objetivo = objetivoDe(destino);
      const actual = aplicado[destino];
      const paso = objetivo - actual;
      if (Math.abs(paso) < 0.004) {
        aplicado[destino] = objetivo;
        continue;
      }
      aplicado[destino] = actual + paso * fraccion;
      sigue = true;
    }
    if (sigue) bucleDesvios = window.MandoMovil.alSiguientePaso(animarDesvaneo);
  }

  function arrancarDesvaneo() {
    if (bucleDesvios) return;
    momentoDelPasoAnterior = performance.now();
    bucleDesvios = window.MandoMovil.alSiguientePaso(animarDesvaneo);
  }

  function fijarDesvio(destino, valor) {
    if (!esDestinoValido(destino)) return;
    const v = acotar(valor);
    recibido[destino] = v;
    aplicado[destino] = objetivoDe(destino); // el móvil ya filtra: seguirlo sin retardo
    // Los nodos de envíos y volúmenes los monta el tick por compás; sin esto, el primer gesto
    // tardaba hasta un compás en oírse (o nunca, con la música parada). Montar es idempotente.
    if (window.MandoDesvio && window.audioCtx) window.MandoDesvio.asegurarDesvioEnvios(window.audioCtx);
  }

  /** La parte de la matriz de clavijas: la calcula Ravero a cada paso, así que se aplica sin desvanecer. */
  function modular(destino, valor) {
    if (!esDestinoValido(destino)) return;
    modulacion[destino] = acotar(valor);
    aplicado[destino] = objetivoDe(destino);
    if (window.MandoDesvio && window.audioCtx) window.MandoDesvio.asegurarDesvioEnvios(window.audioCtx);
  }

  function soltarModulacion(destino) {
    if (!esDestinoValido(destino)) return;
    modulacion[destino] = 0;
    arrancarDesvaneo();
  }

  function soltarDesvio(destino) {
    if (!esDestinoValido(destino)) return;
    recibido[destino] = 0;
    arrancarDesvaneo();
  }

  /** Hora del toque en el móvil, retraso medido y llegada aquí. Los valida mando-instrumento.js. */
  function cuandoSeToco(dato) {
    // La llegada con el reloj de lo que SUENA: con la radio, el de su reproductor (13-11).
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === "function" ? window.MandoMovil.dondeSuena() : null;
    const ctx = donde && donde.ctx ? donde.ctx : (typeof audioCtx !== "undefined" && audioCtx ? audioCtx : null);
    return { t: dato.t, retraso: dato.retraso, llegada: ctx ? ctx.currentTime : null };
  }

  // El Escenario del móvil pide (o deja de pedir) la señal del máster: mando-senal.js. Desde el 05-10
  // pueden mirarla varios a la vez (un móvil y Ravero Imagen): suena mientras la pida ALGUNO, y quien
  // se va de la sala deja de contar (alQuedan, con cada presencia).
  const quienMiraLaSenal = new Set();
  function recibirPideSenal(dato) {
    const quien = dato.origen && typeof dato.origen.id === "string" ? dato.origen.id : "?";
    if (dato.activa === true) quienMiraLaSenal.add(quien);
    else quienMiraLaSenal.delete(quien);
    pedirLaSenalSiAlguienMira();
  }

  function pedirLaSenalSiAlguienMira() {
    if (window.MandoMovil.senal) window.MandoMovil.senal.pedir(quienMiraLaSenal.size > 0, window.MandoMovil.enviar);
  }

  function alQuedan(ids) {
    let cambio = false;
    for (const quien of Array.from(quienMiraLaSenal)) {
      if (quien !== "?" && ids.indexOf(quien) < 0) {
        quienMiraLaSenal.delete(quien);
        cambio = true;
      }
    }
    if (cambio) pedirLaSenalSiAlguienMira();
  }

  // Fase 3: controles continuos. Solo se guardan; el motor los lee al disparar.
  function recibirDesvio(dato) {
    if (typeof dato.destino === "string") fijarDesvio(dato.destino, Number(dato.valor));
  }

  function recibirSoltar(dato) {
    if (typeof dato.destino === "string") soltarDesvio(dato.destino);
  }

  // Fase 4: instrumento en directo (txalaparta). Solo se guarda. Desde el 29-09 trae su tabla y su
  // hora; aquí se apunta CUÁNDO llegó (el bucle que lo toca puede pasar un fotograma después).
  function recibirGolpe(dato) {
    window.TemaDelOyente?.desdeElMovil(dato.origen && dato.origen.id);   // si su ritmo se hace tema, se le dice a él
    if (golpes.length >= GOLPES_MAX) golpes.shift();
    const vel = Number(dato.velocidad);
    golpes.push(Object.assign({
      mano: dato.mano === "der" ? "der" : "izq",
      velocidad: Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8,
      tabla: Number.isInteger(dato.tabla) ? dato.tabla : null,
      material: typeof dato.material === "string" ? dato.material : null,   // mando-tablas.js
      movil: (dato.origen && dato.origen.id) || null,   // de quién es: su volumen, su espacio y su eco (mando-sonido-propio.js)
    }, cuandoSeToco(dato)));
  }

  // El móvil mide el retraso de la red (29-09): el eco vuelve en el acto y tal cual. Desde el 05-10
  // lleva además la hora de Ravero al recibirlo y al contestar (t2, t3: el reloj común, mando-reloj.js)
  // y vuelve SOLO a quien lo mandó: repartido a todos, cada móvil medía también los ecos ajenos.
  function recibirEco(dato) {
    if (typeof dato.t !== "number" || !Number.isFinite(dato.t)) return;
    const reloj = window.MandoMovil.reloj;
    const recibido = reloj ? reloj.hora() : null;
    const respuesta = { v: 1, tipo: "eco", t: dato.t };
    if (recibido !== null) Object.assign(respuesta, { t2: recibido, t3: reloj.hora() });
    if (dato.origen && typeof dato.origen.id === "string") respuesta.para = dato.origen.id;
    window.MandoMovil.enviar(respuesta);
  }

  function recibirTempo(dato) {
    const v = Number(dato.valor);
    // null (o no numérico) = soltar la sugerencia; el motor vuelve a su tempo solo.
    tempoSugerido = (dato.valor === null || dato.valor === undefined || !Number.isFinite(v)) ? null : v;
  }

  // Fase 6: el piano. Como el `golpe`, no espera al compás: se toca y suena.
  function recibirNota(dato) {
    if (dato.on === true) window.TemaDelOyente?.desdeElMovil(dato.origen && dato.origen.id);
    // Desde el 30-09 la nota trae su hora, como el golpe: se coloca donde se tocó, no donde llegó.
    // Desde el 17-10, con su sonido y su nivel (mando-teclado-sonido.js valida el sonido; uno que no
    // conoce, o «defecto», toca con el instrumento del panel como siempre).
    // Desde el 22-10, con las cuatro ruletas del sonido (`ajustes`; mando-teclado-sonido.js las sanea).
    const timbre = dato.on === true && typeof dato.sonido === "string" && dato.sonido.length <= 24
      ? { sonido: dato.sonido, nivel: Number(dato.nivel), velocidad: Number(dato.velocidad), ajustes: dato.ajustes, origen: dato.origen && dato.origen.id }
      : null;
    // Con quién la toca (11-03): cada móvil pisa y suelta solo sus teclas (mando-instrumento.js).
    if (window.MandoInstrumento) window.MandoInstrumento.tocarNota(dato.tecla, dato.on === true, cuandoSeToco(dato), timbre, dato.deslizada === true, dato.origen && dato.origen.id);
  }

  // El móvil acaba de elegir el sonido del teclado (18-10): se carga ya, para que la primera tecla
  // suene con él y no con el de por defecto mientras llega el banco.
  function recibirSonidoDelTeclado(dato) {
    if (typeof dato.sonido === "string" && dato.sonido.length <= 24) window.MandoTecladoSonido?.precargar(dato.sonido);
  }

  // Las ruletas del sonido movidas con la tecla pisada (23-10): solo las notas de ESE móvil cambian.
  function recibirAjustesDelTeclado(dato) {
    if (typeof dato.sonido !== "string" || dato.sonido.length > 24) return;
    window.MandoTecladoSonido?.ajustarEnVivo(dato.sonido, dato.ajustes, dato.origen && dato.origen.id);
  }

  // Volumen maestro (28-09): los botones del mando y los físicos del móvil (desde la app).
  function recibirVolumen(dato) {
    const instrumento = window.MandoInstrumento;
    if (instrumento && instrumento.moverVolumen(Number(dato.paso))) window.MandoMovil.enviarEstado(); // se ve al momento
  }

  // Los pads del mando web (28-09): se encolan como los golpes; mando-instrumento.js los dispara
  // con su lista blanca. Aquí no se decide nada. Desde el 29-09 llevan su hora (como el golpe) y
  // `mantener` para redoblar hasta la suelta; desde el 01-10, `modo` (cómo suena un pad de voz:
  // lo entiende mando-voz.js, aquí solo se acota).
  function recibirDisparo(dato) {
    if (typeof dato.efecto !== "string") return;
    if (disparos.length >= GOLPES_MAX) disparos.shift();
    const modo = typeof dato.modo === "string" && dato.modo.length <= 16 ? dato.modo : null;
    disparos.push(Object.assign({ efecto: dato.efecto, mantener: dato.mantener === true, modo: modo }, cuandoSeToco(dato)));
  }

  // La suelta de un redoble va por la misma cola, detrás de su disparo: nunca lo adelanta.
  function recibirSueltaPad(dato) {
    if (typeof dato.efecto === "string") disparos.push({ efecto: dato.efecto, suelta: true });
  }

  // EL AUDIO DESPIERTO (01-10, «a veces puedo usar el mando sin darle al play y otras no»). El
  // grafo de audio de Ravero no existe hasta el primer gesto en el ordenador (o el play). Solo el
  // piano lo despertaba: un pad, un golpe o una ruleta que llegaban antes se quedaban sin audio
  // —y funcionaban «a veces», cuando ya se había tocado una tecla o dado al play—. Ahora lo
  // despierta CUALQUIER cosa que toque el móvil. Si aun así no arranca (el navegador exige un
  // clic en la página, y este Ravero no ha recibido ninguno), se le dice al móvil.
  const NO_DESPIERTAN = ["pide-estado", "pide-catalogo", "pide-aparatos", "pide-senal", "eco", "voto", "momento", "volumen", "micro", "reaccion", "registro"];
  const CADA_DESPERTAR_MS = 1000;
  const ESPERA_DEL_ARRANQUE_MS = 400;
  const CADA_AVISO_SIN_AUDIO_MS = 4000;
  let ultimoDespertar = -Infinity;
  let ultimoAvisoSinAudio = -Infinity;

  // LA SALIDA CERRADA TRAS LA PAUSA (2026-10-03, el usuario: "cuando le doy al pause ya no puedo lanzar
  // samples o usar los discos desde el mando hasta que no le doy al play"). Parar cierra la salida del
  // máster (playback-stop.js baja masterOutputGain a 0): el audio estaba despierto pero mudo. Antes del
  // primer play nunca se había cerrado, por eso sí funcionaba al principio. El piano ya la reabría
  // (mando-instrumento.js, asegurarQueSeOye); ahora la reabre cualquier cosa que suene desde el móvil,
  // para poder meter efectos y grabaciones antes de que empiece la música. Barato si ya está abierta.
  function abrirLaSalidaSinMusica() {
    const estado = typeof state !== "undefined" ? state : null;
    if (!estado || estado.playing !== false || !audioEnMarcha() || typeof window.ensureKeyboardAudibleRouting !== "function") return;
    try {
      window.ensureKeyboardAudibleRouting(true);
    } catch (e) {
      window.RedDeFallos?.avisar(e, "abrir la salida sin música para el mando");
    }
  }

  function audioEnMarcha() {
    // Con la radio suena SU reproductor (15-11): el contexto del directo puede estar parado y no por eso falta audio;
    // antes, cada toque en la radio devolvía al móvil un «sin audio» falso.
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === "function" ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return Boolean(donde.ctx) && donde.ctx.state === "running";
    return typeof audioCtx !== "undefined" && Boolean(audioCtx) && audioCtx.state === "running";
  }

  function despertarElAudio(tipo) {
    if (NO_DESPIERTAN.indexOf(tipo) >= 0) return;
    abrirLaSalidaSinMusica();
    if (audioEnMarcha() || typeof window.warmupAudioFromUserGesture !== "function") return;
    const ahora = Date.now();
    if (ahora - ultimoDespertar < CADA_DESPERTAR_MS) return;
    ultimoDespertar = ahora;
    try {
      if (tipo !== "nota") window.warmupAudioFromUserGesture(); // el piano ya lo despierta él al tocar (mando-instrumento.js)
    } catch (e) {
      window.RedDeFallos?.avisar(e, "despertar el audio desde el mando");
    }
    setTimeout(() => {
      abrirLaSalidaSinMusica(); // si dormía, la salida se abre en cuanto despierta
      if (audioEnMarcha() || Date.now() - ultimoAvisoSinAudio < CADA_AVISO_SIN_AUDIO_MS) return;
      ultimoAvisoSinAudio = Date.now();
      const puente = window.MandoMovil;
      if (puente && typeof puente.enviar === "function") puente.enviar({ v: 1, tipo: "acuse", accion: "sonar", aceptada: false, motivo: "sin-audio" });
    }, ESPERA_DEL_ARRANQUE_MS);
  }

  /** Sin mando: las ruletas vuelven desvaneciendo, las colas se vacían y nada queda colgado. */
  function soltar() {
    for (const destino of DESVIOS) recibido[destino] = 0;
    golpes.length = 0;      // un golpe que llega tarde no debe sonar al reconectar
    disparos.length = 0;    // ni un pad
    tempoSugerido = null;   // sin mando, el tempo vuelve a ser solo del motor
    if (window.MandoInstrumento) window.MandoInstrumento.soltarNotas(); // ninguna nota colgada
    quienMiraLaSenal.clear();
    if (window.MandoMovil && window.MandoMovil.senal) window.MandoMovil.senal.pedir(false); // nadie mira el Escenario (la pantalla la vuelve a pedir sola)
    arrancarDesvaneo();
  }

  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente || !puente.extensiones) return;
    // `desvios` es el punto de contacto con el motor: mando-desvio.js lo lee y lo SUMA a su valor
    // base. Neutro 0. Las colas las vacía mando-instrumento.js.
    puente.desvios = aplicado;
    puente.modular = modular;
    puente.soltarModulacion = soltarModulacion;
    puente.golpes = golpes;
    puente.disparos = disparos;
    puente.despertarElAudio = despertarElAudio; // el puente lo llama con cada mensaje del móvil
    puente.alQuedan = alQuedan; // el puente lo llama con cada presencia: quién sigue en la sala
    // tempoSugerido se lee vivo (número o null): el motor lo consulta al calcular el tempo.
    Object.defineProperty(puente, "tempoSugerido", { get: () => tempoSugerido, enumerable: true, configurable: true });
    const nada = () => {};
    const receptores = {
      desvio: recibirDesvio, soltar: recibirSoltar, golpe: recibirGolpe, disparo: recibirDisparo,
      "suelta-pad": recibirSueltaPad, tempo: recibirTempo, nota: recibirNota, volumen: recibirVolumen,
      eco: recibirEco, "pide-senal": recibirPideSenal, "teclado-sonido": recibirSonidoDelTeclado,
      "teclado-ajustes": recibirAjustesDelTeclado,
    };
    // Se suelta todo una sola vez (desde el primero), no una vez por tipo.
    for (const [tipo, recibirTipo] of Object.entries(receptores)) {
      puente.extensiones[tipo] = { recibir: recibirTipo, soltar: tipo === "desvio" ? soltar : nada };
    }
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get("mando")) {
    iniciar();
  } else if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("ravero:mando-encendido", iniciar, { once: true });
  }
})();

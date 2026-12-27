/**
 * RAVERO SEGUIDOR — otro ordenador toca pistas del máster (2026-10-05)
 * ====================================================================
 * Se abre con el enlace «🔊 Otro ordenador toca pistas» del panel del mando del máster:
 *   index.html?seguir=<wss://relé/sala/CÓDIGO>#t=<llave del anfitrión>[&g=bateria,bajo]
 * (o con el relé del PC: ?seguir=ws://192.168.1.20:8124#t=…). Este Ravero NO compone: entra en la
 * sala como pantalla, dice qué grupos toca (batería, bajo, armonía, melodía) y el máster le manda
 * esas notas con la hora a la que suenan allí (mando-reparto.js). Aquí se tocan con el MISMO motor
 * (los mismos embudos: triggerInstrumentOneShotAt y triggerKick/Snare/Hat/Clap), en el instante
 * que dice el reloj común:
 *
 *   hora del máster ─(desfase, por eco tipo NTP)→ hora de aquí ─(getOutputTimestamp)→ tiempo de audio
 *
 * Una nota que llega tarde (la red se atascó más que el adelanto del planificador del máster, que
 * va 120-240 ms por delante) se toca en cuanto se puede si va menos de 80 ms tarde, y si no se
 * tira: una nota a destiempo suena peor que una que falta. Se cuentan las dos.
 *
 * DOS MODOS (05-10). `&m=toca` (por defecto): lo de arriba, tocar pistas del máster. `&m=compone`:
 * este Ravero COMPONE Y TOCA SU PROPIA MÚSICA (otro estilo), pero a la vez que el máster: mismo
 * tempo, compás alineado, misma tonalidad, los acordes y las secciones del máster. Eso lo hace
 * mando-companero.js con lo que aquí se recibe; este archivo pone la conexión, el reloj y el panel.
 *
 * Sin `?seguir=` este archivo no hace NADA (ni global, ni socket, ni panel). Con él, un solo
 * global: window.RaveroConjunto (la conexión y el reloj, para mando-companero.js y las pruebas).
 */
(function () {
  'use strict';

  const direccion = new URLSearchParams(location.search).get('seguir');
  if (!direccion || !/^wss?:\/\/[^\s#]+$/.test(direccion)) return;
  // El mismo relé que admite mando-nube.js (el propio, uno local de pruebas o el del PC en la red de casa): un enlace a un
  // relé ajeno pondría este altavoz a tocar lo que mande un desconocido (auditoría 10-16 §4).
  if (!/^(wss:\/\/[a-z0-9-]+\.mando-ravero-rele-nube\.workers\.dev|wss:\/\/rele\.raverostudio\.app|wss?:\/\/(127\.0\.0\.1|localhost|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?)(\/|$)/.test(direccion)) {
    console.warn('[mando] ?seguir ignorado: relé no admitido');
    return;
  }

  const fragmento = new URLSearchParams((location.hash || '').slice(1));
  // `&m=elige` (10-22): primero se pregunta qué papel hace este aparato (mando-elige-papel.js).
  if (fragmento.get('m') === 'elige') return;
  const llave = fragmento.get('t') || '';
  const GRUPOS = [
    { clave: 'bateria', nombre: '🥁 Batería' },
    { clave: 'bajo', nombre: '🎸 Bajo' },
    { clave: 'armonia', nombre: '🎹 Armonía y pads' },
    { clave: 'melodia', nombre: '🎺 Melodía' },
  ];
  // Tres modos: 'toca' (pistas del máster), 'compone' (su música, alineada) y 'reserva' (06-10: compone
  // alineado y CALLADO, y toma el relevo si el máster desaparece; mando-reserva.js).
  // Y 'envolvente' (06-10): un altavoz más en la sala, sin pistas propias (mando-envolvente.js); y
  // 'graba' (06-10): recibe una COPIA de sus grupos y los graba en silencio (mando-grabador.js).
  const MODOS = ['compone', 'reserva', 'envolvente', 'graba'];
  const modo = MODOS.indexOf(fragmento.get('m')) >= 0 ? fragmento.get('m') : 'toca';
  const compone = modo === 'compone' || modo === 'reserva';
  let ultimoPong = 0; // la última vez que el relé contestó (si contesta pero el máster calla, es el máster)
  let ultimoDelMaster = 0; // la última vez que llegó algo del máster (estado o conjunto)
  const oyentes = []; // quien quiere ver cada mensaje (mando-companero.js)
  // Dónde está este altavoz en la sala (envolvente): del enlace (&e=) o del desplegable del panel.
  let altavoz = modo === 'envolvente' ? fragmento.get('e') || 'tras-izquierda' : null;
  // EL MÓVIL SUMA, NO RESTA (06-10, el usuario: «deberían poder sonar a la vez que en el ordenador máster
  // sin restarle»). Un ordenador seguidor se QUEDA los grupos que elige y el máster deja de tocarlos; un
  // móvil no puede sustituir a nadie (su altavoz no da ni bombo ni bajo), así que pide COPIA: el máster lo
  // sigue tocando todo y el móvil añade su sonido desde otro sitio de la sala. Por eso su elección por
  // defecto es armonía y melodía, lo que un altavoz pequeño sí reproduce. `&suma=0` vuelve a ceder;
  // `&suma=1` hace sumar también a un ordenador.
  const suma = fragmento.get('suma') === '1' || (fragmento.get('suma') !== '0' && window.__NGM_REAL_MOBILE === true);
  // El grabador, por defecto, los cuatro: un archivo por grupo desde una sola pestaña (mando-grabador.js).
  const gruposPorDefecto = modo === 'envolvente' ? '' : modo === 'graba' ? GRUPOS.map((grupo) => grupo.clave).join(',') : (suma ? 'armonia,melodia' : 'bateria,bajo');
  const elegidos = new Set((compone ? '' : fragmento.get('g') || gruposPorDefecto).split(',').filter((grupo) => GRUPOS.some((uno) => uno.clave === grupo)));

  const ECOS_DE_ARRANQUE = 8;
  const ENTRE_ECOS_MS = 2000;
  const PING_MS = 30000;
  const TARDE_MAXIMA_S = 0.08;
  const MARGEN_S = 0.003;

  // margenMinMs: con cuánto tiempo de sobra llegó la nota más justa de las últimas 100 (lo que aguanta
  // la red ahora; las primeras salen con el adelanto de antes de que el máster lo suba).
  const cuentas = { tocadas: 0, tarde: 0, perdidas: 0, sinAudio: 0, sinReloj: 0, peorTardeMs: 0, margenMinMs: null };
  const margenesRecientes = [];
  let socket = null;
  // El máster lo echó (4003) o la sala/llave ya no vale (4001): volver a entrar solo al recuperar el foco le
  // devolvía la batería que el máster le había quitado.
  let rechazoDefinitivo = false;
  let intentos = 0;
  let temporizadores = [];
  let reparto = null; // lo que contesta el máster: quién toca cada grupo
  let miId = null; // quién soy en la sala (el máster lo dice en su acuse)
  // Quién era antes de reconectar (11-16): el relé da otro número a cada conexión, y el máster seguía mandando notas
  // al de antes —un altavoz fantasma que se lleva su parte de la armonía— hasta que el relé lo cerraba (90 s).
  let idAnterior = null;
  let generoDelMaster = null;
  let ultimaNota = 0; // la última nota que sonó aquí (para que el panel no diga «esperando» mientras suena)

  // --- El reloj común (la misma idea que src/mando/reloj-comun.ts del mando) -----------------
  const medidas = [];
  let desfase = null; // hora del máster − hora de aquí (ms)

  function hora() {
    return performance.timeOrigin + performance.now();
  }

  function alVuelta(t1, t2, t3, t4) {
    const retraso = t4 - t1 - (t3 - t2);
    if (![t1, t2, t3, t4].every(Number.isFinite) || t4 < t1 || t3 < t2 || retraso < 0 || retraso > 3000) return;
    medidas.push({ desfase: (t2 - t1 + (t3 - t4)) / 2, retraso: retraso });
    if (medidas.length > 24) medidas.shift();
    const mejores = medidas.slice().sort((a, b) => a.retraso - b.retraso).slice(0, 5).map((medida) => medida.desfase).sort((a, b) => a - b);
    const mitad = Math.floor(mejores.length / 2);
    const votado = mejores.length % 2 ? mejores[mitad] : (mejores[mitad - 1] + mejores[mitad]) / 2;
    desfase = desfase === null || Math.abs(votado - desfase) > 30 ? votado : desfase + (votado - desfase) * 0.25;
  }

  function errorMaximoMs() {
    return medidas.length ? Math.min.apply(null, medidas.map((medida) => medida.retraso)) / 2 : null;
  }

  /** El tiempo de audio de aquí en que suena la hora `horaMaster` del máster, o null. */
  function tiempoDeAudio(horaMaster) {
    const ctx = window.audioCtx;
    if (desfase === null || !ctx) return null;
    const horaLocal = horaMaster - desfase;
    if (typeof ctx.getOutputTimestamp === 'function') {
      const marca = ctx.getOutputTimestamp();
      if (marca && marca.contextTime > 0 && marca.performanceTime > 0) {
        return marca.contextTime + (horaLocal - (performance.timeOrigin + marca.performanceTime)) / 1000;
      }
    }
    const latencia = Number(ctx.outputLatency) || Number(ctx.baseLatency) || 0;
    return ctx.currentTime + (horaLocal - hora()) / 1000 - latencia;
  }

  // EL MARGEN, AL MÁSTER (2026-10-10, «150 tocadas, 14 tarde y 300 perdidas» con un altavoz Bluetooth). El
  // máster solo sabe que manda con 0,6 s; aquí se sabe si llegan a tiempo para ESTA salida (la del
  // Bluetooth tarda mucho más). Cada 2 s, lo más justo de los últimos 4 s (negativo = tarde) para que
  // el máster estire su adelanto (mando-reparto.js, alMargen).
  const VENTANA_DEL_MARGEN_MS = 4000;
  const CADA_CUANTO_EL_MARGEN_MS = 2000;
  let margenesParaElMaster = [];
  function contarElMargen() {
    const desde = Date.now() - VENTANA_DEL_MARGEN_MS;
    margenesParaElMaster = margenesParaElMaster.filter((medida) => medida[0] >= desde);
    if (compone || !margenesParaElMaster.length) return;
    enviar({ v: 1, tipo: 'margen-seguidor', margenMs: Math.min.apply(null, margenesParaElMaster.map((medida) => medida[1])) });
  }

  // --- Tocar lo que llega ----------------------------------------------------------------------
  function tocar(nota) {
    const ctx = window.audioCtx;
    // SIN AUDIO NO ES "TARDE" (2026-10-07, el usuario desde el móvil: «añadiendo pistas · 844 notas · 1322 perdidas»).
    // Una nota que llega con el audio de aquí parado (cargando, pantalla bloqueada, antes de «Activar el sonido»)
    // se contaba como perdida, igual que la que llega tarde por la red: el número mezclaba un fallo de red con un
    // móvil que simplemente aún no sonaba. Se cuentan aparte para que el panel diga cuál de los dos es.
    if (!ctx || ctx.state !== 'running') {
      cuentas.sinAudio += 1;
      return;
    }
    let cuando = tiempoDeAudio(Number(nota.h));
    if (cuando === null) {
      cuentas.sinReloj += 1;
      return;
    }
    const minimo = ctx.currentTime + MARGEN_S;
    margenesRecientes.push(Math.round((cuando - ctx.currentTime) * 1000));
    margenesParaElMaster.push([Date.now(), Math.round((cuando - ctx.currentTime) * 1000)]);
    if (margenesRecientes.length > 100) margenesRecientes.shift();
    cuentas.margenMinMs = Math.min.apply(null, margenesRecientes);
    if (cuando < minimo) {
      const tarde = minimo - cuando;
      cuentas.peorTardeMs = Math.max(cuentas.peorTardeMs, Math.round(tarde * 1000));
      if (tarde > TARDE_MAXIMA_S) {
        cuentas.perdidas += 1;
        return;
      }
      cuentas.tarde += 1;
      cuando = minimo;
    }
    // Con el mismo embudo que el máster (notas-compartidas.js), marcada como «de fuera»: no se vuelve a compartir.
    if (window.NotasCompartidas && window.NotasCompartidas.tocarNota(nota, cuando)) {
      cuentas.tocadas += 1;
      ultimaNota = Date.now();
    }
  }

  /** Sin play aquí la salida del máster de este Ravero está cerrada: se abre, como con el teclado. */
  function abrirLaSalida() {
    try {
      if (typeof window.resumeAudioContextIfNeeded === 'function') window.resumeAudioContextIfNeeded();
      if (typeof window.ensureKeyboardAudibleRouting === 'function' && !(window.state && window.state.playing)) window.ensureKeyboardAudibleRouting(true);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'abrir la salida del Ravero seguidor');
    }
  }

  // --- El móvil como altavoz (06-10) ------------------------------------------------------------
  // En un MÓVIL la pantalla se apaga sola a los 30 s y el navegador suspende el audio y la conexión:
  // el altavoz se queda mudo a mitad de canción. Pulsar «Activar el sonido» pide que la pantalla siga
  // encendida (Wake Lock, como la radio); el sistema lo suelta al salir de la pestaña, así que se
  // vuelve a pedir al volver, y a la vez se reanuda el audio que el navegador haya dormido.
  let quiereLaPantallaEncendida = false;
  let cerrojoDePantalla = null;
  function mantenerLaPantallaEncendida() {
    quiereLaPantallaEncendida = true;
    if (!navigator.wakeLock || document.hidden || cerrojoDePantalla) return;
    navigator.wakeLock.request('screen').then((cerrojo) => {
      cerrojoDePantalla = cerrojo;
      cerrojo.addEventListener('release', () => {
        if (cerrojoDePantalla === cerrojo) cerrojoDePantalla = null;
      });
    }).catch(() => { /* sin permiso (batería baja, Brave…): el altavoz sigue, la pantalla puede apagarse */ });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    alVolverDelSueno();
    if (!quiereLaPantallaEncendida) return;
    mantenerLaPantallaEncendida();
    abrirLaSalida();
  });

  // SEGUIR SONANDO CON LA PANTALLA APAGADA (2026-11-16, «deja de sonar si el móvil se suspende»): Web Audio a secas no
  // es «multimedia» para Android, y con la pantalla apagada duerme la pestaña. Un <audio> casi mudo, como la radio
  // (background-playback.js, sostenerCasiMudo); lo que se oye sigue saliendo directo, a la hora del reloj común.
  function sostenerEnSegundoPlano() {
    if (window.BackgroundPlayback && typeof window.BackgroundPlayback.sostenerCasiMudo === 'function') window.BackgroundPlayback.sostenerCasiMudo(textoDelTitulo());
  }

  function textoDelTitulo() {
    return modo === 'graba' ? '🎙 Grabador de pistas' : modo === 'envolvente' ? '🔈 Altavoz envolvente' : modo === 'reserva' ? '🛟 Ravero de reserva' : modo === 'compone' ? '🎼 Ravero en conjunto' : '🔊 Ravero seguidor';
  }

  // --- Cambiar de salida a mitad de canción (2026-10-10) ---------------------------------------
  // El usuario: «cuando conecto el móvil como envolvente y quiero conectarlo a un Bluetooth, deja de
  // sonar». Al cambiar la salida, Chrome en Android suspende el audio de la página —o lo deja «en
  // marcha» pero sin sonar por el aparato nuevo, hasta que el contexto se reabre—. El altavoz se
  // quedaba mudo y el panel contaba las notas como «con el audio parado». Aquí, con el sonido ya
  // activado: cuando cambian los aparatos de audio se SUSPENDE Y REANUDA el contexto (reabre la salida
  // en el aparato nuevo), y si el sistema lo suspende por su cuenta se reanuda. Si el navegador pide
  // un gesto para reanudar, el panel vuelve a enseñar «Activar el sonido». Las notas se recolocan
  // solas: cada una se calcula con getOutputTimestamp, que ya incluye el retraso del Bluetooth.
  const ESPERA_TRAS_CAMBIO_DE_SALIDA_MS = 400;
  let reabriendo = false;
  async function reabrirLaSalidaDeAudio(cerrarAntes) {
    const ctx = window.audioCtx;
    if (!ctx || !quiereLaPantallaEncendida || reabriendo || ctx.state === 'closed') return;
    reabriendo = true;
    try {
      if (cerrarAntes && ctx.state === 'running') await ctx.suspend();
      if (ctx.state !== 'running') await ctx.resume();
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'reabrir la salida de audio del altavoz tras cambiar de aparato');
    } finally {
      reabriendo = false;
      decirQueToco();
      pintar();
    }
  }
  if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
    navigator.mediaDevices.addEventListener('devicechange', () => {
      setTimeout(() => reabrirLaSalidaDeAudio(true), ESPERA_TRAS_CAMBIO_DE_SALIDA_MS);
    });
  }
  let vigilandoElAudio = null;
  function vigilarElAudio() {
    const ctx = window.audioCtx;
    if (!ctx || vigilandoElAudio === ctx) return;
    vigilandoElAudio = ctx;
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') reabrirLaSalidaDeAudio(false);
      else pintar();
    });
  }

  // --- La conexión -----------------------------------------------------------------------------
  function enviar(dato) {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(dato));
  }

  function enviarEco() {
    enviar({ v: 1, tipo: 'eco', t: hora() });
  }

  // Las pistas se reclaman SOLO con el audio en marcha (y se devuelven si se para). Medido el 05-10:
  // reclamarlas al conectar dejaba al máster sin batería mientras aquí nadie había pulsado «Activar
  // el sonido» — la batería no sonaba en NINGÚN sitio.
  let dichoQueToco = null;
  function audioEnMarcha() {
    return !!window.audioCtx && window.audioCtx.state === 'running';
  }

  // SE REANUNCIA CADA 10 S (06-10, revisión). Anunciarse una vez por conexión no basta: si el máster se
  // recarga o pierde la sala un momento, olvida a sus seguidores y compañeros, pero el socket de aquí
  // sigue abierto y nunca volvía a decir nada (el seguidor quedaba mudo; el compañero, desalineado).
  const REANUNCIAR_MS = 10000;
  let ultimoAnuncio = 0;
  function decirQueToco() {
    const toca = Date.now() - ultimoAnuncio >= REANUNCIAR_MS;
    if (compone) {
      // El compañero no le quita nada al máster: solo pide que le cuente su música.
      if (dichoQueToco === null || toca) {
        enviar(modo === 'reserva' ? { v: 1, tipo: 'companero', reserva: true } : { v: 1, tipo: 'companero' });
        ultimoAnuncio = Date.now();
      }
      dichoQueToco = 'compone';
      return;
    }
    // Las pistas, solo con el audio en marcha Y el reloj medido (06-10, revisión): sin reloj, aquí se tiran
    // las notas, y el máster ya ha dejado de tocarlas.
    const grupos = audioEnMarcha() && desfase !== null ? Array.from(elegidos).sort() : [];
    // El altavoz, con las mismas condiciones: sin reloj, sus notas sonarían donde no tocan.
    const comoAltavoz = altavoz && audioEnMarcha() && desfase !== null ? altavoz : null;
    const firma = grupos.join(',') + '|' + (comoAltavoz || '');
    if (firma === dichoQueToco && arguments.length === 0 && !toca) return;
    dichoQueToco = firma;
    ultimoAnuncio = Date.now();
    const anuncio = { v: 1, tipo: 'seguidor', grupos: grupos };
    if (idAnterior) anuncio.antes = idAnterior;
    if (comoAltavoz) anuncio.altavoz = comoAltavoz;
    if (modo === 'graba') anuncio.copia = true;
    else if (suma) anuncio.suma = true;
    enviar(anuncio);
  }

  // --- Una conexión que dice estar abierta y no lo está (2026-11-16) ----------------------------------------
  // El usuario: «muchas veces se desconectan todos y se quedan esperando notas del máster». Reproducido en
  // e2e-movil-envolvente (mando-ravero/rele-nube): cuando la red se corta SIN cerrar (el router se reinicia, la
  // wifi cambia de punto de acceso, el Android dormido pierde su sitio en la tabla NAT) el socket sigue «abierto»
  // aquí durante minutos: no llega nada, lo que se manda se pierde, y el panel sigue en «Conectado: esperando
  // notas del máster». El relé lo cierra a los 90 s, pero ese cierre tampoco llega. Ahora, tras unos segundos sin
  // recibir NADA (las notas, el estado, los ecos del reloj llegan sin parar), se pregunta al relé con un «ping»
  // —lo contesta Cloudflare sin despertar la sala: gratis— y si no contesta, la conexión está muerta: se abre
  // otra en el acto. El ping se juzga desde que SALIÓ: con los temporizadores espaciados de una pestaña en
  // segundo plano, un silencio largo sin haber preguntado no es una conexión muerta.
  const PREGUNTAR_TRAS_SILENCIO_MS = 3000;
  const ESPERA_DEL_PONG_MS = 4000;
  let ultimaEntrada = 0;
  let pingSinRespuestaDesde = 0;
  let reconexionPendiente = 0;
  let conexionesMuertas = 0;

  let ultimoVistazo = 0;
  let perdonado = false;
  function vigilarLaConexion() {
    const este = socket;
    if (!este || este.readyState !== WebSocket.OPEN) return;
    const ahora = Date.now();
    // Si el vistazo llega tarde, la página estuvo parada (congelada, hilo atascado): el pong puede estar en la cola
    // sin atender. Se le perdona una vuelta.
    const vistazoTardio = ultimoVistazo > 0 && ahora - ultimoVistazo > ESPERA_DEL_PONG_MS / 2;
    ultimoVistazo = ahora;
    if (pingSinRespuestaDesde && ahora - pingSinRespuestaDesde > ESPERA_DEL_PONG_MS) {
      if (vistazoTardio && !perdonado) {
        perdonado = true; // al siguiente vistazo, si sigue sin llegar nada, sí
        return;
      }
      conexionesMuertas += 1;
      darPorCaida(este, 'Sin respuesta del relé: reconectando…');
      return;
    }
    if (!pingSinRespuestaDesde && ahora - ultimaEntrada > PREGUNTAR_TRAS_SILENCIO_MS) {
      este.send('ping');
      pingSinRespuestaDesde = ahora;
      perdonado = false;
    }
  }

  /** Esta conexión ya no vale: se olvida (su `close`, si llega, ya no es de nadie) y se abre otra. */
  function darPorCaida(este, texto) {
    if (socket !== este) return;
    socket = null;
    temporizadores.forEach((uno) => clearTimeout(uno));
    temporizadores = [];
    try {
      este.close();
    } catch (e) {
      window.RedDeFallos?.anotar(e, 'cerrar la conexión del Ravero seguidor dada por muerta'); // ya se estaba cerrando
    }
    pintar(texto);
    reconectarEn(0);
  }

  function reconectarEn(esperaMs) {
    if (rechazoDefinitivo) return;
    if (reconexionPendiente) clearTimeout(reconexionPendiente);
    reconexionPendiente = setTimeout(() => {
      reconexionPendiente = 0;
      if (!socket) conectar();
    }, esperaMs);
  }

  // AL VOLVER DEL SUEÑO (2026-11-16, «deja de sonar si el móvil se suspende»). Con la pestaña congelada o el móvil
  // dormido no corre nada; al volver: (1) si estaba esperando para reconectar —la espera crece hasta 30 s mientras
  // no hay red—, se reconecta YA; (2) si la conexión dice estar abierta, se comprueba con un ping; (3) el reloj
  // común se vuelve a medir: en Android el reloj de la página (performance.now) no avanza con el teléfono
  // dormido, así que el desfase de antes ya no vale, y las medidas viejas, que eran las de menos retraso,
  // ganaban la votación a las nuevas durante casi un minuto (notas a deshora o fuera de tiempo).
  function alVolverDelSueno() {
    intentos = 0;
    if (!socket) {
      reconectarEn(0);
      return;
    }
    if (socket.readyState !== WebSocket.OPEN) return;
    volverAMedirElReloj();
    pingSinRespuestaDesde = 0;
    ultimaEntrada = 0; // que el próximo vistazo pregunte al relé
    vigilarLaConexion();
    if (quiereLaPantallaEncendida) sostenerEnSegundoPlano();
    decirQueToco(true);
  }

  function volverAMedirElReloj() {
    medidas.length = 0; // el desfase de antes se queda hasta la primera medida nueva, que lo sustituye
    for (let i = 0; i < ECOS_DE_ARRANQUE; i += 1) temporizadores.push(setTimeout(enviarEco, 50 + i * 250));
  }

  // EL RELOJ DE LA PÁGINA SE PARÓ: la hora del sistema y la de la página se separan de golpe (el teléfono durmió
  // con la pestaña viva). Se mira cada segundo; un salto de más de SALTO_DE_RELOJ_MS es eso, y se vuelve a medir.
  const SALTO_DE_RELOJ_MS = 250;
  let separacionDeRelojes = null;
  function vigilarElReloj() {
    const separacion = Date.now() - hora();
    if (separacionDeRelojes !== null && Math.abs(separacion - separacionDeRelojes) > SALTO_DE_RELOJ_MS) alVolverDelSueno();
    separacionDeRelojes = separacion;
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('online', alVolverDelSueno);
    window.addEventListener('pageshow', (evento) => {
      if (evento.persisted) alVolverDelSueno();
    });
  }
  document.addEventListener('resume', alVolverDelSueno); // la pestaña congelada vuelve (ciclo de vida de Chrome)

  // EL MÁSTER VUELVE (2026-11-16). Si el máster se cayó (red, recarga) y vuelve, olvidó a este aparato o lo dio por
  // caído; el reanuncio de cada 10 s lo arreglaba, pero eran hasta 10 s más de silencio. Su primer estado tras
  // un rato callado basta para volver a decirle qué toca este aparato, y medir otra vez el reloj.
  const MASTER_CALLADO_MS = 5000;
  let ultimaSenalDelMaster = 0;

  function recibir(evento) {
    const llegada = hora();
    ultimaEntrada = Date.now();
    pingSinRespuestaDesde = 0;
    if (evento.data === 'pong') {
      ultimoPong = Date.now();
      return;
    }
    let dato;
    try {
      dato = JSON.parse(evento.data);
    } catch (_e) {
      return; // basura: nada que tocar
    }
    if (!dato || dato.v !== 1) return;
    if (dato.tipo === 'estado' || dato.tipo === 'conjunto') ultimoDelMaster = Date.now();
    // Lo que llega por el relé a una pantalla lo manda el máster (el estado, las notas, la respuesta a los ecos), salvo la
    // bienvenida, que es del relé.
    const delMaster = dato.tipo !== 'bienvenida';
    const masterCallado = delMaster && ultimaSenalDelMaster > 0 && Date.now() - ultimaSenalDelMaster > MASTER_CALLADO_MS;
    if (delMaster) ultimaSenalDelMaster = Date.now();
    if (masterCallado) {
      volverAMedirElReloj();
      dichoQueToco = null;
      decirQueToco(true);
    }
    for (const oyente of oyentes) {
      try {
        oyente(dato);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'atender un mensaje del máster (Ravero en conjunto)');
      }
    }
    if (dato.tipo === 'eco' && typeof dato.t2 === 'number' && typeof dato.t3 === 'number') alVuelta(dato.t, dato.t2, dato.t3, llegada);
    else if (dato.tipo === 'notas' && Array.isArray(dato.notas)) {
      // Un lote para varios (06-10, `para: [lista]`): el relé ya filtra, pero si no es para mí no se toca.
      const destinatarios = Array.isArray(dato.para) ? dato.para : null;
      if (!destinatarios || miId === null || destinatarios.indexOf(miId) >= 0) dato.notas.forEach(tocar);
    }
    else if (dato.tipo === 'seguidor-acuse') {
      reparto = dato.quien || null;
      if (typeof dato.tu === 'string') {
        if (miId !== dato.tu) idAnterior = null; // el máster ya sabe quién soy ahora (y ha olvidado al de antes)
        miId = dato.tu;
      }
      // EL MÁSTER ME DIO POR CAÍDO (06-10): sin noticias mías unos segundos devuelve mis grupos a su sitio
      // (mando-reparto.js). Si el acuse llega, estoy vivo: los pido otra vez YA, sin esperar al reanuncio
      // de 10 s. Solo un seguidor que se queda grupos (los que suman y graban no ceden nada).
      const misGrupos = Array.isArray(dato.grupos) ? dato.grupos : [];
      if (!compone && !suma && modo !== 'graba' && misGrupos.length === 0 && elegidos.size > 0 && audioEnMarcha() && desfase !== null) {
        dichoQueToco = null;
        decirQueToco();
      }
    }
    else if (dato.tipo === 'estado') {
      // Solo se enseña: el género de aquí NO se toca (tiene su setter canónico, que además recompone).
      // Las notas ya traen el instrumento que eligió el máster.
      generoDelMaster = typeof dato.genero === 'string' ? dato.genero : null;
    }
    pintar();
  }

  function conectar() {
    let este;
    try {
      este = new WebSocket(direccion);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'abrir la conexión del Ravero seguidor');
      return;
    }
    socket = este;
    este.addEventListener('open', () => {
      intentos = 0;
      if (miId) idAnterior = miId;
      miId = null;
      ultimaEntrada = Date.now();
      pingSinRespuestaDesde = 0;
      medidas.length = 0;
      desfase = null;
      este.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'pantalla', nombre: 'Ravero seguidor', token: llave }));
      enviar({ v: 1, tipo: 'pide-estado' });
      dichoQueToco = null; // sala nueva (o reconexión): se vuelve a decir
      decirQueToco();
      for (let i = 0; i < ECOS_DE_ARRANQUE; i += 1) temporizadores.push(setTimeout(enviarEco, 200 + i * 250));
      temporizadores.push(setInterval(enviarEco, ENTRE_ECOS_MS));
      temporizadores.push(setInterval(contarElMargen, CADA_CUANTO_EL_MARGEN_MS));
      temporizadores.push(setInterval(vigilarLaConexion, 1000));
      // La reserva pregunta al relé cada segundo: si él contesta y el máster calla, el caído es el máster
      // (y no esta red). El «ping» lo contesta el relé sin despertar a nadie: no cuesta mensajes.
      if (modo === 'reserva') temporizadores.push(setInterval(() => {
        if (este.readyState === WebSocket.OPEN) este.send('ping');
      }, 1000));
      temporizadores.push(setInterval(() => {
        if (este.readyState === WebSocket.OPEN) este.send('ping');
        abrirLaSalida();
      }, PING_MS));
      pintar(compone ? 'Conectado al máster' : 'Conectado: esperando notas del máster…');
    });
    este.addEventListener('message', recibir);
    este.addEventListener('close', (evento) => {
      if (socket !== este) return;
      socket = null;
      temporizadores.forEach((uno) => clearTimeout(uno));
      temporizadores = [];
      if (evento.code === 4001 || evento.code === 4003) {
        rechazoDefinitivo = true;   // ni el foco ni el despertar lo vuelven a meter: hace falta abrir otra vez el enlace
        pintar(evento.code === 4003 ? 'El máster ha cerrado este ordenador' : 'La sala no existe o la llave cambió: abre otra vez el enlace del máster');
        return;
      }
      const espera = Math.min(30000, 1000 * Math.pow(2, intentos));
      intentos += 1;
      pintar('Sin conexión: reintento en ' + Math.round(espera / 1000) + ' s');
      reconectarEn(espera);
    });
    este.addEventListener('error', () => {});
  }

  // --- El panel --------------------------------------------------------------------------------
  let panel = null;
  let textoEstado = 'Conectando…';

  // EL PANEL (05-10, el usuario: «queda por debajo de la interfaz del Ravero simple, y en la esquina
  // inferior derecha ya hay 3 botones pisándose»). La fachada oculta todo lo que no lleve la clase
  // sm-flota-encima; y va ARRIBA a la derecha, bajo la cabecera, PLEGABLE: con el sonido en marcha se
  // queda en una pastilla de una línea con el estado, y se despliega al tocarla.
  let plegado = false;
  let plegadoAMano = false;

  function plegar(siONo) {
    plegado = siONo;
    panel.cuerpo.style.display = plegado ? 'none' : 'grid';
    panel.flecha.textContent = plegado ? '▸' : '▾';
  }

  function montarPanel() {
    panel = document.createElement('aside');
    panel.id = 'raveroSeguidor';
    panel.className = 'sm-flota-encima';
    panel.style.cssText = 'position:fixed;right:16px;top:72px;z-index:100000;max-width:min(360px,calc(100vw - 32px));' +
      'background:rgba(8,14,20,.94);color:#e8eef2;border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:8px 12px;' +
      'font:13px system-ui,sans-serif;display:grid;gap:8px;box-shadow:0 6px 24px rgba(0,0,0,.4)';
    const cabecera = document.createElement('button');
    cabecera.type = 'button';
    cabecera.style.cssText = 'all:unset;cursor:pointer;display:flex;gap:8px;align-items:center;justify-content:space-between';
    cabecera.title = 'Plegar o desplegar';
    const cabeceraTitulo = document.createElement('b');
    cabeceraTitulo.textContent = textoDelTitulo();
    const resumen = document.createElement('span');
    resumen.style.cssText = 'color:#9fd3ff;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap';
    const flecha = document.createElement('span');
    flecha.textContent = '▾';
    cabecera.append(cabeceraTitulo, resumen, flecha);
    cabecera.addEventListener('click', () => {
      plegadoAMano = true;
      plegar(!plegado);
    });
    const cuerpo = document.createElement('div');
    cuerpo.style.cssText = 'display:grid;gap:8px';
    const ayuda = document.createElement('div');
    ayuda.style.cssText = 'color:#9fb0bc;font-size:12px';
    ayuda.textContent = modo === 'graba'
      ? 'Este ordenador graba, en silencio, cada grupo en su archivo (batería, bajo, armonía y melodía, alineados). Activa el sonido una vez; se graba cuando el máster pulsa «⏺ Grabar las pistas».'
      : modo === 'envolvente'
      ? 'Este ordenador es un altavoz más de la sala: por él giran los pads y rebotan los ecos de la melodía. Di dónde está y activa el sonido. No le des al play aquí.'
      : modo === 'reserva'
      ? 'Activa el sonido: este ordenador sigue al máster en silencio (mismo estilo, tempo y tono) y, si el máster se cae, sigue la música en el siguiente compás.'
      : modo === 'compone'
      ? 'Elige tu estilo y dale al play: compones lo tuyo, con el tempo, el compás, la tonalidad y los acordes del máster.'
      : suma
        ? 'Este aparato SUMA: toca a la vez que el máster las pistas que elijas, sin quitárselas. No le des al play aquí.'
        : 'Este ordenador toca las pistas que elijas del Ravero máster. No le des al play aquí.';
    const casillas = document.createElement('div');
    casillas.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px';
    for (const grupo of compone ? [] : GRUPOS) {
      const etiqueta = document.createElement('label');
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      casilla.dataset.grupo = grupo.clave;
      casilla.checked = elegidos.has(grupo.clave);
      casilla.addEventListener('change', () => {
        if (casilla.checked) elegidos.add(grupo.clave);
        else elegidos.delete(grupo.clave);
        decirQueToco(true);
      });
      etiqueta.append(casilla, ' ' + grupo.nombre);
      casillas.append(etiqueta);
    }
    const posiciones = window.NotasCompartidas && window.NotasCompartidas.envolvente ? window.NotasCompartidas.envolvente.POSICIONES : [];
    if (modo === 'envolvente' && posiciones.length) {
      const etiqueta = document.createElement('label');
      etiqueta.style.cssText = 'grid-column:1/-1;display:flex;gap:8px;align-items:center';
      const desplegable = document.createElement('select');
      desplegable.dataset.altavoz = '';
      for (const posicion of posiciones) {
        const opcion = document.createElement('option');
        opcion.value = posicion.clave;
        opcion.textContent = posicion.nombre;
        opcion.selected = posicion.clave === altavoz;
        desplegable.append(opcion);
      }
      desplegable.addEventListener('change', () => {
        altavoz = desplegable.value;
        decirQueToco(true);
      });
      etiqueta.append('Este altavoz está', desplegable);
      casillas.append(etiqueta);
    }
    const activar = document.createElement('button');
    activar.type = 'button';
    activar.textContent = '▶ Activar el sonido aquí';
    activar.style.cssText = 'background:#18232c;color:#5dffc9;border:1px solid #5dffc9;border-radius:8px;padding:8px;font:inherit;cursor:pointer';
    activar.addEventListener('click', () => {
      try {
        if (typeof window.warmupAudioFromUserGesture === 'function') window.warmupAudioFromUserGesture();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'despertar el audio del Ravero seguidor');
      }
      setTimeout(abrirLaSalida, 300);
      mantenerLaPantallaEncendida();
      setTimeout(() => {
        vigilarElAudio();
        sostenerEnSegundoPlano();
        decirQueToco();
        pintar();
      }, 400);
    });
    const datos = document.createElement('div');
    datos.dataset.datos = '';
    datos.style.cssText = 'font-variant-numeric:tabular-nums;color:#c9d4dc';
    cuerpo.append(ayuda, casillas, activar, datos);
    // Entró por el QR de «Otro aparato» (mando-elige-papel.js): puede volver a elegir sin pedir otro QR.
    if (fragmento.get('de') === 'elige') {
      const otroPapel = document.createElement('button');
      otroPapel.type = 'button';
      otroPapel.textContent = '↺ Otro papel';
      otroPapel.style.cssText = 'justify-self:start;background:none;border:0;padding:0;color:#9fb0bc;font:12px system-ui,sans-serif;text-decoration:underline dotted;cursor:pointer';
      otroPapel.addEventListener('click', () => {
        location.replace(location.origin + location.pathname + location.search + '#t=' + encodeURIComponent(llave) + '&m=elige');
        location.reload();
      });
      cuerpo.append(otroPapel);
    }
    panel.append(cabecera, cuerpo);
    panel.activar = activar;
    panel.datos = datos;
    panel.cuerpo = cuerpo;
    panel.flecha = flecha;
    panel.resumen = resumen;
    // EN EL MÓVIL, SOLO EL PANEL (06-10). Detrás quedaba el estudio entero (la tarjeta «Música infinita»,
    // el aviso de sesión autosalvada…) asomando alrededor de un panel de 360 px: el teléfono no es la
    // mesa de mezclas de nadie, es un altavoz. Un fondo opaco justo debajo del panel lo tapa todo.
    if (window.__NGM_REAL_MOBILE === true) {
      const fondoDelMovil = document.createElement('div');
      fondoDelMovil.dataset.fondoSeguidor = '';
      fondoDelMovil.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0d0f1a';
      document.body.append(fondoDelMovil);
    }
    document.body.append(panel);
  }

  function nombreDelAltavoz() {
    const posiciones = window.NotasCompartidas && window.NotasCompartidas.envolvente ? window.NotasCompartidas.envolvente.POSICIONES : [];
    return (posiciones.find((una) => una.clave === altavoz) || {}).nombre || altavoz;
  }

  function pintar(texto) {
    if (typeof texto === 'string') textoEstado = texto;
    if (!panel) return;
    const ctx = window.audioCtx;
    const sonando = !!ctx && ctx.state === 'running';
    panel.activar.style.display = sonando ? 'none' : '';
    const error = errorMaximoMs();
    // Mío = lo toco YO, no «alguien» (segunda revisión 06-10): si otro seguidor más nuevo me quitó un grupo,
    // aquí se dice.
    const mios = reparto && miId ? Object.keys(reparto).filter((grupo) => elegidos.has(grupo) && reparto[grupo] === miId) : [];
    const ocupados = reparto && miId ? Array.from(elegidos).filter((grupo) => reparto[grupo] && reparto[grupo] !== miId) : [];
    // «Esperando notas del máster» se quedaba puesto con las notas sonando, y también con la conexión muerta: el panel
    // no distinguía nada. Ahora dice si llegan, y si el relé está pero el máster no (11-16).
    const conectada = !!socket && socket.readyState === WebSocket.OPEN;
    const linea = !conectada || compone ? textoEstado
      : Date.now() - ultimaNota < 3000 ? 'Conectado: sonando con el máster'
      : ultimaSenalDelMaster && Date.now() - ultimaSenalDelMaster > MASTER_CALLADO_MS ? 'Conectado, pero el máster no da señal: esperándolo…'
      : textoEstado;
    panel.datos.textContent = [
      linea,
      desfase === null ? 'Reloj: midiendo…' : 'Reloj común: ±' + Math.round(error) + ' ms',
      generoDelMaster ? 'Máster: ' + generoDelMaster : '',
      modo === 'reserva' && window.RaveroConjunto.estadoDeReserva ? window.RaveroConjunto.estadoDeReserva() : '',
      compone && window.RaveroConjunto.estadoDelCompanero ? window.RaveroConjunto.estadoDelCompanero() : '',
      modo === 'envolvente' ? '🔈 Altavoz: ' + nombreDelAltavoz() : '',
      modo === 'graba' && window.RaveroConjunto.estadoDelGrabador ? window.RaveroConjunto.estadoDelGrabador() : '',
      compone ? '' : 'Notas: ' + cuentas.tocadas + ' tocadas · ' + cuentas.tarde + ' tarde · ' + cuentas.perdidas + ' perdidas por llegar tarde' + (cuentas.peorTardeMs ? ' (peor ' + cuentas.peorTardeMs + ' ms)' : '') + (cuentas.sinAudio ? ' · ' + cuentas.sinAudio + ' con el audio parado' : '') + (cuentas.margenMinMs !== null ? ' · la más justa (últimas 100) llegó con ' + cuentas.margenMinMs + ' ms de sobra' : ''),
      ocupados.length ? '⚠ Aquí NO suenan, ya los toca otro ordenador: ' + ocupados.join(', ') + ' (cada grupo lo toca uno solo; elige otro)' : '',
      sonando ? '' : modo === 'reserva' ? 'Pulsa «Activar el sonido»: sin él, la reserva no puede tomar el relevo.' : modo === 'compone' ? 'Elige un estilo (o dale al play) para empezar.' : 'Pulsa «Activar el sonido»: hasta entonces el máster sigue tocándolo todo.',
    ].filter(Boolean).join('\n');
    panel.datos.style.whiteSpace = 'pre-line';
    // La pastilla: lo justo para saber que va bien sin taparle nada a la fachada.
    const compas = compone && window.AlineacionExterna ? window.AlineacionExterna.cuentas().ultimoErrorMs : null;
    panel.resumen.textContent = !sonando ? 'sin sonido'
      : modo === 'reserva' && window.RaveroConjunto.resumenDeReserva ? window.RaveroConjunto.resumenDeReserva()
      : compone ? (compas === null ? 'esperando al máster' : 'compás a ' + Math.abs(compas).toFixed(0) + ' ms')
        : cuentas.tocadas + ' notas' + (cuentas.perdidas ? ' · ' + cuentas.perdidas + ' tarde' : '') + (cuentas.sinAudio ? ' · ' + cuentas.sinAudio + ' sin audio' : '');
    // Con el sonido en marcha se pliega solo (una vez; si lo despliegas tú, se queda desplegado).
    if (sonando && !plegado && !plegadoAMano) plegar(true);
    if (!sonando && plegado) plegar(false); // sin sonido hay que ver «Activar el sonido»
  }

  // La conexión y el reloj, para mando-companero.js (modo «compone») y para las pruebas.
  window.RaveroConjunto = {
    modo: modo,
    altavoz: () => altavoz,
    cuentas: () => Object.assign({}, cuentas),
    desfaseMs: () => desfase,
    errorMaximoMs: errorMaximoMs,
    grupos: () => Array.from(elegidos),
    tiempoDeAudio: tiempoDeAudio,
    enviar: enviar,
    alMensaje: (oyente) => oyentes.push(oyente),
    estadoDelCompanero: null, // lo pone mando-companero.js: una línea para el panel
    estadoDeReserva: null, // lo pone mando-reserva.js
    estadoDelGrabador: null, // lo pone mando-grabador.js
    resumenDeReserva: null, // lo pone mando-reserva.js: la pastilla del panel
    ultimoPong: () => ultimoPong,
    ultimoDelMaster: () => ultimoDelMaster,
    conectada: () => !!socket && socket.readyState === WebSocket.OPEN,
    conexionesMuertas: () => conexionesMuertas, // las que se dieron por muertas sin que se cerrasen (11-16)
    cuerpoDelPanel: () => (panel ? panel.cuerpo : null), // donde mando-companero.js pone «a distancia»
    // El grabador (10-22) reparte sus grupos entre Raveros ocultos y se queda uno: lo dice aquí.
    fijarGrupos: (claves) => {
      elegidos.clear();
      for (const clave of claves) if (GRUPOS.some((grupo) => grupo.clave === clave)) elegidos.add(clave);
      if (panel) for (const casilla of panel.querySelectorAll('input[data-grupo]')) casilla.checked = elegidos.has(casilla.dataset.grupo);
      decirQueToco(true);
    },
    activarSonido: () => (panel ? panel.activar.click() : undefined),
    alActivarSonido: (oyente) => (panel ? panel.activar.addEventListener('click', oyente) : undefined),
  };

  function arrancar() {
    montarPanel();
    conectar();
    setInterval(() => {
      vigilarElReloj();
      decirQueToco(); // si el audio arrancó (o se paró), el máster se entera
      pintar();
    }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar, { once: true });
  else arrancar();
})();

/**
 * MANDO MÓVIL — puente dentro de Ravero (Fase 1 del PLAN-MANDO-MOVIL, 2026-09-27)
 * ==============================================================================
 * El PUENTE es la conexión: el socket con el relé (del PC o de la nube), la reconexión, el
 * estado que se empuja al móvil y el REPARTO de lo que llega. Cada tipo de mensaje lo recibe la
 * extensión que se apunta en `MandoMovil.extensiones` (29-09, al llegar a su tope de tamaño):
 *   mando-acciones.js  (accion)             mando-catalogo.js (genero, pide-catalogo)
 *   mando-entradas.js  (ruletas, golpes, pads, tempo, piano, volumen, eco, pide-senal)
 *   mando-plato.js · mando-subida.js · mando-voz.js · mando-repetir.js · mando-votos.js ·
 *   mando-momento.js — y el panel de la dirección del relé, mando-panel.js.
 * Todos son <script src> estáticos (el bundler de deploy solo recoge esos). NO redefinen nada de
 * src/ ni de app.js: las acciones disparan el MISMO manejador que los botones.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende, este
 * archivo no hace nada más que escuchar, inerte, el evento `ravero:mando-sala`. Ni global, ni
 * socket, ni timer. Con `?mando=` (relé del PC o túnel) se enciende al cargar, como siempre;
 * sin él, cuando alguien pulsa el botón «Mando» de mando-nube.js, que le pide entrar en una
 * sala del relé en la nube. El sonido, sin encender, es idéntico con y sin este archivo.
 *
 * Los controles continuos (desvíos) SÍ se aplican desde la Fase 3: el móvil manda un
 * valor en [-1, 1] y el motor lo SUMA a su propio valor base (ver `desvioDeMando` en
 * src/audio/continuous-automation.js). Aquí no se decide nada de música: se guarda lo
 * que llega y se deja donde el motor lo lee.
 *
 * Dos controles más, con la regla de siempre (hacer lo que haría el ratón): play/pausa, que
 * clica #smPlay —el mismo botón que pulsaría el usuario, con su misma decisión de parar o
 * arrancar— y elegir estilo, que clica la tarjeta de la portada (#smCatalogo) o, si no está
 * montada, mueve el selector unificado del panel AutoDJ como lo mueve su propio código.
 *
 * Y uno que no es un control sino un instrumento: el PIANO (Fase 6). El móvil manda «la tecla N
 * de tu teclado, encendida/apagada» y aquí se toca con startInstrumentNote/stopInstrumentNote, con
 * la MISMA fórmula que el ratón (PIANO_LAYOUT + octava). NO es una acción discreta: no espera al
 * compás —es tocar en directo, como el `golpe` de la txalaparta— y el instrumento es el que ya
 * tenga elegido el panel; el mando no lo toca.
 *
 * El emparejamiento lleva token (Fase 4): el relé cierra con 4001 a quien no lo traiga,
 * y el token viaja en el FRAGMENTO de la URL (`ws://…:8124#t=…`), que el navegador no
 * manda al servidor. Como el fragmento se lo queda el navegador para sí, se vuelve a
 * juntar con `?mando=` aquí.
 */
(function () {
  "use strict";

  const urlMando = new URLSearchParams(location.search).get("mando");

  // Dirección del relé (o del túnel wss:// de la Fase 5). Con «?mando=recordar» se usa la
  // última que se guardó desde el panel: así se puede dejar en favoritos y no hay que volver a
  // pegar la URL del túnel cada vez que cambia (que es en cada arranque, salvo túnel con nombre).
  const CLAVE_URL_GUARDADA = "ravero.mando.url";

  function leerUrlGuardada() {
    try {
      return localStorage.getItem(CLAVE_URL_GUARDADA) || "";
    } catch (_e) {
      return ""; // modo privado o almacenamiento lleno: se pide a mano y ya
    }
  }

  /**
   * Separa «ws://host:puerto#t=TOKEN» en dirección y token. El token va en el FRAGMENTO
   * a propósito: el navegador no lo manda al servidor, así que no acaba en los logs de
   * quien sirve Ravero ni en el Referer. Al pegar el enlace en la barra, el navegador se
   * queda el fragmento para sí y `?mando=` solo lleva la dirección; de ahí que se vuelvan
   * a juntar aquí con el fragmento de la propia página.
   */
  function separarToken(texto) {
    const corte = texto.indexOf("#");
    if (corte === -1) return { url: texto, token: "" };
    const fragmento = new URLSearchParams(texto.slice(corte + 1));
    return { url: texto.slice(0, corte), token: fragmento.get("t") || "" };
  }

  // Con `?mando=` (relé del PC o túnel), la dirección y el token salen de la URL. Sin él se
  // quedan vacíos hasta que alguien pulse el botón «Mando»: entonces los pone la sala en la nube.
  let urlEfectiva = "";
  let tokenMando = "";
  let tokenInvitados = "";
  // LLAVES APARTE (2026-11-03, rele-nube/src/worker.js): la de Ravero (solo este navegador la conoce; la normal
  // va en el QR de ayudantes) y la de los aparatos (Imagen, compañero, reserva). Solo en la nube.
  let tokenRavero = "";
  let tokenAparatos = "";
  if (urlMando) {
    const fragmentoDeLaPagina = (location.hash || "").slice(1);
    const urlCruda = urlMando === "recordar" ? leerUrlGuardada() : urlMando;
    const emparejamiento = separarToken(
      fragmentoDeLaPagina.indexOf("t=") === 0 && urlCruda.indexOf("#") === -1
        ? urlCruda + "#" + fragmentoDeLaPagina
        : urlCruda || ""
    );
    urlEfectiva = emparejamiento.url;
    tokenMando = emparejamiento.token;
  }

  // --- SALA EN LA NUBE (2026-09-28) ------------------------------------------------------
  // El botón «Mando» y la sala viven en mando-nube.js; aquí solo se entra en la sala que pida
  // (evento `ravero:mando-sala`) y se sostiene la conexión.
  const EVENTO_SALA = "ravero:mando-sala";
  const ESPERA_RECONEXION_MS = 2000;

  let abrirSocketPropio = null; // la vía directa (mando-directo.js): algo que se usa como un WebSocket
  let enLaNube = false;         // true tras pulsar «Mando» (sin ?mando=)
  let reconectarAlCaer = false; // solo en la nube: un bache de red no debe soltar al móvil
  let alCambiarPresencia = null; // lo rellena el panel de la nube
  let alRechazar = null; // también: el relé de la nube ha rechazado a este Ravero (4001)

  const VERSION = 1;
  let socket = null;
  let avisarPanel = null; // lo rellena el panel (mando-panel.js o la nube); sin panel no hay a quién avisar

  function bpmActual() {
    const bpm = (typeof state !== "undefined" && Number(state.bpm)) || 120;
    return bpm > 0 ? bpm : 120;
  }

  /** El acorde de la canción o, sin él, el de reposo de la tonalidad: el mismo que usan mando-omnichord/guitarra/bajo. */
  function acordeQueTocanLosDelMovil() {
    const voz = window.MandoMovil && window.MandoMovil.voz;
    if (!voz || typeof voz.acorde !== "function") return null;
    const acorde = voz.acorde();
    if (acorde) return acorde;
    try {
      const reposo = typeof voz.notasDelRobot === "function" ? voz.notasDelRobot().slice(0, -1).map((nota) => ((nota % 12) + 12) % 12) : [];
      return reposo.length >= 2 ? reposo : null;
    } catch (_e) {
      return null;   // sin tonalidad aún: el móvil pinta «—» un momento
    }
  }

  const ARRANQUE = Date.now().toString(36);
  function leerEstado() {
    const st = typeof state !== "undefined" ? state : {};
    let compas = 0;
    // state.currentStep no lo escribe el planificador (solo los puentes de compatibilidad, que se
    // copian entre sí): el compás salía siempre 0. El paso absoluto es playbackStepCounter y el
    // paso dentro del compás, state.step.
    const pasoAbsoluto = Number(st.playbackStepCounter);
    const step = Number.isFinite(pasoAbsoluto) ? pasoAbsoluto : Number(st.currentStep);
    if (typeof window.getBarBeatPosition === "function" && Number.isFinite(step)) {
      try {
        compas = window.getBarBeatPosition(step).bar || 0;
      } catch (_e) {
        compas = 0;
      }
    }
    // Por dónde va dentro del compás (0..1): el Escenario del móvil late con esto y el BPM.
    // La misma base que el ancla, el plan y el conjunto (STEPS): segunda revisión 06-10.
    const pasosPorCompas = Number(window.STEPS) || 16;
    const fase = Number.isFinite(step) ? (((step % pasosPorCompas) + pasosPorCompas) % pasosPorCompas) / pasosPorCompas : null;
    return {
      v: VERSION,
      tipo: "estado",
      compas: compas,
      fase: fase,
      seccion: st.arrangementSectionName || st.autoComposerBandSection || null,
      // El género que eligió el usuario, no su tronco (2026-11-20, el usuario: «selecciono órbita o sueño y aparece
      // ingravidez»): sueño/órbita viven como 'ingravidez'+flag y palimpsesto hard como 'palimpsesto'+flag.
      genero: ((typeof window.generoALaVista === "function") ? window.generoALaVista(st.autoComposerGenre) : st.autoComposerGenre) || "mixed",
      // La cara de la canción (29-10, el usuario: «que en el mando también aparezca la cara»). Solo si es de ese
      // género (la misma regla que la ficha de la radio y registro-de-emision.js).
      cara: (st.autoComposerSongRecipe && st.autoComposerSongRecipe.genre === st.autoComposerGenre)
        ? String(st.autoComposerSongRecipe.name || st.autoComposerSongRecipe.subgenre || "") || null : null,
      // La mezcla que suena (07-10, mando-catalogo.js): alma, cantidad y rótulo; null en un Ravero sin la extensión.
      mezcla: (window.MandoMovil && window.MandoMovil.catalogo && typeof window.MandoMovil.catalogo.mezcla === "function") ? window.MandoMovil.catalogo.mezcla() : null,
      // El coro de voces (07-12, coro-de-voces.js): encendido o no; null en un Ravero sin él (el móvil no enseña el botón).
      voces: (window.MandoMovil && window.MandoMovil.catalogo && typeof window.MandoMovil.catalogo.voces === "function") ? window.MandoMovil.catalogo.voces() : null,
      bpm: Math.round(bpmActual()),
      // Con la radio sonando, suena aunque el directo esté parado (13-11): el ▶/⏹ del mando es el de la radio.
      sonando: (typeof window.radioActiva === "function" && window.radioActiva()) || !!st.playing,
      sola: Boolean(window.MandoMovil && window.MandoMovil.voz && typeof window.MandoMovil.voz.sola === "function" && window.MandoMovil.voz.sola()), // Ravero lanza las voces solo (mando-voz.js)
      arranque: ARRANQUE, // otra marca = Ravero se ha recargado: el móvil le vuelve a decir lo que este no sabe (la sola, qué lista pedir)
      capacidades: Object.keys((window.MandoMovil && window.MandoMovil.extensiones) || {}), // el móvil avisa si faltan (29-09)
      // A qué parte van los efectos (16-11, mando-parte.js): «todo», «musica» o «bateria». La elige un móvil y la ven todos.
      parte: window.MandoDesvio && window.MandoDesvio.parte ? window.MandoDesvio.parte.actual() : null,
      // El volumen maestro lo lee mando-instrumento.js (el que lo mueve), si está encendido.
      volumen: window.MandoInstrumento ? window.MandoInstrumento.volumenEnPorcentaje() : null,
      // La escala que suena (20-10): el teclado del móvil apaga las teclas que no son de ella.
      escala: window.MandoInstrumento && typeof window.MandoInstrumento.escalaViva === "function" ? window.MandoInstrumento.escalaViva() : null,
      // El acorde que suena (30-10), de 0 a 11 con la raíz primero: el móvil lo rotula encima de las cuerdas del omnichord.
      // Sin banda que lo publique (trap, hardtechno…), el de reposo de la tonalidad (13-11): es el que tocan el
      // omnichord, la guitarra y el bajo del móvil, y sin él el bajo enseñaba «—» en sus cuatro botones.
      acorde: acordeQueTocanLosDelMovil(),
      // La octava del teclado (23-10): la tecla 0 del móvil es el Do de esta octava (mando-instrumento.js
      // hace la misma cuenta). El móvil rotula sus Do con la nota de verdad, «Do4», no con su sitio en la fila.
      octava: Number.isFinite(Number(st.instrumentOctave)) ? Number(st.instrumentOctave) : 3,
      // Cuándo empieza a SONAR este compás, en la hora de Ravero (05-10, mando-reloj.js): con el eco
      // completo, otra pantalla (Ravero Imagen) late en el mismo instante que la música.
      ancla: window.MandoMovil && window.MandoMovil.reloj ? window.MandoMovil.reloj.ancla() : null,
      // Cuántas pantallas de Imagen hay (los ordenadores seguidores también entran como pantalla: no cuentan).
      pantallas: pantallasDeImagen(),
      // EL MOTOR AHORA (22-10): lo que el motor está HACIENDO, no lo que se le pidió —la intensidad viva
      // de la curva de la canción y la apertura del filtro de sección—. El pad del timón del móvil pinta
      // un segundo punto con esto: se ve si el motor ya ha obedecido o va de camino.
      motor: motorAhora(),
      empuja: true, // este Ravero lo manda solo al cambiar: el móvil deja de preguntar
    };
  }

  // --- El estado se EMPUJA (29-09): pedirlo cada segundo eran dos mensajes/s por sala, y el relé de la
  // nube cobra por mensaje. Sale solo si cambia lo que enseña el móvil; la fase va dentro pero no
  // cuenta (la del cambio de compás resincroniza el Escenario). El «ping» lo contesta el relé gratis.
  const VIGILAR_ESTADO_MS = 250;
  const VUELTAS_POR_PING = 120;
  let vigilanteEstado = null;
  let vueltasDesdeElPing = 0;
  let firmaEstado = null;
  let intentosFallidos = 0; // reconexiones seguidas sin llegar a abrir (para la espera creciente)
  let mandosPresentes = null; // null = un relé del PC de antes del 01-10, que no contaba móviles: se manda igual
  let pantallasPresentes = 0; // Ravero Imagen (05-10): no son móviles, pero también miran el estado
  /**
   * Las pantallas que son Imagen: todas menos los seguidores y compañeros que se han anunciado (con
   * grupos o sin ellos; segunda revisión 06-10: un seguidor sin sonido aún contaba como «1 pantalla»).
   */
  function pantallasDeImagen() {
    const puente = window.MandoMovil;
    const otros = new Set([].concat(
      puente && puente.reparto && typeof puente.reparto.anunciados === 'function' ? puente.reparto.anunciados() : [],
      puente && puente.conjunto && typeof puente.conjunto.ids === 'function' ? puente.conjunto.ids() : []
    ));
    return Math.max(0, pantallasPresentes - otros.size);
  }

  // Intensidad 0..1 y apertura del filtro 0..1 (logarítmica entre 200 Hz y 20 kHz, como se oye). Redondeadas
  // a pasos de 0,05 para que la firma no cambie a cada fotograma: 20 escalones bastan para un punto en pantalla.
  function motorAhora() {
    const st = typeof state !== "undefined" ? state : {};
    const intensidad = Number(st.autoComposerIntensity);
    const filtro = window.musicSweepFilterNode;
    const hz = filtro && filtro.frequency ? Number(filtro.frequency.value) : NaN;
    const apertura = Number.isFinite(hz) && hz > 0 ? Math.max(0, Math.min(1, Math.log(hz / 200) / Math.log(20000 / 200))) : null;
    return {
      intensidad: Number.isFinite(intensidad) ? conHisteresis("intensidad", Math.max(0, Math.min(1, intensidad))) : null,
      apertura: apertura === null ? null : conHisteresis("apertura", apertura),
    };
  }

  // HISTÉRESIS DEL MOTOR (10-22, revisión): redondear a pasos de 0,05 no basta —un filtro en pleno barrido
  // o un valor justo en la frontera de dos pasos cambiaba la firma en cada vuelta del vigilante, y eso es
  // el estado ENTERO a todos los móviles y pantallas hasta cuatro veces por segundo. El paso dado solo
  // cambia cuando el valor crudo se aleja de él más de paso y medio.
  const PASO_DEL_MOTOR = 0.05;
  const motorDado = { intensidad: null, apertura: null };
  function conHisteresis(clave, crudo) {
    const dado = motorDado[clave];
    if (dado === null || Math.abs(crudo - dado) > PASO_DEL_MOTOR * 1.5) motorDado[clave] = Math.round(crudo / PASO_DEL_MOTOR) / (1 / PASO_DEL_MOTOR);
    return motorDado[clave];
  }

  function firmaDelEstado(estado) {
    const mezcla = estado.mezcla ? estado.mezcla.genero + ":" + estado.mezcla.cantidad + ":" + estado.mezcla.rotulo : "";
    return [estado.compas, estado.seccion, estado.genero, estado.bpm, estado.sonando, estado.volumen, estado.pantallas, mezcla, estado.voces, estado.escala ? estado.escala.tonica + ":" + estado.escala.grados.join(",") : "", estado.acorde ? estado.acorde.join(",") : "", estado.motor ? estado.motor.intensidad + ":" + estado.motor.apertura : ""].join("|");
  }

  /** Con la radio, lo musical del estado es lo del compás que suena, no lo del trozo que se renderiza (15-11). */
  function estadoDeLoQueSuena() {
    const estado = leerEstado();
    // La foto del compás que suena en la radio (mando-lo-que-suena.js, 15-11); sin radio, null.
    const suena = window.MandoMovil && typeof window.MandoMovil.loQueSuena === "function" ? window.MandoMovil.loQueSuena() : null;
    if (!suena) return estado;
    for (const campo of ["compas", "fase", "seccion", "genero", "cara", "escala", "acorde", "octava"]) {
      if (suena[campo] !== undefined && suena[campo] !== null) estado[campo] = suena[campo];
    }
    if (suena.bpm) estado.bpm = suena.bpm;
    return estado;
  }

  function enviarEstado() {
    const estado = estadoDeLoQueSuena();
    firmaEstado = firmaDelEstado(estado);
    anclaEnviada = estado.ancla;
    enviar(estado);
  }

  // EL ANCLA QUE SE MUEVE (05-10). El planificador se re-ancla a veces a mitad de compás (al arrancar,
  // tras un bloqueo del hilo: medido, ~130 ms al dar al play) o cambia el tempo sin cambiar el BPM
  // redondeado. Ravero Imagen seguiría con el ancla vieja hasta el próximo compás: se reenvía el
  // estado en cuanto la de ahora se separa de la proyección de la enviada.
  const DESVIO_DE_ANCLA_MS = 10;
  let anclaEnviada = null;
  function anclaDesviada(estado) {
    const ahora = estado.ancla;
    if (!ahora || !anclaEnviada) return Boolean(ahora) !== Boolean(anclaEnviada);
    if (Math.abs(ahora.msPorCompas - anclaEnviada.msPorCompas) > 0.5) return true;
    const prevista = anclaEnviada.hora + (ahora.compas - anclaEnviada.compas) * anclaEnviada.msPorCompas;
    return Math.abs(ahora.hora - prevista) > DESVIO_DE_ANCLA_MS;
  }

  // LA CONEXIÓN QUE SE QUEDA COLGADA (2026-11-16, el usuario con el envolvente: «muchas veces se desconectan todos y
  // se quedan esperando notas del máster»). Si la red se corta sin cerrar el socket (el router se reinicia, la wifi
  // cambia de punto de acceso), aquí sigue «abierto» durante minutos: las notas de los altavoces y seguidores se
  // pierden por el camino y nadie se entera; el relé cierra a este Ravero a los 10 min de silencio. Reproducido en
  // mando-ravero/rele-nube/e2e-movil-envolvente.js (fase C): sin esto, el móvil no vuelve a oír al máster nunca. Con
  // alguien en la sala, tras PREGUNTAR_TRAS_SILENCIO_MS sin recibir nada se pregunta al relé («ping», que contesta
  // Cloudflare gratis y sin despertar la sala), y si en ESPERA_DEL_PONG_MS no llega nada, la conexión está muerta:
  // se trata como un bache (se reconecta y el reparto se conserva). Solo en la nube, que es la que reconecta sola.
  const PREGUNTAR_TRAS_SILENCIO_MS = 3000;
  const ESPERA_DEL_PONG_MS = 4000;
  let ultimaEntrada = 0;
  let pingSinRespuestaDesde = 0;
  let conexionesMuertas = 0;
  let ultimoVistazo = 0;
  let perdonado = false;
  function vigilarLaConexion() {
    const esteSocket = socket;
    if (!reconectarAlCaer || !esteSocket || esteSocket.readyState !== WebSocket.OPEN) return;
    const ahora = Date.now();
    // Un vistazo que llega tarde es un hilo atascado o una pestaña congelada (e2e-atasco): el pong puede estar en la
    // cola sin atender. Se le perdona una vuelta.
    const vistazoTardio = ultimoVistazo > 0 && ahora - ultimoVistazo > ESPERA_DEL_PONG_MS / 2;
    ultimoVistazo = ahora;
    if (pingSinRespuestaDesde && ahora - pingSinRespuestaDesde > ESPERA_DEL_PONG_MS) {
      if (vistazoTardio && !perdonado) {
        perdonado = true; // al siguiente vistazo, si sigue sin llegar nada, sí
        return;
      }
      conexionesMuertas += 1;
      alCaerseElSocket(esteSocket, null);
      try {
        esteSocket.close();
      } catch (e) {
        window.RedDeFallos?.anotar(e, 'cerrar el socket del mando dado por muerto'); // ya se estaba cerrando
      }
      return;
    }
    const alguienMira = mandosPresentes !== 0 || pantallasPresentes > 0;
    if (alguienMira && !pingSinRespuestaDesde && ahora - ultimaEntrada > PREGUNTAR_TRAS_SILENCIO_MS) {
      esteSocket.send("ping");
      pingSinRespuestaDesde = ahora;
      perdonado = false;
    }
  }

  /** Al volver la red o la pestaña: si se estaba esperando para reconectar, ya; si dice estar abierta, se comprueba. */
  function alVolverLaRed() {
    if (!reconectarAlCaer) return;
    intentosFallidos = 0;
    if (!socket) {
      conectar();
      return;
    }
    if (socket.readyState === WebSocket.OPEN && !pingSinRespuestaDesde) {
      socket.send("ping");
      pingSinRespuestaDesde = Date.now();
      perdonado = false;
    }
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") window.addEventListener("online", alVolverLaRed);
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) alVolverLaRed();
    });
  }

  function vigilarEstado() {
    vueltasDesdeElPing += 1;
    if (vueltasDesdeElPing % VUELTAS_POR_PING === 0 && socket && socket.readyState === WebSocket.OPEN) {
      socket.send("ping");
      // También con la sala vacía se espera su pong: si la red se cortó sin cerrar el socket, el móvil que entrara
      // después llegaba a la sala y Ravero no se enteraba (panel en «esperando» hasta 10 min).
      if (!pingSinRespuestaDesde) { pingSinRespuestaDesde = Date.now(); perdonado = false; }
    }
    vigilarLaConexion();
    if (mandosPresentes === 0 && pantallasPresentes === 0) return; // nadie mira: no se gasta relé
    const estado = estadoDeLoQueSuena();
    if (firmaDelEstado(estado) !== firmaEstado || anclaDesviada(estado)) enviarEstado();
    catalogoSiCambio();
    if (window.MandoMovil && window.MandoMovil.forma) window.MandoMovil.forma.enviarSiCambio(); // el mapa de la canción (mando-forma.js)
  }

  function arrancarVigilante() {
    pararVigilante();
    vigilanteEstado = setInterval(vigilarEstado, VIGILAR_ESTADO_MS);
  }

  function pararVigilante() {
    if (vigilanteEstado !== null) clearInterval(vigilanteEstado);
    vigilanteEstado = null;
  }

  /** El catálogo de estilos lo lleva mando-catalogo.js: se manda si cambió desde la última vez. */
  function catalogoSiCambio() {
    if (window.MandoMovil && window.MandoMovil.catalogo) window.MandoMovil.catalogo.enviarSiCambio();
  }

  function enviar(mensaje) {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(mensaje));
      if (window.MandoMovil && window.MandoMovil.actividad) window.MandoMovil.actividad.sale(mensaje); // lo ve el escritorio
      if (window.MandoMovil && window.MandoMovil.registro) window.MandoMovil.registro.sale(mensaje); // los «no» van a quién hizo qué (mando-registro.js)
    }
  }

  // Un paso de los bucles del mando (29-09): fotograma si la pestaña se ve; si no, temporizador.
  // Chrome PARA los fotogramas de una pestaña oculta, y el mando se usa justo así —con el móvil en
  // la mano y Ravero detrás—: con solo fotogramas, un filtro soltado se quedaba cerrado y los pads
  // no sonaban hasta volver a la pestaña. Una pestaña que suena no pierde los temporizadores.
  // Los bucles no se cancelan por su número (fotogramas y temporizadores no comparten numeración):
  // cada uno mira al despertar si sigue siendo el vigente.
  //
  // LO PRIMERO QUE LLEGUE (10-09, el usuario: «cuando le doy a los auriculares dejan de funcionar las ruletas de
  // efectos»). Decidir al programar no basta: un fotograma pedido con la pestaña VISIBLE no llega nunca si se oculta
  // justo después —elegir la pestaña de YouTube en «🎧 Tocar encima» es eso— y el bucle de las ruletas se quedaba
  // parado hasta volver a Ravero (el play seguía: va por otro camino). Ahora va siempre un temporizador de reserva y
  // el paso se da UNA vez, con lo que llegue antes. Devuelve el número del temporizador (siempre verdadero).
  const PASO_OCULTO_MS = 33;
  const RESERVA_DEL_FOTOGRAMA_MS = 100;
  function alSiguientePaso(fn) {
    const oculta = typeof document !== "undefined" && document.hidden === true;
    let hecho = false;
    const unaVez = () => { if (hecho) return; hecho = true; fn(); };
    if (!oculta && typeof window.requestAnimationFrame === "function") window.requestAnimationFrame(unaVez);
    return setTimeout(unaVez, oculta ? PASO_OCULTO_MS : RESERVA_DEL_FOTOGRAMA_MS);
  }

  /**
   * Suelta todo lo que dejó el móvil (se fue, se cortó o se apagó el mando): cada extensión
   * sabe qué es lo suyo —las ruletas vuelven desvaneciendo, las colas se vacían, el plato se
   * calla…— y se desvanece o se vacía por su cuenta.
   */
  /**
   * EL SILENCIO DEL PÁNICO (19-11, auditoría). Los instrumentos que el móvil recuerda cada 400 ms (metales, txistu,
   * alboka, trikitixa, taller) callaban con el pánico y el siguiente recuerdo los volvía a encender. Como el
   * theremín (mando-continuo.js): tras `callar(id)`, lo que ese móvil mande para seguir sonando se tira mientras
   * insista sin pausa; un «suelto» o una pausa de `msSinNoticias` lo levanta (un gesto nuevo sí suena).
   */
  function crearSilencio(msSinNoticias) {
    const callados = new Map(); // id → hora del último mensaje tirado
    return {
      callar: (id) => { callados.set(id, Date.now()); },
      /** ¿Se tira este mensaje? */
      tapa: (id, quiereSonar) => {
        if (!callados.has(id)) return false;
        if (!quiereSonar || Date.now() - callados.get(id) > msSinNoticias) { callados.delete(id); return false; }
        callados.set(id, Date.now());
        return true;
      },
    };
  }

  function soltarTodos() {
    for (const extension of Object.values((window.MandoMovil && window.MandoMovil.extensiones) || {})) extension.soltar();
  }

  function recibir(evento) {
    let dato;
    try {
      dato = JSON.parse(evento.data);
    } catch (_e) {
      return;
    }
    if (!dato || typeof dato !== "object" || dato.v !== VERSION) return; // versión distinta → ignorar
    if (window.MandoMovil && window.MandoMovil.actividad) window.MandoMovil.actividad.entra(dato); // mando-actividad.js
    // Lo escribe el relé (no el móvil): cuántos móviles hay. Cada vez que BAJA, lo que dejó el que
    // se fue se suelta: si se quedó sin cobertura con el filtro a tope o el dedo en el plato, el
    // socket de Ravero sigue abierto y sin esto nadie devolvería la música a su sitio. No se sabe
    // de quién era cada cosa, así que se suelta todo: al que se queda se le vuelve el filtro a su
    // sitio, que es mejor que la canción muda sin dueño (01-10; antes solo al llegar a 0).
    if (dato.tipo === "presencia") {
      // Solo la del relé, que no lleva `origen` (19-11, auditoría): una que traiga `origen` la ha mandado un
      // móvil o una pantalla haciéndose pasar por el relé (callar a todos en bucle, quedarse con la corona).
      if (dato.origen) return;
      const mandos = Math.max(0, Number(dato.mandos) || 0);
      // Solo si BAJA (06-10, revisión): con «mandos === 0» cada presencia sin móviles —entra Imagen, un
      // seguidor— contaba como «se ha ido alguien» y soltaba todo, también la señal que mira Imagen.
      const seHaIdoAlguien = mandosPresentes === null ? mandos === 0 : mandos < mandosPresentes;
      mandosPresentes = mandos;
      if (mandos > 0) window.MargenDeSalida?.anotarDirecto();
      pantallasPresentes = Math.max(0, Number(dato.pantallas) || 0);
      // ¿Entiende este relé `para: [lista]`? (06-10: un lote para varios receptores en un solo mensaje,
      // mando-reparto.js). Un relé viejo lo repartiría a TODOS: sin el aviso, uno por receptor como siempre.
      window.MandoMovil.releParaVarios = dato.paraVarios === true;
      const quedan = (dato.moviles || []).map((movil) => movil && movil.id).concat(dato.idsDePantallas || []);
      if (window.MandoMovil.reparto) window.MandoMovil.reparto.alQuedan(quedan); // el seguidor que se va devuelve sus pistas
      if (window.MandoMovil.conjunto) window.MandoMovil.conjunto.alQuedan(quedan);
      if (window.MandoMovil.alQuedan) window.MandoMovil.alQuedan(quedan);
      // Primero quién queda (la corona, mando-permisos.js) y luego soltar: el plato de cada móvil solo se desmonta si su móvil se ha ido.
      if (window.MandoMovil.permisos) window.MandoMovil.permisos.alPresencia(dato.moviles);
      if (seHaIdoAlguien) soltarTodos();
      // Con un móvil dentro el audio no se duerme (shouldKeepAudioContextAwake, 02-10); si ya
      // dormía, se intenta despertar al entrar, no al primer toque (que llegaba tarde).
      if (mandos > 0 && typeof window.resumeAudioContextIfNeeded === "function") window.resumeAudioContextIfNeeded();
      if (alCambiarPresencia) alCambiarPresencia(mandos, dato); // el aviso entero: `llavesAparte` (mando-nube.js)
      return;
    }
    // Lo pide el móvil al abrir (y cada segundo uno de antes del 29-09, o si no sabe que empujamos).
    if (dato.tipo === "pide-estado") {
      enviarEstado();
      catalogoSiCambio(); // la fachada se monta tarde: si cambió, se cuenta ya
      if (window.MandoMovil && window.MandoMovil.forma) window.MandoMovil.forma.enviarSiCambio(true); // un móvil nuevo no tiene el mapa
      return;
    }
    // Una PANTALLA (Ravero Imagen, 05-10) solo mira: el eco del reloj común y la señal. Ni permisos
    // ni registro (no es nadie del público), y nada que toque la música.
    if (dato.origen && dato.origen.nivel === "pantalla") {
      // Señal de vida para el reparto: un seguidor que calla unos segundos devuelve sus pistas (mando-reparto.js).
      if (window.MandoMovil.reparto && typeof window.MandoMovil.reparto.latido === "function") window.MandoMovil.reparto.latido(dato.origen.id);
      const suya = dato.tipo === "eco" || dato.tipo === "pide-senal" ? window.MandoMovil.extensiones[dato.tipo] : null;
      if (suya && typeof suya.recibir === "function") suya.recibir(dato);
      else if (dato.tipo === "seguidor" && window.MandoMovil.reparto) window.MandoMovil.reparto.alSeguidor(dato); // otro ordenador toca pistas (mando-reparto.js)
      else if (dato.tipo === "margen-seguidor" && window.MandoMovil.reparto && window.MandoMovil.reparto.alMargen) window.MandoMovil.reparto.alMargen(dato); // con cuánto margen le llegan (10-10)
      else if (dato.tipo === "companero" && window.MandoMovil.conjunto) window.MandoMovil.conjunto.alCompanero(dato); // otro Ravero compone a la vez (mando-conjunto.js)
      else if ((dato.tipo === "distancia" || dato.tipo === "distancia-notas") && window.MandoMovil.conjunto) window.MandoMovil.conjunto.alDistancia(dato); // y desde otra casa
      else if (dato.tipo === "companero-estado" && window.MandoMovil.conjunto) window.MandoMovil.conjunto.alEstadoDelCompanero(dato); // cómo encaja (compás, reloj)
      else if (window.MandoMovil.imagen) window.MandoMovil.imagen.dePantalla(dato); // su lista y su estado, a los móviles (mando-imagen.js)
      return;
    }
    // Todo lo demás lo recibe la extensión de su tipo: las acciones (mando-acciones.js), el
    // catálogo (mando-catalogo.js), lo que va al motor —ruletas, golpes, pads, tempo, piano,
    // volumen— (mando-entradas.js), el plato, la subida, la voz…
    // Solo tipos apuntados de verdad: «constructor» o «toString» los hereda cualquier objeto.
    // Lo que este móvil no tiene permitido (el máster lo decide: mando-permisos.js) no pasa de aquí.
    if (window.MandoMovil.permisos && !window.MandoMovil.permisos.permite(dato)) return;
    if (window.MandoMovil.registro) window.MandoMovil.registro.entra(dato); // quién hizo qué, para el máster (mando-registro.js)
    if (window.MandoMovil.quienToca) window.MandoMovil.quienToca.entra(dato); // quién toca qué, para todos (mando-quien-toca.js)
    const extensiones = window.MandoMovil.extensiones;
    const extension = Object.prototype.hasOwnProperty.call(extensiones, dato.tipo) ? extensiones[dato.tipo] : null;
    // Lo que toca el móvil despierta el audio si aún duerme (mando-entradas.js): sin esto los pads solo sonaban tras el play.
    if (extension && typeof window.MandoMovil.despertarElAudio === 'function') window.MandoMovil.despertarElAudio(dato.tipo);
    // Un gesto del móvil cuenta como tocar: el colchón de crucero vuelve al corto para que responda ya.
    if (extension) window.ColchonAdaptativo?.alTocar?.();
    if (extension && typeof extension.recibir === 'function') extension.recibir(dato);
  }

  function conectar() {
    if (socket) return socket;
    if (!urlEfectiva) return null; // «recordar» sin nada guardado: lo pide el panel
    try {
      socket = abrirSocketPropio ? abrirSocketPropio() : new WebSocket(urlEfectiva);
    } catch (_e) {
      socket = null;
      return null;
    }
    socket.addEventListener("open", () => {
      intentosFallidos = 0; // conectado: la próxima caída vuelve a probar enseguida
      ultimaEntrada = Date.now();
      pingSinRespuestaDesde = 0;
      enviar({ v: VERSION, tipo: "hola", cliente: "ravero", nombre: "Ravero", token: tokenMando, tokenInvitados: tokenInvitados || undefined, tokenRavero: tokenRavero || undefined, tokenAparatos: tokenAparatos || undefined });
      enviarEstado();
      arrancarVigilante();
      // El catálogo va en su propio mensaje (no dentro del estado) y solo cuando cambia.
      catalogoSiCambio();
    });
    const esteSocket = socket;
    socket.addEventListener("message", (evento) => {
      // Un socket viejo (tras «Nuevo código» o dado por muerto) aún puede entregar lo que tenía en cola: una
      // presencia de la sala vieja pisaba los mandos presentes y sus notas sonaban. Solo cuenta el vigente.
      if (socket !== esteSocket) return;
      ultimaEntrada = Date.now(); // también el «pong»: cualquier cosa que llegue dice que la conexión vive
      pingSinRespuestaDesde = 0;
      recibir(evento);
    });
    socket.addEventListener("close", (evento) => alCaerseElSocket(esteSocket, evento));
    socket.addEventListener("error", () => {});
    return socket;
  }

  /** Se ha caído (o se ha dado por muerto) `esteSocket`: lo de siempre de un bache, y reconectar si toca. */
  function alCaerseElSocket(esteSocket, evento) {
    // El cierre de un socket viejo (tras «Nuevo código», o uno ya dado por muerto) no debe tocar al que lo sustituyó.
    if (socket !== esteSocket) return;
    socket = null;
    pararVigilante();
    // Sin mando conectado el motor vuelve solo a su sitio, y desvaneciendo: un corte
    // seco del filtro se oiría como un golpe. Sin socket no se sabe cuántos móviles hay: null,
    // para que lo que solo se desmonta «si no queda nadie» (momento, repetir) se desmonte.
    mandosPresentes = null;
    soltarTodos();
    // UN BACHE NO ES UN ADIÓS (06-10, segunda revisión). Antes, cualquier cierre olvidaba a seguidores y
    // compañeros, y no volvían hasta su reanuncio (10 s): el compañero, sin noticias a los 8 s, soltaba
    // el tempo y los acordes y luego se realineaba de golpe, con hueco. Ahora, si se va a reconectar,
    // se les recuerda: mientras no hay sala el reparto no desvía nada (aquí suena todo), y al volver se
    // sigue sin esperar. Si no vuelven, los quita la presencia o su caducidad (30 s sin anunciarse).
    if (!reconectarAlCaer) {
      if (window.MandoMovil && window.MandoMovil.reparto) window.MandoMovil.reparto.soltar();
      if (window.MandoMovil && window.MandoMovil.conjunto) window.MandoMovil.conjunto.soltar();
    }
    const rechazado = !!evento && evento.code === 4001;
    if (avisarPanel) {
      avisarPanel(
        rechazado
          ? "El relé rechazó el token: vuelve a emparejar (escanea el QR)"
          : reconectarAlCaer
            ? "Sin conexión con la sala: reintentando…"
            : "Desconectado del relé"
      );
    }
    // En la nube, un bache de red (Wi-Fi, túnel del metro…) no debe obligar a nada: se vuelve
    // a entrar solo. Un rechazo no se reintenta: con el mismo token volvería a fallar. En la nube, el panel
    // (mando-nube.js) crea entonces una sala nueva y repinta el QR (2026-11-03).
    if (rechazado && alRechazar) alRechazar(evento.reason || "");
    if (reconectarAlCaer && !rechazado) {
      // Espera creciente (02-10, auditoría): con la red caída eran sockets nuevos cada 2 s toda la noche.
      const espera = Math.min(30000, ESPERA_RECONEXION_MS * Math.pow(2, intentosFallidos));
      intentosFallidos += 1;
      setTimeout(() => {
        if (reconectarAlCaer) conectar();
      }, espera);
    }
  }

  function desconectar() {
    reconectarAlCaer = false; // soltar a propósito no es un bache: no se reintenta
    pararVigilante();
    // Sin `return` si no hay socket (2026-11-03): «Apagar» durante un bache de reconexión salía aquí y se saltaba soltar el
    // reparto y el conjunto de abajo, justo lo que el bache conserva a propósito.
    if (socket) {
      try {
        socket.close();
      } catch (e) {
        window.RedDeFallos?.avisar(e, "cerrar el socket del mando");
      }
    }
    socket = null;
    mandosPresentes = null; // apagado: ya no queda ningún móvil (momento y repetir se desmontan)
    soltarTodos(); // soltar el mando es también esto: el filtro vuelve a su sitio
    // Y los otros ordenadores (06-10, revisión): el cierre de ESTE socket ya no pasa por su `close`
    // (socket es null antes), así que con «Apagar» el máster se quedaba sin la batería cedida a un
    // seguidor, con el adelanto a 0,6 s y los enlaces a distancia vivos, hasta recargar.
    if (window.MandoMovil && window.MandoMovil.reparto) window.MandoMovil.reparto.soltar();
    if (window.MandoMovil && window.MandoMovil.conjunto) window.MandoMovil.conjunto.soltar();
  }

  // Un módulo de worklet se registra UNA vez por contexto: volver a cargarlo (cerrar y abrir,
  // perder y recuperar el móvil) lanza «already registered» y el montaje fallaba (30-09).
  // Lo comparten el plato, repetir y el momento: cada uno trae su fuente.
  const modulosCargados = new WeakMap(); // ctx → (fuente del worklet → promesa de la carga)
  function cargarModuloDeWorklet(ctx, fuenteDelWorklet) {
    let cargasDelContexto = modulosCargados.get(ctx);
    if (!cargasDelContexto) {
      cargasDelContexto = new Map();
      modulosCargados.set(ctx, cargasDelContexto);
    }
    let carga = cargasDelContexto.get(fuenteDelWorklet);
    if (!carga) {
      const url = URL.createObjectURL(new Blob([fuenteDelWorklet], { type: 'application/javascript' }));
      carga = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
      carga.catch(() => cargasDelContexto.delete(fuenteDelWorklet)); // si falla, el siguiente intento vuelve a cargar
      cargasDelContexto.set(fuenteDelWorklet, carga);
    }
    return carga;
  }

  // UN SOLO DUEÑO DE LO QUE EL MANDO LE QUITA A LA MÚSICA (2026-10-01). El plato, repetir y la
  // voz conectaban cada uno su fuente al mismo parámetro y restaban sin saber de los otros:
  // repetir + un pad de voz dejaban la ganancia en −0,5 (la canción, que debía callar, sonaba
  // invertida) y repetir + plato en −1. Ahora cada uno PIDE cuánto apartar (0..1 del valor del
  // parámetro) y aquí se aplica el más hondo de los pedidos vivos, con una sola fuente por parámetro.
  const apartesDeLaMusica = new Map(); // parámetro → { fuente, pedidos: quién → { profundidad, hasta, rampaDeVuelta }, base }
  function prepararAparte(ctx, parametro) {
    if (!parametro || !ctx || typeof ctx.createConstantSource !== 'function') return null;
    let registro = apartesDeLaMusica.get(parametro);
    if (!registro) {
      const fuente = ctx.createConstantSource();
      fuente.offset.value = 0;
      fuente.connect(parametro);
      fuente.start();
      registro = { fuente: fuente, pedidos: new Map(), base: null };
      apartesDeLaMusica.set(parametro, registro);
    }
    return registro;
  }
  function programarAparte(parametro, registro, cuando, rampa) {
    const valorPropio = Number(parametro.value); // el valor propio del parámetro, sin lo que le suman las fuentes
    const base = Number.isFinite(valorPropio) ? Math.max(0, valorPropio) : 1;
    for (const [quien, pedido] of registro.pedidos) if (pedido.hasta !== null && pedido.hasta <= cuando) registro.pedidos.delete(quien);
    const pedidosVivos = [...registro.pedidos.values()];
    const loMasHondo = (pedidos) => pedidos.reduce((maximo, pedido) => Math.max(maximo, pedido.profundidad), 0);
    const desvioPara = (profundidad) => (profundidad > 0 ? -base * profundidad : 0);
    registro.base = base;
    registro.fuente.offset.cancelScheduledValues(cuando);
    registro.fuente.offset.setTargetAtTime(desvioPara(loMasHondo(pedidosVivos)), cuando, rampa);
    // Los pedidos con final (la voz) devuelven lo suyo a su hora: queda lo que pidan los demás.
    const conFinal = pedidosVivos.filter((pedido) => pedido.hasta !== null).sort((a, b) => a.hasta - b.hasta);
    for (const pedido of conFinal) {
      const losQueSiguen = pedidosVivos.filter((otro) => otro.hasta === null || otro.hasta > pedido.hasta);
      registro.fuente.offset.setTargetAtTime(desvioPara(loMasHondo(losQueSiguen)), pedido.hasta, pedido.rampaDeVuelta);
    }
  }
  /** `quien` pide apartar `profundidad` (0 = ya no pide) desde `cuando`; con `hasta`, lo devuelve solo. */
  function pedirAparte(ctx, parametro, quien, profundidad, cuando, rampa, hasta, rampaDeVuelta) {
    const registro = prepararAparte(ctx, parametro);
    if (!registro) return;
    if (profundidad > 0) {
      registro.pedidos.set(quien, { profundidad: Math.min(1, profundidad), hasta: Number.isFinite(hasta) ? hasta : null, rampaDeVuelta: rampaDeVuelta || rampa });
    } else registro.pedidos.delete(quien);
    programarAparte(parametro, registro, cuando, rampa);
  }
  /** El motor mueve el parámetro (la preganancia de batería): lo apartado lo sigue. */
  function reajustarAparte(parametro, cuando, rampa) {
    const registro = apartesDeLaMusica.get(parametro);
    if (!registro || !registro.pedidos.size || registro.base === null) return;
    if (Math.abs(Math.max(0, Number(parametro.value) || 0) - registro.base) > 0.01) programarAparte(parametro, registro, cuando, rampa);
  }
  /** Los pedidos que siguen vivos, para la foto del sonido (src/ui/foto-del-sonido.js, 10-04). */
  function apartesVivos() {
    const nombre = (parametro) => (window.musicDuckGainNode && parametro === window.musicDuckGainNode.gain ? 'música'
      : (typeof drumsBusPreGainNode !== 'undefined' && drumsBusPreGainNode && parametro === drumsBusPreGainNode.gain ? 'batería' : 'radio u otro'));
    const vivos = [];
    for (const [parametro, registro] of apartesDeLaMusica) {
      const ahora = Number(registro.fuente.context && registro.fuente.context.currentTime) || 0;
      for (const [quien, pedido] of registro.pedidos) if (pedido.hasta === null || pedido.hasta > ahora) vivos.push({ donde: nombre(parametro), quien, profundidad: pedido.profundidad });
    }
    return vivos;
  }
  /** `quien` se desmonta: deja de pedir en el acto y, si no queda nadie, la fuente se suelta. */
  function retirarAparte(parametro, quien) {
    const registro = apartesDeLaMusica.get(parametro);
    if (!registro) return;
    registro.pedidos.delete(quien);
    // Desde AHORA y con rampa (02-10): con «desde 0» el cambio caía en el pasado y la canción
    // volvía en una sola muestra, un golpe (p. ej. un móvil sin cobertura con el dedo en el plato).
    const ahora = Number(registro.fuente.context && registro.fuente.context.currentTime) || 0;
    if (registro.pedidos.size) { programarAparte(parametro, registro, ahora, 0.01); return; }
    apartesDeLaMusica.delete(parametro);
    try {
      const fuente = registro.fuente;
      fuente.offset.cancelScheduledValues(ahora);
      fuente.offset.setTargetAtTime(0, ahora, 0.01); // primero la canción vuelve a sonar (en ~30 ms); luego se suelta la fuente
      fuente.stop(ahora + 0.1);
      fuente.onended = () => fuente.disconnect();
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'soltar un aparte del mando');
    }
  }

  /**
   * Con la RADIO puesta lo que se oye sale por su reproductor, en otro AudioContext: los buses
   * del directo son de un contexto que ya no suena y conectarse a ellos lanza. Quien solo ESCUCHA
   * la salida (el Escenario, guardar el momento) pregunta aquí; `null` = suena el directo.
   */
  function salidaDeLaRadio() {
    const radio = window.RadioEstado;
    if (!radio || !radio.activo || !radio.playbackCtx || !radio.entradaDelMando) return null;
    return { ctx: radio.playbackCtx, nodo: radio.entradaDelMando };
  }

  /**
   * DÓNDE SUENA LO QUE TOCA EL MÓVIL (13-11, el usuario: el mando «desde el mismo» móvil que la radio). En directo,
   * el contexto del motor (la rejilla la cuenta mando-instrumento.js con el secuenciador). Con la RADIO, su
   * reproductor: otro AudioContext (el global apunta a un offline mientras renderiza), la entrada que deja para el
   * mando tras el volumen, y SU rejilla: cada trozo empieza en un compás (`__inicioProgramado`) y dura pasos de
   * `stepDur`, así que el ancla es el inicio del trozo que suena.
   *   · EL ANCLA, CON SU RETRASO (12-24): el bombo de un trozo renderizado suena ~35 ms después de su paso (la latencia
   *     de la cadena del máster; medido en techno, house y trance). Sin sumarlo, la Makina caía antes que la canción.
   *   · EL PASO, EL DEL TROZO QUE SUENA: `stepDur` es el del que se prepara, hasta 49 s por delante; con otro tempo
   *     en camino la Makina se iba a él antes de tiempo. La línea de tiempo lleva el de cada compás.
   */
  const RETRASO_DEL_RENDER_S = 0.035;
  // En la radio no hay limitador detrás de su entrada para el mando (el suyo va dentro del render): los instrumentos
  // del móvil entran por un nivel y un limitador propios, uno por contexto. Medido: la guitarra llegaba a pico 1,7.
  // Un recortador suave con techo fijo, no un compresor: el DynamicsCompressor de Web Audio sube solo la ganancia de
  // compensación (con umbral −14 dB, unos +8 dB) y la guitarra seguía empujando la salida medio punto por encima.
  const NIVEL_DE_LOS_INSTRUMENTOS_EN_LA_RADIO = 0.3;
  const TECHO_DE_LOS_INSTRUMENTOS_EN_LA_RADIO = 0.35;
  function curvaConTecho(techo) {
    const puntos = 1024;
    const curva = new Float32Array(puntos);
    for (let indice = 0; indice < puntos; indice += 1) {
      const entrada = (indice / (puntos - 1)) * 2 - 1;   // −1..1: lo que pase de ahí se queda en los extremos
      curva[indice] = techo * Math.tanh(entrada / techo);   // lineal en lo flojo, nunca pasa del techo
    }
    return curva;
  }
  let entradaDeLosInstrumentos = null;
  function entradaDeLosInstrumentosEnLaRadio(ctx, nodoDeLaRadio) {
    if (entradaDeLosInstrumentos && entradaDeLosInstrumentos.ctx === ctx && entradaDeLosInstrumentos.destino === nodoDeLaRadio) {
      return entradaDeLosInstrumentos.nodo;
    }
    const nivel = ctx.createGain();
    nivel.gain.value = NIVEL_DE_LOS_INSTRUMENTOS_EN_LA_RADIO;
    const limitador = ctx.createWaveShaper();
    limitador.curve = curvaConTecho(TECHO_DE_LOS_INSTRUMENTOS_EN_LA_RADIO);
    limitador.oversample = '2x';
    nivel.connect(limitador);
    limitador.connect(nodoDeLaRadio);
    entradaDeLosInstrumentos = { ctx, destino: nodoDeLaRadio, nodo: nivel };
    return nivel;
  }

  function dondeSuena() {
    const radio = salidaDeLaRadio();
    if (radio) {
      const estado = window.RadioEstado;
      const ahora = radio.ctx.currentTime;
      const inicios = (estado.fuentes || []).map((fuente) => Number(fuente.__inicioProgramado) + RETRASO_DEL_RENDER_S).filter(Number.isFinite);
      const empezados = inicios.filter((inicio) => inicio <= ahora);
      const ancla = empezados.length ? Math.max(...empezados) : (inicios.length ? Math.min(...inicios) : null);
      const pasoDelTrozo = (anclaDelTrozo) => {
        const compasDelTrozo = (estado.lineaDeTiempo || []).find((compas) => compas.desde >= anclaDelTrozo - RETRASO_DEL_RENDER_S - 0.001 && compas.paso > 0);
        return Number(compasDelTrozo ? compasDelTrozo.paso : estado.stepDur);
      };
      const paso = ancla === null ? NaN : pasoDelTrozo(ancla);
      // El trozo que viene, para quien programa muy por delante (la caja de ritmos): puede llevar otro tempo.
      const porVenir = ancla === null ? [] : inicios.filter((inicio) => inicio > ancla + 0.001);
      const siguiente = porVenir.length ? { ancla: Math.min(...porVenir), paso: pasoDelTrozo(Math.min(...porVenir)) } : null;
      const salida = entradaDeLosInstrumentosEnLaRadio(radio.ctx, radio.nodo);
      return { ctx: radio.ctx, salida, enRadio: true, rejilla: ancla !== null && paso > 0 ? { ancla, paso, siguiente } : null };
    }
    const ctx = typeof audioCtx !== "undefined" && audioCtx ? audioCtx : null;
    return { ctx, salida: null, enRadio: false, rejilla: null };
  }

  // Lo que en radio todavía no funciona (repetir, la subida, los pads) lo dice en vez de callar:
  // el móvil recibe un acuse con motivo «radio» y puede contar que eso es solo del directo.
  const CADA_AVISO_DE_SOLO_DIRECTO_MS = 2000;
  const ultimoAvisoDeSoloDirecto = {}; // acción → cuándo se avisó por última vez
  function soloEnDirecto(accion) {
    if (!salidaDeLaRadio()) return false;
    const ahoraMs = Date.now();
    if (!(ahoraMs - (ultimoAvisoDeSoloDirecto[accion] || 0) < CADA_AVISO_DE_SOLO_DIRECTO_MS)) {
      ultimoAvisoDeSoloDirecto[accion] = ahoraMs;
      enviar({ v: 1, tipo: "acuse", accion: accion, aceptada: false, motivo: "radio" });
    }
    return true;
  }

  /** mando-nube.js pide sala al pulsar «Mando» ({url, token, avisar, presencia}), o {url:null} para apagar. */
  function alPedirSala(evento) {
    const detalle = (evento && evento.detail) || {};
    desconectar(); // se suelta la sala anterior (Nuevo código) antes de entrar en la nueva
    if (!detalle.url) return; // «Apagar»
    urlEfectiva = detalle.url;
    abrirSocketPropio = typeof detalle.abrirSocket === "function" ? detalle.abrirSocket : null;
    tokenMando = detalle.token || "";
    tokenInvitados = detalle.tokenInvitados || ""; // la llave del QR de invitados: la sala la apunta y sabe quién es quién
    tokenRavero = detalle.tokenRavero || "";
    tokenAparatos = detalle.tokenAparatos || "";
    enLaNube = true;
    reconectarAlCaer = true;
    avisarPanel = typeof detalle.avisar === "function" ? detalle.avisar : null;
    alCambiarPresencia = typeof detalle.presencia === "function" ? detalle.presencia : null;
    alRechazar = typeof detalle.rechazado === "function" ? detalle.rechazado : null;
    encender();
  }

  /**
   * Publica la API que leen el motor y los otros dos archivos del mando, les avisa de que
   * arranquen (mando-desvio.js y mando-instrumento.js esperan este evento si no hay ?mando=),
   * y abre el socket. Se llama una sola vez; las siguientes solo reconectan.
   */
  const EVENTO_ENCENDIDO = "ravero:mando-encendido";
  function encender() {
    if (window.MandoMovil) {
      conectar();
      return;
    }
    // `desvios` es el único punto de contacto con el motor: continuous-automation.js lo
    // lee (si existe) y lo SUMA a su valor base. Neutro 0. Nada más cruza la frontera.
    window.MandoMovil = {
      conectar: conectar,
      desconectar: desconectar,
      estado: leerEstado,
      enviarEstado: enviarEstado, // el volumen (mando-entradas.js) lo cuenta al momento
      cambiarLlaveDeInvitados: (llave) => { tokenInvitados = llave; }, // al echar a un invitado (mando-permisos.js): el próximo `hola` lleva la nueva
      soltarTodo: soltarTodos, // el pánico del máster (mando-permisos.js): todo lo del mando, fuera
      crearSilencio: crearSilencio, // el silencio del pánico para los instrumentos que se recuerdan (19-11)
      mandos: () => mandosPresentes || 0, // cuántos móviles quedan (mando-voz.js: la sola no se apaga si queda alguno)
      alSiguientePaso: alSiguientePaso, // los bucles de mando-desvio.js, mando-instrumento.js…
      extensiones: {}, // tipo de mensaje → { recibir, soltar }: los archivos hermanos se apuntan aquí
      enviar: enviar, // el acuse de un pad rechazado (mando-instrumento.js) y el «plato listo» (mando-plato.js)
      enLaNube: () => enLaNube,
      aparte: { preparar: prepararAparte, pedir: pedirAparte, reajustar: reajustarAparte, retirar: retirarAparte, vivos: apartesVivos }, // el plato, repetir y la voz
      salidaDeLaRadio: salidaDeLaRadio, // el Escenario y guardar el momento
      dondeSuena: dondeSuena, // los instrumentos del móvil: contexto, salida y rejilla del directo o de la radio (13-11)
      soloEnDirecto: soloEnDirecto, // repetir, la subida y los pads: en radio avisan en vez de callar
      cargarModuloDeWorklet: cargarModuloDeWorklet, // el plato, repetir y el momento
      bpm: bpmActual, // el tempo que cuenta el mando (las acciones esperan un compás de él)
      // ¿Está abierta la sala? (06-10, segunda revisión): mientras no, el reparto no desvía notas a nadie.
      conectado: () => !!socket && socket.readyState === WebSocket.OPEN,
      conexionesMuertas: () => conexionesMuertas, // abiertas en apariencia y mudas de verdad, dadas por muertas (11-16)
      pantallasDeImagen: pantallasDeImagen, // barato (sin leer el estado entero): el plan de Imagen lo mira cada 100 ms
      // Para el panel de la URL (mando-panel.js): la dirección y el token, y dónde avisar.
      rele: {
        url: () => urlEfectiva,
        token: () => tokenMando,
        separarToken: separarToken,
        leerUrlGuardada: leerUrlGuardada,
        claveUrlGuardada: CLAVE_URL_GUARDADA,
        alAvisar: (avisar) => { avisarPanel = avisar; },
      },
    };
    if (typeof document.dispatchEvent === "function" && typeof Event === "function") {
      document.dispatchEvent(new Event(EVENTO_ENCENDIDO));
    }
    conectar();
  }

  if (urlMando) {
    // `?mando=` ya está en la URL (relé del PC o túnel): se enciende al cargar, como siempre (el
    // panel para pegar la dirección lo monta mando-panel.js).
    encender();
  } else if (typeof document.addEventListener === "function") {
    // §0 (relajado el 28-09): sin ?mando=, un oyente inerte hasta que alguien pulse «Mando».
    document.addEventListener(EVENTO_SALA, alPedirSala);
  }
})();

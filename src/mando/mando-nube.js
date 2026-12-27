/**
 * MANDO MÓVIL — el botón «Mando» y la sala en la nube (producto «sin instalar nada», 2026-09-28)
 * ============================================================================================
 * El camino para cualquiera: un botón en Ravero que, al pulsarlo, enseña un QR. El móvil lo
 * escanea con su cámara, se abre la página del mando y ya está: nada que instalar en el PC ni
 * en el móvil. El relé vive en Cloudflare (repo mando-ravero, carpeta rele-nube/).
 *
 * Ravero se inventa el código de sala y el token, entra el primero y la reclama; el móvil entra
 * con el QR. La sala se recuerda en este navegador: recargar Ravero no obliga a reescanear.
 *
 * Hay dos botones que abren el mismo panel: «📱 Mando» en la cabecera de la fachada (lo pone
 * simple-mode.js) y uno flotante en la esquina, para el Estudio (la fachada lo tapa, a propósito).
 *
 * Este archivo solo pone la interfaz y decide la sala. La conexión es del puente
 * (mando-puente.js): se la pide con el evento `ravero:mando-sala` —{url, token, avisar,
 * presencia}, o {url:null} para apagar— y así no hace falta ningún global antes del clic.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que se pulsa, esto es TODO lo que
 * existe: un botón en el DOM. Ni socket, ni global, ni timer. Con `?mando=` (relé del PC o
 * túnel) este archivo no hace nada: ese camino tiene su propio panel en el puente.
 */
(function () {
  "use strict";

  // El botón «📱 Mando» de la cabecera de la fachada (simple-mode.js) se construye tarde, así que
  // se le escucha por delegación: un solo oyente en el documento, inerte hasta que se pulse.
  const ID_BOTON_FACHADA = "smMando";
  function pulsoElBotonDeLaFachada(evento) {
    const objetivo = evento && evento.target;
    return !!(objetivo && typeof objetivo.closest === "function" && objetivo.closest("#" + ID_BOTON_FACHADA));
  }

  /** El botón de la cabecera se ve solo con relé: sin él sería un botón que no hace nada. */
  function marcarMandoDisponible() {
    if (document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.add("mando-disponible");
    }
  }

  if (new URLSearchParams(location.search).get("mando")) {
    marcarMandoDisponible();
    // Con ?mando= la sala la pone la URL: el botón de la fachada abre el panel de siempre, el
    // del puente (#mandoBotonUrl), como haría el ratón.
    document.addEventListener("click", (evento) => {
      if (!pulsoElBotonDeLaFachada(evento)) return;
      const botonDelPuente = document.getElementById("mandoBotonUrl");
      if (botonDelPuente) botonDelPuente.click();
    });
    return;
  }

  // El relé desplegado en Cloudflare (29-09; repo mando-ravero, `npm run desplegar` en
  // rele-nube/). Para probar contra `wrangler dev`, otro con `?relenube=ws://127.0.0.1:8787`.
  // Vacío = sin mando: el botón «📱 Mando» no aparece (rollback).
  const RELE_NUBE_POR_DEFECTO = "wss://mando-ravero.mando-ravero-rele-nube.workers.dev";
  const CLAVE_SALA_GUARDADA = "ravero.mando.sala";
  /** Crockford: sin I, L, O ni U, igual que el relé. 26 caracteres ≈ 130 bits. */
  const ALFABETO_CLAVES = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const LARGO_CLAVE = 26;
  const FORMATO_CLAVE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
  const EVENTO_SALA = "ravero:mando-sala";

  // LA APP, OPCIONAL (01-10): un tercer QR en el panel, con el enlace para descargar la app de
  // Android del mando (la misma página, pero con los botones de volumen del móvil y sin barra
  // del navegador). El APK vive en las descargas de esta misma web (descargas/mando-ravero.apk,
  // lo deja `npm run deploy:descargas`) y, como en apps.html, el botón solo sale si figura en
  // descargas/index.json: nunca un QR que lleve a un 404. Para probar: ?appmando=https://…
  const APK_DEL_MANDO = "descargas/mando-ravero.apk";
  let descargaHallada = "";
  function descargaDeLaApp() {
    const dada = new URLSearchParams(location.search).get("appmando") || descargaHallada;
    return /^https:\/\//.test(dada) ? dada : "";
  }
  /** Mira si esta web tiene el APK (una vez por panel) y, si lo tiene, enseña el botón. */
  function buscarLaApp(panel) {
    if (typeof fetch !== "function") return;
    fetch("descargas/index.json", { cache: "no-cache" })
      .then((respuesta) => (respuesta.ok ? respuesta.json() : null))
      .then((indice) => {
        if (!indice || !Array.isArray(indice.archivos) || indice.archivos.indexOf(APK_DEL_MANDO) < 0) return;
        descargaHallada = new URL(APK_DEL_MANDO, location.href).href;
        pintarQrDelPanel(panel);
      })
      .catch(() => {
        descargaHallada = ""; // sin índice (Ravero en local, sin descargas): sin botón, y no es un fallo
      });
  }

  // Sólo el relé propio o uno local de pruebas (2026-10-16, auditoría §4): un enlace con
  // ?relenube=wss://ajeno abría la sala —y repartía sus llaves— en un servidor de otro.
  const RELE_ADMITIDO = /^(wss:\/\/[a-z0-9-]+\.mando-ravero-rele-nube\.workers\.dev|wss:\/\/rele\.raverostudio\.app|wss?:\/\/(127\.0\.0\.1|localhost|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?)(\/|$)/;
  // EL RELÉ DE CASA (2026-10-18, usuario: «me dice conectando pero no conecta»). Desde la red de casa no
  // se abría ni la conexión TCP con las IPs del relé en la nube (otras de Cloudflare sí): un corte del
  // operador, no del código. Con `npm run casa` en mando-ravero/rele-nube corre el MISMO Worker en este
  // ordenador (wrangler dev): la página del mando, las salas y las llaves, iguales y sin internet. Si
  // responde en localhost, Ravero entra por ahí y los QR llevan la IP de este ordenador en la wifi (la que
  // publica /casa), que es por donde llega el móvil. Sin el relé de casa, todo igual que antes; ?relenube=
  // sigue mandando sobre los dos.
  const RELE_DE_CASA = "ws://localhost:8787";
  let ipDeCasa = null;   // puesta = el relé es el de casa
  // Devuelve null si no hay nada que preguntar (?relenube= dado, o sin fetch): entonces se enciende en el acto.
  function averiguarReleDeCasa() {
    if (new URLSearchParams(location.search).get("relenube") || typeof fetch !== "function") return null;
    const pregunta = fetch(RELE_DE_CASA.replace(/^ws:/, "http:") + "/casa", { cache: "no-store" })
      .then((respuesta) => (respuesta.ok ? respuesta.json() : null));
    const sinRespuesta = new Promise((resolver) => setTimeout(() => resolver(null), 1500));
    return Promise.race([pregunta, sinRespuesta])
      .then((datos) => {
        const ip = String((datos && datos.ip) || "");
        ipDeCasa = /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}(\.\d{1,3})?$/.test(ip) ? ip : null;
      })
      .catch(() => { ipDeCasa = null; })   // no está en marcha (lo normal): la nube
      .then(() => (ipDeCasa ? null : averiguarSiVaDirecto()));
  }

  // SI LA NUBE NO CONTESTA (bloqueo del fútbol), la VÍA DIRECTA (12-22, mando-directo.js): la sala corre en esta página y
  // los móviles entran por raverostudio.app. Sustituye al relé de reserva del 11-22, que pedía un servidor con WebSockets.
  // `no-cors`: /salud no lleva cabeceras CORS; una respuesta opaca basta para saber que se llega.
  const ESPERA_A_LA_NUBE_MS = 3500;
  let porLaDirecta = false;
  /** El mando de esta misma página (sobre la radio): la sala, aquí también, para que lo que se toca no salga a la red. */
  function prepararPorDentro() {
    if (!window.MandoDirecto || new URLSearchParams(location.search).get("relenube")) return null;
    return window.MandoDirecto.prepararPorDentro()
      .catch((error) => { window.RedDeFallos?.avisar(error, "preparar el mando por dentro de la página"); return false; })
      .then((lista) => {
        if (!lista) return averiguarReleDeCasa(); // sin hosting: como siempre
        ipDeCasa = null;
        porLaDirecta = true;
        return null;
      });
  }
  function averiguarSiVaDirecto() {
    porLaDirecta = false;
    if (!window.MandoDirecto) return null;
    const pregunta = fetch(RELE_NUBE_POR_DEFECTO.replace(/^wss:/, "https:") + "/salud", { cache: "no-store", mode: "no-cors" }).then(() => true, () => false);
    const sinRespuesta = new Promise((resolver) => setTimeout(() => resolver(false), ESPERA_A_LA_NUBE_MS));
    return window.MandoDirecto.averiguar(Promise.race([pregunta, sinRespuesta]))
      .then((directa) => (directa ? window.MandoDirecto.cargarLaSala().then(() => true) : false))
      .then((directa) => { porLaDirecta = directa; })
      .catch((error) => window.RedDeFallos?.avisar(error, "preparar la vía directa del mando"));
  }

  /** El relé por el que entra ESTE Ravero. */
  function releNube() {
    const dado = new URLSearchParams(location.search).get("relenube");
    if (dado && !RELE_ADMITIDO.test(dado)) console.warn("[mando] ?relenube ignorado: relé no admitido");
    if (dado && RELE_ADMITIDO.test(dado)) return dado.replace(/\/+$/, "");
    return ipDeCasa ? RELE_DE_CASA : RELE_NUBE_POR_DEFECTO;
  }

  /** El relé por el que entran los DEMÁS (el móvil, otro ordenador): con el de casa, la IP de la wifi. */
  function releParaLosDemas() {
    const rele = releNube();
    return ipDeCasa && rele === RELE_DE_CASA ? rele.replace("localhost", ipDeCasa) : rele;
  }

  function claveNueva() {
    const bytes = new Uint8Array(LARGO_CLAVE);
    crypto.getRandomValues(bytes);
    let salida = "";
    for (const byte of bytes) salida += ALFABETO_CLAVES[byte % 32];
    return salida;
  }

  /** La sala de este navegador: la guardada si vale, o una nueva (y se guarda). */
  function salaDeEsteNavegador(forzarNueva) {
    if (!forzarNueva) {
      try {
        const guardada = JSON.parse(localStorage.getItem(CLAVE_SALA_GUARDADA) || "null");
        if (guardada && FORMATO_CLAVE.test(guardada.sala) && FORMATO_CLAVE.test(guardada.token)) {
          // Una sala de antes no tenía todas las llaves: la de invitados (01-10), la de Ravero y la de los
          // aparatos (2026-11-03). Se le ponen las que falten y se guarda; el relé las adopta en el `hola`.
          let faltaba = false;
          for (const llave of ["tokenInvitados", "tokenRavero", "tokenAparatos"]) {
            if (!FORMATO_CLAVE.test(guardada[llave] || "")) {
              guardada[llave] = claveNueva();
              faltaba = true;
            }
          }
          if (faltaba) localStorage.setItem(CLAVE_SALA_GUARDADA, JSON.stringify(guardada));
          return guardada;
        }
      } catch (error) {
        // Guardado corrupto o almacenamiento bloqueado: se crea una sala nueva y se sigue.
        window.RedDeFallos?.avisar(error, "leer la sala del mando");
      }
    }
    // Las llaves: la del QR normal (ayudantes) y la del QR de invitados —el relé sabe por la llave quién es
    // cada móvil, y Ravero aplica lo que el máster permita (mando-permisos.js)—; la de RAVERO (2026-11-03), que
    // no sale de este navegador: con la normal, cualquiera con el QR de ayudantes se podía presentar como
    // Ravero; y la de los APARATOS (Imagen, compañero, reserva), que no cambia al echar a un invitado.
    const nueva = { sala: claveNueva(), token: claveNueva(), tokenInvitados: claveNueva(), tokenRavero: claveNueva(), tokenAparatos: claveNueva() };
    try {
      localStorage.setItem(CLAVE_SALA_GUARDADA, JSON.stringify(nueva));
    } catch (error) {
      // Sin almacenamiento la sala vale igual; solo que al recargar habrá que reescanear.
      window.RedDeFallos?.avisar(error, "recordar la sala del mando");
    }
    return nueva;
  }

  /**
   * Lo que lleva el QR: la página del mando (la sirve el mismo Worker que el relé) con la sala
   * y el token en el FRAGMENTO, que el navegador del móvil no manda a ningún servidor.
   */
  function enlaceDelMando(sala, paraInvitados) {
    const web = porLaDirecta ? window.MandoDirecto.casa().replace(/\/$/, "") : releParaLosDemas().replace(/^wss:/, "https:").replace(/^ws:/, "http:");
    // Invitados: la misma sala con SU llave (01-10; antes era la misma y solo cambiaba lo que se
    // enseñaba). Con ella, lo que pueden hacer lo decide el máster.
    return web + "/#s=" + sala.sala + "&t=" + (paraInvitados ? sala.tokenInvitados : sala.token) + (paraInvitados ? "&r=invitado" : "");
  }

  /**
   * LA LLAVE DE LOS APARATOS (2026-11-03): Imagen, compañero y reserva llevaban la de invitados, y echar a un
   * invitado la cambia —al reconectarse recibían 4001 y no reintentaban—. Ahora llevan la suya, que el relé
   * solo acepta para mirar (pantalla de nivel invitado) y que echar no toca. Solo si el relé la entiende (lo
   * dice su presencia): con un relé de antes, un enlace con ella no abriría y se queda la de invitados.
   */
  let releConLlavesAparte = false;
  function llaveDeAparatos(sala) {
    return releConLlavesAparte && FORMATO_CLAVE.test(sala.tokenAparatos || "") ? sala.tokenAparatos : sala.tokenInvitados;
  }

  /**
   * RAVERO IMAGEN (05-10): vídeo y luz al compás en otra pantalla (un proyector, otro ordenador).
   * Entra en la misma sala con la llave de APARATOS (antes, la de invitados): si el enlace se escapa, solo sirve para mirar.
   */
  function enlaceDeImagen(sala) {
    const web = releParaLosDemas().replace(/^wss:/, "https:").replace(/^ws:/, "http:");
    return web + "/imagen.html#s=" + sala.sala + "&t=" + llaveDeAparatos(sala);
  }

  /**
   * OTRO ORDENADOR TOCA PISTAS (05-10, mando-reparto.js / mando-seguidor.js): este mismo Ravero, abierto
   * en otro ordenador con ?seguir=, toca la batería, el bajo… que elija, a la hora que suenan aquí.
   * Lleva la llave del ANFITRIÓN: ceder pistas es cosa del dueño, no de los invitados.
   */
  function enlaceDeSeguidor(sala) {
    const ravero = location.origin + location.pathname;
    return ravero + "?seguir=" + encodeURIComponent(releParaLosDemas() + "/sala/" + sala.sala) + "#t=" + sala.token + "&g=bateria,bajo";
  }

  /** RAVERO EN CONJUNTO (05-10): otro Ravero compone lo suyo a la vez, con el tempo, el tono y los acordes de este. */
  function enlaceDeCompanero(sala) {
    const ravero = location.origin + location.pathname;
    // Llave de nivel invitado (segunda revisión 06-10: con la del anfitrión, quien recibía este enlace podía
    // abrir el mando entero); desde el 2026-11-03, la de APARATOS, que echar a un invitado no rompe. «A distancia» hace sonar notas aquí, así que lo aprueba el máster desde
    // «🔗 Conectados» (mando-conjunto.js).
    return ravero + "?seguir=" + encodeURIComponent(releParaLosDemas() + "/sala/" + sala.sala) + "#t=" + llaveDeAparatos(sala) + "&m=compone";
  }

  /**
   * ORDENADOR DE RESERVA (06-10, mando-reserva.js): otro Ravero que sigue a este callado y, si este se
   * cae, suena él en su siguiente 1. Llave de aparatos (antes, de invitados): no toca nada aquí, solo escucha.
   */
  function enlaceDeReserva(sala) {
    return enlaceDeCompanero(sala).replace(/&m=compone$/, "&m=reserva");
  }

  /**
   * SONIDO ENVOLVENTE (06-10, mando-envolvente.js): otro ordenador es un altavoz en otro sitio de la sala.
   * Llave del ANFITRIÓN, como el seguidor: sus notas suenan en la sala del dueño.
   */
  function enlaceDeAltavoz(sala) {
    return enlaceDeSeguidor(sala).replace(/&g=[^&]*$/, "&m=envolvente");
  }

  /**
   * GRABADOR DE PISTAS (06-10, mando-grabador.js): otro ordenador (o una pestaña por grupo) graba cada
   * grupo en su archivo, en silencio y alineados al mismo 1. Llave del anfitrión: recibe las notas.
   */
  function enlaceDeGrabador(sala) {
    // Sin «&g=»: graba los cuatro grupos, un archivo cada uno, desde una sola pestaña (10-22).
    return enlaceDeSeguidor(sala).replace(/&g=[^&]*$/, "&m=graba");
  }

  /**
   * LOS PAPELES DE «MÁS APARATOS» (2026-10-22): cada uno cambia la tarjeta de arriba a SU QR y SU
   * enlace. Antes había dos listas, «con un móvil» (QR) y «con otro ordenador» (enlace), y tres papeles
   * salían en las dos: el QR o el enlace es solo cómo llega la dirección, y la tarjeta ya da las dos
   * cosas. El de pistas va sin «&g=»: el aparato elige solo (un móvil SUMA armonía y melodía; un
   * ordenador se queda batería y bajo, mando-seguidor.js). `deConfianza`: lleva la llave del anfitrión
   * y no se enseña al público.
   */
  // «✨ Otro aparato» (10-22) no fija papel: lo elige el aparato al abrirlo (mando-elige-papel.js), y
  // puede cambiarlo después sin otro QR. Los demás quedan como atajo, plegados.
  const OTRO_APARATO = { clave: "elige", icono: "✨", nombre: "Otro aparato", detalle: "Un QR para todo: allí se elige qué hace",
    enlace: (sala) => enlaceDeSeguidor(sala).replace(/&g=[^&]*$/, "&m=elige"), deConfianza: true,
    ayuda: "Ábrelo en otro móvil u ordenador y allí eliges qué hace: tocar pistas, altavoz, pantalla de Imagen, componer, reserva o grabar." };
  const PAPELES_DE_APARATO = [
    { clave: "seguidor", icono: "🔊", nombre: "Suma pistas", detalle: "Batería, bajo… a la vez que este",
      enlace: (sala) => enlaceDeSeguidor(sala).replace(/&g=[^&]*$/, ""), deConfianza: true,
      ayuda: "Otro aparato toca las pistas que elija a la vez que este. Un móvil suma armonía y melodía sin quitarle nada; un ordenador se queda batería y bajo (se cambia en su panel)." },
    { clave: "altavoz", icono: "🎧", nombre: "Altavoz envolvente", detalle: "En otro rincón de la sala",
      enlace: enlaceDeAltavoz, deConfianza: true,
      ayuda: "Ponlo en otro rincón de la sala (detrás, a un lado): los pads giran y los ecos de la melodía rebotan hasta él." },
    { clave: "imagen", icono: "🎬", nombre: "Ravero Imagen", detalle: "Vídeo al compás en otra pantalla",
      enlace: enlaceDeImagen, deConfianza: false,
      ayuda: "Late con la música en el proyector, otra pantalla o un móvil; en su panel se elige qué pantalla es, de izquierda a derecha. Solo mira: este QR se puede enseñar." },
    { clave: "companero", icono: "🎼", nombre: "Otro Ravero compone", detalle: "Su estilo, con tu tempo y tus acordes",
      enlace: enlaceDeCompanero, deConfianza: false,
      ayuda: "Compone su música con el tempo, el compás, la tonalidad y los acordes de este. Si pide oírse «a distancia», lo apruebas en 🔗 Conectados." },
    { clave: "reserva", icono: "🛟", nombre: "Ordenador de reserva", detalle: "Sigue a este en silencio y suena si se cae",
      enlace: enlaceDeReserva, deConfianza: false,
      ayuda: "En otro ordenador conectado a los altavoces: sigue a este en silencio (estilo, tempo, tono) y, si este deja de responder, sigue sonando él." },
    { clave: "grabador", icono: "🎙", nombre: "Grabador de pistas", detalle: "Cada grupo en su archivo, alineados",
      enlace: enlaceDeGrabador, deConfianza: true,
      ayuda: "Graba en silencio batería, bajo, armonía y melodía, cada grupo en su archivo y alineados; empieza y para desde 🔗 Conectados." },
  ];

  /**
   * ESTE MÓVIL COMO APARATO (2026-10-10, pestaña «📲 Aparato» del mando): los mismos enlaces que da la
   * sección «Más aparatos», pedidos desde el propio móvil (`pide-aparatos`). Cada nivel recibe solo lo
   * que puede abrir: los que llevan la llave del ANFITRIÓN (altavoz, sumar pistas) no le llegan a un
   * invitado; la pantalla de Imagen va con la de invitados y le llega a todos. Se contesta solo a
   * quien pregunta (`para`): la lista nunca se reparte a toda la sala.
   * Los grupos son los del panel del seguidor (mando-seguidor.js, GRUPOS) y las posiciones, las de
   * mando-envolvente.js (su tabla, si está cargada).
   */
  const GRUPOS_QUE_SUMA_UN_MOVIL = [
    { clave: "bateria", nombre: "🥁 Batería" },
    { clave: "bajo", nombre: "🎸 Bajo" },
    { clave: "armonia", nombre: "🎹 Armonía y pads" },
    { clave: "melodia", nombre: "🎺 Melodía" },
  ];
  function aparatosPara(sala, nivel) {
    const aparatos = [];
    if (nivel !== "invitado") {
      // 🎉 INVITAR A TOCAR (24-12, el usuario: «¿cómo comparto el enlace desde un móvil, en la radio?»). El QR de
      // invitados solo estaba en el panel del ordenador; con la radio en el móvil no había forma de sumar a nadie.
      // El enlace es el de invitados (lo que pueden hacer lo decide el máster) y el QR va ya resuelto en cuadros:
      // el mando no lleva con qué dibujar uno. Va ANTES del corte de la vía directa: la radio del móvil abre su
      // mando por ella, y es justo donde hace falta (publicado sin esto, en la radio no salía).
      const enlaceDeInvitados = enlaceDelMando(sala, true);
      aparatos.push({
        id: "invitar",
        titulo: "🎉 Invitar a tocar",
        descripcion: "Otro móvil entra a tocar su instrumento sobre lo que suena aquí. Enséñale el QR o mándale el enlace.",
        url: enlaceDeInvitados,
        qr: window.MandoQr.cuadros(enlaceDeInvitados),
      });
    }
    if (porLaDirecta) return { aparatos, soloEnEsteOrdenador: false }; // pantallas y altavoces entran por el relé
    const sinGrupos = enlaceDeSeguidor(sala).replace(/&g=[^&]*$/, "");
    const posiciones = ((window.NotasCompartidas && window.NotasCompartidas.envolvente && window.NotasCompartidas.envolvente.POSICIONES) || [])
      .map((posicion) => ({ clave: posicion.clave, nombre: posicion.nombre }));
    if (nivel !== "invitado") {
      aparatos.push({
        id: "altavoz",
        titulo: "🔊 Altavoz envolvente",
        descripcion: "Un altavoz más en otro sitio de la sala: la armonía gira entre los altavoces. Di dónde lo vas a dejar.",
        url: sinGrupos + "&m=envolvente",
        posiciones,
      });
      aparatos.push({
        id: "suma",
        titulo: "🎹 Sumar pistas",
        descripcion: "Este móvil toca también los grupos que elijas, a la vez que el ordenador y sin quitarle nada.",
        url: sinGrupos + "&suma=1",
        grupos: GRUPOS_QUE_SUMA_UN_MOVIL,
        gruposPorDefecto: ["armonia", "melodia"],
      });
    }
    aparatos.push({
      id: "imagen",
      titulo: "🎬 Pantalla de Imagen",
      descripcion: "Vídeo y luz al compás en la pantalla de este móvil (o en la tele, si lo conectas).",
      url: enlaceDeImagen(sala),
    });
    // Ravero abierto como archivo o en el propio ordenador: el móvil no llega a esa dirección.
    const soloEnEsteOrdenador = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname) || location.protocol === "file:";
    return { aparatos, soloEnEsteOrdenador };
  }

  /** Pinta el QR del anfitrión, el de los invitados o el de la descarga de la app, con sus textos. */
  function pintarQrDelPanel(panel) {
    if (!panel.sala) return;
    panel.directa.textContent = porLaDirecta ? "☁️ Volver a la nube" : "⚡ Vía directa";
    // Con ?relenube= o el relé de casa no hay nada que elegir; y los aparatos aún solo saben entrar por el relé.
    panel.directa.style.display = ipDeCasa || new URLSearchParams(location.search).get("relenube") ? "none" : "";
    panel.seccionDeAparatos.style.display = porLaDirecta ? "none" : "";
    panel.enlace.textContent = "o abre el enlace en el móvil";
    panel.app.style.display = descargaDeLaApp() ? "" : "none";
    panel.app.textContent = panel.laApp ? "← Mi mando" : "📲 App Android";
    panel.invitados.style.display = panel.laApp ? "none" : "";
    if (panel.laApp) {
      pintarQr(panel.qr, descargaDeLaApp());
      panel.enlace.href = descargaDeLaApp();
      panel.titulo.textContent = "La app para Android";
      panel.ayuda.textContent = "Escanéalo para descargar la app del mando. Es opcional: el mando funciona igual desde el navegador, sin instalar nada.";
      return;
    }
    // EL MÓVIL COMO UN RAVERO MÁS (06-10): un clic aquí en un enlace lo abre AQUÍ; en QR, el móvil lo
    // abre con la cámara. La radio no se monta con ?seguir= (render-ahead-probe.js).
    const papel = [OTRO_APARATO, ...PAPELES_DE_APARATO].find((uno) => uno.clave === panel.qrDe);
    if (papel) {
      const enlaceDelPapel = papel.enlace(panel.sala);
      pintarQr(panel.qr, enlaceDelPapel);
      panel.enlace.href = enlaceDelPapel;
      panel.enlace.textContent = "o abre el enlace en el otro aparato";
      panel.titulo.textContent = papel.icono + " " + papel.nombre;
      panel.ayuda.textContent = papel.ayuda + (papel.deConfianza ? " Lleva tu llave: no lo enseñes al público." : "")
        + (papel.clave === "imagen" ? "" : " Allí, pulsa «Activar el sonido».");
      panel.invitados.textContent = "← Mi mando";
      return;
    }
    const enlace = enlaceDelMando(panel.sala, panel.paraInvitados);
    pintarQr(panel.qr, enlace);
    panel.enlace.href = enlace;
    panel.titulo.textContent = panel.paraInvitados ? "Invitados: a tocar" : "Mando del móvil";
    panel.ayuda.textContent = panel.paraInvitados
      ? "Cada invitado escanea este QR y toca con su móvil. Lo que puede hacer lo decide el 👑 máster desde el suyo."
      : "Escanéalo con la cámara del móvil. No hay que instalar nada. El primero que entra es el 👑 máster.";
    panel.invitados.textContent = panel.paraInvitados ? "← Mi mando" : "👥 QR para invitados";
  }

  function pedirSalaAlPuente(detalle) {
    document.dispatchEvent(new CustomEvent(EVENTO_SALA, { detail: detalle }));
  }

  function montarBotonNube() {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.id = "mandoBotonNube";
    boton.textContent = "📱 Mando";
    boton.title = "Dirige Ravero con el móvil";
    boton.style.cssText =
      "position:fixed;right:10px;bottom:10px;z-index:99998;background:rgba(20,20,26,.85);" +
      "color:#ddd;border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:5px 11px;" +
      "font:12px system-ui,sans-serif;cursor:pointer;opacity:.55;transition:opacity .15s";
    boton.addEventListener("mouseenter", () => {
      boton.style.opacity = "1";
    });
    boton.addEventListener("mouseleave", () => {
      boton.style.opacity = "0.55";
    });

    boton.addEventListener("click", () => alPulsarMando(false));
    document.body.append(boton);
    document.addEventListener("click", (evento) => {
      if (pulsoElBotonDeLaFachada(evento)) alPulsarMando(true);
    });
  }

  // Los dos botones (el flotante del Estudio y el de la cabecera de la fachada) abren el MISMO panel.
  // El panel se abre junto al botón que se pulsó: bajo la cabecera o junto a la esquina.
  let panel = null;
  function alPulsarMando(desdeLaFachada) {
    // Pulsar «Mando» ES un gesto: se aprovecha para despertar el audio, y así el móvil puede
    // tocar sin que nadie le dé antes al play (01-10, «a veces puedo… y otras no»).
    if (typeof window.warmupAudioFromUserGesture === "function") {
      try {
        window.warmupAudioFromUserGesture();
      } catch (e) {
        window.RedDeFallos?.avisar(e, "despertar el audio al abrir el mando");
      }
    }
    if (panel) colocarPanel(panel.caja, desdeLaFachada);
    if (!panel) {
      panel = crearPanelNube();
      colocarPanel(panel.caja, desdeLaFachada);
      document.body.append(panel.caja);
      encenderEnLaNube(false, panel);
      return;
    }
    if (panel.apagado) {
      mostrarPanel(panel.caja, true);
      encenderEnLaNube(false, panel);
      return;
    }
    mostrarPanel(panel.caja, !panelVisible(panel.caja));
    ponerControlesDePistas(panel); // la primera vez el mando aún se estaba encendiendo
  }

  // Se enseña y se oculta con `display`, no con `hidden`: el panel lleva `display:flex` en su
  // estilo y eso gana al atributo `hidden` (29-09: el QR no se podía ocultar).
  function mostrarPanel(caja, visible) {
    caja.style.display = visible ? "flex" : "none";
  }
  function panelVisible(caja) {
    return caja.style.display !== "none";
  }

  function colocarPanel(caja, desdeLaFachada) {
    caja.style.top = desdeLaFachada ? "64px" : "auto";
    caja.style.bottom = desdeLaFachada ? "auto" : "48px";
    caja.style.right = desdeLaFachada ? "24px" : "10px";
  }

  /** Un botón del panel con su clase (el estilo vive en ESTILOS_DEL_PANEL); sin texto, lo pone quien lo pinta. */
  function crearBotonDelPanel(id, texto, titulo, clase) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.id = id;
    boton.className = clase;
    if (texto) boton.textContent = texto;
    if (titulo) boton.title = titulo;
    return boton;
  }

  /**
   * Una fila de «Más aparatos»: icono, nombre y una línea de para qué sirve. Es un botón: pone su QR y
   * su enlace en la tarjeta de arriba (PAPELES_DE_APARATO); el detalle largo sale allí.
   */
  function crearAparato(papel) {
    const aparato = document.createElement("button");
    aparato.type = "button";
    aparato.className = "mp-aparato";
    aparato.setAttribute("data-papel", papel.clave);
    aparato.setAttribute("aria-pressed", "false");
    const simbolo = document.createElement("span");
    simbolo.className = "mp-aparato-icono";
    simbolo.textContent = papel.icono;
    const titular = document.createElement("b");
    titular.textContent = papel.nombre;
    const explicacion = document.createElement("small");
    explicacion.textContent = papel.detalle;
    aparato.append(simbolo, titular, explicacion);
    return aparato;
  }

  // LA VUELTA DEL PANEL (2026-10-08, «la modal de mando hay que darle una buena vuelta»): era una
  // columna de 320 px con letra del sistema, gris sobre gris, cuatro botones iguales, dos QR más y
  // seis frases subrayadas una tras otra, y el estado en negrita suelta. Ahora: cabecera con el
  // estado como semáforo, la tarjeta del QR, dos acciones, lo raro (nuevo código, apagar) discreto,
  // y los aparatos en una sección plegable. Los bloques de otros módulos (sala, sesión, grabaciones,
  // conectados) traen su estilo en línea: aquí solo se les iguala la letra y las rayas.
  const ESTILOS_DEL_PANEL = `
    #mandoPanelNube{--mp-panel:#0c252e;--mp-linea:rgba(154,255,228,.14);--mp-linea-fuerte:rgba(154,255,228,.32);
      --mp-texto:#e9fff7;--mp-tenue:#9db8b2;--mp-menta:#5dffc9;--mp-ambar:#ffc46b;
      position:fixed;z-index:99999;width:min(360px,calc(100vw - 24px));max-height:calc(100vh - 80px);
      overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;box-sizing:border-box;
      display:flex;flex-direction:column;gap:12px;padding:16px;border-radius:18px;
      background:rgba(5,20,26,.97);border:1px solid var(--mp-linea-fuerte);box-shadow:0 18px 50px rgba(0,0,0,.55);
      color:var(--mp-texto);font:13px/1.45 'Space Grotesk',system-ui,sans-serif;text-align:left}
    #mandoPanelNube *{box-sizing:border-box}
    #mandoPanelNube .mp-cabeza{display:flex;flex-direction:column;gap:4px;padding-right:34px}
    #mandoPanelNube .mp-titulo{font-family:'Syne',sans-serif;font-weight:800;font-size:18px;line-height:1.15}
    #mandoEstadoNube{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:600;color:var(--mp-ambar)}
    #mandoEstadoNube::before{content:'';flex:none;width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}
    #mandoEstadoNube[data-conectado="si"]{color:var(--mp-menta)}
    #mandoEstadoNube[data-conectado="apagado"]{color:var(--mp-tenue)}
    #mandoEstadoNube:empty{display:none}
    @keyframes mp-latido{50%{opacity:.35}}
    @media (prefers-reduced-motion:no-preference){#mandoEstadoNube[data-conectado="no"]::before{animation:mp-latido 1.6s ease-in-out infinite}}
    #mandoCerrarPanel{position:absolute;top:12px;right:12px;width:30px;height:30px;border-radius:50%;
      border:1px solid var(--mp-linea);background:transparent;color:var(--mp-tenue);font:14px/1 system-ui,sans-serif;cursor:pointer}
    #mandoCerrarPanel:hover{color:var(--mp-texto);border-color:var(--mp-linea-fuerte)}
    #mandoPanelNube .mp-tarjeta{display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px;
      border-radius:14px;background:var(--mp-panel);border:1px solid var(--mp-linea);text-align:center}
    #mandoQr{width:184px;height:184px;background:#fff;border-radius:12px;padding:8px;display:flex;align-items:center;justify-content:center;color:#333}
    #mandoQr svg{width:100%;height:100%}
    #mandoPanelNube .mp-ayuda{color:var(--mp-tenue);font-size:12.5px}
    #mandoEnlaceNube{color:var(--mp-menta);font-size:12px;text-decoration:none;border-bottom:1px dashed var(--mp-linea-fuerte)}
    #mandoPanelNube .mp-fila{display:flex;gap:8px;flex-wrap:wrap}
    #mandoPanelNube .mp-boton{flex:1 1 0;min-width:0;padding:9px 12px;border-radius:999px;border:1px solid var(--mp-linea-fuerte);
      background:var(--mp-panel);color:var(--mp-texto);font:600 12.5px/1.2 'Space Grotesk',system-ui,sans-serif;cursor:pointer;white-space:nowrap}
    #mandoPanelNube .mp-boton:hover{border-color:var(--mp-menta);color:var(--mp-menta)}
    #mandoPanelNube .mp-discretos{display:flex;justify-content:center;gap:18px;margin-top:-4px}
    #mandoPanelNube .mp-discreto{background:none;border:0;padding:2px 0;color:var(--mp-tenue);font:12px 'Space Grotesk',system-ui,sans-serif;
      cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}
    #mandoPanelNube .mp-discreto:hover{color:var(--mp-texto)}
    #mandoPanelNube .mp-aparatos{display:flex;flex-direction:column;gap:2px}
    #mandoPanelNube .mp-aparato{display:grid;grid-template-columns:28px 1fr;column-gap:10px;align-items:center;width:100%;
      padding:7px 10px;border-radius:12px;border:1px solid transparent;background:none;color:var(--mp-texto);
      text-align:left;font:inherit;cursor:pointer}
    #mandoPanelNube .mp-aparato:hover{background:var(--mp-panel);border-color:var(--mp-linea)}
    #mandoPanelNube .mp-aparato[aria-pressed="true"]{background:var(--mp-panel);border-color:var(--mp-menta)}
    #mandoPanelNube .mp-aparato-icono{grid-row:span 2;font-size:18px;text-align:center}
    #mandoPanelNube .mp-aparato b{font-weight:600;font-size:13px}
    #mandoPanelNube .mp-aparato small{color:var(--mp-tenue);font-size:11.5px}
    #mandoPanelNube .mp-aparato-principal{border-color:var(--mp-linea-fuerte);background:var(--mp-panel)}
    #mandoPanelNube .mp-atajos{border-top:0;padding-top:2px}
    #mandoPanelNube .mp-atajos>summary{font-weight:500;font-size:12px;color:var(--mp-tenue);padding:4px 10px}
    #mandoPanelNube .mp-enlaces{display:flex;gap:12px;align-items:baseline;flex-wrap:wrap;justify-content:center}
    #mandoCopiarEnlace{background:none;border:0;padding:0;color:var(--mp-tenue);font:12px 'Space Grotesk',system-ui,sans-serif;cursor:pointer}
    #mandoCopiarEnlace:hover{color:var(--mp-texto)}
    #mandoPanelNube details{border-top:1px solid var(--mp-linea);padding-top:8px}
    #mandoPanelNube summary{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;
      font-weight:700;font-size:13px;padding:2px 0}
    #mandoPanelNube summary::-webkit-details-marker{display:none}
    #mandoPanelNube summary::after{content:'';flex:none;width:7px;height:7px;margin-right:4px;border:solid var(--mp-tenue);
      border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .2s}
    #mandoPanelNube details:not([open])>summary::after{transform:rotate(-45deg)}
    #mandoPanelNube details>:not(summary){margin-top:6px}
    #mandoPanelNube button,#mandoPanelNube input,#mandoPanelNube select{font-family:'Space Grotesk',system-ui,sans-serif!important}
    #mandoConectados{border-top-color:var(--mp-linea)!important}
    /* POR DENTRO DE LAS SECCIONES (sala, sesión, captura, grabaciones). Cada módulo pinta sus controles
       con estilo en línea —botón cuadrado gris, letra del sistema—; se visten desde aquí, con
       !important porque el estilo en línea gana, y sin tocar su lógica. Los párrafos que explican
       llevan «opacity» en su estilo: por eso se reconocen con [style*="opacity"]. */
    #mandoPanelNube details>div{font:12.5px/1.45 'Space Grotesk',system-ui,sans-serif!important;gap:8px!important}
    #mandoPanelNube details [style*="opacity"]{opacity:1!important;color:var(--mp-tenue)}
    #mandoPanelNube details button:not(.mp-aparato){background:var(--mp-panel)!important;color:var(--mp-texto)!important;
      border:1px solid var(--mp-linea-fuerte)!important;border-radius:999px!important;padding:7px 13px!important;
      font:600 12px/1.2 'Space Grotesk',system-ui,sans-serif!important;cursor:pointer}
    #mandoPanelNube details button:not(.mp-aparato):hover{border-color:var(--mp-menta)!important;color:var(--mp-menta)!important}
    #mandoPanelNube details button:disabled{opacity:.45;cursor:default}
    /* El pánico tiene que seguir pareciendo lo que es, pero legible: rojo de contorno, lleno al pasar.
       El navegador reescribe su #7a1f3d como rgb(122, 31, 61) en el atributo: se buscan las dos. */
    #mandoPanelNube details button[style*="7a1f3d"],#mandoPanelNube details button[style*="122, 31, 61"]{width:100%;background:rgba(255,95,120,.12)!important;color:#ffb3c0!important;
      border-color:rgba(255,120,140,.6)!important}
    #mandoPanelNube details button[style*="7a1f3d"]:hover,#mandoPanelNube details button[style*="122, 31, 61"]:hover{background:#c23a5c!important;color:#fff!important;border-color:#c23a5c!important}
    #mandoPanelNube details select{appearance:none;width:100%;max-width:none!important;color:var(--mp-texto)!important;
      border:1px solid var(--mp-linea-fuerte)!important;border-radius:12px!important;padding:8px 34px 8px 12px!important;
      font:12.5px 'Space Grotesk',system-ui,sans-serif!important;
      background:var(--mp-panel) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%239db8b2' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 12px center!important}
  `;
  function asegurarEstilosDelPanel() {
    if (document.getElementById("mandoPanelEstilos")) return;
    const hoja = document.createElement("style");
    hoja.id = "mandoPanelEstilos";
    hoja.textContent = ESTILOS_DEL_PANEL;
    document.head.append(hoja);
  }

  function crearPanelNube() {
    asegurarEstilosDelPanel();
    const caja = document.createElement("div");
    caja.id = "mandoPanelNube";
    caja.className = "sm-flota-encima"; // la fachada oculta todo lo demás; esto no

    const cabeza = document.createElement("div");
    cabeza.className = "mp-cabeza";
    const titulo = document.createElement("strong");
    titulo.className = "mp-titulo";
    titulo.textContent = "Mando del móvil";
    const estado = document.createElement("div");
    estado.id = "mandoEstadoNube";
    estado.setAttribute("role", "status");
    cabeza.append(titulo, estado);

    // ✕: oculta el panel SIN apagar el mando (el móvil sigue conectado); «📱 Mando» lo vuelve a abrir.
    const cerrar = crearBotonDelPanel("mandoCerrarPanel", "✕", "Ocultar el panel (el móvil sigue conectado)", "");
    cerrar.setAttribute("aria-label", "Ocultar el panel");
    cerrar.addEventListener("click", () => mostrarPanel(caja, false));

    const tarjeta = document.createElement("div");
    tarjeta.className = "mp-tarjeta";
    const qr = document.createElement("div");
    qr.id = "mandoQr";
    qr.textContent = "…";
    const ayuda = document.createElement("div");
    ayuda.className = "mp-ayuda";
    ayuda.textContent = "Escanéalo con la cámara del móvil. No hay que instalar nada.";
    const enlace = document.createElement("a");
    enlace.id = "mandoEnlaceNube";
    enlace.target = "_blank";
    enlace.rel = "noopener";
    enlace.textContent = "o abre el enlace en el móvil";
    // Copiar: para pegarlo en el otro ordenador (un clic en el enlace lo abriría AQUÍ).
    const copiar = crearBotonDelPanel("mandoCopiarEnlace", "📋 Copiar", "Copia el enlace del QR para pegarlo en otro aparato", "");
    copiar.addEventListener("click", () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(enlace.href).then(() => {
        copiar.textContent = "✓ Copiado";
        setTimeout(() => { copiar.textContent = "📋 Copiar"; }, 1500);
      }, (error) => window.RedDeFallos?.avisar(error, "copiar el enlace del mando"));
    });
    const enlaces = document.createElement("div");
    enlaces.className = "mp-enlaces";
    enlaces.append(enlace, copiar);
    tarjeta.append(qr, ayuda, enlaces);

    // Las dos acciones que se usan; el texto de invitados y app lo pone pintarQrDelPanel (cambia con el QR).
    const filaBotones = document.createElement("div");
    filaBotones.className = "mp-fila";
    const invitados = crearBotonDelPanel("mandoInvitados", "", "Otro QR para que más gente toque a la vez, cada uno con su móvil", "mp-boton");
    const app = crearBotonDelPanel("mandoApp", "", "Otro QR, con el enlace para descargar la app de Android del mando", "mp-boton");
    filaBotones.append(invitados, app);
    // Las dos que casi nunca se quieren y no deben estar a mano de un dedo despistado.
    const filaDiscreta = document.createElement("div");
    filaDiscreta.className = "mp-discretos";
    const nuevoCodigo = crearBotonDelPanel("mandoNuevoCodigo", "Nuevo código", "Desempareja el móvil actual y crea otro QR", "mp-discreto");
    const apagar = crearBotonDelPanel("mandoApagar", "Apagar el mando", "", "mp-discreto");
    const directa = crearBotonDelPanel("mandoViaDirecta", "", "Sin pasar por la nube: menos retardo, y funciona aunque el operador la corte (los días de fútbol). Hay que volver a escanear el QR", "mp-discreto");
    if (window.MandoDirecto) filaDiscreta.append(directa);
    filaDiscreta.append(nuevoCodigo, apagar);

    const aparatos = document.createElement("div");
    aparatos.className = "mp-aparatos";
    const filaOtroAparato = crearAparato(OTRO_APARATO);
    filaOtroAparato.className += " mp-aparato-principal";
    const atajos = document.createElement("details");
    atajos.className = "mp-atajos";
    const tituloAtajos = document.createElement("summary");
    tituloAtajos.textContent = "o elige tú el papel desde aquí";
    const filasDePapel = PAPELES_DE_APARATO.map(crearAparato);
    atajos.append(tituloAtajos, ...filasDePapel);
    aparatos.append(filaOtroAparato, atajos);
    const filasDeAparato = [filaOtroAparato, ...filasDePapel];

    const seccionDeAparatos = seccion("aparatos", "📡 Más aparatos", aparatos);
    caja.append(cerrar, cabeza, tarjeta, filaBotones, filaDiscreta, seccionDeAparatos);

    const panel = { caja, qr, enlace, estado, titulo, ayuda, invitados, app, directa, seccionDeAparatos, sala: null, paraInvitados: false, laApp: false, qrDe: null, apagado: false };
    const marcarPapel = () => {
      for (const fila of filasDeAparato) fila.setAttribute("aria-pressed", String(panel.qrDe === fila.getAttribute("data-papel")));
    };
    for (const fila of filasDeAparato) {
      fila.addEventListener("click", () => {
        const papel = fila.getAttribute("data-papel");
        panel.qrDe = panel.qrDe === papel ? null : papel;
        panel.laApp = false;
        panel.paraInvitados = false;
        pintarQrDelPanel(panel);
        marcarPapel();
        // El QR que cambia está arriba y la fila, abajo: se sube a verlo.
        caja.scrollTop = 0;
      });
    }
    directa.addEventListener("click", () => {
      window.MandoDirecto.elegir(!porLaDirecta);
      panel.qrDe = null;
      marcarPapel();
      encenderEnLaNube(false, panel);
    });
    app.addEventListener("click", () => {
      panel.qrDe = null;
      panel.laApp = !panel.laApp;
      pintarQrDelPanel(panel);
      marcarPapel();
    });
    app.style.display = "none"; // hasta saber si hay APK
    buscarLaApp(panel);
    invitados.textContent = "👥 QR para invitados";
    invitados.addEventListener("click", () => {
      // Desde un QR del móvil, «← Mi mando» vuelve al del mando sin pasar al de invitados.
      if (panel.qrDe) {
        panel.qrDe = null;
        pintarQrDelPanel(panel);
        marcarPapel();
        return;
      }
      panel.paraInvitados = !panel.paraInvitados;
      pintarQrDelPanel(panel);
    });
    nuevoCodigo.addEventListener("click", () => encenderEnLaNube(true, panel));
    apagar.addEventListener("click", () => {
      pedirSalaAlPuente({ url: null });
      estado.textContent = "Mando apagado";
      estado.setAttribute("data-conectado", "apagado");
      mostrarPanel(caja, false);
      panel.apagado = true;
    });
    return panel;
  }

  /** El QR lo pinta mando-qr.js (24-12), que carga vendor/qrcode-generator.js al abrir el panel y no antes. */
  const pintarQr = (contenedor, texto) => window.MandoQr.pintar(contenedor, texto);

  /** Pulsar «Mando» (o «Nuevo código»): elige la sala, enseña su QR y le pide al puente que entre. */
  /** Quién está y la corona (mando-permisos.js), y las grabaciones (mando-pistas.js). Una vez por panel. */
  // Cada bloque del panel, plegable con su título (02-10, «no me caben, se desbordan»): quién está
  // y la corona, grabar la sesión, grabar del ordenador y las grabaciones. Se recuerda cuáles se
  // dejaron abiertos; la primera vez, solo «En la sala».
  const CLAVE_DE_LAS_SECCIONES = "ravero.mando.seccionesAbiertas";
  function seccionesAbiertas() {
    try {
      const guardadas = JSON.parse(localStorage.getItem(CLAVE_DE_LAS_SECCIONES) || "null");
      return Array.isArray(guardadas) ? guardadas : ["sala"];
    } catch (e) {
      return ["sala"];
    }
  }
  function seccion(clave, titulo, contenido) {
    const plegable = document.createElement("details");
    plegable.open = seccionesAbiertas().indexOf(clave) >= 0;
    const resumen = document.createElement("summary");
    resumen.textContent = titulo;
    // Dentro de la sección el bloque ya no lleva su propia raya de arriba.
    contenido.style.borderTop = "0";
    contenido.style.marginTop = "0";
    plegable.append(resumen, contenido);
    plegable.addEventListener("toggle", () => {
      const abiertas = seccionesAbiertas().filter((otra) => otra !== clave);
      if (plegable.open) abiertas.push(clave);
      try {
        localStorage.setItem(CLAVE_DE_LAS_SECCIONES, JSON.stringify(abiertas));
      } catch (e) {
        window.RedDeFallos?.avisar(e, "recordar las secciones del panel del mando"); // sin almacenamiento: vale para esta vez
      }
    });
    return plegable;
  }

  /** Quién está y la corona (mando-permisos.js), la sesión, grabar del ordenador y las grabaciones. Una vez por panel. */
  function ponerControlesDePistas(panel) {
    const mando = window.MandoMovil || {};
    const bloques = [
      ["controlesDeFiesta", "fiesta", "🎉 Fiesta", mando.fiesta],
      ["controlesDePermisos", "sala", "👑 En la sala", mando.permisos],
      ["controlesDeSesion", "sesion", "🎙 Grabar la sesión", mando.sesion],
      ["controlesDeCaptura", "captura", "💻 Grabar del ordenador", mando.captura],
      ["controlesDePistas", "pistas", "📼 Grabaciones del mando", mando.pistas],
    ];
    for (const [donde, clave, titulo, pieza] of bloques) {
      if (!pieza || panel[donde]) continue;
      panel[donde] = seccion(clave, titulo, pieza.controles());
      panel.caja.append(panel[donde]);
    }
  }

  function encenderEnLaNube(forzarSalaNueva, panel, paraEstaPagina) {
    panel.apagado = false;
    const busqueda = paraEstaPagina ? prepararPorDentro() || averiguarReleDeCasa() : averiguarReleDeCasa();
    if (!busqueda) { encenderConElRele(forzarSalaNueva, panel); return; }
    panel.estado.textContent = "Buscando el relé…";
    busqueda.then(() => { if (!panel.apagado) encenderConElRele(forzarSalaNueva, panel); });
  }

  const AVISO_SALA_REHECHA = "La sala anterior ya no era de este Ravero: hay código nuevo, vuelve a escanear el QR";
  function encenderConElRele(forzarSalaNueva, panel) {
    ponerControlesDePistas(panel);
    if (!releNube()) {
      panel.qr.textContent = "—";
      panel.estado.textContent = "El mando en la nube aún no está disponible";
      return;
    }
    const sala = salaDeEsteNavegador(forzarSalaNueva);
    panel.sala = sala;
    releConLlavesAparte = false; // hasta que la presencia de este relé diga que las entiende
    darElEnlace(sala);
    pintarQrDelPanel(panel);
    panel.estado.textContent = ipDeCasa ? "Conectando al relé de casa (" + ipDeCasa + ")…" : porLaDirecta ? "Abriendo la vía directa…" : "Conectando…";
    panel.estado.setAttribute("data-conectado", "no");

    let vias = { directos: 0, porElHosting: 0, dentro: 0 };
    let mandosAhora = 0;
    panel.cuantosMandos = () => mandosAhora;
    const contarMandos = () => {
      let texto = mandosAhora === 0 ? "Esperando al móvil…" : mandosAhora === 1 ? "✓ Móvil conectado" : "✓ " + mandosAhora + " móviles conectados";
      if (porLaDirecta && vias.dentro) texto += mandosAhora === 1 ? " · en este mismo aparato" : " · 1 en este mismo aparato";
      else if (porLaDirecta) texto += mandosAhora === 0 ? " · vía directa ⚡" : vias.porElHosting === 0 ? " · directo ⚡" : vias.directos === 0 ? " · por internet" : " · " + vias.directos + (vias.directos === 1 ? " directo ⚡, " : " directos ⚡, ") + vias.porElHosting + " por internet";
      panel.estado.textContent = texto;
    };
    pedirSalaAlPuente({
      url: porLaDirecta ? "directa:" + sala.sala : releNube() + "/sala/" + sala.sala,
      abrirSocket: porLaDirecta ? () => window.MandoDirecto.abrirSocket(sala, (nuevas) => { vias = nuevas; if (!panel.apagado && mandosAhora > 0) contarMandos(); }) : null,
      token: sala.token,
      tokenInvitados: sala.tokenInvitados,
      tokenRavero: sala.tokenRavero,
      tokenAparatos: sala.tokenAparatos,
      avisar: (texto) => {
        if (!panel.apagado) panel.estado.textContent = texto;
      },
      // LA SALA YA NO ES NUESTRA (2026-11-03): el relé rechaza a este Ravero (4001) —una sala de antes que otro
      // reclamó con la llave de ayudantes, o unas llaves guardadas que ya no casan—. Antes el panel se quedaba en
      // «vuelve a emparejar» sin sala; ahora se crea una nueva y se repinta el QR. Una vez por minuto como mucho:
      // si la nueva también fallase, no se gira en bucle. Solo con el motivo «token», que es el que da el relé
      // de la nube a un Ravero con la llave que no es: un 4001 sin motivo no es de ese relé.
      rechazado: (motivo) => {
        if (motivo !== "token" || panel.apagado || Date.now() - (panel.salaRehechaEn || 0) < 60000) return;
        panel.salaRehechaEn = Date.now();
        setTimeout(() => {
          if (panel.apagado) return;
          encenderConElRele(true, panel);
          panel.salaRehecha = true;
          panel.estado.textContent = AVISO_SALA_REHECHA;
        }, 0);
      },
      presencia: (mandos, aviso) => {
        if (aviso && aviso.llavesAparte === true && !releConLlavesAparte) {
          releConLlavesAparte = true;
          pintarQrDelPanel(panel); // si se ve el QR de Imagen, compañero o reserva, ya con la llave de aparatos
        }
        if (mandos > 0) panel.salaRehecha = false;
        if (panel.salaRehecha) { panel.estado.textContent = AVISO_SALA_REHECHA; return; } // que no lo tape «Esperando al móvil…»
        panel.estado.setAttribute("data-conectado", mandos > 0 ? "si" : "no");
        mandosAhora = mandos;
        contarMandos();
      },
    });
    // ECHAR A UN INVITADO (01-10, mando-permisos.js): su llave cambia; se guarda, el QR de invitados
    // se repinta con la nueva, y la sala la apunta. Los invitados que siguen dentro no se caen.
    if (window.MandoMovil) {
      // Para compartir sesiones (mando-sesion.js → src/sesiones.js del relé): a qué relé y con qué llave.
      // Con la llave de Ravero si el relé la entiende (2026-11-03): la normal la tienen los ayudantes.
      window.MandoMovil.salaEnLaNube = () => porLaDirecta ? null : ({ base: releNube().replace(/^ws(s?):/, "http$1:"), sala: sala.sala, token: releConLlavesAparte ? sala.tokenRavero : sala.token });
      // Para la pantalla del público (mando-publico.js): el QR de invitados, también en el proyector.
      window.MandoMovil.enlaceDeInvitados = () => enlaceDelMando(sala, true);
      // La pestaña «📲 Aparato» del mando pide sus enlaces; se le contesta solo a ese móvil.
      if (window.MandoMovil.extensiones) {
        window.MandoMovil.extensiones["pide-aparatos"] = {
          recibir: (dato) => {
            const origen = dato && dato.origen;
            if (!origen || typeof origen.id !== "string" || typeof window.MandoMovil.enviar !== "function") return;
            // Con el QR de «Invitar a tocar» ya calculable: en la radio del móvil el panel no se ha abierto nunca.
            window.MandoQr.conElQr(() => window.MandoMovil.enviar(Object.assign({ v: 1, tipo: "aparatos", para: origen.id }, aparatosPara(sala, origen.nivel))));
          },
          soltar: () => {},
        };
      }
      window.MandoMovil.nuevaLlaveDeInvitados = () => {
        sala.tokenInvitados = claveNueva();
        try {
          localStorage.setItem(CLAVE_SALA_GUARDADA, JSON.stringify(sala));
        } catch (error) {
          window.RedDeFallos?.avisar(error, "recordar la llave nueva de invitados");
        }
        if (window.MandoMovil.cambiarLlaveDeInvitados) window.MandoMovil.cambiarLlaveDeInvitados(sala.tokenInvitados);
        pintarQrDelPanel(panel);
        return sala.tokenInvitados;
      };
    }
    ponerControlesDePistas(panel); // el primer encendido publica la corona y las pistas justo ahora: ya se pueden poner
  }

  // Sin relé en la nube configurado (aún no desplegado), no hay botón: ni el de la cabecera ni
  // el flotante. Ravero se puede publicar así y el botón aparece el día que se rellene la
  // dirección (o con ?relenube= para probar).
  if (!releNube()) return;
  marcarMandoDisponible();

  // «📱 Ábrelo y conecta tu móvil» de la landing (12-11) llega con ?conectar=movil: el QR sale solo,
  // sin buscar el botón. Sin un toque en ESTA página el navegador no deja sonar nada, así que el panel
  // lo pide con un botón grande; el primer toque en cualquier sitio también vale.
  function abrirSiLoPideLaUrl() {
    const parametros = new URLSearchParams(location.search);
    if (parametros.get("conectar") !== "movil") return;
    // Fuera de la URL: recargar o compartir el enlace no debe volver a abrir el panel.
    parametros.delete("conectar");
    const consulta = parametros.toString();
    try {
      history.replaceState(history.state, "", location.pathname + (consulta ? "?" + consulta : "") + location.hash);
    } catch (error) {
      window.RedDeFallos?.avisar(error, "limpiar ?conectar de la dirección");
    }
    alPulsarMando(true);
    const botonDelSonido = document.createElement("button");
    botonDelSonido.type = "button";
    botonDelSonido.id = "mandoDespertarSonido";
    botonDelSonido.textContent = "🔊 Toca aquí para que suene";
    botonDelSonido.style.cssText =
      "width:100%;margin-bottom:8px;padding:10px;border:0;border-radius:8px;background:#2f81f7;" +
      "color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer";
    panel.qr.before(botonDelSonido);
    const despertarElSonido = () => {
      document.removeEventListener("click", despertarElSonido, true);
      botonDelSonido.remove();
      if (typeof window.warmupAudioFromUserGesture !== "function") return;
      try {
        window.warmupAudioFromUserGesture();
      } catch (error) {
        window.RedDeFallos?.avisar(error, "despertar el audio al llegar desde la landing");
      }
    };
    document.addEventListener("click", despertarElSonido, true);
  }

  /**
   * EL MANDO EN EL MISMO MÓVIL (13-11, el usuario: la radio y el mando «desde el mismo» móvil). Enciende la sala como
   * el botón «📱 Mando» pero sin enseñar el panel del QR, y da el enlace del mando para abrirlo AQUÍ (mando-en-la-radio.js
   * lo mete en la misma página: en otra pestaña el móvil congelaría la radio). Quien entra primero es el 👑 máster.
   * El enlace se da cuando se sabe por dónde se entra: con la nube cortada es otro.
   */
  let esperandoElEnlace = [];
  function conElEnlaceDeEsteMovil(hacer) {
    esperandoElEnlace.push(hacer);
    if (!panel) {
      panel = crearPanelNube();
      colocarPanel(panel.caja, false);
      mostrarPanel(panel.caja, false);
      document.body.append(panel.caja);
      encenderEnLaNube(false, panel, true);
    } else if (panel.apagado || (panel.sala && !porLaDirecta && !ipDeCasa && panel.cuantosMandos() === 0)) {
      encenderEnLaNube(false, panel, true); // con la nube puesta y nadie dentro, se cambia; con alguien, no se le echa
    } else if (panel.sala) {
      darElEnlace(panel.sala);
    }
  }
  function darElEnlace(sala) {
    for (const hacer of esperandoElEnlace.splice(0)) hacer(enlaceDelMando(sala, false));
  }
  // La pantalla de la fiesta (mando-fiesta.js) enseña el mismo QR de invitados, en grande.
  const enlaceDeInvitados = () => (panel && panel.sala && !panel.apagado ? enlaceDelMando(panel.sala, true) : null);
  window.MandoNube = { conElEnlaceDeEsteMovil, enlaceDeInvitados, pintarQr };

  function alTenerCuerpo() {
    montarBotonNube();
    abrirSiLoPideLaUrl();
  }

  // El botón necesita un DOM de verdad; en un entorno sin cuerpo (pruebas) espera a tenerlo.
  if (document.body) {
    alTenerCuerpo();
  } else if (typeof document.addEventListener === "function") {
    document.addEventListener("DOMContentLoaded", alTenerCuerpo);
  }
})();

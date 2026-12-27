/**
 * EL MANDO SIN CLOUDFLARE (2026-12-22, el usuario: «para que no se corte con el fútbol», sin contratar otro servidor).
 *
 * En los partidos los operadores cortan IPs de Cloudflare y el relé de la nube no abre. La VÍA DIRECTA no lo necesita:
 * la sala corre aquí mismo, en la página de Ravero (el mismo código que el relé, sala-en-ravero.js), y cada móvil se
 * conecta con este ordenador —unos milisegundos en la misma wifi— o, si su red no deja, sigue por el PHP del hosting.
 * El código vive en mando-ravero/rele-nube/directa; `npm run deploy:preparar` lo deja en web-deploy/mando/.
 *
 * Aquí solo se decide CUÁNDO se usa y dónde está; mando-nube.js pinta el panel y el QR.
 *   · Sola: si al pulsar «📱 Mando» la nube no contesta y el hosting sí.
 *   · A mano: «⚡ Vía directa» en el panel. Sirve cuando el cortado es el móvil y no este ordenador, y para menos retardo.
 * La elección se recuerda unas horas: los móviles que ya entraron por ella vuelven solos si se recarga Ravero.
 */
(function () {
  "use strict";

  const CASA_DEL_MANDO = "https://raverostudio.app/mando/";
  // Como ?relenube=: un enlace no puede llevar la sala —y sus llaves— al servidor de otro.
  const CASA_ADMITIDA = /^(https:\/\/raverostudio\.app|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)\/mando\/$/;
  const CLAVE_DE_LA_ELECCION = "ravero.mando.viaDirectaHasta";
  const SE_RECUERDA_MS = 8 * 60 * 60 * 1000;
  const ESPERA_AL_HOSTING_MS = 4000;

  function casa() {
    const dada = new URLSearchParams(location.search).get("mandodirecto");
    if (dada && CASA_ADMITIDA.test(dada)) return dada;
    if (dada) console.warn("[mando] ?mandodirecto ignorado: dirección no admitida");
    return CASA_DEL_MANDO;
  }

  let versionDeLaSala = null; // la dice el hosting al contestar: sus .js se guardan un año en el navegador
  let elegida = false;

  function recordada() {
    try {
      return Number(localStorage.getItem(CLAVE_DE_LA_ELECCION)) > Date.now();
    } catch (error) {
      return false; // sin almacenamiento: se decide cada vez
    }
  }
  function elegir(directa) {
    elegida = directa;
    try {
      if (directa) localStorage.setItem(CLAVE_DE_LA_ELECCION, String(Date.now() + SE_RECUERDA_MS));
      else localStorage.removeItem(CLAVE_DE_LA_ELECCION);
    } catch (error) {
      window.RedDeFallos?.avisar(error, "recordar la vía directa del mando");
    }
  }

  function contestaElHosting() {
    const corte = new AbortController();
    const limite = setTimeout(() => corte.abort(), ESPERA_AL_HOSTING_MS);
    return fetch(casa() + "presenta.php", { method: "POST", body: '{"accion":"salud"}', headers: { "Content-Type": "text/plain" }, cache: "no-store", credentials: "omit", signal: corte.signal })
      .then((respuesta) => (respuesta.ok ? respuesta.json() : null))
      .then((datos) => {
        if (!datos || datos.bien !== true) return false;
        versionDeLaSala = String(datos.version || "");
        return true;
      })
      .catch(() => false)
      .finally(() => clearTimeout(limite));
  }

  /** Para el mando de esta misma página: con que el hosting conteste, la sala va aquí, esté como esté la nube. No se recuerda. */
  function prepararPorDentro() {
    return contestaElHosting().then((vivo) => (vivo ? cargarLaSala().then(() => true) : false));
  }

  /** ¿Se entra por la vía directa? `nubeViva` es la promesa de mando-nube.js; se pregunta a los dos a la vez. */
  function averiguar(nubeViva) {
    const hosting = contestaElHosting();
    if (elegida || recordada()) {
      return hosting.then((vivo) => {
        elegida = vivo;
        return vivo;
      });
    }
    return nubeViva.then((viva) => (viva ? false : hosting)).then((directa) => {
      if (directa) elegir(true);
      return directa;
    });
  }

  let cargando = null;
  function cargarLaSala() {
    if (window.SalaEnRavero) return Promise.resolve();
    if (!cargando) {
      cargando = new Promise((resolver, rechazar) => {
        const guion = document.createElement("script");
        guion.src = casa() + "sala-en-ravero.js?v=" + encodeURIComponent(versionDeLaSala || Date.now());
        guion.onload = resolver;
        guion.onerror = () => { cargando = null; rechazar(new Error("no se pudo cargar la sala del mando")); };
        document.head.append(guion);
      });
    }
    return cargando;
  }

  let socketDeLaSala = null;
  /** Lo que mando-puente.js usa en vez de un WebSocket. */
  function abrirSocket(sala, alCambiarLasVias) {
    // La llave con la que el hosting reconoce a este Ravero: la suya propia, que no sale en ningún QR.
    socketDeLaSala = window.SalaEnRavero.abrir({ presentador: casa() + "presenta.php", sala: sala.sala, llave: sala.tokenRavero, alCambiarLasVias });
    return socketDeLaSala;
  }

  /** El mando abierto en esta misma página (mando-en-la-radio.js) entra en la sala por un MessagePort, sin red. */
  function entrarPorDentro(puerto) {
    if (socketDeLaSala) socketDeLaSala.entrarPorDentro(puerto);
    else puerto.postMessage(["x", 1006, "sin sala"]);
  }

  window.MandoDirecto = { casa, elegir, averiguar, cargarLaSala, abrirSocket, prepararPorDentro, entrarPorDentro };
})();

/**
 * MANDO MÓVIL — el panel de la dirección del relé (Fase 5, 2026-09-27; separado del puente el 29-09)
 * ==================================================================================================
 * Con `?mando=` (relé del PC o túnel), un botoncito «mando» abajo a la derecha abre un panel para
 * pegar y recordar la dirección del relé o del túnel. Vivía dentro de mando-puente.js; salió de
 * ahí cuando el puente llegó a su tope de tamaño, porque es interfaz y no puente. La dirección y
 * el token los sigue leyendo el puente al cargar (los necesita para conectar); aquí se leen por
 * `MandoMovil.rele`.
 *
 * Condición que manda (§0 del plan): SOLO con `?mando=`. Sin él este archivo no hace nada: la sala
 * de la nube tiene su propio panel (mando-nube.js).
 */
(function () {
  "use strict";

  /** El panel: vive en su propio DOM y no toca la interfaz de Ravero. */
  function montarPanel() {
    const rele = window.MandoMovil && window.MandoMovil.rele;
    if (!rele) return;
    const urlEfectiva = rele.url();
    const tokenMando = rele.token();
    const boton = document.createElement("button");
    boton.type = "button";
    boton.id = "mandoBotonUrl";
    boton.textContent = "mando";
    boton.title = "Dirección del mando";
    boton.style.cssText =
      "position:fixed;right:10px;bottom:10px;z-index:99998;background:rgba(20,20,26,.85);" +
      "color:#ddd;border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:4px 10px;" +
      "font:12px system-ui,sans-serif;cursor:pointer;opacity:.25;transition:opacity .15s";
    boton.addEventListener("mouseenter", () => {
      boton.style.opacity = "1";
    });
    boton.addEventListener("mouseleave", () => {
      boton.style.opacity = "0.25";
    });

    const caja = document.createElement("div");
    caja.id = "mandoPanelUrl";
    caja.className = "sm-flota-encima"; // visible también sobre la fachada «Ravero»
    // Nace oculto con `display:none`: con `hidden` + `display:flex` en el estilo se veía siempre.
    caja.style.cssText =
      "position:fixed;right:10px;bottom:44px;z-index:99999;background:rgba(20,20,26,.96);" +
      "color:#eee;border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:10px;" +
      "font:12px/1.5 system-ui,sans-serif;display:none;flex-direction:column;gap:6px;" +
      "max-width:min(340px,88vw);max-height:calc(100vh - 60px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain";

    const estado = document.createElement("div");
    estado.textContent = urlEfectiva
      ? "Conectando a " + urlEfectiva +
        (tokenMando ? "" : "  ·  sin token: pega el enlace completo (…:8124#t=…)")
      : "Sin dirección: pega la del relé o la del túnel";
    estado.style.cssText = "opacity:.8;word-break:break-all";
    rele.alAvisar((texto) => {
      estado.textContent = texto;
    });

    const entrada = document.createElement("input");
    entrada.type = "text";
    entrada.value = urlEfectiva
      ? urlEfectiva + (tokenMando ? "#t=" + tokenMando : "")
      : rele.leerUrlGuardada();
    entrada.placeholder = "wss://algo.trycloudflare.com";
    entrada.style.cssText =
      "background:#0d1117;color:#eee;border:1px solid rgba(255,255,255,.2);border-radius:6px;" +
      "padding:5px 7px;font:12px ui-monospace,monospace;width:100%;box-sizing:border-box";

    const guardar = document.createElement("button");
    guardar.type = "button";
    guardar.id = "mandoGuardarUrl";
    guardar.textContent = "Guardar y recargar";
    guardar.style.cssText =
      "background:#2f81f7;color:#fff;border:0;border-radius:6px;padding:6px;" +
      "font:600 12px system-ui,sans-serif;cursor:pointer";
    guardar.addEventListener("click", () => {
      const nueva = entrada.value.trim();
      if (!nueva) return;
      try {
        localStorage.setItem(rele.claveUrlGuardada, nueva);
      } catch (error) {
        // si no se puede recordar, al menos se recarga con lo que hay escrito
        window.RedDeFallos?.avisar(error, "recordar la dirección del mando");
      }
      const partes = rele.separarToken(nueva);
      const parametros = new URLSearchParams(location.search);
      parametros.set("mando", partes.url);
      // Dirección en la query y token en el FRAGMENTO, y de una sola vez: tocar
      // location.search y location.hash por separado serían DOS navegaciones y la
      // segunda se perdería. Así el token nunca viaja al servidor.
      location.href =
        (location.pathname || "/") + "?" + parametros.toString() +
        (partes.token ? "#t=" + partes.token : "");
    });

    let controlesDePistas = null; // las grabaciones del mando (mando-pistas.js), la primera vez que se abre
    let controlesDeSesion = null;
    let controlesDeCaptura = null;
    boton.addEventListener("click", () => {
      caja.style.display = caja.style.display === "none" ? "flex" : "none";
      const pistas = window.MandoMovil && window.MandoMovil.pistas;
      if (pistas && !controlesDePistas) caja.append((controlesDePistas = pistas.controles()));
      const sesion = window.MandoMovil && window.MandoMovil.sesion;
      if (sesion && !controlesDeSesion) caja.append((controlesDeSesion = sesion.controles())); // grabar la sesión (mando-sesion.js)
      const captura = window.MandoMovil && window.MandoMovil.captura;
      if (captura && !controlesDeCaptura) caja.append((controlesDeCaptura = captura.controles())); // grabar lo que suena en el ordenador (mando-captura.js)
    });

    caja.append(estado, entrada, guardar);
    document.body.append(boton, caja);
  }


  // El panel necesita un DOM de verdad. En un entorno sin cuerpo ni eventos (las pruebas del
  // puente) no se monta, y no pasa nada: el mando funciona igual.
  function cuandoHayaCuerpo(montar) {
    if (document.body) {
      montar();
    } else if (typeof document.addEventListener === "function") {
      document.addEventListener("DOMContentLoaded", montar);
    }
  }

  if (new URLSearchParams(location.search).get("mando")) cuandoHayaCuerpo(montarPanel);
})();

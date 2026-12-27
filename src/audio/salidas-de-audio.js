/**
 * SALIDAS DE AUDIO (2026-10-09, «que lo pueda oír por los cascos y a la vez por los altavoces o la
 * salida que yo quiera»).
 *
 * Tres cosas, para cualquier oyente y cualquier aparato:
 *   1. ELEGIR la salida principal (altavoces, cascos, tarjeta de sonido…): `AudioContext.setSinkId`.
 *   2. Una SEGUNDA salida a la vez, con su volumen: la mezcla final se copia a un
 *      MediaStreamDestination que suena por un `<audio>` con su propio `setSinkId`.
 *   3. CUADRAR las dos de oído. Los cascos Bluetooth llegan 150-300 ms tarde (y cada modelo distinto);
 *      dos salidas desfasadas suenan a eco. El desfase se guarda POR PAREJA de aparatos y se
 *      compensa retrasando la que llega antes. Con cascos de cable suele quedar en 0.
 *
 * Solo en navegadores que dejan elegir salida (Chrome/Edge de escritorio). En el móvil y en Safari
 * no existe: el botón no aparece y la salida va directa, como siempre.
 *
 * El vigilante de audio REABRE el dispositivo de vez en cuando para revivir streams zombis; antes
 * lo hacía con `setSinkId('')`, que devuelve el sonido a la salida POR DEFECTO y perdía la elegida.
 * Ahora llama a `SalidasDeAudio.reabrir(ctx)`, que reabre LA ELEGIDA (o la de por defecto si no hay).
 *
 * Quién lo usa: create-audio-graph.js (el directo) y render-ahead-probe.js (la radio en escritorio)
 * enganchan aquí su último nodo en vez de conectarlo a `destination`.
 */
(function () {
  "use strict";

  const CLAVE_DE_ALMACEN = "ravero.salidas-de-audio";
  /** El mayor desfase que se compensa: por encima no hay cascos, hay un problema de otro tipo. */
  const DESFASE_MAXIMO_MS = 600;
  /** Los retrasos se mueven en un suspiro: un salto seco del DelayNode chasquea. */
  const SUAVIZADO_DE_RETRASO_S = 0.04;
  const CLICS_DE_PRUEBA = 8;
  const SEGUNDOS_ENTRE_CLICS = 0.5;

  const sePuedeElegirSalida = typeof AudioContext !== "undefined"
    && typeof AudioContext.prototype.setSinkId === "function"
    && typeof HTMLMediaElement !== "undefined"
    && typeof HTMLMediaElement.prototype.setSinkId === "function";

  // --- ajustes (por oyente; si el almacén falla, se arranca con la salida por defecto) ---------
  function ajustesDeFabrica() {
    return { principal: "", segunda: null, volumenSegunda: 1, desfasesPorPareja: {} };
  }
  function leerAjustes() {
    try {
      const guardados = JSON.parse(localStorage.getItem(CLAVE_DE_ALMACEN) || "null");
      if (guardados && typeof guardados === "object") return Object.assign(ajustesDeFabrica(), guardados);
    } catch (fallo) { console.debug("[Salidas] ajustes ilegibles: de fábrica", fallo); }
    return ajustesDeFabrica();
  }
  function guardarAjustes() {
    try { localStorage.setItem(CLAVE_DE_ALMACEN, JSON.stringify(ajustes)); } catch (fallo) { console.debug("[Salidas] sin almacén: el ajuste se pierde al recargar", fallo); }
  }
  const ajustes = leerAjustes();

  function claveDePareja() { return (ajustes.principal || "defecto") + "→" + ajustes.segunda; }
  /** Cuánto llega TARDE la segunda respecto a la principal (negativo: llega antes). */
  function desfaseMs() { return Number(ajustes.desfasesPorPareja[claveDePareja()]) || 0; }

  // --- enganches: un contexto que suena y su última etapa ---------------------------------------
  /** @type {Array<{contexto: AudioContext, entrada: GainNode, retrasoPrincipal: DelayNode, retrasoSegunda: DelayNode, volumenSegunda: GainNode, destinoSegunda: MediaStreamAudioDestinationNode|null, elementoSegunda: HTMLAudioElement|null}>} */
  const enganches = [];

  function aplicarRetrasos(enganche) {
    const desfaseSegundos = ajustes.segunda ? desfaseMs() / 1000 : 0;
    const ahora = enganche.contexto.currentTime;
    // La que llega antes espera a la otra: si la segunda va tarde, se retrasa la principal.
    enganche.retrasoPrincipal.delayTime.setTargetAtTime(Math.max(0, desfaseSegundos), ahora, SUAVIZADO_DE_RETRASO_S);
    enganche.retrasoSegunda.delayTime.setTargetAtTime(Math.max(0, -desfaseSegundos), ahora, SUAVIZADO_DE_RETRASO_S);
    enganche.volumenSegunda.gain.setTargetAtTime(ajustes.volumenSegunda, ahora, SUAVIZADO_DE_RETRASO_S);
  }

  function cerrarSegunda(enganche) {
    if (enganche.elementoSegunda) {
      try { enganche.elementoSegunda.pause(); } catch (fallo) { console.debug("[Salidas] pausar la 2.ª", fallo); }
      enganche.elementoSegunda.srcObject = null;
      enganche.elementoSegunda.remove();
      enganche.elementoSegunda = null;
    }
    if (enganche.destinoSegunda) {
      try { enganche.volumenSegunda.disconnect(enganche.destinoSegunda); } catch (fallo) { console.debug("[Salidas] soltar la 2.ª", fallo); }
      enganche.destinoSegunda = null;
    }
  }

  /** El `<audio>` puede quedarse sin arrancar si no hubo gesto: se reintenta en el siguiente toque. */
  function reproducirCuandoSePueda(elemento) {
    elemento.play().catch(() => {
      const reintentar = () => { if (elemento.isConnected) elemento.play().catch(() => {}); };
      window.addEventListener("pointerdown", reintentar, { once: true, capture: true });
    });
  }

  function abrirSegunda(enganche) {
    cerrarSegunda(enganche);
    if (!ajustes.segunda || enganche.contexto.state === "closed") return;
    enganche.destinoSegunda = enganche.contexto.createMediaStreamDestination();
    enganche.volumenSegunda.connect(enganche.destinoSegunda);
    const elemento = document.createElement("audio");
    elemento.autoplay = true;
    elemento.style.display = "none";
    elemento.srcObject = enganche.destinoSegunda.stream;
    document.body.appendChild(elemento);
    enganche.elementoSegunda = elemento;
    elemento.setSinkId(ajustes.segunda)
      .then(() => reproducirCuandoSePueda(elemento))
      .catch(() => {
        // La segunda ya no está (cascos apagados, desenchufada): se calla, no se va a la principal.
        cerrarSegunda(enganche);
        avisar("La segunda salida no está disponible ahora mismo");
      });
  }

  function ponerSalidaPrincipal(contexto) {
    if (!sePuedeElegirSalida || typeof contexto.setSinkId !== "function" || contexto.state === "closed") return;
    contexto.setSinkId(ajustes.principal || "").catch(() => {
      // La elegida ya no está: suena por la de por defecto antes que quedarse mudo.
      contexto.setSinkId("").catch(() => {});
      if (ajustes.principal) avisar("La salida elegida no está: suena por la de por defecto");
    });
  }

  /**
   * Engancha la última etapa de un contexto a sus salidas. Sustituye a `nodoFinal.connect(ctx.destination)`.
   * En un contexto OFFLINE (render) o un navegador sin elección de salida, es exactamente eso.
   */
  function engancharSalida(contexto, nodoFinal) {
    const esOffline = typeof OfflineAudioContext !== "undefined" && contexto instanceof OfflineAudioContext;
    if (!sePuedeElegirSalida || esOffline) {
      nodoFinal.connect(contexto.destination);
      return;
    }
    const entrada = contexto.createGain();
    const retrasoPrincipal = contexto.createDelay(DESFASE_MAXIMO_MS / 1000 + 0.05);
    const retrasoSegunda = contexto.createDelay(DESFASE_MAXIMO_MS / 1000 + 0.05);
    const volumenSegunda = contexto.createGain();
    retrasoPrincipal.delayTime.value = 0;
    retrasoSegunda.delayTime.value = 0;
    nodoFinal.connect(entrada);
    entrada.connect(retrasoPrincipal);
    retrasoPrincipal.connect(contexto.destination);
    entrada.connect(retrasoSegunda);
    retrasoSegunda.connect(volumenSegunda);
    const enganche = { contexto, entrada, retrasoPrincipal, retrasoSegunda, volumenSegunda, destinoSegunda: null, elementoSegunda: null };
    enganches.push(enganche);
    contexto.addEventListener("statechange", () => {
      if (contexto.state !== "closed") return;
      cerrarSegunda(enganche);
      const posicion = enganches.indexOf(enganche);
      if (posicion >= 0) enganches.splice(posicion, 1);
    });
    ponerSalidaPrincipal(contexto);
    aplicarRetrasos(enganche);
    abrirSegunda(enganche);
  }

  /** Reabre el dispositivo de salida (la cura de los streams zombis) SIN perder la salida elegida. */
  function reabrir(contexto) {
    if (!contexto || typeof contexto.setSinkId !== "function") return;
    try { contexto.setSinkId(ajustes.principal || "").catch(() => contexto.setSinkId("").catch(() => {})); } catch (fallo) { console.warn("[Salidas] no se pudo reabrir la salida", fallo); }
  }

  function enganchesVivos() { return enganches.filter((enganche) => enganche.contexto.state !== "closed"); }

  function elegirPrincipal(idDeDispositivo) {
    ajustes.principal = idDeDispositivo || "";
    if (ajustes.segunda === ajustes.principal) ajustes.segunda = null; // la misma dos veces = eco de sí misma
    guardarAjustes();
    for (const enganche of enganchesVivos()) { ponerSalidaPrincipal(enganche.contexto); aplicarRetrasos(enganche); abrirSegunda(enganche); }
  }
  function elegirSegunda(idDeDispositivo) {
    ajustes.segunda = idDeDispositivo === null || idDeDispositivo === undefined || idDeDispositivo === "ninguna" ? null : idDeDispositivo;
    guardarAjustes();
    for (const enganche of enganchesVivos()) { aplicarRetrasos(enganche); abrirSegunda(enganche); }
  }
  function ponerDesfase(milisegundos) {
    const acotado = Math.max(-DESFASE_MAXIMO_MS, Math.min(DESFASE_MAXIMO_MS, Math.round(Number(milisegundos) || 0)));
    ajustes.desfasesPorPareja[claveDePareja()] = acotado;
    guardarAjustes();
    for (const enganche of enganchesVivos()) aplicarRetrasos(enganche);
  }
  function ponerVolumenSegunda(volumen) {
    ajustes.volumenSegunda = Math.max(0, Math.min(1.5, Number(volumen) || 0));
    guardarAjustes();
    for (const enganche of enganchesVivos()) aplicarRetrasos(enganche);
  }

  /** Clics secos por las dos salidas a la vez: si se oyen dobles, falta cuadrar. */
  function probarConClics() {
    for (const enganche of enganchesVivos()) {
      const contexto = enganche.contexto;
      if (contexto.state !== "running") continue;
      const inicio = contexto.currentTime + 0.1;
      for (let numeroDeClic = 0; numeroDeClic < CLICS_DE_PRUEBA; numeroDeClic++) {
        const momento = inicio + numeroDeClic * SEGUNDOS_ENTRE_CLICS;
        const oscilador = contexto.createOscillator();
        const envolvente = contexto.createGain();
        oscilador.frequency.value = numeroDeClic % 4 === 0 ? 1760 : 1320; // el primero de cada cuatro, más agudo
        envolvente.gain.setValueAtTime(0, momento);
        envolvente.gain.linearRampToValueAtTime(0.35, momento + 0.002);
        envolvente.gain.exponentialRampToValueAtTime(0.0001, momento + 0.03);
        oscilador.connect(envolvente);
        envolvente.connect(enganche.entrada);
        oscilador.start(momento);
        oscilador.stop(momento + 0.04);
        oscilador.onended = () => envolvente.disconnect();
      }
      return true;
    }
    return false;
  }

  // --- aparatos -----------------------------------------------------------------------------
  async function listarSalidas() {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== "function") return [];
    const dispositivos = await navigator.mediaDevices.enumerateDevices();
    return dispositivos.filter((dispositivo) => dispositivo.kind === "audiooutput" && dispositivo.deviceId && dispositivo.deviceId !== "default");
  }
  /** Chrome solo enseña las salidas con su nombre si la página tiene permiso de micro: se pide y se suelta al momento. */
  async function pedirNombresDeSalidas() {
    const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const pista of flujo.getTracks()) pista.stop();
  }

  // --- el panel -----------------------------------------------------------------------------
  let panel = null;
  let avisoDelPanel = null;

  function avisar(texto) {
    if (avisoDelPanel) avisoDelPanel.textContent = texto;
    console.info("[Salidas]", texto);
  }

  function textoDelDesfase(milisegundos) {
    if (milisegundos === 0) return "0 ms · a la vez";
    return milisegundos > 0
      ? `la 2.ª llega ${milisegundos} ms tarde → espera la principal`
      : `la 2.ª llega ${-milisegundos} ms antes → espera la 2.ª`;
  }

  function crearPanel() {
    const estilo = document.createElement("style");
    estilo.textContent = `
      .salidas-panel { position: fixed; z-index: 9000; top: 64px; right: 16px; width: min(380px, calc(100vw - 32px));
        background: var(--bg-soft, #0d2029); color: var(--text, #eafff8); border: 1px solid var(--line, rgba(154,255,228,.24));
        border-radius: 14px; padding: 14px 16px; box-shadow: 0 12px 40px rgba(0,0,0,.5); font-size: 0.9rem; }
      .salidas-panel[hidden] { display: none; }
      .salidas-panel h3 { margin: 0 0 10px; font-size: 1rem; display: flex; justify-content: space-between; align-items: center; }
      .salidas-panel label { display: block; margin: 10px 0 0; color: var(--muted, #9bc7be); }
      .salidas-panel select, .salidas-panel input[type=range] { display: block; width: 100%; margin-top: 4px; }
      .salidas-panel .salidas-cuadrar[hidden] { display: none; }
      .salidas-panel .salidas-valor { color: var(--text, #eafff8); font-variant-numeric: tabular-nums; }
      .salidas-panel .salidas-botones { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
      .salidas-panel .salidas-nota { margin: 10px 0 0; color: var(--muted, #9bc7be); font-size: 0.8rem; }
      .salidas-panel .salidas-aviso { margin: 8px 0 0; color: var(--accent, #2af7b2); min-height: 1.2em; font-size: 0.82rem; }`;
    document.head.appendChild(estilo);

    panel = document.createElement("div");
    panel.className = "salidas-panel sm-flota-encima"; // la portada oculta lo que no flota encima
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Salidas de audio");
    panel.innerHTML = `
      <h3>🔈 Salidas de audio <button type="button" class="btn btn-small salidas-cerrar" aria-label="Cerrar">✕</button></h3>
      <label>Suena por
        <select class="salidas-principal"></select>
      </label>
      <label>Y también por
        <select class="salidas-segunda"></select>
      </label>
      <div class="salidas-cuadrar" hidden>
        <label>Volumen de la 2.ª <span class="salidas-valor salidas-valor-volumen"></span>
          <input class="salidas-volumen" type="range" min="0" max="1.5" step="0.01" />
        </label>
        <label>Cuadrar: <span class="salidas-valor salidas-valor-desfase"></span>
          <input class="salidas-desfase" type="range" min="-${DESFASE_MAXIMO_MS}" max="${DESFASE_MAXIMO_MS}" step="5" />
        </label>
        <p class="salidas-nota">Si las dos se oyen a la vez y suena a eco, mueve «Cuadrar» hasta que el golpe sea uno.
          Cascos Bluetooth: hacia la derecha (suelen llegar 150-300 ms tarde). Se recuerda para estos dos aparatos.</p>
      </div>
      <div class="salidas-botones">
        <button type="button" class="btn btn-small salidas-probar">🔔 Probar con clics</button>
        <button type="button" class="btn btn-small salidas-nombres" hidden>Ver mis altavoces y cascos</button>
      </div>
      <p class="salidas-aviso" aria-live="polite"></p>`;
    document.body.appendChild(panel);
    avisoDelPanel = panel.querySelector(".salidas-aviso");

    const selectorPrincipal = panel.querySelector(".salidas-principal");
    const selectorSegunda = panel.querySelector(".salidas-segunda");
    const bloqueCuadrar = panel.querySelector(".salidas-cuadrar");
    const deslizadorDesfase = panel.querySelector(".salidas-desfase");
    const deslizadorVolumen = panel.querySelector(".salidas-volumen");
    const botonNombres = panel.querySelector(".salidas-nombres");

    function pintarAjustes() {
      bloqueCuadrar.hidden = !ajustes.segunda;
      deslizadorDesfase.value = String(desfaseMs());
      panel.querySelector(".salidas-valor-desfase").textContent = textoDelDesfase(desfaseMs());
      deslizadorVolumen.value = String(ajustes.volumenSegunda);
      panel.querySelector(".salidas-valor-volumen").textContent = Math.round(ajustes.volumenSegunda * 100) + " %";
    }

    async function pintarSalidas() {
      let salidas = [];
      try { salidas = await listarSalidas(); } catch (fallo) { console.warn("[Salidas] sin lista de salidas: solo la de por defecto", fallo); }
      const sinNombres = salidas.length === 0 || salidas.every((salida) => !salida.label);
      botonNombres.hidden = !sinNombres;
      // «Solo aparece la del sistema» (2026-12-25): sin permiso de micro Chrome no da NINGUNA salida,
      // ni con nombre ni sin él, y el panel parecía roto. Se dice aquí qué falta y para qué.
      if (sinNombres) avisar("Chrome solo enseña tus altavoces y cascos si esta página tiene permiso de micrófono. No se graba nada: se pide y se suelta al momento.");
      const opcion = (valor, texto) => { const elemento = document.createElement("option"); elemento.value = valor; elemento.textContent = texto; return elemento; };
      selectorPrincipal.replaceChildren(opcion("", "La de por defecto del sistema"),
        ...salidas.map((salida, indice) => opcion(salida.deviceId, salida.label || `Salida ${indice + 1}`)));
      selectorSegunda.replaceChildren(opcion("ninguna", "— Ninguna —"),
        ...salidas.filter((salida) => salida.deviceId !== ajustes.principal)
          .map((salida, indice) => opcion(salida.deviceId, salida.label || `Salida ${indice + 1}`)));
      selectorPrincipal.value = ajustes.principal;
      selectorSegunda.value = ajustes.segunda || "ninguna";
      pintarAjustes();
      // Si la guardada ya no está en la lista (cascos apagados), el panel lo dice en vez de mentir;
      // se queda guardada y vuelve sola al reconectarlos y recargar.
      if (selectorSegunda.value !== (ajustes.segunda || "ninguna")) {
        selectorSegunda.value = "ninguna";
        bloqueCuadrar.hidden = true;
        avisar("La segunda salida guardada no está conectada ahora mismo");
      }
    }

    selectorPrincipal.addEventListener("change", () => { elegirPrincipal(selectorPrincipal.value); pintarSalidas(); });
    selectorSegunda.addEventListener("change", () => { elegirSegunda(selectorSegunda.value); pintarAjustes(); });
    deslizadorDesfase.addEventListener("input", () => { ponerDesfase(deslizadorDesfase.value); pintarAjustes(); });
    deslizadorVolumen.addEventListener("input", () => { ponerVolumenSegunda(deslizadorVolumen.value); pintarAjustes(); });
    panel.querySelector(".salidas-cerrar").addEventListener("click", () => { panel.hidden = true; });
    panel.querySelector(".salidas-probar").addEventListener("click", () => {
      avisar(probarConClics() ? "Clics sonando: ¿uno o dos golpes?" : "Dale al play primero: los clics van por la música que suena");
    });
    botonNombres.addEventListener("click", async () => {
      try { await pedirNombresDeSalidas(); await pintarSalidas(); avisar(""); }
      catch (_e) { avisar("El micrófono está bloqueado para esta página: ábrelo en el candado de la barra de direcciones y vuelve a pulsar. Sin él solo se puede usar la salida del sistema."); }
    });
    if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === "function") {
      navigator.mediaDevices.addEventListener("devicechange", () => { if (!panel.hidden) pintarSalidas(); });
    }
    panel.pintarSalidas = pintarSalidas;
  }

  /** Abre (o cierra) el panel; con `cajaDelBoton`, junto al botón que lo pidió, sin salirse de la pantalla. */
  function abrirPanel(cajaDelBoton) {
    if (!sePuedeElegirSalida) return;
    if (!panel) crearPanel();
    panel.hidden = !panel.hidden;
    if (panel.hidden) return;
    if (cajaDelBoton) {
      const alto = panel.offsetHeight;
      const arriba = cajaDelBoton.bottom + 8 + alto > window.innerHeight ? cajaDelBoton.top - 8 - alto : cajaDelBoton.bottom + 8;
      panel.style.top = Math.max(8, arriba) + "px";
      panel.style.right = Math.max(16, window.innerWidth - cajaDelBoton.right) + "px";
    }
    panel.pintarSalidas();
  }

  // Los botones 🔈 (la barra del Estudio y el volumen de la portada) solo se ven donde sirven.
  // Por clase y con un único escuchador: la portada monta su HTML más tarde que este script.
  const estiloDeLosBotones = document.createElement("style");
  estiloDeLosBotones.textContent = sePuedeElegirSalida ? "" : ".boton-salidas-audio{display:none!important}";
  document.head.appendChild(estiloDeLosBotones);
  document.addEventListener("click", (evento) => {
    const boton = evento.target instanceof Element ? evento.target.closest(".boton-salidas-audio") : null;
    if (!boton) return;
    const caja = boton.getBoundingClientRect();
    abrirPanel(caja);
  });

  window.SalidasDeAudio = {
    sePuedeElegirSalida,
    engancharSalida,
    reabrir,
    elegirPrincipal,
    elegirSegunda,
    ponerDesfase,
    ponerVolumenSegunda,
    probarConClics,
    abrirPanel,
    ajustes: () => JSON.parse(JSON.stringify(ajustes)),
  };
})();

/**
 * MANDO MÓVIL — las ACCIONES del mando (Fase 1, 2026-09-27; separadas del puente el 29-09)
 * =========================================================================================
 * Drop, energía, calma, sorpréndeme, siguiente, variación, break, canción, play/pausa y pánico: el móvil
 * manda `accion` y aquí se hace EXACTAMENTE lo que haría el ratón (.click() sobre el botón real,
 * o la misma función global que usa el botón). Como mucho una por compás, salvo las inmediatas
 * (play y pánico); a cada una se le contesta con un `acuse`.
 *
 * Vivía dentro de mando-puente.js; salió cuando el puente llegó a su tope de tamaño. Se apunta
 * como extensión del tipo `accion`.
 */
(function () {
  "use strict";

  const COMPASES_DE_ESPERA = 1; // como mucho una acción discreta por compás

  // Lista blanca de acciones discretas → botones reales, por ORDEN DE PREFERENCIA.
  // Primero los de la fachada "Ravero" (#sm*: lo que el usuario ve junto al play),
  // que es lo que pulsaría el ratón; y si la fachada todavía no está montada (se
  // construye de forma perezosa en SimpleMode.show()), el botón equivalente del
  // panel AutoDJ, que siempre existe. Gana el primero que esté en el DOM.
  const BOTONES = {
    drop: ["smEmpujeDrop", "autoDjDropBtn"],
    energia: ["smEmpujeEnergia", "autoDjMoreEnergyBtn"],
    sorprende: ["smSorpresa", "autoDjSurpriseBtn"],
    siguiente: ["smSiguiente"],
    variacion: ["autoDjVariationBtn"],
    break: ["autoDjBreakBtn"],
    cancion: ["autoDjSimpleSongBtn"],
    // Play/pausa es un interruptor y #smPlay ya lo resuelve (parar es window.stop(),
    // arrancar es #autoDjPlayBtn), así que se clica el botón real y decide su manejador.
    // Si la fachada no está montada, ver INTERRUPTORES.
    play: ["smPlay"],
  };
  // Acciones sin botón propio: se llama a la función global que ya existe (se
  // admite ruta con puntos para las que viven dentro de una API pública).
  const FUNCIONES = {
    panic: "panicAllAudio",
    // Si la fachada no está montada no hay #smSiguiente que clicar: se llama a la
    // MISMA función que usa el botón (simple-mode.js la expone en su API pública),
    // de modo que el botón y el mando no puedan divergir.
    siguiente: "SimpleMode.siguiente",
    // «Calma» (30-09): el empuje contrario a ⚡ Energía, sin botón en la fachada. Se llama al MISMO
    // plan que usan los empujes de la fachada; sin canción en curso no tiene efecto (acuse «sin-boton»).
    calma: () => {
      const plan = window.PlanDeCancion;
      return !!(plan && typeof plan.empujar === "function" && plan.empujar("calma"));
    },
  };
  // Acciones que son un INTERRUPTOR (play/pausa) y no un botón de un solo sentido: no basta con
  // clicar, hay que saber si está sonando. Se mira el MISMO estado que mira el manejador de
  // #smPlay y se llama a la MISMA pareja que él —parar es `window.stop()`, arrancar es
  // #autoDjPlayBtn (el que usa la fachada) con `togglePlay` de reserva—, así el mando no puede
  // divergir del botón. Cada rama es una lista de candidatos con la preferencia de BOTONES:
  // gana el primero que exista, sea un id del DOM o una función global.
  const INTERRUPTORES = {
    play: { suena: ["stop"], noSuena: ["autoDjPlayBtn", "togglePlay"] },
  };
  // Las que no pueden esperar a un compás: parar no puede llegar tarde, y elegir estilo ya lo
  // cuantiza el motor a la próxima frase por su cuenta. No son adorno musical, son transporte.
  const INMEDIATAS = ["panic", "play"];

  let ultimaAccionMs = -Infinity;

  function msPorCompas() {
    return (60000 / window.MandoMovil.bpm()) * 4; // 4/4; el compás del mando es el del motor
  }

  function puedeDisparar() {
    return performance.now() - ultimaAccionMs >= COMPASES_DE_ESPERA * msPorCompas();
  }

  function resolver(ruta) {
    return ruta
      .split(".")
      .reduce((objeto, clave) => (objeto == null ? undefined : objeto[clave]), window);
  }

  /**
   * Ejecuta el primer candidato que exista: un id del DOM (se clica, como haría el ratón) o
   * una función global (se llama). Es la preferencia de toda la lista blanca.
   */
  function ejecutarCandidatos(candidatos) {
    for (const candidato of candidatos) {
      const boton = document.getElementById(candidato);
      if (boton) {
        boton.click();
        return true;
      }
      const fn = resolver(candidato);
      if (typeof fn === "function") {
        fn();
        return true;
      }
    }
    return false;
  }

  function disparar(nombre) {
    if (Object.prototype.hasOwnProperty.call(BOTONES, nombre)
        && ejecutarCandidatos(BOTONES[nombre])) {
      return true;
    }
    if (Object.prototype.hasOwnProperty.call(INTERRUPTORES, nombre)) {
      const st = typeof state !== "undefined" ? state : {};
      const ramas = INTERRUPTORES[nombre];
      return ejecutarCandidatos(st.playing ? ramas.suena : ramas.noSuena);
    }
    if (Object.prototype.hasOwnProperty.call(FUNCIONES, nombre)) {
      const destino = FUNCIONES[nombre];
      if (typeof destino === "function") return destino() === true;
      const fn = resolver(destino);
      if (typeof fn !== "function") return false;
      fn();
      return true;
    }
    return false;
  }

  // EN LA PÁGINA DE LA RADIO (13-11, el mando en el mismo móvil que la radio): lo que suena es la radio, no el directo.
  // Play/pausa arrancaba el directo POR DEBAJO de ella (miraba state.playing, que en la radio está parado), y drop,
  // energía o sorpresa empujaban un motor que no se oye. Aquí: ▶/⏹ es el botón de la radio (como el dedo), «siguiente»
  // es su siguiente canción, el pánico sigue siendo el pánico, y lo demás contesta «radio» (solo en directo).
  function botonDeLaRadio() {
    const boton = typeof document.getElementById === "function" ? document.getElementById("radioEscuchar") : null;
    // Colgado de verdad de la página (el panel de la radio montado): un elemento suelto o de mentira no cuenta.
    return boton && boton.isConnected === true ? boton : null;
  }

  function accionEnLaRadio(accion) {
    if (accion === "panic") return disparar("panic") ? null : "sin-boton";
    if (accion === "play") {
      botonDeLaRadio().click();
      return null;
    }
    if (accion === "siguiente") {
      const sonando = typeof window.radioActiva === "function" && window.radioActiva();
      if (!sonando || typeof window.__radioSiguiente !== "function") return "sin-boton";
      window.__radioSiguiente();
      return null;
    }
    return "radio";
  }

  function recibir(dato) {
    if (typeof dato.accion !== "string") return;
    if (botonDeLaRadio()) {
      const motivoEnLaRadio = accionEnLaRadio(dato.accion);
      window.MandoMovil.enviar({ v: 1, tipo: "acuse", accion: dato.accion, aceptada: motivoEnLaRadio === null, motivo: motivoEnLaRadio });
      return;
    }
    // Las de INMEDIATAS no esperan al compás; el resto, una por compás.
    // El acuse le dice al móvil si le hemos hecho caso: sin él, un drop ignorado por el
    // «uno por compás» parecía un mando roto y se volvía a pulsar.
    let motivo = "espera";
    if (INMEDIATAS.indexOf(dato.accion) >= 0 || puedeDisparar()) {
      motivo = "sin-boton";
      if (disparar(dato.accion)) {
        ultimaAccionMs = performance.now();
        motivo = null;
      }
    }
    window.MandoMovil.enviar({ v: 1, tipo: "acuse", accion: dato.accion, aceptada: motivo === null, motivo: motivo });
    // La imagen contesta al mismo gesto (08-10, mando-imagen.js): solo si se ha hecho.
    const imagen = window.MandoMovil.extensiones && window.MandoMovil.extensiones.imagen;
    if (motivo === null && imagen && typeof imagen.gesto === "function") imagen.gesto(dato.accion);
  }

  function iniciar() {
    if (window.MandoMovil && window.MandoMovil.extensiones) {
      window.MandoMovil.extensiones.accion = { recibir: recibir, soltar: () => {} };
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

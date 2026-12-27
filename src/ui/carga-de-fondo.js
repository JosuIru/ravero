/**
 * CARGA DE FONDO — lo que no hace falta para la primera nota, espera a que suene (2026-11-03).
 * ================================================================================================
 * El usuario, al empezar el día: «los primeros segundos se supone que son importantes y siempre suena mal».
 * Medido en la web con 4G (scripts/eval/primer-play.js, flamenco): la primera nota a los 8,8 s del clic. La
 * portada espera a que los bancos de las pistas se puedan tocar («Preparando los instrumentos…», tope 8 s) y
 * esos bancos bajan de uno en uno por la cola de precarga: guitarra flamenca a los 6,1 s, contrabajo a los
 * 7,7, guitarra española a los 8,3. En esos mismos 8 s, por la misma conexión, bajaban 3-4 MB que nadie
 * necesita para empezar: las muestras de la atmósfera del estilo (2,2 MB), los trozos del modelo melódico
 * (1,6 MB; el modelo solo se publica entero y ya tardaba 20 s más) y la campana de la atmósfera.
 *
 * Aquí está la VENTANA DE ARRANQUE: se abre al elegir estilo en la portada y se cierra cuando el play ya ha
 * sonado (o, pase lo que pase, a los TOPE_DE_LA_VENTANA_MS). Mientras está abierta, lo accesorio espera su
 * turno; fuera de ella todo va como siempre (y el motor sin interfaz, sin este módulo, carga igual).
 *
 *   CargaDeFondo.abrirArranque()     la portada, al elegir estilo / dar al ▶.
 *   CargaDeFondo.cerrarArranque()    la portada, cuando ya suena (y el tope, por si nadie lo cierra).
 *   CargaDeFondo.esperarSitio()      promesa: resuelve ya, o al cerrarse la ventana.
 *   CargaDeFondo.cuandoHayaSitio(fn) lo mismo con una función.
 *   CargaDeFondo.opcionesDeFetch(o)  añade priority:'low' (Priority Hints): aun fuera de la ventana, que un
 *                                    accesorio no le gane la conexión a un banco que se está pidiendo.
 */
(function () {
  'use strict';

  const TOPE_DE_LA_VENTANA_MS = 12000;
  // Tras el clic del play: los primeros compases piden aún la cobertura de alguna pista más.
  const MARGEN_TRAS_SONAR_MS = 3000;

  let abierta = false;
  let temporizadorDelTope = null;
  let temporizadorDeCierre = null;
  let esperando = [];
  let aperturas = 0;
  let aplazadas = 0;

  function soltarLasEsperas() {
    const pendientes = esperando;
    esperando = [];
    for (const resolver of pendientes) {
      try { resolver(); } catch (error) { window.RedDeFallos?.avisar(error, 'carga de fondo: soltar'); }
    }
  }

  function cerrarArranque() {
    if (temporizadorDelTope) { clearTimeout(temporizadorDelTope); temporizadorDelTope = null; }
    if (temporizadorDeCierre) { clearTimeout(temporizadorDeCierre); temporizadorDeCierre = null; }
    if (!abierta) return;
    abierta = false;
    soltarLasEsperas();
  }

  function abrirArranque() {
    if (!abierta) aperturas += 1;
    abierta = true;
    if (temporizadorDelTope) clearTimeout(temporizadorDelTope);
    temporizadorDelTope = setTimeout(cerrarArranque, TOPE_DE_LA_VENTANA_MS);
  }

  /** La portada ya ha dado al play: se cierra en un momento, cuando los primeros compases han pedido lo suyo. */
  function cerrarTrasSonar() {
    if (!abierta || temporizadorDeCierre) return;
    temporizadorDeCierre = setTimeout(cerrarArranque, MARGEN_TRAS_SONAR_MS);
  }

  function esperarSitio() {
    if (!abierta) return Promise.resolve();
    aplazadas += 1;
    return new Promise((resolver) => { esperando.push(resolver); });
  }

  function cuandoHayaSitio(funcion) {
    return esperarSitio().then(() => funcion());
  }

  function opcionesDeFetch(opciones) {
    return Object.assign({}, opciones || {}, { priority: 'low' });
  }

  window.CargaDeFondo = {
    abrirArranque,
    cerrarArranque,
    cerrarTrasSonar,
    esperarSitio,
    cuandoHayaSitio,
    opcionesDeFetch,
    estado: () => ({ abierta, enEspera: esperando.length, aperturas, aplazadas }),
  };
})();

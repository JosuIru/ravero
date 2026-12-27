/**
 * DESCARGAS AL RITMO DEL SERVIDOR (2026-12-26) — un archivo rechazado por ir deprisa se vuelve a pedir, despacio.
 * ================================================================================================
 * El hosting contesta «429» (o «202 text/html», o 503) cuando le llegan demasiadas peticiones seguidas. Medido con un
 * navegador limpio desde una máquina de la nube: ~75 de golpe y luego ~2 por segundo; en 25 s rechazó unas 440 de 560. Desde
 * una casa, tres navegadores a la vez no vieron ni uno, así que es un límite por dirección: le puede tocar a quien la
 * comparte (datos móviles, una oficina, un aula). Un género pide de 500 a 1.800 archivos en medio minuto.
 *
 * Lo que pasaba con un rechazo: los bancos insistían dos veces en un segundo —más ráfaga— y daban la muestra por perdida
 * (suena el sinte de repuesto), y los modelos, los impulsos y la pantalla de la guitarra ni insistían: toda la visita sin ellos.
 *
 * Aquí, en UN sitio para todos: mientras nadie rechaza, cada petición pasa tal cual. Al primer rechazo las de assets/ hacen
 * cola y salen de una en una; el hueco entre ellas crece si vuelve a rechazar y encoge mientras acepta, hasta que se vuelve a
 * lo normal. Quien pidió solo nota que su archivo tarda: no ve el rechazo. Las de prioridad baja (carga-de-fondo.js) van
 * detrás, y una carga abortada (cambio de género) deja la cola.
 * Un fallo de red o un 404 no son cosa de esta cola: pasan como siempre.
 *
 *   CargaDeFondo.alRitmo.estado()   { enCalma, huecoMs, enCola, rechazos, recuperadas, rendidas }
 */
(function () {
  'use strict';

  const HUECO_INICIAL_MS = 400;
  const HUECO_MAXIMO_MS = 3000;
  const HUECO_DE_SALIDA_MS = 60;        // por debajo ya va casi como sin cola: se vuelve a lo normal
  const CRECE_AL_RECHAZAR = 1.5;
  const ENCOGE_AL_ACEPTAR = 0.94;
  const PAUSA_TRAS_RECHAZO_MS = 1000;
  const PAUSA_MAXIMA_MS = 10000;        // un Retry-After mayor no se espera entero: la música está sonando
  const DESCANSO_QUE_BASTA_MS = 30000;  // medio minuto sin pedir nada: el servidor ya ha olvidado la ráfaga
  const TOPE_DE_ESPERA_MS = 180000;     // pasado esto, quien pidió recibe el rechazo y hace lo de siempre

  function esRechazo(respuesta) {
    if (respuesta.status === 429 || respuesta.status === 503) return true;
    return respuesta.status === 202 && /text\/html/i.test(respuesta.headers.get('content-type') || '');
  }

  function crear(pedirALaRed, relojMs = () => performance.now()) {
    let enCalma = false;
    let huecoMs = HUECO_INICIAL_MS;
    let siguienteSalidaMs = 0;
    let ultimoFrenazoMs = -Infinity;
    let ultimaSalidaMs = -Infinity;
    let temporizador = null;
    let numeroDePeticion = 0;
    const cola = [];
    const cuenta = { rechazos: 0, recuperadas: 0, rendidas: 0 };

    function vaciarSiYaNoHayCalma() {
      while (!enCalma && cola.length) cola.shift().salir();
    }

    function programarSalida() {
      if (temporizador || !cola.length) return;
      temporizador = setTimeout(() => {
        temporizador = null;
        const siguiente = cola.shift();
        if (!siguiente) return;
        siguienteSalidaMs = relojMs() + huecoMs;
        siguiente.salir();
        programarSalida();
      }, Math.max(0, siguienteSalidaMs - relojMs()));
    }

    // El sitio en la cola es el de llegada: lo rechazado vuelve a su puesto, no al final.
    function esperarTurno(numero, vaDetras, senal) {
      return new Promise((resolver, rechazar) => {
        const alAbortar = () => {
          const puesto = cola.indexOf(turno);
          if (puesto >= 0) cola.splice(puesto, 1);
          rechazar(senal.reason || Object.assign(new Error('descarga abortada'), { name: 'AbortError' }));
        };
        const turno = { numero, vaDetras, salir: () => { senal?.removeEventListener('abort', alAbortar); resolver(); } };
        if (senal?.aborted) { alAbortar(); return; }
        senal?.addEventListener('abort', alAbortar, { once: true });
        const puesto = cola.findIndex((otro) => (Number(vaDetras) - Number(otro.vaDetras) || numero - otro.numero) < 0);
        cola.splice(puesto < 0 ? cola.length : puesto, 0, turno);
        programarSalida();
      });
    }

    function anotarRechazo(respuesta, salioMs) {
      cuenta.rechazos += 1;
      respuesta.body?.cancel?.().catch(() => {});   // el cuerpo de un rechazo no lo lee nadie: suelta la conexión
      // Las que ya iban por el aire caen juntas: son UN frenazo, no cien.
      if (enCalma && salioMs < ultimoFrenazoMs) return;
      huecoMs = enCalma ? Math.min(HUECO_MAXIMO_MS, huecoMs * CRECE_AL_RECHAZAR) : HUECO_INICIAL_MS;
      enCalma = true;
      ultimoFrenazoMs = relojMs();
      const pausaPedidaMs = Number(respuesta.headers.get('retry-after')) * 1000;
      siguienteSalidaMs = ultimoFrenazoMs + Math.min(PAUSA_MAXIMA_MS, Math.max(PAUSA_TRAS_RECHAZO_MS, pausaPedidaMs || 0));
      if (temporizador) { clearTimeout(temporizador); temporizador = null; }
      programarSalida();
    }

    function anotarAceptada() {
      huecoMs *= ENCOGE_AL_ACEPTAR;
      if (huecoMs > HUECO_DE_SALIDA_MS) return;
      enCalma = false;
      vaciarSiYaNoHayCalma();
    }

    async function pedir(recurso, opciones) {
      const senal = opciones?.signal || recurso?.signal || null;
      const vaDetras = opciones?.priority === 'low';
      const numero = numeroDePeticion += 1;
      const limiteMs = relojMs() + TOPE_DE_ESPERA_MS;
      let respuesta = null;
      do {
        if (enCalma && !cola.length && relojMs() - ultimaSalidaMs > DESCANSO_QUE_BASTA_MS) enCalma = false;
        const conTurno = enCalma;
        if (conTurno) await esperarTurno(numero, vaDetras, senal);
        const salioMs = ultimaSalidaMs = relojMs();
        const vieneDeRechazo = respuesta !== null;
        respuesta = await pedirALaRed(recurso, opciones);
        if (!esRechazo(respuesta)) {
          if (vieneDeRechazo) cuenta.recuperadas += 1;
          if (conTurno && enCalma) anotarAceptada();
          return respuesta;
        }
        anotarRechazo(respuesta, salioMs);
      } while (relojMs() < limiteMs);
      cuenta.rendidas += 1;
      return respuesta;
    }

    return { pedir, estado: () => ({ enCalma, huecoMs: Math.round(huecoMs), enCola: cola.length, ...cuenta }) };
  }

  // Solo lo nuestro y solo leer: ni otros servidores (IA, estadísticas) ni lo que se envía.
  function esDescargaDeAssets(recurso, opciones) {
    const metodo = String(opciones?.method || recurso?.method || 'GET').toUpperCase();
    if (metodo !== 'GET') return false;
    try {
      const direccion = new URL(typeof recurso === 'string' ? recurso : (recurso?.url || String(recurso)), document.baseURI);
      return direccion.origin === location.origin && direccion.pathname.includes('/assets/');
    } catch (error) { return false; }   // una dirección que no se entiende la resuelve el fetch de siempre
  }

  const alRitmo = { crear, estado: () => null };
  window.CargaDeFondo.alRitmo = alRitmo;
  if (typeof window.fetch !== 'function' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return;
  // Delante de fetch, para que valga en los veinte sitios que descargan y en los que vengan.
  const fetchDelNavegador = window.fetch.bind(window);
  const descargas = crear(fetchDelNavegador);
  alRitmo.estado = descargas.estado;
  window.fetch = (recurso, opciones) => (esDescargaDeAssets(recurso, opciones)
    ? descargas.pedir(recurso, opciones) : fetchDelNavegador(recurso, opciones));
})();

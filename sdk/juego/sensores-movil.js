/**
 * LOS SENSORES DEL MÓVIL PARA LOS JUEGOS (2026-09-30): inclinar, sacudir, vibrar y no dormirse.
 *
 * No es código nuevo: es lo que el MANDO de Ravero ya probó en la calle, traído a JavaScript suelto
 * (los juegos van sin compilar). De ../mando-ravero:
 *   · web/sensores.ts       → `devicemotion`, el permiso del iPhone (hay que pedirlo DENTRO de un toque)
 *                             y el signo: Safari da la aceleración al revés que Android.
 *   · src/mando/inclinacion.ts → paso bajo contra el temblor de la mano, zona muerta alrededor del
 *                             reposo y MEDIA g de recorrido hasta el tope.
 *   · src/mando/gestos.ts   → la sacudida: lo que decide no es un pico sino el TIEMPO ACUMULADO por
 *                             encima del umbral (un zarandeo pasa un cuarto de segundo ahí; un golpe
 *                             seco, unas decenas de milisegundos), con histéresis y refractario.
 *   · web/vibrar.ts         → dentro de la app (vista web de React Native) `navigator.vibrate` no es
 *                             fiable: se le pide a la app por postMessage `{tipo:'vibra', patron}`.
 * Y del nivel de burbuja del Laboratorio de Bolsillo (../app-kamara), el suavizado por CONSTANTE DE
 * TIEMPO en vez de por muestra: cada móvil da las muestras a su ritmo (60 Hz, 100 Hz…) y con un
 * factor fijo la bola pesaría distinto en cada uno.
 *
 * Lo que cambia respecto al mando: allí la inclinación movía UNA ruleta (un eje, con histéresis y
 * cadencia de envío porque cruzaba la red). Aquí mueve una bola: los DOS ejes a la vez, sin frenos
 * de envío, y girados a como esté la pantalla (los juegos van en horizontal y los ejes del sensor
 * son los del móvil en vertical).
 *
 * LA POSTURA DE REPOSO SE TOMA CUANDO EL MÓVIL SE ASIENTA, NO AL TOCAR (2026-09-30, «no se mueve con
 * el movimiento del móvil»). El juego arranca con un toque en vertical, la pantalla se bloquea en
 * horizontal y el jugador gira el móvil: la gravedad pasa de un eje al otro, y un reposo tomado en
 * el toque dejaba la inclinación clavada en el tope — la bola pegada a una pared sin atender a nada.
 * Ahora `nivelarAlAsentarse()` espera a que el móvil esté quieto Y en la postura de la pantalla, y
 * se vuelve a pedir sola si la pantalla gira o si la inclinación se queda clavada más allá del tope.
 *
 *   await MovilRavero.pedirPermisoDeMovimiento();      // dentro de un toque
 *   const inclinacion = MovilRavero.crearInclinacion({ alNivelar() { … } });
 *   inclinacion.nivelarAlAsentarse();                   // la postura en que se quede quieto es «plano»
 *   inclinacion.calibrar();                             // …o la de ahora mismo (el botón «nivelar»)
 *   inclinacion.vector();                               // { x, y } de −1 a 1, en ejes de PANTALLA (y hacia abajo)
 *   inclinacion.viva;  inclinacion.nivelando;           // ¿llegan muestras? ¿está esperando a asentarse?
 *   const dejarDeEscuchar = MovilRavero.alSacudir(() => { … });
 *   MovilRavero.alVoltear(() => { … });                // un giro rápido de muñeca (como dar la vuelta a una tortilla)
 *   MovilRavero.vibrar(30);  MovilRavero.mantenerPantallaEncendida();
 *   MovilRavero.porQueNoHayMovimiento();                // '' o el motivo, en castellano, para pintarlo
 */
(function () {
  'use strict';

  const GRAVEDAD = 9.80665;
  /** Media g de recorrido: inclinar el móvil unos 30° lleva la tabla al tope. */
  const RANGO = 0.5 * GRAVEDAD;
  /** Por debajo de esto la tabla está plana: la mano nunca está del todo quieta. */
  const ZONA_MUERTA = 0.06;
  /** Constante de tiempo del paso bajo: quita el temblor sin que la bola llegue tarde. */
  const SEGUNDOS_DE_SUAVIZADO = 0.07;
  /** Sin muestras en este tiempo, el sensor no está (o el móvil lo ha dormido). */
  const SEGUNDOS_SIN_MUESTRAS_PARA_DARLO_POR_MUERTO = 1;
  // Asentarse: la gravedad no se mueve más de esto (m/s²) durante este tiempo. Y si no llega a
  // asentarse (móvil en un coche, mano que tiembla), se nivela igual al cabo del plazo.
  const HOLGURA_DE_QUIETUD = 1.2, SEGUNDOS_DE_QUIETUD = 0.45, PLAZO_PARA_ASENTARSE = 6;
  /** Casi tumbado: la gravedad va por el eje que sale de la pantalla y no dice cómo está girado. */
  const GRAVEDAD_DE_MOVIL_TUMBADO = 8.5;
  // Clavada: bastante más allá del tope durante un rato. Nadie juega así: es que la postura cambió.
  const INCLINACION_CLAVADA = 1.3, SEGUNDOS_CLAVADA_PARA_NIVELAR = 1.6;
  const VIBRACION_MINIMA_MS = 25;

  // La sacudida (los ajustes de gestos.ts del mando, medidos en el móvil).
  const CORTE_DE_GRAVEDAD_HZ = 0.4, UMBRAL_DE_SACUDIDA = 12, SEGUNDOS_DE_SACUDIDA = 0.25;
  const FRACCION_DE_REARME = 0.5, SEGUNDOS_DE_CALMA_PARA_REARMAR = 0.05, REFRACTARIO_DE_SACUDIDA = 1, HUECO_MAXIMO_ENTRE_MUESTRAS = 0.5;
  // El volteo: el giroscopio por encima de ~320°/s. Inclinar para jugar no pasa de 100-150°/s; un
  // giro seco de muñeca llega a 400-800. Medio segundo de refractario: el giro de vuelta no cuenta.
  const GIRO_DE_VOLTEO = 320, REFRACTARIO_DE_VOLTEO = 0.55;

  /** Safari (también el de iPad con cara de Mac) da la aceleración con el signo cambiado. */
  const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const SIGNO_DE_ACELERACION = esIOS ? -1 : 1;

  const hayMovimiento = () => typeof window.DeviceMotionEvent !== 'undefined';
  let permisoDenegado = false;
  let llegaronMuestras = false;
  // SENSORES BLOQUEADOS POR EL NAVEGADOR (2026-09-30, medido en el móvil del autor): Brave trae los
  // sensores de movimiento APAGADOS de fábrica. La página es https, `devicemotion` existe y hasta
  // llega un evento — con todo a null — y el permiso «accelerometer» dice «denied». Sin preguntarlo,
  // el juego solo podía decir «este móvil no da la inclinación», que es falso: la da, no se la dejan ver.
  let sensoresBloqueados = false;
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'accelerometer' }).then((permiso) => {
      sensoresBloqueados = permiso.state === 'denied';
      permiso.onchange = () => { sensoresBloqueados = permiso.state === 'denied'; };
    }).catch(() => { /* navegador que no sabe de este permiso (Safari, Firefox): no se sabe, no se acusa */ });
  }

  // En Android no hace falta permiso y devuelve true; en iPhone hay que llamarlo desde un toque.
  async function pedirPermisoDeMovimiento() {
    if (!hayMovimiento()) return false;
    if (typeof window.DeviceMotionEvent.requestPermission !== 'function') return true;
    try { permisoDenegado = (await window.DeviceMotionEvent.requestPermission()) !== 'granted'; } catch (_error) { permisoDenegado = true; }
    return !permisoDenegado;
  }

  // Por qué no llega la inclinación, para decírselo a quien juega ('' si llega o aún no se sabe).
  function porQueNoHayMovimiento() {
    if (llegaronMuestras) return '';
    if (!hayMovimiento()) return 'Este navegador no tiene sensores de movimiento';
    if (window.isSecureContext === false) return 'Los sensores solo funcionan con https: abre la página con https://';
    // Brave primero: allí `requestPermission` existe y contesta «denegado» sin preguntar a nadie, así
    // que el mensaje genérico de permiso tapaba el único que dice dónde se arregla.
    if (navigator.brave && (permisoDenegado || sensoresBloqueados)) return 'Brave tiene apagados los sensores: Ajustes › Configuración de sitios › Sensores de movimiento';
    if (sensoresBloqueados) return 'El navegador tiene bloqueados los sensores de movimiento para esta página (ajustes del sitio)';
    if (permisoDenegado) return 'El navegador no ha dado permiso para los sensores de movimiento';
    return 'Este móvil no da la inclinación';
  }

  // Cuánto está girada la pantalla respecto al móvil en vertical (0, 90, 180 o 270).
  function giroDePantalla() {
    if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
    return ((Number(window.orientation) || 0) + 360) % 360;   // los iPhone viejos
  }

  // Un solo oyente de `devicemotion` para todos: quien quiera muestras se suscribe.
  const suscriptores = new Set();
  let escuchando = false;
  function alMoverse(evento) {
    const conGravedad = evento.accelerationIncludingGravity;
    if (!conGravedad || conGravedad.x === null || conGravedad.y === null || conGravedad.z === null) return;
    llegaronMuestras = true;
    const rotacion = evento.rotationRate;
    const muestra = {
      x: conGravedad.x * SIGNO_DE_ACELERACION, y: conGravedad.y * SIGNO_DE_ACELERACION, z: conGravedad.z * SIGNO_DE_ACELERACION, tiempo: performance.now() / 1000,
      // Cuánto gira el móvil, en grados por segundo (en cualquier eje).
      giro: rotacion ? Math.hypot(rotacion.alpha || 0, rotacion.beta || 0, rotacion.gamma || 0) : 0,
    };
    for (const suscriptor of suscriptores) suscriptor(muestra);
  }
  function suscribirse(suscriptor) {
    suscriptores.add(suscriptor);
    if (!escuchando) { window.addEventListener('devicemotion', alMoverse); escuchando = true; }
    return () => {
      suscriptores.delete(suscriptor);
      if (suscriptores.size === 0 && escuchando) { window.removeEventListener('devicemotion', alMoverse); escuchando = false; }
    };
  }

  function crearInclinacion(opciones = {}) {
    const alNivelar = typeof opciones.alNivelar === 'function' ? opciones.alNivelar : () => {};
    let suaveX = 0, suaveY = 0, suaveZ = 0;
    let reposoX = 0, reposoY = 0;
    let ultimaMuestra = -Infinity;
    let hayMuestras = false;
    let esperaDesde = null;          // nivelando: desde cuándo se espera a que se asiente
    let quietaDesde = 0, quietaX = 0, quietaY = 0, quietaZ = 0;
    let clavadaDesde = null;

    function tomarReposo() {
      reposoX = suaveX; reposoY = suaveY;
      esperaDesde = null; clavadaDesde = null;
    }

    // ¿El móvil está como la pantalla? Tumbado vale siempre; en la mano, la gravedad tiene que ir
    // por el eje que en esa pantalla es «abajo» (en horizontal, el eje x del móvil).
    function posturaDeLaPantalla() {
      if (Math.abs(suaveZ) > GRAVEDAD_DE_MOVIL_TUMBADO) return true;
      const enHorizontal = giroDePantalla() % 180 !== 0;
      return enHorizontal ? Math.abs(suaveX) >= Math.abs(suaveY) : Math.abs(suaveY) >= Math.abs(suaveX);
    }

    // Lo inclinada que está respecto al reposo, en ejes del móvil y sin recortar.
    const sinRecortar = () => ({ haciaLaDerecha: -(suaveX - reposoX) / RANGO, haciaAbajo: (suaveY - reposoY) / RANGO });

    function alLlegarMuestra(muestra) {
      if (!hayMuestras) {
        // La primera muestra no se suaviza desde cero: la bola saldría disparada hasta asentarse.
        suaveX = muestra.x; suaveY = muestra.y; suaveZ = muestra.z; hayMuestras = true;
        quietaDesde = muestra.tiempo; quietaX = suaveX; quietaY = suaveY; quietaZ = suaveZ;
      } else {
        const segundos = Math.min(0.1, Math.max(0.001, muestra.tiempo - ultimaMuestra));
        const factor = 1 - Math.exp(-segundos / SEGUNDOS_DE_SUAVIZADO);
        suaveX += (muestra.x - suaveX) * factor; suaveY += (muestra.y - suaveY) * factor; suaveZ += (muestra.z - suaveZ) * factor;
      }
      ultimaMuestra = muestra.tiempo;

      if (esperaDesde !== null) {
        if (esperaDesde === 0) esperaDesde = muestra.tiempo;   // pedido antes de la primera muestra: el plazo cuenta desde aquí
        if (Math.hypot(suaveX - quietaX, suaveY - quietaY, suaveZ - quietaZ) > HOLGURA_DE_QUIETUD) {
          quietaDesde = muestra.tiempo; quietaX = suaveX; quietaY = suaveY; quietaZ = suaveZ;
        }
        const asentada = muestra.tiempo - quietaDesde >= SEGUNDOS_DE_QUIETUD && posturaDeLaPantalla();
        if (asentada || muestra.tiempo - esperaDesde > PLAZO_PARA_ASENTARSE) { tomarReposo(); alNivelar(); }
        return;
      }
      // Clavada más allá del tope un buen rato: la postura ha cambiado (se ha girado el móvil, se ha
      // sentado quien juega). Se vuelve a nivelar sola en vez de dejar la bola pegada a una pared.
      const { haciaLaDerecha, haciaAbajo } = sinRecortar();
      if (Math.hypot(haciaLaDerecha, haciaAbajo) < INCLINACION_CLAVADA) clavadaDesde = null;
      else if (clavadaDesde === null) clavadaDesde = muestra.tiempo;
      else if (muestra.tiempo - clavadaDesde > SEGUNDOS_CLAVADA_PARA_NIVELAR) inclinacion.nivelarAlAsentarse();
    }
    const dejarDeEscuchar = suscribirse(alLlegarMuestra);
    // La pantalla ha girado: quien juega va a girar el móvil detrás.
    const alGirarLaPantalla = () => inclinacion.nivelarAlAsentarse();
    if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', alGirarLaPantalla);
    else window.addEventListener('orientationchange', alGirarLaPantalla);

    const inclinacion = {
      get viva() { return hayMuestras && performance.now() / 1000 - ultimaMuestra < SEGUNDOS_SIN_MUESTRAS_PARA_DARLO_POR_MUERTO; },
      get nivelando() { return esperaDesde !== null; },
      // La postura de AHORA es «plano» (el botón de nivelar). Sin muestras aún, la primera que llegue.
      calibrar() {
        if (hayMuestras) tomarReposo(); else inclinacion.nivelarAlAsentarse();
      },
      // La postura en que el móvil se quede quieto (y como la pantalla) es «plano». Mientras tanto,
      // la inclinación es cero: la bola no se escapa.
      nivelarAlAsentarse() {
        esperaDesde = hayMuestras ? ultimaMuestra : 0;
        quietaDesde = ultimaMuestra; quietaX = suaveX; quietaY = suaveY; quietaZ = suaveZ;
        clavadaDesde = null;
      },
      // Hacia dónde cae la bola, en ejes de pantalla (x a la derecha, y hacia ABAJO) y de −1 a 1.
      vector() {
        if (!hayMuestras || esperaDesde !== null) return { x: 0, y: 0 };
        // El acelerómetro en reposo da el vector que apunta hacia ARRIBA: con el borde derecho del
        // móvil hacia abajo, x sale negativa — y la bola debe rodar a la derecha. De ahí el signo.
        const { haciaLaDerecha, haciaAbajo } = sinRecortar();
        const giro = giroDePantalla() * Math.PI / 180;
        let x = haciaLaDerecha * Math.cos(giro) + haciaAbajo * Math.sin(giro);
        let y = -haciaLaDerecha * Math.sin(giro) + haciaAbajo * Math.cos(giro);
        // Zona muerta REDONDA (con una por eje la bola se pegaría a los ejes) y tope en 1.
        const cuanto = Math.hypot(x, y);
        if (cuanto < ZONA_MUERTA) return { x: 0, y: 0 };
        const recortado = Math.min(1, (cuanto - ZONA_MUERTA) / (1 - ZONA_MUERTA));
        x *= recortado / cuanto; y *= recortado / cuanto;
        return { x, y };
      },
      parar() {
        dejarDeEscuchar();
        if (screen.orientation && screen.orientation.removeEventListener) screen.orientation.removeEventListener('change', alGirarLaPantalla);
        else window.removeEventListener('orientationchange', alGirarLaPantalla);
      },
    };
    return inclinacion;
  }

  // Llama a `alSacudirse` cuando el móvil se zarandea. Devuelve la función para dejar de escuchar.
  function alSacudir(alSacudirse) {
    const gravedad = { x: 0, y: 0, z: 0 };
    const tauDeGravedad = 1 / (2 * Math.PI * CORTE_DE_GRAVEDAD_HZ);
    let tiempoAnterior = null;
    let enCurso = false, yaDisparada = false, tiempoPorEncima = 0, ultimoMomentoAlto = -Infinity, ultimaSacudida = -Infinity;
    return suscribirse((muestra) => {
      if (tiempoAnterior === null) {
        // Primera muestra: la gravedad es, por definición, lo que se está midiendo.
        gravedad.x = muestra.x; gravedad.y = muestra.y; gravedad.z = muestra.z; tiempoAnterior = muestra.tiempo;
        return;
      }
      const intervalo = Math.min(HUECO_MAXIMO_ENTRE_MUESTRAS, Math.max(0, muestra.tiempo - tiempoAnterior));
      tiempoAnterior = muestra.tiempo;
      // Paso alto: la gravedad es la media lenta de cada eje; el movimiento es lo que sobra.
      const factor = intervalo > 0 ? 1 - Math.exp(-intervalo / tauDeGravedad) : 0;
      gravedad.x += factor * (muestra.x - gravedad.x); gravedad.y += factor * (muestra.y - gravedad.y); gravedad.z += factor * (muestra.z - gravedad.z);
      const modulo = Math.hypot(muestra.x - gravedad.x, muestra.y - gravedad.y, muestra.z - gravedad.z);
      if (modulo >= UMBRAL_DE_SACUDIDA) {
        if (!enCurso) { enCurso = true; yaDisparada = false; tiempoPorEncima = 0; }
        ultimoMomentoAlto = muestra.tiempo;
        tiempoPorEncima += intervalo;
      } else if (enCurso) {
        // El episodio se cierra solo tras un rato seguido de calma, no en cada cruce por cero.
        if (modulo >= UMBRAL_DE_SACUDIDA * FRACCION_DE_REARME) ultimoMomentoAlto = muestra.tiempo;
        else if (muestra.tiempo - ultimoMomentoAlto >= SEGUNDOS_DE_CALMA_PARA_REARMAR) enCurso = false;
      }
      if (enCurso && !yaDisparada && tiempoPorEncima >= SEGUNDOS_DE_SACUDIDA && muestra.tiempo - ultimaSacudida >= REFRACTARIO_DE_SACUDIDA) {
        yaDisparada = true; ultimaSacudida = muestra.tiempo;
        alSacudirse();
      }
    });
  }

  // Llama a `alVoltearse` con un giro rápido del móvil. Devuelve la función para dejar de escuchar.
  function alVoltear(alVoltearse) {
    let ultimoVolteo = -Infinity;
    return suscribirse((muestra) => {
      if (muestra.giro < GIRO_DE_VOLTEO || muestra.tiempo - ultimoVolteo < REFRACTARIO_DE_VOLTEO) return;
      ultimoVolteo = muestra.tiempo;
      alVoltearse();
    });
  }

  // Un toque (ms) o un patrón [vibra, pausa, vibra…]. En iPhone no existe y no pasa nada.
  // Apunta cuándo: la vibración con el bombo (juegos-comun.js) no pisa las del juego.
  let ultimaVibracionMs = -Infinity;
  const msDesdeLaUltimaVibracion = () => performance.now() - ultimaVibracionMs;
  function vibrar(patron) {
    // El 📴 de la barra de partida (juegos-comun.js) apaga también estas.
    if (window.JuegosRavero && window.JuegosRavero.vibracionActiva && !window.JuegosRavero.vibracionActiva()) return;
    ultimaVibracionMs = performance.now();
    const pasos = (Array.isArray(patron) ? patron : [patron])
      // Los índices pares vibran, los impares son pausas: un toque de menos de ~25 ms muchos motores ni lo arrancan.
      .map((milisegundos, indice) => (indice % 2 === 0 ? Math.max(VIBRACION_MINIMA_MS, Math.round(milisegundos)) : Math.round(milisegundos)));
    try {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ tipo: 'vibra', patron: pasos }));
      else if (navigator.vibrate) navigator.vibrate(pasos.length === 1 ? pasos[0] : pasos);
    } catch (_error) { /* sin vibración: el juego sigue igual */ }
  }

  // Un juego que se maneja inclinando no recibe toques: sin esto, el móvil apaga la pantalla a
  // media partida. El bloqueo se pierde al salir de la pestaña, así que se vuelve a pedir al volver.
  let bloqueoDePantalla = null;
  let quiereLaPantallaEncendida = false;
  async function pedirBloqueoDePantalla() {
    if (!quiereLaPantallaEncendida || bloqueoDePantalla || !navigator.wakeLock || document.hidden) return;
    try {
      bloqueoDePantalla = await navigator.wakeLock.request('screen');
      bloqueoDePantalla.addEventListener('release', () => { bloqueoDePantalla = null; });
    } catch (_error) { /* batería baja o navegador que no deja: no es un error del juego */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pedirBloqueoDePantalla(); });
  function mantenerPantallaEncendida(activar = true) {
    quiereLaPantallaEncendida = Boolean(activar);
    if (quiereLaPantallaEncendida) pedirBloqueoDePantalla();
    else if (bloqueoDePantalla) bloqueoDePantalla.release().catch(() => {});
  }

  window.MovilRavero = Object.freeze({ hayMovimiento, pedirPermisoDeMovimiento, porQueNoHayMovimiento, crearInclinacion, alSacudir, alVoltear, vibrar, msDesdeLaUltimaVibracion, mantenerPantallaEncendida, giroDePantalla });
})();

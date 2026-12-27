/**
 * MANDO MÓVIL — LA MAKINA: EL RELOJ DE LOS SECUENCIADORES (2026-11-23)
 * ====================================================================
 * El usuario: «¿y ideas para el mando? Él es nuestra Makina». Lo que define a una caja de ritmos o a una 303 es
 * el SECUENCIADOR: el patrón corre solo y las manos giran mandos encima. Tres instrumentos del móvil lo comparten
 * (mando-makina-ritmo.js, mando-makina-303.js y mando-makina-arpegio.js), y los tres necesitan lo mismo: saber
 * qué semicorchea viene, cuándo suena en el reloj de audio y por dónde sale.
 *
 * El móvil solo dice QUÉ hay en el patrón; el CUÁNDO se decide aquí, como en mando-dibujo.js: cada paso llegaría
 * tarde lo que tarde la red. Un hilo (Worker) despierta cada 25 ms y programa con 120 ms de anticipo los pasos que
 * entran en esa ventana; con la pestaña detrás, el hilo no se frena.
 *
 * Tres rejillas, por orden:
 *   · el directo sonando: la del planificador (nextNoteTime + playbackStepCounter, el mismo índice absoluto
 *     que lee mando-reloj.js), así el paso 0 de un patrón cae en el 1 del compás de Ravero;
 *   · la radio del mismo móvil: la de su reproductor (MandoMovil.dondeSuena().rejilla);
 *   · nada sonando: la Makina va SOLA, a su propio pulso (el tempo del panel), como una caja de ritmos encendida
 *     encima de la mesa. Así se puede preparar un patrón antes de darle al Play.
 *
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada; y sin un patrón que tocar,
 * el hilo no existe.
 */
(function () {
  'use strict';

  const ANTICIPO_S = 0.12;
  const MS_ENTRE_VUELTAS = 25;
  const PASOS_POR_COMPAS = 16;
  const BPM_SIN_MUSICA = 120;

  const oyentes = new Map();   // nombre → { alPaso({ paso, pasoEnCompas, compas, cuando, duracion, ctx, enRadio }), anticipoEnLaRadio, ctx, ultimoCuando }
  let hilo = null;
  let ultimoPaso = null;
  let rejillaAnterior = '';
  let origenLibre = null;      // tiempo de audio del paso 0 de la Makina sola

  function puente() { return window.MandoMovil; }

  /** El contexto que suena y la salida de los instrumentos: la del directo o, con la radio puesta, la suya. */
  function donde() {
    const p = puente();
    const lugar = p && typeof p.dondeSuena === 'function' ? p.dondeSuena() : null;
    if (lugar && lugar.enRadio) return lugar;
    return { ctx: (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null, enRadio: false, salida: null, rejilla: null };
  }

  function bpmDelPanel() {
    const estado = window.state || (typeof state !== 'undefined' ? state : null);
    const bpm = Number(estado && (estado.bpm || estado.tempo));
    return bpm >= 40 && bpm <= 300 ? bpm : BPM_SIN_MUSICA;
  }

  /** { origen, duracion, tipo }: el tiempo de audio del paso absoluto 0 y lo que dura un paso; null si no hay reloj. */
  function rejilla(lugar) {
    const ctx = lugar.ctx;
    if (!ctx) return null;
    if (lugar.enRadio) {
      if (!lugar.rejilla || !(lugar.rejilla.paso > 0)) return null;
      origenLibre = null;
      return { origen: lugar.rejilla.ancla, duracion: lugar.rejilla.paso, tipo: 'radio' };
    }
    const estado = window.state || (typeof state !== 'undefined' ? state : null);
    const proximo = Number(estado && estado.nextNoteTime);
    const pasoDelMotor = Number(estado && estado.playbackStepCounter);
    const duracion = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (estado && estado.playing === true && Number.isFinite(proximo) && Number.isFinite(pasoDelMotor) && duracion > 0) {
      origenLibre = null;
      return { origen: proximo - pasoDelMotor * duracion, duracion, tipo: 'directo' };
    }
    // Sin música: la Makina sola, a semicorcheas del tempo del panel. El origen se fija al empezar y se mueve
    // si cambia el tempo, de forma que el paso que suena no salte.
    const duracionLibre = 60 / bpmDelPanel() / 4;
    if (!origenLibre || Math.abs(origenLibre.duracion - duracionLibre) > 1e-6) {
      const ahora = ctx.currentTime + ANTICIPO_S;
      const pasoActual = origenLibre ? Math.floor((ahora - origenLibre.origen) / origenLibre.duracion) : 0;
      origenLibre = { origen: ahora - pasoActual * duracionLibre, duracion: duracionLibre };
    }
    return { origen: origenLibre.origen, duracion: origenLibre.duracion, tipo: 'sola' };
  }

  function avisarDelPaso(nombre, oyente, momento) {
    try { oyente.alPaso(momento); } catch (error) { window.RedDeFallos?.avisar(error, 'la Makina del mando: ' + nombre); }
  }

  /**
   * CON LA RADIO, CADA INSTRUMENTO CON SU ADELANTO (12-24): montar un trozo para el hilo hasta medio segundo y con los
   * 120 ms de siempre la caja de ritmos perdía golpes. Ella va 0,6 s por delante; el arpegio y la 303 no, que se tocan
   * con los dedos y se notaría. Cada trozo cuenta sus pasos desde cero y lleva su tempo, así que se recorren el que
   * suena y el que viene, y lo ya repartido se sabe por su hora y no por su número.
   */
  function vueltaEnLaRadio(lugar) {
    const { ctx, rejilla: actual } = lugar;
    const ahora = ctx.currentTime;
    const trozos = [{ ancla: actual.ancla, paso: actual.paso, fin: actual.siguiente ? actual.siguiente.ancla : Infinity }];
    if (actual.siguiente && actual.siguiente.paso > 0) trozos.push({ ...actual.siguiente, fin: Infinity });
    for (const [nombre, oyente] of oyentes) {
      if (oyente.ctx !== ctx) { oyente.ctx = ctx; oyente.ultimoCuando = -Infinity; }
      const limite = ahora + oyente.anticipoEnLaRadio;
      for (const trozo of trozos) {
        const desde = Math.max(ahora, oyente.ultimoCuando + trozo.paso / 2);
        for (let paso = Math.ceil((desde - trozo.ancla) / trozo.paso); ; paso += 1) {
          const cuando = trozo.ancla + paso * trozo.paso;
          if (cuando > limite || cuando > trozo.fin - trozo.paso / 2) break;
          if (trozo !== trozos[0] && paso < 0) continue;   // antes de que empiece manda el que suena
          oyente.ultimoCuando = cuando;
          avisarDelPaso(nombre, oyente, {
            paso,
            pasoEnCompas: ((paso % PASOS_POR_COMPAS) + PASOS_POR_COMPAS) % PASOS_POR_COMPAS,
            compas: Math.floor(paso / PASOS_POR_COMPAS),
            cuando,
            duracion: trozo.paso,
            ctx,
            enRadio: true,
            sola: false,
          });
        }
      }
    }
  }

  function vuelta() {
    if (!oyentes.size) { parar(); return; }
    const lugar = donde();
    const ctx = lugar.ctx;
    const reloj = ctx ? rejilla(lugar) : null;
    if (!reloj || ctx.state !== 'running') { ultimoPaso = null; return; }
    const hasta = Math.floor((ctx.currentTime + ANTICIPO_S - reloj.origen) / reloj.duracion);
    if (reloj.tipo === 'radio') { ultimoPaso = null; rejillaAnterior = 'radio'; vueltaEnLaRadio(lugar); return; }
    // Recién empezado, otra rejilla (Play, la radio cambió de trozo) o un salto: se sigue desde ahora.
    if (ultimoPaso === null || reloj.tipo !== rejillaAnterior || hasta < ultimoPaso || hasta - ultimoPaso > PASOS_POR_COMPAS) {
      ultimoPaso = hasta - 1;
    }
    rejillaAnterior = reloj.tipo;
    for (let paso = ultimoPaso + 1; paso <= hasta; paso += 1) {
      const cuando = reloj.origen + paso * reloj.duracion;
      if (cuando < ctx.currentTime) continue;
      const momento = {
        paso,
        pasoEnCompas: ((paso % PASOS_POR_COMPAS) + PASOS_POR_COMPAS) % PASOS_POR_COMPAS,
        compas: Math.floor(paso / PASOS_POR_COMPAS),
        cuando,
        duracion: reloj.duracion,
        ctx,
        enRadio: lugar.enRadio === true,
        sola: reloj.tipo === 'sola',
      };
      for (const [nombre, oyente] of oyentes) avisarDelPaso(nombre, oyente, momento);
    }
    ultimoPaso = Math.max(ultimoPaso, hasta);
  }

  function parar() {
    if (hilo) hilo.terminate();
    hilo = null;
    ultimoPaso = null;
    origenLibre = null;
  }

  function suscribir(nombre, alPaso, { anticipoEnLaRadio = ANTICIPO_S } = {}) {
    const deAntes = oyentes.get(nombre);   // volver a apuntarse no repite lo ya repartido
    oyentes.set(nombre, { alPaso, anticipoEnLaRadio, ctx: deAntes ? deAntes.ctx : null, ultimoCuando: deAntes ? deAntes.ultimoCuando : -Infinity });
    if (hilo) return;
    const fuente = `setInterval(() => postMessage(0), ${MS_ENTRE_VUELTAS});`;
    hilo = new Worker(URL.createObjectURL(new Blob([fuente], { type: 'text/javascript' })));
    hilo.onmessage = () => {
      try { vuelta(); } catch (error) { window.RedDeFallos?.avisar(error, 'el reloj de la Makina'); parar(); }
    };
  }

  function soltar(nombre) {
    oyentes.delete(nombre);
    if (!oyentes.size) parar();
  }

  // Una salida por contexto y por instrumento: al máster (o a la entrada de la radio), con un poco de reverb.
  const salidas = new Map();   // nombre → { ctx, nodo }
  function salida(nombre, ctx, envioALaReverb) {
    const guardada = salidas.get(nombre);
    if (guardada && guardada.ctx === ctx) return guardada.nodo;
    const p = puente();
    const nodo = p && p.continuo && typeof p.continuo.salida === 'function' ? p.continuo.salida(ctx, envioALaReverb) : null;
    if (!nodo) return null;
    salidas.set(nombre, { ctx, nodo });
    return nodo;
  }

  /** Con la música parada el transporte cierra el máster: la Makina sola lo abre como el teclado del móvil. */
  function abrirSiNoHayMusica(ctx) {
    const teclado = window.MandoTecladoSonido;
    if (teclado && typeof teclado.abrirSalidaSinMusica === 'function') teclado.abrirSalidaSinMusica(ctx);
  }

  /** Lo que cada patrón del móvil hace sitio: un aporte por instrumento, como el bajo del mando (MandoMovil.aportes). */
  function apartar(clave, grupos, ctx) {
    const p = puente();
    if (!p) return;
    p.aportes = p.aportes || {};
    if (p.aportes[clave]) return;
    p.aportes[clave] = grupos;
    if (window.MandoDesvio && typeof window.MandoDesvio.asegurarDesvioEnvios === 'function') window.MandoDesvio.asegurarDesvioEnvios(ctx);
  }
  function devolver(clave) {
    const p = puente();
    if (p && p.aportes) delete p.aportes[clave];
  }

  /** La escala que suena ({ tonica, grados }) o la mayor de Do mientras no se sepa. */
  function escalaViva() {
    const instrumento = window.MandoInstrumento;
    const escala = instrumento && typeof instrumento.escalaViva === 'function' ? instrumento.escalaViva() : null;
    if (escala && Array.isArray(escala.grados) && escala.grados.length) return escala;
    return { tonica: 0, grados: [0, 2, 4, 5, 7, 9, 11] };
  }

  /** El acorde que suena (0..11, raíz primero) o el de reposo de la tonalidad, el mismo que el bajo y el omnichord. */
  function acordeVivo() {
    const voz = puente() && puente().voz;
    if (!voz) return null;
    try {
      const acorde = typeof voz.acorde === 'function' ? voz.acorde() : null;
      if (acorde && acorde.length) return acorde;
      return typeof voz.notasDelRobot === 'function' ? voz.notasDelRobot().slice(0, -1).map((nota) => ((nota % 12) + 12) % 12) : null;
    } catch (_error) {
      return null;   // sin tonalidad todavía
    }
  }

  /** El origen de un mensaje: el id del móvil que lo firmó. */
  function origenDe(dato) {
    return (dato && dato.origen && dato.origen.id) || (dato && dato.de) || 'mando';
  }

  function iniciar() {
    const p = puente();
    if (!p) return;
    p.makina = { suscribir, soltar, donde, salida, abrirSiNoHayMusica, apartar, devolver, escalaViva, acordeVivo, origenDe, PASOS_POR_COMPAS, corriendo: () => Boolean(hilo) };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

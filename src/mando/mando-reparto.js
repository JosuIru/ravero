/**
 * MANDO MÓVIL — el REPARTO DE PISTAS entre ordenadores, lado del máster (2026-10-05)
 * ===================================================================================
 * Otro ordenador abre Ravero como SEGUIDOR (mando-seguidor.js, `?seguir=`) y dice qué grupos toca:
 * batería, bajo, armonía o melodía. Desde ese momento este Ravero sigue componiendo TODO, pero las
 * notas de esos grupos no las toca: las manda al seguidor, cada una con la hora a la que SALE por
 * la tarjeta de aquí (mando-reloj.js). El seguidor, con el reloj común, la toca en ese instante.
 * Viajan NOTAS, no audio: unos bytes por nota, y cada ordenador pone su sonido y su potencia.
 *
 * DÓNDE SE INTERCEPTA (mapa del 05-10): los embudos por los que pasa casi todo preguntan, con un
 * gancho de una línea al principio, a notas-compartidas.js, y este reparto es uno de sus oyentes:
 *   · triggerInstrumentOneShotAt (src/instruments/trigger-one-shot.js) → desviaNota: bajo con clip,
 *     acordes, pads, lead, riffs, la pista «instrument». Medido en techno: ve las MISMAS notas que
 *     el registro interno quienSono.
 *   · triggerKick / Snare / Hat / Clap (src/audio/trigger-*.js) → desviaGolpe: la batería, también
 *     los golpes fantasma y de cadencia.
 * Sin seguidor, el gancho devuelve false en la primera línea; sin mando, MandoMovil ni existe.
 * NO pasan por ahí (y siguen sonando en el máster): percusiones de género sueltas (tabla, jungle,
 * electrónica), crash de transición, toms y crash de banda, risers, vocal chops, el bajo de
 * patrón sin clip (triggerBass) y los osciladores continuos (theremin).
 *
 * QUIÉN PUEDE SER SEGUIDOR: una pantalla que entró con la llave del ANFITRIÓN (el relé lo firma en
 * `origen.llave`). Con la de invitados no: si no, cualquiera con el QR de la fiesta podría dejar
 * al máster sin batería.
 *
 * Las notas salen en LOTES, uno por vuelta del planificador (el planificador va 120-240 ms por delante
 * del audio: hay margen para la red). Un lote grande se parte para no pasar del tope de mensaje del relé.
 *
 * §0: inerte hasta que el mando se enciende y, aun encendido, hasta que llega un seguidor.
 */
(function () {
  'use strict';

  const GRUPOS = ['bateria', 'bajo', 'armonia', 'melodia'];
  const NOTAS_POR_MENSAJE = 40; // solo de respaldo: los lotes se parten por tamaño (notas-compartidas.js)

  /** id de la pantalla seguidora → Set de grupos que toca. */
  const seguidores = new Map();
  const lotes = new Map(); // id → notas pendientes de enviar
  /** id → dónde está en la sala, si es un altavoz del sonido envolvente (mando-envolvente.js). */
  const altavoces = new Map();
  /** Los altavoces que SUMAN (móviles, 06-10): su parte se añade, no se le quita al máster. */
  const altavocesQueSuman = new Set();
  /**
   * id → grupos de los que recibe una COPIA (06-10, el grabador de pistas: mando-grabador.js). A
   * diferencia de un seguidor, no se los quita al máster: aquí siguen sonando, y allí se graban.
   */
  const copias = new Map();
  /**
   * id → grupos que SUMA (06-10, el móvil en la red: mando-seguidor.js `suma`). Recibe la misma copia que
   * un grabador, pero la TOCA: el máster sigue sonando entero y el móvil añade su sonido desde otro
   * sitio de la sala. Aparte de `copias` para que «grabar» no le hable y Conectados no lo llame grabador.
   */
  const sumas = new Map();
  let loteEnCamino = false;
  const cuentas = { enviadas: 0, lotes: 0, golpes: {} };

  /** A qué grupo pertenece una pista, por su nombre: vive en notas-compartidas.js (lo comparte con las quedadas). */
  const grupoDePista = (pista) => window.NotasCompartidas.grupoDePista(pista);

  /** El seguidor que toca este grupo (el primero que lo pidió), o null: suena aquí. */
  /**
   * El seguidor que toca este grupo: el ÚLTIMO que lo pidió (06-10, revisión). Con «el primero», un
   * portátil que perdía la wifi sin cerrar el socket y volvía como otro número seguía perdiendo las
   * notas en el socket muerto hasta que el relé lo diera por cerrado (minutos).
   */
  function seguidorDe(grupo) {
    let elegido = null;
    for (const [id, grupos] of seguidores) if (grupos.has(grupo)) elegido = id;
    return elegido;
  }

  function apuntar(id, nota) {
    if (!lotes.has(id)) lotes.set(id, []);
    lotes.get(id).push(nota);
    cuentas.enviadas += 1;
    // Al acabar la vuelta del planificador (una microtarea), no con un temporizador: con la pestaña de
    // Ravero OCULTA, Chrome deja los temporizadores en uno por segundo y las notas llegaban hasta 954 ms
    // tarde (medido en vivo el 05-10: «2 tarde, 10 perdidas»). Las microtareas no se frenan, y una
    // vuelta del planificador ya junta todos los pasos que programa.
    if (!loteEnCamino) {
      loteEnCamino = true;
      queueMicrotask(vaciarSiToca);
    }
  }

  // LOTES DE ~100 ms (06-10, la cuota del relé). Cada mensaje que LLEGA al relé de la nube cuenta para el
  // plan gratuito de Cloudflare, y salía uno por vuelta del planificador y receptor: medido con 3 móviles,
  // 20,5 mensajes/s con 1,3 notas cada uno. Las notas salen con 600 ms de adelanto (asegurarAdelanto), así
  // que esperar 100 ms a juntar las de varias vueltas no pone a ninguna en peligro; aun así, una nota que
  // ya va con menos de URGENTE_MS de margen hace salir el lote en el acto. La espera va en un temporizador,
  // pero cada vuelta del planificador vuelve a mirar (microtarea): con la pestaña oculta y los temporizadores
  // espaciados, el lote sale igual en cuanto una nota se acerca. Knob: window.REPARTO_LOTE_MS (0 = como antes).
  const URGENTE_MS = 350;
  let ultimoVaciado = 0;
  let temporizadorDeLote = 0;

  function hayNotaUrgente() {
    const ahora = performance.timeOrigin + performance.now();
    for (const notas of lotes.values()) for (const nota of notas) if (Number(nota.h) - ahora < URGENTE_MS) return true;
    return false;
  }

  function vaciarSiToca() {
    loteEnCamino = false;
    const esperaMs = Number.isFinite(Number(window.REPARTO_LOTE_MS)) ? Math.max(0, Number(window.REPARTO_LOTE_MS)) : 100;
    const desdeElUltimo = performance.now() - ultimoVaciado;
    if (esperaMs === 0 || desdeElUltimo >= esperaMs || hayNotaUrgente()) {
      vaciarLotes();
      return;
    }
    if (!temporizadorDeLote) temporizadorDeLote = setTimeout(vaciarLotes, esperaMs - desdeElUltimo);
  }

  function vaciarLotes() {
    loteEnCamino = false;
    if (temporizadorDeLote) {
      clearTimeout(temporizadorDeLote);
      temporizadorDeLote = 0;
    }
    ultimoVaciado = performance.now();
    const puente = window.MandoMovil;
    // UN MENSAJE PARA VARIOS (06-10): los receptores con el MISMO lote (móviles que suman los mismos grupos,
    // un seguidor y su grabador…) comparten mensaje con `para: [lista]`; el relé lo reparte, y repartir no
    // cuenta para la cuota. Solo si el relé dice que lo entiende (presencia `paraVarios`): uno viejo lo
    // mandaría a todos. El envolvente da a cada altavoz su propia fuerza, así que esos lotes van aparte solos.
    const porContenido = new Map();
    for (const [id, notas] of lotes) {
      const clave = puente.releParaVarios === true ? JSON.stringify(notas) : id;
      if (!porContenido.has(clave)) porContenido.set(clave, { ids: [], notas });
      porContenido.get(clave).ids.push(id);
    }
    for (const { ids, notas } of porContenido.values()) {
      // Por TAMAÑO, no por número (06-10, revisión): 60 notas con sus opciones pasaban de los 16 KB del
      // relé de la nube, que tira el mensaje sin avisar (las e2e no lo veían: el relé local no tiene tope).
      const partes = window.NotasCompartidas ? window.NotasCompartidas.partirPorTamano(notas) : [notas.slice(0, NOTAS_POR_MENSAJE)];
      for (const parte of partes) {
        puente.enviar({ v: 1, tipo: 'notas', para: ids.length === 1 ? ids[0] : ids, notas: parte });
        cuentas.lotes += 1;
      }
    }
    lotes.clear();
  }

  function horaDe(tiempoAudio) {
    const reloj = window.MandoMovil && window.MandoMovil.reloj;
    const hora = reloj ? reloj.horaDeSalida(Number(tiempoAudio)) : null;
    return Number.isFinite(hora) ? Math.round(hora * 10) / 10 : null;
  }

  /** Solo los ajustes simples de la nota (números, textos, sí/no): lo demás no viaja (notas-compartidas.js). */
  function opcionesQueViajan(opciones) {
    return window.NotasCompartidas ? window.NotasCompartidas.opcionesQueViajan(opciones) : {};
  }

  // MÁS ADELANTO MIENTRAS HAY SEGUIDOR (05-10, en vivo: «2 tarde, 10 perdidas, peor 954 ms»). Una nota
  // sale cuando el planificador la programa, 0,12-0,25 s antes de sonar; por el relé de la nube ese
  // margen se queda corto a ratos (medido: mensajes que llegaban 9 ms antes de su compás). Con 0,6 s la
  // red puede atascarse medio segundo sin que se pierda nada. Los perfiles de rendimiento lo reescriben
  // al cambiar: se reafirma con cada nota desviada, y se devuelve el de antes cuando no queda seguidor.
  const ADELANTO_CON_SEGUIDOR_S = 0.6;
  // EL ADELANTO SE ESTIRA SI A ALGUIEN NO LE LLEGA (2026-10-10, el usuario con el móvil de altavoz y unos
  // cascos Bluetooth: «150 tocadas, 14 tarde y 300 perdidas»). Los 0,6 s dan para la red, pero el
  // Bluetooth añade 0,2-0,5 s de salida, y la nota tiene que llegar ANTES de que el móvil tenga que
  // soltarla al aparato. Cada seguidor cuenta cada 2 s con cuánto margen le llegan sus notas (lo más
  // justo de los últimos 4 s; negativo = tarde) y el adelanto sube lo que falte hasta MARGEN_DESEADO_MS,
  // con tope; tras cada cambio se espera a que lleguen notas del adelanto nuevo antes de volver a
  // juzgar (las que ya iban de camino salieron con el viejo). Si sobra mucho, baja poco a poco, nunca
  // por debajo de los 0,6 s de siempre. Se paga en que el máster responde con ese retraso a los gestos.
  const ADELANTO_MAXIMO_S = 1.5;
  const MARGEN_DESEADO_MS = 120;
  const MARGEN_QUE_SOBRA_MS = 600;
  const BAJADA_SI_SOBRA_S = 0.05;
  const ESPERA_TRAS_CAMBIO_MS = 3000;
  const margenesDeLosSeguidores = new Map(); // id → { margenMs, cuando }
  let adelantoObjetivo = ADELANTO_CON_SEGUIDOR_S;
  let ultimoCambioDeAdelanto = 0;
  let adelantoAnterior = null;
  let adelantoPuesto = null;
  function asegurarAdelanto() {
    const st = typeof state !== 'undefined' ? state : null;
    if (!st || Number(st.scheduleAhead) === adelantoObjetivo) return;
    // Un perfil de rendimiento puede haber puesto más: solo se sube por encima, o se ajusta lo que puso este módulo.
    if (Number(st.scheduleAhead) > adelantoObjetivo && Number(st.scheduleAhead) !== adelantoPuesto) return;
    if (adelantoAnterior === null) adelantoAnterior = Number(st.scheduleAhead) || 0.12;
    st.scheduleAhead = adelantoObjetivo;
    adelantoPuesto = adelantoObjetivo;
  }
  function devolverAdelanto() {
    const st = typeof state !== 'undefined' ? state : null;
    if (st && adelantoAnterior !== null && Number(st.scheduleAhead) === adelantoPuesto) st.scheduleAhead = adelantoAnterior;
    adelantoAnterior = null;
    adelantoPuesto = null;
    adelantoObjetivo = ADELANTO_CON_SEGUIDOR_S;
    margenesDeLosSeguidores.clear();
  }
  /** Un seguidor cuenta con cuánto margen le llegan las notas (mando-seguidor.js, cada 2 s mientras suena). */
  function alMargen(dato) {
    const origen = dato.origen || {};
    const margenMs = Number(dato.margenMs);
    if (typeof origen.id !== 'string' || !Number.isFinite(margenMs)) return;
    // Solo cuenta el margen de quien recibe notas de aquí y entró con la llave del anfitrión (2026-11-03): con la de invitados,
    // cualquier pantalla podía subir el adelanto de todo el mando a 1,5 s.
    // Y el ALTAVOZ ENVOLVENTE (2026-11-16, el usuario: «en el envolvente, con el móvil, muchos cortes»): un móvil altavoz
    // se anuncia SIN grupos (solo en `altavoces`) y ese filtro tiraba su margen. El máster nunca estiraba por él: con la
    // red del móvil y el Bluetooth, sus notas llegaban tarde y se tiraban. Medido en e2e-movil-envolvente (fase A).
    if (origen.llave !== 'anfitrion' || !(seguidores.has(origen.id) || copias.has(origen.id) || sumas.has(origen.id) || altavoces.has(origen.id))) return;
    const ahora = Date.now();
    margenesDeLosSeguidores.set(origen.id, { margenMs, cuando: ahora });
    if (adelantoPuesto === null || ahora - ultimoCambioDeAdelanto < ESPERA_TRAS_CAMBIO_MS) return;
    let peor = Infinity;
    for (const [id, medida] of margenesDeLosSeguidores) {
      if (ahora - medida.cuando > 10000) margenesDeLosSeguidores.delete(id);
      else peor = Math.min(peor, medida.margenMs);
    }
    if (!Number.isFinite(peor)) return;
    let nuevo = adelantoObjetivo;
    if (peor < MARGEN_DESEADO_MS) nuevo = adelantoObjetivo + (MARGEN_DESEADO_MS - peor) / 1000;
    else if (peor > MARGEN_QUE_SOBRA_MS) nuevo = adelantoObjetivo - BAJADA_SI_SOBRA_S;
    nuevo = Math.round(Math.min(ADELANTO_MAXIMO_S, Math.max(ADELANTO_CON_SEGUIDOR_S, nuevo)) * 100) / 100;
    if (nuevo === adelantoObjetivo) return;
    adelantoObjetivo = nuevo;
    ultimoCambioDeAdelanto = ahora;
    asegurarAdelanto();
  }

  /** Los grabadores que quieren una copia de este grupo. */
  function copiasDe(grupo) {
    const ids = [];
    for (const [id, grupos] of copias) if (grupos.has(grupo)) ids.push(id);
    for (const [id, grupos] of sumas) if (grupos.has(grupo)) ids.push(id);
    return ids;
  }

  /** ¿Alguien recibe notas de este Ravero? (seguidores que ceden, grabadores o móviles que suman). */
  function hayReceptores() {
    return seguidores.size > 0 || copias.size > 0 || sumas.size > 0;
  }

  /** Gancho de triggerInstrumentOneShotAt: true si la nota viaja a un seguidor (y aquí no suena). */
  function desviaNota(midi, time, duration, velocity, opciones) {
    if (!hayReceptores() || opciones._capaApilada) return false;
    // Con la sala caída (un bache), aquí suena todo: desviar sería perder las notas (segunda revisión).
    if (window.MandoMovil && typeof window.MandoMovil.conectado === 'function' && !window.MandoMovil.conectado()) return false;
    asegurarAdelanto();
    const grupo = grupoDePista(opciones.trackId || opciones.track);
    const id = seguidorDe(grupo);
    const grabadores = copiasDe(grupo);
    const hora = id || grabadores.length ? horaDe(time) : null;
    if (hora === null) return false;
    const nota = { k: 'n', h: hora, m: midi, d: duration, v: velocity, o: opcionesQueViajan(opciones) };
    for (const grabador of grabadores) apuntar(grabador, nota);
    if (!id) return false; // solo copias: aquí sigue sonando
    apuntar(id, nota);
    return true;
  }

  /** Gancho de triggerKick/Snare/Hat/Clap: true si el golpe viaja a un seguidor. */
  function desviaGolpe(pista, time, velocity, extra) {
    if (!hayReceptores()) return false;
    // Con la sala caída (un bache), aquí suena todo: desviar sería perder las notas (segunda revisión).
    if (window.MandoMovil && typeof window.MandoMovil.conectado === 'function' && !window.MandoMovil.conectado()) return false;
    asegurarAdelanto();
    const id = seguidorDe('bateria');
    const grabadores = copiasDe('bateria');
    const hora = id || grabadores.length ? horaDe(time) : null;
    if (hora === null) return false;
    const nota = { k: pista, h: hora, v: velocity };
    if (typeof extra === 'number') nota.x = extra;
    else if (extra && typeof extra === 'object') nota.x = opcionesQueViajan(extra);
    for (const grabador of grabadores) apuntar(grabador, nota);
    if (!id) return false;
    apuntar(id, nota);
    cuentas.golpes[pista] = (cuentas.golpes[pista] || 0) + 1;
    return true;
  }

  /** Una pantalla dice que es seguidora y qué toca (o que deja de tocar: grupos vacíos). */
  // CADUCAR AL QUE CALLA (06-10, segunda revisión). El seguidor se anuncia cada 10 s; si un portátil
  // cierra la tapa o pierde la wifi sin cerrar el socket, el relé de la nube no se entera en minutos y
  // el máster seguía mandándole la batería, que no sonaba en ningún sitio. A los 30 s sin anuncio, fuera.
  const CADUCA_SIN_ANUNCIO_MS = 30000;
  const ultimoAnuncio = new Map(); // id → Date.now() de su último anuncio (con grupos o sin ellos)
  // LAS PISTAS VUELVEN AL MÁSTER EN SEGUNDOS (06-10, el usuario: «cuando comparto pistas con otro ordenador y
  // ese ordenador se desconecta, ¿puedes hacer que esas pistas retornen al máster?»). Volvían, pero solo con
  // la presencia del relé (la nube tarda minutos en dar por muerto un socket sin cerrar: wifi caída, tapa
  // cerrada) o a los 30 s sin anuncio: medio minuto, como poco, sin batería en ningún sitio. Un seguidor
  // manda un eco del reloj cada 2 s (mando-seguidor.js); tres sin llegar y sus grupos vuelven aquí. No se le
  // olvida: con su siguiente anuncio (cada 10 s) los recupera. Solo a los seguidores que SE QUEDAN grupos:
  // una copia (grabador, móvil que suma) no deja nada mudo si se va, y a un grabador callado y oculto Chrome
  // le espacia los temporizadores hasta un minuto. Knob: window.SEGUIDOR_CADUCA_MS (0 = como antes).
  const SEGUIDOR_SIN_SENAL_MS = 6500;
  const ultimaSenal = new Map(); // id → Date.now() de su último mensaje de cualquier tipo (eco incluido)

  /** Cualquier mensaje de una pantalla conocida es señal de vida (mando-puente.js lo llama con cada uno). */
  function latido(id) {
    if (typeof id === 'string' && ultimoAnuncio.has(id)) ultimaSenal.set(id, Date.now());
  }

  function caducarCallados() {
    const ahora = Date.now();
    let cambio = false;
    const sinSenalMs = Number.isFinite(Number(window.SEGUIDOR_CADUCA_MS)) ? Number(window.SEGUIDOR_CADUCA_MS) : SEGUIDOR_SIN_SENAL_MS;
    if (sinSenalMs > 0) {
      for (const id of Array.from(seguidores.keys())) {
        const ultima = Math.max(ultimoAnuncio.get(id) || 0, ultimaSenal.get(id) || 0);
        if (ahora - ultima <= sinSenalMs) continue;
        seguidores.delete(id); // sus grupos vuelven a sonar aquí desde la siguiente nota
        lotes.delete(id);
        cuentas.devueltas = (cuentas.devueltas || 0) + 1;
        cambio = true;
      }
    }
    for (const [id, cuando] of Array.from(ultimoAnuncio.entries())) {
      if (ahora - cuando <= CADUCA_SIN_ANUNCIO_MS) continue;
      ultimoAnuncio.delete(id);
      ultimaSenal.delete(id);
      if (seguidores.delete(id)) cambio = true;
      lotes.delete(id);
      altavoces.delete(id);
      altavocesQueSuman.delete(id);
      copias.delete(id);
      if (sumas.delete(id)) cambio = true;
    }
    if (cambio && !hayReceptores() && altavoces.size === 0) devolverAdelanto();
    if (cambio) contarAcuseATodos();
  }

  /** Quién toca qué, a TODOS los seguidores (segunda revisión): el que pierde un grupo se entera. */
  function contarAcuseATodos() {
    const quien = quienTocaQue();
    for (const id of ultimoAnuncio.keys()) {
      const grupos = seguidores.get(id);
      window.MandoMovil.enviar({ v: 1, tipo: 'seguidor-acuse', para: id, grupos: grupos ? Array.from(grupos) : [], quien: quien, tu: id });
    }
  }

  function alSeguidor(dato) {
    const origen = dato.origen || {};
    if (origen.llave !== 'anfitrion' || typeof origen.id !== 'string') return; // ni invitados ni relés de antes
    // EL QUE VUELVE CON OTRO NÚMERO (2026-11-16): un aparato que reconecta dice quién era; el de antes se olvida ya, en
    // vez de seguir recibiendo notas por un socket muerto (y, si era un altavoz, quedarse con su parte de la armonía)
    // hasta que el relé lo cierre. Solo pantallas con la llave del anfitrión llegan aquí.
    if (typeof dato.antes === 'string' && dato.antes !== origen.id) olvidar(dato.antes);
    ultimoAnuncio.set(origen.id, Date.now());
    ultimaSenal.set(origen.id, Date.now());
    // Un altavoz del envolvente solo se apunta con el reloj medido y el audio en marcha (lo decide él).
    if (typeof dato.altavoz === 'string' && dato.altavoz.length <= 40) altavoces.set(origen.id, dato.altavoz);
    else altavoces.delete(origen.id);
    if (dato.suma === true && altavoces.has(origen.id)) altavocesQueSuman.add(origen.id);
    else altavocesQueSuman.delete(origen.id);
    const grupos = new Set((Array.isArray(dato.grupos) ? dato.grupos : []).filter((grupo) => GRUPOS.indexOf(grupo) >= 0));
    // Un móvil que SUMA: copia que se toca, sin quitarle nada a nadie (ni al máster ni a otro seguidor).
    if (dato.suma === true) {
      seguidores.delete(origen.id);
      copias.delete(origen.id);
      if (grupos.size > 0) sumas.set(origen.id, grupos);
      else sumas.delete(origen.id);
      if (hayReceptores() || altavoces.size > 0) asegurarAdelanto();
      else devolverAdelanto();
      contarAcuseATodos();
      return;
    }
    sumas.delete(origen.id);
    // Un grabador pide COPIA: no le quita nada a nadie (ni al máster ni a otro seguidor).
    if (dato.copia === true) {
      seguidores.delete(origen.id);
      if (grupos.size > 0) copias.set(origen.id, grupos);
      else copias.delete(origen.id);
      if (copias.size > 0) asegurarAdelanto();
      contarAcuseATodos();
      return;
    }
    copias.delete(origen.id);
    // Al final del orden solo si es nuevo o cambia de grupos: el seguidor se reanuncia cada pocos
    // segundos, y si cada anuncio lo moviera, dos que piden lo mismo se lo irían quitando por turnos.
    const antes = seguidores.get(origen.id);
    const igual = antes && antes.size === grupos.size && Array.from(grupos).every((grupo) => antes.has(grupo));
    if (!igual) {
      seguidores.delete(origen.id);
      if (grupos.size > 0) seguidores.set(origen.id, grupos);
    }
    if (hayReceptores() || altavoces.size > 0) asegurarAdelanto();
    else devolverAdelanto();
    contarAcuseATodos();
  }

  /**
   * GRABAR LAS PISTAS (06-10): a todos los grabadores, empezar (o parar) en el 1 del mismo compás, con
   * la hora de SALIDA de ese 1. Cada uno empieza en esa muestra exacta: las pistas salen alineadas.
   * Un compás con medio segundo de margen como mínimo, para que el mensaje llegue antes.
   */
  let grabando = false;
  function grabar(empezar) {
    const ctx = window.audioCtx;
    const notas = window.NotasCompartidas;
    if (!ctx || !notas || copias.size === 0) return false;
    const compas = notas.compasDeTiempo(ctx.currentTime + 0.5);
    if (compas === null) return false;
    const tiempo = notas.tiempoDeCompas(Math.floor(compas) + 1);
    const hora = tiempo === null ? null : horaDe(tiempo);
    if (hora === null) return false;
    grabando = empezar !== false;
    for (const id of copias.keys()) window.MandoMovil.enviar({ v: 1, tipo: 'graba', para: id, accion: grabando ? 'empieza' : 'para', hora: hora });
    return true;
  }

  /** Quién toca cada grupo: el último que lo pidió (seguidorDe). */
  function quienTocaQue() {
    const reparto = {};
    for (const grupo of GRUPOS) reparto[grupo] = seguidorDe(grupo);
    return reparto;
  }

  function olvidar(id) {
    ultimoAnuncio.delete(id);
    ultimaSenal.delete(id);
    seguidores.delete(id);
    lotes.delete(id);
    altavoces.delete(id);
    altavocesQueSuman.delete(id);
    copias.delete(id);
    sumas.delete(id);
    margenesDeLosSeguidores.delete(id);
  }

  /** Con cada presencia: el seguidor que se ha ido devuelve sus pistas a este Ravero. */
  function alQuedan(ids) {
    for (const id of Array.from(seguidores.keys())) {
      if (ids.indexOf(id) < 0) {
        seguidores.delete(id);
        lotes.delete(id);
      }
    }
    for (const id of Array.from(ultimoAnuncio.keys())) if (ids.indexOf(id) < 0) ultimoAnuncio.delete(id);
    for (const id of Array.from(ultimaSenal.keys())) if (ids.indexOf(id) < 0) ultimaSenal.delete(id);
    for (const id of Array.from(altavoces.keys())) if (ids.indexOf(id) < 0) altavoces.delete(id);
    for (const id of Array.from(altavocesQueSuman)) if (ids.indexOf(id) < 0) altavocesQueSuman.delete(id);
    for (const id of Array.from(copias.keys())) if (ids.indexOf(id) < 0) copias.delete(id);
    for (const id of Array.from(sumas.keys())) if (ids.indexOf(id) < 0) sumas.delete(id);
    if (!hayReceptores() && altavoces.size === 0) devolverAdelanto();
  }

  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente) return;
    // Los ganchos del motor preguntan a notas-compartidas.js; el reparto es uno de sus oyentes.
    if (window.NotasCompartidas) window.NotasCompartidas.escuchar({ nota: desviaNota, golpe: desviaGolpe });
    setInterval(caducarCallados, 1000); // cada segundo: es un recorrido de unos pocos ids
    puente.reparto = {
      alSeguidor: alSeguidor,
      alMargen: alMargen,
      adelanto: () => ({ objetivo: adelantoObjetivo, puesto: adelantoPuesto }),
      latido: latido,
      alQuedan: alQuedan,
      cuantos: () => seguidores.size,
      // Todos los que se han anunciado como seguidor, con grupos o sin ellos (para no contarlos como Imagen).
      anunciados: () => Array.from(ultimoAnuncio.keys()),
      seguidores: () => Array.from(seguidores.entries()).map(([id, grupos]) => ({ id, grupos: Array.from(grupos) })),
      altavoces: () => Array.from(altavoces.entries()).map(([id, posicion]) => ({ id, posicion, suma: altavocesQueSuman.has(id) })),
      grabadores: () => Array.from(copias.entries()).map(([id, grupos]) => ({ id, grupos: Array.from(grupos) })),
      sumas: () => Array.from(sumas.entries()).map(([id, grupos]) => ({ id, grupos: Array.from(grupos) })),
      grabar: grabar,
      grabando: () => grabando,
      // Para el envolvente: una nota a un altavoz, en el mismo lote que las del reparto.
      mandar: (id, nota) => {
        asegurarAdelanto();
        apuntar(id, nota);
      },
      reparto: quienTocaQue,
      cuentas: () => Object.assign({}, cuentas),
      soltar: () => {
        seguidores.clear();
        lotes.clear();
        altavoces.clear();
        altavocesQueSuman.clear();
        copias.clear();
        sumas.clear();
        devolverAdelanto();
      },
    };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

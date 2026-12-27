/**
 * MANDO MÓVIL — EL VIOLÍN: UNA MANO EN EL DIAPASÓN Y OTRA EN EL ARCO (2026-11-13)
 * ================================================================================
 * El usuario: «o violines y cuerda». Un violín no se toca con teclas: la nota la pone una mano y el sonido lo
 * saca la otra, frotando. Aquí el móvil manda dos cosas por separado:
 *
 *   {tipo:"violin", grado, sonido, nivel}   la nota que pisa el dedo: el grado de la escala que suena, de 0
 *                                           (la tónica más grave) a 13 (dos octavas). Se queda elegida.
 *   {tipo:"violin", arco, suelta?}          0..1: cuánto suena, de la velocidad del arco. 0 = arco quieto. Con 0 y
 *                                           `suelta` (s) el arco no se ha parado: se ha LEVANTADO de la cuerda.
 *
 * La nota suena mientras el arco se mueve y se apaga sola si se para (con la cola del arco, no de golpe). Cambiar
 * de nota con el arco en marcha es legato: la nueva entra y la vieja se va en 0,1 s. No va a la rejilla: un arco
 * no cae en semicorcheas, como el theremín. Suena con el sonido propio del teclado (mando-teclado-sonido.js: los
 * bancos traen bucle, así que la nota dura lo que el arco) por una ganancia por móvil que es el arco.
 * LEVANTAR EL ARCO (24-12, el usuario: «que no sea de golpe, que se puede hacer suavemente»): parar el arco apoyado
 * ahoga la cuerda, pero levantarlo la deja vibrando. Con `suelta`, la nota tarda esos segundos en perderse y a la vez
 * se oscurece (los agudos de una cuerda libre mueren antes). Un mando de antes no lo manda y suena como siempre.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  // Sonido → banco del teclado y la nota más grave que tiene (la cuerda al aire de abajo).
  const INSTRUMENTOS = {
    violin: { grave: 55 },        // Sol3
    viola: { grave: 48 },         // Do3
    chelo: { grave: 36 },         // Do2
    cuerdas: { grave: 48 },
    'violin-trem': { grave: 55 },
    'violin-con-sordina': { grave: 55 },
    // El erhu (26-12): dos cuerdas y registro corto (62-81 grabado). Se estira hasta tres semitonos por cada punta y, si la
    // escala pide más arriba, se queda en su nota más aguda: el dedo que sigue subiendo no la hace caer una octava.
    erhu: { grave: 59, techo: 84, estira: 3 },
  };
  const GRADOS = 14;              // dos octavas de la escala
  const SEGUNDOS_PARA_SOLTAR = 1.5;   // arco quieto este rato: la voz se suelta del todo
  const SUELTA_MAXIMA_S = 3;
  const CONSTANTES_HASTA_PERDERSE = 4.6;   // una caída exponencial baja 40 dB en 4,6 constantes: eso es «perderse»
  const BRILLO_CON_ARCO_HZ = 18000;        // con el arco puesto, el filtro no se oye
  const BRILLO_DE_LA_CUERDA_LIBRE_HZ = 1400;
  const AJUSTES_DEL_ARCO = { ataque: 0.35, vibrato: 0.45, cola: 0.35 };
  // Con el arco a velocidad constante el móvil no manda nada nuevo: mientras suena, se mira cada tanto que la
  // nota siga viva (una muestra sin bucle se acaba) y si no, se vuelve a atacar.
  const MS_ENTRE_VIGILANCIAS = 250;
  const CALLA_SIN_NOTICIAS_MS = 1200; // con `recuerda`, el móvil repite el arco cada 400 ms (19-11)

  // EL VOLUMEN, EN EL ARCO (19-11, «revisa los volúmenes»): iba en la nota y solo contaba al atacarla; con la nota ya
  // sonando (el chelo y la sección tienen bucle) mover el regulador no cambiaba nada (medido: 0 dB de 0,15 a 1). Ahora la
  // voz se ataca siempre a NIVEL_DE_LA_VOZ y el regulador va en la ganancia del arco: a 0,7 suena como antes.
  const NIVEL_DE_LA_VOZ = 0.7;
  const porMovil = new Map();     // origen → { arco: GainNode, ctx, nota, voz: midi|null, sonido, nivel, intensidad, soltarVoz }

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  function teclado() { return window.MandoTecladoSonido; }
  const traste = (nota, desde) => (((nota - desde) % 12) + 12) % 12;

  /** La nota del grado `grado` (0..13) de la escala que suena, desde su tónica más grave en este instrumento. */
  function notaDelGrado(grado, sonido) {
    const escala = window.MandoInstrumento && typeof window.MandoInstrumento.escalaViva === 'function' ? window.MandoInstrumento.escalaViva() : null;
    const grados = escala && Array.isArray(escala.grados) && escala.grados.length ? escala.grados : [0, 2, 4, 5, 7, 9, 11];
    const tonica = escala ? escala.tonica : 0;
    const grave = (INSTRUMENTOS[sonido] || INSTRUMENTOS.violin).grave;
    const desde = grave + traste(tonica, grave);
    const alturaDelGrado = (cual) => desde + 12 * Math.floor(cual / grados.length) + grados[cual % grados.length];
    const techo = (INSTRUMENTOS[sonido] || INSTRUMENTOS.violin).techo || Infinity;
    let elegido = grado;
    while (elegido > 0 && alturaDelGrado(elegido) > techo) elegido -= 1;
    return alturaDelGrado(elegido);
  }

  function delMovil(origen, ctx) {
    let movil = porMovil.get(origen);
    if (movil && movil.ctx !== ctx) {
      callarMovil(origen);
      movil = null;
    }
    if (!movil) {
      const arco = ctx.createGain();
      arco.gain.value = 0;
      const brillo = ctx.createBiquadFilter();
      brillo.type = 'lowpass';
      brillo.Q.value = 0.5;
      brillo.frequency.value = BRILLO_CON_ARCO_HZ;
      arco.connect(brillo);
      // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
      const sonidoPropio = window.MandoMovil && window.MandoMovil.sonidoPropio;
      const salidaDeSiempre = teclado().salida(ctx);
      brillo.connect(sonidoPropio ? sonidoPropio.canal(ctx, origen, 'violin', salidaDeSiempre) : salidaDeSiempre);
      movil = { arco, brillo, ctx, nota: null, voz: null, vozViva: null, sonido: 'violin', nivel: 0.7, intensidad: 0, soltarVoz: 0, vigilante: 0 };
      porMovil.set(origen, movil);
    }
    return movil;
  }

  function soltarLaVoz(movil, segundos) {
    if (movil.voz === null) return;
    teclado()?.soltarSiEs(movil.voz, movil.vozViva, segundos);
    movil.voz = null;
    movil.vozViva = null;
  }

  /**
   * ¿Sigue sonando de verdad la voz de este violín? (13-11, el usuario: «ha estado funcionando, pero ahora se ha
   * parado y no suena».) Se puede morir sola —la muestra sin bucle llega al final, otra tecla del mismo móvil toca la
   * misma nota y la sustituye, el pánico— y entonces el violín creía que aún sonaba: no la volvía a atacar y el arco
   * frotaba en silencio hasta cambiar de nota.
   */
  function sigueSonando(movil) {
    return movil.voz !== null && movil.vozViva !== null && teclado().vozDe(movil.voz) === movil.vozViva;
  }

  /** Que suene la nota elegida (si el arco se mueve y no es ya la que suena, viva). */
  function sonarLaNota(movil, origen) {
    if (movil.nota === null || movil.intensidad <= 0) return;
    if (movil.voz === movil.nota && sigueSonando(movil)) return;
    const anterior = movil.voz !== movil.nota && sigueSonando(movil) ? { midi: movil.voz, voz: movil.vozViva } : null;
    const ajustes = movil.sonido === 'violin-trem' ? { ...AJUSTES_DEL_ARCO, vibrato: 0 } : AJUSTES_DEL_ARCO;
    if (!teclado().tocar(movil.nota, movil.sonido, NIVEL_DE_LA_VOZ, 0.75, ajustes, origen, null, { salida: movil.arco, estira: INSTRUMENTOS[movil.sonido].estira })) {
      teclado().precargar(movil.sonido);
      return;
    }
    movil.voz = movil.nota;
    movil.vozViva = teclado().vozDe(movil.nota);
    if (anterior) teclado().soltarSiEs(anterior.midi, anterior.voz, 0.1);   // legato
  }

  function elegirNota(dato, origen, ctx) {
    const movil = delMovil(origen, ctx);
    const grado = Math.max(0, Math.min(GRADOS - 1, Math.round(Number(dato.grado))));
    if (Object.prototype.hasOwnProperty.call(INSTRUMENTOS, dato.sonido)) movil.sonido = dato.sonido;
    if (Number.isFinite(Number(dato.nivel))) {
      movil.nivel = Math.max(0, Math.min(1, Number(dato.nivel)));
      if (movil.intensidad > 0) moverLaGananciaDelArco(movil, 0.05);
    }
    movil.nota = notaDelGrado(grado, movil.sonido);
    sonarLaNota(movil, origen);
  }

  /** El arco y el volumen, juntos: el oído oye el arco en curva (poca velocidad ya suena; la mitad, casi todo). */
  function moverLaGananciaDelArco(movil, constante) {
    const ahora = movil.ctx.currentTime;
    movil.arco.gain.cancelScheduledValues(ahora);
    movil.arco.gain.setTargetAtTime(Math.sqrt(movil.intensidad) * movil.nivel / NIVEL_DE_LA_VOZ, ahora, constante);
  }

  function moverElBrillo(movil, hercios, constante) {
    const ahora = movil.ctx.currentTime;
    movil.brillo.frequency.cancelScheduledValues(ahora);
    movil.brillo.frequency.setTargetAtTime(hercios, ahora, constante);
  }

  function moverElArco(dato, origen, ctx) {
    const movil = delMovil(origen, ctx);
    movil.intensidad = Math.max(0, Math.min(1, Number(dato.arco) || 0));
    const suelta = movil.intensidad > 0 ? 0 : Math.max(0, Math.min(SUELTA_MAXIMA_S, Number(dato.suelta) || 0));
    const constanteDeLaCaida = Math.max(0.18, suelta / CONSTANTES_HASTA_PERDERSE);
    moverLaGananciaDelArco(movil, movil.intensidad > 0 ? 0.05 : constanteDeLaCaida);
    moverElBrillo(movil, suelta > 0 ? BRILLO_DE_LA_CUERDA_LIBRE_HZ : BRILLO_CON_ARCO_HZ, suelta > 0 ? constanteDeLaCaida : 0.02);
    clearTimeout(movil.soltarVoz);
    clearTimeout(movil.sinNoticias);
    if (movil.intensidad > 0) {
      // Un móvil que promete recordar el arco (`recuerda`, 19-11) y se calla —congelado con el dedo puesto, sin
      // cerrar el socket— deja de sonar solo: antes el vigilante volvía a atacar la nota para siempre.
      if (dato.recuerda === true) movil.sinNoticias = setTimeout(() => moverElArco({ arco: 0 }, origen, ctx), CALLA_SIN_NOTICIAS_MS);
      sonarLaNota(movil, origen);
      if (!movil.vigilante) movil.vigilante = setInterval(() => sonarLaNota(movil, origen), MS_ENTRE_VIGILANCIAS);
      return;
    }
    clearInterval(movil.vigilante);
    movil.vigilante = 0;
    movil.soltarVoz = setTimeout(() => soltarLaVoz(movil, 0.2), Math.max(SEGUNDOS_PARA_SOLTAR, suelta + 0.3) * 1000);
  }

  function recibir(dato) {
    const ctx = contexto();
    if (!ctx || !teclado()) return;
    const origen = (dato.origen && dato.origen.id) || 'mando';
    try {
      if (dato.arco !== undefined) moverElArco(dato, origen, ctx);
      else if (Number.isFinite(Number(dato.grado))) elegirNota(dato, origen, ctx);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'el violín del mando');
    }
  }

  function callarMovil(origen) {
    const movil = porMovil.get(origen);
    if (!movil) return;
    clearTimeout(movil.soltarVoz);
    clearTimeout(movil.sinNoticias);
    clearInterval(movil.vigilante);
    try {
      movil.arco.gain.cancelScheduledValues(movil.ctx.currentTime);
      movil.arco.gain.setTargetAtTime(0, movil.ctx.currentTime, 0.04);
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'mando-violin: contexto cerrado'); }
    soltarLaVoz(movil, 0.1);
    porMovil.delete(origen);
  }

  /** Pánico y relé caído: todos los arcos quietos. */
  function callar() {
    for (const origen of [...porMovil.keys()]) callarMovil(origen);
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.violin = { recibir, soltar: callar };
    p.violin = {
      recibir, callar, notaDelGrado,
      estado: () => [...porMovil.values()].map((movil) => ({ nota: movil.nota, voz: movil.voz, intensidad: movil.intensidad, sonido: movil.sonido })),
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

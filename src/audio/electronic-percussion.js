/**
 * PERCUSIÓN SECUNDARIA ELECTRÓNICA — el groove que hay DEBAJO del kit.
 * ============================================================================
 * Auditado contra cómo se produce hoy: los géneros electrónicos del motor tienen
 * exactamente cinco pistas — kick, snare, hihat, clap y bass — y nada más. Cero percusión
 * secundaria. Y es justo la capa que separa un tech house de 2024 de un techno de los 90:
 * el shaker rodando en 16avos, el rim en los huecos, la conga que empuja, la pandereta en
 * el 2 y el 4. Sin eso el groove es cuadriculado por mucho que el kick esté bien.
 *
 * Ya existía el precedente para otras familias — latin-aux-percussion.js le da a salsa,
 * ska y reggae su clave, campana y güiro — pero a la electrónica no le daba nada nadie.
 *
 * SINTETIZADA, no por samples: los timbres de esta familia son sintéticos de origen (el
 * shaker de la 909, el rim de la 808), así que sintetizarlos es más fiel que buscar
 * muestras, y de paso no depende de assets ni de que un banco esté cacheado.
 *
 * Se engancha por PASO desde run-sequencer-step, que es el mismo camino en directo y en el
 * render offline de la radio, y recibe el `time` del secuenciador: los golpes caen en la
 * rejilla, no en el reloj de pared.
 *
 * Knobs: window.ELECTRONIC_PERC = false · ELECTRONIC_PERC_GAIN (0..2)
 */
(function () {
  'use strict';

  // Patrones sobre 16 pasos. Elegidos por lo que hace cada género de verdad, no por
  // rellenar: el tech house vive del shaker continuo, el minimal de un rim seco y poco más,
  // el drum&bass de la pandereta rápida sobre el break.
  const PATRONES = {
    techhouse:   { shaker: [2, 6, 10, 14], shaker16: true, rim: [7, 15], conga: [3, 11], tamb: [],
      pared: { pasoAlto: 4400, cola: 0.08, nivel: 2.3 }, abierto: [2, 6, 10, 14], agudosDeClub: true },
    // HOUSE Y DEEP CON SHAKER QUE RUEDA (2026-10-13, usuario: «mucho más rústico que el house que se escucha
    // por ahí… groove mecánico»). Solo contratiempos = el patrón de fábrica; el house de hoy rueda en
    // semicorcheas con dinámica de mano: el contratiempo pega, la «e» y la «a» rozan (`shakerDeMano`).
    // Knob: window.SHAKER_DE_MANO = false vuelve a los cuatro contratiempos planos.
    house:       { shaker: [2, 6, 10, 14], shaker16: true, shakerDeMano: true, rim: [], conga: [7, 15], tamb: [4, 12] },
    deephouse:   { shaker: [2, 6, 10, 14], shaker16: true, shakerDeMano: true, rim: [11], conga: [], tamb: [],
      pared: { pasoAlto: 4000, cola: 0.075, nivel: 2.6 }, abierto: [2, 6, 10, 14], agudosDeClub: true },
    // TECHNO ENRIQUECIDO (2026-08-14, oído del usuario: "lo veo rudimentario todavía").
    // Era la capa MÁS POBRE de toda la familia de club —shaker en los cuatro contras y un
    // solo rim, ~5 golpes— cuando techhouse lleva 13 y house 8. Para un género cuya
    // identidad ES el groove, eso es quedarse en el patrón de fábrica. El shaker de
    // 16avos continuo es el motor del techno moderno (el "chsss" que empuja bajo el kick)
    // y los rim en 7 y 15 son los acentos que rompen la cuadrícula al cerrar cada mitad
    // de compás. Sin conga ni pandereta: eso es house, no techno.
    // LA PARED (2026-10-20, usuario: «las electrónicas cantan mucho y pegan poco»). Con la psy grabada al lado,
    // igualadas a −14 LUFS: la referencia es una pared de ruido y golpe de 1 a 11 kHz sin huecos; nuestro techno y
    // nuestro trance, golpes sueltos y escaleras de armónicos limpios (arpegio, stab) que se llevan la atención
    // porque entre golpe y golpe no queda nada. El shaker estaba: ruido por encima de 7,2 kHz con 55 ms de cola,
    // un siseo en el techo. `pared` lo baja a la zona de la caja y el charles abierto, le alarga la cola para que
    // los golpes se toquen y le da cuerpo — solo en las secciones que empujan (no en intro, break ni outro).
    // Knob: window.PARED_DE_CLUB = false (como antes).
    techno:      { shaker: [], shaker16: true, rim: [7, 15], conga: [], tamb: [], pared: { pasoAlto: 4600, cola: 0.085, nivel: 1.9 } },
    minimal:     { shaker: [2, 6, 10, 14], shaker16: false, rim: [3, 11], conga: [], tamb: [] },
    // En trance la pared además rueda a semicorcheas con dinámica de mano (solo tenía los cuatro contratiempos).
    trance:      { shaker: [2, 6, 10, 14], shaker16: false, rim: [], conga: [], tamb: [4, 12], pared: { pasoAlto: 5200, cola: 0.075, nivel: 1.7, rueda: true } },
    edm:         { shaker: [], shaker16: false, rim: [], conga: [], tamb: [4, 12] },
    drumandbass: { shaker: [], shaker16: false, rim: [7, 15], conga: [], tamb: [2, 6, 10, 14] },
    breakbeat:   { shaker: [], shaker16: false, rim: [7, 15], conga: [5, 13], tamb: [] },
    afrobeats:   { shaker: [2, 6, 10, 14], shaker16: true, rim: [], conga: [3, 7, 11, 15], tamb: [] },
    reggaeton:   { shaker: [2, 6, 10, 14], shaker16: false, rim: [], conga: [7, 15], tamb: [] },
    // TANDA 2026-08-14 ("resto de géneros"): siete que usan esta capa por idioma y no
    // tenían fila — y sin fila el módulo retorna sin hacer nada (`if (!patron) return`),
    // el mismo patrón de "un género que no esté aquí no recibe nada" que ya mordió en el
    // idioma electrónico. Elegidos por lo que hace cada uno DE VERDAD:
    //  · chillout/lofi: shaker suave a contratiempo + rim ocasional — la percusión de
    //    mano discreta que separa el chill de un pad con bombo. (chillout medía
    //    "percusión 17" en el informe de excelencia.)
    //  · psytrance/goa: el shaker de 16avos CONTINUO es literalmente la firma del psy
    //    (encima del kick rodante), con tamb en el 4/12.
    //  · jungle: pandereta rápida sobre el break, como su hermano drum&bass.
    //  · dubstep: rim seco en los huecos del half-time (su percusión es escasa a
    //    propósito: el espacio ES el género).
    //  · synthwave: la pandereta de los 80 en el 2 y el 4, nada más.
    chillout:    { shaker: [2, 6, 10, 14], shaker16: false, rim: [11], conga: [], tamb: [] },
    lofi:        { shaker: [6, 14], shaker16: false, rim: [3, 11], conga: [], tamb: [] },
    psytrance:   { shaker: [], shaker16: true, rim: [], conga: [], tamb: [4, 12], pared: { pasoAlto: 4800, cola: 0.06, nivel: 2.2 }, agudosDeClub: true },
    goa:         { shaker: [], shaker16: true, rim: [7], conga: [], tamb: [] },
    jungle:      { shaker: [], shaker16: false, rim: [7, 15], conga: [], tamb: [2, 6, 10, 14] },
    dubstep:     { shaker: [], shaker16: false, rim: [7, 15], conga: [], tamb: [] },
    synthwave:   { shaker: [], shaker16: false, rim: [], conga: [], tamb: [4, 12] },
  };

  let ultimoPasoAbsoluto = -1;

  // EN DEEP HOUSE LOS AGUDOS LOS PONE LA BATERÍA (2026-10-23, demucs sobre tres referencias de deep house de Chicago, Nueva Jersey y Detroit: la
  // batería lleva el 2-8 kHz a −11/−16 dB del total y la música a −29/−38; la nuestra, batería −25 y música −24 — la
  // música ya brillaba (inclinación del 10-22) y la batería no). Al doble (+6 dB): batería −25,3 → −21,2, octava de
  // 8 kHz −22,2 → −19,5 (dentro del rango de las referencias).
  // RETIRADO EL DOBLE (2026-12-14): aquellos agudos bajos eran sobre todo el SUB, que tapaba todo (dosis de sub limpio
  // por defecto, arreglada el 12-13 en DOSIS_DE_LAS_REFERENCIAS de mastering-chain). Sin ese tapón, el doble dejaba los
  // agudos 3-7 dB POR ENCIMA de las referencias en 6 de 8 caras (octava de 8 kHz −9,5…−12 contra −16,4). Atribuido
  // callando capa a capa en el render: charles, bombo y palmada no movían ni 0,1 dB; esta capa, 7-11 dB. A ganancia
  // normal, deep −14,1 en agudos (ref −15,0) y organic −10,7 (la cara de percusión de madera, un poco más brillante).
  function ganancia() {
    const g = Number(window.ELECTRONIC_PERC_GAIN);
    return Number.isFinite(g) ? Math.max(0, Math.min(2, g)) : 1;
  }

  function destinoDePercusion(ctx) {
    return window.busDelContexto(ctx, (window.drumsBus), (window.channels && window.channels.hihat && window.channels.hihat.input), window.masterBus);
  }

  let bufferRuido = null;
  let ctxDelBuffer = null;
  function ruido(ctx) {
    // Un solo buffer por contexto: en la radio el contexto cambia por trozo y un buffer del
    // anterior no sirve (mismo cuidado que el crackle de vinilo en genre-signature-fx).
    if (bufferRuido && ctxDelBuffer === ctx) return bufferRuido;
    const muestras = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, muestras, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    for (let i = 0; i < muestras; i += 1) datos[i] = AzarDeAudio.tirar() * 2 - 1;
    bufferRuido = buffer; ctxDelBuffer = ctx;
    return buffer;
  }

  // LIBERAR LOS NODOS DEL GOLPE (2026-09-15). Cada golpe de esta percusión creaba dos o tres
  // nodos, los arrancaba, los paraba… y los dejaba conectados al destino para siempre. Medido
  // con una sonda que marca de dónde nace cada nodo: de 1.458 nodos sin desconectar tras dos
  // minutos de house, 973 —el 67 %— salían de este archivo. Y como estos golpes van a
  // semicorchea, el grafo crecía ~11 nodos por segundo sin parar: 192 nodos vivos al segundo
  // 15 y 2.021 al minuto tres. Eso es lo que se oía como "se ralentiza" según avanza la
  // canción, y por qué empeoraba en los géneros de hi-hat constante.
  //
  // `onended` dispara también en el render offline (igual que el sampler de trigger-one-shot,
  // que sí lo hacía bien), así que vale para la radio y para el export. No cambia el sonido:
  // cuando esto corre, el golpe ya ha terminado.
  function liberarAlTerminar(fuente, ...nodos) {
    fuente.onended = () => {
      // `catch {}` sin binding, igual que las desconexiones de trigger-one-shot: desconectar
      // un nodo que ya lo está lanza, y aquí eso no es un error que informar sino el caso
      // normal cuando el mismo golpe se libera dos veces.
      try { fuente.disconnect(); } catch {}
      for (const nodo of nodos) { try { nodo.disconnect(); } catch {} }
    };
  }

  /** Shaker: ruido agudo con ataque suave y cola muy corta — el "chss" que rueda. `pared` lo ensancha (ver techno). */
  function shaker(ctx, destino, cuando, fuerza, pared) {
    const pasoAlto = pared ? pared.pasoAlto : 7200;
    const cola = pared ? pared.cola : 0.055;
    const nivel = pared ? pared.nivel : 1;
    const source = ctx.createBufferSource();
    source.buffer = ruido(ctx);
    const paso = ctx.createBiquadFilter();
    paso.type = 'highpass'; paso.frequency.value = pasoAlto;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.linearRampToValueAtTime(0.09 * fuerza * nivel * ganancia(), cuando + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + cola);
    source.connect(paso); paso.connect(gain); gain.connect(destino);
    liberarAlTerminar(source, paso, gain);
    source.start(cuando); source.stop(cuando + cola + 0.025);
  }

  // Las secciones que empujan: la pared no entra donde el género se vacía a propósito.
  const FASES_CON_PARED = new Set(['groove', 'build', 'peak', 'drop', 'chorus', 'final']);
  function paredDeLaSeccion(patron, estado) {
    if (!patron.pared || window.PARED_DE_CLUB === false) return null;
    if (patron.agudosDeClub && window.AGUDOS_DE_CLUB === false) return null;
    return FASES_CON_PARED.has(String(estado.autoComposerMacroPhase || '').toLowerCase()) ? patron.pared : null;
  }

  /**
   * Charles abierto a contratiempo: el «tss» largo de house sobre el que se apoya el bombo. Solo con la pared.
   * LOS AGUDOS DE CLUB (2026-10-22): medido desde el segundo 90 contra referencias, 2-8 kHz/medios iba −13 dB en
   * deephouse (ref −0,4), −7,7 en techhouse (−1,6) y −11,9 en psytrance (−4,5); dentro de la batería, los agudos
   * 20-35 dB bajo el bombo (charles a velocity 0,18). Subir charles, presencia del bus o brillo de sintes no movía
   * ni 1 dB: faltaba MATERIAL de 3-8 kHz. Estos tres géneros reciben la pared (shaker con cuerpo desde 4-4,8 kHz)
   * y los dos house este charles. Knob: window.AGUDOS_DE_CLUB = false.
   */
  function charlesAbierto(ctx, destino, cuando) {
    const source = ctx.createBufferSource();
    source.buffer = ruido(ctx);
    const paso = ctx.createBiquadFilter();
    paso.type = 'highpass'; paso.frequency.value = 6000;
    const brillo = ctx.createBiquadFilter();
    brillo.type = 'peaking'; brillo.frequency.value = 9500; brillo.Q.value = 0.9; brillo.gain.value = 4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.linearRampToValueAtTime(0.11 * ganancia(), cuando + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.2);
    source.connect(paso); paso.connect(brillo); brillo.connect(gain); gain.connect(destino);
    liberarAlTerminar(source, paso, brillo, gain);
    source.start(cuando); source.stop(cuando + 0.23);
  }

  /** Rim/click: golpe seco y corto con algo de tono. El acento en el hueco. */
  function rim(ctx, destino, cuando, fuerza) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1750, cuando);
    osc.frequency.exponentialRampToValueAtTime(900, cuando + 0.02);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11 * fuerza * ganancia(), cuando);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.045);
    osc.connect(gain); gain.connect(destino);
    liberarAlTerminar(osc, gain);
    osc.start(cuando); osc.stop(cuando + 0.06);
  }

  /**
   * Las voces de la percusión compuesta (base-compuesta.js, 12-27): todas son un golpe que cae de `alta` a `baja` o un
   * soplo de ruido con color. Uno o dos generadores por golpe, como las de siempre: el equipo modesto no lo nota.
   */
  // Al doble que las voces de siempre (12-27, medido en el máster): con aquellos niveles el bucle quedaba 25-40 dB bajo el
  // bombo y dos canciones con percusiones distintas sonaban a la misma.
  const NIVEL_DE_VOZ = { aro: 0.24, timbal: 0.34, conga: 0.29, madera: 0.24, metal: 0.11, chapa: 0.28, clic: 0.3 };
  const VOCES_DE_RUIDO = { chapa: { tipo: 'bandpass', q: 2.2 }, clic: { tipo: 'highpass', q: 0.7 } };
  function golpeCompuesto(ctx, destino, cuando, timbre, fuerza, enBaja) {
    const cola = timbre.cola;
    const altura = enBaja ? timbre.baja : timbre.alta;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime((NIVEL_DE_VOZ[timbre.voz] || 0.1) * fuerza * ganancia(), cuando);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + cola);
    gain.connect(destino);
    const deRuido = VOCES_DE_RUIDO[timbre.voz];
    if (deRuido) {
      const source = ctx.createBufferSource();
      source.buffer = ruido(ctx);
      const color = ctx.createBiquadFilter();
      color.type = deRuido.tipo; color.frequency.value = altura; color.Q.value = deRuido.q;
      source.connect(color); color.connect(gain);
      liberarAlTerminar(source, color, gain);
      source.start(cuando); source.stop(cuando + cola + 0.02);
      return;
    }
    // El metal son dos cuadradas que no afinan entre sí (1 : 1,48, la campana de la 808); el resto, un parche o una tabla.
    const esMetal = timbre.voz === 'metal';
    const proporciones = esMetal ? [1, 1.48] : [1];
    proporciones.forEach((proporcion, orden) => {
      const osc = ctx.createOscillator();
      osc.type = esMetal ? 'square' : (timbre.voz === 'timbal' || timbre.voz === 'conga' ? 'sine' : 'triangle');
      osc.frequency.setValueAtTime(altura * proporcion, cuando);
      if (!esMetal) osc.frequency.exponentialRampToValueAtTime(altura * 0.62, cuando + Math.min(cola, 0.09));
      osc.connect(gain);
      if (orden === proporciones.length - 1) liberarAlTerminar(osc, gain); else liberarAlTerminar(osc);
      osc.start(cuando); osc.stop(cuando + cola + 0.02);
    });
  }

  /** Un paso de la percusión que ha compuesto la canción. `pared` solo donde el género empuja, como antes. */
  function pasoCompuesto(ctx, destino, cuando, compuesta, patron, estado, paso, compas) {
    const empuja = FASES_CON_PARED.has(String(estado.autoComposerMacroPhase || '').toLowerCase());
    // Lo de casa: un golpe repetido nunca pega igual dos veces (±10 %).
    const mano = 0.9 + (((compas * 7919 + paso * 104729) >>> 0) % 21) / 100;
    const peso = patron ? compuesta.siseo.pesos[paso] : 0;   // el género sin capa de ruido propia no la estrena aquí
    if (peso > 0) {
      const pared = paredDeLaSeccion(patron, estado);
      const { pasoAlto, cola, nivel } = compuesta.siseo;
      shaker(ctx, destino, cuando, peso * mano, pared
        ? { ...pared, pasoAlto, cola, nivel: pared.nivel * nivel }
        : { pasoAlto: pasoAlto + 2400, cola: cola * 0.7, nivel });
      if (pared && patron.abierto && patron.abierto.includes(paso)) charlesAbierto(ctx, destino, cuando);
    }
    if (patron && patron.tamb.includes(paso)) pandereta(ctx, destino, cuando, mano);   // la pandereta en el 2 y el 4 es seña del psy
    const { bucle, respuesta, nivel } = compuesta;
    if (bucle.compases[compas % 4].has(paso)) {
      const enBaja = bucle.dibujoDeAlturas[(compas * 16 + paso) % bucle.dibujoDeAlturas.length];
      golpeCompuesto(ctx, destino, cuando, bucle, nivel * mano * (empuja ? 1 : 0.75) * (paso % 4 === 2 ? 1 : 0.86), enBaja);
    }
    if (empuja && compas % respuesta.cada === respuesta.enCompas % respuesta.cada && respuesta.pasos.has(paso)) {
      golpeCompuesto(ctx, destino, cuando, respuesta, nivel * mano * 0.9, false);
    }
  }

  /** Conga electrónica: tono medio con caída de pitch — empuja el groove. */
  function conga(ctx, destino, cuando, fuerza) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, cuando);
    osc.frequency.exponentialRampToValueAtTime(190, cuando + 0.07);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.13 * fuerza * ganancia(), cuando);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.14);
    osc.connect(gain); gain.connect(destino);
    liberarAlTerminar(osc, gain);
    osc.start(cuando); osc.stop(cuando + 0.16);
  }

  /** Pandereta: ruido de banda ancha arriba con cola algo más larga que el shaker. */
  function pandereta(ctx, destino, cuando, fuerza) {
    const source = ctx.createBufferSource();
    source.buffer = ruido(ctx);
    const paso = ctx.createBiquadFilter();
    paso.type = 'bandpass'; paso.frequency.value = 6200; paso.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08 * fuerza * ganancia(), cuando);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.13);
    source.connect(paso); paso.connect(gain); gain.connect(destino);
    liberarAlTerminar(source, paso, gain);
    source.start(cuando); source.stop(cuando + 0.16);
  }

  /**
   * Un paso del secuenciador. Lo llama run-sequencer-step con el `time` de la rejilla.
   * @param {number} paso 0..15 dentro del compás
   * @param {number} cuando instante del contexto en el que suena ese paso
   */
  function triggerElectronicPercStep(paso, cuando) {
    const estado = window.state;
    if (!estado || !estado.autoComposerEnabled) return;
    // El knob de la cabecera no lo consultaba nadie (2026-10-13): documentado pero muerto. Lo usa el bounce
    // por pista (offline-song-export) para que esta capa no se cuele en la pista aislada.
    if (window.ELECTRONIC_PERC === false) return;
    // Esta capa corre fuera de scheduleNote y no se enteraba de sus silencios: en la tijera, el hueco antes del
    // drop, el aire entre canciones o el tacet seguía el shaker solo, y el silencio dejaba de serlo.
    if (estado.__pasoEnSilencioCompuesto || estado.__songFinalTacet || estado.__songDrumTacet
        || estado.__stopTimeEnEsteCompas) return;
    const ctx = window.audioCtx;
    if (!ctx || !Number.isFinite(cuando)) return;
    const generoVivo = String(estado.autoComposerGenre || '').toLowerCase();
    const patron = PATRONES[generoVivo];
    // En la familia del techno cada canción trae la suya (base-compuesta.js, 12-27): esta tabla era un dibujo por género.
    const compuesta = window.BaseCompuesta?.percusion?.(generoVivo) || null;
    if (!patron && !compuesta) return;
    // Un disparo por paso absoluto: si nos llaman dos veces para el mismo, no doblamos.
    const absoluto = Number(estado.playbackStepCounter) || 0;
    if (absoluto === ultimoPasoAbsoluto) return;
    ultimoPasoAbsoluto = absoluto;

    const p = ((Math.round(paso) % 16) + 16) % 16;
    const destino = destinoDePercusion(ctx);
    // Acento binario: los pasos del pulso pegan algo más. Sin esto la capa suena a máquina
    // de coser; con esto respira igual que la percusión de mano.
    const enPulso = p % 4 === 0;
    const fuerza = enPulso ? 1 : 0.78;
    // Variación por compás para que la capa no sea idéntica vuelta tras vuelta.
    const compas = Math.floor(absoluto / 16);
    const dado = ((compas * 2654435761 + p * 40503) >>> 0) % 100;

    try {
      if (compuesta) { pasoCompuesto(ctx, destino, cuando, compuesta, patron, estado, p, compas); return; }
      // SHAKER CONTINUO QUE ESQUIVA EL BOMBO (2026-08-17). `shaker16` disparaba en
      // `p % 2 === 0`, es decir 0,4,8,12 —los pulsos del bombo— además de los
      // contratiempos: el shaker caía ENCIMA del transitorio del kick y lo emborronaba,
      // matando el "und-tss" que es la seña del tech house. De paso, la tabla de
      // contratiempos que esos géneros declaran ([2,6,10,14]) no se consultaba nunca, y
      // el `else if` que había debajo era código muerto en todos los casos (cuando
      // shaker16 es false, la condición del ternario ya ERA esa misma).
      //   Ahora "continuo" significa lo que dice: semicorcheas seguidas, saltándose el
      // pulso donde vive el bombo. Afecta a techhouse, techno, afrobeats, psytrance y goa.
      // Knob: window.ELECTRONIC_SHAKER_16 = false vuelve a la tabla de contratiempos.
      const pulsoDeBombo = (p % 4) === 0;
      const pared = paredDeLaSeccion(patron, estado);
      const ruedaLaPared = Boolean(pared && pared.rueda);
      const deMano = (patron.shakerDeMano && window.SHAKER_DE_MANO !== false) || ruedaLaPared;
      const shakerContinuo = ruedaLaPared || (patron.shaker16 && window.ELECTRONIC_SHAKER_16 !== false
        && (!patron.shakerDeMano || deMano));
      if (shakerContinuo ? !pulsoDeBombo : patron.shaker.includes(p)) {
        // La mano no pega igual dos veces: el contratiempo lleva el peso, las semicorcheas de en medio
        // rozan, y cada golpe varía un poco (±12 %) para que no suene a máquina de coser.
        const fuerzaDelShaker = deMano
          ? (p % 4 === 2 ? 1 : 0.5) * (0.88 + (((compas * 7919 + p * 104729) >>> 0) % 25) / 100)
          : fuerza;
        shaker(ctx, destino, cuando, fuerzaDelShaker, pared);
      }
      if (pared && patron.abierto && patron.abierto.includes(p)) charlesAbierto(ctx, destino, cuando);
      if (patron.rim.includes(p) && dado < 82) rim(ctx, destino, cuando, fuerza);
      if (patron.conga.includes(p) && dado < 74) conga(ctx, destino, cuando, fuerza);
      if (patron.tamb.includes(p)) pandereta(ctx, destino, cuando, fuerza);
    } catch (e) { window.RedDeFallos?.avisar(e, "una capa de adorno no puede tumbar el secuenciador"); }
  }

  // Su propia secuencia de azar, como las pistas (azar-de-audio.js).
  window.triggerElectronicPercStep = function triggerElectronicPercStepConAzarPropio(...argumentos) {
    if (!window.AzarDeAudio || typeof window.AzarDeAudio.enPista !== 'function') return triggerElectronicPercStep(...argumentos);
    return window.AzarDeAudio.enPista('percusion-electronica', () => triggerElectronicPercStep(...argumentos));
  };
  window.__electronicPercPatrones = PATRONES;
})();

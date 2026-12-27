/**
 * MANDO MÓVIL — 🎚 EL TÉCNICO EN LA RADIO (2026-12-24, el usuario: «haz el técnico sencillo para la radio»)
 * ======================================================================================================
 * La radio llega ya mezclada: aquí no hay caja ni bajo sueltos que lanzar o callar, como hace la mesa del directo
 * (tecnico-de-dub.js). Lo que sí se puede hacer con una canción entera:
 *   - melodia: medio compás de la canción se va al eco de cinta y se queda repitiéndose;
 *   - muelle: el golpe del 2 o del 4 (donde suele caer la caja), sin sus graves, al muelle;
 *   - cinta: entra un trozo en el eco y la cinta se frena;
 *   - bajo: se van los graves y vuelven de golpe en el uno;
 *   - sirena.
 * El eco, el muelle, la cinta y la sirena SON los del técnico: se monta su mismo bus en el contexto de la radio, con la
 * salida por donde van los instrumentos del móvil (que tiene techo: la radio no lleva limitador detrás). La toma y los
 * graves salen de la cadena de efectos de la radio (mando-efectos-en-la-radio.js) y el pulso, del reloj de la Makina.
 *
 * El nivel (que toque solo) es el mismo de la mesa del directo: uno por sala. Nada se monta hasta que alguien lo pide.
 * Sin global propio: window.MandoMovil.tecnicoEnLaRadio = { GESTOS, suena, atender, pedir, estado }.
 */
(function () {
  'use strict';

  const GESTOS = ['melodia', 'muelle', 'cinta', 'bajo', 'sirena'];
  const NOMBRE = 'tecnico-en-la-radio';
  const ANTICIPO_S = 0.35;               // montar un trozo para el hilo; más adelanto, y el gesto llegaría tarde al dedo
  const CADUCA_LO_PEDIDO_S = 4;
  const PASOS_DEL_GOLPE = [4, 12];
  const PASOS_DEL_ECO = 3;               // corchea con puntillo: no pisa el pulso
  const ENVIO_AL_ECO = 1.6;              // la entrada de los instrumentos baja a 0,3: sin esto el eco no asoma sobre la canción
  const ENVIO_AL_MUELLE = 7;              // es una sola semicorchea y sin graves: con 2,4 se quedaba 25 dB bajo la canción
  const REALCE_DE_LA_SIRENA = 9;
  const MUELLE_DESDE_HZ = 500;           // el bombo, fuera del muelle
  const GRAVES_FUERA_DB = -40;
  const COMPASES_POR_FRASE = 4;
  // Lo que toca solo en cada nivel (apagado, suave, medio, a tope): la probabilidad de cada gesto en su sitio de la frase.
  const SOLO = [
    null,
    { eco: 0.5, muelle: 0.25, cinta: 0, bajo: 0, sirena: 0 },
    { eco: 0.7, muelle: 0.5, cinta: 0.25, bajo: 0.2, sirena: 0 },
    { eco: 0.9, muelle: 0.8, cinta: 0.45, bajo: 0.45, sirena: 0.15 },
  ];

  const mesasPorContexto = new WeakMap();
  const cuenta = { melodia: 0, muelle: 0, cinta: 0, bajo: 0, sirena: 0, ultimo: null };
  let cola = [];
  let apuntado = false;
  let cintaLibreDesde = 0;

  const puente = () => window.MandoMovil;
  const nivel = () => window.TecnicoDeDub?.mando?.estado().nivel || 0;
  const suena = () => puente()?.dondeSuena?.()?.enRadio === true;

  /** El bus del técnico en la radio que suena, con sus dos envíos cerrados. Se rehace si la radio es otra. */
  function mesaDe(ctx) {
    const destino = puente().dondeSuena().salida;
    const { toma, graves } = puente().efectosEnLaRadio?.nodosDelTecnico() || {};
    if (!destino || !toma || toma.context !== ctx) return null;
    let mesa = mesasPorContexto.get(ctx);
    if (!mesa) {
      const salida = ctx.createGain();
      const bus = window.TecnicoDeDub.montarBus(ctx, salida);
      if (!bus) return null;
      const alEco = ctx.createGain();
      const alMuelle = ctx.createGain();
      const sinBombo = ctx.createBiquadFilter();
      const deLaSirena = ctx.createGain();
      alEco.gain.value = 0;
      alMuelle.gain.value = 0;
      sinBombo.type = 'highpass';
      sinBombo.frequency.value = MUELLE_DESDE_HZ;
      deLaSirena.gain.value = REALCE_DE_LA_SIRENA;
      alEco.connect(bus.entradaDelEco);
      alMuelle.connect(sinBombo);
      sinBombo.connect(bus.entradaDelMuelle);
      deLaSirena.connect(salida);
      mesa = { bus, salida, alEco, alMuelle, busDeLaSirena: { destino: deLaSirena, entradaDelEco: bus.entradaDelEco }, destino: null, toma: null };
      mesasPorContexto.set(ctx, mesa);
    }
    if (mesa.destino !== destino) {
      if (mesa.destino) mesa.salida.disconnect();
      mesa.salida.connect(destino);
      mesa.destino = destino;
    }
    if (mesa.toma !== toma) {
      toma.connect(mesa.alEco);
      toma.connect(mesa.alMuelle);
      mesa.toma = toma;
    }
    mesa.graves = graves;
    return mesa;
  }

  function abrir(envio, cuanto, cuando, segundos) {
    envio.gain.cancelScheduledValues(cuando);
    envio.gain.setValueAtTime(0, cuando);
    envio.gain.linearRampToValueAtTime(cuanto, cuando + 0.004);
    envio.gain.setValueAtTime(cuanto, cuando + segundos * 0.95);
    envio.gain.linearRampToValueAtTime(0, cuando + segundos);
  }

  /** Los graves se van ya y vuelven en el uno: en el siguiente si queda medio compás de hueco; si no, en el otro. */
  function quitarLosGraves(graves, momento) {
    const pasos = puente().makina.PASOS_POR_COMPAS;
    const quedan = pasos - momento.pasoEnCompas;
    const vuelven = momento.cuando + (quedan >= pasos / 2 ? quedan : quedan + pasos) * momento.duracion;
    graves.gain.cancelScheduledValues(momento.cuando);
    graves.gain.setTargetAtTime(GRAVES_FUERA_DB, momento.cuando, 0.008);
    graves.gain.setTargetAtTime(0, vuelven, 0.003);
  }

  function tocar(gesto, mesa, momento, pedido) {
    const { cuando, duracion, ctx } = momento;
    if (gesto === 'melodia') abrir(mesa.alEco, ENVIO_AL_ECO, cuando, duracion * 8);
    else if (gesto === 'muelle') abrir(mesa.alMuelle, ENVIO_AL_MUELLE, cuando, duracion);
    else if (gesto === 'bajo') quitarLosGraves(mesa.graves, momento);
    else if (gesto === 'sirena') window.TecnicoDeDub.sirena(ctx, mesa.busDeLaSirena, cuando, duracion);
    else if (gesto === 'cinta') {
      abrir(mesa.alEco, ENVIO_AL_ECO, cuando, duracion * 6);   // frenar un eco vacío no se oye
      cintaLibreDesde = window.TecnicoDeDub.frenarLaCinta(mesa.bus, cuando, duracion, PASOS_DEL_ECO);
    }
    cuenta[gesto] += 1;
    cuenta.ultimo = { gesto, paso: momento.pasoEnCompas, cuando, pedido: pedido === true, numero: ((cuenta.ultimo && cuenta.ultimo.numero) || 0) + 1 };
  }

  /** Lo que toca solo, cada cosa en su sitio de la frase de cuatro compases. */
  function loQueTocaSolo({ compas, pasoEnCompas }) {
    const manera = SOLO[nivel()];
    if (!manera) return [];
    const enLaFrase = ((compas % COMPASES_POR_FRASE) + COMPASES_POR_FRASE) % COMPASES_POR_FRASE;
    const cierre = enLaFrase === COMPASES_POR_FRASE - 1;
    const sale = (probabilidad) => Math.random() < probabilidad;
    if (enLaFrase === 1 && pasoEnCompas === 0 && sale(manera.sirena)) return ['sirena'];
    if ((enLaFrase === 1 || enLaFrase === 2) && pasoEnCompas === 12 && sale(manera.muelle)) return ['muelle'];
    if (!cierre || pasoEnCompas !== 8) return [];
    const gestos = [];
    if (sale(manera.cinta)) gestos.push('cinta'); else if (sale(manera.eco)) gestos.push('melodia');
    if (sale(manera.bajo)) gestos.push('bajo');   // y los graves caen con la frase nueva
    return gestos;
  }

  function alPaso(momento) {
    if (!momento.enRadio) return;
    const { cuando, pasoEnCompas, duracion, ctx } = momento;
    if (pasoEnCompas % 4 !== 0) return;
    cola = cola.filter((pedido) => pedido.ctx === ctx && cuando - pedido.desde <= CADUCA_LO_PEDIDO_S);
    const ahora = cola.filter((pedido) => pedido.gesto !== 'muelle' || PASOS_DEL_GOLPE.includes(pasoEnCompas));
    cola = cola.filter((pedido) => !ahora.includes(pedido));
    const gestos = new Set([...ahora.map((pedido) => pedido.gesto), ...loQueTocaSolo(momento)]);
    if (!gestos.size) return;
    const mesa = mesaDe(ctx);
    if (!mesa) return;
    if (cuando >= cintaLibreDesde || cintaLibreDesde - cuando > 10) mesa.bus.retardo.delayTime.setTargetAtTime(Math.min(2.9, duracion * PASOS_DEL_ECO), cuando, 0.02);
    const pedidos = new Set(ahora.map((pedido) => pedido.gesto));
    for (const gesto of gestos) tocar(gesto, mesa, momento, pedidos.has(gesto));
  }

  /** Se apunta al reloj solo mientras hay algo que hacer en la radio. */
  function atender() {
    const reloj = puente()?.makina;
    if (!reloj) return;
    const hayQueEstar = suena() && (nivel() > 0 || cola.length > 0);
    if (hayQueEstar === apuntado) return;
    apuntado = hayQueEstar;
    if (hayQueEstar) reloj.suscribir(NOMBRE, alPaso, { anticipoEnLaRadio: ANTICIPO_S });
    else reloj.soltar(NOMBRE);
  }

  function pedir(gesto) {
    if (!GESTOS.includes(gesto) || !suena()) return false;
    const { ctx } = puente().dondeSuena();
    if (!cola.some((pedido) => pedido.gesto === gesto)) cola.push({ gesto, desde: ctx.currentTime, ctx });   // dos toques seguidos son uno
    atender();
    return true;
  }

  function iniciar() {
    if (!puente() || !window.TecnicoDeDub) return;
    puente().tecnicoEnLaRadio = { GESTOS, suena, atender, pedir, soltarTodo: () => { cola = []; atender(); }, estado: () => ({ ...cuenta, apuntado }) };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

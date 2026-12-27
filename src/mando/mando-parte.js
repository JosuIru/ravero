/**
 * MANDO MÓVIL — LOS EFECTOS A UNA SOLA PARTE (2026-11-16)
 * =======================================================
 * Los diales de Efectos movían la mezcla ENTERA. El truco más usado de un DJ es otro: filtrar la música y dejar el
 * bombo seco, o meter el lo-fi solo a la batería. El móvil elige a qué parte van (`{tipo:"parte", parte}`):
 *   · "todo"    → como siempre, sobre el máster;
 *   · "musica"  → solo la música (todo menos la batería);
 *   · "bateria" → solo la batería.
 *
 * CÓMO, sin recablear nada: cada parte llega a masterBus desde UN nodo (la batería desde su presencia, la música
 * desde su fader tras el limitador). Aquí se toma de ese nodo y:
 *   · se RESTA en masterBus (la misma señal en negativo, en el mismo sitio: se cancela muestra a muestra);
 *   · se pasa por SU cadena —paso alto, paso bajo con resonancia, aislador de tres bandas y el color (jet, lo-fi,
 *     saturación: mando-color.js montado sobre esta cadena)— y se devuelve a masterBus.
 * Las dos tomas suben y bajan a la vez (fundido cruzado), así cambiar de parte no da un salto.
 *
 * Qué va a la parte: filtro, resonancia, graves, medios, agudos, jet, lo-fi y saturación (EN_LA_PARTE). Mientras
 * hay una parte elegida esos diales dejan el máster en paz (mando-desvio.js los pone a cero allí). El picado y los
 * envíos propios a reverb y eco eligen su parte en mando-desvio.js. Los gestos (freno, tiro, ruido, anchura) y el
 * bombeo siguen siendo de toda la mezcla. Con la radio no hay partes: llega ya mezclada.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const PARTES = ['todo', 'musica', 'bateria'];
  const EN_LA_PARTE = ['filtro', 'resonancia', 'graves', 'medios', 'agudos', 'jet', 'lofi', 'saturacion'];
  const FILTRO_TECHO_HZ = 18000;
  const FILTRO_OCTAVAS_ABAJO = 4;      // a tope abajo: 18 kHz → 1,1 kHz
  const PASO_ALTO_SUELO_HZ = 20;
  const FILTRO_OCTAVAS_ARRIBA = 7;     // a tope arriba: 20 Hz → 2,5 kHz (la batería se queda en platos)
  const Q_PLANA_DB = 20 * Math.log10(Math.SQRT1_2);   // Butterworth: en Web Audio la Q de un paso bajo/alto va en dB
  const RESONANCIA_DB_A_TOPE = 12;
  const RESONANCIA_AL_MOVER_DB = 3;    // el «wooo» del filtro al moverlo, aunque la resonancia esté en el centro
  const AISLADOR_QUITA_DB = 40;
  const AISLADOR_SUBE_DB = 6;
  const RAMPA_S = 0.03;
  const FUNDIDO_S = 0.05;
  const QUIETA_ANTES_DE_SOLTAR_MS = 3000;

  let parte = 'todo';

  function tomaDe(cual) {
    if (cual === 'bateria') return window.drumsBusPresenceNode || null;
    if (cual === 'musica') return window.musicBusPostGainNode || null;
    return null;
  }

  function llevar(parametro, objetivo, ctx) {
    if (parametro.__objetivo !== undefined && Math.abs(parametro.__objetivo - objetivo) < 1e-5) return;
    parametro.__objetivo = objetivo;
    parametro.setTargetAtTime(objetivo, Number(ctx.currentTime) || 0, RAMPA_S);
  }

  /** La cadena de una parte: toma → (resta en el máster | entrada → filtros → aislador → color → salida → máster). */
  function montarCadena(ctx, cual) {
    const toma = tomaDe(cual);
    const master = window.masterBus;
    if (!toma || !master || typeof ctx.createBiquadFilter !== 'function') return null;
    const nodos = [];
    const crear = (nodo) => { nodos.push(nodo); return nodo; };
    const filtro = (tipo, frecuencia) => { const nodo = crear(ctx.createBiquadFilter()); nodo.type = tipo; nodo.frequency.value = frecuencia; return nodo; };
    const resta = crear(ctx.createGain());
    resta.gain.value = 0;
    const entrada = crear(ctx.createGain());
    entrada.gain.value = 0;
    const pasoAlto = filtro('highpass', PASO_ALTO_SUELO_HZ);
    const pasoBajo = filtro('lowpass', Math.min(FILTRO_TECHO_HZ, ctx.sampleRate / 2 - 100));
    pasoAlto.Q.value = Q_PLANA_DB;
    pasoBajo.Q.value = Q_PLANA_DB;
    const graves = filtro('lowshelf', 250);
    const medios = filtro('peaking', 1000);
    medios.Q.value = 0.7;
    const agudos = filtro('highshelf', 3500);
    const salida = crear(ctx.createGain());
    entrada.connect(pasoAlto);
    pasoAlto.connect(pasoBajo);
    pasoBajo.connect(graves);
    graves.connect(medios);
    medios.connect(agudos);
    agudos.connect(salida);
    salida.connect(master);
    resta.connect(master);
    toma.connect(resta);
    toma.connect(entrada);
    const colorDelMando = window.MandoDesvio && window.MandoDesvio.color;
    const color = colorDelMando ? colorDelMando.montar(ctx, { toma: agudos, vuelta: salida }) : null;
    return { ctx, cual, toma, nodos, resta, entrada, pasoAlto, pasoBajo, graves, medios, agudos, color, quietaDesde: 0 };
  }

  function desmontarCadena(cadena) {
    if (cadena.color) cadena.color.desmontar();
    for (const destino of [cadena.resta, cadena.entrada]) {
      try { cadena.toma.disconnect(destino); } catch (e) { window.RedDeFallos?.anotar(e, 'mando-parte.js · soltar la toma'); }
    }
    for (const nodo of cadena.nodos) {
      try { nodo.disconnect(); } catch (e) { window.RedDeFallos?.anotar(e, 'mando-parte.js · desmontar'); }
    }
  }

  function animarCadena(cadena, valores, elegida) {
    const { ctx } = cadena;
    // Solo se mete en medio si algún dial de la parte pide algo: quieta, la parte suena por su camino de siempre.
    const pide = elegida && EN_LA_PARTE.some((clave) => (Number(valores[clave]) || 0) !== 0);
    const presencia = pide ? 1 : 0;
    llevar(cadena.entrada.gain, presencia, ctx);
    llevar(cadena.resta.gain, -presencia, ctx);
    const deLaParte = (clave) => (elegida ? Number(valores[clave]) || 0 : 0);
    const filtroPedido = deLaParte('filtro');
    const resonancia = deLaParte('resonancia');
    const techo = Math.min(FILTRO_TECHO_HZ, ctx.sampleRate / 2 - 100);
    llevar(cadena.pasoBajo.frequency, filtroPedido < 0 ? techo * Math.pow(2, filtroPedido * FILTRO_OCTAVAS_ABAJO) : techo, ctx);
    llevar(cadena.pasoAlto.frequency, filtroPedido > 0 ? PASO_ALTO_SUELO_HZ * Math.pow(2, filtroPedido * FILTRO_OCTAVAS_ARRIBA) : PASO_ALTO_SUELO_HZ, ctx);
    // En Web Audio la Q de un paso bajo/alto va en dB: el filtro que trabaja resuena, el otro se queda plano.
    const agudeza = Math.min(1, Math.abs(filtroPedido) / 0.25) * (RESONANCIA_AL_MOVER_DB + Math.max(0, resonancia) * RESONANCIA_DB_A_TOPE);
    llevar(cadena.pasoBajo.Q, filtroPedido < 0 ? Q_PLANA_DB + agudeza : Q_PLANA_DB, ctx);
    llevar(cadena.pasoAlto.Q, filtroPedido > 0 ? Q_PLANA_DB + agudeza : Q_PLANA_DB, ctx);
    for (const banda of ['graves', 'medios', 'agudos']) {
      const valor = deLaParte(banda);
      llevar(cadena[banda].gain, valor < 0 ? valor * AISLADOR_QUITA_DB : valor * AISLADOR_SUBE_DB, ctx);
    }
    if (cadena.color) cadena.color.animar({ jet: deLaParte('jet'), lofi: deLaParte('lofi'), saturacion: deLaParte('saturacion') });
    // Ya fundida y sin pedir nada: se suelta (el siguiente cambio de parte la vuelve a montar).
    if (pide) cadena.quietaDesde = 0;
    else if (!cadena.quietaDesde) cadena.quietaDesde = Date.now();
    return !pide && Date.now() - cadena.quietaDesde > QUIETA_ANTES_DE_SOLTAR_MS;
  }

  /** Lo monta mando-desvio.js con sus nodos y lo anima en su bucle, como el color y los gestos. */
  function montar(ctx) {
    const cadenas = new Map();   // 'musica' | 'bateria' → cadena
    return {
      animar(valores) {
        if (parte !== 'todo' && !cadenas.has(parte) && EN_LA_PARTE.some((clave) => (Number(valores[clave]) || 0) !== 0)) {
          const nueva = montarCadena(ctx, parte);
          if (nueva) cadenas.set(parte, nueva);
        }
        for (const [cual, cadena] of cadenas) {
          // Si el motor rehízo el grafo (otro masterBus), esta cadena ya no suena: fuera, y la siguiente vuelta la rehace.
          const caducada = cadena.toma !== tomaDe(cual);
          if (caducada || animarCadena(cadena, valores, cual === parte)) {
            desmontarCadena(cadena);
            cadenas.delete(cual);
          }
        }
      },
      desmontar() {
        for (const cadena of cadenas.values()) desmontarCadena(cadena);
        cadenas.clear();
      },
      estado: () => [...cadenas.values()].map((cadena) => ({ cual: cadena.cual, entrada: cadena.entrada.gain.__objetivo || 0, corteBajo: cadena.pasoBajo.frequency.__objetivo, corteAlto: cadena.pasoAlto.frequency.__objetivo })), // sondas
    };
  }

  /** Los valores que se quedan en el máster: con una parte elegida, lo de EN_LA_PARTE va a la parte y no aquí. */
  function paraElMaster(valores) {
    if (parte === 'todo') return valores;
    const copia = Object.assign({}, valores);
    for (const clave of EN_LA_PARTE) copia[clave] = 0;
    return copia;
  }

  function contestar(dato) {
    const puente = window.MandoMovil;
    if (puente && typeof puente.enviar === 'function') puente.enviar({ v: 1, tipo: 'acuse', accion: 'parte', aceptada: true, motivo: null, parte });
    if (puente && typeof puente.enviarEstado === 'function' && dato) puente.enviarEstado();
  }

  function recibir(dato) {
    if (PARTES.indexOf(dato.parte) < 0) return;
    parte = dato.parte;
    contestar(dato);
    // Que el bucle de los desvíos ande aunque ningún dial se haya movido aún: la parte se monta en él.
    const desvio = window.MandoDesvio;
    if (desvio && typeof desvio.asegurarDesvioEnvios === 'function' && window.audioCtx) desvio.asegurarDesvioEnvios(window.audioCtx);
  }

  /** Sin móviles en la sala: la mezcla entera, como siempre. */
  function soltar() {
    const puente = window.MandoMovil;
    if (puente && typeof puente.mandos === 'function' && puente.mandos() > 0) return; // aún queda alguien: su elección sigue
    parte = 'todo';
  }

  function iniciar() {
    const puente = window.MandoMovil;
    if (puente && puente.extensiones) puente.extensiones.parte = { recibir, soltar };
    if (window.MandoDesvio) window.MandoDesvio.parte = { montar, paraElMaster, actual: () => parte, EN_LA_PARTE };
  }

  // Se carga después de mando-desvio.js y mando-color.js: su oyente salta después y MandoDesvio ya existe.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

/**
 * DUELO DE RAVEROS, a aplausos (2026-10-06)
 * =========================================
 * Dos Ravero en conjunto (mando-conjunto.js: mismo tempo, tono y acordes, cada uno su estilo) se
 * turnan: TURNOS de COMPASES_POR_TURNO compases, este primero y el rival después, dos veces cada
 * uno. Mientras toca uno, el otro CALLA (los dos siguen componiendo: al volver no hay arranque).
 *
 * VOTA EL PÚBLICO CON LAS REACCIONES: cada 🔥 👏 🙌 💃 ❤️ que llega del móvil cuenta para quien está
 * sonando en ese momento. Así no hace falta otra pantalla en el móvil, y el que aplaude en el drop
 * del otro, le está votando. Al final gana el más aplaudido, que se queda VUELTA_DE_HONOR compases
 * solo; luego vuelven a sonar los dos.
 *
 * Se empieza desde «🔗 Conectados» (⚔ junto al compañero). Los cambios caen en el 1 de su compás:
 *   · aquí, con una rampa en directMonitorGain programada en el tiempo de audio de ese 1;
 *   · en el rival, con un mensaje `duelo-turno` que lleva la HORA DE SALIDA de ese 1 (el reloj común)
 *     y se manda un compás antes; él la pasa a su tiempo de audio y programa la misma rampa.
 * Por qué directMonitorGain y no masterOutputGain: el arranque y el vigilante de salud vuelven a poner
 * masterOutputGain a 1 (lo mismo que en la reserva, mando-reserva.js). Y sin la ruta <audio> del
 * segundo plano, que dejaría el silencio sin efecto.
 *
 * Todos (móviles y pantallas de Imagen) reciben el marcador (`duelo`) en cada cambio y con cada aplauso.
 * Sin duelo, nada. Sin global nuevo: MandoMovil.duelo (máster) y RaveroConjunto.duelo (rival).
 */
(function () {
  'use strict';

  const COMPASES_POR_TURNO = 8;
  const TURNOS = ['A', 'B', 'A', 'B'];
  const VUELTA_DE_HONOR = 8;
  const FUNDIDO_S = 0.12; // lo justo para que el corte no chasquee: el 1 sigue siendo el 1
  const CADA_MS = 100;

  /** Rampa de la última ganancia antes de los altavoces, a partir de un tiempo de audio. */
  function salidaEn(valor, tiempoAudio) {
    const ganancia = window.directMonitorGain;
    const ctx = window.audioCtx;
    if (!ganancia || !ctx) return;
    try {
      const desde = Math.max(ctx.currentTime, tiempoAudio - FUNDIDO_S / 2);
      ganancia.gain.cancelScheduledValues(desde);
      ganancia.gain.setValueAtTime(ganancia.gain.value, desde);
      ganancia.gain.linearRampToValueAtTime(valor, desde + FUNDIDO_S);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'callar o abrir la salida en el duelo');
    }
  }

  function sinRutaDeSegundoPlano() {
    window.BACKGROUND_PLAYBACK = false;
    if (window.BackgroundPlayback?.isActive?.()) window.BackgroundPlayback.disable();
  }

  // --- EL RIVAL (el compañero que abrió el enlace con &m=compone) --------------------------------
  function comoRival(conjunto) {
    let suena = true;
    const cuentas = { turnos: 0, ultimo: null };
    conjunto.alMensaje((dato) => {
      if (!dato || dato.tipo !== 'duelo-turno' || typeof dato.suena !== 'boolean') return;
      sinRutaDeSegundoPlano();
      const cuando = Number.isFinite(Number(dato.hora)) ? conjunto.tiempoDeAudio(Number(dato.hora)) : null;
      const ctx = window.audioCtx;
      suena = dato.suena;
      calladoDesdeMs = suena ? 0 : Date.now();
      cuentas.turnos += 1;
      cuentas.ultimo = dato.suena ? 'suena' : 'calla';
      salidaEn(dato.suena ? 1 : 0, cuando === null || !ctx ? (ctx ? ctx.currentTime : 0) : cuando);
    });
    // VIGILANTE (12-09): solo otro `duelo-turno` volvía a abrir la salida. Si el rival reconectaba en su turno de
    // callar (el máster le mandaba el «suena» a su id viejo), si el máster se cerraba o si al darle a pausa y play
    // el máster volvía al compás 0, el rival se quedaba mudo para siempre, sin aviso. Nadie calla más que el turno
    // más largo (8 compases, o la vuelta de honor): pasado eso y dos compases de margen sin noticias, vuelve a sonar.
    let calladoDesdeMs = 0;
    setInterval(() => {
      if (suena || !calladoDesdeMs) return;
      const bpm = Number(window.state && window.state.bpm) || 120;
      const compasMs = (240 / Math.max(40, bpm)) * 1000;
      if (Date.now() - calladoDesdeMs < (Math.max(COMPASES_POR_TURNO, VUELTA_DE_HONOR) + 2) * compasMs) return;
      suena = true;
      calladoDesdeMs = 0;
      cuentas.ultimo = 'suena (sin noticias del máster)';
      const ctx = window.audioCtx;
      salidaEn(1, ctx ? ctx.currentTime : 0);
    }, 2000);
    conjunto.duelo = { suena: () => suena, cuentas: () => Object.assign({}, cuentas) };
  }

  // --- EL MÁSTER --------------------------------------------------------------------------------
  function comoMaster() {
    const puente = window.MandoMovil;
    if (!puente) return;
    let duelo = null; // { rival, inicio, aplausos:{A,B}, programados:Set, fase, ganador }

    function compasAhora() {
      const ctx = window.audioCtx;
      return ctx && window.NotasCompartidas ? window.NotasCompartidas.compasDeTiempo(ctx.currentTime) : null;
    }

    /** Quién suena en un compás del duelo ('A', 'B' o 'los dos'), y en qué turno. */
    function quienEn(compas) {
      if (!duelo || compas === null) return { quien: 'los dos', turno: null };
      const desde = compas - duelo.inicio;
      if (desde < 0) return { quien: 'los dos', turno: null };
      const turno = Math.floor(desde / COMPASES_POR_TURNO);
      if (turno < TURNOS.length) return { quien: TURNOS[turno], turno };
      if (duelo.ganador && desde < TURNOS.length * COMPASES_POR_TURNO + VUELTA_DE_HONOR) return { quien: duelo.ganador, turno: TURNOS.length };
      return { quien: 'los dos', turno: null };
    }

    function marcador() {
      if (!duelo) return null;
      const compas = compasAhora();
      const ahora = quienEn(compas);
      const finTurno = ahora.turno === null ? null : duelo.inicio + (ahora.turno + 1) * COMPASES_POR_TURNO;
      return {
        v: 1, tipo: 'duelo', fase: duelo.fase, quien: ahora.quien, turno: ahora.turno, turnos: TURNOS.length,
        quedanCompases: finTurno === null || compas === null ? null : Math.max(0, Math.ceil(finTurno - compas)),
        nombres: duelo.nombres, aplausos: Object.assign({}, duelo.aplausos), ganador: duelo.ganador,
      };
    }

    function contar() {
      const mensaje = marcador();
      if (mensaje) puente.enviar(mensaje);
    }

    /** Programa (un compás antes) cada cambio de quién suena: aquí con una rampa, allí con un mensaje. */
    function vigilar() {
      if (!duelo) return;
      // Si el rival se ha ido (o ha caducado), se acaba: aquí vuelve a sonar todo.
      const conjunto = puente.conjunto;
      if (conjunto && typeof conjunto.ids === 'function' && conjunto.ids().indexOf(duelo.rival) < 0) {
        parar();
        return;
      }
      const compas = compasAhora();
      if (compas === null) return;
      const siguiente = Math.floor(compas) + 1;
      const finDeLosTurnos = duelo.inicio + TURNOS.length * COMPASES_POR_TURNO;
      if (!duelo.programados.has(siguiente) && siguiente - compas < 1) {
        duelo.programados.add(siguiente);
        let cambio = false;
        // En el último compás de los turnos se decide el ganador (más aplausos; empate = los dos), ANTES
        // de mirar quién suena en el compás que viene: la vuelta de honor empieza en ese 1.
        if (siguiente === finDeLosTurnos && duelo.fase === 'turnos') {
          duelo.fase = 'fin';
          duelo.ganador = duelo.aplausos.A === duelo.aplausos.B ? null : duelo.aplausos.A > duelo.aplausos.B ? 'A' : 'B';
          cambio = true;
        }
        const antes = quienEn(siguiente - 1).quien;
        const despues = quienEn(siguiente).quien;
        const tiempo = window.NotasCompartidas.tiempoDeCompas(siguiente);
        if (antes !== despues && tiempo !== null) {
          salidaEn(despues === 'B' ? 0 : 1, tiempo);
          const hora = puente.reloj ? puente.reloj.horaDeSalida(tiempo) : null;
          puente.enviar({ v: 1, tipo: 'duelo-turno', para: duelo.rival, suena: despues !== 'A', hora: Number.isFinite(hora) ? hora : null });
          cambio = true;
        }
        if (cambio) contar();
      }
      if (duelo.fase === 'fin' && compas > finDeLosTurnos && quienEn(compas).quien === 'los dos') {
        duelo.fase = 'acabado';
        contar();
        duelo = null;
      }
    }

    function empezar(rival) {
      const compas = compasAhora();
      if (compas === null || typeof rival !== 'string') return false;
      sinRutaDeSegundoPlano();
      const estado = typeof puente.estado === 'function' ? puente.estado() : null;
      const delRival = puente.conjunto && typeof puente.conjunto.estadoDe === 'function' ? puente.conjunto.estadoDe(rival) : null;
      duelo = {
        rival: rival,
        // Dos compases de margen: el rival recibe su primer «calla» un compás antes de que haga falta.
        inicio: Math.floor(compas) + 2,
        aplausos: { A: 0, B: 0 },
        programados: new Set(),
        fase: 'turnos',
        ganador: null,
        nombres: { A: 'Este Ravero' + (estado && estado.genero ? ' · ' + estado.genero : ''), B: 'Ravero ' + rival + (delRival && delRival.genero ? ' · ' + delRival.genero : '') },
      };
      contar();
      return true;
    }

    function parar() {
      if (!duelo) return;
      const ctx = window.audioCtx;
      salidaEn(1, ctx ? ctx.currentTime : 0);
      puente.enviar({ v: 1, tipo: 'duelo-turno', para: duelo.rival, suena: true, hora: null });
      duelo.fase = 'acabado';
      contar();
      duelo = null;
    }

    /** Una reacción del público: un aplauso para quien suena AHORA (mando-reacciones.js). */
    function alReaccion() {
      if (!duelo || duelo.fase !== 'turnos') return;
      const quien = quienEn(compasAhora()).quien;
      if (quien !== 'A' && quien !== 'B') return;
      duelo.aplausos[quien] += 1;
      contar();
    }

    setInterval(vigilar, CADA_MS);
    puente.duelo = {
      empezar: empezar,
      parar: parar,
      alReaccion: alReaccion,
      enDuelo: () => !!duelo,
      rival: () => (duelo ? duelo.rival : null),
      marcador: marcador,
    };
  }

  const conjunto = window.RaveroConjunto;
  if (conjunto && conjunto.modo === 'compone') {
    comoRival(conjunto);
    return;
  }
  if (new URLSearchParams(location.search).get('mando')) {
    comoMaster();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', comoMaster, { once: true });
  }
})();

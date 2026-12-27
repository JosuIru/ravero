/**
 * SEMÁFORO DE ESCUCHA — "¿vale lo que estoy oyendo?" (2026-10-08).
 * ============================================================================
 * El usuario escucha a diario y solo avisa cuando algo le canta. Pero «a veces estoy escuchando
 * mientras corren sondas y no escucho realmente cómo debería sonar y me parecen falsos bugs»: con
 * el hilo de audio ahogado, el gobernador aplana la composición y hay notas tragadas, así que lo
 * que oye es OTRA canción. Más de una queja perseguida salió de ahí.
 *
 * Aquí se junta en UNA píldora de la mesa (#statusEscucha) lo que ya mide el motor y lo que sabe
 * la máquina:
 *   - atraso del reloj de audio frente al de pared, medido aquí cada 2 s (el gobernador adaptativo
 *     publica el suyo, pero solo tras 60 s de calentamiento; para avisar hace falta antes);
 *   - lag del planificador (performanceMonitorSchedulerLagEma), el mismo que dispara el freeze;
 *   - si hay una SONDA con el candado de medida, preguntado al servidor de desarrollo
 *     (/__dev/semaforo-de-escucha.json). Solo si la página viene con puerto explícito (el
 *     servidor de casa, :8123/:8124): el deploy va por el puerto por defecto y ni pregunta — antes
 *     preguntaba una vez y dejaba un 404 rojo en la consola de cada oyente.
 *
 * Tres estados: 'limpia' (verde: lo que oyes es el motor), 'cargada' (ámbar: carga puntual,
 * sospecha), 'sucia' (rojo: sonda corriendo o hilo ahogado: esa escucha no cuenta). Se guarda un
 * historial de los últimos 30 min de ventanas no limpias con su hora, para que cuando llegue la
 * queja («el reggae chilla a las 22:14») se pueda comprobar si en ese momento se oía bien:
 *   SemaforoDeEscucha.estado() · SemaforoDeEscucha.historial() · SemaforoDeEscucha.informe()
 *
 * Namespace único: window.SemaforoDeEscucha. Solo lee; nunca toca el motor.
 * Apagar: window.SEMAFORO_DE_ESCUCHA = false.
 */
(function () {
  'use strict';

  const CADA_MS = 2000;
  const PREGUNTAR_MAQUINA_CADA_MS = 10000;
  const RUTA_MAQUINA = '/__dev/semaforo-de-escucha.json';
  const HISTORIAL_MS = 30 * 60 * 1000;
  // Umbrales: un equipo sano mide 0-3 ms de atraso por ventana (ver audio-adaptive-governor);
  // 60 ms en 2 s ya se oye como microcorte; el planificador dispara el freeze a 38.
  const ATRASO_CARGADA_MS = 25;
  const ATRASO_SUCIA_MS = 60;
  const LAG_CARGADA = 18;
  const LAG_SUCIA = 38;
  // 98 y no 80 (2026-11-08, el usuario: «mi PC rara vez baja de 96 cuando está trabajando»). Este portátil vive a
  // 90-96 °C con la CPU a su frecuencia; con 80 el ámbar estaba siempre encendido y no decía nada. A 98 roza el
  // límite (100) y ahí sí empieza a frenar.
  const TEMPERATURA_CARGADA_C = 98;

  let referenciaPared = 0;
  let referenciaAudio = 0;
  let maquina = { sondaCorriendo: null, temperaturaC: null, cargaPorNucleo: null, reservadoParaTi: false };
  let servidorSinRuta = !location.port;
  let ultimaPreguntaMs = 0;
  let estadoActual = { semaforo: 'limpia', motivo: 'arrancando', atrasoMs: 0, lag: 0, enMs: Date.now() };
  const historial = [];

  function medirAtrasoMs() {
    const ctx = window.audioCtx;
    const reproduciendo = Boolean(window.state && window.state.playing);
    if (!ctx || ctx.state !== 'running' || !reproduciendo || document.hidden) {
      referenciaPared = 0;
      return 0;
    }
    const ahoraPared = performance.now();
    const ahoraAudio = ctx.currentTime;
    if (!referenciaPared) { referenciaPared = ahoraPared; referenciaAudio = ahoraAudio; return 0; }
    const esperadoMs = ahoraPared - referenciaPared;
    const realMs = (ahoraAudio - referenciaAudio) * 1000;
    referenciaPared = ahoraPared; referenciaAudio = ahoraAudio;
    return Math.max(0, Math.round(esperadoMs - realMs));
  }

  function preguntarALaMaquina() {
    if (servidorSinRuta) return;
    const ahora = Date.now();
    if (ahora - ultimaPreguntaMs < PREGUNTAR_MAQUINA_CADA_MS) return;
    ultimaPreguntaMs = ahora;
    fetch(RUTA_MAQUINA, { cache: 'no-store' })
      .then((respuesta) => {
        if (!respuesta.ok) { servidorSinRuta = true; return null; }
        return respuesta.json();
      })
      .then((datos) => {
        if (!datos) return;
        maquina = Object.assign({}, maquina, datos);
        // La píldora es para quien desarrolla: solo se enseña si contesta el servidor de casa.
        // En el deploy la ruta no existe y el oyente nunca ve temperaturas ni sondas.
        const pildora = document.getElementById('statusEscucha');
        if (pildora && pildora.hidden) pildora.hidden = false;
      })
      .catch(() => { servidorSinRuta = true; });
  }

  function juzgar(atrasoMs, lag) {
    if (maquina.sondaCorriendo === true) {
      return maquina.reservadoParaTi
        ? { semaforo: 'limpia', motivo: 'reservado para ti' }
        : { semaforo: 'sucia', motivo: 'sonda midiendo' };
    }
    if (atrasoMs >= ATRASO_SUCIA_MS) return { semaforo: 'sucia', motivo: `audio ahogado ${atrasoMs} ms` };
    if (lag >= LAG_SUCIA) return { semaforo: 'sucia', motivo: `planificador ${Math.round(lag)}` };
    if (atrasoMs >= ATRASO_CARGADA_MS) return { semaforo: 'cargada', motivo: `atraso ${atrasoMs} ms` };
    if (lag >= LAG_CARGADA) return { semaforo: 'cargada', motivo: `planificador ${Math.round(lag)}` };
    if (Number(maquina.temperaturaC) >= TEMPERATURA_CARGADA_C) return { semaforo: 'cargada', motivo: `${Math.round(maquina.temperaturaC)} °C` };
    return { semaforo: 'limpia', motivo: 'limpia' };
  }

  function pintar() {
    const pildora = document.getElementById('statusEscucha');
    if (!pildora) return;
    const texto = estadoActual.semaforo === 'limpia' ? 'Escucha: limpia'
      : estadoActual.semaforo === 'cargada' ? `Escucha: con carga (${estadoActual.motivo})`
      : `Escucha: NO cuenta (${estadoActual.motivo})`;
    if (pildora.textContent !== texto) pildora.textContent = texto;
    if (pildora.dataset.semaforo !== estadoActual.semaforo) pildora.dataset.semaforo = estadoActual.semaforo;
  }

  function tic() {
    try {
      preguntarALaMaquina();
      const atrasoMs = medirAtrasoMs();
      const lag = Number(window.performanceMonitorSchedulerLagEma) || 0;
      const juicio = juzgar(atrasoMs, lag);
      estadoActual = Object.assign({ atrasoMs, lag, enMs: Date.now() }, juicio);
      if (juicio.semaforo !== 'limpia') {
        historial.push(estadoActual);
        const limite = Date.now() - HISTORIAL_MS;
        while (historial.length && historial[0].enMs < limite) historial.shift();
      }
      pintar();
    } catch (error) { window.RedDeFallos?.avisar(error, 'SemaforoDeEscucha.tic'); }
  }

  /** ¿Se oía bien hace N minutos? Para contrastar una queja con el momento en que se oyó. */
  function informe(ultimosMinutos) {
    const desde = Date.now() - (Number(ultimosMinutos) || 30) * 60 * 1000;
    const sucias = historial.filter((h) => h.enMs >= desde);
    if (!sucias.length) return `Escucha limpia en los últimos ${ultimosMinutos || 30} min.`;
    const porMotivo = {};
    for (const h of sucias) porMotivo[h.semaforo + ': ' + h.motivo.replace(/\d+/g, 'N')] = (porMotivo[h.semaforo + ': ' + h.motivo.replace(/\d+/g, 'N')] || 0) + 1;
    const primera = new Date(sucias[0].enMs).toLocaleTimeString();
    const ultima = new Date(sucias[sucias.length - 1].enMs).toLocaleTimeString();
    return `${sucias.length} ventanas no limpias entre ${primera} y ${ultima}: `
      + Object.entries(porMotivo).map(([clave, n]) => `${clave} ×${n}`).join(', ');
  }

  window.SemaforoDeEscucha = {
    estado: () => Object.assign({}, estadoActual, { maquina: Object.assign({}, maquina) }),
    historial: () => historial.slice(),
    informe,
  };

  function arrancar() {
    if (window.SEMAFORO_DE_ESCUCHA === false) return;
    setInterval(tic, CADA_MS);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar, { once: true });
  else arrancar();
})();

/**
 * ECO DUB DE SUEÑO — algunas frases del lead se van en ecos que giran alrededor
 * ============================================================================
 * Petición (2026-10-08, oído): "más efectos hipnóticos a sueño que te hipnotice y te duerma…
 * el efecto ese giratorio y efectos de ese tipo, eco en algunas melodías un poco rollo dub".
 *
 * En dub el eco COMPONE: una nota lanzada al delay en el momento justo contesta en el silencio
 * siguiente, y cada repetición vuelve más oscura y más lejos. En sueño eso hace dos trabajos a
 * la vez: llena el hueco entre frases del ney sin añadir notas (nada nuevo que despierte) y
 * repite —la repetición que se apaga es, literalmente, el mecanismo de la hipnosis—.
 *
 * POR QUÉ UN ENVÍO PROPIO. Los canales melódicos por pista (trigger-one-shot →
 * getCanalMelodicoDePista) no tienen envío de delay: `lanzarDelay` de production-fx busca
 * `postDelaySend`, que solo existe en los cinco canales del mixer clásico, así que
 * `lanzarEcoDePista('lead')` no hace nada en ninguna pista melódica. Aquí cada contexto tiene su
 * bus de eco y cada canal de lead se le engancha con un GainNode que nace a 0 y solo se abre en
 * la nota lanzada (post-fader: el eco sigue al fader de la pista).
 *
 * EL GIRO. La salida del eco pasa por un panoramizador con un LFO lentísimo (~0,035 Hz, una
 * vuelta cada ~30 s), de la familia del paseo de `otherworlds` en la atmósfera, que es el efecto
 * giratorio que el usuario ya celebró ("lo de lado a lado es GENIAL"). Tasa distinta a la suya
 * (0,018 Hz) para que no viajen juntos. OJO mono (altavoz del móvil): con la ley equal-power la
 * suma L+R oscila ±1,5 dB con el paneo; en un eco de fondo es una ola más, no un bache.
 *
 * TIEMPO Y CONTEXTO. Todo se programa con el `time` de la nota y en el contexto de su canal,
 * así que vale igual en vivo y en el render offline de la radio (cada trozo, su bus).
 *
 * Coste: por contexto un DelayNode, dos filtros, un panner y un LFO; por canal de lead, un gain.
 * Ajustes: window.EcoDubDeSueno.ajustes = { activo, probabilidad, nivel, realimentacion, salida }
 * (activo = false lo apaga).
 */
(function () {
  'use strict';

  const ajustes = {
    activo: true,
    probabilidad: 0.35,      // de cada nota de lead CANDIDATA (pasada la espera): gesto, no tic
    nivel: 0.8,              // apertura del envío durante la tirada
    realimentacion: 0.55,    // ~6-8 repeticiones audibles antes de perderse
    salida: 0.6,             // nivel del retorno del eco en la mezcla
  };
  // Espera entre tiradas, en compases: que el eco sea un acontecimiento entre frases.
  const ESPERA_MIN_COMPASES = 2;
  const ESPERA_MAX_COMPASES = 4;
  // Las pistas que cantan la melodía en sueño: el lead del sorteo por canción (ver el mapa de
  // ingravidez, que deja lead/instrument/guitar_lead sin fijar a propósito).
  const PISTAS_DE_MELODIA = /^(lead|instrument|melody|guitar_lead)$/;

  const busPorContexto = new WeakMap();
  const envioPorCanal = new WeakMap();
  const proximaTiradaPorContexto = new WeakMap();
  const contadores = { tiradas: 0, sinCanal: 0 };

  function duracionDePaso() {
    if (typeof window.stepDuration === 'function') {
      const segundos = Number(window.stepDuration());
      if (Number.isFinite(segundos) && segundos > 0) return segundos;
    }
    const pulsaciones = Number(window.state?.bpm) || 60;
    return 60 / pulsaciones / 4;
  }

  function busDeEco(contexto) {
    let bus = busPorContexto.get(contexto);
    if (bus) return bus;
    const destino = typeof window.busDelContexto === 'function'
      ? window.busDelContexto(contexto, window.musicBus, window.masterBus)
      : null;
    if (!destino) return null;
    try {
      const entrada = contexto.createGain();
      const retardo = contexto.createDelay(3);
      // Corchea con puntillo (3 pasos): el eco clásico del dub, que cae a contratiempo del pulso.
      retardo.delayTime.value = Math.min(2.9, duracionDePaso() * 3);
      const realimentacion = contexto.createGain();
      realimentacion.gain.value = Math.max(0, Math.min(0.8, Number(ajustes.realimentacion) || 0));
      // Cada vuelta pierde graves (no embarra el colchón) y agudos (el eco de cinta se oscurece
      // y se aleja). El pasabajos va más cerrado que el ping-pong de club: en sueño lo agudo
      // desvela, y una cola que se apaga hacia lo grave es exactamente "irse durmiendo".
      const pasaAltos = contexto.createBiquadFilter();
      pasaAltos.type = 'highpass'; pasaAltos.frequency.value = 260; pasaAltos.Q.value = 0.5;
      const pasaBajos = contexto.createBiquadFilter();
      pasaBajos.type = 'lowpass'; pasaBajos.frequency.value = 2000; pasaBajos.Q.value = 0.5;
      entrada.connect(retardo);
      // EL VAIVÉN DE LA CINTA (2026-11-23, el usuario: «¿el eco de cinta para sueño?»). La cinta nunca corre igual: el
      // tiempo del eco ondula despacio (0,27 Hz, ±0,9 ms ≈ 3 centésimas de semitono) y cada repetición vuelve un pelo
      // movida, como la mecedora. Mismo vaivén que la cinta del eco global en sueño (eco-de-cinta.js).
      const vaiven = contexto.createOscillator();
      vaiven.frequency.value = 0.27;
      const profundidadDelVaiven = contexto.createGain();
      profundidadDelVaiven.gain.value = 0.0009;
      vaiven.connect(profundidadDelVaiven);
      profundidadDelVaiven.connect(retardo.delayTime);
      vaiven.start();
      retardo.connect(pasaAltos);
      pasaAltos.connect(pasaBajos);
      pasaBajos.connect(realimentacion);
      realimentacion.connect(retardo);
      const salida = contexto.createGain();
      salida.gain.value = Math.max(0, Math.min(1.5, Number(ajustes.salida) || 0));
      let ultimoDelEco = pasaBajos;
      if (typeof contexto.createStereoPanner === 'function') {
        const giro = contexto.createStereoPanner();
        const osciladorDeGiro = contexto.createOscillator();
        osciladorDeGiro.type = 'sine';
        osciladorDeGiro.frequency.value = 0.035;
        const profundidadDeGiro = contexto.createGain();
        profundidadDeGiro.gain.value = 0.85;
        osciladorDeGiro.connect(profundidadDeGiro);
        profundidadDeGiro.connect(giro.pan);
        osciladorDeGiro.start();
        pasaBajos.connect(giro);
        ultimoDelEco = giro;
      }
      ultimoDelEco.connect(salida);
      salida.connect(destino);
      bus = { entrada, retardo, realimentacion, salida };
      busPorContexto.set(contexto, bus);
      return bus;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'montar el eco dub de sueño');
      return null;
    }
  }

  function envioDelCanal(canal, bus) {
    let envio = envioPorCanal.get(canal);
    if (envio) return envio;
    const contexto = canal.filter.context;
    envio = contexto.createGain();
    envio.gain.value = 0;
    (canal.fader || canal.filter).connect(envio);
    envio.connect(bus.entrada);
    envioPorCanal.set(canal, envio);
    return envio;
  }

  function canalDeLaPista(contexto, pista) {
    if (typeof window.canalesMelodicosActivos !== 'function') return null;
    const canales = window.canalesMelodicosActivos({ todos: true }) || [];
    return canales.find((canal) => canal && canal.__pista === pista
      && canal.filter && canal.filter.context === contexto) || null;
  }

  /**
   * Lo llama triggerInstrumentOneShotAt por cada nota melódica. Decide si ESTA nota se va al
   * eco y, si sí, abre el envío de su canal desde su ataque durante como mucho un pulso.
   */
  function alNotaMelodica(contexto, pista, cuando, duracion) {
    if (ajustes.activo === false) return false;
    if (typeof window.isIngravidezSleepMode !== 'function' || !window.isIngravidezSleepMode()) return false;
    if (!contexto || !PISTAS_DE_MELODIA.test(String(pista || ''))) return false;
    const inicio = Number(cuando);
    if (!Number.isFinite(inicio)) return false;
    const paso = duracionDePaso();
    const proxima = proximaTiradaPorContexto.get(contexto);
    if (proxima != null && inicio < proxima) return false;
    // Secuencia de azar PROPIA: tirar de la del lead movería su humanize y la misma canción
    // sonaría distinta con el eco encendido o apagado (ver azar-de-audio.js, "una por pista").
    const [tiradaDeProbabilidad, tiradaDeEspera] = AzarDeAudio.enPista('eco-dub-de-sueno',
      () => [AzarDeAudio.tirar(), AzarDeAudio.tirar()]);
    if (tiradaDeProbabilidad >= (Number(ajustes.probabilidad) || 0)) return false;
    const canal = canalDeLaPista(contexto, pista);
    if (!canal) { contadores.sinCanal += 1; return false; }
    const bus = busDeEco(contexto);
    if (!bus) return false;
    try {
      const envio = envioDelCanal(canal, bus);
      // El eco sigue al tempo de la canción que suena ahora (sueño cambia de tempo entre
      // canciones). Rampa lenta: el pequeño glide de altura mientras cambia es el de una cinta.
      bus.retardo.delayTime.setTargetAtTime(Math.min(2.9, paso * 3), inicio, 0.4);
      // Solo la CABEZA de la nota se va al eco (en sueño las notas son larguísimas): un pulso
      // como mucho, y se cierra con una rampa corta para no recortar la señal enviada.
      const abierta = Math.max(paso, Math.min(Number(duracion) || paso * 4, paso * 4));
      const nivel = Math.max(0, Math.min(1, Number(ajustes.nivel) || 0));
      envio.gain.cancelScheduledValues(inicio);
      envio.gain.setValueAtTime(0, inicio);
      envio.gain.linearRampToValueAtTime(nivel, inicio + 0.03);
      envio.gain.setValueAtTime(nivel, inicio + abierta);
      envio.gain.linearRampToValueAtTime(0, inicio + abierta + 0.25);
      const compases = ESPERA_MIN_COMPASES + tiradaDeEspera * (ESPERA_MAX_COMPASES - ESPERA_MIN_COMPASES);
      proximaTiradaPorContexto.set(contexto, inicio + compases * paso * 16);
      contadores.tiradas += 1;
      return true;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'lanzar el eco dub de sueño');
      return false;
    }
  }

  function estado() {
    return Object.assign({ activo: ajustes.activo !== false }, contadores);
  }

  window.EcoDubDeSueno = { ajustes, alNotaMelodica, estado };
})();

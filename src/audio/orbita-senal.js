/**
 * LOS SUCESOS DE LA NAVE 🛰 (2026-11-02, «¿algo para desaplanarlas?»). Sin melodía, lo que avanza en una cara suave es lo que le pasa
 * a la nave. Dos sucesos, solo en las recetas de órbita con `sucesos: true`:
 *  · LA SEÑAL QUE SE ACERCA: un ping casi inaudible al empezar la canción que va ganando brillo, nivel y frecuencia hasta el
 *    momento en que pasa por encima, ya entrado el pico; entonces cruza el estéreo, baja de tono como un Doppler y se pierde.
 *  · EL APAGÓN: los compases antes de cada pico se va todo menos el vacío y la señal, para que el pico vuelva desde la nada.
 * Cuelga de OrbitaVacio (sin global nuevo). La llama por compás la telemetría, el carril vivo que también suena en offline.
 */
(function () {
  'use strict';

  const COMPASES_DE_APAGON = 4;   // 6→4 (2026-11-02, «muchos cortes»): 6 compases a 142 BPM son 10 s con la nave parada
  // Medido en amanecer: un apagón antes de cada pico salían cuatro por canción, y un suceso que se repite ya no es un suceso.
  // Se mira el progreso del PICO, no el de cada compás: el tope partía el apagón del pico de 0,42 y dejaba un corte suelto de 2 compases.
  const PROGRESO_MINIMO_DEL_APAGON = 0.5;
  const PROGRESO_MAXIMO_DEL_APAGON = 0.8;
  const FASES_DE_PICO = /^(peak|final|drop|chorus)$/;
  const PROGRESO_DEL_PASO_CERCANO = 0.72;
  const OCTAVA_DE_LA_SENAL = 84;
  const CAIDA_DOPPLER = 0.03;
  const ANCHO_DEL_GIRO = 0.85;
  const COMPASES_POR_VUELTA = 16;
  const COMPASES_DE_MOTORES = 4;
  const senal = { ctx: null, entrada: null, retorno: null };
  let cacheApagon = { clave: '', resultado: false };

  function hayaSucesos() {
    return Boolean(window.isIngravidezOrbitaMode?.() && window.getActiveSongRecipe?.()?.sucesos);
  }

  function esPico(compas) {
    return FASES_DE_PICO.test(String(window.getAutoComposerPhaseAtBar?.(compas)?.key || ''));
  }

  // Sin estado: se deduce de la fase de los compases siguientes, así que el compositor, la batería y la señal coinciden sin hablarse.
  function enApagon(compas) {
    if (!hayaSucesos()) return false;
    const clave = `${Number((window.state || {}).autoComposerSongCounter) || 0}|${compas}`;
    if (cacheApagon.clave === clave) return cacheApagon.resultado;
    let resultado = false;
    if (!esPico(compas)) {
      for (let adelanto = 1; adelanto <= COMPASES_DE_APAGON && !resultado; adelanto += 1) {
        if (!esPico(compas + adelanto)) continue;
        const progresoDelPico = Number(window.getAutoComposerPhaseAtBar?.(compas + adelanto)?.progreso) || 0;
        resultado = progresoDelPico >= PROGRESO_MINIMO_DEL_APAGON && progresoDelPico <= PROGRESO_MAXIMO_DEL_APAGON;
        break;
      }
    }
    cacheApagon = { clave, resultado };
    return resultado;
  }

  // Distancia con forma de paso cercano: se acerca despacio durante casi toda la canción y se aleja deprisa.
  function cercaniaEn(progreso) {
    const tramo = progreso < PROGRESO_DEL_PASO_CERCANO ? progreso / PROGRESO_DEL_PASO_CERCANO
      : (1 - progreso) / (1 - PROGRESO_DEL_PASO_CERCANO);
    return Math.max(0, Math.min(1, tramo)) ** 2;
  }

  function construir(ctx, salida) {
    if (senal.ctx === ctx && senal.entrada) return;
    const entrada = ctx.createGain();
    const retardo = ctx.createDelay(1.5);
    retardo.delayTime.value = 0.61;
    const realimentacion = ctx.createGain();
    realimentacion.gain.value = 0.52;
    const retorno = ctx.createGain();
    entrada.connect(salida);
    entrada.connect(retardo);
    retardo.connect(realimentacion);
    realimentacion.connect(retardo);
    retardo.connect(retorno);
    retorno.connect(salida);
    Object.assign(senal, { ctx, entrada, retorno });
  }

  function ping(ctx, cuando, cercania, progreso, compas) {
    const tonica = ((Number((window.state || {}).autoComposerPhraseRoot) || 69) % 12 + 12) % 12;
    const altura = OCTAVA_DE_LA_SENAL + ((tonica - OCTAVA_DE_LA_SENAL) % 12 + 12) % 12;
    const yaPaso = progreso >= PROGRESO_DEL_PASO_CERCANO;
    const frecuencia = 440 * 2 ** ((altura - 69) / 12) * (yaPaso ? 1 - CAIDA_DOPPLER : 1);
    const oscilador = ctx.createOscillator();
    oscilador.type = 'sine';
    oscilador.frequency.setValueAtTime(frecuencia * (1 + 0.012 * (1 - cercania)), cuando);
    oscilador.frequency.exponentialRampToValueAtTime(frecuencia, cuando + 0.08);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 600 + 5400 * cercania;
    const envolvente = ctx.createGain();
    const nivel = 0.012 + 0.1 * cercania;
    envolvente.gain.setValueAtTime(0.0001, cuando);
    envolvente.gain.exponentialRampToValueAtTime(nivel, cuando + 0.006);
    envolvente.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.32);
    const paneo = ctx.createStereoPanner();
    paneo.pan.value = ANCHO_DEL_GIRO * Math.sin(2 * Math.PI * compas / COMPASES_POR_VUELTA);   // da vueltas a tu alrededor, no pasa de un lado a otro
    oscilador.connect(filtro);
    filtro.connect(envolvente);
    envolvente.connect(paneo);
    paneo.connect(senal.entrada);
    oscilador.start(cuando);
    oscilador.stop(cuando + 0.36);
  }

  // EL DESPEGUE Y LA REENTRADA DE INGRAVIDEZ, A LA HORA DE LA CANCIÓN. La capa `launch` los dispara al ver cambiar estas marcas, y por su
  // cuenta solo llegarían una vez cada ocho minutos. El barrido dura unos 7 s: arranca dentro del apagón y sube hacia el pico.
  function encenderMotores(ctx, compas) {
    const viaje = window.ingravidezJourney;
    if (!viaje || !viaje.active) return;
    if (enApagon(compas) && !enApagon(compas + COMPASES_DE_MOTORES)) {
      if (!enApagon(compas - 1) || enApagon(compas + COMPASES_DE_MOTORES - 1)) viaje.takeoffTime = ctx.currentTime;
    }
    const fase = String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '');
    const faseAnterior = String(window.getAutoComposerPhaseAtBar?.(compas - 1)?.key || '');
    if (fase === 'outro' && faseAnterior !== 'outro') viaje.landingTime = ctx.currentTime;
  }

  function aplicarSenal(ctx, salida, compas, inicioCompas, duracionCompas) {
    if (!hayaSucesos() || !salida) return;
    const progreso = Number(window.getAutoComposerPhaseAtBar?.(compas)?.progreso);
    if (!Number.isFinite(progreso)) return;
    construir(ctx, salida);
    encenderMotores(ctx, compas);
    const cercania = cercaniaEn(progreso);
    // Lejos, cada mucho y casi todo eco; encima de ti, seco y dos veces por compás.
    senal.retorno.gain.setTargetAtTime(0.9 - 0.65 * cercania, inicioCompas, 0.5);
    const cadaCuantos = cercania > 0.65 ? 1 : (cercania > 0.25 ? 2 : 4);
    if (compas % cadaCuantos !== 0) return;
    ping(ctx, inicioCompas, cercania, progreso, compas);
    if (cercania > 0.65) ping(ctx, inicioCompas + duracionCompas / 2, cercania, progreso, compas);
  }

  if (window.OrbitaVacio) Object.assign(window.OrbitaVacio, { enApagon, aplicarSenal });
})();

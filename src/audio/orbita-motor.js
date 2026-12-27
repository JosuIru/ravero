/**
 * EL MOTOR QUE ARRANCA Y LA TRANSMISIÓN 🛰 (2026-12-08, «le falta algo para petarla»). Órbita tenía el viaje y el vacío, y el
 * pico tenía más capas que el resto, pero no había un momento en que todo explotara. Dos gestos, uno detrás de otro:
 *  · EL MOTOR: en los compases que llevan al pico (hasta 16), un grave gordo de la nave —dos sierras abiertas y un sub en la
 *    tónica— que se va cargando: cada compás más fuerte y más tenso. Cada canción arranca su motor de una de tres maneras, para
 *    que no sea siempre el mismo gesto: el FILTRO que se abre de apagado a brillante con la resonancia subiendo; el TONO que
 *    sube una octava entera como una turbina; el PULSO que se acelera de negras a corcheas y a semicorcheas. El último pulso
 *    del último compás calla: medio tiempo de nada antes del golpe.
 *  · LA TRANSMISIÓN: en el 1 del pico, un acorde enorme y frío (tónica, quinta, octava y novena, sin tercera: ni alegre ni
 *    triste, de máquina) con el filtro que se cierra en un segundo y un golpe de sub que cae. Es la firma de la canción: vuelve
 *    cada ocho compases mientras dura el pico, más flojo, con eco largo.
 * Cuelga de OrbitaVacio (sin global nuevo). La llama por compás la telemetría y cada compás programa su propio trozo de sonido
 * (con un solape mínimo), así sirve igual en vivo que en el render por trozos de la radio, donde un nodo que durara varios
 * compases se cortaría al cambiar de trozo.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const COMPASES_MAXIMOS_DEL_MOTOR = 16;
  const COMPASES_DEL_MOTOR_EN_EL_BREAK = 8;
  const MANERAS = ['filtro', 'tono', 'pulso'];
  const FASES_DE_PICO = /^(peak|final|drop|chorus)$/;
  const SOLAPE = 0.03;
  const CADA_CUANTO_VUELVE_LA_TRANSMISION = 8;
  const motor = { ctx: null, entrada: null, eco: null };

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  const esPico = (compas) => FASES_DE_PICO.test(String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '').toLowerCase());
  const frecuenciaDe = (altura) => 440 * 2 ** ((altura - 69) / 12);

  function tonicaEn(octava) {
    const tonica = ((Number((window.state || {}).autoComposerPhraseRoot) || 69) % 12 + 12) % 12;
    return octava + ((tonica - octava) % 12 + 12) % 12;
  }

  function construir(ctx, salida, duracionPaso) {
    if (motor.ctx !== ctx || !motor.entrada) {
      const entrada = ctx.createGain();
      // Sin sub propio y con los graves recortados: medido 12-08, el sub del motor y de la transmisión se comía el margen del
      // limitador y la mezcla entera bajaba 2 dB. El motor se oye por la sierra y la resonancia; el suelo lo pone el bombo.
      const sinGraves = ctx.createBiquadFilter();
      sinGraves.type = 'highpass';
      sinGraves.frequency.value = 90;
      const eco = ctx.createDelay(2);
      const realimentacion = ctx.createGain();
      realimentacion.gain.value = 0.45;
      const oscuro = ctx.createBiquadFilter();
      oscuro.type = 'lowpass';
      oscuro.frequency.value = 2400;
      const envio = ctx.createGain();
      envio.gain.value = 0.5;
      entrada.connect(sinGraves);
      sinGraves.connect(salida);
      eco.connect(oscuro);
      oscuro.connect(realimentacion);
      realimentacion.connect(eco);
      oscuro.connect(salida);
      envio.connect(eco);
      Object.assign(motor, { ctx, entrada, eco, envio });
    }
    motor.eco.delayTime.value = Math.min(1.9, duracionPaso * 6);   // eco a negra con puntillo
  }

  // ¿Cuántos compases faltan para el pico (1 = el compás justo antes) y cuánto dura la carga? null fuera de la carga.
  function cargaHaciaElPico(compas) {
    if (esPico(compas)) return null;
    // Desde el break, solo sus ocho últimos compases: el break es el respiro y el motor no se lo come entero.
    const tope = String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '').toLowerCase() === 'break' ? COMPASES_DEL_MOTOR_EN_EL_BREAK : COMPASES_MAXIMOS_DEL_MOTOR;
    let faltan = 0;
    for (let adelanto = 1; adelanto <= tope; adelanto += 1) {
      if (esPico(compas + adelanto)) { faltan = adelanto; break; }
    }
    if (!faltan) return null;
    // La carga no empieza antes de que acabe el pico anterior ni antes de la canción.
    let largo = faltan;
    while (largo < tope && compas - (largo - faltan) - 1 >= 0 && !esPico(compas - (largo - faltan) - 1)) largo += 1;
    return { faltan, largo, progresoInicio: (largo - faltan) / largo, progresoFin: (largo - faltan + 1) / largo };
  }

  function voz(ctx, tipo, frecuencia, desafino, destino, cuando, fin) {
    const oscilador = ctx.createOscillator();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(frecuencia, cuando);
    oscilador.detune.value = desafino;
    oscilador.connect(destino);
    oscilador.start(cuando);
    oscilador.stop(fin + 0.05);
    return oscilador;
  }

  function compasDelMotor(ctx, carga, inicioCompas, duracionPaso) {
    const manera = MANERAS[numeroDeCancion() % MANERAS.length];
    const duracionCompas = duracionPaso * PASOS;
    const ultimo = carga.faltan === 1;
    const fin = inicioCompas + (ultimo ? duracionPaso * 12 : duracionCompas);   // el último tiempo antes del pico, en silencio
    const { progresoInicio: desde, progresoFin: hasta } = carga;
    const raiz = frecuenciaDe(tonicaEn(48));
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    const corteEn = (progreso) => (manera === 'filtro' ? 140 * (40 ** progreso) : 500 + 2500 * progreso);
    filtro.frequency.setValueAtTime(corteEn(desde), inicioCompas);
    filtro.frequency.exponentialRampToValueAtTime(corteEn(hasta), fin);
    filtro.Q.setValueAtTime(1 + 9 * desde, inicioCompas);
    filtro.Q.linearRampToValueAtTime(1 + 9 * hasta, fin);
    const envolvente = ctx.createGain();
    const nivelEn = (progreso) => 0.025 + 0.085 * progreso;
    envolvente.gain.setValueAtTime(0.0001, inicioCompas);
    envolvente.gain.linearRampToValueAtTime(nivelEn(desde), inicioCompas + SOLAPE);
    if (manera === 'pulso') {
      // De negras a corcheas y a semicorcheas según avanza la carga: el motor se revoluciona.
      const cada = hasta < 0.34 ? 4 : (hasta < 0.67 ? 2 : 1);
      for (let paso = 0; paso * duracionPaso < fin - inicioCompas - 0.001; paso += cada) {
        const golpe = inicioCompas + paso * duracionPaso;
        const nivel = nivelEn(desde + (hasta - desde) * (paso / PASOS));
        envolvente.gain.setValueAtTime(nivel, golpe);
        envolvente.gain.exponentialRampToValueAtTime(Math.max(0.0002, nivel * 0.12), golpe + duracionPaso * cada * 0.85);
      }
    } else {
      envolvente.gain.linearRampToValueAtTime(nivelEn(hasta), fin - SOLAPE);
    }
    envolvente.gain.linearRampToValueAtTime(0.0001, fin + SOLAPE);
    filtro.connect(envolvente);
    envolvente.connect(motor.entrada);
    const subida = (progreso) => (manera === 'tono' ? 2 ** progreso : 1);   // la turbina: una octava entera a lo largo de la carga
    for (const [tipo, desafino, peso] of [['sawtooth', -9, 1], ['sawtooth', 9, 1]]) {
      const ganancia = ctx.createGain();
      ganancia.gain.value = peso;
      ganancia.connect(filtro);
      const oscilador = voz(ctx, tipo, raiz * subida(desde), desafino, ganancia, inicioCompas, fin + SOLAPE);
      if (manera === 'tono') oscilador.frequency.exponentialRampToValueAtTime(raiz * subida(hasta), fin);
    }
  }

  function transmision(ctx, cuando, fuerza) {
    const tonica = tonicaEn(48);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.value = 2.5;
    filtro.frequency.setValueAtTime(7000, cuando);
    filtro.frequency.exponentialRampToValueAtTime(700, cuando + 1.1);
    const envolvente = ctx.createGain();
    envolvente.gain.setValueAtTime(0.0001, cuando);
    envolvente.gain.exponentialRampToValueAtTime(0.11 * fuerza, cuando + 0.006);
    envolvente.gain.exponentialRampToValueAtTime(0.0001, cuando + 1.6);
    filtro.connect(envolvente);
    envolvente.connect(motor.entrada);
    envolvente.connect(motor.envio);
    for (const intervalo of [0, 7, 12, 14, 19]) {
      for (const desafino of [-11, 11]) voz(ctx, 'sawtooth', frecuenciaDe(tonica + intervalo), desafino, filtro, cuando, cuando + 1.6);
    }
    // El golpe de sub que cae: el suelo que se abre debajo del acorde.
    const caida = ctx.createGain();
    caida.gain.setValueAtTime(0.0001, cuando);
    caida.gain.exponentialRampToValueAtTime(0.12 * fuerza * fuerza, cuando + 0.005);   // la caída es del primer golpe; en las firmas, apenas
    caida.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.9);
    caida.connect(motor.entrada);
    const sub = voz(ctx, 'sine', frecuenciaDe(tonicaEn(36)) * 1.5, 0, caida, cuando, cuando + 0.9);
    sub.frequency.exponentialRampToValueAtTime(frecuenciaDe(tonicaEn(36)) * 0.5, cuando + 0.8);
  }

  function aplicarMotor(ctx, salida, compas, inicioCompas, duracionPaso) {
    if (!window.isIngravidezOrbitaMode?.() || !salida || !ctx) return;
    construir(ctx, salida, duracionPaso);
    if (esPico(compas)) {
      let compasesDePico = 0;
      while (compasesDePico < 64 && esPico(compas - compasesDePico - 1)) compasesDePico += 1;
      if (compasesDePico % CADA_CUANTO_VUELVE_LA_TRANSMISION === 0) transmision(ctx, inicioCompas, compasesDePico === 0 ? 1 : 0.55);
      return;
    }
    if (window.OrbitaVacio.enSentencia?.(compas)) return;   // la nave se para para que hable la nodriza (orbita-pelea.js)
    const carga = cargaHaciaElPico(compas);
    if (carga) compasDelMotor(ctx, carga, inicioCompas, duracionPaso);
  }

  if (window.OrbitaVacio) Object.assign(window.OrbitaVacio, { aplicarMotor });
})();

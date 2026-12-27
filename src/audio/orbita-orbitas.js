/**
 * LAS ÓRBITAS DE PERCUSIÓN 🛰 (2026-12-08, «le falta algo para petarla»). Lo que pone a bailar locamente: tres percusiones
 * secas, cada una girando con su propia vuelta —una cada 3 semicorcheas, otra cada 5, otra cada 7— sobre el bombo de cuatro.
 * Se cruzan y ningún compás suena igual que el anterior: el giro hipnótico del techno, y el nombre del género hecho ritmo. Al
 * empezar cada sección las tres arrancan JUNTAS en el 1 (la alineación de los planetas) y se van separando; el oído nota la
 * deriva y, cuando entra el pico, nota que todo vuelve a encajar.
 *  · el clic   · metálico y agudo, el que más se oye girar.
 *  · el tom    · lejano, en la tónica de la canción, con eco.
 *  · la chispa · un chasquido eléctrico sin altura, la de más lejos. Hasta el 2026-12-26 era una campana en la tónica: dos senos en
 *    proporción 1 : 2,76, que es justo la receta de un piano Rhodes, repitiendo la misma nota cada tres semicorcheas y con eco. El
 *    usuario la oía como «un arpegio de piano eléctrico con un poco de reverb», y tapaba a las máquinas que hablan (medido: era lo
 *    más fuerte de toda la zona de la voz, 11 dB por encima de lo siguiente). Percusión sí; nota, no.
 * Y en el pico, un shaker a semicorcheas que empuja por debajo. Cada canción reparte las tres vueltas de otra manera entre las
 * tres voces, para que no giren siempre igual.
 * Cuánto suena lo decide la sección: en la intro solo gira el clic; en el groove entra el tom; en la subida la chispa, cada vez
 * más alta; en el pico todo; en el break solo la chispa a lo lejos; en el apagón, nada.
 * Cuelga de OrbitaVacio (sin global nuevo). La llama por compás la telemetría (el carril vivo que también suena en offline) y
 * programa los 16 pasos del compás de una vez, a la hora del reloj de pasos.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const VUELTAS = [3, 5, 7];
  const REPARTOS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [2, 0, 1], [1, 2, 0], [2, 1, 0]];   // qué vuelta lleva cada voz
  const FASES_DE_PICO = /^(peak|final|drop|chorus)$/;
  const VOCES_POR_FASE = {
    intro: ['clic'], outro: ['clic'],
    groove: ['clic', 'tom'], verse: ['clic', 'tom'],
    build: ['clic', 'tom', 'chispa'],
    break: ['chispa'],
  };
  const VOCES_DEL_PICO = ['clic', 'tom', 'chispa', 'shaker'];
  // El tom va en la octava de 200 Hz y flojo: en la de 100 Hz se comía el margen del limitador y la mezcla entera bajaba 2 dB
  // (medido 12-08 contra un render sin órbitas: bombo y bajo aplastados). Graves, los del bombo.
  // El clic a 0,07 quedaba tapado por los charles a semicorcheas de rave (medido: los ataques agudos no cambiaban): al doble.
  const NIVEL = { clic: 0.15, tom: 0.12, chispa: 0.2, shaker: 0.05 };
  const ACENTO_DE_LA_COINCIDENCIA = 1.45;   // cuando dos órbitas caen juntas, el golpe se oye: es el encaje
  const ANCHO = 0.75;
  const ECO_EN_PASOS = 3;                   // el eco a corchea con puntillo: otra órbita más, la del espacio
  const orbitas = { ctx: null, entrada: null, eco: null, ruido: null };
  let cacheDeTramo = { clave: '', tramo: null };

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  const faseEn = (compas) => String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '').toLowerCase();

  // Dónde empieza y acaba la sección de un compás, mirando la fase de los vecinos (sin estado: el reloj de la forma manda).
  function tramoDeLaFase(compas) {
    const reloj = window.getAutoComposerPhaseAtBar?.(compas);
    const clave = `${numeroDeCancion()}|${compas}|${reloj ? `${reloj.startBar}:${reloj.totalBars}` : ''}`;
    if (cacheDeTramo.clave === clave) return cacheDeTramo.tramo;
    const fase = faseEn(compas);
    let desde = compas;
    while (desde > 0 && compas - desde < 64 && faseEn(desde - 1) === fase) desde -= 1;
    let hasta = compas;
    while (hasta - compas < 64 && faseEn(hasta + 1) === fase) hasta += 1;
    const tramo = { fase, desde, hasta };
    cacheDeTramo = { clave, tramo };
    return tramo;
  }

  function construir(ctx, salida, duracionPaso) {
    if (orbitas.ctx !== ctx || !orbitas.entrada) {
      const entrada = ctx.createGain();
      const sinGraves = ctx.createBiquadFilter();   // nada por debajo de 150 Hz: ese sitio es del bombo y del bajo
      sinGraves.type = 'highpass';
      sinGraves.frequency.value = 150;
      const eco = ctx.createDelay(2);
      const realimentacion = ctx.createGain();
      realimentacion.gain.value = 0.38;
      const oscuro = ctx.createBiquadFilter();
      oscuro.type = 'lowpass';
      oscuro.frequency.value = 3200;
      const retorno = ctx.createGain();
      retorno.gain.value = 0.42;
      entrada.connect(sinGraves);
      sinGraves.connect(salida);
      sinGraves.connect(eco);
      eco.connect(oscuro);
      oscuro.connect(realimentacion);
      realimentacion.connect(eco);
      oscuro.connect(retorno);
      retorno.connect(salida);
      const ruido = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.25), ctx.sampleRate);
      const muestras = ruido.getChannelData(0);
      // Ruido con su propio generador, no Math.random: el azar compartido mueve lo que componen las demás pistas.
      let semilla = 12345;
      for (let indice = 0; indice < muestras.length; indice += 1) {
        semilla = (Math.imul(semilla, 1103515245) + 12345) >>> 0;
        muestras[indice] = (semilla / 2147483648) - 1;
      }
      Object.assign(orbitas, { ctx, entrada, eco, ruido });
    }
    orbitas.eco.delayTime.value = Math.min(1.9, duracionPaso * ECO_EN_PASOS);
  }

  function frecuenciaDe(altura) {
    return 440 * 2 ** ((altura - 69) / 12);
  }

  function tonicaEn(octava) {
    const tonica = ((Number((window.state || {}).autoComposerPhraseRoot) || 69) % 12 + 12) % 12;
    return octava + ((tonica - octava) % 12 + 12) % 12;
  }

  function salidaConPaneo(ctx, cuando, nivel, paneo, duracion) {
    const envolvente = ctx.createGain();
    envolvente.gain.setValueAtTime(0.0001, cuando);
    envolvente.gain.exponentialRampToValueAtTime(Math.max(0.0002, nivel), cuando + 0.002);
    envolvente.gain.exponentialRampToValueAtTime(0.0001, cuando + duracion);
    const panoramico = ctx.createStereoPanner();
    panoramico.pan.value = Math.max(-1, Math.min(1, paneo));
    envolvente.connect(panoramico);
    panoramico.connect(orbitas.entrada);
    return envolvente;
  }

  function golpe(ctx, voz, cuando, nivel, paneo) {
    if (voz === 'clic') {
      const oscilador = ctx.createOscillator();
      oscilador.type = 'square';
      oscilador.frequency.setValueAtTime(2900, cuando);
      oscilador.frequency.exponentialRampToValueAtTime(1700, cuando + 0.02);
      const filtro = ctx.createBiquadFilter();
      filtro.type = 'bandpass';
      filtro.frequency.value = 3600;
      filtro.Q.value = 4;
      oscilador.connect(filtro);
      filtro.connect(salidaConPaneo(ctx, cuando, nivel, paneo, 0.04));
      oscilador.start(cuando);
      oscilador.stop(cuando + 0.05);
    } else if (voz === 'tom') {
      const frecuencia = frecuenciaDe(tonicaEn(55));
      const oscilador = ctx.createOscillator();
      oscilador.type = 'sine';
      oscilador.frequency.setValueAtTime(frecuencia * 1.8, cuando);
      oscilador.frequency.exponentialRampToValueAtTime(frecuencia, cuando + 0.07);
      oscilador.connect(salidaConPaneo(ctx, cuando, nivel, paneo, 0.28));
      oscilador.start(cuando);
      oscilador.stop(cuando + 0.3);
    } else if (voz === 'chispa') {
      const fuente = ctx.createBufferSource();
      fuente.buffer = orbitas.ruido;
      const filtro = ctx.createBiquadFilter();
      filtro.type = 'bandpass';
      // El color cambia en cada golpe para que no se le pueda poner nota.
      filtro.frequency.setValueAtTime(8200 - 2600 * ((cuando * 3571) % 1), cuando);
      filtro.frequency.exponentialRampToValueAtTime(3400, cuando + 0.05);
      filtro.Q.value = 1.6;
      fuente.connect(filtro);
      filtro.connect(salidaConPaneo(ctx, cuando, nivel, paneo, 0.06));
      fuente.start(cuando, ((cuando * 6473) % 1) * 0.15);
      fuente.stop(cuando + 0.07);
    } else if (voz === 'shaker') {
      const fuente = ctx.createBufferSource();
      fuente.buffer = orbitas.ruido;
      const filtro = ctx.createBiquadFilter();
      filtro.type = 'highpass';
      filtro.frequency.value = 6500;
      fuente.connect(filtro);
      filtro.connect(salidaConPaneo(ctx, cuando, nivel, paneo, 0.045));
      fuente.start(cuando, ((cuando * 7919) % 1) * 0.15);   // otro trozo del ruido en cada golpe, sin tirar del azar compartido
      fuente.stop(cuando + 0.06);
    }
  }

  // Cuánto pesa la sección: la subida crece de la mitad al todo; el break, lejos.
  function pesoDeLaSeccion(tramo, compas) {
    if (tramo.fase === 'build') return 0.5 + 0.5 * ((compas - tramo.desde + 1) / Math.max(1, tramo.hasta - tramo.desde + 1));
    if (tramo.fase === 'break') return 0.6;
    return 1;
  }

  function aplicarOrbitas(ctx, salida, compas, inicioCompas, duracionPaso) {
    if (!window.isIngravidezOrbitaMode?.() || !salida || !ctx) return;
    if (window.OrbitaVacio?.enApagon?.(compas) || window.OrbitaVacio?.enSentencia?.(compas)) return;
    const tramo = tramoDeLaFase(compas);
    const voces = FASES_DE_PICO.test(tramo.fase) ? VOCES_DEL_PICO : (VOCES_POR_FASE[tramo.fase] || VOCES_POR_FASE.groove);
    construir(ctx, salida, duracionPaso);
    const energia = Math.max(0.6, Math.min(1.3, Number((window.getActiveSongRecipe?.() || {}).energy) || 1));
    // Mientras las máquinas hablan (orbita-dialogo.js), lo agudo se aparta a la mitad: comparte zona con sus voces.
    const sitioParaLaVoz = window.OrbitaVacio?.hayDialogo?.(compas) ? 0.5 : 1;
    const peso = pesoDeLaSeccion(tramo, compas) * energia;
    const reparto = REPARTOS[numeroDeCancion() % REPARTOS.length];
    const vueltaDe = { clic: VUELTAS[reparto[0]], tom: VUELTAS[reparto[1]], chispa: VUELTAS[reparto[2]] };
    for (let paso = 0; paso < PASOS; paso += 1) {
      const pasoEnLaSeccion = (compas - tramo.desde) * PASOS + paso;
      const cuando = inicioCompas + paso * duracionPaso;
      const caen = voces.filter((voz) => voz !== 'shaker' && pasoEnLaSeccion % vueltaDe[voz] === 0);
      const acento = caen.length >= 2 ? ACENTO_DE_LA_COINCIDENCIA : 1;
      for (const voz of caen) {
        // Cada órbita da vueltas alrededor del oyente a su propio ritmo: el paneo también gira con su periodo.
        const paneo = ANCHO * Math.sin((2 * Math.PI * pasoEnLaSeccion) / (vueltaDe[voz] * PASOS));
        golpe(ctx, voz, cuando, NIVEL[voz] * peso * acento * (voz === 'tom' ? 1 : sitioParaLaVoz), paneo);
      }
      if (voces.includes('shaker')) golpe(ctx, 'shaker', cuando, NIVEL.shaker * peso * (paso % 4 === 2 ? 1.6 : 1), paso % 2 ? 0.3 : -0.3);
    }
  }

  if (window.OrbitaVacio) Object.assign(window.OrbitaVacio, { aplicarOrbitas, tramoDeLaFase });
})();

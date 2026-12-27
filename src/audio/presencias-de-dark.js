/**
 * LAS PRESENCIAS DE DARK — el latido, la respiración y el chirrido que sube (2026-12-12)
 * ============================================================================
 * El usuario, tras el vacío y la campana: «pero busco algo más que una campana y espacios… que dé más miedo, más
 * oscura, tétrica, angustiosa». Lo que había eran gestos de partitura (notas que faltan, el roce del grito, el final sin
 * resolver) y de mezcla. Esto son SONIDOS que no son música y que el cuerpo reconoce antes que el oído:
 *
 *   · EL LATIDO. En los vacíos y en el break, donde no hay bombo, late un corazón grave (dos golpes: pum-pum). Lento; en
 *     el último compás antes de que vuelva el golpe, se acelera al doble. El miedo es oír tu propio pulso.
 *   · LA RESPIRACIÓN. En los vacíos, alguien respira cerca: un soplo que entra y otro que sale, a un lado, cada vez en
 *     el contrario. Ruido filtrado, muy bajo: tiene que dudarse de si estaba.
 *   · EL CHIRRIDO QUE SUBE. En la subida, un racimo de voces agudas pegadas a menos de un semitono (las cuerdas que
 *     rascan del cine de terror) que tiembla y sube despacio durante toda la subida, cada vez más fuerte, y se corta
 *     en seco un tiempo antes del pico: el golpe cae sobre el hueco que deja.
 *
 * Para que no sean muletilla (FB 11-17), cada canción sortea cuáles lleva: el chirrido en tres de cada cuatro, el latido
 * en dos de cada tres, la respiración en una de cada dos.
 *
 * Todo sintetizado aquí, sin muestras; sale al bus de música. Se llama por paso desde MiedoDeDark.alPaso
 * (miedo-de-dark.js), de quien cuelga: window.MiedoDeDark.presencias (sin global nuevo). Sin knob: lo que sobre se quita
 * de PRESENCIAS_POR_CANCION. PENDIENTE DE OÍR.
 */
(function () {
  'use strict';

  const PRESENCIAS_POR_CANCION = { chirrido: 0.75, latido: 0.67, respiracion: 0.5 };
  const NIVEL_DEL_LATIDO = 1.6;
  const NIVEL_DE_LA_RESPIRACION = 0.5;   // 12-13: con las resonancias de vocal (estrechas) el suspiro perdía ~8 dB frente al soplo de antes
  const NIVEL_DEL_CHIRRIDO = 4;   // medido: la mezcla de dark lo aplasta; con 1 llegaba a −36 dB en su zona al final de la subida
  // El racimo: cinco voces alrededor de Re sostenido 6, separadas menos de un semitono (en cents respecto a la primera).
  const HERCIOS_DEL_RACIMO = 1245;
  const CENTS_DEL_RACIMO = [0, 62, 118, 187, 251];
  const CENTS_QUE_SUBE_EL_CHIRRIDO = 300;   // una tercera menor de principio a fin de la subida
  const COMPASES_QUE_SE_MIRAN = 32;
  const PASOS_POR_COMPAS = Number(window.STEPS) || 4 * 4;
  const LATIDOS_TRANQUILOS = [0, PASOS_POR_COMPAS / 2];
  const LATIDOS_ACELERADOS = [0, PASOS_POR_COMPAS / 4, PASOS_POR_COMPAS / 2, (PASOS_POR_COMPAS * 3) / 4];
  const PASOS_ENTRE_PUM_Y_PUM = 3;

  const cadenaPorContexto = new WeakMap();
  // El director de dark (director-de-dark.js) decide quién habla en cada compás; sin él, cada capa decide sola.
  const dirige = (capa, compas) => !(window.MiedoDeDark && window.MiedoDeDark.director) || window.MiedoDeDark.director.permite(capa, compas);

  function faseDelCompas(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function' || compas < 0) return '';
    const fase = window.getAutoComposerPhaseAtBar(compas);
    return fase && fase.key ? String(fase.key) : '';
  }

  function laCancionLleva(presencia) {
    const patrones = window.StrudelPatterns;
    if (!patrones || typeof patrones.mulberry32 !== 'function' || typeof patrones.hashSeed !== 'function') return true;
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    return patrones.mulberry32(patrones.hashSeed('dark-presencias', cancion, presencia))() < PRESENCIAS_POR_CANCION[presencia];
  }

  function cadenaDelContexto(contexto) {
    let cadena = cadenaPorContexto.get(contexto);
    if (cadena) return cadena;
    const salida = contexto.createGain();
    const destino = typeof window.busDelContexto === 'function'
      ? window.busDelContexto(contexto, window.musicBus, window.masterBus) : (window.musicBus || contexto.destination);
    salida.connect(destino);
    // El bus de música de dark apenas deja pasar nada por encima de 1-2 kHz (medido: el chirrido no llegaba a sonar).
    // Lo agudo —chirrido y respiración— sale a la mezcla general, como los efectos de subida.
    const salidaDeLoAgudo = contexto.createGain();
    salidaDeLoAgudo.connect(typeof window.busDelContexto === 'function'
      ? window.busDelContexto(contexto, window.masterBus, window.musicBus) : (window.masterBus || destino));
    // Dos segundos de ruido para la respiración, generado una vez por contexto.
    const muestras = Math.floor(contexto.sampleRate * 2);
    const ruido = contexto.createBuffer(1, muestras, contexto.sampleRate);
    const datos = ruido.getChannelData(0);
    let semilla = 20261212;
    for (let indice = 0; indice < muestras; indice += 1) {
      semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0;
      datos[indice] = semilla / 2147483648 - 1;
    }
    cadena = { salida, salidaDeLoAgudo, ruido };
    cadenaPorContexto.set(contexto, cadena);
    return cadena;
  }

  /** Un golpe del corazón: un seno grave que cae de tono y se apaga enseguida. */
  function golpeDelCorazon(contexto, cadena, cuando, nivel) {
    const oscilador = contexto.createOscillator();
    oscilador.type = 'sine';
    oscilador.frequency.setValueAtTime(74, cuando);
    oscilador.frequency.exponentialRampToValueAtTime(40, cuando + 0.11);
    const envolvente = contexto.createGain();
    envolvente.gain.setValueAtTime(0.0001, cuando);
    envolvente.gain.exponentialRampToValueAtTime(nivel, cuando + 0.012);
    envolvente.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.2);
    oscilador.connect(envolvente).connect(cadena.salida);
    oscilador.start(cuando);
    oscilador.stop(cuando + 0.24);
  }

  /** Medio aliento: ruido por un paso banda que se mueve (sube al entrar el aire, baja al salir). */
  // EL SUSPIRO (12-13, el usuario: «lo del suspiro parece un perro olfateando»). Eran dos soplos cortos de ruido por un solo
  // filtro que subía y bajaba: medio segundo cada uno, a golpes, como un hocico. Una respiración humana es lenta y tiene
  // VOCAL: el aire pasa por la boca, y la boca resuena en dos zonas a la vez (los formantes). Aquí el ruido pasa por dos
  // resonancias en paralelo; al inhalar son las de una «e» cerrada y al exhalar se abren a «a» y caen a «o»: un «haaa…» que
  // se apaga. Entrada y salida suaves, sin golpe.
  const FORMANTES_AL_INHALAR = [[420, 1900], [420, 1900]];
  const FORMANTES_AL_EXHALAR = [[750, 1250], [480, 900]];   // de «a» a «o»
  function soplo(contexto, cadena, cuando, segundos, alExhalar, lado) {
    const fuente = contexto.createBufferSource();
    fuente.buffer = cadena.ruido;
    fuente.loop = true;
    const [[primeroDesde, segundoDesde], [primeroHasta, segundoHasta]] = alExhalar ? FORMANTES_AL_EXHALAR : FORMANTES_AL_INHALAR;
    const boca = contexto.createGain();
    for (const [desde, hasta, peso] of [[primeroDesde, primeroHasta, 1], [segundoDesde, segundoHasta, 0.55]]) {
      const formante = contexto.createBiquadFilter();
      formante.type = 'bandpass'; formante.Q.value = 5;
      formante.frequency.setValueAtTime(desde, cuando);
      formante.frequency.exponentialRampToValueAtTime(hasta, cuando + segundos);
      const nivelDelFormante = contexto.createGain(); nivelDelFormante.gain.value = peso;
      fuente.connect(formante).connect(nivelDelFormante).connect(boca);
    }
    const sinFilo = contexto.createBiquadFilter(); sinFilo.type = 'lowpass'; sinFilo.frequency.value = 2600;
    const envolvente = contexto.createGain();
    const nivel = NIVEL_DE_LA_RESPIRACION * (alExhalar ? 1.6 : 0.8);
    envolvente.gain.setValueAtTime(0.0001, cuando);
    envolvente.gain.setTargetAtTime(nivel, cuando, segundos * (alExhalar ? 0.12 : 0.3));
    envolvente.gain.setTargetAtTime(0.0001, cuando + segundos * (alExhalar ? 0.35 : 0.7), segundos * (alExhalar ? 0.28 : 0.12));
    const paneo = contexto.createStereoPanner();
    paneo.pan.value = lado;
    boca.connect(sinFilo).connect(envolvente).connect(paneo).connect(cadena.salidaDeLoAgudo);
    fuente.start(cuando);
    fuente.stop(cuando + segundos * 1.6 + 0.1);
  }

  /** Dónde está este compás dentro de su subida: { posicion, largo } o null si no es subida. */
  function sitioEnLaSubida(compas) {
    if (faseDelCompas(compas) !== 'build') return null;
    // LA SUBIDA ROTA (forma-de-dark.js): la tensión vuelve a empezar después del compás que se quedó sin suelo.
    const seRompioAntesDe = (candidato) => Boolean(window.MiedoDeDark && window.MiedoDeDark.forma && window.MiedoDeDark.forma.gesto(candidato - 1) === 'subida-rota');
    let primero = compas;
    while (compas - primero < COMPASES_QUE_SE_MIRAN && faseDelCompas(primero - 1) === 'build' && !seRompioAntesDe(primero)) primero -= 1;
    let ultimo = compas;
    while (ultimo - compas < COMPASES_QUE_SE_MIRAN && faseDelCompas(ultimo + 1) === 'build') ultimo += 1;
    return { posicion: compas - primero, largo: ultimo - primero + 1, acabaEnPico: /^(peak|final)$/.test(faseDelCompas(ultimo + 1)) };
  }

  /** Un compás del chirrido: el racimo sube lo que le toca a este compás y crece con la subida. */
  function compasDelChirrido(contexto, cadena, cuando, segundosDelCompas, sitio) {
    const avanceAlEmpezar = sitio.posicion / sitio.largo;
    const avanceAlAcabar = (sitio.posicion + 1) / sitio.largo;
    const esElUltimo = sitio.posicion === sitio.largo - 1;
    // El último compás antes del pico se corta un tiempo antes: el golpe cae sobre el hueco.
    const segundos = esElUltimo && sitio.acabaEnPico ? segundosDelCompas * 0.75 : segundosDelCompas;
    const nivelAlEmpezar = NIVEL_DEL_CHIRRIDO * (0.25 + 0.75 * avanceAlEmpezar);
    const nivelAlAcabar = NIVEL_DEL_CHIRRIDO * (0.25 + 0.75 * avanceAlAcabar);
    const envolvente = contexto.createGain();
    envolvente.gain.setValueAtTime(sitio.posicion === 0 ? 0.0001 : nivelAlEmpezar, cuando);
    envolvente.gain.linearRampToValueAtTime(nivelAlAcabar, cuando + segundos - 0.02);
    envolvente.gain.linearRampToValueAtTime(esElUltimo ? 0.0001 : nivelAlAcabar, cuando + segundos);
    // El temblor: la mano que rasca. Más rápido cuanto más arriba.
    const temblor = contexto.createOscillator();
    temblor.type = 'sine';
    temblor.frequency.setValueAtTime(6 + 5 * avanceAlEmpezar, cuando);
    temblor.frequency.linearRampToValueAtTime(6 + 5 * avanceAlAcabar, cuando + segundos);
    const hondura = contexto.createGain();
    hondura.gain.value = 0.45;
    const tiembla = contexto.createGain();
    tiembla.gain.value = 0.55;
    temblor.connect(hondura).connect(tiembla.gain);
    const sinFilo = contexto.createBiquadFilter();
    sinFilo.type = 'bandpass';
    sinFilo.frequency.value = 1900;
    sinFilo.Q.value = 0.8;
    tiembla.connect(sinFilo).connect(envolvente).connect(cadena.salidaDeLoAgudo);
    temblor.start(cuando);
    temblor.stop(cuando + segundos + 0.05);
    CENTS_DEL_RACIMO.forEach((cents, indice) => {
      const voz = contexto.createOscillator();
      voz.type = 'sawtooth';
      voz.frequency.value = HERCIOS_DEL_RACIMO;
      voz.detune.setValueAtTime(cents + CENTS_QUE_SUBE_EL_CHIRRIDO * avanceAlEmpezar, cuando);
      voz.detune.linearRampToValueAtTime(cents + CENTS_QUE_SUBE_EL_CHIRRIDO * avanceAlAcabar, cuando + segundos);
      const lado = contexto.createStereoPanner();
      lado.pan.value = (indice / (CENTS_DEL_RACIMO.length - 1)) * 1.4 - 0.7;
      const parte = contexto.createGain();
      parte.gain.value = 1 / CENTS_DEL_RACIMO.length;
      voz.connect(parte).connect(lado).connect(tiembla);
      voz.start(cuando);
      voz.stop(cuando + segundos + 0.05);
    });
  }

  /** Llamado en cada paso del secuenciador (MiedoDeDark.alPaso). `esVacio`: el compás es un vacío de dark. */
  function paso(pasoEnElCompas, cuando, pasoAbsoluto, esVacio) {
    const contexto = window.audioCtx;
    if (!contexto || !Number.isFinite(Number(cuando)) || !Number.isFinite(Number(pasoAbsoluto))) return;
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'dark') return;
    const pasoDelCompas = ((Math.round(Number(pasoEnElCompas) || 0) % PASOS_POR_COMPAS) + PASOS_POR_COMPAS) % PASOS_POR_COMPAS;
    const compas = Math.floor(Number(pasoAbsoluto) / PASOS_POR_COMPAS);
    const fase = faseDelCompas(compas);
    const enElBreak = fase === 'break';
    if (!esVacio && !enElBreak && fase !== 'build') return;
    const segundosPorPaso = typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0 ? Number(window.stepDuration()) : 0.16;
    const cadena = cadenaDelContexto(contexto);

    if ((esVacio || enElBreak) && laCancionLleva('latido') && dirige('latido', compas)) {
      const faseQueViene = faseDelCompas(compas + 1);
      const vuelveElGolpe = enElBreak ? faseQueViene !== 'break' : true;
      const latidos = vuelveElGolpe && enElBreak ? LATIDOS_ACELERADOS : LATIDOS_TRANQUILOS;
      if (latidos.includes(pasoDelCompas)) {
        golpeDelCorazon(contexto, cadena, cuando, NIVEL_DEL_LATIDO);
        golpeDelCorazon(contexto, cadena, cuando + segundosPorPaso * (latidos === LATIDOS_ACELERADOS ? 2 : PASOS_ENTRE_PUM_Y_PUM), NIVEL_DEL_LATIDO * 0.62);
      }
    }
    if (esVacio && pasoDelCompas === 2 && laCancionLleva('respiracion') && dirige('respiracion', compas)) {
      const lado = compas % 2 ? 0.55 : -0.55;
      // Inhala casi medio compás y suelta el aire despacio, más allá del compás (la cola cae sobre lo que vuelve).
      const segundosDelCompas = segundosPorPaso * PASOS_POR_COMPAS;
      soplo(contexto, cadena, cuando - segundosPorPaso * 2, segundosDelCompas * 0.45, false, lado);
      soplo(contexto, cadena, cuando - segundosPorPaso * 2 + segundosDelCompas * 0.5, segundosDelCompas * 0.9, true, lado);
    }
    if (fase === 'build' && !esVacio && pasoDelCompas === 0 && laCancionLleva('chirrido') && dirige('chirrido', compas)) {   // en el compás roto de la subida, calla
      const sitio = sitioEnLaSubida(compas);
      if (sitio) compasDelChirrido(contexto, cadena, cuando, segundosPorPaso * PASOS_POR_COMPAS, sitio);
    }
  }

  if (window.MiedoDeDark) window.MiedoDeDark.presencias = { paso, laCancionLleva };
})();

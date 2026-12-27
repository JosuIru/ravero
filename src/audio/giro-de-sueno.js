/**
 * EL GIRO DE SUEÑO — un aire que da vueltas alrededor del oyente y sube (2026-10-25)
 * ================================================================================================
 * El usuario: «¿algo más para el viaje?», y después: «¿que empiece a sentir experiencias pronto?».
 *
 * VECCIÓN AUDITIVA: con los ojos cerrados, un campo de sonido que gira despacio alrededor de alguien le hace
 * sentir que es ÉL quien gira o flota (ilusión de automovimiento, bien documentada). Es lo más cercano a
 * «salir del cuerpo» que se puede provocar con sonido de verdad. Aquí: un aire suave (ruido filtrado: lo que
 * el oído sabe situar en el espacio; un seno puro no se localiza) con una quinta muy tenue encima, pasado por
 * un PannerNode HRTF que lo pasea en círculo alrededor de la cabeza mientras va subiendo.
 *
 * EL PRIMERO ES UN CONVENCEDOR: en hipnosis, una experiencia pequeña y real al principio («aquí pasa algo»)
 * sube la expectativa, y la expectativa es lo que más ayuda a soltarse. Por eso la primera vuelta llega
 * pronto (minuto 3, con la entrada aún melódica) y es corta; las siguientes vuelven más espaciadas, más
 * largas y más altas, hasta el minuto 40 (a los 45 se calla todo). Sin ataques: entra y sale en 8 segundos.
 *
 * Con auriculares se siente de verdad; con un altavoz queda en un vaivén de lado a lado.
 *
 * SIN COSTURA EN RADIO: cada trozo es un contexto nuevo. El giro vive en el tiempo ABSOLUTO de la música y
 * cada contexto construye su parte desde donde va (posición y envolvente calculadas desde el principio del
 * giro), como hace la cama con su fase.
 *
 * Lo llama CamaDeSueno.paraElCompas (solo existe en sueño). Namespace: window.GiroDeSueno.
 */
(function () {
  'use strict';

  // Minuto de sueño en que empieza cada giro, cuántas vueltas da, cuánto dura cada una y hasta qué altura
  // sube (metros sobre el oído, con el giro a 1,5 m).
  const GIROS = [
    { minuto: 3, vueltas: 1, segundosPorVuelta: 50, altura: 0.4 },
    { minuto: 12, vueltas: 2, segundosPorVuelta: 55, altura: 0.8 },
    { minuto: 22, vueltas: 2, segundosPorVuelta: 60, altura: 1.1 },
    { minuto: 32, vueltas: 3, segundosPorVuelta: 65, altura: 1.4 },
  ];
  const RADIO_DEL_GIRO = 1.5;
  const SEGUNDOS_DE_FUNDIDO = 8;
  // Medido renderizando el giro con HRTF en Chrome: con 0,03 quedaba en −47 dB, enterrado bajo una música que
  // anda entre −20 y −34; un convencedor que no se nota no convence. Así ronda −37: lo de los pasajes flojos.
  const NIVEL_DEL_AIRE = 0.095;
  const NIVEL_DE_LA_QUINTA = 0.035;
  const PUNTOS_POR_SEGUNDO = 10;

  const giro = { activo: null, hechos: new Set(), contexto: null, nodos: [], envolvente: null };

  // Se apaga en `segundos` sin chasquido (solo en directo: un contexto offline ya se acabó de escribir).
  function soltarNodos(segundos) {
    const { contexto, nodos, envolvente } = giro;
    giro.contexto = null; giro.nodos = []; giro.envolvente = null;
    if (!contexto || typeof contexto.startRendering === 'function') return;
    try {
      const ahora = contexto.currentTime;
      if (envolvente) { envolvente.gain.cancelScheduledValues(ahora); envolvente.gain.setTargetAtTime(0, ahora, segundos / 4); }
      nodos.forEach((nodo) => nodo.stop(ahora + segundos));
    } catch (e) { window.RedDeFallos?.avisar(e, 'soltar el giro de sueño'); }
  }

  // Posición y nivel del giro a `segundosDesdeElInicio`.
  function estadoDelGiro(definicion, segundosDesdeElInicio) {
    const duracion = definicion.vueltas * definicion.segundosPorVuelta;
    const avance = Math.max(0, Math.min(1, segundosDesdeElInicio / duracion));
    const angulo = 2 * Math.PI * segundosDesdeElInicio / definicion.segundosPorVuelta;
    const fundido = Math.min(1, segundosDesdeElInicio / SEGUNDOS_DE_FUNDIDO, (duracion - segundosDesdeElInicio) / SEGUNDOS_DE_FUNDIDO);
    return {
      // Empieza delante (z negativo) y gira hacia la derecha.
      x: RADIO_DEL_GIRO * Math.sin(angulo),
      y: definicion.altura * avance * avance * (3 - 2 * avance),
      z: -RADIO_DEL_GIRO * Math.cos(angulo),
      nivel: Math.max(0, fundido),
    };
  }

  function construir(contexto, instanteLocal, segundosYaGirados, casaMidi) {
    const destino = window.busDelContexto(contexto, window.musicBus, window.masterBus);
    if (!destino || typeof contexto.createPanner !== 'function') return;
    const definicion = giro.activo.definicion;
    const duracion = definicion.vueltas * definicion.segundosPorVuelta;
    const segundosRestantes = duracion - segundosYaGirados;
    if (segundosRestantes <= 0.5) return;

    const panner = contexto.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = RADIO_DEL_GIRO;
    panner.connect(destino);
    const envolvente = contexto.createGain();
    envolvente.connect(panner);

    // Las curvas del trozo que le toca a este contexto, desde donde va el giro.
    const puntos = Math.max(2, Math.ceil(segundosRestantes * PUNTOS_POR_SEGUNDO));
    const curvas = { x: new Float32Array(puntos), y: new Float32Array(puntos), z: new Float32Array(puntos), nivel: new Float32Array(puntos) };
    for (let indice = 0; indice < puntos; indice += 1) {
      const estado = estadoDelGiro(definicion, segundosYaGirados + (indice / (puntos - 1)) * segundosRestantes);
      curvas.x[indice] = estado.x; curvas.y[indice] = estado.y; curvas.z[indice] = estado.z; curvas.nivel[indice] = estado.nivel;
    }
    if (panner.positionX) {
      panner.positionX.setValueCurveAtTime(curvas.x, instanteLocal, segundosRestantes);
      panner.positionY.setValueCurveAtTime(curvas.y, instanteLocal, segundosRestantes);
      panner.positionZ.setValueCurveAtTime(curvas.z, instanteLocal, segundosRestantes);
    } else {
      panner.setPosition(curvas.x[0], curvas.y[0], curvas.z[0]);
    }
    envolvente.gain.setValueAtTime(curvas.nivel[0], 0);
    envolvente.gain.setValueCurveAtTime(curvas.nivel, instanteLocal, segundosRestantes);

    // El aire: ruido entre ~500 Hz y 4,5 kHz, como un aliento.
    const segundosDeRuido = 2;
    const muestras = Math.round(contexto.sampleRate * segundosDeRuido);
    const bufer = contexto.createBuffer(1, muestras, contexto.sampleRate);
    const canal = bufer.getChannelData(0);
    let semilla = 12345;
    for (let indice = 0; indice < muestras; indice += 1) {
      semilla = (semilla * 1103515245 + 12345) >>> 0;
      canal[indice] = (semilla / 4294967296) * 2 - 1;
    }
    const ruido = contexto.createBufferSource();
    ruido.buffer = bufer; ruido.loop = true;
    const pasoAlto = contexto.createBiquadFilter();
    pasoAlto.type = 'highpass'; pasoAlto.frequency.value = 500; pasoAlto.Q.value = 0.5;
    const pasoBajo = contexto.createBiquadFilter();
    pasoBajo.type = 'lowpass'; pasoBajo.frequency.value = 4500; pasoBajo.Q.value = 0.5;
    const nivelDelAire = contexto.createGain();
    nivelDelAire.gain.value = NIVEL_DEL_AIRE;
    ruido.connect(pasoAlto); pasoAlto.connect(pasoBajo); pasoBajo.connect(nivelDelAire); nivelDelAire.connect(envolvente);

    // La quinta de la casa, muy tenue: que el aire tenga una nota y pertenezca a la canción.
    const quinta = contexto.createOscillator();
    quinta.type = 'triangle';
    quinta.frequency.value = 440 * Math.pow(2, (casaMidi + 31 - 69) / 12);
    const nivelDeLaQuinta = contexto.createGain();
    nivelDeLaQuinta.gain.value = NIVEL_DE_LA_QUINTA;
    quinta.connect(nivelDeLaQuinta); nivelDeLaQuinta.connect(envolvente);

    const final = instanteLocal + segundosRestantes + 0.1;
    ruido.start(instanteLocal); ruido.stop(final);
    quinta.start(instanteLocal); quinta.stop(final);
    giro.contexto = contexto; giro.nodos = [ruido, quinta]; giro.envolvente = envolvente;
  }

  /**
   * Por compás, desde la cama. `segundosAbsolutos`: el instante de la música (en radio, lo ya renderizado más
   * lo del trozo); `instanteLocal`: ese mismo instante en el reloj de este contexto.
   */
  function paraElCompas({ contexto, segundosAbsolutos, instanteLocal, casaMidi }) {
    const minutos = window.RelojDeSueno && typeof window.RelojDeSueno.minutos === 'function' ? window.RelojDeSueno.minutos() : 0;
    if (minutos <= 0) { giro.hechos.clear(); giro.activo = null; return; }
    if (giro.activo) {
      const definicion = giro.activo.definicion;
      const yaGirado = segundosAbsolutos - giro.activo.inicio;
      if (yaGirado >= definicion.vueltas * definicion.segundosPorVuelta || yaGirado < 0) {
        giro.activo = null; giro.contexto = null; giro.nodos = []; giro.envolvente = null;
        return;
      }
      if (giro.contexto !== contexto) {
        try { construir(contexto, instanteLocal, yaGirado, casaMidi); } catch (e) { window.RedDeFallos?.avisar(e, 'continuar el giro de sueño'); }
      }
      return;
    }
    const siguiente = GIROS.find((definicion) => !giro.hechos.has(definicion.minuto) && minutos >= definicion.minuto);
    if (!siguiente) return;
    giro.hechos.add(siguiente.minuto);
    // Uno que se pasó de largo (se entró en sueño con el reloj ya avanzado) no se recupera tarde.
    if (minutos > siguiente.minuto + 2) return;
    giro.activo = { definicion: siguiente, inicio: segundosAbsolutos };
    try { construir(contexto, instanteLocal, 0, casaMidi); } catch (e) { window.RedDeFallos?.avisar(e, 'empezar el giro de sueño'); }
  }

  window.GiroDeSueno = {
    paraElCompas,
    // Al salir de sueño (la cama lo llama): el aire se apaga y la noche vuelve a empezar.
    soltar() { giro.activo = null; giro.hechos.clear(); soltarNodos(1.5); },
    // Al pausar (12-15): calla lo que suene, pero la noche sigue donde iba (los giros ya hechos no se repiten al volver).
    callar() { giro.activo = null; soltarNodos(1.5); },
    diagnostico: () => ({ activo: giro.activo ? { minuto: giro.activo.definicion.minuto, inicio: giro.activo.inicio } : null, hechos: [...giro.hechos] }),
  };
})();

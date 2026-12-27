/**
 * MANDO MÓVIL — LA MATRIZ DE CLAVIJAS (2026-10-30)
 * ================================================
 * El EMS Synthi (1971) cambió los cables por una rejilla: cada clavija une una fuente con un destino. Aquí las
 * fuentes son lo que ningún aparato tiene: el bombo que está sonando, la frase de la canción. «Cada bombo abre
 * el filtro» es una clavija, y no un dial que alguien tenga que mover.
 *
 *   {tipo:"clavijas", conexiones:[{fuente, destino, signo}], movil}
 *     fuente   bombo | pulso | frase | ola | azar | movil
 *     destino  uno de DESTINOS; signo 1 o −1: hacia dónde empuja
 *     movil    0..1: la inclinación del móvil, la única fuente que viene de fuera
 *
 * El móvil solo dice QUÉ está conectado. La modulación se calcula aquí: hecha allí, cada bombo llegaría tarde
 * lo que tarde la red. El móvil repite la lista cada 3 s y, si deja de hacerlo, sus clavijas caen solas.
 * El resultado SUMA a la ruleta del mismo efecto (mando-entradas.js, `modular`): el dial marca desde dónde se mueve.
 * El reloj vive en un hilo aparte: con la pestaña de Ravero detrás, el navegador frena los temporizadores de la
 * página a uno por segundo, y la modulación iría a saltos.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const FUENTES = ['bombo', 'pulso', 'frase', 'ola', 'azar', 'movil'];
  // Cuánto empuja una clavija: a tope el filtro acabaría cerrado del todo; el picado, cortando media música.
  const CANTIDAD_POR_DESTINO = { filtro: 0.6, delay: 0.8, reverb: 0.8, picado: 0.7, anchura: 0.9, lofi: 0.5 };
  const DESTINOS = Object.keys(CANTIDAD_POR_DESTINO);
  const MS_ENTRE_CALCULOS = 25;
  const CADUCA_SIN_NOTICIAS_MS = 8000;
  const CLAVIJAS_POR_MOVIL = 12;
  const COMPASES_DE_FRASE = 4;
  const COMPASES_DE_OLA = 8;
  const TAU_DEL_PULSO = 0.22;       // en fracción de negra: el golpe se apaga antes de la siguiente
  const CORTE_DEL_BOMBO_HZ = 130;   // por debajo solo queda el bombo: la caja y los platos no disparan
  const CAIDA_DEL_BOMBO_S = 0.12;
  const OLVIDO_DEL_PICO_S = 4;      // el nivel de referencia baja despacio: el bombo de un break suave también abre
  const SUELO_DEL_PICO = 0.03;      // −30 dBFS: por debajo no hay bombo, y el pico que se adapta no debe amplificar el ruido

  const moviles = new Map();        // id → { conexiones, movil, hora }
  // Tras el pánico, el recuerdo del móvil de un invitado no las reconecta: hace falta que cambie algo.
  const apagadasPorElPanico = new Map();   // id → sus conexiones, en texto
  let reloj = null;                 // el hilo que marca MS_ENTRE_CALCULOS
  let oido = null;                  // { ctx, filtro, analizador, muestras } mientras alguna clavija use el bombo
  let nivelDelBombo = 0;
  let picoDelBombo = SUELO_DEL_PICO;
  let horaAnterior = 0;
  const destinosTocados = new Set();

  function puente() { return window.MandoMovil; }
  function contexto() { return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null; }

  /** Por dónde va la canción, en pasos del reloj de audio; null si no suena. */
  function posicion(ctx) {
    const estado = window.state || (typeof state !== 'undefined' ? state : null);
    if (!estado || estado.playing !== true) return null;
    const proximo = Number(estado.nextNoteTime);
    const paso = Number(estado.playbackStepCounter);
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!Number.isFinite(proximo) || !Number.isFinite(paso) || !(duracionPaso > 0)) return null;
    const pasosPorCompas = Number(window.timeSignatureSystem?.stepsPerBar) || 16;
    const pulsos = Number(window.timeSignatureSystem?.beatsPerBar) || 4;
    return { paso: paso - (proximo - ctx.currentTime) / duracionPaso, pasosPorCompas, pasosPorPulso: Math.max(1, Math.round(pasosPorCompas / pulsos)) };
  }

  function ponerOido(ctx) {
    if (oido && oido.ctx === ctx) return;
    quitarOido();
    const bateria = window.drumsBus;
    if (!bateria || bateria.context !== ctx) return;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = CORTE_DEL_BOMBO_HZ;
    const analizador = ctx.createAnalyser();
    analizador.fftSize = 512;
    bateria.connect(filtro);
    filtro.connect(analizador);
    oido = { ctx, bateria, filtro, analizador, muestras: new Float32Array(analizador.fftSize) };
  }

  function quitarOido() {
    if (!oido) return;
    try {
      oido.bateria.disconnect(oido.filtro);
      oido.filtro.disconnect();
    } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelto'); }
    oido = null;
    nivelDelBombo = 0;
  }

  // Sigue el grave de la batería de verdad: sube de golpe y cae en CAIDA_DEL_BOMBO_S. Se compara con el pico
  // reciente porque cada género tiene su nivel de batería, y la clavija debe abrir igual en todos.
  function medirElBombo(segundos) {
    if (!oido) return 0;
    oido.analizador.getFloatTimeDomainData(oido.muestras);
    let pico = 0;
    for (const muestra of oido.muestras) pico = Math.max(pico, Math.abs(muestra));
    picoDelBombo = Math.max(SUELO_DEL_PICO, pico, picoDelBombo * Math.exp(-segundos / OLVIDO_DEL_PICO_S));
    const relativo = pico <= SUELO_DEL_PICO ? 0 : pico / picoDelBombo;
    nivelDelBombo = Math.max(relativo, nivelDelBombo * Math.exp(-segundos / CAIDA_DEL_BOMBO_S));
    return nivelDelBombo;
  }

  /** Un número entre 0 y 1 fijado por el pulso: el mismo pulso da siempre lo mismo, y la mezcla se repite igual. */
  function azarDelPulso(pulso) {
    const seno = Math.sin(pulso * 12.9898) * 43758.5453;
    return seno - Math.floor(seno);
  }

  function valoresDeLasFuentes(ctx, segundos) {
    const donde = posicion(ctx);
    const bombo = medirElBombo(segundos);
    if (!donde) return { bombo: 0, pulso: 0, frase: 0, ola: 0, azar: 0 };
    const { paso, pasosPorCompas, pasosPorPulso } = donde;
    const enPulsos = paso / pasosPorPulso;
    const enCompases = paso / pasosPorCompas;
    const enFrase = (enCompases / COMPASES_DE_FRASE) % 1;
    return {
      bombo,
      pulso: Math.exp(-(enPulsos - Math.floor(enPulsos)) / TAU_DEL_PULSO),
      frase: enFrase * enFrase,       // la subida se acelera al final, como un build
      ola: 0.5 - 0.5 * Math.cos(2 * Math.PI * enCompases / COMPASES_DE_OLA),
      azar: azarDelPulso(Math.floor(enPulsos)),
    };
  }

  function calcular() {
    const ahora = Date.now();
    for (const [id, datos] of moviles) if (ahora - datos.hora > CADUCA_SIN_NOTICIAS_MS) moviles.delete(id);
    const ctx = contexto();
    const p = puente();
    if (!ctx || !p?.modular) return;
    const segundos = horaAnterior ? (ahora - horaAnterior) / 1000 : MS_ENTRE_CALCULOS / 1000;
    horaAnterior = ahora;
    const hayQueOir = [...moviles.values()].some(({ conexiones }) => conexiones.some(({ fuente }) => fuente === 'bombo'));
    if (hayQueOir) ponerOido(ctx); else quitarOido();
    const sumas = new Map();
    const valores = valoresDeLasFuentes(ctx, segundos);
    for (const { conexiones, movil } of moviles.values()) {
      for (const { fuente, destino, signo } of conexiones) {
        const valor = fuente === 'movil' ? movil : valores[fuente];
        sumas.set(destino, (sumas.get(destino) || 0) + signo * valor * CANTIDAD_POR_DESTINO[destino]);
      }
    }
    for (const [destino, valor] of sumas) {
      p.modular(destino, valor);
      destinosTocados.add(destino);
    }
    for (const destino of [...destinosTocados]) {
      if (sumas.has(destino)) continue;
      p.soltarModulacion(destino);
      destinosTocados.delete(destino);
    }
    if (!moviles.size && reloj) {
      reloj.terminate();
      reloj = null;
      quitarOido();
    }
  }

  function arrancarReloj() {
    const fuente = `setInterval(() => postMessage(0), ${MS_ENTRE_CALCULOS});`;
    reloj = new Worker(URL.createObjectURL(new Blob([fuente], { type: 'text/javascript' })));
    reloj.onmessage = calcular;
  }

  function conexionesValidas(lista) {
    if (!Array.isArray(lista)) return [];
    return lista.slice(0, CLAVIJAS_POR_MOVIL).filter((conexion) => conexion && FUENTES.includes(conexion.fuente)
      && DESTINOS.includes(conexion.destino) && (conexion.signo === 1 || conexion.signo === -1));
  }

  function recibir(dato) {
    const id = (dato.origen && dato.origen.id) || dato.de || 'mando';
    const conexiones = conexionesValidas(dato.conexiones);
    if (apagadasPorElPanico.get(id) === JSON.stringify(conexiones)) return;
    apagadasPorElPanico.delete(id);
    if (!conexiones.length) moviles.delete(id);
    else {
      const movil = Number(dato.movil);
      moviles.set(id, { conexiones, movil: Number.isFinite(movil) ? Math.max(0, Math.min(1, movil)) : 0, hora: Date.now() });
      if (!reloj) arrancarReloj();
    }
    calcular();
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.clavijas = { recibir, soltar: () => {} };
    p.clavijas = {
      callar: () => {
        for (const [id, { conexiones }] of moviles) apagadasPorElPanico.set(id, JSON.stringify(conexiones));
        moviles.clear();
        calcular();
      },
      cuantas: () => [...moviles.values()].reduce((suma, { conexiones }) => suma + conexiones.length, 0),
      bombo: () => nivelDelBombo,
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();

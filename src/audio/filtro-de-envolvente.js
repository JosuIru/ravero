/**
 * FILTRO DE ENVOLVENTE — el «cuac» del clavinet y del bajo del funk (2026-11-23)
 * ================================================================================
 * El usuario: «¿en cuanto a sonidos para Ravero?… dales a todo». El pedal de filtro de envolvente de los setenta: un
 * paso bajo resonante cuya frecuencia SIGUE a la fuerza con que se toca. Cada nota abre el filtro de golpe y lo deja
 * caer: el «cuac» que se asocia al clavinet del funk y al bajo de dedo que habla. Lo que lo distingue de un wah
 * automático (un LFO, siempre igual) es eso: un golpe fuerte abre mucho y uno flojo casi nada, así que el filtro dibuja
 * la dinámica de la línea.
 *
 * Aquí va POR NOTA, que es como responde el pedal: trigger-one-shot pide `insertar` al conectar cada voz de muestra y,
 * si toca, recibe un paso bajo con su barrido ya programado entre la voz y su salida; si no, la misma voz (no se crea
 * nada). En funk, en el clavinet y en el bajo eléctrico de dedo o apagado (el slap no: su chasquido es el filtro). Una
 * canción de cada dos, sorteada por canción: en todas sería muletilla.
 * Namespace: window.FiltroDeEnvolvente.
 */
(function () {
  'use strict';

  const GENEROS = new Set(['funk']);
  const CANCIONES_CON_FILTRO = 0.5;
  // Por instrumento: dónde descansa, cuánto abre a fuerza 1 y cuánto tarda en caer. El bajo vive más abajo.
  const POR_INSTRUMENTO = {
    clavinet: { reposoHz: 380, aperturaHz: 3400, caidaS: 0.2, resonanciaDb: 7 },
    bajo: { reposoHz: 220, aperturaHz: 1500, caidaS: 0.24, resonanciaDb: 6 },
  };
  const ATAQUE_S = 0.012;

  function instrumentoDe(banco) {
    const nombre = String(banco || '').toLowerCase();
    if (nombre === 'clavinet') return 'clavinet';
    if (/^(bass-electric|bass-finger)/.test(nombre) && !/slap/.test(nombre)) return 'bajo';
    return null;
  }

  function salePorCancion() {
    if (window.AltavozYPhaser && typeof window.AltavozYPhaser.salePorCancion === 'function') return window.AltavozYPhaser.salePorCancion(11, CANCIONES_CON_FILTRO);
    return false;
  }

  function enUso() {
    return GENEROS.has(String(window.state?.autoComposerGenre || '').toLowerCase()) && salePorCancion();
  }

  let notasFiltradas = 0;

  /**
   * La voz `voz` de una nota que empieza en `cuando` con fuerza `velocidad` (0..1). Devuelve el nodo al que hay que
   * seguir conectando: el filtro con su barrido, o la propia voz si no toca.
   */
  function insertar(contexto, voz, { banco, cuando, velocidad } = {}) {
    const instrumento = instrumentoDe(banco);
    if (!contexto || !voz || !instrumento || !enUso()) return voz;
    try {
      const receta = POR_INSTRUMENTO[instrumento];
      const fuerza = Math.max(0.05, Math.min(1, Number(velocidad) || 0.7));
      const inicio = Number.isFinite(cuando) && cuando >= contexto.currentTime - 0.05 ? cuando : contexto.currentTime;
      const tope = Math.min(contexto.sampleRate / 2 - 500, receta.reposoHz + receta.aperturaHz * fuerza * fuerza);
      const filtro = contexto.createBiquadFilter();
      filtro.type = 'lowpass';
      filtro.Q.value = receta.resonanciaDb;
      filtro.frequency.setValueAtTime(receta.reposoHz, inicio);
      filtro.frequency.exponentialRampToValueAtTime(tope, inicio + ATAQUE_S);
      filtro.frequency.setTargetAtTime(receta.reposoHz, inicio + ATAQUE_S, receta.caidaS / 3);
      voz.connect(filtro);
      notasFiltradas += 1;
      return filtro;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'filtro de envolvente (la nota sale sin él)');
      return voz;
    }
  }

  window.FiltroDeEnvolvente = Object.freeze({ insertar, enUso, notasFiltradas: () => notasFiltradas });
})();

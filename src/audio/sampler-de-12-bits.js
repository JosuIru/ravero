/**
 * SAMPLER DE 12 BITS — el grano de la batería del boom-bap, el lofi y el jungle (2026-11-23)
 * ============================================================================================
 * El usuario: «¿en cuanto a sonidos para Ravero?… dales a todo». El boom-bap de Nueva York y el jungle se hicieron
 * con samplers de finales de los ochenta: 12 bits y unos 26 kHz de muestreo, sin filtro de reconstrucción decente.
 * Eso es su sonido: el bombo y la caja más gordos y con grano, un brillo metálico que no está en el disco original (el
 * aliasing de muestrear a 26 kHz sin filtro) y la cola que se ensucia al apagarse (12 bits = el último bit se oye). En
 * el motor ese crujido solo lo llevaba el BAJO del jungle (CRUSH 0,22); la batería sonaba limpia de estudio.
 *
 * Aquí: la MISMA muestra pasada una vez por el sampler —retener cada valor 1/26 040 s (la retención sin filtro es lo
 * que deja el aliasing) y redondearlo a 12 bits— y guardada junto a la original. Es trabajo de una vez por muestra (en
 * el hilo principal, milisegundos) y luego cero coste en audio: real-drum-samples toca la copia en vez de la original
 * en las caras que lo llevan. Namespace: window.SamplerDe12Bits.
 */
(function () {
  'use strict';

  const HERCIOS_DEL_SAMPLER = 26040;
  const NIVELES = 2048;   // 12 bits con signo: ±2048 escalones
  const GENEROS = new Set(['lofi', 'jungle']);
  const CARAS = new Set(['hiphop:boom-bap', 'hiphop:jazzy', 'hiphop:soul', 'drumandbass:jungle']);

  const copias = new WeakMap();   // AudioBuffer original → la de 12 bits

  function enUso() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (GENEROS.has(genero)) return true;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return Boolean(receta && receta.name && CARAS.has(genero + ':' + String(receta.name).toLowerCase()));
  }

  function pasarPorElSampler(contexto, original) {
    const copia = contexto.createBuffer(original.numberOfChannels, original.length, original.sampleRate);
    const muestrasPorRetencion = original.sampleRate / HERCIOS_DEL_SAMPLER;
    for (let canal = 0; canal < original.numberOfChannels; canal += 1) {
      const entrada = original.getChannelData(canal);
      const salida = copia.getChannelData(canal);
      let siguienteToma = 0;
      let retenido = 0;
      for (let indice = 0; indice < entrada.length; indice += 1) {
        if (indice >= siguienteToma) {
          retenido = Math.round(Math.max(-1, Math.min(1, entrada[indice])) * NIVELES) / NIVELES;
          siguienteToma += muestrasPorRetencion;
        }
        salida[indice] = retenido;
      }
    }
    return copia;
  }

  /** La muestra que suena: la de 12 bits en sus caras, la original en las demás (o si algo falla). */
  function buffer(contexto, original) {
    if (!contexto || !original || !enUso()) return original;
    let copia = copias.get(original);
    if (copia) return copia;
    try {
      copia = pasarPorElSampler(contexto, original);
      copias.set(original, copia);
      return copia;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'sampler de 12 bits (suena la muestra limpia)');
      return original;
    }
  }

  window.SamplerDe12Bits = Object.freeze({ buffer, enUso, pasarPorElSampler });
})();

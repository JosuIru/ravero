/**
 * Variación rítmica estilo Strudel/TidalCycles para las pistas de ADORNO (hihat) del
 * AutoDJ. Combate la MONOTONÍA ("siempre el mismo patrón") aplicando técnicas de patrón
 * algorítmico, NUNCA sobre kick/snare (las anclas: quitar kicks rompe el motor del
 * género — principio ya establecido en run-bar.js). Todo es DETERMINISTA por (género,
 * compás) con un PRNG sembrado: el mismo compás suena igual, pero varía entre compases y
 * entre canciones. Técnicas:
 *   - ROTACIÓN por ciclo (Tidal `iter`/`rot`): gira el patrón de hihat → se mueve sin
 *     cambiar su densidad ni su carácter. Es la variación más segura (mismos golpes).
 *   - degradeBy (Tidal `degradeBy`): quita golpes con prob baja, con SUELO de densidad
 *     (nunca vacía el hihat) → huecos/respiración.
 *   - EUCLÍDEO (Bjorklund, sub-flag): de vez en cuando sustituye el hihat por un patrón
 *     euclídeo idiomático manteniendo ~la densidad original → textura fresca.
 *
 * Flags en vivo:
 *   window.STRUDEL_DRUM_VARIATION = false  → apaga todo (vuelve al patrón original)
 *   window.STRUDEL_DRUM_INTENSITY = 0..1   → escala la probabilidad (def 0.5, conservador)
 */
(function() {
  'use strict';

  // PRNG determinista (mulberry32): mismo seed → misma secuencia (reproducible por compás).
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Hash estable (FNV-1a) de (género, compás, sal) → semilla del PRNG.
  function hashSeed(genre, bar, salt) {
    const str = String(genre || '') + ':' + (bar | 0) + ':' + String(salt || '');
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // LA CANCIÓN, NO SOLO SU VARIANTE (10-30, el usuario: «que no suenen todas a la misma canción»). La semilla era
  // autoComposerSongVariant, que vale 0-3: una de cada cuatro canciones del género repetía el charles compás a compás
  // (medido en house deep: la 1 y la 2 con los mismos 12 dibujos en el mismo orden). El número de canción entra también.
  function semillaDeLaCancion() {
    const estado = (typeof state !== 'undefined' && state) ? state : {};
    return (Number(estado.autoComposerSongVariant) || 0) + 4 * (Math.abs(Number(estado.autoComposerSongCounter)) || 0);
  }

  // Ritmo euclídeo (distribución de Bjorklund por el método del acumulador): reparte
  // `pulses` golpes en `steps` pasos lo más uniforme posible, con `rotation`. Array 0/1.
  function euclid(pulses, steps, rotation) {
    steps = Math.max(1, steps | 0);
    pulses = Math.max(0, Math.min(steps, pulses | 0));
    if (pulses === 0) return new Array(steps).fill(0);
    const pattern = [];
    let bucket = 0;
    for (let i = 0; i < steps; i++) {
      bucket += pulses;
      if (bucket >= steps) { bucket -= steps; pattern.push(1); } else pattern.push(0);
    }
    return rotate(pattern, rotation);
  }

  // Rota un array n posiciones a la izquierda (Tidal `rot`). No muta el original.
  function rotate(arr, n) {
    const len = arr.length;
    if (!len) return arr.slice();
    const r = ((n | 0) % len + len) % len;
    return arr.slice(r).concat(arr.slice(0, r));
  }

  function countOnes(arr) { let c = 0; for (let i = 0; i < arr.length; i++) if (arr[i]) c++; return c; }

  /**
   * Devuelve un patrón NUEVO (no muta el original) con el hihat variado; kick/snare/clap
   * intactos. La APERTURA (hihatOpenness) y la DINÁMICA (hihatVelocity) del hihat viajan
   * COHERENTES con los golpes: al rotar, la apertura/acento siguen a su golpe (el "tss"
   * abierto no se desincroniza); al degradar un golpe, su apertura/velocidad se anulan.
   * Determinista por (genre, bar).
   */
  // EL CLUB VARÍA COMO UNA MÁQUINA, NO COMO UN DADO (2026-10-28, investigación de aparatos:
  // docs/investigacion/aparatos-electronica-2026-10-28, condiciones de trig de Elektron y Auto Fill del TR-8S).
  // La variación de abajo rota el charles cada dos compases y le quita golpes en cada compás. En el club eso
  // rompe justo lo que hipnotiza: el «tss» abierto a contratiempo se movía de sitio y el bucle no volvía nunca
  // igual (trance ya se había salido por lo mismo: TRANCE_ESQUELETO_FIJO). Una caja de ritmos hace lo
  // contrario: el bucle se queda quieto y la variación tiene SITIO en la frase —
  //   `!4:4`  tres compases de cada cuatro, el patrón tal cual;
  //   `4:4`   el cuarto respira: cae algún golpe y entra una semicorchea fantasma de anacrusa al siguiente;
  //   `8:8`   el último de la frase de ocho, además, abre el charles del último contratiempo hacia la frase nueva.
  // Nunca rota: la posición del charles es la seña del género. Kick y caja intactos, como siempre.
  const GENEROS_DE_CLUB = /^(techno|minimal|house|deephouse|techhouse|hardtechno|acid|psytrance|goa|trance|edm|industrial|gabber|hardcore)$/;

  function variarComoUnaMaquina(pattern, genre, bar, intensity) {
    const compasDeLaFrase = (((bar | 0) % 8) + 8) % 8;
    if (compasDeLaFrase % 4 !== 3) return pattern;
    const steps = pattern.hihat.length;
    const songVar = semillaDeLaCancion() * 137;
    const dado = mulberry32(hashSeed(genre, bar + songVar, 'maquina'));
    const hihat = pattern.hihat.slice();
    const hasOpen = Array.isArray(pattern.hihatOpenness) && pattern.hihatOpenness.length === steps;
    const hasVel = Array.isArray(pattern.hihatVelocity) && pattern.hihatVelocity.length === steps;
    const openness = hasOpen ? pattern.hihatOpenness.slice() : null;
    const velocity = hasVel ? pattern.hihatVelocity.slice() : null;
    // Respira: algún golpe de la primera mitad cae (con suelo: el charles no se vacía).
    const golpesBase = countOnes(hihat);
    const suelo = Math.max(2, Math.ceil(golpesBase * 0.75));
    for (let paso = 0; paso < steps / 2 && countOnes(hihat) > suelo; paso += 1) {
      if (hihat[paso] && dado() < 0.25 * intensity) {
        hihat[paso] = 0;
        if (openness) openness[paso] = 0;
        if (velocity) velocity[paso] = 0;
      }
    }
    // Anacrusa: una semicorchea fantasma en el último hueco del compás, floja, que empuja al uno siguiente.
    const pasoDeAnacrusa = [steps - 1, steps - 3].find((paso) => !hihat[paso]);
    if (pasoDeAnacrusa !== undefined && dado() < 0.7 + 0.3 * intensity) {
      const golpesConValor = pattern.hihat.filter(Boolean).map(Number).filter((valor) => valor > 0);
      hihat[pasoDeAnacrusa] = golpesConValor.length ? Math.min(...golpesConValor) : 1;
      if (openness) openness[pasoDeAnacrusa] = 0;
      if (velocity) velocity[pasoDeAnacrusa] = Math.max(...velocity.map((valor) => Number(valor) || 0)) * 0.55 || 0;
    }
    // Fin de la frase de ocho: el último contratiempo con golpe se abre.
    if (compasDeLaFrase === 7 && openness) {
      for (let paso = steps - 2; paso >= steps / 2; paso -= 1) {
        if (hihat[paso] && paso % 4 === 2) { openness[paso] = 1; break; }
      }
    }
    const result = { ...pattern, hihat };
    if (openness) result.hihatOpenness = openness;
    if (velocity) result.hihatVelocity = velocity;
    return result;
  }

  function applyStrudelDrumVariation(pattern, genre, bar, options = {}) {
    if (!pattern || !Array.isArray(pattern.hihat) || pattern.hihat.length < 4) return pattern;
    if (GENEROS_DE_CLUB.test(String(genre || '').toLowerCase())) {
      const intensidadDeClub = Math.max(0, Math.min(1,
        Number.isFinite(Number(window.STRUDEL_DRUM_INTENSITY)) ? Number(window.STRUDEL_DRUM_INTENSITY) : 0.5));
      return intensidadDeClub > 0 ? variarComoUnaMaquina(pattern, genre, bar, intensidadDeClub) : pattern;
    }
    // options.rotate === false → SIN rotación ni euclídeo, solo degradeBy. Para géneros
    // donde la POSICIÓN del hihat es seña de identidad (reggae/ska: el skank a
    // contratiempo) — rotar el contratiempo lo convertiría en otro género.
    const allowRotate = options.rotate !== false;
    const intensity = Math.max(0, Math.min(1,
      Number.isFinite(Number(window.STRUDEL_DRUM_INTENSITY)) ? Number(window.STRUDEL_DRUM_INTENSITY) : 0.5));
    if (intensity <= 0) return pattern;

    const steps = pattern.hihat.length;
    const baseOnes = countOnes(pattern.hihat);
    if (baseOnes < 2) return pattern; // hihat casi vacío: no hay nada que variar con gracia

    // Arrays acompañantes que deben viajar COHERENTES con cada golpe de hihat (si existen).
    const hasOpen = Array.isArray(pattern.hihatOpenness) && pattern.hihatOpenness.length === steps;
    const hasVel = Array.isArray(pattern.hihatVelocity) && pattern.hihatVelocity.length === steps;
    let hihat = pattern.hihat.slice();
    let openness = hasOpen ? pattern.hihatOpenness.slice() : null;
    let velocity = hasVel ? pattern.hihatVelocity.slice() : null;
    // PER-CANCIÓN: incluir songVariant en la semilla → cada canción tiene su PROPIO groove de
    // hihats (antes la semilla era solo (género,bar): el mismo bar daba el mismo hat en todas
    // las canciones → "siempre la misma"). Con esto el "tss" rodante cambia de tema a tema.
    const songVar = semillaDeLaCancion() * 137;
    const rng = mulberry32(hashSeed(genre, bar + songVar, 'hat'));

    // (1) El EUCLÍDEO ocasional (STRUDEL_EUCLID_HIHAT, apagado por defecto y nunca encendido) se inlineó el
    //     2026-10-19: era una rama muerta.

    // (2) ROTACIÓN por ciclo (cada 2 compases) — mueve el hihat (y su apertura/dinámica)
    //     sin cambiar la densidad.
    const cycle = Math.floor((bar | 0) / 2);
    const rotRng = mulberry32(hashSeed(genre, cycle + songVar, 'rot'));
    if (allowRotate && rotRng() < 0.6 * intensity) {
      const off = 1 + Math.floor(rotRng() * Math.max(1, Math.round(steps * 0.25))); // 1..maxRot
      hihat = rotate(hihat, off);
      if (openness) openness = rotate(openness, off);
      if (velocity) velocity = rotate(velocity, off);
    }

    // (3) degradeBy — quita golpes con prob baja, con SUELO de densidad (no vacía el hat).
    const degradeProb = 0.12 * intensity;
    const minOnes = Math.max(2, Math.ceil(baseOnes * 0.6));
    for (let i = 0; i < hihat.length && countOnes(hihat) > minOnes; i++) {
      if (hihat[i] && rng() < degradeProb) {
        hihat[i] = 0;
        if (openness) openness[i] = 0;
        if (velocity) velocity[i] = 0;
      }
    }

    const result = { ...pattern, hihat };
    if (openness) {
      // CARÁCTER de hat por CANCIÓN: unas WASHY (offbeats más abiertos = espacioso/atmosférico),
      // otras TIGHT (secas, relentless). Sesgo de apertura estable por canción (songVar) → cada
      // tema tiene su personalidad de "tss", encima de la variación por compás. Solo toca la
      // apertura del hihat (capa secundaria), nunca el patrón ni el kick.
      const hatOpenBias = [1.0, 0.55, 1.35, 0.8, 1.15][semillaDeLaCancion() % 5];
      result.hihatOpenness = openness.map((o) => Math.max(0, Math.min(1, (Number(o) || 0) * hatOpenBias)));
    }
    if (velocity) result.hihatVelocity = velocity;

    // CLAP: solo DEGRADE suave (sin rotación — el clap suele doblar el backbeat y
    // moverlo cambia el género). Respira como el hihat pero más sutil, con suelo de
    // densidad para no vaciarlo. Determinista por (género, compás).
    if (Array.isArray(pattern.clap) && pattern.clap.length === steps) {
      const clapRng = mulberry32(hashSeed(genre, bar, 'clap'));
      const clap = pattern.clap.slice();
      const clapOnes = countOnes(clap);
      if (clapOnes >= 2) {
        const minClap = Math.max(1, Math.ceil(clapOnes * 0.6));
        for (let i = 0; i < clap.length && countOnes(clap) > minClap; i += 1) {
          if (clap[i] && clapRng() < 0.08 * intensity) clap[i] = 0;
        }
        result.clap = clap;
      }
    }
    return result;
  }

  /**
   * VARIACIÓN POR CANCIÓN — "la base no varía entre canciones del mismo género".
   * A diferencia de applyStrudelDrumVariation (varía por COMPÁS), ésta fija un GROOVE
   * BASE de hihat distinto por canción (sembrado en el reroll en
   * state.autoComposerSongGroove): cambia la DENSIDAD/estilo y la rotación de arranque
   * del hihat, ESTABLE durante toda la canción. Así dos canciones del mismo género
   * arrancan de un molde de hihat distinto, y la variación por compás (Strudel) sigue
   * respirando encima. NUNCA toca kick/snare (principio del motor). La verja por idioma
   * vive en la SIEMBRA (reroll): géneros con hihat-identidad (reggae/ska/jazz...) se
   * siembran con hatRotate=0 y hatStyle 'rotate' → cambio nulo aquí.
   * Intensidad: window.SONG_GROOVE_INTENSITY (0..1).
   */
  // EL CONTRATIEMPO SE QUEDA (11-18, juez de electrónicos: techhouse groove y rodante, edm future con «charles abierto en el
  // contratiempo de corchea» al 0 % en una de cada dos canciones). El molde euclídeo o la rotación de la canción llevaban el
  // ..X...X...X...X. de la sección a las semicorcheas (.X.X.X.XX.X.X.XX). Si la sección trae el contratiempo entero, el molde
  // varía todo lo demás y el contratiempo vuelve: es el aire del club, no un adorno.
  function applySongGrooveVariation(pattern, genre) {
    const moldeado = moldeDeCharlesDeLaCancion(pattern, genre);
    const original = pattern && pattern.hihat;
    if (moldeado === pattern || !moldeado || !Array.isArray(original) || !Array.isArray(moldeado.hihat) || moldeado.hihat.length !== original.length || original.length % 8) return moldeado;
    // La «y» de cada tiempo, sea cual sea la rejilla del compás (2, 6, 10, 14 en la de 16).
    const pasosPorTiempo = original.length / 4;
    const contratiempo = [0, 1, 2, 3].map((tiempo) => tiempo * pasosPorTiempo + pasosPorTiempo / 2);
    const suena = (golpe) => Number(golpe) > 0 || golpe === true;
    if (!contratiempo.every((paso) => suena(original[paso]))) return moldeado;
    if (contratiempo.every((paso) => suena(moldeado.hihat[paso]))) return moldeado;
    const hihat = moldeado.hihat.slice();
    for (const paso of contratiempo) hihat[paso] = original[paso];
    // REPONER NO ES DOBLAR (2026-11-19, juez de caras: dark espectral, «batería escasa, charles ≤4 golpes», pasó de 4 a 7
    // de mediana la noche siguiente a este arreglo). Cuando el molde es una ROTACIÓN, los cuatro golpes se han ido a otro
    // sitio y reponer el contratiempo encima deja ocho: el charles se dobla. Si reponer añade golpes, el compás se queda
    // con el charles de la sección tal cual —el contratiempo está, que es lo que se buscaba, y la densidad es la suya—.
    const golpesDe = (lista) => lista.filter(suena).length;
    if (golpesDe(hihat) > Math.max(golpesDe(original), golpesDe(moldeado.hihat))) return pattern;
    return { ...moldeado, hihat };
  }

  function moldeDeCharlesDeLaCancion(pattern, genre) {
    const groove = window.state && window.state.autoComposerSongGroove;
    if (!groove || !pattern || !Array.isArray(pattern.hihat) || pattern.hihat.length < 4) return pattern;
    // Solo aplica al género de la canción sembrada (si quedó un groove de una canción
    // anterior de otro género aún sin rerollear, no teñir el actual).
    if (groove.genre && genre && String(groove.genre).toLowerCase() !== String(genre).toLowerCase()) return pattern;
    // LA CARA QUE TRAE SU GROOVE TRAE SU CHARLES (2026-10-29, espiado en hardcore): el molde de la canción rotaba el
    // contratiempo de makina (..X...X...X...X.) a la semicorchea que pisa el bombo (...X...X...X...X). La cara que declara
    // `drumVariant` ya eligió dónde va su charles; es la misma regla que la batería aprendida (drums-positional-sampler).
    const recetaDelCharles = window.state && window.state.autoComposerSongRecipe;
    if (recetaDelCharles && recetaDelCharles.drumVariant
        && String(recetaDelCharles.genre || '').toLowerCase() === String(genre || '').toLowerCase()) return pattern;
    const intensity = Math.max(0, Math.min(1,
      Number.isFinite(Number(window.SONG_GROOVE_INTENSITY)) ? Number(window.SONG_GROOVE_INTENSITY) : 1));
    if (intensity <= 0) return pattern;
    const steps = pattern.hihat.length;
    const baseOnes = countOnes(pattern.hihat);
    if (baseOnes < 1) return pattern; // hihat vacío por diseño (breakdown): respetar

    // (1) ESTILO EUCLÍDEO por canción: redistribuye los golpes de hihat con una densidad
    //     objetivo (más/menos que el original) → textura de canción distinta.
    if (groove.hatStyle === 'euclid') {
      // EN HOUSE EL MOLDE SOLO QUITA (2026-10-11, «las escobillas suenan demasiado»): el delta positivo metía charles
      // ENCIMA del patrón de sección, que ya es el que lleva el aire del género. Knob: window.HOUSE_CHARLES_SOLO_QUITA = false.
      const soloQuita = window.HOUSE_CHARLES_SOLO_QUITA !== false && String(genre || '').toLowerCase() === 'house';
      const delta = Math.round((soloQuita ? Math.min(0, groove.hatDensityDelta || 0) : (groove.hatDensityDelta || 0)) * intensity);
      const targetOnes = Math.max(2, Math.min(steps - 1, baseOnes + delta));
      const hihat = euclid(targetOnes, steps, ((groove.hatRotate | 0) % steps + steps) % steps);
      const result = { ...pattern, hihat };
      // openness/velocity del original ya no alinean con el nuevo patrón → que el
      // sistema use sus defaults (no desincronizar el "tss" abierto).
      delete result.hihatOpenness;
      delete result.hihatVelocity;
      return result;
    }

    // (2) ROTACIÓN BASE por canción: gira el molde de hihat (y su apertura/dinámica)
    //     sin cambiar la densidad. Strudel seguirá variando por compás encima.
    const off = ((groove.hatRotate | 0) % steps + steps) % steps;
    if (off) {
      const result = { ...pattern, hihat: rotate(pattern.hihat, off) };
      if (Array.isArray(pattern.hihatOpenness) && pattern.hihatOpenness.length === steps) {
        result.hihatOpenness = rotate(pattern.hihatOpenness, off);
      }
      if (Array.isArray(pattern.hihatVelocity) && pattern.hihatVelocity.length === steps) {
        result.hihatVelocity = rotate(pattern.hihatVelocity, off);
      }
      return result;
    }
    return pattern;
  }

  window.applyStrudelDrumVariation = applyStrudelDrumVariation;
  window.applySongGrooveVariation = applySongGrooveVariation;
  // Utilidades reutilizables (estilo Strudel) por si se quieren usar en otro sitio del motor.
  window.StrudelPatterns = { euclid, rotate, mulberry32, hashSeed };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[StrudelDrumVariation] cargado');
})();

/**
 * LA RAMPA DEL BUILD — que la subida SUBA.
 * ============================================================================
 * (2026-09-04, encargo del usuario: "cañera, machacona y con pegada cuando deba".)
 *
 * El motor tenía todas las piezas del arco sueltas —el hueco antes del drop, los fills de
 * sección, el barrido de filtro por fase, el riser, los gestos de sorpresa— pero ninguna
 * miraba el PROGRESO DENTRO de la fase: un build de ocho compases sonaba igual en el
 * primero que en el octavo. Y una subida que no sube no es una subida: es un tramo más.
 * (`emotion-director` calcula `progresoEnFase` y su propio comentario dice que no tiene
 * consumidor. Este es el consumidor.)
 *
 * Qué hace, solo sobre la PERCUSIÓN (nada de armonía: una rampa no puede desafinar):
 *   · velocidad creciente de hats/caja/palma a lo largo del build (0,86 → 1,18);
 *   · el charles SUBDIVIDE en el último tercio (entran las corcheas que faltaban);
 *   · en el último compás, redoble de caja en el último tiempo con velocity ascendente;
 *   · y al entrar el drop/peak, un compás de ACENTO (todo +8 %) — la caída aterriza.
 *
 * Determinista por compás (sin azar): dos escuchas de la misma canción suben igual.
 * El hueco pre-drop (DROP_GAP) sigue mandando sobre el último pulso: la rampa empuja
 * hasta el borde y el gap corta — que es justo el gesto.
 *
 * Knobs: window.RAMPA_DE_BUILD = false · window.RAMPA_BUILD_FUERZA (0..1, def 1).
 */
(function () {
  'use strict';

  // El build de todas las familias sube; lo que cambia es cuánto.
  const FUERZA_POR_FAMILIA = { electronic: 1, urban: 0.9, band: 0.7, world: 0.6 };

  // ── AL SONAR, NO EN LA REJILLA (2026-11-14) ─────────────────────────────────────────────────────────────────────────
  // Medido con renders (misma semilla, rampa encendida y apagada): en house el charles subdividido llegaba a 2 de los 13
  // compases de la subida, y en gabber la subida acababa 1-2 dB MÁS BAJA con la rampa que sin ella. Dos causas:
  //   · los golpes añadidos se escribían en state.patterns en el paso 15, y la batería de los 42 géneros va en clips del
  //     arreglo: en el paso 0 syncMixerPatternsFromArrangement pisa la rejilla con el clip (solo sobrevivían cuando el
  //     clip leía el mismo patrón del banco que syncPatternToBank escribía);
  //   · las velocidades (patternVelocities) no las repone nadie y se multiplicaban compás a compás: con el 0,86 del
  //     principio de la subida, 37 compases de gabber se iban comiendo la caja y el charles en vez de crecer.
  // Ahora la rampa es una función pura del compás que schedule-note pregunta golpe a golpe (como los gestos hipnóticos y
  // la baraja de builds de los duros): { multiplicador } escala ese golpe, { fuerza } pone uno que el patrón no trae.

  const cacheDeFase = { compas: null, valor: null };
  /** La fase del compás y, si es build, dónde está dentro (progreso 0 → 1); o el primer compás del drop. */
  function situacion(compas) {
    if (cacheDeFase.compas === compas) return cacheDeFase.valor;
    let valor = null;
    const fase = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(compas) : null;
    const clave = fase && fase.key ? String(fase.key) : '';
    const claveEn = (otro) => String(window.getAutoComposerPhaseAtBar(otro)?.key || '');
    if (clave === 'build') {
      let inicio = compas;
      while (inicio > 0 && compas - inicio < 128 && claveEn(inicio - 1) === 'build') inicio -= 1;
      let fin = compas + 1;
      while (fin - compas < 128 && claveEn(fin) === 'build') fin += 1;
      const largo = fin - inicio;
      valor = { build: true, progreso: largo > 1 ? (compas - inicio) / (largo - 1) : 1, ultimo: fin - compas === 1 };
    } else if (/^(drop|peak)$/.test(clave) && compas > 0 && claveEn(compas - 1) !== clave) {
      valor = { caida: true };
    }
    cacheDeFase.compas = compas; cacheDeFase.valor = valor;
    return valor;
  }

  function fuerzaDeLaRampa() {
    const state = window.state || {};
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const familia = (typeof window.getGenreFamily === 'function') ? window.getGenreFamily(genero) : null;
    const fuerzaBase = Number.isFinite(Number(window.RAMPA_BUILD_FUERZA))
      ? Math.max(0, Math.min(1, Number(window.RAMPA_BUILD_FUERZA))) : 1;
    return (FUERZA_POR_FAMILIA[familia] !== undefined ? FUERZA_POR_FAMILIA[familia] : 0.8) * fuerzaBase;
  }

  /**
   * Lo que la rampa dice de este golpe de batería: { multiplicador }, { fuerza } (un golpe que el patrón no trae) o null.
   * @param {string} pista   kick, snare, hihat, clap…
   * @param {number} paso    paso dentro del compás
   * @param {number} pasoAbsoluto  paso del arreglo (el compás sale de aquí)
   */
  function golpe(pista, paso, pasoAbsoluto) {
    if (window.RAMPA_DE_BUILD === false) return null;
    const state = window.state || {};
    if (!state.autoComposerEnabled || !Number.isFinite(Number(pasoAbsoluto))) return null;
    const pasos = Number(window.STEPS) || 16;
    const compas = Math.floor(Number(pasoAbsoluto) / pasos);
    const aqui = situacion(compas);
    if (!aqui) return null;
    const fuerza = fuerzaDeLaRampa();
    if (fuerza <= 0) return null;
    const pieza = String(pista || '').toLowerCase();
    const enCompas = Math.round(Number(paso) || 0);
    // EL ACENTO DE LA CAÍDA: el primer compás del drop/peak entra un punto más fuerte.
    if (aqui.caida) return /^(kick|snare|clap)/.test(pieza) ? { multiplicador: 1 + 0.08 * fuerza } : null;
    const t = aqui.progreso;
    // 3) El último compás: redoble de caja en el 4.º tiempo, de menos a más.
    if (aqui.ultimo && /^snare/.test(pieza) && enCompas >= pasos - 4) return { fuerza: Math.min(1.3, 0.62 + 0.16 * (enCompas - (pasos - 4))) };
    // 2b) EL REDOBLE QUE SE DENSIFICA (carta de house peak: «densidad de snare creciente (4→8→16 golpes/compás)»), solo
    // en las caras que lo declaran (`redobleDeBuild: true`): negras, luego corcheas, luego semicorcheas.
    if (/^snare/.test(pieza)) {
      const receta = typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}) : {};
      if (receta.redobleDeBuild === true) {
        const cada = t >= 0.66 ? 1 : (t >= 0.34 ? 2 : 4);
        if (enCompas % cada === 0) return { fuerza: Math.min(1.2, 0.5 + 0.35 * t + 0.15 * (enCompas / pasos)) };
      }
    }
    // 2) El charles subdivide en el último tercio: entran las corcheas que faltaban (y al final todos los pasos). Solo si
    // el género TIENE charles (medieval: la rampa le metía semicorcheas de charles a un pandero de marco).
    if (/^(hihat|hat)/.test(pieza) && t >= 0.66 && !(typeof window.generoSinPista === 'function' && window.generoSinPista('hihat'))) {
      const cada = t >= 0.9 ? 1 : 2;
      if (enCompas % cada === 0) return { fuerza: Math.max(0.28, 0.34 + 0.22 * t), soloSiFalta: true };
    }
    // 1) La cuesta: la percusión de arriba crece a lo largo de la subida; el bombo NO (el pulso no vacila).
    if (/^(hihat|hat|snare|clap)/.test(pieza)) return { multiplicador: 1 + (0.32 * t - 0.14) * fuerza };
    return null;
  }

  /** Compatibilidad con run-bar (una vez por compás): ya no escribe en la rejilla; solo cuenta, para las sondas. */
  function aplicarRampaDeBuild(barAbs) {
    if (window.RAMPA_DE_BUILD === false) return null;
    const aqui = situacion(Math.round(Number(barAbs) || 0) + 1);   // el compás que se compone
    if (!aqui || !aqui.build) return null;
    const stats = (window.__rampaBuildStats = window.__rampaBuildStats || { compases: 0, subdivididos: 0, redobles: 0 });
    stats.compases += 1; if (aqui.progreso >= 0.66) stats.subdivididos += 1; if (aqui.ultimo) stats.redobles += 1;
    return { gesto: 'rampa', t: Number(aqui.progreso.toFixed(2)) };
  }

  window.RampaDeBuild = { aplicarRampaDeBuild, golpe };
})();

/**
 * DIRECTOR DE EFECTOS — que los gestos ocurran POR LA FORMA, no por azar.
 * ============================================================================
 * El motor tiene 20 de los 22 efectos de producción cableados: gate, delay throw, noise
 * sweep, riser, impacto, kill de graves, corte de fader, vinilo, sirena, reverse... El
 * problema nunca fue que faltaran, sino CUÁNDO se disparan.
 *
 * Hasta ahora cada módulo decidía por su cuenta con su propio dado:
 *     production-fx     dado < 62 · dado < 48
 *     genre-signature   dado < 55 · dado < 22 · dado < 38
 *     dj-palancas       dado < 45 · dado 45..72
 * Cuatro módulos tirando dados independientes tienen dos fallos garantizados: a veces
 * coinciden TRES gestos en el mismo compás (que suena a fallo, no a producción) y a veces
 * no pasa nada en treinta y dos compases (que suena a maqueta). Y sobre todo: el gesto no
 * significa nada, porque no cae donde la música lo pide.
 *
 * Un productor no tira dados. Coloca el barrido ANTES del drop, el delay throw en la
 * ÚLTIMA nota de la frase y el silencio en el compás previo al estribillo. El gesto está
 * al servicio de la forma; por eso se oye como intención y no como efecto.
 *
 * QUÉ HACE ESTO. Calcula dónde estamos en la forma —posición dentro de la frase de 8 y de
 * 16, y si el compás siguiente cambia de fase macro— y publica UN SOLO gesto recomendado
 * por compás en `window.__fxPlan`. Los módulos de efectos lo consultan antes de tirar su
 * dado: si el director ha pedido otra cosa, se callan.
 *
 * No sustituye a nadie ni recablea el audio: es una capa de DECISIÓN sobre módulos que ya
 * funcionan. Reversión: window.FX_DIRECTOR = false → cada módulo vuelve a su dado.
 */
(function () {
  'use strict';

  // Qué gesto pide cada sitio de la forma. El orden importa: se evalúa de más específico
  // (el compás antes del drop) a más genérico (un compás cualquiera).
  //
  //   'sweep'   barrido de ruido creciendo      → antes de un cambio de fase hacia arriba
  //   'kill'    el bajo desaparece y vuelve     → último compás antes del drop
  //   'throw'   eco lanzado en la última nota   → cierre de frase de 8
  //   'gate'    troceado rítmico                → dentro de un build sostenido
  //   'corte'   cortes de fader sueltos         → cierre de frase de 16
  //   null      NADA. Es una decisión, no un hueco: la música necesita compases lisos
  //             para que los gestos signifiquen algo.
  const FASES_QUE_SUBEN = /(build|prechorus|rise)/;
  const FASES_DE_PICO = /(drop|peak|chorus)/;

  let ultimoCompas = -1;
  let ultimaFase = null;
  let compasDeUltimoGesto = -12;

  function plan(currentBar) {
    const estado = window.state || {};
    const compas = Math.round(Number(currentBar) || 0);
    const fase = String(estado.autoComposerMacroPhase || '').toLowerCase();
    // LA FRASE SE CUENTA DESDE EL INICIO DE LA CANCIÓN (12-25): una canción que empieza en el compás 116 o 212 tiene sus
    // frases de ocho corridas cuatro compases respecto al transporte, y el eco «de cierre» caía a mitad de frase.
    const enCancion = compas - Math.round(Number(window.getAutoComposerCycleClock?.()?.startBar) || 0);
    const enFrase8 = ((enCancion % 8) + 8) % 8;
    const enFrase16 = ((enCancion % 16) + 16) % 16;
    const cambioDeFase = fase !== ultimaFase;

    // Distancia mínima entre gestos: sin esto, "por la forma" degenera en "en todos los
    // cierres de frase", que cansa igual que el azar. Cuatro compases de respiro.
    //
    // PERO NO SE APLICA A LOS ESTRUCTURALES. Simulando 64 compases se vio que `sweep` no
    // se disparaba NUNCA: el build empieza justo después de un cierre de frase, así que el
    // `throw` del compás anterior bloqueaba el barrido del drop — el gesto decorativo se
    // comía al importante. Sweep y kill anuncian un cambio de sección y mandan sobre el
    // respiro; throw y corte, que son adorno de frase, sí lo respetan.
    const puedeGesto = (compas - compasDeUltimoGesto) >= 4;
    const esEstructural = (cambioDeFase && FASES_QUE_SUBEN.test(fase))
      || (FASES_QUE_SUBEN.test(fase) && enFrase8 === 7);

    let gesto = null;
    if (!puedeGesto && !esEstructural) {
      gesto = null;
    } else if (cambioDeFase && FASES_QUE_SUBEN.test(fase)) {
      // Acabamos de entrar en un build: el barrido acompaña la subida desde el principio.
      gesto = 'sweep';
    } else if (FASES_QUE_SUBEN.test(fase) && enFrase8 === 7) {
      // Último compás del build: el bajo se va para que el drop pese el doble al volver.
      gesto = 'kill';
    } else if (FASES_QUE_SUBEN.test(fase) && enFrase8 === 3) {
      // Mitad del build: troceado, que es lo que hace que un build no sea solo un riser.
      gesto = 'gate';
    } else if (FASES_DE_PICO.test(fase) && enFrase16 === 15) {
      // Cierre de una frase larga en pleno pico: corte de fader, gesto de mano.
      gesto = 'corte';
    } else if (enFrase8 === 7) {
      // Cierre de frase normal: el eco se lleva la última nota.
      gesto = 'throw';
    }

    ultimaFase = fase;
    if (gesto) compasDeUltimoGesto = compas;
    return { compas, fase, gesto, enFrase8, enFrase16, cambioDeFase };
  }

  /** Tick por compás. Debe correr ANTES que los módulos de efectos. */
  function ensureFxDirector(currentBar) {
    if (window.FX_DIRECTOR === false) { window.__fxPlan = null; return; }
    const estado = window.state;
    if (!estado || !estado.autoComposerEnabled) { window.__fxPlan = null; return; }
    const compas = Math.round(Number(currentBar) || 0);
    if (compas === ultimoCompas) return;
    if (compas < ultimoCompas) compasDeUltimoGesto = -12;   // parar y volver a empezar: el último gesto es de otra sesión
    ultimoCompas = compas;
    window.__fxPlan = plan(compas);
  }

  /**
   * Lo que consultan los módulos de efectos: "¿me toca a mí este compás?".
   * Con el director apagado devuelve true SIEMPRE, así que cada módulo vuelve a decidir
   * por su cuenta y el comportamiento es el de antes. Esa es la vía de reversión.
   */
  function fxDirectorPermite(gesto) {
    if (window.FX_DIRECTOR === false) return true;
    const p = window.__fxPlan;
    if (!p) return true;
    return p.gesto === gesto;
  }

  /**
   * "¿Está este compás ya OCUPADO por un gesto con intención?"
   *
   * La otra mitad del problema (07-30, oído del usuario: "hay más variedad pero menos
   * ordenada"). `fxDirectorPermite` sirve a los cinco gestos que este director reparte,
   * pero el motor tiene además capas DECORATIVAS —cyber-fx, sirena, airhorn, zap— que no
   * son ninguno de los cinco y por eso nunca preguntaban nada. Cada una con su dado y su
   * propia atadura a la forma, y todas mirando los MISMOS sitios llamativos: el cambio de
   * fase hacia el drop. Resultado: en ese compás pueden caer el barrido del director, un
   * reverse crash, una sirena y un zap. Cuatro gestos juntos no suenan a producción, suenan
   * a que algo se ha roto — y el compás siguiente, vacío.
   *
   * Un decorativo pregunta esto y se calla si el compás ya tiene dueño. No hace falta que
   * sepa QUIÉN lo tiene: le basta con saber que no es su turno. Los gestos ESTRUCTURALES
   * (el barrido que anuncia el build, el reverse del cambio de fase) siguen mandando.
   *
   * Con el director apagado devuelve false siempre → cada capa vuelve a su dado (reversión).
   */
  function fxDirectorCompasOcupado() {
    if (window.FX_DIRECTOR === false) return false;
    const p = window.__fxPlan;
    if (!p) return false;
    if (p.gesto) return true;
    // El cambio de fase hacia arriba lo reclaman los gestos estructurales de otros módulos
    // (reverseCrash de genre-signature-fx), aunque este director no haya pedido nada.
    return Boolean(p.cambioDeFase && FASES_QUE_SUBEN.test(p.fase))
      || Boolean(p.cambioDeFase && FASES_DE_PICO.test(p.fase));
  }

  window.ensureFxDirector = ensureFxDirector;
  window.fxDirectorPermite = fxDirectorPermite;
  window.fxDirectorCompasOcupado = fxDirectorCompasOcupado;
})();

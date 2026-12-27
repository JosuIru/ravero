/**
 * REJILLA DEL COMPÁS — a qué hora del AUDIO empieza el compás que se está componiendo (2026-11-03).
 * ================================================================================================
 * Fase 1.1 del plan de fluidez (docs/PLAN-FLUIDEZ-2026-11-03.md). El compositor (runAutoComposerBar) corre
 * mientras el planificador programa el paso 15, POR DELANTE del reloj del audio, y prepara el compás
 * SIGUIENTE. Todo lo que programaba «ya» con `audioCtx.currentTime` —rampas de fader, ecos, impactos,
 * platos «al downbeat exacto»— sonaba antes de su tiempo fuerte: 0,15-0,45 s con el colchón de hoy, y
 * segundos con el colchón grande que pide el plan. Aquí está esa hora, UNA vez:
 *
 *   RejillaDelCompas.instante(ctx)   el primer tiempo del compás que se compone, mientras se compone;
 *                                    fuera de la composición (un clic del usuario), currentTime.
 *   RejillaDelCompas.dentroDe(ctx, compases, bpm)   ese instante + N compases.
 *
 * La marca la pone run-sequencer-step justo alrededor de runAutoComposerBar (y de la pasada del compás 0) y
 * la quita al volver: solo vale DENTRO de la composición. Nunca devuelve un instante pasado.
 *
 * Y DENTRO DE CADA PASO (2026-11-03, el usuario tras subir el colchón adaptativo: «ha perdido pegada»). Medido en
 * su pestaña: mientras se programa un paso, la mezcla se mueve —retornos de efectos, buses, compresión del máster,
 * el fader melódico de cada nota— casi un paso de cada dos, con «ya». Con 0,9 s de cola eso caía hasta 9
 * semicorcheas antes del golpe al que acompaña. run-sequencer-step marca ahora también la hora de su paso; las
 * marcas se apilan (el paso 15 marca su hora y, dentro, la composición marca el 1 del compás siguiente).
 * En el render offline de la radio también vale: allí currentTime es 0 mientras se compone y la rejilla es
 * el único reloj que avanza (el mismo motivo por el que orbita y pieza-del-drop ya leían el ancla del paso).
 *
 * GESTOS Y LAZOS EN EL MISMO SETTER (2026-11-06). setBusLevel, setReturnLevels y setMasterCompression los llaman
 * dos dueños: el compositor (los ajustes de sección por AjustesDelMotor: un gesto de la canción, con su compás) y
 * los lazos que miden y corrigen (loudness, vigilante de lag, empuje del máster) o el usuario (mute, solo), que
 * van «ya». El 11-03 se anclaron los setters enteros (fb8d54bf2) y hubo que volver atrás (fea9fbef2): un lazo no
 * puede corregir en el futuro. Medido hoy en rock y techno: el 27 % de las automatizaciones programadas mientras
 * se compone caían ~270 ms (hasta 1,1 s) antes de su compás, casi todas gestos de sección por esos setters.
 * Ahora decide QUIÉN llama: `comoGesto(fn)` marca lo que hace fn como gesto del compositor, y el setter programa
 * con `programarObjetivo`/`programarValor` (gesto → hora de la rejilla; lo demás → ya). Si algo «ya» llega a un
 * parámetro con un gesto pendiente, cancela lo pendiente y aplica: el estado ya lleva el valor del gesto, así que
 * no se pierde, solo se adelanta, y un mute nunca lo deshace un gesto que estaba esperando su compás.
 */
(function () {
  'use strict';

  let instanteDelCompas = null;
  const marcasDeFuera = [];

  function marcarComposicion(instante) {
    marcasDeFuera.push(instanteDelCompas);
    instanteDelCompas = Number.isFinite(Number(instante)) ? Number(instante) : null;
  }
  function soltarComposicion() { instanteDelCompas = marcasDeFuera.length ? marcasDeFuera.pop() : null; }

  function instante(ctx) {
    const contexto = ctx || window.audioCtx || (typeof audioCtx !== 'undefined' ? audioCtx : null);
    const ahora = contexto ? Number(contexto.currentTime) || 0 : 0;
    return instanteDelCompas !== null ? Math.max(ahora, instanteDelCompas) : ahora;
  }

  function dentroDe(ctx, compases, bpm) {
    const duracionDelCompas = (60 / Math.max(20, Number(bpm) || Number(window.state?.bpm) || 120)) * 4;
    return instante(ctx) + Math.max(0, Number(compases) || 0) * duracionDelCompas;
  }

  let profundidadDelGesto = 0;
  // El gesto programado de cada parámetro, { hora, valor }: lo «ya» posterior lo cancela.
  const gestoPendiente = new WeakMap();
  const pendienteDe = (param, ctx) => {
    const gesto = gestoPendiente.get(param);
    return gesto && gesto.hora > (Number(ctx.currentTime) || 0) ? gesto : null;
  };

  function comoGesto(efecto) {
    profundidadDelGesto += 1;
    try { return efecto(); } finally { profundidadDelGesto -= 1; }
  }

  /** La hora a la que programar: la de la rejilla si es un gesto del compositor; si no, currentTime. */
  /** La hora a la que programar `valor`, o null si no hay que programar nada (eco de un gesto pendiente). */
  function horaDe(param, ctx, valor) {
    const ahora = Number(ctx.currentTime) || 0;
    // Render offline (radio): currentTime es 0 mientras se compone y no hay «ya» que valga; la rejilla es el único
    // reloj, para gestos y lazos. Cancelar en 0 se llevaría todos los gestos del trozo.
    if (typeof ctx.startRendering === 'function') return instante(ctx);
    if (profundidadDelGesto > 0) {
      const hora = instante(ctx);
      if (hora > ahora) gestoPendiente.set(param, { hora, valor });
      return hora;
    }
    const pendiente = pendienteDe(param, ctx);
    if (pendiente) {
      // EL ECO DE LA INTERFAZ (medido 11-06): AjustesDelMotor avisa a la UI, que mueve su slider y su listener vuelve a
      // llamar al setter con el MISMO valor, ya fuera de la composición. Ese «ya» no es una corrección: no cancela.
      if (Math.abs(Number(valor) - Number(pendiente.valor)) < 1e-6) return null;
      param.cancelScheduledValues(ahora);
      gestoPendiente.delete(param);
    }
    return ahora;
  }

  function programarObjetivo(param, valor, ctx, constanteDeTiempo) {
    if (!param || !ctx) return;
    const hora = horaDe(param, ctx, valor);
    if (hora !== null) param.setTargetAtTime(valor, hora, constanteDeTiempo);
  }

  /** Como `param.value = valor`, pero un gesto cae en su compás. */
  function programarValor(param, valor, ctx) {
    if (!param) return;
    const sinNadaQueEsperar = profundidadDelGesto === 0 && typeof ctx?.startRendering !== 'function' && !(ctx && pendienteDe(param, ctx));
    if (!ctx || sinNadaQueEsperar) { param.value = valor; return; }
    const hora = horaDe(param, ctx, valor);
    if (hora !== null) param.setValueAtTime(valor, hora);
  }

  window.RejillaDelCompas = {
    instante,
    dentroDe,
    marcarComposicion,
    soltarComposicion,
    componiendo: () => instanteDelCompas !== null,
    comoGesto,
    programarObjetivo,
    programarValor,
  };
})();

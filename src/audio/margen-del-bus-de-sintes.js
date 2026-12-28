/**
 * MARGEN DEL BUS DE SINTES — que la suma no llegue saturada al saturador (2026-09-26).
 * ============================================================================
 * Oído del usuario: "en acid la composición parecía increíble pero de repente se ha saturado
 * todo". Medido en vivo con un medidor en cada etapa de la cadena del bus de instrumentos
 * (instrumentBus → saturador → wavefolder → crusher → ring → musicBus):
 *
 *   · Todos los sintes de la canción (pad, las dos 303, el stab) entran SUMADOS en un único
 *     saturador cuya curva (makeDistortionCurve) sale como mucho a 0,345 (−9,2 dBFS) y que
 *     recorta en seco por encima de ±1. En el groove de acid la suma llega con picos de
 *     −10 dBFS: casi limpio. En el build y el clímax, con 0 a +2,4 dBFS: ~10 dB de recorte
 *     sobre TODO a la vez. Ese es el "de repente". Crest del máster 4,0-4,3 dB.
 *   · Quién empuja (silenciando pistas): el pad (el swell tenido de cuatro voces que acid
 *     recibió el 09-24) lleva él solo el bus a ~0 dBFS; el stab (industrial-stab) suma ~3 dB.
 *     Sin los dos, la entrada del build baja a −5/−8 dBFS de pico.
 *   · Y el wavefolder, con `drive = 1 + fold·16`, pliega todo lo que supera 1/drive. El
 *     saturador entrega hasta 0,345, así que con fold por encima de ~0,118 hay pliegue aunque
 *     falten pad y stab (medido con fold 0,19: salida clavada en −0,1 dBFS).
 *
 * Dos remedios, los dos por género y a propósito ESTRECHOS: la cadena del bus es común a
 * todo el catálogo y está calibrada encima, así que aquí no se toca su estructura.
 *   1. En las fases donde se apila todo (build, clímax), el colchón y el stab entran más
 *      bajos EN LA VOZ, antes del bus: el recorte depende de lo que llega, no del fader.
 *   2. Un tope al fold por debajo del umbral de pliegue.
 *
 * Knobs: window.MARGEN_BUS_SINTES = false apaga ambos (A/B).
 *        window.MARGEN_BUS_SINTES_MUL = { pad: 0.5, synth_stab: 0.6 } fija los recortes en vivo.
 */
(function () {
  'use strict';

  // Fases donde se apila todo; en el resto el bus va holgado y no se toca nada.
  const FASES_APILADAS = /^(build|peak|drop|final)$/;

  // Recorte por pista en esas fases. pad ×0,5 (−6 dB): era el que llevaba el bus solo a
  // ~0 dBFS. stab ×0,6 (−4,4 dB): su parte medida, ~3 dB, más un poco de margen.
  const RECORTE_POR_GENERO = {
    acid: { pad: 0.5, synth_stab: 0.6 },
  };

  // Tope de fold: por debajo de 1/0,345 − 1 = 1,90 → fold ≤ 0,118, el saturador ya no alcanza
  // el umbral de pliegue. 0,11 deja un pelo de margen; lo que cambia es que el fold queda
  // como ganancia (hasta ×2,8) en vez de reflejar la onda.
  const TOPE_FOLD_POR_GENERO = {
    acid: 0.11,
  };

  // POR CARA (2026-12-27, fusion:raiz-tribal). Mismo mal que acid, pero de principio a fin: colchón, voz y golpes llegaban
  // juntos al recorte, la música iba 6,7 dB por encima de los tambores —que son los que mandan en la cara— y bajar el
  // colchón a un tercio en el fader no movía ni un decibelio. Aquí el recorte vale en toda la canción.
  const RECORTE_POR_CARA = {
    'fusion:raiz-tribal': { pad: 0.25, lead: 0.5, synth_stab: 0.5 },
  };
  const TOPE_FOLD_POR_CARA = {
    'fusion:raiz-tribal': 0.05,
  };
  function caraActual() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return receta ? `${generoActual()}:${receta.name}` : '';
  }

  function apagado() {
    return window.MARGEN_BUS_SINTES === false;
  }

  function generoActual() {
    return String((window.state || {}).autoComposerGenre || '').toLowerCase();
  }

  /** Multiplicador de velocidad para una voz melódica de `pista` en la fase que suena. */
  function recorteDeVoz(pista) {
    if (apagado()) return 1;
    const recortesDeLaCara = RECORTE_POR_CARA[caraActual()];
    const recortes = recortesDeLaCara || RECORTE_POR_GENERO[generoActual()];
    if (!recortes) return 1;
    const fase = String((window.state || {}).autoComposerMacroPhase || '').toLowerCase();
    if (!recortesDeLaCara && !FASES_APILADAS.test(fase)) return 1;
    const clavePista = String(pista || '').toLowerCase();
    const aMano = window.MARGEN_BUS_SINTES_MUL;
    const valor = (aMano && Number.isFinite(Number(aMano[clavePista])))
      ? Number(aMano[clavePista]) : recortes[clavePista];
    return Number.isFinite(Number(valor)) ? Math.max(0, Math.min(1, Number(valor))) : 1;
  }

  /** Fold efectivo: el pedido, acotado por el tope del género. */
  function foldAcotado(fold) {
    const pedido = Number(fold) || 0;
    if (apagado()) return pedido;
    const tope = TOPE_FOLD_POR_CARA[caraActual()] ?? TOPE_FOLD_POR_GENERO[generoActual()];
    return Number.isFinite(tope) ? Math.min(pedido, tope) : pedido;
  }

  window.MargenDelBusDeSintes = { recorteDeVoz, foldAcotado, RECORTE_POR_GENERO, TOPE_FOLD_POR_GENERO, RECORTE_POR_CARA, TOPE_FOLD_POR_CARA };
})();

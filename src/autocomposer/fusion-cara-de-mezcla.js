/**
 * FUSIÓN: LA MEZCLA TAMBIÉN CAMBIA DE CARA.
 *
 * EL PROBLEMA (2026-08-28, el usuario: "le falta agresividad e intención"). Fusión hereda
 * `_base: 'rock'` y su perfil realza los medios (eqMid +0,9) con reverb y delay generosos
 * y poca compresión. Comparado con los géneros duros del catálogo:
 *
 *      hardtechno  eqMid −1,8 · eqHigh −1,3 · comp 0,50 · delay 0,12 · reverb 0,16
 *      industrial  eqMid −2,0 · eqHigh −1,4 · comp 0,50 · delay 0,08 · reverb 0,30
 *      fusión      eqMid +0,9 · eqHigh +1,2 · comp 0,44 · delay 0,20 · reverb 0,20
 *
 * O sea que fusión estaba mezclada como una banda de rock educada: medios llenos y mucho
 * aire. Eso suena redondo y bonito, que es lo contrario de cañero — y ningún arreglo, por
 * agresivo que se escriba, suena duro a través de esa mezcla. El drive no era el problema
 * (fusión ya tiene 8, más que industrial): era el hueco que los medios no dejan.
 *
 * QUÉ HACE. El género tiene 26 caras que van de digital-hardcore a una andina de 0,78, y
 * mezclarlas igual es el mismo error que darles a todas la misma energía. Las caras DURAS
 * escarban medios, comprimen más y secan el espacio; las CALMAS se quedan exactamente con
 * el perfil de siempre — sin un polo con aire, las duras dejan de pegar por falta de
 * contraste. Los valores se mueven por el control real (`nudgeRangeValueWithInput`), que
 * es la vía que aplica de verdad: escribir `state.masterEqMid` a mano no lo oye nadie.
 *
 * Knob: window.FUSION_CARA_DE_MEZCLA = false.
 */
(function() {
  'use strict';

  // Hacia dónde va cada control cuando la cara es dura. No son los valores de hardtechno
  // al pie de la letra: fusión lleva instrumentos REALES encima (cello, oud, metales) y
  // escarbar los medios hasta −1,8 se los comería. −0,8 abre el hueco sin borrarlos.
  const MEZCLA_DE_CARA_DURA = {
    masterEqMid: -0.8,
    masterEqHigh: 0.4,
    masterComp: 0.52,
    delayMix: 0.10,
    freeverbWet: 0.12,
  };

  // Umbral de "cara dura": el mismo que usa el sorteo ponderado, para que no haya dos
  // definiciones de lo que es duro y se desincronicen.
  const ENERGIA_DE_CARA_DURA = 1.14;

  // EL SWING TAMBIÉN ES DE LA CARA (2026-08-28, "hacerlo más bailable"). Fusión tenía un
  // swing fijo de 0,07 para las 26 caras, y 0,07 es tierra de nadie: techno va a 0,04
  // (recto de club) y house a 0,18 (shuffle de verdad). A 0,07 la rejilla se mueve lo
  // justo para restarle pegada al pulso sin llegar a mecer — ni una cosa ni la otra.
  // Las caras de máquina quieren el pulso RECTO; las de groove (electro-funk, cumbia,
  // French electro) quieren que meza de verdad, que es de donde sale el baile.
  const SWING_POR_CARA = [
    { cara: /hardtek|digitalduro|indusjungle|ebm|bigbeat|psicobeat|raiztribal|rabia/, swing: 0.04 },   // máquina: recto
    { cara: /funk|latina|electrofrances|ragga|indietronica/,             swing: 0.14 },   // groove: que meza
  ];

  function swingDeLaCara(receta) {
    for (const entrada of SWING_POR_CARA) {
      if (entrada.cara.test(String(receta.subgenre || '') + ' ' + String(receta.name || ''))) return entrada.swing;
    }
    return null;   // el resto se queda con el swing del perfil
  }

  function aplicarCaraDeMezclaDeFusion(genreKey) {
    if (window.FUSION_CARA_DE_MEZCLA === false) return 0;
    if (String(genreKey || '').toLowerCase() !== 'fusion') return 0;
    if (typeof window.nudgeRangeValueWithInput !== 'function') return 0;
    if (typeof window.getActiveSongRecipe !== 'function') return 0;

    // NO PELEARSE CON EL LIFT DE SECCIÓN (2026-08-28, el usuario: "los golpes de volumen
    // siguen petando el sonido"). apply-section-lift-release mueve masterEqMid/EqHigh/Comp
    // en los builds y drops, y GUARDA el valor actual como base para volver a él al soltar.
    // Estos son los mismos tres mandos que toca la cara de mezcla: si los dos escriben a la
    // vez, se tiran del control en cada tick y —peor— el lift puede capturar como "base"
    // un valor que esta función estaba moviendo, con lo que al soltar vuelve a un sitio que
    // nunca fue el del género. Dos gobernadores sobre el mismo fader es el patrón que ya ha
    // costado varias sesiones aquí. Mientras el lift está en el aire, esta función calla:
    // sus valores son de carácter de canción, no de sección, y pueden esperar dos compases.
    const modoDeLift = String(window.state?.autoComposerSectionLiftMode || 'idle');
    if (modoDeLift === 'lift' || modoDeLift === 'release') return 0;

    const receta = window.getActiveSongRecipe();
    if (!receta) return 0;
    // La receta trae el género estampado: si la rotación ya cambió, no es nuestra.
    if (receta.genre && String(receta.genre).toLowerCase() !== 'fusion') return 0;

    // El swing va ANTES del filtro por energía: una cara de groove como electro-funk no es
    // dura (1,12) y es justo la que más necesita que la rejilla meza.
    let movidos = 0;
    const swingDeseado = swingDeLaCara(receta);
    if (swingDeseado !== null && window.nudgeRangeValueWithInput('swing', swingDeseado, 0.03)) {
      window.state.swing = swingDeseado;
      movidos += 1;
    }

    const energia = Number(receta.energy) || 1;
    if (energia < ENERGIA_DE_CARA_DURA) return movidos;   // medias y calmas: el perfil manda

    for (const [control, destino] of Object.entries(MEZCLA_DE_CARA_DURA)) {
      // Paso amplio (0.12): esto ocurre en la frontera de canción, donde el cambio de
      // carácter ya se está oyendo — llegar en dos compases, no en veinte.
      // Paso SUAVE (0.04): el destino se alcanza en varios compases en vez de en uno.
      // Con 0.12 el eqMid del máster se movía casi un dB por tick y eso se oye como un
      // escalón, que es justo lo que no queremos al cambiar de canción.
      if (window.nudgeRangeValueWithInput(control, destino, 0.04)) movidos += 1;
    }
    return movidos;
  }

  window.aplicarCaraDeMezclaDeFusion = aplicarCaraDeMezclaDeFusion;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[FusionCaraDeMezcla] cargado');
})();

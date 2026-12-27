/**
 * AUTO-MIGRATED: getArrangementContextForStep (Fase 3)
 */
(function() {
  'use strict';

  function getArrangementContextForStep(stepCounter) {
    if (!state.arrangementEnabled) {
      return {
        plan: null,
        section: { name: "Loop", gain: null },
        sectionIndex: 0,
        currentBar: 0,
        barInSection: 0,
        barsLeftInSection: 1,
        isSectionStart: false,
        isSectionEnd: false,
      };
    }
    const plan = getArrangementPlanForStep();
    // LOS DOS RELOJES DE SECCIÓN, ALINEADOS (2026-08-22).
    //
    // Esta línea era `Math.floor(stepCounter / STEPS) % plan.totalBars`: el plan de arreglo
    // se repetía en un ciclo propio anclado al ARRANQUE DE LA SESIÓN, mientras la fase macro
    // corre sobre el reloj de CANCIÓN (apply-macro-structure: origen en
    // autoComposerSongStartStep, longitud autoComposerEffectiveCycleBars). Dos orígenes y dos
    // longitudes distintas, y como cada canción dura lo suyo, el desfase cambiaba en cada una.
    //
    // Lo que producía, medido en house con eval:arco (128 compases, cruce fase → sección):
    //     fase intro  → Intro 64 %     fase peak   → Drop 52 %
    //     fase groove → Verse 50 %     fase break  → Verse 40 %   ← el break sonando a pleno
    //     fase build  → Verse 67 %
    // O sea que cuando la dramaturgia decía "breakdown", las GANANCIAS que se aplicaban eran
    // las del verso. Por eso el break de house no rompía hiciera lo que hiciera el suelo del
    // kick: las ganancias del Break no llegaban a aplicarse nunca.
    //
    // El alineamiento va por PROGRESO NORMALIZADO, no por número de compás: los dos relojes
    // tienen longitudes distintas (el plan trae sus secciones; el ciclo macro se acorta con
    // las recetas de calma y con short-songs), así que lo que se comparte es el eje 0→1 de la
    // canción. La intro del plan cae en el primer tramo y el break en el suyo, dure lo que dure
    // la canción. No garantiza que cada fase caiga en la sección del mismo nombre —las
    // proporciones de las dos tablas no son idénticas— pero sí que ambas recorran el mismo
    // arco temporal, que es la condición para que la dramaturgia y las ganancias hablen de lo
    // mismo.
    //
    // Se calcula sobre el stepCounter RECIBIDO (no sobre el estado): esta función se consulta
    // con pasos FUTUROS para el render-ahead, y resolverla contra "el compás actual" habría
    // devuelto siempre la sección de ahora y roto el pre-render.
    let currentBar;
    const inicioDeCancion = Math.floor(Math.max(0, Number(state.autoComposerSongStartStep) || 0) / STEPS);
    const compasesDelCiclo = Number(state.autoComposerEffectiveCycleBars);
    // EL COMPÁS DEL CABEZAL NO ES EL DE LA CANCIÓN (2026-11-01). stepCounter llega en el reloj de
    // REPRODUCCIÓN, que da la vuelta con la ventana del arreglo (run-bar-maintenance), y el inicio de
    // canción se escribe en el TRANSPORTE ABSOLUTO, que nunca vuelve. Restarlos tal cual valía hasta la
    // primera vuelta; después, Intro y Verso se repetían a cada vuelta con la fase en Drop: las ganancias
    // de sección, el automix e isSectionEnd dejaban de seguir a la canción, para siempre. En headless de
    // 96 compases los relojes coinciden y no se ve. La normalización respeta el paso RECIBIDO (solo toma
    // del estado el desfase entre relojes), así que el render-ahead sigue consultando el futuro.
    const compasDelCabezal = Math.floor(stepCounter / STEPS);
    // Solo con el autocompositor en marcha: sin él no hay canción que seguir, y un ciclo que quedara de
    // la sesión anterior no debe llevarse la sección lejos de un loop o un seek del usuario.
    const compasAbsoluto = state.autoComposerEnabled && typeof window.normalizarCompasAlRelojMusical === 'function'
      ? window.normalizarCompasAlRelojMusical(compasDelCabezal) : compasDelCabezal;
    const relojUnificado = Number.isFinite(compasesDelCiclo) && compasesDelCiclo > 0
      && compasAbsoluto >= inicioDeCancion;
    if (relojUnificado && plan.__porSecciones && plan.totalBars === compasesDelCiclo) {
      // FORMA POR SECCIONES (2026-09-11): el plan YA es la canción, compás a compás y con las fases
      // derivadas de él — sin reparto proporcional ni boda por nombre. Mismo desplazamiento que la fase.
      const desplazamiento = Math.max(0, Math.round(Number(state.autoComposerDesplazamientoDeCancion) || 0));
      currentBar = (compasAbsoluto - inicioDeCancion + desplazamiento) % compasesDelCiclo;
    } else if (relojUnificado) {
      const compasEnLaCancion = (compasAbsoluto - inicioDeCancion) % compasesDelCiclo;
      const progreso = compasEnLaCancion / compasesDelCiclo;
      currentBar = Math.min(plan.totalBars - 1, Math.floor(progreso * plan.totalBars));
      // SEGUNDA VUELTA: compartir el eje no basta cuando las dos tablas no reparten igual.
      // Medido en house tras alinear el eje, la fase "break" caía sobre el segundo DROP
      // (60 %) — mejor que el Verse de antes, pero el break seguía sonando a pleno, porque
      // su plan dedica 32 de 64 compases a los dos Drop y solo 8 al Break. Trance, cuyas
      // proporciones sí se parecen, ya alineaba solo (fase break → sección Break 60 %).
      // Así que cuando el plan TIENE una sección con el nombre de la fase que está sonando,
      // se usa esa: la dramaturgia manda sobre la rejilla. Si la fase no tiene equivalente
      // (un "groove" en un plan sin Verse), se queda el reparto proporcional de arriba.
      // Se elige la ocurrencia más cercana al punto proporcional, para no saltar siempre al
      // primer Drop de la canción cuando el plan repite secciones.
      const NOMBRES_POR_FASE = {
          intro: /^intro/i,
          groove: /^(verse|groove|main)/i,
          build: /^(build|pre)/i,
          peak: /^(drop|chorus|peak)/i,
          // 'bridge' entra aquí porque en los planes de BANDA no hay Break: el puente es su
          // sección de respiro, y sin esto la fase break caía en Chorus (medido en rock,
          // nivelPerc 3,54 = exactamente lo mismo que el peak: ningún respiro).
          break: /^(break|down|bridge)/i,
          final: /^(final|last|chorus)/i,
          outro: /^(outro|end)/i,
        };
        const patron = NOMBRES_POR_FASE[String(state.autoComposerMacroPhase || '').toLowerCase()];
        if (patron) {
          let mejorIndice = -1;
          let mejorDistancia = Infinity;
          for (let i = 0; i < plan.sections.length; i += 1) {
            if (!patron.test(String(plan.sections[i]?.name || ''))) continue;
            const distancia = Math.abs((plan.offsets[i] || 0) - currentBar);
            if (distancia < mejorDistancia) { mejorDistancia = distancia; mejorIndice = i; }
          }
          if (mejorIndice >= 0) {
            // Conservar el AVANCE dentro de la sección elegida (barInSection sigue creciendo),
            // para que quien mire isSectionStart/isSectionEnd no vea la sección congelada.
            const inicio = plan.offsets[mejorIndice] || 0;
            const largo = Math.max(1, Number(plan.sections[mejorIndice]?.bars) || 1);
            const avance = (compasAbsoluto - inicioDeCancion) % largo;
            currentBar = inicio + Math.min(largo - 1, avance);
          }
        }
    } else {
      // Sin reloj de canción (arreglo manual, primer compás) manda el cabezal: un seek o un loop del
      // usuario apuntan a un sitio de la línea de tiempo, no a un momento de la canción.
      currentBar = compasDelCabezal % plan.totalBars;
    }
    let sectionIndex = 0;
    for (let i = plan.sections.length - 1; i >= 0; i -= 1) {
      if (currentBar >= plan.offsets[i]) {
        sectionIndex = i;
        break;
      }
    }
    const section = plan.sections[sectionIndex] || plan.sections[0] || { name: "Loop", gain: null, bars: 1 };
    const sectionStartBar = plan.offsets[sectionIndex] || 0;
    const barsInSection = Math.max(1, Number(section.bars) || 1);
    const barInSection = Math.max(0, currentBar - sectionStartBar);
    const barsLeftInSection = Math.max(1, barsInSection - barInSection);
    return {
      plan,
      section,
      sectionIndex,
      currentBar,
      barInSection,
      barsLeftInSection,
      isSectionStart: barInSection === 0,
      isSectionEnd: barsLeftInSection <= 1,
    };
  }

  window.getArrangementContextForStep = getArrangementContextForStep;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getArrangementContextForStep cargado');
})();

/**
 * PLAN TONAL DE CANCIÓN — la modulación como EVENTO, no como deriva.
 * ============================================================================
 * Auditoría 2026-08-22 (mirada de compositor): ninguna canción cambiaba de tonalidad con
 * intención. Había CUATRO máquinas y ninguna lo hacía:
 *   · key-modulation.js escribe en HarmonyEngine, que el compositor no lee (inerte).
 *   · evolvePhraseRoot y la vía de novedad mueven la tónica ±2/±5/±7 en no-banda cada ≥16
 *     compases: DERIVA — en cualquier compás, sin preparar y sin volver nunca a casa.
 *   · song-form-section-offset solo actúa en 9 formas concretas y en banda se congela.
 *   · macro-harmony-root mueve phraseRoot por FASE con [0,5,7,0]: eso es una progresión
 *     lenta (un grado cada 4 compases), no una tonalidad. La casa es macroBaseRoot, y
 *     nadie la tocaba dentro de la canción.
 *
 * Esto es lo que hace un compositor: la canción tiene UNA tónica de casa; en UNA sección
 * concreta (el puente, el break, el último estribillo) se va a una tonalidad emparentada,
 * y VUELVE. La vuelta es lo que hace que el estribillo suene "a casa" — sin viaje no hay
 * regreso. El plan se decide por canción, determinista por el contador de canción (dos
 * corridas del mismo tema modulan igual: verificable en headless).
 *
 * Tres formas de viaje, por familia:
 *   · EXCURSIÓN con vuelta (puente/break): a la subdominante (+5), a la dominante (+7) o al
 *     relativo (±3 según el modo). Banda, pop, jazz/soul/bossa, clásica/orquestal/cine.
 *   · SUBIDA FINAL sin vuelta (+1/+2 en el último tramo): el "truck driver's modulation"
 *
 * LA SUBIDA SE OLVIDA ENTRE CANCIONES (2026-09-09). `yaSubio` es estado de módulo y
 * `reiniciarPlanTonal()` está exportado… pero NO LO LLAMABA NADIE (verificado con grep en todo
 * src/). En cuanto una canción hacía su subida final, la bandera se quedaba puesta y
 * `casaTonalActual` devolvía la raíz de DESTINO desde el compás 0 de TODAS las siguientes: el
 * género vivía permanentemente por encima de su propia casa y la subida dejaba de ser un gesto
 * final. Medido con `npm run audita ska`: 34,3 % de notas fuera de escala con las TRES pistas
 * (skank, órgano y bajo) al 100 % de notas desalineadas de la raíz que dice el arreglo —los
 * clips en una tónica y la armonía en otra— y la ficha marcando la subida ya aplicada en el
 * compás 16, en plena INTRO. Antes de esa corrida ska medía 2,5 % fuera. Ahora el olvido lo
 * hace `planDeLaCancion` al ver otra canción, sin depender de que nadie llame a nada.
 *     del pop y el uplifting del trance. Cliché porque funciona.
 *   · NADA: la música MODAL no modula en este sentido (árabe, india, flamenco, celta,
 *     balcánica, medieval — el maqam tiene su propia idea de modulación y no es esta), la
 *     electrónica de club vive de la tónica fija (techno/house/minimal), y lo atmosférico
 *     no tiene secciones que lo pidan.
 *
 * RESPETA EL POOL DEL GÉNERO: cada perfil tiene 5 raíces permitidas (registro del bajo y
 * carácter). El destino se elige SOLO entre las relaciones cuyo nombre de nota está en el
 * pool — si no, el snap de pickClosestRootFromPool convertiría una ida a Fa en una ida a
 * Mi, que no es modular sino equivocarse. Sin destino válido → esta canción no modula.
 *
 * Mientras hay plan, las dos vías de DERIVA se apagan para esa canción: la casa tiene que
 * ser estable para que el viaje se note. Sin plan (familias que no modulan, o sin destino
 * válido) todo queda exactamente como estaba.
 *
 * Knobs: window.TONAL_PLAN = false (todo fuera) · window.TONAL_PLAN_PROB (0..1, escala las
 *        probabilidades por familia; 1 = las de la tabla).
 */
(function () {
  'use strict';

  const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  // Familias y sus probabilidades de VIAJE. Se escriben por género canónico; lo que no
  // aparece, no modula (ver cabecera: modal, club, atmosférico).
  const FAMILIAS = {
    // Canción con estribillo: el puente se va y vuelve, o el último estribillo sube.
    cancion: { generos: /^(rock|hardrock|punk|metal|grunge|funkrock|pop|acustico|synthwave|reggae|ska|soul|funk|blues|afrobeats|country)$/, prob: 0.55, viajes: ['excursion', 'excursion', 'subida'] },
    // Armonía rica: el puente al IV o al relativo es la norma; la subida final no es suya.
    jazz: { generos: /^(jazz|bossanova|gypsyswing|latin|salsa|chillout|lofi)$/, prob: 0.5, viajes: ['excursion'] },
    // Orquesta: la excursión al V o al relativo en el desarrollo.
    orquesta: { generos: /^(classical|orchestral|cinematic)$/, prob: 0.45, viajes: ['excursion'] },
    // Electrónica melódica: la subida del último drop es EL gesto uplifting.
    euforia: { generos: /^(trance|edm|psytrance|goa)$/, prob: 0.35, viajes: ['subida', 'excursion'] },
    // Fusión (2026-09-03, 'falta dramaturgia'): no estaba en ninguna familia → nunca
    // viajaba. La subida del último drop es su gesto (bases de synthwave/rave/industrial).
    fusion: { generos: /^fusion$/, prob: 0.4, viajes: ['subida'] },
    // Bass/urbano: un break en el relativo, poco y con vuelta.
    bajo: { generos: /^(drumandbass|dubstep|breakbeat|jungle|hiphop|trap|drill|reggaeton|raggamuffin)$/, prob: 0.2, viajes: ['excursion'] },
  };

  // Relaciones candidatas por viaje, en orden de preferencia. El orden se ROTA con el
  // contador de canción para que no sea siempre la subdominante.
  const RELACIONES_EXCURSION = [5, 7, 'relativo'];
  const RELACIONES_SUBIDA = [2, 1];

  // Dónde ocurre el viaje: se casa contra la sección del arreglo (o la fase macro, sin
  // arreglo) en minúsculas. Puente y break son los de la canción; 'solo' es el del jazz
  // (Intro-Theme-Solo-Solo-Theme-Outro: los solos en otra tonalidad y el tema vuelve a
  // casa — medido 2026-08-22: sin él, jazz tenía plan y nunca viajaba); 'variation' es el
  // de la forma tema-con-variaciones (la variación en el relativo menor es de manual).
  const DESTINO_EXCURSION = /(bridge|break|solo|variation)/;
  const DESTINO_SUBIDA = /(final|outro)/;

  function hash(seed, salt) {
    let x = ((seed | 0) * 2654435761 + (salt | 0) * 40503) >>> 0;
    x ^= x >>> 13; x = (x * 1274126177) >>> 0; x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }

  function esModoMenor() {
    const escala = String(window.state?.autoComposerSongScale || window.state?.autoComposerScale || '').toLowerCase();
    return /(minor|aeolian|dorian|phrygian|hungarian|arabic|locrian)/.test(escala);
  }

  // GOA NO VIAJA (2026-10-20, contra una psy grabada por el usuario). El rodante psy es un pedal
  // sobre la tónica durante TODO el tema: el viaje es de timbre y de filtro, no de tonalidad. Con goa
  // en «euforia», el break se iba al relativo o a la subdominante y volvía (medido: 2 de 3 canciones),
  // y el bajo en pedal la seguía —la nota de casa partida en dos—. Las otras dos vías que mueven la
  // tónica de goa leen el mismo knob: la deriva de evolvePhraseRoot (variation-system.js) y la
  // modulación por sección (key-modulation.js). Knob: window.GOA_TONICA_FIJA = false (como antes).
  const TONICA_FIJA = /^goa$/;

  function familiaDe(genero) {
    if (TONICA_FIJA.test(genero) && window.GOA_TONICA_FIJA !== false) return null;
    for (const clave of Object.keys(FAMILIAS)) {
      if (FAMILIAS[clave].generos.test(genero)) return FAMILIAS[clave];
    }
    return null;
  }

  // LA CASA QUIETA (2026-12-26, juez de caras: los bordones de ambient, new age, ingravidez y palimpsesto). «Lo atmosférico no
  // modula», dice la cabecera, pero sin plan mandaban las vías de deriva y en el compás 16 el bordón entero se iba un tono o una
  // quinta y ya no volvía. La cara cuya carta pide centro fijo lo declara (`casaQuieta`) y su plan es quedarse: con plan, las
  // derivas (evolvePhraseRoot, la novedad de la capa de instrumento, key-modulation) callan solas.
  const planQuieto = (casa) => ({ viaje: 'quieto', semitonos: 0, raizDestino: casa, casa, donde: /^$/, vuelve: true, etiqueta: `${NOTAS[((casa % 12) + 12) % 12]} (casa quieta)` });

  // Raíz del pool con la MISMA clase de nota que el destino (la octava la pone el pool).
  function raizDelPoolConClase(destino, pool) {
    const clase = ((Math.round(destino) % 12) + 12) % 12;
    const candidatas = pool.filter((r) => ((Math.round(r) % 12) + 12) % 12 === clase);
    if (!candidatas.length) return null;
    return candidatas.reduce((mejor, r) => (Math.abs(r - destino) < Math.abs(mejor - destino) ? r : mejor), candidatas[0]);
  }

  let planCache = null;   // { clave, plan }
  let yaSubio = false;    // una subida sin vuelta se queda arriba hasta que cambia la canción
  let cancionDeLaSubida = null;   // con QUÉ canción se activó yaSubio (ver planDeLaCancion)

  function planDeLaCancion() {
    if (window.TONAL_PLAN === false) return null;
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const contador = Number(st.autoComposerSongCounter) || 0;
    // La subida se OLVIDA al cambiar de canción o de género (ver cabecera: yaSubio se
    // quedaba puesto para siempre y todas las canciones siguientes nacían transpuestas).
    const cancionAhora = genero + '#' + contador;
    if (cancionDeLaSubida !== cancionAhora) { yaSubio = false; cancionDeLaSubida = cancionAhora; }
    // LA CASA ES LA DE ESTA CANCIÓN (2026-09-24, oído en country: «a las composiciones les
    // falta»). macroBaseRoot solo se sincroniza con la canción nueva en
    // getAutoComposerMacroHarmonyRoot, y la BANDA no pasa por ahí: se quedaba en el 48 de
    // app-state (Do) o en la tónica de la primera canción de la sesión. El plan la tomaba por
    // casa y, en la primera frontera de sección, run-bar pisaba la tónica que el reroll acababa
    // de elegir. Espiado en country: el reroll pone Mi (40) y en el compás 7 la canción salta a
    // Do (48); en tres canciones de tres tonalidades, las tres acababan en Do en el compás 7.
    // Si la casa guardada es de otra canción, la casa es la tónica que el reroll eligió para
    // ESTA, y queda fijada (con su contador) para que el propio viaje del plan no la mueva.
    if (st.autoComposerMacroBaseSongCounter !== contador) {
      const tonicaDelReroll = Math.round(Number(st.autoComposerPhraseRoot));
      if (Number.isFinite(tonicaDelReroll)) {
        st.autoComposerMacroBaseRoot = tonicaDelReroll;
        st.autoComposerMacroBaseSongCounter = contador;
      }
    }
    const casa = Number(st.autoComposerMacroBaseRoot);
    if (!Number.isFinite(casa)) return null;   // aún no hay tónica: el plan espera a la casa
    const planCancion = (window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function') ? window.PlanDeCancion.actual() : null;
    const segundoPico = (planCancion && Number.isFinite(planCancion.segundoPicoEnBar)) ? planCancion.segundoPicoEnBar : null;
    const subidaManual = planCancion ? planCancion.subidaManual : undefined;
    const casaQuieta = (st.autoComposerSongRecipe || {}).casaQuieta === true;
    const clave = `${genero}#${contador}#${casa}#${segundoPico}#${JSON.stringify(subidaManual === undefined ? null : subidaManual)}#${casaQuieta}`;
    if (planCache && planCache.clave === clave) return planCache.plan;

    let plan = null;
    // MODO AUTOR: si el plan manual dice subida (o dice que no), manda sobre familia y azar.
    if (subidaManual === false) { planCache = { clave, plan: null }; yaSubio = false; return null; }
    if (subidaManual && Number.isFinite(subidaManual.desdeBar)) {
      const semitonos = subidaManual.semitonos === 1 ? 1 : 2;
      plan = { viaje: 'subida', semitonos, raizDestino: casa + semitonos, casa, donde: DESTINO_SUBIDA, vuelve: false, desdeBar: subidaManual.desdeBar,
        etiqueta: `${NOTAS[((casa % 12) + 12) % 12]} → ${NOTAS[(((casa + semitonos) % 12) + 12) % 12]} (subida del autor, +${semitonos})` };
      planCache = { clave, plan }; yaSubio = false; return plan;
    }
    if (casaQuieta) { planCache = { clave, plan: planQuieto(casa) }; yaSubio = false; return planCache.plan; }
    const familia = familiaDe(genero);
    // LA SUBIDA DEL SEGUNDO PICO (2026-09-08, director): si el plan de canción tiene un segundo
    // pico, la canción puede subir de tono JUSTO ahí (+2 o +1, sin vuelta) en vez de esperar a que
    // una sección se llame 'final'. Familias de canción y euforia, más la de house (que en la
    // forma de dos drops es donde la subida se oye como evento). Los hipnóticos, modales y
    // atmosféricos siguen fuera. Knob: window.MODULACION_SEGUNDO_PICO = false · prob 0,6.
    const familiaSube = familia && familia.viajes.includes('subida');
    const houseConDosDrops = /^(house|deephouse|techhouse|edm|trance)$/.test(genero);
    // LA CARTA DE LA CANCIÓN (2026-10-15): donde el plan reparte la idea del cuerpo, la subida es SU idea o no
    // es (ni el 60 % de siempre ni nada). Sin carta, como antes.
    const ideaDelCuerpo = planCancion ? planCancion.ideaDelCuerpo : null;
    const subePorLaCarta = ideaDelCuerpo ? ideaDelCuerpo === 'viaje' : hash(contador, 61) < 0.6;
    if (segundoPico !== null && window.MODULACION_SEGUNDO_PICO !== false && (familiaSube || houseConDosDrops)
        && subePorLaCarta) {   // sal 61, no 41 (2026-09-17): con 41 era la MISMA tirada que la
                                          // cadencia engañosa (transgresion.js) — canciones con los dos gestos
                                          // y canciones sin ninguno, en vez de sorpresas repartidas
      // La subida NO pasa por el pool de tónicas de casa del género: un tono arriba es un tono
      // arriba (el pool sirve para elegir casa, no para vetar el lift; con él house casa 45 no
      // subía nunca). Solo se pliega al registro de la casa.
      const rotSP = Math.floor(hash(contador, 43) * RELACIONES_SUBIDA.length);
      {
        const semitonos = RELACIONES_SUBIDA[rotSP % RELACIONES_SUBIDA.length];
        const raiz = casa + semitonos;
        plan = {
          viaje: 'subida', semitonos, raizDestino: raiz, casa, donde: DESTINO_SUBIDA, vuelve: false,
          desdeBar: segundoPico,
          etiqueta: `${NOTAS[((casa % 12) + 12) % 12]} → ${NOTAS[((raiz % 12) + 12) % 12]} (subida en el 2.º pico, +${semitonos})`,
        };
      }
      if (plan) { planCache = { clave, plan }; yaSubio = false; return plan; }
    }
    const prob = familia ? familia.prob * Math.max(0, Math.min(1, Number(window.TONAL_PLAN_PROB ?? 1))) : 0;
    // LA CARTA (I6, 2026-10-15): la excursión también es la idea `viaje` o no es (antes solo la subida del 2.º pico).
    const excursionPorLaCarta = ideaDelCuerpo ? ideaDelCuerpo === 'viaje' : hash(contador, 11) < prob;
    if (familia && excursionPorLaCarta) {
      const viaje = familia.viajes[Math.floor(hash(contador, 23) * familia.viajes.length)];
      const perfil = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
      const pool = Array.isArray(perfil?.roots) && perfil.roots.length ? perfil.roots.map(Number) : [casa];
      const relaciones = viaje === 'subida' ? RELACIONES_SUBIDA : RELACIONES_EXCURSION;
      const rotacion = Math.floor(hash(contador, 37) * relaciones.length);
      for (let i = 0; i < relaciones.length && !plan; i += 1) {
        const relacion = relaciones[(i + rotacion) % relaciones.length];
        const semitonos = relacion === 'relativo' ? (esModoMenor() ? 3 : -3) : relacion;
        const raiz = raizDelPoolConClase(casa + semitonos, pool);
        if (raiz === null) continue;
        plan = {
          viaje,
          semitonos,
          raizDestino: raiz,
          casa,
          donde: viaje === 'subida' ? DESTINO_SUBIDA : DESTINO_EXCURSION,
          vuelve: viaje !== 'subida',
          etiqueta: `${NOTAS[((casa % 12) + 12) % 12]} → ${NOTAS[((raiz % 12) + 12) % 12]} (${viaje}, ${semitonos > 0 ? '+' : ''}${semitonos})`,
        };
      }
    }
    planCache = { clave, plan };
    yaSubio = false;   // canción nueva (o casa nueva): la subida anterior no se hereda
    return plan;
  }

  // ¿En qué tónica de casa debe estar la canción AHORA? Devuelve la raíz (del pool) o null
  // si no hay plan. `enViaje` recuerda si ya se fue, para que una subida sin vuelta se
  // quede arriba aunque la fase cambie después.
  function casaTonalActual(fase, seccion) {
    // ENSAMBLE (05-10, src/mando/mando-companero.js): con otro Ravero máster en la sala, manda el suyo. Sin él, AlineacionExterna no existe.
    const casaExterna = window.AlineacionExterna?.casaTonal?.();
    if (Number.isFinite(casaExterna)) return casaExterna;
    const plan = planDeLaCancion();
    if (!plan) return null;
    // DOS RELOJES: en banda (y con forma forzada) la verdad es la SECCIÓN del arreglo
    // (Verse/Chorus/Bridge/Outro); la fase macro corre por su cuenta y puede decir "build"
    // mientras suena el Outro. Medido 2026-08-22: casando contra las dos a la vez, la
    // subida final entraba en el estribillo. Sin arreglo (sección "loop"), manda la fase.
    const seccionReal = String(seccion || '').toLowerCase();
    const donde = (seccionReal && seccionReal !== 'loop') ? seccionReal : String(fase || '').toLowerCase();
    let enDestino = plan.donde.test(donde);
    // Subida planificada en un compás concreto: manda el compás, no el nombre de la sección.
    if (Number.isFinite(plan.desdeBar)) {
      const STEPS = Number(window.STEPS) || 16;
      const ahora = Math.floor(Math.max(0, Number((window.state || {}).playbackStepCounter) || 0) / STEPS);
      enDestino = ahora >= plan.desdeBar;
    }
    if (!plan.vuelve) {
      if (enDestino) yaSubio = true;
      return yaSubio ? plan.raizDestino : plan.casa;
    }
    return enDestino ? plan.raizDestino : plan.casa;
  }

  // Para las vías de deriva: con plan, la casa no se mueve sola.
  function planTonalActivo() { return planDeLaCancion() !== null; }

  // Canción nueva: olvidar la subida (el contador cambia la clave del cache, pero yaSubio
  // es estado propio).
  // Reinicio explícito (por si alguna ruta quiere forzarlo). El olvido normal entre canciones
  // ya no depende de que alguien llame aquí: lo hace planDeLaCancion al ver otra canción.
  function reiniciarPlanTonal() { planCache = null; yaSubio = false; cancionDeLaSubida = null; }

  window.planTonalDeLaCancion = planDeLaCancion;
  /** ¿Puede este género viajar de tonalidad? (lo pregunta la carta de la canción antes de repartir `viaje`). */
  window.planTonalPuedeViajar = (genero, haySegundoPico) => {
    const generoNormalizado = String(genero || '').toLowerCase();
    const familia = familiaDe(generoNormalizado);
    if (familia) return true;
    return Boolean(haySegundoPico) && window.MODULACION_SEGUNDO_PICO !== false && /^(house|deephouse|techhouse|edm|trance)$/.test(generoNormalizado);
  };
  window.casaTonalActual = casaTonalActual;
  window.planTonalActivo = planTonalActivo;
  window.reiniciarPlanTonal = reiniciarPlanTonal;
})();

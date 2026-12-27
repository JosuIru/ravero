/**
 * DIRECTOR EMOCIONAL (v2 del motor de tema, D6 de docs/historico/planes-cumplidos/DISENO-MOTOR-TEMA.md).
 *
 * Una CURVA EMOCIONAL explícita y consultable por compás:
 *   tension  — cuánto empuja la música (0 reposo → 1 clímax)
 *   densidad — cuánto material debería sonar (guía, no mandato)
 *   memoria  — cuánto pesa lo ya oído (tema/recuerdos vs material nuevo)
 *
 * v2 fase 1 = director de LECTURA: deriva la curva del perfil de fases macro
 * que YA gobierna la canción (getAutoComposerMacroPhaseProfile) y la publica
 * en window.EmotionDirector.atBar(bar). NO duplica palancas: INTENTIONAL_REST,
 * SECTION_FILLS, densityBudget y SONG_SHAPE siguen siendo dueños de sus actos
 * (la regresión organizativa contra la que avisa el diseño). Las capas que
 * quieran respirar CON la canción consultan aquí en vez de re-derivar fases.
 *
 * Anticipación: dentro de cada fase, la curva rampa hacia el ancla de la fase
 * SIGUIENTE a partir del 70% del tramo — la música se mueve antes del cambio
 * (el mismo gesto que los fills de lead-in), no a golpes de escalón.
 *
 * Primer consumidor audible: el motor de tema (song-theme.js) modula la
 * velocity de sus apariciones con la tensión (flag EMOTION_DIRECTOR).
 * Determinista: mismo compás + mismo perfil → misma curva (verificable).
 */
(function () {
  'use strict';

  // Anclas por fase macro — el "guion" emocional del arco.
  const ANCLAS_POR_FASE = {
    intro: { tension: 0.25, densidad: 0.35, memoria: 0.2 },
    groove: { tension: 0.45, densidad: 0.6, memoria: 0.4 },
    build: { tension: 0.72, densidad: 0.78, memoria: 0.6 },
    peak: { tension: 1, densidad: 0.95, memoria: 1 },
    break: { tension: 0.3, densidad: 0.25, memoria: 0.7 },
    final: { tension: 0.85, densidad: 0.85, memoria: 0.9 },
    outro: { tension: 0.2, densidad: 0.3, memoria: 0.85 },
  };
  const RAMPA_DESDE = 0.7; // % de la fase donde empieza la anticipación

  // ── LA FORMA DEL ARCO, NO SOLO SU ALTURA (2026-09-05) ────────────────────────────
  // Los perfiles de emoción de más abajo ESCALAN las anclas —un lamento es el mismo arco
  // más bajo— pero la FORMA era una sola en todas las canciones del sistema: sube al peak,
  // cae en el break, remata y se va. Con eso, dos canciones distintas cuentan la misma
  // historia con otro decorado, y es una de las razones de que el conjunto suene igual a
  // sí mismo por muchos géneros que rote.
  //
  // Aquí hay tres formas más, cada una con su dramaturgia:
  //   desgaste     — arranca arriba y se vacía. La canción que ya venía puesta y se apaga.
  //   dos-cumbres  — el peak no es la cima: el FINAL lo es. El segundo estribillo manda.
  //   sin-resolver — el clímax no estalla y el outro no baja del todo: queda abierto.
  // El arco es del ARREGLO, no del sentimiento: se combina con el perfil de emoción, que
  // sigue escalando por encima (un lamento en arco de desgaste es un lamento que se apaga).
  //
  // Los de club NO entran: en techno/house/trance/EDM el build→drop es el contrato con el
  // que baila la gente, y un peak que no estalla ahí no es una variante, es un defecto. Es
  // el mismo criterio con el que el ritardando final y el tempo que respira los excluyen.
  const ARCOS = {
    clasico: null,   // usa ANCLAS_POR_FASE tal cual
    desgaste: {
      intro: { tension: 0.55, densidad: 0.62, memoria: 0.25 },
      groove: { tension: 0.68, densidad: 0.75, memoria: 0.45 },
      build: { tension: 0.6, densidad: 0.62, memoria: 0.65 },
      peak: { tension: 0.72, densidad: 0.7, memoria: 0.85 },
      break: { tension: 0.22, densidad: 0.2, memoria: 0.8 },
      final: { tension: 0.5, densidad: 0.5, memoria: 1 },
      outro: { tension: 0.14, densidad: 0.2, memoria: 0.95 },
    },
    'dos-cumbres': {
      intro: { tension: 0.22, densidad: 0.3, memoria: 0.2 },
      groove: { tension: 0.45, densidad: 0.58, memoria: 0.4 },
      build: { tension: 0.7, densidad: 0.75, memoria: 0.55 },
      peak: { tension: 0.82, densidad: 0.85, memoria: 0.9 },
      break: { tension: 0.18, densidad: 0.18, memoria: 0.75 },
      final: { tension: 1, densidad: 1, memoria: 1 },
      outro: { tension: 0.24, densidad: 0.3, memoria: 0.9 },
    },
    'sin-resolver': {
      intro: { tension: 0.3, densidad: 0.35, memoria: 0.2 },
      groove: { tension: 0.5, densidad: 0.6, memoria: 0.4 },
      build: { tension: 0.78, densidad: 0.8, memoria: 0.6 },
      peak: { tension: 0.8, densidad: 0.88, memoria: 0.95 },
      break: { tension: 0.42, densidad: 0.3, memoria: 0.7 },
      final: { tension: 0.76, densidad: 0.8, memoria: 0.9 },
      outro: { tension: 0.5, densidad: 0.45, memoria: 0.85 },
    },
  };
  // El drop es el contrato: aquí solo el arco clásico.
  const GENEROS_SOLO_ARCO_CLASICO = new Set([
    'techno', 'hardtechno', 'minimal', 'house', 'deephouse', 'techhouse', 'trance', 'psytrance',
    'goa', 'acid', 'edm', 'drumandbass', 'dubstep', 'breakbeat', 'gabber', 'hardcore', 'industrial',
    'dark', 'jungle', 'reggaeton', 'trap', 'drill',
  ]);
  const REPARTO = ['clasico', 'clasico', 'dos-cumbres', 'desgaste', 'clasico', 'sin-resolver'];

  let arcoCacheClave = null;
  let arcoCacheNombre = 'clasico';

  /**
   * Qué arco le toca a la canción que suena. Determinista por número de canción (el mismo
   * material da el mismo arco → verificable en headless) y cacheado, porque atBar() se llama
   * por compás desde cinco consumidores.
   */
  function arcoActivo() {
    // Forzado para A/B: en una corrida headless la canción es siempre la nº 0, así que el
    // sorteo no se puede observar desde fuera. Con esto el eval compara arcos sin depender
    // de que le toque —el A/B lo paga la máquina, no el oído.
    //   node scripts/eval/dramaturgy-audit.js --flags=ARCO_FORZADO:dos-cumbres --genres=celtic
    if (typeof window.ARCO_FORZADO === 'string' && ARCOS[window.ARCO_FORZADO] !== undefined) {
      return window.ARCO_FORZADO;
    }
    if (window.EmotionDirector && window.EmotionDirector.ARCOS_VARIADOS === false) return 'clasico';
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (GENEROS_SOLO_ARCO_CLASICO.has(genero)) return 'clasico';
    const cancion = Math.abs(Number(window.state?.autoComposerSongCounter) || 0);
    const clave = genero + '#' + cancion;
    if (clave === arcoCacheClave) return arcoCacheNombre;
    arcoCacheClave = clave;
    arcoCacheNombre = REPARTO[(cancion * 7 + genero.length * 3) % REPARTO.length];
    return arcoCacheNombre;
  }

  function anclasDeLaCancion() {
    return ARCOS[arcoActivo()] || ANCLAS_POR_FASE;
  }

  // DIRECCIÓN EMOCIONAL POR RECETA (v2 fase 2, foco "cada canción con
  // intención"): la receta declara su emoción (`emocion: 'lamento'|...`, o se
  // infiere de `calma: true`) y el perfil ESCALA las anclas de fase — un
  // lamento no debe tener el mismo clímax que un reel: su peak es contenido,
  // su memoria pesa más (se canta el duelo, no se estalla). Multiplicadores
  // sobre las anclas, con clamp 0-1; 'danza' = neutro.
  const PERFILES_EMOCION = {
    danza: { tension: 1, densidad: 1, memoria: 1 },
    lamento: { tension: 0.55, densidad: 0.6, memoria: 1.3 },
    aire: { tension: 0.65, densidad: 0.65, memoria: 1.15 },
    himno: { tension: 1.08, densidad: 1, memoria: 1.2 },
    hipnotico: { tension: 0.85, densidad: 1.05, memoria: 1.1 },
    // LAS TRES QUE FALTABAN (2026-07-29). `asombro`, `serenidad` y `nostalgia` se usaban
    // en recetas REALES —las cuatro fases de sueño (ligero/profundo/REM/hipnagogia) y
    // varias del reroll— y no estaban aquí. La búsqueda es `PERFILES_EMOCION[clave] || null`,
    // así que devolvía null: esas canciones se quedaban SIN dirección emocional entera, no
    // con una aproximada. Sueño llevaba así desde que se le dieron las fases.
    // Valores en la misma escala que los de arriba:
    serenidad: { tension: 0.5, densidad: 0.55, memoria: 1.1 },   // más quieta que `aire`
    nostalgia: { tension: 0.6, densidad: 0.65, memoria: 1.35 },  // la memoria manda: mira atrás
    asombro: { tension: 0.8, densidad: 0.8, memoria: 1.25 },     // expectación sostenida, sin la euforia del himno
  };
  // …Y LA EMOCIÓN DE LA CANCIÓN, QUE NO LLEGABA (2026-08-05, oído: "compuestas con menos
  // sentimiento", "que vayan hacia el mismo lado: emoción, intención"). EmotionEngine
  // sortea UNA de nueve emociones por canción y la publica en autoComposerSongEmotion —
  // pero este director solo miraba `receta.emocion`, y de 61 recetas electrónicas solo
  // UNA la declara: en toda la electrónica perfilEmocionActivo() devolvía null, o sea
  // CERO dirección emocional, mientras la canción sí tenía una emoción sorteada
  // (medido: los 17 snapshots electrónicos con emoción — furia, esperanza, alegría… —
  // y ninguna existía en esta tabla). Dos vocabularios que nunca se hablaron.
  // El puente traduce las nueve del motor a los perfiles de aquí; la receta manda si
  // declara la suya (es más específica que el sorteo).
  const EMOCION_DEL_MOTOR_A_PERFIL = {
    alegria: 'danza',
    tristeza: 'lamento',
    furia: 'himno',          // tensión alta y clímax pleno; el color lo pone la escala frigia
    agresividad: 'himno',
    amor: 'aire',
    nostalgia: 'nostalgia',
    asombro: 'asombro',
    serenidad: 'serenidad',
    esperanza: 'aire',
    ansiedad: 'lamento',     // tensión alta que no descarga: el clímax que no llega
    epica: 'himno',
    osadia: 'danza',
    misterio: 'hipnotico',   // el único perfil del director que ninguna emoción alcanzaba desde el menú
    deseo: 'aire',
    euforia: 'himno',
  };
  // Intención de la cara → perfil del director (ver perfilEmocionActivo). Vocabulario de
  // PERFILES_EMOCION: la íntima recuerda, la festiva baila, la visceral y la épica empujan (himno
  // y asombro), la hipnótica machaca. 'neutra' fuera: sin carácter declarado manda el sorteo.
  const INTENCION_A_PERFIL = {
    intima: 'nostalgia',
    festiva: 'danza',
    visceral: 'himno',
    epica: 'asombro',
    hipnotica: 'hipnotico',
  };

  // EMOCIONES DE COLOR (2026-10-07, fase E3): 'melancolia' (tunel, sotano, dark, outlaw, slow-jam) y
  // 'euforia' (hands-up, morning, italo-disco) las declaran caras que TAMBIÉN declaran intención, y no
  // tienen perfil propio ni puente. Caían a la intención sin decirlo; ahora se dice. En esas caras la
  // emoción es el color (menor, timbre oscuro / brillo) y la intención es el empuje: traducir
  // 'melancolia' a 'nostalgia' bajaría la densidad de una cara de club un 35 %. Si el oído pide otra
  // cosa, se les da puente; hasta entonces decide la intención. Lo vigila check:emocion.
  const EMOCIONES_QUE_DECIDE_LA_INTENCION = ['melancolia', 'euforia'];

  function perfilEmocionActivo() {
    const receta = (typeof window.getActiveSongRecipe === 'function')
      ? window.getActiveSongRecipe()
      : (window.state && window.state.autoComposerSongRecipe) || null;
    const claveReceta = receta
      ? String(receta.emocion || (receta.calma === true ? 'lamento' : '')).toLowerCase()
      : '';
    if (claveReceta && PERFILES_EMOCION[claveReceta]) return PERFILES_EMOCION[claveReceta];
    // FIX 2026-08-17: el puente de vocabularios se aplicaba solo al sorteo del motor,
    // no a la receta — una receta con `emocion: 'furia'/'agresividad'` (raspado,
    // sobrescritura) caía por aquí y su intención declarada se descartaba.
    const recetaTraducida = EMOCIONES_QUE_DECIDE_LA_INTENCION.includes(claveReceta) ? null : EMOCION_DEL_MOTOR_A_PERFIL[claveReceta];
    if (recetaTraducida && PERFILES_EMOCION[recetaTraducida]) return PERFILES_EMOCION[recetaTraducida];
    // LA INTENCIÓN DE LA CARA, CUANDO NO DECLARA EMOCIÓN (2026-09-09, "las caras no se parecen a lo
    // que dicen"). Medido: de 430 caras, 106 declaran `emocion` y 281 declaran `intencion`. Sin
    // emoción se caía al sorteo por CANCIÓN, así que una cara 'dark'/'intima' podía dirigirse con
    // alegría y una festiva con lamento: la cara decía una cosa y el director hacía otra. La
    // intención ya expresa el carácter — se traduce al vocabulario del director en vez de sortear.
    // 'neutra' no traduce a propósito: es la cara sin carácter declarado, ahí el sorteo es correcto.
    if (receta) {
      const intencion = String(receta.intencion || '').toLowerCase();
      const porIntencion = INTENCION_A_PERFIL[intencion];
      if (porIntencion && PERFILES_EMOCION[porIntencion]) return PERFILES_EMOCION[porIntencion];
    }
    const emocionDeCancion = String((window.state && window.state.autoComposerSongEmotion) || '').toLowerCase();
    const traducida = EMOCION_DEL_MOTOR_A_PERFIL[emocionDeCancion];
    return (traducida && PERFILES_EMOCION[traducida]) ? PERFILES_EMOCION[traducida] : null;
  }

  // Segmento del perfil macro que contiene el compás + el que viene después.
  function segmentoDeCompas(barAbsoluto) {
    if (typeof window.getAutoComposerMacroTotalBars !== 'function'
        || typeof window.getAutoComposerMacroPhaseProfile !== 'function') return null;
    // RELOJ CANÓNICO (bug puro-vs-efectivo, auditoría 07-23): toda la curva emocional se
    // calculaba con el total PURO y base absoluta cuando lo vivo es el ciclo EFECTIVO con base
    // songStartStep → la tensión/anticipación iba descolocada respecto a las fases que suenan.
    let totalBars = Math.max(1, Number(window.getAutoComposerMacroTotalBars()) || 1);
    let barRelativo = barAbsoluto;
    if (typeof window.getAutoComposerCycleClock === 'function') {
      const clock = window.getAutoComposerCycleClock();
      if (clock && Number.isFinite(clock.totalBars) && clock.totalBars > 0) {
        totalBars = clock.totalBars;
        // EL COMPÁS LLEGA EN EL RELOJ DEL CLIP (2026-12-25): la apoyatura, el rubato, el arco de fuerza y la escucha preguntan
        // con `clip.startBar`, que vuelve a 0 al agotar la ventana del arreglo, y el arranque de la canción está en el del
        // transporte. La resta daba 0 para siempre: medido en una sesión de 300 compases, desde la segunda canción entre el
        // 73 y el 96 % de las preguntas recibían otra fase (casi siempre la intro) y el clímax se tocaba con tensión 0,2 en
        // vez de 0,9. Se lleva al reloj musical aquí, una vez, como hace la fase de un compás (calcularLaFaseDelCompas).
        const compasMusical = typeof window.normalizarCompasAlRelojMusical === 'function'
          ? window.normalizarCompasAlRelojMusical(barAbsoluto) : Math.round(Number(barAbsoluto) || 0);
        barRelativo = Math.max(0, compasMusical - clock.startBar)
          + Math.max(0, Math.round(Number(window.state?.autoComposerDesplazamientoDeCancion) || 0));
      }
    }
    const perfil = window.getAutoComposerMacroPhaseProfile();
    if (!Array.isArray(perfil) || perfil.length < 2) return null;
    const progreso = (((barRelativo % totalBars) + totalBars) % totalBars) / totalBars;
    let idx = perfil.findIndex((s) => progreso >= s.start && progreso < s.end);
    if (idx < 0) idx = perfil.length - 1;
    const seg = perfil[idx];
    const ancho = Math.max(1e-6, seg.end - seg.start);
    return {
      fase: String(seg.key || 'groove').toLowerCase(),
      faseSiguiente: String(perfil[(idx + 1) % perfil.length].key || 'groove').toLowerCase(),
      progresoEnFase: Math.min(1, Math.max(0, (progreso - seg.start) / ancho)),
    };
  }

  function atBar(barAbsoluto) {
    const bar = Math.max(0, Math.round(Number(barAbsoluto) || 0));
    const seg = segmentoDeCompas(bar);
    const faseReloj = String(window.state?.autoComposerMacroPhase || 'groove').toLowerCase();
    const fase = seg ? seg.fase : faseReloj;
    const anclas = anclasDeLaCancion();
    const ancla = anclas[fase] || anclas.groove || ANCLAS_POR_FASE.groove;
    const perfil = perfilEmocionActivo();
    const modular = (valor, dim) => {
      const escalado = perfil ? valor * (perfil[dim] || 1) : valor;
      return +Math.min(1, Math.max(0, escalado)).toFixed(3);
    };
    if (!seg) {
      return {
        fase,
        arco: arcoActivo(),
        tension: modular(ancla.tension, 'tension'),
        densidad: modular(ancla.densidad, 'densidad'),
        memoria: modular(ancla.memoria, 'memoria'),
        progresoFase: 0,
      };
    }
    const anclaSiguiente = anclas[seg.faseSiguiente] || ancla;
    // Rampa de anticipación hacia la fase siguiente al final del tramo.
    const t = seg.progresoEnFase <= RAMPA_DESDE ? 0 : (seg.progresoEnFase - RAMPA_DESDE) / (1 - RAMPA_DESDE);
    const mezcla = (a, b) => a + (b - a) * t;
    return {
      fase,
      // El arco viaja en la señal para que la traza y el panel puedan decir QUÉ historia
      // está contando esta canción, no solo en qué punto va.
      arco: arcoActivo(),
      tension: modular(mezcla(ancla.tension, anclaSiguiente.tension), 'tension'),
      densidad: modular(mezcla(ancla.densidad, anclaSiguiente.densidad), 'densidad'),
      memoria: modular(mezcla(ancla.memoria, anclaSiguiente.memoria), 'memoria'),
      // progresoFase NO tiene consumidor y no debe tenerlo: su efecto ya está
      // horneado en la rampa de anticipación que mezcla las tres señales de arriba.
      // Se expone solo para traza/diagnóstico (no es un perfil mudo).
      progresoFase: +seg.progresoEnFase.toFixed(3),
    };
  }

  window.EmotionDirector = { atBar, anclas: ANCLAS_POR_FASE, perfiles: PERFILES_EMOCION,
    perfilActivo: perfilEmocionActivo, arcos: ARCOS, arcoActivo, ARCOS_VARIADOS: true };
})();

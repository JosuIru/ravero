/**
 * ACORDE-MOMENTO (paso 3 del plan de belleza, 2026-07-11).
 *
 * "El escalofrío viene de UN acorde colocado": una vez por canción, en el
 * clímax que la dramaturgia ya calcula, la armonía se aparta de su bucle y
 * pisa el acorde emotivo clásico — la SUBMEDIANTE (bVI en mayor = acorde
 * prestado "épico"; VI en menor = resolución rota/deceptiva). Dos compases,
 * los ÚLTIMOS del último tramo `peak` del ciclo macro: el levantón justo
 * antes del break es el gesto de cadencia rota de manual.
 *
 * UNA fuente para toda la banda: se consulta desde los tres caminos que
 * deciden acorde (getBandChordOffsetForBar puro, el composeBar vivo de la
 * banda y las ramas modal/estática de chordRootPerBar en refresh) → bajo,
 * comping, pads y lead pisan el momento A LA VEZ. La melodía se apoya en su
 * color gratis: generateMelodyForClip y la resolución de cadencia (paso 2)
 * leen el mismo chordRootPerBar.
 *
 * Diatónico-consciente: +8 (sexta menor) si la escala viva la contiene
 * (eólico/frigio/armónica → VI real), si no +9 (sexta mayor: vi en jónico/
 * dórico/mixolidio). En mayor puro se elige +9 (vi = cadencia rota); el bVI
 * prestado queda para una v2 si el oído pide más drama.
 *
 * EXCLUIDOS los mundos cuyo idioma es el vamp de un acorde o el maqam
 * (mover la raíz rompería el género, no lo emocionaría) y los virtuales.
 * Determinista (sin random): mismo compás → mismo momento, verificable en
 * headless. Stats: window.__chordMomentStats.
 */
(function () {
  'use strict';

  const GENEROS_SIN_MOMENTO = new Set([
    'ambient', 'newage', 'chillout', 'lofi', 'ingravidez', 'sueno', 'orbita', // vamp/atmósfera
    'arabic', 'indian', 'asiandub', 'world', 'nativeamerican',                 // maqam/modal étnico
    'mixed',                                                                    // virtual
  ]);
  const MOMENTO_BARS = 2; // últimos N compases del tramo peak

  // EL COMPÁS LLEGA EN EL RELOJ DE QUIEN PREGUNTA (12-25): la banda con el de reproducción y los clips con el suyo, que
  // vuelven atrás con la ventana del arreglo, y aquí se resta el inicio del ciclo, que es del transporte. Se lleva al musical
  // una vez, como hace la fase (calcularLaFaseDelCompas): la cadencia V→I caía a mitad de la segunda canción y no en su final.
  function chordMomentOffsetAtBar(compasPedido) {
    const absoluteBar = window.normalizarCompasAlRelojMusical?.(compasPedido) ?? compasPedido;
    const stats = window.__chordMomentStats || (window.__chordMomentStats = {
      consultas: 0, momentos: 0, sinPerfil: 0, generoExcluido: 0,
    });
    stats.consultas += 1;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (GENEROS_SIN_MOMENTO.has(genero)) { stats.generoExcluido += 1; return null; }
    // LA CARA QUE ES UN VAMP (2026-12-05, classic-funk: `esVamp`, antes `vampDeUnAcorde`) tampoco lleva acorde de sorpresa:
    // el funk clásico se queda en su acorde y el acontecimiento es el puente. Vamp de 1 o 2 acordes: la bandera no
    // reduce raíces, solo impide que se AÑADAN (este momento, la cadencia formal de banda). No es `receta.vamp`, que
    // es el vamp modal del jazz ({ escala, puente }, band-composer.js).
    if ((window.state?.autoComposerSongRecipe || {}).esVamp === true) { stats.generoExcluido += 1; return null; }
    // LA RUPTURA SALVAJE (plan-de-cancion.js, 2026-10-08): en el estallido toda la armonía salta al TRITONO
    // —la raíz más lejana de la tónica, la que no pertenece a ninguna escala del género— y en el corte cae
    // al bII, el semitono frigio que no resuelve. Va antes que el resto: en esos dos compases manda el gesto.
    const eventoDeRuptura = window.PlanDeCancion && typeof window.PlanDeCancion.eventoEn === 'function'
      ? window.PlanDeCancion.eventoEn(absoluteBar) : null;
    if (eventoDeRuptura && eventoDeRuptura.tipo === 'ruptura') { stats.ruptura = (stats.ruptura || 0) + 1; return 6; }
    if (eventoDeRuptura && eventoDeRuptura.tipo === 'ruptura-corte') { stats.ruptura = (stats.ruptura || 0) + 1; return 1; }
    if (typeof window.getAutoComposerMacroTotalBars !== 'function'
      || typeof window.getAutoComposerMacroPhaseProfile !== 'function') { stats.sinPerfil += 1; return null; }
    // El reloj del ciclo (largo efectivo y compás de arranque) es el del final de la canción: uno solo,
    // en GestoDeFinal.relojDelCiclo (2026-11-03), con su porqué (ciclo efectivo, base r175).
    const reloj = window.GestoDeFinal ? window.GestoDeFinal.relojDelCiclo() : null;
    if (!reloj) { stats.sinPerfil += 1; return null; }
    const { totalBars, inicioCicloBar } = reloj;
    const perfil = window.getAutoComposerMacroPhaseProfile();
    if (!Array.isArray(perfil) || perfil.length < 2 || totalBars < 8) { stats.sinPerfil += 1; return null; }

    // ── CADENCIA FINAL DE CANCIÓN (Fase 3, "final compuesto") ──────────────────────────
    // La canción moría en fade sin gesto armónico. Ahora sus 2 ÚLTIMOS compases hacen la
    // cadencia final: penúltimo V (la tensión), último I (el reposo — la nota tenida del
    // morendo cae SOBRE la tónica). Excluidos los hipnóticos (su estética es el loop que
    // no cierra) y blues (turnaround propio).
    const esHipnoticoFinal = /^(techno|hardtechno|minimal|gabber|hardcore|industrial|acid|psytrance|goa|dark)$/.test(genero);
    if (!esHipnoticoFinal && genero !== 'blues') {
      const enCicloFinal = ((((Math.round(Number(absoluteBar) || 0) - inicioCicloBar) % totalBars) + totalBars) % totalBars);
      // A REJILLA DE DOS COMPASES (2026-09-07, sonda de relojes + snapshots): los clips de bajo
      // y acordes de banda duran 2 compases y toman el acorde de su PRIMER compás, así que con
      // V en el penúltimo e I en el último, el clip 62-63 salía V-V y la I no se escribía nunca
      // (medido en pop y classical). V en los compases −4/−3, I en −2/−1: el acorde final se
      // tiene dos compases (con el morendo y el tacet encima), como en un final de verdad.
      // EL GESTO DE FINAL (2026-11-03, gesto-de-final.js): la canción que acaba en pregunta se queda en el V
      // (preparado por el IV) o en el IV; las demás preparan con el V y cierran en I, como siempre.
      const gesto = window.GestoDeFinal ? window.GestoDeFinal.deLaCancion() : null;
      if (enCicloFinal >= totalBars - 4 && enCicloFinal <= totalBars - 3) return gesto ? gesto.gradoQuePrepara : 7;   // V — la canción pide cerrar…
      if (enCicloFinal >= totalBars - 2) return gesto ? gesto.grado : 0;                                            // …I — y CIERRA en la tónica.
    }
    // EL GANCHO SE QUEDA QUIETO Y LA ARMONÍA CAMBIA DEBAJO (2026-11-03, gancho-rearmonizado.js): bajo el gancho del último
    // estribillo, el sustituto del género. Detrás de la ruptura y la cadencia final, que siguen mandando.
    const rearmonizado = window.GanchoRearmonizado ? window.GanchoRearmonizado.offsetEn(absoluteBar) : null;
    if (Number.isFinite(rearmonizado)) return rearmonizado;
    // Último tramo 'peak' del perfil (fallback 'final'): su cierre es el clímax.
    let tramo = null;
    for (const segmento of perfil) {
      const clave = String(segmento?.key || '').toLowerCase();
      if (clave === 'peak' || (clave === 'final' && !tramo)) tramo = segmento;
    }
    if (!tramo) { stats.sinPerfil += 1; return null; }
    const bar = Math.max(0, Math.round(Number(absoluteBar) || 0) - inicioCicloBar);
    const progreso = (((bar % totalBars) + totalBars) % totalBars) / totalBars;
    // ── TRANSGRESIÓN EN LA ENTRADA DEL PEAK (2026-09-04) ──────────────────────────────
    // El drop es el estribillo de los géneros sin banda. La cadencia engañosa vivía SOLO
    // en bandCadenceOffsetAtBar, así que 29 géneros (house, trance, drill, celtic,
    // flamenco, fusion…) jamás la oían pese a no estar en su lista negra. Se consulta
    // aquí porque este módulo YA es la autoridad de acorde por compás de esas ramas:
    // añadir una puerta nueva habría dado una segunda verdad armónica.
    // Los géneros de banda quedan fuera: ellos ya la reciben en su propia llegada, y sin
    // este gate el gesto se cobraría DOS veces en la misma canción.
    const anchoDeUnCompas = 1 / totalBars;
    const inicioDelPeak = Number(tramo.start) || 0;
    const finDelPeak = Number(tramo.end) || 0;
    const esGeneroDeBanda = (typeof window.isBandGenre === 'function' && window.isBandGenre(genero))
      || (window.AUTO_COMPOSER_REAL_BAND_GENRES instanceof Set
        && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(genero));
    const inicioMomento = Math.max(inicioDelPeak, finDelPeak - MOMENTO_BARS / totalBars);
    // El peak tiene que dar para las dos cosas: si su entrada cae ya dentro de la ventana
    // del acorde-momento (peak cortísimo), manda el momento y la transgresión no entra —
    // dos gestos en el mismo compás se anularían y solo sonaría el último consultado.
    const elPeakDaParaLosDosGestos = inicioDelPeak + anchoDeUnCompas <= inicioMomento;
    if (!esGeneroDeBanda && elPeakDaParaLosDosGestos
      && progreso >= inicioDelPeak && progreso < inicioDelPeak + anchoDeUnCompas
      && typeof window.Transgresion?.cadenciaEnClimax === 'function') {
      const offsetEnganoso = window.Transgresion.cadenciaEnClimax(genero);
      // NO se suma a stats.momentos: es OTRO gesto y tiene su propio contador
      // (__transgresionStats). Inflar aquí haría que el medidor del acorde-momento
      // contase gestos que no son suyos — justo lo que arruina una medición después.
      if (Number.isFinite(offsetEnganoso)) return offsetEnganoso;
    }
    if (progreso < inicioMomento || progreso >= finDelPeak) return null;
    // Offset diatónico de la submediante según la escala viva.
    let offset = 9;
    if (typeof window.getAutoComposerScaleIntervals === 'function') {
      let intervalos = window.getAutoComposerScaleIntervals(null);
      // EN ESCALAS CORTAS SE MIRA LA MADRE (2026-09-07, volcado de house en pentatónica
      // menor: sin 8 ni 9 en la escala viva salía +9 = Fa# sobre La, fuera del modo, y el
      // arreglo lo ceñía a Fa: dos autoridades otra vez). La pentatónica menor vive en la
      // eólica; la submediante que le corresponde es la de su escala madre.
      if ((Array.isArray(intervalos) && intervalos.length < 7)
        && typeof window.gradosParaJuzgarAfinacion === 'function') {
        const madre = window.gradosParaJuzgarAfinacion('chordMoment');
        if (Array.isArray(madre) && madre.length >= 7) intervalos = madre;
      }
      if (Array.isArray(intervalos)) {
        const clases = intervalos.map((x) => ((Number(x) % 12) + 12) % 12);
        if (clases.includes(8)) offset = 8;
        else if (clases.includes(9)) offset = 9;
      }
    }
    stats.momentos += 1;
    if (window.AutoDJCompositionTrace?.recordLayerEvents) {
      window.AutoDJCompositionTrace.recordLayerEvents('ChordMoment', 1, { section: 'peak:submediante+' + offset });
    }
    return offset;
  }

  window.chordMomentOffsetAtBar = chordMomentOffsetAtBar;
})();

// ─────────────────────────────────────────────────────────────────────────────
// EL TEMPO QUE RESPIRA
// ============================================================================
// Por qué existe: el motor tiene dramaturgia (secciones, fases macro, emoción,
// arco de capas) y sin embargo el RELOJ es plano. Un intérprete humano no toca
// a metrónomo: la frase empuja hacia su mitad y se relaja en la cadencia, la
// sesión celta gana tempo hacia el final, el flamenco respira entre falsetas.
// Esa micro-elasticidad es lo que separa "una máquina tocando bien" de "alguien
// tocando". Es, además, la falta que el informe de excelencia señala en la
// dimensión mejor construida del sistema: no falta estructura, falta TIEMPO.
//
// Lo que YA existía y esto NO duplica:
//   - El ritardando final de los dos últimos compases (run-bar.js, FINAL_COMPUESTO):
//     es un gesto de CIERRE, dispara −4%/−8% y manda sobre la respiración.
//   - La rampa de tempo por reloj de pared (autocomposer-mood-tempo-controls.js):
//     es un cambio de tempo REAL entre canciones, no una inflexión expresiva.
// Cuando cualquiera de los dos está activo, este módulo se aparta y restaura.
//
// Cómo se aplica: por COMPÁS, sobre state.bpm y solo sobre state.bpm — que es de
// donde lee stepDuration. Es la misma vía por la que el ritardando se pone y se
// quita, así que el gesto es reversible por construcción: se guarda el BPM base
// y, si otro escritor toca el tempo, se replanta la base en vez de pelearse con
// él. Amplitud máxima 3%: por encima de eso deja de ser respiración y se oye
// como una avería.
//
// Knob:  window.TempoQueRespira.ACTIVO = false   (A/B desde consola)
// ─────────────────────────────────────────────────────────────────────────────
(function () {
  "use strict";

  // Amplitud máxima absoluta del gesto, como fracción del BPM base. El tope no es
  // estético sino perceptivo: por debajo del ~1% no se oye, por encima del ~3% se
  // oye como que el motor va mal, no como que el músico respira.
  const AMPLITUD_MAXIMA = 0.03;

  // EL TOPE ES DEL SALTO, NO DE LA DESVIACIÓN (2026-11-07, el usuario: «el tempo arrastra»). El 3 % de arriba
  // se aplicaba a cada desviación por separado, pero la frase pasa de +0,9 a −1 en UN compás: el salto real era
  // 1,9 veces la amplitud, y de golpe en la barra. Medido en el censo completo (65 géneros × 2): flamenco 6,3 %,
  // orquestal 5,4, clásica 5,0, cinematic y árabe 4,7, acústico 4,3 — un frenazo cada cuatro compases, justo lo
  // que este mismo comentario dice que «se oye como que el motor va mal». Ahora la amplitud de cada forma se
  // recorta para que su RECORRIDO (de la desviación más alta a la más baja) no pase de SALTO_MAXIMO. Los géneros
  // suaves (blues, soul, jazz, rnb: 1,9 × ≤1,5 % ≤ 3 %) no cambian; los fuertes quedan en el 3 %.
  const SALTO_MAXIMO = 0.03;

  // Curva de rubato de una frase de cuatro compases. El fraseo natural no es
  // simétrico: entra neutro, empuja hacia la mitad y FRENA en el compás de la
  // cadencia (el freno es lo que hace que la frase suene cerrada).
  const CURVA_DE_FRASE = [0, 0.6, 0.9, -1];

  // Quién respira y cómo. Tres formas, deliberadamente pocas:
  //   'frase'   — rubato dentro de la frase de 4 compases (música de intérprete).
  //   'sesion'  — acelerando sostenido a lo largo de la canción (música de baile
  //               tradicional: la sesión celta y la banda balcánica SIEMPRE
  //               terminan más rápido de lo que empezaron).
  //   'seccion' — empuje en el estribillo y relajación en el puente (bandas).
  // Los géneros de club NO están y no deben estar: ahí el tempo es la rejilla
  // sobre la que se pincha, y moverlo es un defecto, no una expresión. Es el
  // mismo criterio con el que el ritardando final excluye a la electrónica.
  const RESPIRACION_POR_GENERO = {
    flamenco:      { forma: "frase",   amplitud: 0.030 },
    celtic:        { forma: "sesion",  amplitud: 0.028 },
    balkan:        { forma: "sesion",  amplitud: 0.025 },
    gypsyswing:    { forma: "sesion",  amplitud: 0.020 },
    medieval:      { forma: "sesion",  amplitud: 0.018 },
    nativeamerican:{ forma: "sesion",  amplitud: 0.018 },
    arabic:        { forma: "frase",   amplitud: 0.022 },
    indian:        { forma: "frase",   amplitud: 0.022 },
    classical:     { forma: "frase",   amplitud: 0.025 },
    orchestral:    { forma: "frase",   amplitud: 0.025 },
    cinematic:     { forma: "frase",   amplitud: 0.020 },
    newage:        { forma: "frase",   amplitud: 0.018 },
    acustico:      { forma: "frase",   amplitud: 0.020 },
    bossanova:     { forma: "frase",   amplitud: 0.015 },
    jazz:          { forma: "frase",   amplitud: 0.015 },
    blues:         { forma: "frase",   amplitud: 0.015 },
    soul:          { forma: "frase",   amplitud: 0.012 },
    gospel:        { forma: "frase",   amplitud: 0.015 },
    country:       { forma: "seccion", amplitud: 0.012 },   // banda: el estribillo se adelanta un pelo (2026-10-27)
    rnb:           { forma: "frase",   amplitud: 0.010 },   // laid back: rubato mínimo de frase (2026-10-27)
    world:         { forma: "frase",   amplitud: 0.015 },
    rock:          { forma: "seccion", amplitud: 0.014 },
    hardrock:      { forma: "seccion", amplitud: 0.014 },
    metal:         { forma: "seccion", amplitud: 0.012 },
    punk:          { forma: "seccion", amplitud: 0.016 },
    grunge:        { forma: "seccion", amplitud: 0.016 },
    funkrock:      { forma: "seccion", amplitud: 0.012 },
    pop:           { forma: "seccion", amplitud: 0.010 },
    ska:           { forma: "seccion", amplitud: 0.012 },
    salsa:         { forma: "seccion", amplitud: 0.012 },
    latin:         { forma: "seccion", amplitud: 0.012 },
    balkanbeats:   { forma: "seccion", amplitud: 0.012 },
  };

  // Empuje por fase macro para la forma 'seccion'. El estribillo de una banda
  // real se adelanta un pelo y el puente se echa atrás; el resto es el pulso.
  const EMPUJE_POR_FASE = {
    chorus: 1, drop: 1, peak: 1, final: 0.8,
    build: 0.5,
    verse: 0, groove: 0, intro: -0.3,
    break: -1, breakdown: -1, bridge: -0.8, outro: -0.6,
  };

  // Campos de state que usa el gesto. Se guardan aquí y solo aquí.
  const CAMPO_BASE = "__bpmBaseRespiracion";
  const CAMPO_ESCRITO = "__bpmEscritoPorRespiracion";

  // De la desviación más alta a la más baja que puede dar cada forma entre dos compases seguidos. La sesión
  // es un acelerando monótono (un pelo por compás): su salto nunca se acerca al tope.
  const recorridoDeLaForma = (forma) => {
    if (forma === "frase") return Math.max(...CURVA_DE_FRASE) - Math.min(...CURVA_DE_FRASE);
    if (forma === "seccion") return Math.max(...Object.values(EMPUJE_POR_FASE)) - Math.min(...Object.values(EMPUJE_POR_FASE));
    return 1;
  };

  function perfilDelGenero(genero) {
    return RESPIRACION_POR_GENERO[String(genero || "").toLowerCase()] || null;
  }

  // Devuelve el factor multiplicativo del compás actual (1 = sin gesto).
  // Separada de la escritura a state para poder medirla desde una sonda sin
  // tocar el reloj (el informe de excelencia no ve if/else, pero un eval sí).
  function factorDelCompas(genero, fase, barEnCancion, songBars) {
    const perfil = perfilDelGenero(genero);
    if (!perfil) return 1;
    const amplitud = Math.min(AMPLITUD_MAXIMA, SALTO_MAXIMO / recorridoDeLaForma(perfil.forma), Math.max(0, Number(perfil.amplitud) || 0));
    if (amplitud <= 0) return 1;
    const compas = Math.max(0, Math.floor(Number(barEnCancion) || 0));
    const largo = Math.max(1, Math.floor(Number(songBars) || 1));

    let desviacion = 0;
    if (perfil.forma === "frase") {
      desviacion = CURVA_DE_FRASE[compas % CURVA_DE_FRASE.length];
    } else if (perfil.forma === "sesion") {
      // Acelerando monótono: 0 al empezar, +1 en el último compás. No se resta
      // nunca — una sesión que frena a mitad no es una sesión, es un fallo.
      desviacion = Math.min(1, compas / largo);
    } else if (perfil.forma === "seccion") {
      const clave = String(fase || "groove").toLowerCase();
      const encontrada = Object.keys(EMPUJE_POR_FASE).find((f) => clave.indexOf(f) >= 0);
      desviacion = encontrada ? EMPUJE_POR_FASE[encontrada] : 0;
    }
    return 1 + amplitud * desviacion;
  }

  // LA CARA QUE SE TOCA POR MOVIMIENTOS (2026-11-09, sanjo de Asia 🏯). Hay músicas cuya forma ES el tempo: el sanjo
  // coreano empieza ancho y cada movimiento va más vivo que el anterior, hasta el final que no para. No es respiración
  // (el 3 % de arriba) sino otra velocidad por sección, y por eso lo declara la cara y no el género:
  //   movimientos: { intro: 0.72, groove: 1, build: 1.1, peak: 1.24 }   (factor sobre el tempo de la canción, por fase)
  // Va por aquí porque este módulo ya es el dueño del tempo dentro de la canción (un solo escritor de state.bpm).
  // De un movimiento al siguiente no se salta: se llega acelerando, como mucho PASO_DE_MOVIMIENTO por compás — el
  // final de cada movimiento aprieta hasta el tempo del que viene—. La fase que la cara no nombra va a 1.
  const PASO_DE_MOVIMIENTO = 0.045;
  const CAMPO_MOVIMIENTO = "__factorDeMovimiento";
  // El destino lo dicen los movimientos de la cara o, en la canción que se parte en dos (cancion-partida.js), su mitad.
  function destinoDelMovimiento(state, receta, barEnCancion) {
    const movimientos = receta && receta.movimientos;
    if (!movimientos || typeof movimientos !== "object") return window.CancionPartida ? window.CancionPartida.factorDeTempo(barEnCancion) : null;
    const fase = String(state.autoComposerMacroPhase || "").toLowerCase();
    const nombrada = Object.keys(movimientos).find((clave) => fase.indexOf(clave) >= 0);
    return Math.max(0.5, Math.min(1.6, Number(nombrada ? movimientos[nombrada] : 1) || 1));
  }
  function factorDeMovimiento(state, barEnCancion) {
    const receta = (state && state.autoComposerSongRecipe) || {};
    const destino = state ? destinoDelMovimiento(state, receta, barEnCancion) : null;
    if (destino === null) { if (state) delete state[CAMPO_MOVIMIENTO]; return 1; }
    const memoria = state[CAMPO_MOVIMIENTO];
    // Canción nueva (otra cara u otro número): empieza en su primer movimiento, sin venir de ningún sitio.
    const cancion = String(receta.name || "") + "#" + (Number(state.autoComposerSongCounter) || 0);
    if (!memoria || memoria.cancion !== cancion) { state[CAMPO_MOVIMIENTO] = { cancion, factor: destino }; return destino; }
    const falta = destino - memoria.factor;
    memoria.factor += Math.max(-PASO_DE_MOVIMIENTO, Math.min(PASO_DE_MOVIMIENTO, falta));
    return Math.round(memoria.factor * 1000) / 1000;
  }

  // Deshace el gesto: devuelve el BPM base y olvida los campos. Idempotente.
  function restaurar(state) {
    if (!state) return;
    if (Number.isFinite(state[CAMPO_BASE])) {
      // La cara por movimientos se queda EN su movimiento: lo que se deshace es la respiración, no la forma. Sin esto
      // el ritardando final (que restaura antes de frenar) sacaba al sanjo de su movimiento vivo de un salto (−20 %).
      const memoria = state[CAMPO_MOVIMIENTO];
      if (memoria && Number.isFinite(memoria.factor) && memoria.factor !== 1) {
        memoria.base = state[CAMPO_BASE];
        memoria.restaurado = Math.round(state[CAMPO_BASE] * memoria.factor * 10) / 10;
        state.bpm = memoria.restaurado;
      } else state.bpm = state[CAMPO_BASE];
    }
    delete state[CAMPO_BASE];
    delete state[CAMPO_ESCRITO];
  }

  // CON UN ESTILO DE CLUB EN LA MEZCLA NO SE RESPIRA (2026-12-24, techno con clásica: «tramos que se ralentiza y otros que
  // se acelera»). La batería es la rejilla sobre la que se pincha, la ponga la base o el invitado.
  function hayClubEnLaMezcla(state) {
    const invitado = String(state.autoComposerSecondaryGenre || "none").toLowerCase();
    return invitado !== "none" && Number(state.autoComposerGenreBlend) > 0
      && typeof window.isElectronicGenre === "function" && Boolean(window.isElectronicGenre(invitado));
  }

  // Punto de entrada, una vez por compás desde run-bar. Devuelve el factor que
  // acabó aplicando (1 si se apartó), para que el panel de diagnóstico y los
  // evals puedan ver el gesto sin recalcularlo.
  function aplicarAlCompas(state, opciones) {
    if (!state || window.TempoQueRespira.ACTIVO === false) { restaurar(state); return 1; }
    const datos = opciones || {};

    // Se aparta ante el ritardando de cierre (gesto más fuerte y con la última palabra). Ante la rampa de tempo ya NO
    // (2026-11-10): la rampa mueve la BASE por `moverLaBase` y el gesto sigue encima. Apartándose, el acelerando de
    // sesión volvía a la base dos compases cada vez que el ciclo de tempo movía algo (celta 158 → 155, balcánica
    // 123 → 120), y con el ciclo sin nada que mover, también: su rampa partía del tempo con gesto hacia la base.
    if (Number.isFinite(state.__bpmAntesRitardando)) {
      restaurar(state);
      return 1;
    }

    const respiracion = hayClubEnLaMezcla(state) ? 1 : factorDelCompas(
      datos.genero != null ? datos.genero : state.autoComposerGenre,
      datos.fase != null ? datos.fase : (state.autoComposerBandSection || state.autoComposerMacroPhase),
      datos.barEnCancion,
      datos.songBars
    );
    const factor = respiracion * factorDeMovimiento(state, datos.barEnCancion);
    if (factor === 1) { restaurar(state); return 1; }

    // Base: si otro escritor movió el tempo desde nuestra última escritura, la
    // suya manda y replantamos la base sobre ella. Sin esto, el gesto pelearía
    // con el reroll y con la transición de género y acabaría acumulando deriva.
    const bpmActual = Number(state.bpm) || 120;
    const escrito = Number(state[CAMPO_ESCRITO]);
    if (!Number.isFinite(state[CAMPO_BASE]) || !Number.isFinite(escrito)
        || Math.abs(bpmActual - escrito) > 0.05) {
      // …salvo que lo que hay sea el tempo que `restaurar` dejó en un movimiento: su base es la de la canción, no esa
      // (replantarla ahí multiplicaría el movimiento por sí mismo).
      const memoria = state[CAMPO_MOVIMIENTO];
      const vieneDeUnMovimiento = memoria && Number.isFinite(memoria.base) && Number.isFinite(memoria.restaurado) && Math.abs(bpmActual - memoria.restaurado) <= 0.05;
      state[CAMPO_BASE] = vieneDeUnMovimiento ? memoria.base : bpmActual;
    }

    const base = Number(state[CAMPO_BASE]) || bpmActual;
    // El techo es el del motor (200, o el tempoPropio de la cara hasta 260), no un 220 a mano: con él, la
    // kopanica en 11/8 (240-258), el bebop (200-260) y el breakdown de bluegrass sonaban a 220 en cuanto la
    // frase respiraba, y el ancla se replantaba ahí (medido 2026-10-29: gankino a 220 en vez de 253).
    const techo = (typeof window.rangoTempoDelGenero === 'function' && typeof window.rangoTempoDelGenero.techo === 'function')
      ? Math.max(220, Number(window.rangoTempoDelGenero.techo()) || 220) : 220;
    const conRespiracion = Math.max(40, Math.min(techo, Math.round(base * factor * 10) / 10));
    state.bpm = conRespiracion;
    state[CAMPO_ESCRITO] = conRespiracion;
    return factor;
  }

  // LA RAMPA MUEVE LA BASE, EL GESTO VA ENCIMA. Lo llama la rampa de tempo (autocomposer-mood-tempo-controls.js) en cada
  // paso en vez de escribir state.bpm: si el tempo que hay es el nuestro (base × gesto), la base pasa a `nuevaBase` y el
  // tempo se reescribe con el MISMO gesto; si no hay gesto puesto, es una escritura de tempo corriente.
  function moverLaBase(state, nuevaBase) {
    if (!state || !Number.isFinite(Number(nuevaBase))) return;
    const base = Number(state[CAMPO_BASE]);
    const escrito = Number(state[CAMPO_ESCRITO]);
    const esElNuestro = Number.isFinite(base) && base > 0 && Number.isFinite(escrito) && Math.abs((Number(state.bpm) || 0) - escrito) <= 0.05;
    if (!esElNuestro) { state.bpm = Number(nuevaBase); return; }
    const conGesto = Math.round(Number(nuevaBase) * (escrito / base) * 10) / 10;
    state[CAMPO_BASE] = Number(nuevaBase);
    state.bpm = conGesto;
    state[CAMPO_ESCRITO] = conGesto;
  }

  // El tempo SIN el gesto de este compás: lo que otro escritor de tempo debe leer como "tempo
  // actual". Si el ciclo de tempo de run-bar leía state.bpm en el compás de la cadencia (−3 %),
  // calculaba su objetivo desde el tempo inflexionado y la base se replantaba ahí: cada ciclo
  // que caía en ese compás dejaba la canción un 3 % más lenta para siempre (2026-10-27).
  function baseSinGesto(state) {
    const base = state ? Number(state[CAMPO_BASE]) : NaN;
    const escrito = state ? Number(state[CAMPO_ESCRITO]) : NaN;
    const actual = state ? Number(state.bpm) : NaN;
    // Solo vale la base si el bpm actual sigue siendo el que escribimos nosotros.
    return (Number.isFinite(base) && Number.isFinite(escrito) && Math.abs(actual - escrito) <= 0.05) ? base : actual;
  }

  window.TempoQueRespira = {
    ACTIVO: true,
    baseSinGesto,
    moverLaBase,
    AMPLITUD_MAXIMA,
    RESPIRACION_POR_GENERO,
    perfilDelGenero,
    factorDelCompas,
    factorDeMovimiento,
    aplicarAlCompas,
    restaurar,
  };
})();

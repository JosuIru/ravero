/**
 * PERCUSIÓN DE SECCIÓN ÉTNICA — la percusión también tiene forma (2026-09-17, lector de dramaturgia)
 * ================================================================================================
 * Separado de ethnic-section-arc.js (que la llama cada compás con la sección que decide) para no
 * engordar el arco. drum-phase-mask.js consulta `permite` en cada disparo.
 */
(function () {
  "use strict";

  // Espiado quién escribe la rejilla en gypsyswing y nativeamerican a lo largo de una canción: la
  // variante de la canción la escribe UNA vez en la intro y después solo la tocan los fills (que se
  // devuelven) y alguna variación suelta del charles. Banda y club tienen batería por sección; estos
  // géneros no tenían NINGÚN escritor que supiera en qué sección está → intro, puente y clímax con el
  // mismo compás (gypsyswing: el clímax con MENOS charles que el tema A).
  // La regla de arriba se mantiene —el esqueleto (bombo y caja) es el pulso del género y no se
  // quita—; lo que respira es el adorno, como hace un percusionista de verdad:
  //   intro/puente/cierre → charles a negras y sin palmas · clímax/lift → charles a corcheas y
  //   recogida en los pasos 7 y 15 · temas A/B → el groove tal cual.
  // SOBRE EL PATRÓN VIVO, COMO PRÉSTAMO. La primera versión reescribía desde la tabla del género y
  // pisaba el groove real de la canción (semilla + variante): nativeamerican pasó de 5 cajas a 1.
  // Ahora se transforma lo que suena, se apunta cada paso cambiado y se devuelve al entrar en la
  // sección siguiente (si nadie lo reescribió entretanto) — el mismo trato que los fills. Se aplica
  // al entrar y otra vez al compás siguiente, porque la variante de la canción puede escribirse
  // DESPUÉS en el compás 0. Nunca se añade a una pista vacía (medieval no tiene charles).
  // INDIAN: el alap abre sin percusión — lo que su plan de capas ya declara ("sitar y bordón,
  // nada más"); la tabla entra con el tema.
  // INDIAN_ALAP_SIN_PERCUSION=false.
  const PISTAS_DE_PERCUSION_POR_SECCION = ["kick", "snare", "hihat", "clap"];
  const SECCIONES_DE_AIRE = new Set(["intro", "bridge", "outro"]);
  const SECCIONES_QUE_ABREN = new Set(["lift", "climax"]);

  function devolverPercusionPrestada(state) {
    const memoria = state.__percusionDeSeccion;
    if (!memoria || !Array.isArray(memoria.prestamos)) return;
    for (const prestamo of memoria.prestamos) {
      const rejilla = state.patterns && state.patterns[prestamo.pista];
      if (!Array.isArray(rejilla)) continue;
      if (Boolean(rejilla[prestamo.paso]) !== prestamo.puesto) continue;   // otra ruta lo reescribió: manda ella
      rejilla[prestamo.paso] = prestamo.previo;
    }
    memoria.prestamos = [];
  }

  function transformarPercusion(state, genero, claveSeccion) {
    const memoria = state.__percusionDeSeccion;
    const pasos = Number(window.STEPS) || 16;
    for (const pista of PISTAS_DE_PERCUSION_POR_SECCION) {
      const rejilla = state.patterns && state.patterns[pista];
      if (!Array.isArray(rejilla)) continue;
      if (state.lockedTracks && typeof state.lockedTracks.has === "function" && state.lockedTracks.has(pista)) continue;
      const prestadaAntes = memoria.prestamos.some((prestamo) => prestamo.pista === pista);
      if (!prestadaAntes && !rejilla.slice(0, pasos).some(Boolean)) continue;   // pista que el género no tiene
      let tocada = false;
      for (let paso = 0; paso < Math.min(pasos, rejilla.length); paso += 1) {
        const actual = Boolean(rejilla[paso]);
        // Solo SUMA: quitar va por la puerta del disparo (percusionPermite), que no destruye la
        // rejilla — transformada aquí, una variación que doblaba el charles partía del patrón ya
        // aclarado y el préstamo no se podía devolver (nativeamerican: tema A con 6 golpes en vez de 16).
        let suena = actual;
        if (SECCIONES_QUE_ABREN.has(claveSeccion) && pista === "hihat") {
          suena = actual || paso % 2 === 0 || paso === 7 || paso === 15;
        }
        if (suena === actual) continue;
        if (!memoria.prestamos.some((prestamo) => prestamo.pista === pista && prestamo.paso === paso)) {
          memoria.prestamos.push({ pista, paso, previo: rejilla[paso], puesto: suena });
        } else {
          memoria.prestamos.find((prestamo) => prestamo.pista === pista && prestamo.paso === paso).puesto = suena;
        }
        rejilla[paso] = suena;
        tocada = true;
      }
      if (tocada && typeof window.syncPatternToBank === "function") window.syncPatternToBank(pista);
    }
  }

  /**
   * Puerta del disparo (la consulta drumPhaseGate): ¿suena este golpe en la sección actual? Lo que
   * se QUITA se quita aquí, sin tocar la rejilla. true por defecto.
   */
  function percusionPermite(pista, paso) {
    const state = window.state || {};
    const memoria = state.__percusionDeSeccion;
    const genero = String(state.autoComposerGenre || "").toLowerCase();
    // Solo actúa sobre el género que el arco étnico registró (el arco filtra quién entra).
    if (!memoria || !memoria.seccion || memoria.genero !== genero) return true;
    const clave = String(pista || "").toLowerCase();
    if (!PISTAS_DE_PERCUSION_POR_SECCION.includes(clave)) return true;
    if (genero.startsWith("indian") && memoria.seccion === "intro") return false;
    // LAS SONAJAS DEL PANDERO, PARA EL CLÍMAX (2026-12-08, juez: SIN-RESPIRO en medieval estampie y saltarello, 61 % con el
    // arpa ya ligera). Su pandero de danza (estampieRapida) daba unos 20 golpes por compás en todas las secciones; el
    // charles es la sonaja que rueda a corcheas. En la vuelta el pandero marca el modo con el parche (bombo y caja) y las
    // sonajas entran con el clímax, como el órgano y la flauta. Lo pide la cara con `panderoLigeroEnLaVuelta`.
    if (clave === "hihat" && (memoria.seccion === "tuneA" || memoria.seccion === "tuneB")
        && ((typeof window.getActiveSongRecipe === "function" && window.getActiveSongRecipe()) || {}).panderoLigeroEnLaVuelta === true) return false;
    if (SECCIONES_DE_AIRE.has(memoria.seccion)) {
      if (clave === "clap") return false;
      if (clave === "hihat") {
        // A negras si el patrón las tiene; si su charles vive a contratiempo (la balada manouche:
        // pasos 2-6-10-14), "a negras" lo dejaba a cero — se queda uno de cada dos de los suyos.
        const pasoEnCompas = Math.round(Number(paso) || 0);
        const rejilla = state.patterns && Array.isArray(state.patterns.hihat) ? state.patterns.hihat.slice(0, Number(window.STEPS) || 16) : [];
        const golpes = rejilla.map((valor, indice) => (valor ? indice : -1)).filter((indice) => indice >= 0);
        if (golpes.some((indice) => indice % 4 === 0)) return pasoEnCompas % 4 === 0;
        return golpes.indexOf(pasoEnCompas) % 2 === 0;
      }
    }
    return true;
  }

  /** Corre cada compás: al entrar en sección devuelve lo prestado y transforma; repite un compás después. */
  function aplicarPercusionDeSeccion(state, genero, claveSeccion) {
    if (!state.patterns || !claveSeccion) return;
    const compas = Math.floor((Number(state.playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
    const memoria = state.__percusionDeSeccion
      || (state.__percusionDeSeccion = { seccion: null, genero: null, desde: -1, prestamos: [] });
    const cambio = memoria.seccion !== claveSeccion || memoria.genero !== genero;
    if (cambio) {
      devolverPercusionPrestada(state);
      memoria.seccion = claveSeccion;
      memoria.genero = genero;
      memoria.desde = compas;
      transformarPercusion(state, genero, claveSeccion);
    } else if (compas === memoria.desde + 1) {
      transformarPercusion(state, genero, claveSeccion);
    }
  }

  window.PercusionDeSeccionEtnica = { aplicar: aplicarPercusionDeSeccion, permite: percusionPermite };
})();

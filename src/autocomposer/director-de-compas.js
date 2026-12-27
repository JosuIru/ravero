/**
 * DIRECTOR DE COMPÁS — quién toca y quién calla DENTRO del compás propio del género.
 * ============================================================================
 * Nació en el flamenco (07-30, validado a oído) y esto es su versión compartida, porque
 * el problema no es del flamenco: es de todo género con compás propio. El gobernador de
 * densidad global (gobernador-de-densidad.js) decide QUÉ VOCES entran en el arreglo; este
 * decide, dentro de la voz solista, QUÉ ATAQUES sobreviven en cada compás. Son dos capas
 * distintas: una gobierna la orquestación, esta el fraseo.
 *
 * QUÉ HACE. Agrupa la línea por compases y en cada uno puntúa cada ataque por:
 *   · cercanía a los ACENTOS DEL CICLO (el dato que cada género aporta: los acentos del
 *     palo en flamenco, el Dum del iqa en árabe, los pulsos del aksak en balcánica, los
 *     pulsos fuertes en celta),
 *   · duración (una nota larga es estructura, no relleno),
 *   · si es el REMATE del compás de cadencia,
 *   · y castiga las notas de gracia y lo que cae lejos de los acentos.
 * Se queda con los mejores hasta el tope del compás, y en el compás de cadencia SIEMPRE
 * salva la última nota estructural: si la densidad se la lleva, la frase no cierra.
 *
 * POR QUÉ ESTO Y NO UN FILTRO DE DENSIDAD. Un tope tonto ("máximo N notas") recorta por
 * orden de llegada y se lleva justo el remate; y quitar notas de gracia por ser flojas
 * mata el adorno, que es donde vive el carácter. Aquí la gracia se castiga PERO puede
 * ganar si cae en un acento, y lo que se cae primero es el relleno entre acentos.
 *
 * LO QUE NO HACE: no transporta, no cuantiza y no añade nada. Solo QUITA ataques y modula
 * velocity/duración. Cualquier corrección de altura pertenece al idioma del género.
 *
 * Knob global: window.DIRECTOR_DE_COMPAS = false lo apaga en todos los géneros (cada
 * idioma mantiene además el suyo: FLAMENCO_DIRECTOR, CELTA_DIRECTOR…).
 */
(function () {
  'use strict';

  // Mismo hash que usaba el director del flamenco: determinista por (compás, índice) para
  // que dos corridas del mismo clip den la misma criba — si no, el clip no es verificable.
  function hash100(seed, indice) {
    let x = (seed * 2654435761 + indice * 40503) >>> 0;
    x ^= x >>> 13;
    return (x >>> 0) % 100;
  }

  // Fase macro del arreglo traducida a las tres intenciones que le importan a un director:
  // el valle respira, la subida aprieta, la cima remata. Se mira el nombre CRUDO y también
  // la clave normalizada, porque los géneros de banda usan una y el AutoDJ infinito la otra.
  function faseMacroDelArreglo() {
    const estado = window.state || {};
    const raw = String(estado.autoComposerMacroPhase || estado.autoComposerBandSection || '').toLowerCase();
    const seccion = (typeof window.getAutoComposerSectionKey === 'function')
      ? String(window.getAutoComposerSectionKey(raw) || raw).toLowerCase()
      : raw;
    const enCualquiera = (patron) => patron.test(raw) || patron.test(seccion);
    return {
      raw,
      seccion,
      valle: enCualquiera(/intro|outro|break|breakdown|bridge/),
      subida: enCualquiera(/build|prechorus|rise|tension/),
      cima: enCualquiera(/chorus|drop|peak|final|climax/),
    };
  }

  // EL ADORNO VA CON SU NOTA (2026-12-26, opción `graciaConSuNota`). El mordente o el trino que el idioma pega a una
  // nota —mismo paso, a medio paso de reloj— no es otro ataque del compás: no cambia el ritmo que se oye, así que
  // no debe competir por el tope ni caerse solo. Medido en balcánica: lo que el tope quitaba (8-10 % de las notas)
  // eran casi todo adornos de notas que sí se quedaban. Con la opción, el adorno no cuenta y sigue la suerte de
  // su nota; la gracia suelta, sin nota en su paso, se criba como siempre.
  function adornosConSuNota(puntuadas) {
    const notaPrincipalDe = new Map();
    for (const entry of puntuadas) {
      if (!entry.esGracia || entry.nota.__gesto != null) continue;
      const principal = puntuadas.find((otra) => otra !== entry && !otra.esGracia && otra.local === entry.local);
      if (principal) notaPrincipalDe.set(entry.nota, principal.nota);
    }
    return notaPrincipalDe;
  }

  /**
   * @param {Array} notas  línea del solista (se devuelve una lista NUEVA; las notas se mutan)
   * @param {Object} opciones
   *   acentos:               pasos del compás donde apoya el ciclo. SIN esto no hay director
   *                          (en un taqsim árabe, p.ej., la melodía es libre: no hay ciclo).
   *   stepsPerBar:           pasos por compás (default window.STEPS o 16)
   *   startBar:              compás MUSICAL del primer compás de la línea (para la cadencia)
   *   seed:                  semilla determinista
   *   maxAtaques:            tope de ataques por compás antes de los ajustes de fase
   *   respiracionFinal:      pasos del final del compás de cadencia que son "aire"
   *   penalizaGracia:        cuánto castiga ser nota de gracia
   *   penalizaFueraDeAcento: cuánto castiga caer lejos de los acentos
   *   graciaVelMax:          velocity máxima para considerar una nota "de gracia"
   *   publicarOnsets:        publicar los ataques fuertes en state.autoComposerLeadOnsets
   *   minimoNotas:           por debajo de esto no se criba (una línea corta ya es escasa)
   *   graciaConSuNota:       el adorno pegado a una nota (mismo paso) no cuenta en el tope y sigue la suerte de su nota
   */
  function aplicarDirectorDeCompas(notas, opciones) {
    const opts = opciones || {};
    const acentos = Array.isArray(opts.acentos) ? opts.acentos.filter((n) => Number.isFinite(Number(n))) : [];
    const minimoNotas = Number.isFinite(Number(opts.minimoNotas)) ? Number(opts.minimoNotas) : 4;
    if (window.DIRECTOR_DE_COMPAS === false) return notas;
    if (!Array.isArray(notas) || notas.length < minimoNotas || !acentos.length) return notas;

    const SPB = Math.max(4, Math.round(Number(opts.stepsPerBar) || Number(window.STEPS) || 16));
    const startBar = Math.max(0, Math.round(Number(opts.startBar) || 0));
    const seed = Math.abs(Math.round(Number(opts.seed) || 0)) % 997;
    const graciaVelMax = Number.isFinite(Number(opts.graciaVelMax)) ? Number(opts.graciaVelMax) : 72;
    const penalizaGracia = Number.isFinite(Number(opts.penalizaGracia)) ? Number(opts.penalizaGracia) : 8;
    const penalizaFueraDeAcento = Number.isFinite(Number(opts.penalizaFueraDeAcento))
      ? Number(opts.penalizaFueraDeAcento) : 4;
    const faseMacro = faseMacroDelArreglo();
    const maxAtaquesPorCompas = Math.max(3,
      (Number.isFinite(Number(opts.maxAtaques)) ? Number(opts.maxAtaques) : 6)
      + (faseMacro.cima ? 1 : 0)
      - (faseMacro.valle ? 2 : 0)
    );
    const respiracionFinal = (Number.isFinite(Number(opts.respiracionFinal)) ? Number(opts.respiracionFinal) : 3)
      + (faseMacro.valle ? 1 : 0);
    // "Cerca" = el propio acento o un paso a cada lado, con la vuelta al compás incluida:
    // el ataque que se adelanta al primer acento pertenece a ese acento, no al hueco previo.
    //
    // PERO la tolerancia se aprieta cuando el ciclo es DENSO. Medido con el iqa maqsum
    // (Dum en 0-3-6-8-11-14): su halo de ±1 cubre los 16 pasos del compás, así que "cerca
    // de acento" era verdad SIEMPRE — el bonus se lo llevaba todo, el castigo no se
    // aplicaba nunca y el director quedaba reducido a un tope de densidad, sin relieve
    // (medido: velocity idéntica dentro y fuera del acento). Cuando el halo tapa
    // prácticamente el compás entero, la única lectura útil es el golpe EXACTO.
    // El umbral está puesto para que un compás de 12 flamenco (halo del 81%) conserve su
    // ±1 de siempre, que es lo que validó el oído.
    const halo = new Set();
    for (const a of acentos) {
      for (let d = -1; d <= 1; d += 1) halo.add((((Math.round(a) + d) % SPB) + SPB) % SPB);
    }
    const cicloDenso = halo.size >= Math.ceil(SPB * 0.95);
    const tolerancia = cicloDenso ? 0 : 1;
    const cercaDeAcento = (step) => acentos.some((a) => {
      const d = ((step - a) % SPB + SPB) % SPB;
      return d <= tolerancia || d >= SPB - tolerancia;
    });

    const copia = notas
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .map((n, idx) => ({ ...n, __idx: idx }))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));

    const porCompas = new Map();
    for (const nota of copia) {
      const step = Math.max(0, Math.round(Number(nota.startStep) || 0));
      const barLocal = Math.floor(step / SPB);
      if (!porCompas.has(barLocal)) porCompas.set(barLocal, []);
      porCompas.get(barLocal).push(nota);
    }

    const salida = [];
    for (const [barLocal, grupo] of porCompas.entries()) {
      const absBar = startBar + barLocal;
      // Frase de cuatro compases: el 3º (índice 2) es el de más empuje y el 4º cierra.
      const fase4 = absBar % 4;
      const esCadencia = fase4 === 3;
      // UN GESTO ES UN ATAQUE, NO DIEZ (2026-12-26, flamenco: «un flamenquista virtuoso tocaría más»). Una carrera de
      // picado, un trémolo o un arpegio son UNA decisión del músico hecha de muchas notas; contadas una a una, el tope se
      // llevaba la mitad y lo que quedaba no era ni carrera ni cante (medido en una soleá: 60 compases, ninguno con más
      // de 6 notas, mediana 4, aunque el generador escribía carreras de 16). Las notas que el idioma del género marca
      // con `__gesto` pasan enteras y cada gesto gasta DOS ataques del compás: al lado de una carrera, el cante se
      // aprieta. Quien no marca nada (celta, árabe, balcánica) se queda exactamente como estaba.
      const gestosDelCompas = new Set(grupo.filter((nota) => nota.__gesto != null).map((nota) => nota.__gesto));
      const limite = Math.max(gestosDelCompas.size ? 2 : 3,
        maxAtaquesPorCompas + (fase4 === 2 ? 1 : 0) - (esCadencia ? 1 : 0) - gestosDelCompas.size * 2);
      const puntuadas = grupo.map((nota) => {
        const step = Math.max(0, Math.round(Number(nota.startStep) || 0));
        const local = ((step % SPB) + SPB) % SPB;
        const dur = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
        const vel = Math.round(Number(nota.velocity) || 70);
        const esGracia = dur <= 1 && Number.isFinite(Number(nota.microShift)) && vel <= graciaVelMax;
        const remate = esCadencia && local >= SPB - respiracionFinal;
        let score = vel;
        if (cercaDeAcento(local)) score += 32;
        if (dur >= 3) score += 18;
        if (remate) score += 22;
        if (faseMacro.cima && remate) score += 12;
        if (faseMacro.subida && fase4 === 2 && cercaDeAcento(local)) score += 8;
        if (faseMacro.valle && esGracia) score -= 10;
        if (esGracia) score -= penalizaGracia;
        if (local > 1 && local < SPB - respiracionFinal && !cercaDeAcento(local)) score -= penalizaFueraDeAcento;
        score += (hash100(seed + absBar, nota.__idx || 0) % 7) - 3;
        return { nota, score, local, remate, esGracia };
      });
      const notaPrincipalDe = opts.graciaConSuNota === true ? adornosConSuNota(puntuadas) : new Map();
      const mantener = new Set();
      puntuadas
        .filter((entry) => entry.nota.__gesto == null && !notaPrincipalDe.has(entry.nota))
        .sort((a, b) => b.score - a.score)
        .slice(0, limite)
        .forEach((entry) => mantener.add(entry.nota));
      for (const entry of puntuadas) if (entry.nota.__gesto != null) mantener.add(entry.nota);
      // La última nota estructural de la cadencia se salva siempre: es el cierre de la
      // frase, y sin ella el compás se queda con la puerta abierta.
      if (esCadencia) {
        const estructurales = puntuadas
          .filter((entry) => !entry.esGracia)
          .sort((a, b) => b.local - a.local);
        if (estructurales[0]) mantener.add(estructurales[0].nota);
      }
      for (const [gracia, principal] of notaPrincipalDe) if (mantener.has(principal)) mantener.add(gracia);

      for (const entry of puntuadas) {
        if (!mantener.has(entry.nota)) continue;
        const nota = entry.nota;
        delete nota.__idx;
        delete nota.__gesto;
        const dur = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
        const vel = Math.round(Number(nota.velocity) || 70);
        const local = entry.local;
        let factor = entry.remate ? 1.12
          : (cercaDeAcento(local) ? 1.08
          : (entry.esGracia ? 0.82 : 0.94));
        if (faseMacro.valle) factor *= entry.remate ? 0.98 : 0.88;
        if (faseMacro.cima && entry.remate) factor *= 1.07;
        if (faseMacro.subida && cercaDeAcento(local) && !entry.esGracia) factor *= 1.03;
        nota.velocity = Math.max(16, Math.min(124, Math.round(vel * factor)));
        // El aire del final de la cadencia es real: la nota no se cuela en el compás siguiente.
        if (esCadencia && local >= SPB - respiracionFinal && dur > 1) {
          nota.durationSteps = Math.max(1, Math.min(dur, SPB - local));
        }
        salida.push(nota);
      }
    }

    salida.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    // Los ataques FUERTES se publican para que el acompañamiento los respete (el rasgueo
    // que no pisa la falseta). Solo informa; quien los lee decide.
    if (opts.publicarOnsets !== false && window.state && salida.length) {
      const ataquesFuertes = salida
        .filter((nota) => (Number(nota.velocity) || 0) >= 66 || (Number(nota.durationSteps) || 1) >= 2);
      window.state.autoComposerLeadOnsets = ataquesFuertes
        .map((nota) => ((Math.round(Number(nota.startStep) || 0) % SPB) + SPB) % SPB)
        .filter((step, idx, arr) => arr.indexOf(step) === idx);
      // POR COMPÁS (2026-07-31, oído: "el rasgueo no empatiza con las otras guitarras"):
      // el set plano de arriba COLAPSA todos los compases del clip en uno (startStep %
      // SPB) — una falseta con picado en un compás y cadencia en otro publica la UNIÓN
      // de sus ataques como un compás promedio QUE NO EXISTE, y el acompañamiento cede
      // donde el lead tocó en otro compás y pisa donde canta ahora. Aquí va el detalle
      // real, indexado por compás MUSICAL (base = startBar del caller); el plano queda
      // como legacy para los lectores que no distinguen compases. Solo se publica con
      // base fiable — sin startBar el detalle desalinearía en vez de afinar.
      if (Number.isFinite(Number(opts.startBar))) {
        const compasesDeOnsets = [];
        for (const nota of ataquesFuertes) {
          const pasoAbsoluto = Math.max(0, Math.round(Number(nota.startStep) || 0));
          const compasLocal = Math.floor(pasoAbsoluto / SPB);
          const pasoLocal = pasoAbsoluto % SPB;
          if (!compasesDeOnsets[compasLocal]) compasesDeOnsets[compasLocal] = [];
          if (!compasesDeOnsets[compasLocal].includes(pasoLocal)) compasesDeOnsets[compasLocal].push(pasoLocal);
        }
        window.state.autoComposerLeadOnsetsPorCompas = {
          base: startBar,
          compases: compasesDeOnsets.map((compas) => compas || []),
        };
      }
    }
    return salida.length ? salida : notas;
  }

  /**
   * LO QUE ES UN SOLO GESTO (2026-12-26). Marca con `__gesto` las rachas de la línea para que el director las deje pasar
   * enteras: una carrera es UNA decisión del músico, y recortada a los «mejores» ataques no queda ni carrera ni canto.
   * Nació en el flamenco y la medida fue la misma en árabe (de 71 compases escritos con diez notas o más no sobrevivía
   * ninguno; el tope se llevaba el 38 % de las notas) y en balcánica (108 carreras, ninguna entera).
   * `reglas`: [[salto, minimo], …] — una racha son `minimo` notas seguidas o más, cada una a `salto` pasos de la
   * anterior (con salto 1 vale también el mismo paso: las fusas a medio paso). No pisa las marcas que ya traiga la línea.
   * `cabe(compas)`: opcional; si devuelve false para el compás (del clip) donde empieza la racha, no se marca y la
   * racha se criba como siempre. Quien llama debe quitar la marca si el director no llega a correr (limpiarGestos).
   */
  function marcarRachasComoGestos(notas, reglas, cabe) {
    if (!Array.isArray(notas)) return notas;
    const orden = notas.filter((nota) => nota && Number.isFinite(Number(nota.startStep)))
      .slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const pasosDelCompas = Math.max(4, Math.round(Number(window.STEPS) || 0));
    let siguienteGesto = 5000;
    for (const [salto, minimo] of (reglas || [[1, 6]])) {
      let desde = 0;
      for (let i = 1; i <= orden.length; i += 1) {
        const paso = i < orden.length ? (Number(orden[i].startStep) || 0) - (Number(orden[i - 1].startStep) || 0) : Infinity;
        if (salto === 1 ? (paso >= 0 && paso <= 1) : paso === salto) continue;
        const compasDeLaRacha = Math.floor((Number(orden[desde].startStep) || 0) / pasosDelCompas);
        if (i - desde >= minimo && (typeof cabe !== 'function' || cabe(compasDeLaRacha))) {
          siguienteGesto += 1;
          for (let k = desde; k < i; k += 1) if (orden[k].__gesto == null) orden[k].__gesto = siguienteGesto;
        }
        desde = i;
      }
    }
    return notas;
  }
  function limpiarGestos(notas) {
    if (Array.isArray(notas)) for (const nota of notas) if (nota) delete nota.__gesto;
    return notas;
  }

  window.aplicarDirectorDeCompas = aplicarDirectorDeCompas;
  // Cuelgan del propio director (no un global más): quien marca gestos es quien luego lo llama.
  aplicarDirectorDeCompas.gestos = { marcarRachas: marcarRachasComoGestos, limpiar: limpiarGestos };
  window.faseMacroDelArreglo = faseMacroDelArreglo;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[DirectorDeCompas] cargado');
})();

/**
 * EL ESCALOFRÍO — la nota que llega tarde a la cumbre del clímax (2026-10-11).
 * ============================================================================
 * Del porqué (conversación del 10-11, «¿qué hace que la música te ponga los pelos de punta?»): el
 * disparador de escalofrío que más se repite en la literatura (Sloboda 1991, Huron 2006) es la
 * APOYATURA — una nota ajena al acorde que pisa el tiempo fuerte y cede, por grado, a la nota que el
 * oído esperaba. El placer no está en la nota: está en la espera de la nota (Salimpoor 2011, la
 * dopamina de la anticipación). En el motor la apoyatura existía, pero al revés: la de
 * tension-ornaments es un roce de UN paso, la dispara la furia y cae donde cae. La del escalofrío es
 * lo contrario: larga, diatónica, en la CUMBRE de la frase y solo en el clímax.
 *
 * Dos formas, según el idioma del género:
 *   · EL SUSPIRO — llega desde ARRIBA (la nota de la escala por encima) y baja. El suspiro romántico,
 *     el «9 que cae en 8» del trance, la bossa de finales de los 50, la balada pop.
 *   · LA ESTIRADA — llega desde ABAJO y sube, como una cuerda que se estira o una voz que se arrastra
 *     hasta la nota: el bend de la guitarra de rock y de blues (un grado de escala) o el slide de la
 *     voz de soul y del jazz (un semitono, la sensible).
 *
 * Y nada de pegotes: la decisión es POR CANCIÓN y se reparte con una BARAJA DE SESIÓN («poder estar
 * doce horas escuchando y que no deje de sorprender», usuario 10-11). Cada canción recibe una carta —
 * suspiro corto o largo, estirada, o REPOSO— y dos canciones seguidas no repiten la misma. Encima, la
 * emoción decide si la canción la quiere: una canción tierna casi siempre, una de danza pocas veces, una
 * hipnótica nunca. La carta que no encaja con el idioma del género cede el turno a la siguiente que sí.
 * Lo que sale: entre la mitad y dos tercios de las canciones con escalofrío, nunca dos iguales seguidas,
 * y en cada una el gesto cae en UNA nota por frase, solo en la llegada del clímax (sus 8 primeros compases).
 *
 * La emoción también da FORMA al gesto, no solo la dosis: la tierna sostiene la apoyatura más de la
 * mitad de la nota y resuelve apagándose (el suspiro que se va); la épica la acentúa y resuelve
 * llena; la furia solo estira, corto, y llega con más fuerza de la que salió.
 *
 * DÓNDE NO: los géneros cuyo idioma tiene su propia ornamentación (flamenco, árabe, balcánica, celta),
 * los hipnóticos y de club (su emoción es el bucle que no resuelve), los de groove (reggae, funk,
 * hiphop: la cumbre ahí es rítmica) y los vamp sin solista. Una cara puede apagarlo con
 * `escalofrio: false` o pedir su forma con `escalofrio: 'suspiro' | 'estirada'`.
 *
 * Va tras EstribilloSube (la cumbre ya está a su altura definitiva) y antes de RegistroNegociado (el
 * acompañamiento se aparta de la apoyatura como de cualquier nota del solista).
 *
 * Knobs: window.ESCALOFRIO = false (apagado) · window.ESCALOFRIO_FORZAR = 'suspiro' | 'suspiro-largo' |
 *        'estirada' (esa carta en todas las canciones, para oírla) · window.ESCALOFRIO_DOSIS (0..2,
 *        escala la probabilidad por emoción).
 * Diagnóstico: window.Escalofrio.stats() · window.Escalofrio.cartaDeLaCancion() · .historial().
 */
(function () {
  'use strict';

  // ── EL IDIOMA: qué formas son del género y, en la estirada, desde dónde se llega ─────────────────
  // `estirada: 'grado'` = bend (la nota de la escala por debajo); `'semitono'` = slide desde la sensible.
  // `lagrima` solo donde hay sección de cuerda en el atril (pista `strings`): es la cuerda la que canta.
  const IDIOMA_POR_GENERO = {
    // Escrita: la apoyatura romántica ES el idioma.
    classical: { formas: ['suspiro', 'lagrima'] },
    orchestral: { formas: ['suspiro', 'lagrima'] },
    cinematic: { formas: ['suspiro', 'lagrima'] },
    // Canción: las dos; la voz de soul y gospel se arrastra por semitono.
    pop: { formas: ['suspiro', 'estirada', 'lagrima'], estirada: 'grado' },
    acustico: { formas: ['suspiro', 'estirada', 'lagrima'], estirada: 'grado' },
    country: { formas: ['suspiro', 'estirada', 'lagrima'], estirada: 'grado' },
    soul: { formas: ['suspiro', 'estirada', 'lagrima'], estirada: 'semitono' },
    gospel: { formas: ['suspiro', 'estirada', 'lagrima'], estirada: 'semitono' },
    rnb: { formas: ['suspiro', 'estirada', 'lagrima'], estirada: 'semitono' },
    // Guitarra solista: la cuerda que se estira.
    rock: { formas: ['estirada'], estirada: 'grado' },
    hardrock: { formas: ['estirada'], estirada: 'grado' },
    metal: { formas: ['estirada'], estirada: 'grado' },
    grunge: { formas: ['estirada'], estirada: 'grado' },
    funkrock: { formas: ['estirada'], estirada: 'grado' },
    blues: { formas: ['estirada'], estirada: 'grado' },
    // Armonía rica: la bossa suspira; el jazz llega por semitono de abajo.
    bossanova: { formas: ['suspiro', 'lagrima'] },
    jazz: { formas: ['estirada'], estirada: 'semitono' },
    gypsyswing: { formas: ['estirada'], estirada: 'semitono' },
    // Electrónica melódica: el 9 que cae en 8 sobre el supersaw.
    trance: { formas: ['suspiro'] },
    edm: { formas: ['suspiro', 'lagrima'] },
    synthwave: { formas: ['suspiro'] },
  };

  // ── LA EMOCIÓN: si la canción lo quiere, y con qué aliento ─────────────────────────────────────────
  // probabilidad = de que la canción tenga escalofrío; aliento = fracción de la nota que dura la
  // apoyatura; apoyo/resolucion = multiplicadores de velocidad de la apoyatura y de la nota a la que cede.
  const CARACTER = {
    tierna: { probabilidad: 0.7, aliento: 0.55, apoyo: 1.04, resolucion: 0.82, prefiere: ['suspiro', 'lagrima'] },
    epica: { probabilidad: 0.6, aliento: 0.45, apoyo: 1.1, resolucion: 0.96, prefiere: null },
    danza: { probabilidad: 0.3, aliento: 0.3, apoyo: 1.02, resolucion: 0.92, prefiere: ['suspiro'] },
    furia: { probabilidad: 0.35, aliento: 0.3, apoyo: 0.9, resolucion: 1.06, solo: 'estirada' },
    neutra: { probabilidad: 0.45, aliento: 0.45, apoyo: 1.05, resolucion: 0.9, prefiere: null },
  };
  // Vocabulario del motor (emoción sorteada, emoción de la cara, intención de la cara) → carácter.
  const CARACTER_DE = {
    amor: 'tierna', nostalgia: 'tierna', tristeza: 'tierna', lamento: 'tierna', melancolia: 'tierna',
    intima: 'tierna', aire: 'tierna', serenidad: 'tierna',
    esperanza: 'epica', asombro: 'epica', himno: 'epica', euforia: 'epica', epica: 'epica',
    alegria: 'danza', danza: 'danza', festiva: 'danza',
    furia: 'furia', agresividad: 'furia', visceral: 'furia',
    hipnotica: 'hipnotica', hipnotico: 'hipnotica',
    ansiedad: 'furia', osadia: 'danza', misterio: 'hipnotica', deseo: 'tierna',   // epica y euforia ya estaban arriba
  };

  // ── LA BARAJA DE SESIÓN ────────────────────────────────────────────────────────────────────────────
  // Dos cartas de reposo de nueve: además del dado de la emoción, la baraja deja canciones sin gesto
  // para que el escalofrío no se vuelva costumbre. `compasesPorNota` solo lo lee la lágrima.
  const CARTAS = Object.freeze([
    { nombre: 'suspiro', forma: 'suspiro', alientoMul: 1 },
    { nombre: 'suspiro-largo', forma: 'suspiro', alientoMul: 1.3 },
    { nombre: 'estirada', forma: 'estirada', alientoMul: 1 },
    { nombre: 'suspiro-breve', forma: 'suspiro', alientoMul: 0.7 },
    { nombre: 'estirada-larga', forma: 'estirada', alientoMul: 1.3 },
    { nombre: 'lagrima', forma: 'lagrima', alientoMul: 1, compasesPorNota: 1 },
    { nombre: 'lagrima-lenta', forma: 'lagrima', alientoMul: 1.3, compasesPorNota: 2 },
    { nombre: 'reposo', forma: null, alientoMul: 0 },
    { nombre: 'reposo', forma: null, alientoMul: 0 },
  ]);
  const COMPASES_DE_LLEGADA = 8;
  const PASOS_POR_TIEMPO = 4;
  const TECHO_SIN_ATRIL = 88;
  const SOLISTAS = /^(lead|melody|guitar_lead)$/;
  const contadores = { clips: 0, gestos: 0, sinCumbre: 0, cumbreDelTema: 0, sinAcordes: 0, porForma: { suspiro: 0, estirada: 0, lagrima: 0 } };

  // Mulberry32: el mismo orden de baraja para la misma época, sin Math.random (la canción se puede repetir).
  // Es el de Semillas, el dueño único del azar sembrado (misma secuencia, comprobado 2026-10-13).
  function generadorDesde(semilla) { return window.Semillas.mulberry32(semilla); }
  function hashUnitario(numero, sal) {
    let mezclado = ((Math.abs(Number(numero) || 0) + 1) * 2654435761 + sal * 40503) >>> 0;
    mezclado ^= mezclado >>> 13;
    mezclado = (mezclado * 1274126177) >>> 0;
    mezclado ^= mezclado >>> 16;
    return (mezclado >>> 0) / 4294967296;
  }

  // Cada época baraja las nueve cartas; la última de una época no puede ser la primera de la siguiente.
  const barajasPorEpoca = [];
  function barajaDeLaEpoca(epoca) {
    while (barajasPorEpoca.length <= epoca) {
      const numeroDeEpoca = barajasPorEpoca.length;
      const azar = generadorDesde(0x5EC0F + numeroDeEpoca * 7919);
      const orden = CARTAS.slice();
      for (let posicion = orden.length - 1; posicion > 0; posicion -= 1) {
        const otra = Math.floor(azar() * (posicion + 1));
        [orden[posicion], orden[otra]] = [orden[otra], orden[posicion]];
      }
      const anterior = barajasPorEpoca[numeroDeEpoca - 1];
      if (anterior && anterior[anterior.length - 1].nombre === orden[0].nombre) orden.push(orden.shift());
      barajasPorEpoca.push(orden);
    }
    return barajasPorEpoca[epoca];
  }
  // La primera canción que pregunta es la carta 0: la baraja empieza entera aunque el contador venga de
  // otra sesión (localStorage), como en la baraja de sorpresas.
  let contadorInicial = null;
  // La carta con gesto que sonó en la canción anterior: la que no encaja cede el turno a la siguiente, y
  // sin esta memoria dos canciones seguidas podían caer en la misma (medido: 3 de 200).
  const gestoPorCancion = new Map();
  function cartaEnPosicion(posicion) {
    const epoca = Math.floor(posicion / CARTAS.length);
    return barajaDeLaEpoca(epoca)[posicion % CARTAS.length];
  }

  function recetaViva() {
    if (typeof window.getActiveSongRecipe === 'function') {
      try { return window.getActiveSongRecipe(); } catch (e) { window.RedDeFallos?.avisar(e, 'Escalofrio.recetaViva'); }
    }
    return ((window.state || {}).autoComposerSongRecipe) || null;
  }

  // La cara manda sobre el sorteo, como en el director emocional: emoción declarada, luego su intención,
  // luego la emoción que EmotionEngine sorteó para la canción.
  function caracterDeLaCancion(receta) {
    const candidatas = [receta && receta.emocion, receta && receta.intencion, (window.state || {}).autoComposerSongEmotion];
    for (const candidata of candidatas) {
      const caracter = CARACTER_DE[String(candidata || '').toLowerCase()];
      if (caracter) return caracter;
    }
    return 'neutra';
  }

  /** La decisión de ESTA canción (pura y cacheada por contador y género). */
  let decisionEnCache = null;
  function cartaDeLaCancion() {
    const state = window.state || {};
    const contador = Math.round(Number(state.autoComposerSongCounter) || 0);
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const receta = recetaViva();
    const cara = String((receta && (receta.name || receta.subgenre)) || '');
    // Los knobs entran en la clave: cambiar ESCALOFRIO_FORZAR desde la consola se oye en el clip siguiente,
    // no en la canción siguiente (el A/B a oído se hace dentro de la misma canción).
    const knobs = [window.ESCALOFRIO, window.ESCALOFRIO_FORZAR, window.ESCALOFRIO_DOSIS].join('|');
    if (decisionEnCache && decisionEnCache.contador === contador && decisionEnCache.genero === genero
      && decisionEnCache.cara === cara && decisionEnCache.knobs === knobs) return decisionEnCache;
    const decision = { contador, genero, cara, knobs, carta: 'reposo', forma: null, motivo: '' };
    decisionEnCache = decision;
    const idioma = IDIOMA_POR_GENERO[genero];
    if (window.ESCALOFRIO === false) { decision.motivo = 'apagado'; return decision; }
    if (!idioma) { decision.motivo = 'no es del idioma del género'; return decision; }
    if (receta && receta.escalofrio === false) { decision.motivo = 'la cara no lo quiere'; return decision; }
    const caracterNombre = caracterDeLaCancion(receta);
    decision.caracter = caracterNombre;
    if (caracterNombre === 'hipnotica') { decision.motivo = 'canción hipnótica'; return decision; }
    const caracter = CARACTER[caracterNombre] || CARACTER.neutra;
    // Formas posibles: las del idioma, la que la furia admite, la que la cara pide.
    let formasPosibles = idioma.formas.filter((forma) => !caracter.solo || forma === caracter.solo);
    const formaDeLaCara = receta && typeof receta.escalofrio === 'string' ? receta.escalofrio.toLowerCase() : null;
    if (formaDeLaCara && idioma.formas.includes(formaDeLaCara)) formasPosibles = [formaDeLaCara];
    if (!formasPosibles.length) { decision.motivo = 'el carácter no casa con el idioma'; return decision; }

    // LA CARTA DE LA CANCIÓN (2026-10-15): donde el plan reparte la idea del cuerpo, el escalofrío suena si es SU
    // idea —siempre, saltándose el dado de la emoción y la carta de reposo— y calla si es otra.
    const ideaDelCuerpo = window.PlanDeCancion?.actual?.()?.ideaDelCuerpo || null;
    if (ideaDelCuerpo && ideaDelCuerpo !== 'escalofrio' && !window.ESCALOFRIO_FORZAR) {
      decision.motivo = 'la idea de esta canción es otra';
      return decision;
    }
    const porLaCarta = ideaDelCuerpo === 'escalofrio';
    const forzada = CARTAS.find((carta) => carta.nombre === String(window.ESCALOFRIO_FORZAR || '').toLowerCase());
    let carta = null;
    if (forzada) {
      carta = forzada;
    } else {
      const dosis = Number.isFinite(Number(window.ESCALOFRIO_DOSIS)) ? Math.max(0, Math.min(2, Number(window.ESCALOFRIO_DOSIS))) : 1;
      if (!porLaCarta && hashUnitario(contador, genero.length * 31 + 7) >= Math.min(1, caracter.probabilidad * dosis)) {
        decision.motivo = 'la emoción no lo pide en esta canción';
        return decision;
      }
      if (contadorInicial === null) contadorInicial = contador;
      const posicion = Math.abs(contador - contadorInicial);
      // La carta que no encaja cede el turno a la siguiente que sí; si la que encaja es reposo, reposo.
      // La preferencia del carácter (la tierna suspira) se respeta saltando UNA carta como mucho.
      for (let salto = 0; salto < CARTAS.length && !carta; salto += 1) {
        const candidata = cartaEnPosicion(posicion + salto);
        if (!candidata.forma) { if (salto === 0 && !porLaCarta) carta = candidata; continue; }
        if (!formasPosibles.includes(candidata.forma)) continue;
        if (gestoPorCancion.get(contador - 1) === candidata.nombre) continue;
        const prefiereOtra = Array.isArray(caracter.prefiere) && !caracter.prefiere.includes(candidata.forma)
          && caracter.prefiere.some((forma) => formasPosibles.includes(forma)) && salto === 0;
        if (prefiereOtra) continue;
        carta = candidata;
      }
    }
    if (!carta || !carta.forma || !formasPosibles.includes(carta.forma)) {
      decision.carta = 'reposo';
      decision.motivo = 'carta de reposo';
      return decision;
    }
    gestoPorCancion.set(contador, carta.nombre);
    Object.assign(decision, {
      carta: carta.nombre,
      forma: carta.forma,
      estirada: idioma.estirada || 'grado',
      aliento: Math.min(0.7, caracter.aliento * carta.alientoMul),
      compasesPorNota: carta.compasesPorNota || 1,
      apoyo: caracter.apoyo,
      resolucion: caracter.resolucion,
      motivo: 'escalofrío ' + caracterNombre,
    });
    if (window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.recordLayerEvents === 'function') {
      window.AutoDJCompositionTrace.recordLayerEvents('Escalofrio', 1, { section: carta.nombre + ':' + caracterNombre });
    }
    return decision;
  }

  // ── EL CLÍMAX: su llegada, en el reloj musical del plan de canción ────────────────────────────────
  function ventanaDeLlegada() {
    const plan = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    // Con carta de canción (I3, 2026-10-15), en el pico de SU idea —el último—, no en el de mayor energía: el primer
    // drop es de la carta de llegada, y si el clímax caía ahí el escalofrío la pisaba (medido: 0 compases).
    const deLaCarta = plan && plan.ideaDelCuerpo === 'escalofrio' && plan.ideaPico ? plan.ideaPico : null;
    if (deLaCarta) return { desde: deLaCarta.desde, hasta: Math.min(deLaCarta.hasta, deLaCarta.desde + COMPASES_DE_LLEGADA - 1) };
    if (!plan || !Number.isFinite(plan.climaxEnBar) || !Array.isArray(plan.segmentos)) return null;
    const segmento = plan.segmentos.find((tramo) => tramo.desde === plan.climaxEnBar);
    if (!segmento) return null;
    return { desde: segmento.desde, hasta: Math.min(segmento.hasta, segmento.desde + COMPASES_DE_LLEGADA - 1) };
  }
  function compasMusical(compas) {
    return typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(compas) : compas;
  }

  const claseDeAltura = (altura) => ((Math.round(altura) % 12) + 12) % 12;
  function vecinaDeEscala(altura, clasesDeEscala, direccion) {
    for (let salto = 1; salto <= 3; salto += 1) {
      const candidata = altura + direccion * salto;
      if (clasesDeEscala.has(claseDeAltura(candidata))) return candidata;
    }
    return null;
  }

  // Las primeras notas de cada cita del tema son su huella (song-theme.js, inyeccionSigueContando): si
  // la apoyatura moviera una, el tema se daría por perdido y se reinyectaría. Esas no se tocan.
  function notasDeHuellaDelTema(midiClip) {
    const sello = midiClip.__songThemeProtegido;
    const intocables = new Set();
    if (!sello || !Array.isArray(sello.ventanas)) return intocables;
    const ordenadas = midiClip.notes.slice().sort((notaA, notaB) => (Number(notaA.startStep) || 0) - (Number(notaB.startStep) || 0));
    for (const [desde] of sello.ventanas) {
      ordenadas.filter((nota) => (Number(nota.startStep) || 0) >= Number(desde)).slice(0, 4).forEach((nota) => intocables.add(nota));
    }
    return intocables;
  }

  // ── LA LÁGRIMA: la cuerda que se pone a cantar ────────────────────────────────────────────────────
  // En la llegada del clímax la sección de cuerda deja de ser colchón y canta UNA línea lenta y ligada
  // en lo alto de su atril (por debajo del solista: encima quedaría en la zona donde el violín «hace
  // daño», oído 08-23): una nota por compás (o por dos, la lenta), la del acorde más cercana a la anterior
  // —la línea se mueve lo menos posible, como una voz—, y la primera entra por una apoyatura. Crece en
  // dinámica hasta el final de la llegada: la entrada de una voz nueva y el crescendo son dos de los
  // disparadores de escalofrío (Sloboda). Las notas del colchón que rozarían la línea (a ≤ 2 semitonos
  // mientras suena) se apartan; el resto del acorde se queda debajo sosteniendo la armonía.
  function aplicarLagrima(clip, midiClip, decision, llegada) {
    const pasosPorCompas = window.STEPS || 16;
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    const escala = window.FuerteEsAcorde && typeof window.FuerteEsAcorde.escalaViva === 'function' ? window.FuerteEsAcorde.escalaViva() : null;
    if (!raices || !raices.length || !escala) { contadores.sinAcordes += 1; return; }
    const atril = (((window.UtilesDeClipMidi || {}).REGISTRO_POR_GENERO_Y_ATRIL || {})[decision.genero] || {}).strings;
    if (!Array.isArray(atril)) return;
    const techo = atril[1];
    const suelo = Math.max(atril[0], techo - 9);
    const compasesDelClip = Math.max(1, Math.round(Number(clip.durationBars) || raices.length || 1));
    const notasDelClip = midiClip.notes.filter((nota) => nota && Number.isFinite(Number(nota.pitch)));
    const velocidadMedia = notasDelClip.length
      ? notasDelClip.reduce((suma, nota) => suma + (Number(nota.velocity) || 80), 0) / notasDelClip.length : 80;
    const linea = [];
    let alturaAnterior = null;
    for (let compasDelClip = 0; compasDelClip < compasesDelClip; compasDelClip += 1) {
      const compas = compasMusical(compasInicial + compasDelClip);
      if (compas < llegada.desde || compas > llegada.hasta) continue;
      const desdeLaLlegada = compas - llegada.desde;
      if (desdeLaLlegada % decision.compasesPorNota !== 0) continue;
      const raiz = Number(raices[Math.min(compasDelClip, raices.length - 1)]);
      if (!Number.isFinite(raiz)) continue;
      const acorde = window.FuerteEsAcorde.acordeReal(raiz, escala);
      const candidatas = [];
      for (let altura = suelo; altura <= techo; altura += 1) if (acorde.has(claseDeAltura(altura))) candidatas.push(altura);
      if (!candidatas.length) continue;
      // La primera nota de la línea, arriba (la voz ENTRA por encima del colchón). Las demás: la del acorde
      // más cercana que NO repita la anterior — una voz que canta se mueve por paso; la que se queda en la
      // nota común es un pedal (medido en el primer borrador: Do-Do-Do-Si). Si el acorde no ofrece otra a
      // menos de una cuarta, se queda. En el empate, hacia arriba: la línea sube con el crescendo.
      const referencia = alturaAnterior === null ? techo : alturaAnterior;
      const distancia = (altura) => Math.abs(altura - referencia);
      const otras = alturaAnterior === null ? candidatas : candidatas.filter((altura) => altura !== alturaAnterior && distancia(altura) <= 5);
      const elegibles = otras.length ? otras : candidatas;
      elegibles.sort((alturaA, alturaB) => distancia(alturaA) - distancia(alturaB) || alturaB - alturaA);
      const altura = elegibles[0];
      // Ligada mientras el acorde no cambie, como mucho lo que pide la carta; nunca más allá del clip ni de la llegada.
      let compasesSostenidos = 1;
      while (compasesSostenidos < decision.compasesPorNota && compasDelClip + compasesSostenidos < compasesDelClip
        && compas + compasesSostenidos <= llegada.hasta
        && Number(raices[Math.min(compasDelClip + compasesSostenidos, raices.length - 1)]) === raiz) compasesSostenidos += 1;
      const crecimiento = Math.min(1, desdeLaLlegada / Math.max(1, llegada.hasta - llegada.desde));
      linea.push({
        pitch: altura,
        startStep: compasDelClip * pasosPorCompas,
        durationSteps: compasesSostenidos * pasosPorCompas,
        // Entra por encima de la media del colchón y crece: una voz que canta tiene que oírse sobre el colchón.
        velocity: Math.max(1, Math.min(127, Math.round(velocidadMedia * (0.86 + 0.22 * crecimiento)))),
        acorde,
      });
      alturaAnterior = altura;
    }
    if (!linea.length) return;
    // La entrada: si la línea empieza en el primer compás de la llegada, su primera nota llega por apoyatura.
    const primera = linea[0];
    const notasNuevas = [];
    const entraEnLaLlegada = compasMusical(compasInicial + Math.floor(primera.startStep / pasosPorCompas)) === llegada.desde;
    const alturaApoyatura = vecinaDeEscala(primera.pitch, escala.pcs, +1);
    const pasosDeApoyatura = Math.max(2, Math.round(PASOS_POR_TIEMPO * 2 * decision.aliento));
    if (entraEnLaLlegada && Number.isFinite(alturaApoyatura) && !primera.acorde.has(claseDeAltura(alturaApoyatura))
      && alturaApoyatura <= techo + 2 && primera.durationSteps - pasosDeApoyatura >= PASOS_POR_TIEMPO) {
      notasNuevas.push({ pitch: alturaApoyatura, startStep: primera.startStep, durationSteps: pasosDeApoyatura,
        velocity: Math.max(1, Math.min(127, Math.round(primera.velocity * decision.apoyo))), __escalofrio: 'lagrima-apoyatura' });
      primera.startStep += pasosDeApoyatura;
      primera.durationSteps -= pasosDeApoyatura;
      // La línea sigue después de resolver: la nota cede apenas, no se apaga como el suspiro del solista.
      primera.velocity = Math.max(1, Math.round(primera.velocity * 0.94));
    }
    for (const nota of linea) {
      notasNuevas.push({ pitch: nota.pitch, startStep: nota.startStep, durationSteps: nota.durationSteps, velocity: nota.velocity, __escalofrio: 'lagrima' });
    }
    // El colchón se aparta de la voz: fuera las notas que la rozarían (≤ 2 semitonos, en unísono incluido) mientras suena.
    const seSolapan = (notaA, notaB) => (Number(notaA.startStep) || 0) < notaB.startStep + notaB.durationSteps
      && notaB.startStep < (Number(notaA.startStep) || 0) + (Number(notaA.durationSteps) || 0);
    midiClip.notes = midiClip.notes.filter((nota) => !notasNuevas.some((nueva) => seSolapan(nota, nueva)
      && Math.abs(Number(nota.pitch) - nueva.pitch) <= 2));
    midiClip.notes.push(...notasNuevas);
    midiClip.notes.sort((notaA, notaB) => (Number(notaA.startStep) || 0) - (Number(notaB.startStep) || 0));
    contadores.gestos += 1;
    contadores.porForma.lagrima += 1;
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { escalofrio: decision.carta });
  }

  function aplicar(clip) {
    if (window.ESCALOFRIO === false || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    const esSolista = SOLISTAS.test(pista);
    if (!esSolista && pista !== 'strings') return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    if (midiClip.notes.some((nota) => nota && nota.__escalofrio)) return;   // ya tiene su gesto (re-refresh)
    const decision = cartaDeLaCancion();
    if (!decision.forma) return;
    const llegada = ventanaDeLlegada();
    if (!llegada) return;
    if (decision.forma === 'lagrima') { if (!esSolista) aplicarLagrima(clip, midiClip, decision, llegada); return; }
    if (!esSolista || midiClip.notes.length < 3) return;
    const pasosPorCompas = window.STEPS || 16;
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    const compasDeNota = (nota) => compasMusical(compasInicial + Math.floor(Math.max(0, Number(nota.startStep) || 0) / pasosPorCompas));
    const enLaLlegada = midiClip.notes.filter((nota) => {
      const compas = compasDeNota(nota);
      return compas >= llegada.desde && compas <= llegada.hasta;
    });
    if (!enLaLlegada.length) return;
    contadores.clips += 1;

    // LA CUMBRE: la nota más alta de la frase que tenga sitio para el gesto — en tiempo, de un tiempo o
    // más, y por encima de la mediana del clip (una nota larga del fondo de la frase no es cumbre).
    const alturas = midiClip.notes.map((nota) => Number(nota.pitch)).filter(Number.isFinite).sort((alturaA, alturaB) => alturaA - alturaB);
    const mediana = alturas[Math.floor(alturas.length / 2)];
    const intocables = notasDeHuellaDelTema(midiClip);
    const candidatas = enLaLlegada.filter((nota) => Number(nota.durationSteps) >= PASOS_POR_TIEMPO
      && (Number(nota.startStep) || 0) % PASOS_POR_TIEMPO === 0 && Number(nota.pitch) > mediana);
    candidatas.sort((notaA, notaB) => (Number(notaB.pitch) - Number(notaA.pitch)) || (Number(notaA.startStep) - Number(notaB.startStep)));
    const cumbre = candidatas[0];
    if (!cumbre) { contadores.sinCumbre += 1; return; }
    if (intocables.has(cumbre)) { contadores.cumbreDelTema += 1; return; }

    // La cumbre tiene que ser nota del acorde (la apoyatura resuelve en consonancia) y la apoyatura,
    // ajena a él: si no, no hay roce que resolver y el gesto no es un gesto.
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    const escala = window.FuerteEsAcorde && typeof window.FuerteEsAcorde.escalaViva === 'function' ? window.FuerteEsAcorde.escalaViva() : null;
    if (!raices || !raices.length || !escala) { contadores.sinAcordes += 1; return; }
    const compasDelClip = Math.floor((Number(cumbre.startStep) || 0) / pasosPorCompas);
    const raiz = Number(raices[Math.min(compasDelClip, raices.length - 1)]);
    if (!Number.isFinite(raiz)) { contadores.sinAcordes += 1; return; }
    const acorde = window.FuerteEsAcorde.acordeReal(raiz, escala);
    const alturaCumbre = Math.round(Number(cumbre.pitch));
    if (!acorde.has(claseDeAltura(alturaCumbre))) return;
    let alturaApoyatura;
    if (decision.forma === 'suspiro') {
      alturaApoyatura = vecinaDeEscala(alturaCumbre, escala.pcs, +1);
    } else {
      alturaApoyatura = decision.estirada === 'semitono' ? alturaCumbre - 1 : vecinaDeEscala(alturaCumbre, escala.pcs, -1);
    }
    if (!Number.isFinite(alturaApoyatura) || acorde.has(claseDeAltura(alturaApoyatura))) return;
    const genero = decision.genero;
    const atril = (((window.UtilesDeClipMidi || {}).REGISTRO_POR_GENERO_Y_ATRIL || {})[genero] || {})[String(clip.trackId).toLowerCase()];
    const techo = Array.isArray(atril) ? atril[1] + 2 : TECHO_SIN_ATRIL;
    if (alturaApoyatura > techo) return;

    // El gesto: la apoyatura ocupa el tiempo fuerte durante su aliento y la cumbre llega después.
    const duracion = Math.round(Number(cumbre.durationSteps));
    const pasosDeApoyatura = Math.max(2, Math.min(duracion - 2, Math.round(duracion * decision.aliento)));
    if (pasosDeApoyatura < 2 || duracion - pasosDeApoyatura < 2) return;
    const velocidad = Number(cumbre.velocity) || 90;
    const apoyatura = Object.assign({}, cumbre, {
      pitch: alturaApoyatura,
      durationSteps: pasosDeApoyatura,
      velocity: Math.max(1, Math.min(127, Math.round(velocidad * decision.apoyo))),
      __escalofrio: decision.forma,
    });
    cumbre.startStep = (Number(cumbre.startStep) || 0) + pasosDeApoyatura;
    cumbre.durationSteps = duracion - pasosDeApoyatura;
    cumbre.velocity = Math.max(1, Math.min(127, Math.round(velocidad * decision.resolucion)));
    cumbre.__escalofrio = 'resolucion';
    midiClip.notes.push(apoyatura);
    midiClip.notes.sort((notaA, notaB) => (Number(notaA.startStep) || 0) - (Number(notaB.startStep) || 0));
    contadores.gestos += 1;
    contadores.porForma[decision.forma] += 1;
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { escalofrio: decision.carta });
  }

  function historial() {
    if (contadorInicial === null) return [];
    const ultimo = Math.round(Number((window.state || {}).autoComposerSongCounter) || 0);
    const repartidas = [];
    for (let contador = contadorInicial; contador <= ultimo; contador += 1) {
      repartidas.push(cartaEnPosicion(Math.abs(contador - contadorInicial)).nombre);
    }
    return repartidas;
  }

  function stats() {
    return Object.assign({ activo: window.ESCALOFRIO !== false, cancion: cartaDeLaCancion() }, contadores,
      { porForma: Object.assign({}, contadores.porForma) });
  }

  window.Escalofrio = { aplicar, cartaDeLaCancion, historial, stats, IDIOMA_POR_GENERO, CARTAS };
})();

/**
 * IDIOMA MEDIEVAL — lo que separa a este género de "un celta lento".
 * ============================================================================
 * Las tablas de registro hacen que el género exista; esto hace que se reconozca. Son
 * cuatro gestos, y ninguno es un adorno decorativo: los cuatro son técnicas de
 * composición documentadas de los siglos IX al XIV.
 *
 *  1) ORGANUM PARALELO (s. IX-XII, Musica enchiriadis). Dos voces moviéndose a distancia
 *     FIJA de quinta o cuarta, nota a nota. Es el origen de la polifonía occidental y el
 *     sonido más inmediatamente "antiguo" que existe: al oído moderno suena hueco porque
 *     le falta la tercera, que entonces se consideraba disonante.
 *  2) DOBLE FINAL — ouvert / clos. La forma de la estampie: la misma frase se repite y
 *     termina de dos maneras, primero abierta (deja la frase en el aire, sobre el II
 *     grado) y luego cerrada (resuelve en la tónica). El motor tiene AABB para el celta,
 *     pero no esto, y es la diferencia entre "se repite" y "pregunta y responde".
 *  3) HOQUETUS (s. XIII). La melodía se reparte entre dos voces alternando nota a nota,
 *     de forma que cada una calla cuando la otra suena — literalmente "hipo". Se usaba en
 *     los tramos de clímax y es de los gestos más llamativos del Ars Antiqua.
 *  4) CADENCIA DE DOBLE SENSIBLE (Landini, s. XIV). Al cerrar frase, la voz superior baja
 *     a la sexta antes de resolver a la octava: el floreo 7-6-8. Es LA cadencia del
 *     gótico tardío.
 *
 * Todo se aplica sobre el clip MIDI y es determinista por semilla, como los demás idiomas.
 *
 * Knobs: window.MEDIEVAL_IDIOM = false · MEDIEVAL_IDIOM_AMOUNT (0..1)
 */
(function () {
  'use strict';

  // Cuánto de cada gesto según el subgénero. No es intensidad decorativa: es que el
  // organum es del s. IX y el hoquetus del XIII, así que una cantiga y un canto llano no
  // llevan lo mismo. El subgénero lo pone la receta de canción.
  const PERFIL = {
    monodia:   { organum: 0,  hoquetus: 0,  cadencia: 30, dobleFinal: 0 },   // una sola voz, por definición
    polifonia: { organum: 92, hoquetus: 10, cadencia: 45, dobleFinal: 20 },  // organum: el gesto ES el subgénero
    cortes:    { organum: 18, hoquetus: 0,  cadencia: 55, dobleFinal: 35 },  // trovador: melodía con apoyo leve
    andalusi:  { organum: 22, hoquetus: 12, cadencia: 40, dobleFinal: 45 },  // cantiga
    danza:     { organum: 35, hoquetus: 28, cadencia: 35, dobleFinal: 75 },  // estampie/saltarello: el doble final es su forma
    // LA CAROLE SE CANTA (2026-12-25, juez de caras: SALTARINA 44-45 % de paso en 2 de 4 canciones). Su carta dice «monodia
    // silábica»: solista y coro cantan LA MISMA línea. Compartía perfil con la estampie, que es de instrumentos, y la segunda
    // voz a la quinta caía en una nota sí y dos no (Fa-Re-La-Sol sonaba Fa-La-Mi-Sol por arriba): saltos que la tonada no tiene.
    // El estribillo que vuelve abierto y cerrado sí es suyo.
    'danza-cantada': { organum: 0, hoquetus: 0, cadencia: 35, dobleFinal: 75 },
    arsnova:   { organum: 30, hoquetus: 45, cadencia: 80, dobleFinal: 40 },  // s. XIV: hoquetus y Landini al frente
  };
  const PERFIL_POR_DEFECTO = { organum: 30, hoquetus: 15, cadencia: 45, dobleFinal: 40 };

  const REGISTRO_SUELO = 24;
  const REGISTRO_TECHO = 96;

  function hash100(semilla, indice) {
    let x = (Math.round(Number(semilla) || 0) * 2654435761 + indice * 40503) >>> 0;
    x ^= x >>> 13;
    return (x >>> 0) % 100;
  }

  function crearNota(pitch, startStep, durationSteps, velocity) {
    const p = Math.max(REGISTRO_SUELO, Math.min(REGISTRO_TECHO, Math.round(pitch)));
    const v = Math.max(1, Math.min(127, Math.round(velocity)));
    if (typeof window.createMidiNote === 'function') return window.createMidiNote(p, startStep, Math.max(1, durationSteps), v);
    return { pitch: p, startStep, durationSteps: Math.max(1, durationSteps), velocity: v, selected: false };
  }

  /**
   * DOMA MODAL — lo que convierte una melodía cualquiera en una melodía de época.
   * ==========================================================================
   * No hay corpus MIDI medieval con el que entrenar el generador, así que las notas vienen
   * de un modelo de folk modal (celtic). Suena mejor que el de pop, que era el fallback,
   * pero no suena al siglo XIII. Lo que sí se puede hacer es imponer las reglas del
   * periodo, que por suerte son pocas, muy concretas y sobre todo NEGATIVAS:
   *
   *  · EL TRITONO ESTÁ PROHIBIDO. "Diabolus in musica" no es una leyenda: el salto de
   *    cuarta aumentada estaba literalmente vetado en la teoría medieval. Es la regla más
   *    característica y la que más se nota al quitarla.
   *  · SIN SÉPTIMA MAYOR ASCENDENTE. La sensible que "tira" hacia la tónica es un invento
   *    de la tonalidad moderna; en un modo eclesiástico esa nota no empuja a ninguna parte.
   *  · SALTOS PEQUEÑOS. El canto llano se mueve por grados conjuntos; los saltos grandes
   *    son raros, expresivos y casi siempre de cuarta, quinta u octava (consonancias
   *    perfectas). Una séptima o una sexta ascendente suenan a ópera romántica.
   *  · ÁMBITO ESTRECHO. Una pieza entera rara vez pasa de una octava y media.
   *
   * Se corrige por DESPLAZAMIENTO, nunca borrando notas: la nota infractora se mueve al
   * grado vecino más cercano que sí es legal, así que el contorno de la frase se conserva.
   */
  const SALTOS_LEGALES = new Set([0, 1, 2, 3, 4, 5, 7, 12]);   // hasta 5ª justa y octava
  const AMBITO_MAXIMO = 19;                                     // una octava y una quinta

  function domarModal(notas) {
    if (!Array.isArray(notas) || notas.length < 2) return 0;
    let corregidas = 0;
    for (let i = 1; i < notas.length; i += 1) {
      const previa = Math.round(Number(notas[i - 1].pitch) || 60);
      let actual = Math.round(Number(notas[i].pitch) || 60);
      const salto = actual - previa;
      const magnitud = Math.abs(salto);

      // 1) Tritono y saltos ilegales → al grado legal más cercano en la MISMA dirección.
      if (!SALTOS_LEGALES.has(magnitud)) {
        let mejor = magnitud;
        let dist = Infinity;
        for (const legal of SALTOS_LEGALES) {
          const d = Math.abs(legal - magnitud);
          if (d < dist) { dist = d; mejor = legal; }
        }
        actual = previa + (salto < 0 ? -mejor : mejor);
        corregidas += 1;
      }

      // 2) El tritono también aparece SIN salto (una nota que forma 4ª aumentada con la
      //    anterior aunque el intervalo recorrido sea otro). Se comprueba la clase.
      if (Math.abs(actual - previa) % 12 === 6) {
        actual += (actual > previa ? -1 : 1);
        corregidas += 1;
      }

      notas[i].pitch = Math.max(REGISTRO_SUELO, Math.min(REGISTRO_TECHO, actual));
    }

    // 3) Ámbito: si la frase se desparrama más de una octava y quinta, las notas que se
    //    salen se pliegan por octavas hacia dentro (no se recortan: se doblan).
    let min = Infinity;
    let max = -Infinity;
    for (const n of notas) { const p = Number(n.pitch); if (p < min) min = p; if (p > max) max = p; }
    if (max - min > AMBITO_MAXIMO) {
      const centro = Math.round((max + min) / 2);
      for (const n of notas) {
        let p = Math.round(Number(n.pitch) || 60);
        while (p - centro > AMBITO_MAXIMO / 2) p -= 12;
        while (centro - p > AMBITO_MAXIMO / 2) p += 12;
        if (p !== n.pitch) { n.pitch = Math.max(REGISTRO_SUELO, Math.min(REGISTRO_TECHO, p)); corregidas += 1; }
      }
    }
    return corregidas;
  }

  function subgeneroActual() {
    const st = window.state || {};
    const receta = st.autoComposerSongRecipe;
    return String((receta && receta.subgenre) || '').toLowerCase();
  }

  /**
   * Aplica el idioma medieval a un clip melódico. Muta midiClip.notes.
   * @param {Object} midiClip
   * @param {Object} opts { genre, trackId, seed }
   */
  function applyMedievalIdiom(midiClip, opts) {
    const options = opts || {};
    const genero = String(options.genre || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
    if (genero !== 'medieval') return false;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return false;

    // La percusión y el bordón no se adornan: el bordón es una nota tenida por definición,
    // y meterle organum lo convertiría en un acorde, que es justo lo que no debe ser.
    const pista = String(options.trackId || '').toLowerCase();
    if (/^(kick|snare|hihat|clap|tom|perc|drum|bass|pad|808|sub)/.test(pista)) return false;

    const perfil = PERFIL[subgeneroActual()] || PERFIL_POR_DEFECTO;
    const cantidadRaw = Number(window.MEDIEVAL_IDIOM_AMOUNT);
    const cantidad = Number.isFinite(cantidadRaw) ? Math.max(0, Math.min(1, cantidadRaw)) : 1;
    const semilla = Math.abs(Math.round(Number(options.seed) || 0)) % 1000;

    const ordenadas = midiClip.notes
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (ordenadas.length < 2) return false;

    // Escala y tónica VIVAS para que el organum se mueva por grados del modo. Si no se
    // pueden leer, paralelaPorGrados devuelve NaN y el gesto cae al intervalo fijo de antes.
    const intervalosDelModo = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const tonicaViva = Number(window.state && window.state.autoComposerPhraseRoot);
    function paralelaPorGrados(pitch, gradosArriba) {
      if (!Array.isArray(intervalosDelModo) || intervalosDelModo.length < 5) return NaN;
      if (!Number.isFinite(tonicaViva)) return NaN;
      const clase = (((pitch - tonicaViva) % 12) + 12) % 12;
      const indice = intervalosDelModo.indexOf(clase);
      if (indice < 0) return NaN;                      // nota ajena al modo: no inventamos
      const destino = indice + gradosArriba;
      const vueltas = Math.floor(destino / intervalosDelModo.length);
      const claseDestino = intervalosDelModo[((destino % intervalosDelModo.length) + intervalosDelModo.length) % intervalosDelModo.length];
      return pitch + (claseDestino - clase) + vueltas * 12;
    }

    // DOMA MODAL PRIMERO: no tiene sentido adornar con organum una línea que salta un
    // tritono. Se hace medieval la melodía y LUEGO se le ponen los gestos encima.
    let gestosDoma = domarModal(ordenadas);

    const salida = [];
    let gestos = gestosDoma;
    const ultimo = ordenadas.length - 1;

    for (let i = 0; i < ordenadas.length; i += 1) {
      const nota = ordenadas[i];
      const inicio = Number(nota.startStep) || 0;
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      const pitch = Math.round(Number(nota.pitch));
      const velocidad = Number(nota.velocity) || 90;
      const h = hash100(semilla, i);

      // 3) HOQUETUS: la nota se parte en dos mitades y la segunda CALLA (la tomaría la
      //    otra voz). El silencio es el gesto — de ahí que solo se emita la primera mitad.
      if (i > 0 && i < ultimo && duracion >= 2 && h < Math.round(perfil.hoquetus * cantidad)) {
        salida.push(crearNota(pitch, inicio, Math.max(1, Math.floor(duracion / 2)), velocidad * 1.06));
        gestos += 1;
        continue;
      }

      salida.push(nota);

      // 1) ORGANUM PARALELO: duplicar la nota a la quinta (o a la cuarta). No es una
      //    armonización: es LA MISMA melodía sonando a otra altura, que es lo que define al
      //    organum y lo que suena hueco y antiguo.
      //    POR GRADOS DE LA ESCALA, no a +7/+5 semitonos fijos (2026-07-28). Con el intervalo
      //    fijo, la voz caía FUERA del modo en los grados donde la quinta justa no es
      //    diatónica, y eso hacía dos daños: chocaba con las demás pistas —medido en dos
      //    snapshots: 21,5% de segundas menores entre flauta y laúd, y en otro A contra A#—
      //    y producía justamente el tritono que la música medieval evitaba a conciencia
      //    (el "diabolus in musica"; el organum libre nació precisamente para esquivarlo).
      //    Contando grados, la voz siempre pertenece al modo: hueco y antiguo, pero afinado.
      if (hash100(semilla + 37, i) < Math.round(perfil.organum * cantidad)) {
        const aLaQuinta = (hash100(semilla + 53, i) % 100) < 68;   // quinta más común que cuarta
        const vozDiatonica = paralelaPorGrados(pitch, aLaQuinta ? 4 : 3);
        const voz = Number.isFinite(vozDiatonica) ? vozDiatonica : pitch + (aLaQuinta ? 7 : 5);
        if (voz <= REGISTRO_TECHO) {
          // Algo más floja que la principal: es voz de apoyo, no un unísono a dos.
          salida.push(crearNota(voz, inicio, duracion, velocidad * 0.72));
          gestos += 1;
        }
      }

      // 4) CADENCIA DE DOBLE SENSIBLE (Landini): en la última nota, floreo 7-6-8 — la voz
      //    baja un grado antes de resolver hacia arriba. Se hace robando la parte final de
      //    la nota, no alargando el clip.
      if (i === ultimo && duracion >= 3 && hash100(semilla + 71, i) < Math.round(perfil.cadencia * cantidad)) {
        const cuerpo = Math.max(1, duracion - 2);
        salida.pop();
        salida.push(crearNota(pitch, inicio, cuerpo, velocidad));
        salida.push(crearNota(pitch - 2, inicio + cuerpo, 1, velocidad * 0.82));       // la 6ª: el floreo
        salida.push(crearNota(pitch, inicio + cuerpo + 1, 1, velocidad * 0.95));       // resolución
        gestos += 1;
      }
    }

    // 2) DOBLE FINAL (ouvert / clos): la última nota de la frase cambia según la
    //    repetición. En las pasadas impares queda ABIERTA (sube un grado: la frase pide
    //    continuación); en las pares CIERRA en la tónica. Como el clip no sabe cuántas
    //    veces se ha repetido, se usa su compás de inicio como paridad — misma frase en
    //    distinto sitio del arreglo = distinto final, que es exactamente el efecto.
    if (Math.round(perfil.dobleFinal * cantidad) > 0 && salida.length >= 2) {
      const abierta = (Math.round(Number(options.seed) || 0) % 2) === 1;
      if (abierta && hash100(semilla + 89, 0) < Math.round(perfil.dobleFinal * cantidad)) {
        const cierre = salida[salida.length - 1];
        const nuevo = Math.min(REGISTRO_TECHO, Math.round(Number(cierre.pitch) || 60) + 2);
        salida[salida.length - 1] = crearNota(nuevo, Number(cierre.startStep) || 0,
          Math.max(1, Math.round(Number(cierre.durationSteps) || 1)), Number(cierre.velocity) || 90);
        gestos += 1;
      }
    }

    if (!gestos) return false;
    midiClip.notes = salida.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.recordLayerEvents === 'function') {
      window.AutoDJCompositionTrace.recordLayerEvents('MedievalIdiom', gestos, { track: pista });
    }
    return true;
  }

  window.applyMedievalIdiom = applyMedievalIdiom;
})();

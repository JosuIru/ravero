/**
 * EL OSTINATO OBSESIVO — el solista de dark no canta: repite, y no cuadra (2026-12-13)
 * ============================================================================
 * Historia corta. El 12-12 el solista de dark era una frase de rave bajada y raleada («no me gusta cómo compone»);
 * esa noche se le escribieron temas con pregunta y respuesta (lamento, suspiro…): seguían siendo MELODÍAS, tristes más
 * que inquietantes. El usuario, ya con el techno y los instrumentos de terror puestos: «no son gritos ni susurros, me
 * refiero más a la composición, el tipo de música que se compone, las frases, las formas».
 *
 * La música de miedo no canta frases que respiran y cierran: REPITE una célula corta, pegada a la tónica, hasta que
 * molesta. Y lo que la hace inquietante sobre un cuatro por cuatro es que la célula NO DURA lo que el compás: mide
 * 7, 11, 12, 13, 14, 17 o 20 semicorcheas, así que cada vuelta cae en otro sitio del compás y el oído no consigue cuadrarla
 * (el bombo sigue a negras: se baila igual). Eso es lo que escribe este archivo:
 *
 *   · Cada canción recibe UNA célula de la baraja (en grados de la escala de la cara, que le pone el color: en frigio
 *     el grado de al lado está a un semitono). Todas se mueven por grados conjuntos pegadas a la tónica o caen hacia
 *     ella, y ninguna baja de la tónica ni cierra con cadencia.
 *   · EL ESPEJO: en la segunda mitad de cada bloque de ocho compases la célula suena invertida (lo que subía, baja).
 *     La forma no es pregunta-respuesta, es la misma cosa vista del revés.
 *   · LA FORMA: en la subida la célula trepa un grado cada dos compases; en el pico va una octava arriba; en el break
 *     y la intro suena al doble de lenta y una octava abajo (la misma obsesión, a cámara lenta). No hay outro: se corta.
 *
 * Notas cortas (el pulso es de máquina) y registro medio. Se cuelga de window.MiedoDeDark.frase (sin global nuevo); la
 * llama MiedoDeDark.gritar, y la caja de música de instrumentos-de-terror.js toca la misma célula (notasDelMotivo).
 * Vuelta atrás: MiedoDeDark.ajustes.fraseEscrita = false. PENDIENTE DE OÍR.
 */
(function () {
  'use strict';

  // Cada célula: lista de [grado de la escala (0 = tónica), pasos que ocupa]. Lo que suman los pasos es su ciclo.
  // Las duraciones son desiguales a propósito (12-13, vara de desarrollo: «el mismo ritmo en el 92 % de sus compases»):
  // con todo a corcheas el dibujo rotaba pero el ritmo era siempre el mismo chorro. Así también el ritmo cambia de sitio.
  const CELULAS = {
    roce:      [[1, 2], [0, 2], [2, 3]],                                              // 7: la tónica entre sus dos vecinas de arriba
    tropiezo:  [[0, 2], [2, 1], [1, 3], [0, 2], [1, 3]],                              // 11
    cuatro:    [[0, 3], [4, 3], [3, 3], [1, 3]],                                      // 12: a negras con puntillo
    vuelta:    [[0, 2], [4, 2], [3, 3], [4, 2], [2, 2], [1, 3], [0, 3]],              // 17
    caida:     [[7, 2], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [0, 6]],      // 20: la escala entera que baja y se clava
    quinta:    [[4, 2], [5, 3], [4, 2], [1, 2], [0, 4]],                              // 13: el roce de arriba y el de abajo
    insiste:   [[0, 1], [0, 1], [0, 2], [1, 2], [0, 1], [0, 1], [0, 2], [2, 2], [0, 2]],    // 14: la tónica a golpes
  };
  const NOMBRES = Object.keys(CELULAS);
  // EL TEMA (2026-12-13, el usuario: «¿quizás le falte ser un pelín más melódico?»). El ostinato es el motor del groove;
  // en los momentos grandes hace falta algo que se pueda cantar. En el pico (una octava arriba, sobre el ostinato del
  // segundo sinte) y en el break (grave), el solista canta UN tema de dos compases y su respuesta un grado más abajo: los
  // gestos fúnebres de la versión del 12-12, los más cantables. Cada entrada: [paso en los dos compases, grado, pasos].
  const TEMAS = {
    lamento: [[0, 7, 10], [10, 6, 6], [16, 5, 10], [26, 4, 6]],
    suspiro: [[0, 1, 6], [6, 0, 10], [16, 5, 6], [22, 4, 10]],
    pendulo: [[0, 0, 6], [6, 3, 2], [8, 4, 8], [16, 0, 6], [22, 5, 2], [24, 4, 8]],
    llamada: [[0, 4, 2], [2, 4, 2], [4, 5, 4], [8, 4, 8], [20, 2, 2], [22, 1, 2], [24, 0, 8]],
    arco:    [[0, 0, 4], [4, 2, 4], [8, 4, 4], [12, 5, 4], [16, 4, 8], [24, 2, 4], [28, 1, 4]],
  };
  const NOMBRES_DE_TEMA = Object.keys(TEMAS);
  const COMPASES_DEL_TEMA = 2;
  const COMPASES_DE_LA_FRASE_DEL_TEMA = 4;
  const COMPASES_DEL_BLOQUE = 8;
  const SUELO_DE_LA_TONICA = 60;   // Do4: la tónica de la célula cae entre aquí y una octava más arriba
  const GRADOS_DE_LA_OCTAVA = 7;
  const PASOS_QUE_SUENA_UNA_NOTA = 2;   // picada: la nota no llena su hueco

  function faseDelCompas(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function' || compas < 0) return '';
    const fase = window.getAutoComposerPhaseAtBar(compas);
    return fase && fase.key ? String(fase.key) : '';
  }

  // TENSO NO SALE DE LA QUINTA (2026-12-26, juez de caras: 8 semitonos en la canción 1). Su carta es «ostinato corto que gira
  // sobre la raíz, ámbito ≤7», y en la escala húngara la «quinta» toca además la sexta menor y la «caida» baja la octava
  // entera. Esa cara baraja solo las células que caben entre la tónica y su quinta; las demás caras, todas. Y en el pico
  // y el break canta un tema, como las otras (12-13, «un pelín más melódico»), pero sin asomarse fuera: lo que se pasa de la
  // quinta se queda en la quinta y lo que cae bajo la tónica, en la tónica (canciones 3 y 4: el tema abría 9-15 semitonos).
  const GRADO_DE_LA_QUINTA = 4;
  const CARAS_PEGADAS_A_LA_RAIZ = new Set(['tenso']);
  const NOMBRES_PEGADOS_A_LA_RAIZ = NOMBRES.filter((nombre) => CELULAS[nombre].every(([grado]) => grado <= GRADO_DE_LA_QUINTA));

  const NOMBRES_DE_TEMA_PEGADO = ['suspiro', 'pendulo', 'llamada', 'arco'];   // el lamento vive entero por encima de la quinta
  const caraQueSuena = () => String(((window.state || {}).autoComposerSongRecipe || {}).name || '');
  const vaPegadaALaRaiz = () => CARAS_PEGADAS_A_LA_RAIZ.has(caraQueSuena());
  const entreLaTonicaYLaQuinta = (grado) => (vaPegadaALaRaiz() ? Math.max(0, Math.min(GRADO_DE_LA_QUINTA, grado)) : grado);

  function motivoDeLaCancion(salto = 0) {
    const estado = window.state || {};
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const cara = caraQueSuena();
    let mezcla = 2166136261 >>> 0;
    for (const letra of cara) mezcla = Math.imul(mezcla ^ letra.charCodeAt(0), 16777619) >>> 0;
    // Recorrido de la baraja (no sorteo): dos canciones seguidas nunca llevan la misma célula; la cara decide el arranque.
    const baraja = vaPegadaALaRaiz() ? NOMBRES_PEGADOS_A_LA_RAIZ : NOMBRES;
    return baraja[(cancion + salto + (mezcla % baraja.length)) % baraja.length];
  }

  function escalaViva(sueloDeLaTonica = SUELO_DE_LA_TONICA) {
    const estado = window.state || {};
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    let tonica = Math.round(Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0));
    if (!Array.isArray(intervalos) || intervalos.length < 5 || !Number.isFinite(tonica)) return null;
    while (tonica < sueloDeLaTonica) tonica += 12;
    while (tonica >= sueloDeLaTonica + 12) tonica -= 12;
    return { tonica, intervalos };
  }

  function alturaDelGrado(escala, grado) {
    const cuantos = escala.intervalos.length;
    const octava = Math.floor(grado / cuantos);
    return escala.tonica + 12 * octava + Number(escala.intervalos[((grado % cuantos) + cuantos) % cuantos]);
  }

  /**
   * Las notas de la célula que EMPIEZAN dentro de este compás: [{ paso, grado, pasos }]. La célula corre desde el
   * principio de la canción sin mirar las barras; `lentitud` 2 la toca al doble de lenta.
   */
  function celulaEnElCompas(celula, compas, lentitud, desfase = 0) {
    const pasosPorCompas = Number(window.STEPS) || 4 * 4;
    const ciclo = celula.reduce((suma, [, pasos]) => suma + pasos, 0) * lentitud;
    const desde = compas * pasosPorCompas + desfase;
    const hasta = desde + pasosPorCompas;
    const notas = [];
    for (let vuelta = Math.floor(desde / ciclo) - 1; vuelta * ciclo < hasta; vuelta += 1) {
      let dentroDeLaVuelta = 0;
      for (const [grado, pasos] of celula) {
        const pasoAbsoluto = vuelta * ciclo + dentroDeLaVuelta;
        if (pasoAbsoluto >= desde && pasoAbsoluto < hasta) notas.push({ paso: pasoAbsoluto - desde, grado, pasos: pasos * lentitud });
        dentroDeLaVuelta += pasos * lentitud;
      }
    }
    return notas;
  }

  /** Lo que le toca a ESTE compás de la canción según la forma: [{ paso, grado, pasos }]. */
  function notasDelCompas(compas, celula, desfase = 0, segundaVoz = false) {
    const fase = faseDelCompas(compas);
    if (fase === 'outro') return [];
    const lenta = fase === 'break' || fase === 'intro';
    const enElEspejo = compas % COMPASES_DEL_BLOQUE >= COMPASES_DEL_BLOQUE / 2;
    let traslado = 0;
    if (fase === 'build') traslado = Math.floor((compas % COMPASES_DEL_BLOQUE) / 2);   // trepa un grado cada dos compases
    else if (lenta) traslado = -GRADOS_DE_LA_OCTAVA;
    // En el pico, una octava arriba; y un bloque de ocho sí y otro no, dos grados más: el pico largo también estrena.
    // El segundo sinte se queda abajo en el pico: arriba canta el tema del solista (12-13).
    else if ((fase === 'peak' || fase === 'final') && !segundaVoz) traslado = GRADOS_DE_LA_OCTAVA + (Math.floor(compas / COMPASES_DEL_BLOQUE) % 2) * 2;
    // El espejo se hace dentro del registro de la propia célula (su nota más alta pasa a ser la más baja): nunca cae por
    // debajo de la tónica. Medido: las notas bajo la tónica las recolocaba otra pasada una octava arriba y la línea botaba.
    const gradoMasAlto = Math.max(...celula.map(([grado]) => grado));
    return celulaEnElCompas(celula, compas, lenta ? 2 : 1, desfase).map(({ paso, grado, pasos }) => ({
      paso,
      grado: (enElEspejo && fase !== 'build' ? gradoMasAlto - grado : grado) + traslado,
      pasos,
    }));
  }

  /** El tema de esta canción (recorrido de la baraja, la cara decide por dónde empieza). */
  function temaDeLaCancion(salto = 0) {
    const estado = window.state || {};
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const baraja = vaPegadaALaRaiz() ? NOMBRES_DE_TEMA_PEGADO : NOMBRES_DE_TEMA;
    return baraja[(cancion + 2 + salto) % baraja.length];
  }

  // El tema no vuelve calcado (juez 12-14, dark:vacio: «42 compases sin estrenar nada», el tema del pico repetido hasta
  // el final). El final y cada vuelta del pico cantan OTRO tema de la baraja, y cada bloque de ocho compases de la sección lo trata de otra
  // manera, como se desarrolla un tema de película: entero, movido dos grados, ROTO (solo su primera mitad de cada
  // compás, y el resto silencio: el tema que se ahoga) y LENTO (al doble de largo: la misma frase arrastrándose).
  const TRATOS_DEL_TEMA = ['entero', 'movido', 'roto', 'lento'];

  // El bloque de ocho dentro de la sección y cuántas veces sonó ya: el segundo pico empieza por otro trato y otro tema.
  function bloqueEnLaSeccion(compas) {
    const forma = window.MiedoDeDark && window.MiedoDeDark.forma;
    const sitio = forma && typeof forma.sitioEnLaSeccion === 'function' ? forma.sitioEnLaSeccion(compas) : null;
    const posicion = sitio && Number.isFinite(sitio.posicion) ? sitio.posicion : compas;
    return { bloque: Math.floor(posicion / COMPASES_DEL_BLOQUE), aparicion: (sitio && sitio.aparicion) || 0 };
  }

  /** Las notas del tema en este compás: [{ paso, grado, pasos }], o null si al compás no le toca tema. */
  function notasDelTema(compas) {
    const fase = faseDelCompas(compas);
    if (!/^(peak|final|break)$/.test(fase)) return null;
    const pasosPorCompas = Number(window.STEPS) || 4 * 4;
    const { bloque, aparicion } = bloqueEnLaSeccion(compas);
    const trato = TRATOS_DEL_TEMA[(bloque + aparicion) % TRATOS_DEL_TEMA.length];
    // Lento: cada compás del tema dura dos; la frase de cuatro compases ocupa el bloque de ocho.
    const enElBloque = ((compas % COMPASES_DEL_BLOQUE) + COMPASES_DEL_BLOQUE) % COMPASES_DEL_BLOQUE;
    const compasDelTema = trato === 'lento' ? Math.floor(enElBloque / 2) : enElBloque % COMPASES_DE_LA_FRASE_DEL_TEMA;
    const mitadEstirada = trato === 'lento' ? enElBloque % 2 : 0;
    const mitad = compasDelTema % COMPASES_DEL_TEMA;
    const esRespuesta = compasDelTema >= COMPASES_DEL_TEMA;
    const frase = Math.floor(compas / COMPASES_DE_LA_FRASE_DEL_TEMA);
    const tema = TEMAS[temaDeLaCancion((fase === 'final' ? 1 : 0) + aparicion)];
    const masAlto = Math.max(...tema.map(([, grado]) => grado));
    // En el pico, una octava arriba si cabe (el lamento ya empieza en la octava: subido otra vez se salía del registro).
    const octava = fase === 'break' ? -GRADOS_DE_LA_OCTAVA : (masAlto <= 5 ? GRADOS_DE_LA_OCTAVA : 0);
    // Movido: dos grados abajo si ya va subido una octava (el registro de dark acaba en 84), arriba si no.
    const altura = octava + (trato === 'movido' ? (octava > 0 ? -2 : 2) : 0);
    const mitadDelCompas = pasosPorCompas / 2;
    let notas = tema
      .filter(([paso]) => Math.floor(paso / pasosPorCompas) === mitad)
      .map(([paso, grado, pasos]) => ({ paso: paso % pasosPorCompas, grado: entreLaTonicaYLaQuinta(esRespuesta ? grado - 1 : grado) + altura, pasos }));
    // La última nota de la frase: en casa las frases pares, colgada del segundo grado las impares (la casa no se mueve).
    if (esRespuesta && mitad === COMPASES_DEL_TEMA - 1 && notas.length) notas[notas.length - 1].grado = (frase % 2 === 0 ? 0 : 1) + octava;
    if (trato === 'roto') {
      notas = notas.filter((nota) => nota.paso < mitadDelCompas)
        .map((nota) => ({ ...nota, pasos: Math.min(nota.pasos, mitadDelCompas - nota.paso) }));
    } else if (trato === 'lento') {
      const desde = mitadEstirada * mitadDelCompas;
      notas = notas.filter((nota) => nota.paso >= desde && nota.paso < desde + mitadDelCompas)
        .map((nota) => ({ ...nota, paso: (nota.paso - desde) * 2, pasos: nota.pasos * 2 }));
    }
    return notas;
  }

  /** Reescribe el clip del solista con el ostinato de la canción (y el tema en el pico y el break). Devuelve true si escribió. */
  // LA SEGUNDA VOZ (12-13): el segundo sinte de dark tocaba un riff de rave. Ahora lleva OTRA célula de la baraja (tres
  // más allá de la del solista: otra longitud), una octava abajo y desfasada: las dos se van desencajando y no vuelven a
  // coincidir en muchos compases. Es lo mismo que hace el solista, visto desde otro reloj.
  const SALTO_DE_LA_SEGUNDA_VOZ = 3;
  const DESFASE_DE_LA_SEGUNDA_VOZ = 3;

  function escribir(clip, midiClip, { segundaVoz = false } = {}) {
    const ajustes = window.MiedoDeDark ? window.MiedoDeDark.ajustes : {};
    if (ajustes.fraseEscrita === false) return false;
    // Donde el segundo sinte es el protagonista (la cara apaga al solista en el groove), va a su altura, sin bajar.
    const esProtagonista = Boolean(window.MiedoDeDark && window.MiedoDeDark.director && window.MiedoDeDark.director.elSolistaCallaEnElGroove());
    const escala = escalaViva(segundaVoz && !esProtagonista ? SUELO_DE_LA_TONICA - 12 : SUELO_DE_LA_TONICA);
    const plantilla = midiClip.notes.find((nota) => nota && !nota.__grito);
    if (!escala || !plantilla) return false;
    if (midiClip.notes.every((nota) => !nota || nota.__tetrica || nota.__grito)) return false;
    const pasosPorCompas = Number(window.STEPS) || 4 * 4;
    const primerCompas = Math.round(Number(clip.startBar) || 0);
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const celula = CELULAS[motivoDeLaCancion(segundaVoz ? SALTO_DE_LA_SEGUNDA_VOZ : 0)];
    const fuerza = Math.max(60, Math.round(Number(plantilla.velocity) || 90));
    const notas = [];
    for (let indice = 0; indice < compases; indice += 1) {
      const tema = segundaVoz ? null : notasDelTema(primerCompas + indice);
      for (const { paso, grado, pasos } of (tema || notasDelCompas(primerCompas + indice, celula, segundaVoz ? DESFASE_DE_LA_SEGUNDA_VOZ : 0, segundaVoz))) {
        notas.push({
          ...plantilla,
          pitch: alturaDelGrado(escala, grado),
          startStep: indice * pasosPorCompas + paso,
          // El tema se canta ligado; el ostinato, picado.
          durationSteps: tema ? pasos : Math.min(pasos, Math.max(1, pasos > 4 ? pasos - 2 : PASOS_QUE_SUENA_UNA_NOTA)),
          // El acento: en el tema, la primera nota del compás; en el ostinato, la tónica (va con la célula, no con el compás).
          velocity: (tema ? paso === 0 : grado % GRADOS_DE_LA_OCTAVA === 0) ? fuerza : Math.round(fuerza * (tema ? 0.9 : 0.84)),
          __tetrica: true,
        });
      }
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    return true;
  }

  /** La célula tal cual, sin forma (para la caja de música de instrumentos-de-terror.js): [{ paso, altura, pasos }] del compás. */
  function notasDelMotivo(compas) {
    const escala = escalaViva();
    if (!escala) return [];
    return celulaEnElCompas(CELULAS[motivoDeLaCancion()], compas, 2)
      .map(({ paso, grado, pasos }) => ({ paso, altura: alturaDelGrado(escala, grado), pasos }));
  }

  if (window.MiedoDeDark) window.MiedoDeDark.frase = { escribir, motivoDeLaCancion, notasDelMotivo, temaDeLaCancion, motivos: NOMBRES, temas: NOMBRES_DE_TEMA };
})();

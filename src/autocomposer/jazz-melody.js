/**
 * JazzMelodyGenerator — generador de líneas melódicas jazz CANÓNICO (autorado).
 *
 * No es aprendido: no existe dataset CC limpio de melodía jazz. Genera frases a
 * partir de TEORÍA sobre el acorde: arpegio de séptima (1-3-5-7 según calidad) en
 * tiempos fuertes, tensiones (9/11/13/b9/b13) en tiempos débiles, y contorno
 * suave (movimiento por pasos pequeños, empezando en guide tones 3/7). Da sabor
 * jazz coherente con los acordes jazz aprendidos del lofi (CHOCO real-book).
 *
 * API compatible con MelodyNgramSampler para plug-in transparente:
 *   isReady()                                   → siempre true (teórico)
 *   generateRhythmicPhrase(genre, chord, opts)  → { tokens, degrees, durations, totalDuration }
 *   generatePhrase(genre, chord, opts)          → array de grados
 *
 * Grados relativos al ROOT del acorde, formato "grado:duración" en steps de 16avos.
 * Opt-out: window.JAZZ_MELODY_ENABLED = false. Géneros: window.JAZZ_MELODY_GENRES.
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 13 tiradas de este archivo eligen QUÉ nota y QUÉ figura;
  // con Math.random la canción del enlace ?n= no se repetía. Cada frase toma el dado de su compás
  // (Semillas.dadoDelCompas). Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDelCompas = Math.random;

  // Semitonos de cada grado melódico sobre el root del acorde (copia local para no
  // depender del orden de carga de MelodyNgramSampler).
  const DEGREE_SEMITONES = {
    '1': 0, '2': 2, '3': 4, '4': 5, '5': 7, '6': 9, '7': 11,
    'b2': 1, 'b3': 3, 'b5': 6, 'b6': 8, 'b7': 10, 'b9': 13, '#4': 6, '#5': 8, '#9': 15
  };

  // Semitono (0-11) → grado, para construir NOTAS DE APROXIMACIÓN CROMÁTICA (el sonido
  // bebop que hace que "suene a jazz" — el equivalente a los ornamentos del maqam en árabe).
  const SEMITONE_TO_DEGREE = {
    0: '1', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4',
    6: 'b5', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7'
  };

  // Notas del acorde por calidad (grados relativos al root).
  const CHORD_TONES = {
    maj7: ['1', '3', '5', '7'],
    dom7: ['1', '3', '5', 'b7'],
    m7: ['1', 'b3', '5', 'b7'],
    m7b5: ['1', 'b3', 'b5', 'b7']
  };

  // Tensiones idiomáticas por calidad (9/11/13 y alteraciones del dominante).
  const TENSIONS = {
    maj7: ['2', '6', '#4'],       // 9, 13, #11 (lidio)
    dom7: ['2', '6', 'b9', 'b6'], // 9, 13, b9, b13
    m7: ['2', '4', '6'],          // 9, 11, 13
    m7b5: ['4', 'b6']             // 11, b13
  };

  // Guide tones (3ª y 7ª): definen la calidad, son los mejores puntos de inicio/llegada.
  const GUIDE_TONES = {
    maj7: ['3', '7'], dom7: ['3', 'b7'], m7: ['b3', 'b7'], m7b5: ['b3', 'b7']
  };

  // ESCALAS BEBOP — la escala del acorde + una NOTA DE PASO CROMÁTICA, de modo que las
  // corcheas caen en nota de acorde en los tiempos fuertes (EL sonido bebop):
  //   - dominante (V7): mixolidia + 7ª mayor de paso (entre b7 y 1)
  //   - mayor (maj7):   mayor + #5 de paso (entre 5 y 6)
  //   - menor (m7):     dórica + 7ª mayor de paso
  //   - semidism (m7b5): locria
  const BEBOP_SCALES = {
    maj7: ['1', '2', '3', '4', '5', '#5', '6', '7'],
    dom7: ['1', '2', '3', '4', '5', '6', 'b7', '7'],
    m7:   ['1', '2', 'b3', '4', '5', '6', 'b7', '7'],
    m7b5: ['1', 'b2', 'b3', '4', 'b5', 'b6', 'b7'],
  };

  // Patrones rítmicos con sabor jazz (cada uno suma 16 steps de 16avos).
  const JAZZ_RHYTHMS = [
    [2, 2, 2, 2, 2, 2, 2, 2],
    [4, 2, 2, 4, 2, 2],
    [2, 2, 4, 2, 2, 4],
    [3, 3, 2, 3, 3, 2],
    [4, 2, 2, 2, 2, 4],
    [2, 4, 2, 2, 4, 2],
    [4, 4, 2, 2, 4],
    [2, 2, 2, 2, 4, 4],
    [6, 2, 4, 4]
  ];

  // Salsa/latin: MONTUNO — 16avos sincopados densos (la guajira/montuno del piano y los
  // metales), no el swing del jazz. Da el motor rítmico latino sobre el mismo material
  // melódico (arpegios de acorde). Suman 16 como JAZZ_RHYTHMS.
  const MONTUNO_RHYTHMS = [
    [1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 2],
    [2, 1, 1, 2, 2, 1, 1, 2, 2, 2],
    [1, 2, 1, 2, 2, 1, 2, 1, 2, 2],
    [2, 2, 1, 1, 2, 2, 1, 1, 2, 2],
  ];
  // Bossanova: suave y espaciado (negras/blancas), el aire relajado del Brasil.
  const BOSSA_RHYTHMS = [
    [4, 4, 4, 4],
    [3, 3, 2, 4, 4],
    [4, 2, 2, 4, 4],
    [6, 2, 4, 4],
  ];

  function pickRandom(array) {
    return array[Math.floor(azarDelCompas() * array.length)];
  }

  // Determina la calidad del acorde desde el cifrado romano (tonalidad diatónica).
  function chordQuality(chordSymbol) {
    const symbol = String(chordSymbol || 'I').replace(/[0-9]/g, '');
    if (symbol === 'V') return 'dom7'; // el V en tonalidad mayor es dominante
    if (symbol === 'vii' || symbol === 'ii_dim' || symbol.includes('dim')) return 'm7b5';
    // Mayúsculas (I, IV, III, VI, bII, bIII, bVI, bVII...) → acorde mayor (maj7).
    // BUG CORREGIDO: la 'b' del prefijo de bemol es minúscula → 'bII'==='bII'.toUpperCase() era
    // false y los acordes bII/bIII/bVI/bVII caían a m7 (b3/b7 melódicas sobre acorde MAYOR = choque).
    // Se compara el romano SIN el prefijo de bemol.
    const romanSinBemol = symbol.replace(/^b/, '');
    if (romanSinBemol === romanSinBemol.toUpperCase()) return 'maj7';
    // Minúsculas (i, ii, iii, iv, v, vi) → acorde menor (m7).
    return 'm7';
  }

  // Elige el siguiente grado favoreciendo movimiento suave (salto pequeño respecto
  // al anterior) pero con variedad. Evita repetir la misma nota (línea melódica, no
  // estática). Si no hay grado previo, elige libremente entre los candidatos.
  // ── FRASEO de varios compases (lo que hace que el árabe suene a frases largas y
  // coherentes, traído al jazz): estado PERSISTENTE entre compases. La línea no se
  // cierra cada compás; una frase abarca 2-4 bares y SOLO cadencia (resuelve a guide
  // tone/root) en el último. Continuidad: cada compás empieza donde acabó el anterior.
  // Arco: sube en la 1ª mitad de la frase, baja en la 2ª. Call-and-response: la 1ª
  // mitad deja abierto en tensión (pregunta), la 2ª resuelve (respuesta).
  const jazzPhrase = {
    barInPhrase: 0,
    phraseLength: 3,
    prevDegree: null,
  };

  function advanceJazzPhrase(barsRestantesEnClip) {
    if (jazzPhrase.barInPhrase >= jazzPhrase.phraseLength) {
      jazzPhrase.barInPhrase = 0;
      // Frases más LARGAS (3-5 compases) → menos cadencias/"paradas" → más continuidad
      // ("ahora parecen trozos pegados").
      jazzPhrase.phraseLength = 3 + Math.floor(azarDelCompas() * 3);
      // IDIOMA DE LA CARA (2026-09-09): la cara íntima frasea corto y la épica largo. Antes de
      // capar a la ventana, que el capado manda. Ver idioma-de-la-cara.js.
      if (window.IdiomaDeLaCara) jazzPhrase.phraseLength = window.IdiomaDeLaCara.largoDeFrase(jazzPhrase.phraseLength);
      // LA CONVERSACIÓN TERMINA DENTRO DE LA VENTANA (2026-07-31, lección de la falseta):
      // la idea de que "una frase puede abarcar el final de un clip y el principio del
      // siguiente" solo vale si el clip no LOOPEA — y los clips repiten entre
      // regeneraciones, así que la frase cortada por el borde quedaba como pregunta sin
      // respuesta en bucle. La frase NUEVA se capa a los compases que quedan de ventana
      // (la cadencia cae dentro); lejos del borde, conserva sus 3-5.
      const restantes = Number(barsRestantesEnClip);
      if (Number.isFinite(restantes) && restantes >= 1 && restantes < jazzPhrase.phraseLength) {
        jazzPhrase.phraseLength = Math.max(1, Math.floor(restantes));
      }
    }
  }

  // Elección de grado suave con SESGO DE ARCO (arcDir: +1 subir, -1 bajar): además
  // de favorecer pasos pequeños, empuja la línea en la dirección del arco de la frase.
  function chooseSmoothDegreeArc(candidates, previousDegree, arcDir, twoBackDegree) {
    if (!candidates || candidates.length === 0) return '1';
    if (!previousDegree) return pickRandom(candidates);
    const prevSemi = DEGREE_SEMITONES[previousDegree] || 0;
    let pool = candidates.filter((degree) => degree !== previousDegree);
    // ANTI-OSCILACIÓN: no volver al grado de hace 2 notas → evita el bucle A-B-A-B
    // ("se queda en 2 notas"), igual que el árabe.
    if (twoBackDegree) {
      const pruned = pool.filter((degree) => degree !== twoBackDegree);
      if (pruned.length > 0) pool = pruned;
    }
    if (pool.length === 0) pool = candidates;
    const ranked = pool.slice().sort((a, b) => {
      const sa = DEGREE_SEMITONES[a] || 0;
      const sb = DEGREE_SEMITONES[b] || 0;
      const distA = Math.abs(sa - prevSemi);
      const distB = Math.abs(sb - prevSemi);
      const arcA = arcDir * (sa - prevSemi); // bonifica moverse en la dirección del arco
      const arcB = arcDir * (sb - prevSemi);
      return (distA - arcA * 0.6) - (distB - arcB * 0.6);
    });
    if (azarDelCompas() < 0.6) return ranked[0];
    return ranked[Math.min(ranked.length - 1, 1 + Math.floor(azarDelCompas() * 2))];
  }

  // LA VOZ DE BOSSA SE DICE CASI HABLADA (2026-12-25, juez de caras: moderna 23-43 % de paso, slow-bossa 43 %). Espiado: el
  // vibráfono de moderna ya salía de aquí con un 16 %. Los ritmos de bossa van a negras, y este generador posa cada
  // negra en el acorde: sin parte débil donde pisar, la línea era el arpegio (Mi Sol Si Do). Corcovado y Desafinado hacen lo
  // contrario: insisten en una nota y se mueven a la de al lado mientras el acorde cambia debajo. Para la voz que la cara
  // nombra (`vocesPorGrados`): el acorde manda en el 1, en el 3 y en el cierre, siempre con su nota más cercana; lo demás son
  // grados vecinos y notas repetidas, y un salto corto al abrir frase. Cada dos compases la voz descansa en una larga. La continuidad va en
  // la altura que SONÓ, no en el grado: el mismo grado sobre otro acorde es otra nota. Una frase por voz, que la contramelodía no le mueva el hilo.
  // La escala es la bebop sin su nota de paso cromática: a negras, esa nota no pasa, se queda sonando.
  const NOTA_DE_PASO_BEBOP = { maj7: '#5', dom7: '7', m7: '7' };
  const escalaDeLaVozEn = (calidad) => {
    const tipoDeAcorde = BEBOP_SCALES[calidad] ? calidad : 'maj7';
    return BEBOP_SCALES[tipoDeAcorde].filter((grado) => grado !== NOTA_DE_PASO_BEBOP[tipoDeAcorde]);
  };
  const PASOS_DEL_COMPAS_DE_BOSSA = 16;
  const RITMOS_DE_REPOSO = [[4, 4, 8], [6, 2, 8], [3, 3, 10], [2, 2, 4, 8]];
  const PROBABILIDAD_DE_INSISTIR = 0.24;
  const PROBABILIDAD_DE_GIRAR = 0.22;
  const hiloDeLaVoz = new Map();   // pista → { claseAnterior, compasEnLaFrase, largoDeLaFrase, sentido }
  function decirLaFraseHablada(pista, chordSymbol, calidad, compasesRestantes, compas) {
    let hilo = hiloDeLaVoz.get(pista);
    if (!hilo) { hilo = { claseAnterior: null, compasEnLaFrase: 0, largoDeLaFrase: 4, sentido: 1 }; hiloDeLaVoz.set(pista, hilo); }
    if (hilo.compasEnLaFrase >= hilo.largoDeLaFrase) hilo.compasEnLaFrase = 0;
    if (hilo.compasEnLaFrase === 0 && Number(compasesRestantes) >= 1) hilo.largoDeLaFrase = Math.min(4, Math.floor(Number(compasesRestantes)));
    const cierraLaFrase = hilo.compasEnLaFrase === hilo.largoDeLaFrase - 1;
    if (hilo.compasEnLaFrase === 0) hilo.sentido = 1;                                        // el arco: abre subiendo…
    else if (hilo.compasEnLaFrase === Math.floor(hilo.largoDeLaFrase / 2)) hilo.sentido = -1;   // …y vuelve a casa bajando
    // Los ritmos de la canción (12-27): ocho para todas las bossas era el molde que se reconocía.
    const duraciones = window.RitmosDeLaCancion?.duracionesDelCompas({ genero: 'bossanova', compas, sitio: hilo.compasEnLaFrase, cierra: cierraLaFrase })
      || pickRandom(cierraLaFrase || hilo.compasEnLaFrase % 2 === 1 ? RITMOS_DE_REPOSO : BOSSA_RHYTHMS).slice();
    const claseDe = (grado) => ((Math.round(toMidi(grado, chordSymbol, 60)) % 12) + 12) % 12;
    // Distancia con signo por el camino corto (−5…+6): la octava la pone quien escribe el clip.
    const distanciaA = (grado) => { const vuelta = (claseDe(grado) - hilo.claseAnterior + 12) % 12; return vuelta > 6 ? vuelta - 12 : vuelta; };
    const escalaDeLaVoz = escalaDeLaVozEn(calidad);
    const vecino = (candidatos, sentido) => {
      const deCerca = candidatos.map((grado) => ({ grado, distancia: distanciaA(grado) })).filter(({ distancia }) => distancia * sentido > 0)
        .sort((a, b) => Math.abs(a.distancia) - Math.abs(b.distancia));
      return deCerca.length ? deCerca[0] : null;
    };
    const dichos = [];
    let repetidasSeguidas = 0;
    let pasoDelCompas = 0;
    duraciones.forEach((duracion, indice) => {
      const enElTres = pasoDelCompas === 8;
      pasoDelCompas += duracion;
      const enElUno = indice === 0;
      const esElCierre = cierraLaFrase && indice === duraciones.length - 1;
      let grado;
      if (hilo.claseAnterior === null) grado = pickRandom(CHORD_TONES[calidad]);
      else if (enElUno && hilo.compasEnLaFrase === 0) {
        const saltosCortos = CHORD_TONES[calidad].filter((tono) => Math.abs(distanciaA(tono)) <= 5);   // la frase nueva abre con un salto corto
        grado = pickRandom(saltosCortos.length ? saltosCortos : CHORD_TONES[calidad]);
      } else if (enElUno || esElCierre) {
        // El acorde nuevo debajo de la misma nota, o de su vecina: la nota del acorde más cercana a la que sonaba.
        grado = CHORD_TONES[calidad].slice().sort((a, b) => Math.abs(distanciaA(a)) - Math.abs(distanciaA(b)))[0];
      } else if (enElTres) {
        // Sigue en el sentido que traía si el acorde tiene ahí una vecina; si no, la más cercana.
        const siguiendo = vecino(CHORD_TONES[calidad], hilo.sentido);
        grado = siguiendo && Math.abs(siguiendo.distancia) <= 2 ? siguiendo.grado
          : CHORD_TONES[calidad].slice().sort((a, b) => Math.abs(distanciaA(a)) - Math.abs(distanciaA(b)))[0];
      } else {
        if (azarDelCompas() < PROBABILIDAD_DE_GIRAR) hilo.sentido = -hilo.sentido;
        const laMisma = escalaDeLaVoz.find((candidato) => distanciaA(candidato) === 0);
        if (laMisma && repetidasSeguidas < 2 && azarDelCompas() < PROBABILIDAD_DE_INSISTIR) grado = laMisma;
        else grado = (vecino(escalaDeLaVoz, hilo.sentido) || vecino(escalaDeLaVoz, -hilo.sentido) || { grado: CHORD_TONES[calidad][0] }).grado;
      }
      repetidasSeguidas = hilo.claseAnterior === claseDe(grado) ? repetidasSeguidas + 1 : 0;
      hilo.claseAnterior = claseDe(grado);
      dichos.push(grado);
    });
    hilo.compasEnLaFrase += 1;
    return { degrees: dichos, durations: duraciones, tokens: dichos.map((grado, indice) => `${grado}:${duraciones[indice]}`), totalDuration: PASOS_DEL_COMPAS_DE_BOSSA };
  }

  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    azarDelCompas = (window.AZAR_SEMBRADO !== false && window.Semillas)
      ? window.Semillas.dadoDelCompas('jazz', String(genreKey || ''), config.voice, config.absBar) : Math.random;
    const barDuration = Math.max(1, Number(config.barDuration) || 16);
    const development = Math.max(0, Math.min(1, Number(config.development) || 0));
    const quality = chordQuality(chordSymbol);
    if (barDuration === PASOS_DEL_COMPAS_DE_BOSSA && window.OrchestralMelodyGenerator?.laCaraLaCantaPorGrados?.(config.voice)) {
      return decirLaFraseHablada(String(config.voice), chordSymbol, quality, config.barsRestantesEnClip, config.absBar);
    }
    const chordTones = CHORD_TONES[quality];
    let tensions = TENSIONS[quality];
    const guideTones = GUIDE_TONES[quality];
    const bebopScale = BEBOP_SCALES[quality] || chordTones.concat(tensions);

    // Reloj de fraseo (persistente entre compases).
    advanceJazzPhrase(config.barsRestantesEnClip);
    const denom = Math.max(1, jazzPhrase.phraseLength - 1);
    const phrasePos = jazzPhrase.barInPhrase / denom;   // 0 (inicio frase) .. 1 (final)
    const isLastBarOfPhrase = jazzPhrase.barInPhrase >= jazzPhrase.phraseLength - 1;
    const isAnswerHalf = phrasePos >= 0.5;               // 2ª mitad = respuesta (resuelve)
    const arcDir = phrasePos < 0.5 ? 1 : -1;             // arco: sube y luego baja

    // Ritmo: elegir un patrón jazz. Hacia el clímax (development) un FLOREO bebop
    // ocasional: subdividir UNA nota larga (no todas → evita ametralladora de 16avos
    // que sonaba "degenerada" en la trompeta).
    // Pool de ritmo por género: salsa/latin = montuno sincopado, bossanova = suave,
    // resto (jazz/lofi/chillout) = swing del jazz.
    const jmGenre = String(genreKey || '').toLowerCase();
    const rhythmPool = (jmGenre === 'salsa' || jmGenre === 'latin') ? MONTUNO_RHYTHMS
      : (jmGenre === 'bossanova' ? BOSSA_RHYTHMS : JAZZ_RHYTHMS);
    // PERFIL POR SUBGÉNERO DE JAZZ (2026-07-13): antes swing/bebop/ballad/cool/modal compartían el
    // MISMO generador → sonaban igual. Ahora el subgénero de la receta modula densidad y cromatismo:
    // bebop = denso y cromático (ametralladora de corcheas con nota de paso); ballad = espacioso
    // (notas largas, poco floreo); cool = aireado; modal = escalar y poco cromático (color modal, no
    // bebop). El resto (swing/blues/otros géneros) mantiene el comportamiento de siempre.
    const recetaJazz = (typeof window !== 'undefined' && window.state && window.state.autoComposerSongRecipe) || {};
    const subgeneroJazz = String(recetaJazz.subgenre || '').toLowerCase();
    let densidadJazz = 1;    // >1 más notas/floreos (bebop); <1 más aire (ballad/cool)
    let cromatismoJazz = 1;  // <1 menos nota de paso cromática (modal/ballad = más diatónico)
    if (subgeneroJazz === 'bebop')       { densidadJazz = 1.5; cromatismoJazz = 1.3; }
    // ESCALA ALTERADA SOBRE LA DOMINANTE (2026-09-02, dictamen: "el solista no usa las
    // escalas alteradas"): en bebop y swing el V7 lleva además #9 y b5 (con b9 y b13 ya
    // presentes = la alterada entera). Ballad/cool/modal se quedan en 9 y 13: allí la
    // alterada suena a error, no a idioma. Solo en tiempos débiles (los fuertes anclan al
    // acorde), así la tensión resuelve sola.
    if ((quality === 'dom7')
        && (subgeneroJazz === 'bebop' || subgeneroJazz === 'swing' || !subgeneroJazz)) {
      tensions = tensions.concat(['#9', 'b5']);
    }
    else if (subgeneroJazz === 'ballad') { densidadJazz = 0.55; cromatismoJazz = 0.7; }
    else if (subgeneroJazz === 'cool')   { densidadJazz = 0.8; cromatismoJazz = 0.9; }
    else if (subgeneroJazz === 'modal')  { densidadJazz = 0.9; cromatismoJazz = 0.55; } // escalar, casi sin cromatismo
    // SESGO DE DENSIDAD RÍTMICA: bebop tira de los patrones con MÁS notas; ballad de los espaciados.
    let durations;
    if (rhythmPool === JAZZ_RHYTHMS && (subgeneroJazz === 'bebop' || subgeneroJazz === 'ballad')) {
      const porNotas = JAZZ_RHYTHMS.slice().sort((a, b) => b.length - a.length); // densos → espaciados
      const mitad = subgeneroJazz === 'bebop'
        ? porNotas.slice(0, Math.ceil(porNotas.length / 2))          // mitad más densa
        : porNotas.slice(Math.floor(porNotas.length / 2));           // mitad más espaciada
      durations = pickRandom(mitad.length ? mitad : porNotas).slice();
    } else {
      durations = pickRandom(rhythmPool).slice();
    }
    // CADA CANCIÓN, SUS RITMOS (2026-12-27): nueve para todas era el molde que se reconocía. Ver ritmos-de-la-cancion.js.
    const ritmoDeLaCancion = barDuration === PASOS_DEL_COMPAS_DE_BOSSA
      ? window.RitmosDeLaCancion?.duracionesDelCompas({ genero: jmGenre, compas: config.absBar, sitio: jazzPhrase.barInPhrase, cierra: isLastBarOfPhrase }) : null;
    if (ritmoDeLaCancion) durations = ritmoDeLaCancion;
    // FLOREO bebop: más frecuente en bebop, casi nulo en ballad (× densidadJazz).
    if (development > 0.6 && azarDelCompas() < development * 0.5 * densidadJazz) {
      const longIdx = durations.findIndex((d) => d >= 4);
      if (longIdx >= 0) {
        const d = durations[longIdx];
        durations.splice(longIdx, 1, 2, d - 2);
      }
    }
    let durationSum = durations.reduce((sum, value) => sum + value, 0);
    if (durationSum !== barDuration) {
      durations = [];
      let remaining = barDuration;
      while (remaining > 0) {
        const note = remaining >= 2 ? 2 : remaining; // rellenar en corcheas
        durations.push(note);
        remaining -= note;
      }
    }

    // Asignar grados con CONTINUIDAD (empezar donde acabó el compás anterior), arco y
    // cadencia/pregunta-respuesta al final del compás.
    const degrees = [];
    let accumulated = 0;
    let previousDegree = jazzPhrase.prevDegree; // continuidad entre compases
    let twoBackDegree = null;
    for (let index = 0; index < durations.length; index += 1) {
      const isStrongBeat = accumulated % 4 === 0; // negra (downbeat)
      const isLastNoteOfBar = index === durations.length - 1;
      let candidates;
      if (isLastNoteOfBar && isLastBarOfPhrase) {
        candidates = guideTones;                     // CADENCIA SUAVE: guide tone (sin parón en tónica) → fluye
      } else if (isLastNoteOfBar && !isAnswerHalf) {
        candidates = tensions.concat(['5']);         // PREGUNTA: dejar abierto en tensión
      } else if (isStrongBeat) {
        candidates = chordTones;                     // anclar fuertes en chord-tones
      } else {
        // Débiles: bebop fluye por la ESCALA BEBOP (nota de paso cromática); modal/ballad tiran de
        // acorde+tensiones (diatónico) según cromatismoJazz → el modal suena escalar, no bebopero.
        candidates = (cromatismoJazz < 1 && azarDelCompas() > cromatismoJazz)
          ? chordTones.concat(tensions)
          : bebopScale;
      }
      const degree = chooseSmoothDegreeArc(candidates, previousDegree, arcDir, twoBackDegree);
      degrees.push(degree);
      twoBackDegree = previousDegree;
      previousDegree = degree;
      accumulated += durations[index];
    }

    // GESTO DE RIQUEZA — carrera de escala o arpegio largo. El usuario pedía "más escalas,
    // arpegios más largos, compases más completos": en vez del contorno por pasos (que suena
    // a "tu-tu-tu-ti" simple), de vez en cuando el compás entero es un GESTO amplio — una
    // carrera escalar o un arpegio del acorde recorrido de punta a punta, en rejilla densa.
    // Más probable hacia el clímax (development). Resuelve en nota estable para no quedar suelto.
    let gestureApplied = false;
    // Gesto de riqueza (carrera/arpegio largo): más en bebop, menos en ballad (× densidadJazz).
    const gestureChance = (0.2 + development * 0.28) * densidadJazz;
    if (azarDelCompas() < gestureChance && barDuration >= 6) {
      gestureApplied = true;
      const ascending = arcDir >= 0 ? (azarDelCompas() < 0.72) : (azarDelCompas() < 0.28);
      const useArpeggio = azarDelCompas() < 0.5;
      // Compás MÁS COMPLETO: rejilla densa — corcheas, y a veces 16avos para una carrera rápida.
      const stepBase = (!useArpeggio && azarDelCompas() < 0.5) ? 1 : 2;
      durations = [];
      let remainingSteps = barDuration;
      while (remainingSteps > 0) { const d = Math.min(stepBase, remainingSteps); durations.push(d); remainingSteps -= d; }
      // La carrera de corcheas era el mismo compás en todas las canciones: donde la canción tiene ritmo propio, corre sobre él.
      if (ritmoDeLaCancion) durations = ritmoDeLaCancion;
      // Paleta: arpegio del acorde (1-3-5-7 + una tensión) o la escala bebop completa.
      const gesturePalette = useArpeggio
        ? chordTones.concat(tensions.slice(0, 1))
        : bebopScale;
      // Arrancar la carrera/arpegio cerca de donde acabó el compás anterior (continuidad).
      let startIndex = 0;
      const prevSemi = DEGREE_SEMITONES[jazzPhrase.prevDegree];
      if (Number.isFinite(prevSemi)) {
        let bestDist = Infinity;
        for (let k = 0; k < gesturePalette.length; k += 1) {
          const semi = DEGREE_SEMITONES[gesturePalette[k]];
          const dist = Math.abs((Number.isFinite(semi) ? semi : 0) - prevSemi);
          if (dist < bestDist) { bestDist = dist; startIndex = k; }
        }
      }
      degrees.length = 0;
      for (let i = 0; i < durations.length; i += 1) {
        const offset = ascending ? i : -i;
        const idx = (((startIndex + offset) % gesturePalette.length) + gesturePalette.length * 16) % gesturePalette.length;
        degrees.push(gesturePalette[idx]);
      }
      // Resolver el final del gesto en una nota estable (guide tone al cerrar frase, si no chord-tone).
      const restPalette = isLastBarOfPhrase ? guideTones : chordTones;
      degrees[degrees.length - 1] = restPalette[Math.floor(azarDelCompas() * restPalette.length)];
      previousDegree = degrees[degrees.length - 1];
    }

    // IDIOMA BEBOP — notas de APROXIMACIÓN CROMÁTICA: antes de una nota de acorde en tiempo
    // FUERTE, a veces la nota débil anterior se convierte en un acercamiento por semitono
    // (medio tono por debajo del objetivo). Es el cromatismo que DEFINE el sonido bebop —
    // el equivalente a los ornamentos/giros del maqam que hacen que el árabe suene árabe.
    // (Se omite si el compás es un GESTO: la carrera/arpegio ya es el idioma de ese compás.)
    if (!gestureApplied) {
      let posBeat = 0;
      const beatPos = durations.map((d) => { const p = posBeat; posBeat += d; return p; });
      for (let i = 0; i < degrees.length - 1; i += 1) {
        const thisWeak = (beatPos[i] % 4) !== 0;
        const nextStrong = (beatPos[i + 1] % 4) === 0;
        if (thisWeak && nextStrong && azarDelCompas() < 0.42) {
          const targetSemi = DEGREE_SEMITONES[degrees[i + 1]];
          if (Number.isFinite(targetSemi)) {
            const approachSemi = (((targetSemi % 12) - 1) + 12) % 12; // medio tono por debajo
            const appDeg = SEMITONE_TO_DEGREE[approachSemi];
            if (appDeg) degrees[i] = appDeg;
          }
        }
      }
    }

    jazzPhrase.prevDegree = previousDegree;  // recordar para el siguiente compás
    jazzPhrase.barInPhrase += 1;

    const tokens = degrees.map((degree, index) => `${degree}:${durations[index]}`);
    const totalDuration = durations.reduce((sum, value) => sum + value, 0);
    return { tokens, degrees, durations, totalDuration };
  }

  function generatePhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    const length = Math.max(1, Math.min(64, Number(config.length) || 4));
    const rhythmic = generateRhythmicPhrase(genreKey, chordSymbol, { barDuration: length * 2 });
    return rhythmic.degrees.slice(0, length);
  }

  // Delega la conversión a MIDI en MelodyNgramSampler si está disponible (misma convención).
  function toMidi(degree, chordSymbol, keyRootMidi) {
    if (window.MelodyNgramSampler && typeof window.MelodyNgramSampler.toMidi === 'function') {
      return window.MelodyNgramSampler.toMidi(degree, chordSymbol, keyRootMidi);
    }
    return Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
  }

  window.JazzMelodyGenerator = {
    isReady: () => window.JAZZ_MELODY_ENABLED !== false,
    generatePhrase,
    generateRhythmicPhrase,
    toMidi,
    chordQuality,
    DEGREE_SEMITONES,
    // CANCIÓN NUEVA = FRASE NUEVA (arrastre 07-19, gemelo del reset de Maqam): sin esto
    // el tema nuevo continuaba desde el último grado y a mitad de frase de la canción
    // anterior. Lo llama el bloque de resets de reroll-song-variation.
    resetSongTheme: () => {
      jazzPhrase.barInPhrase = 0;
      jazzPhrase.phraseLength = 3;
      jazzPhrase.prevDegree = null;
      hiloDeLaVoz.clear();
    },
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[JazzMelodyGenerator] cargado');
})();

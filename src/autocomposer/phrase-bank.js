/**
 * PHRASE BANK — frases MELÓDICAS COMPUESTAS (vocabulario idiomático de dominio público)
 * ============================================================================
 * Generaliza el enfoque de CelticTuneBank (frases reales enteras, no n-gram) a más géneros.
 * El problema de raíz de "no suena como debería": el lead sale de un n-gram/motivo que
 * samplea grados PLAUSIBLES nota a nota — correcto en escala/acorde pero SIN la forma de una
 * melodía COMPUESTA (el gancho, la frase que se recuerda). Celta lo rompió con tunes
 * tradicionales; aquí hacemos lo mismo para los géneros de banda.
 *
 * IMPORTANTE — nada de copyright: NO son transcripciones de temas concretos, sino
 * VOCABULARIO idiomático genérico (el "lick de blues en pentatónica", el "riff de rock",
 * el "vamp funk sincopado") — la GRAMÁTICA del estilo que cualquier músico del género toca,
 * que es dominio público igual que las escalas. Es lo que hace que suene idiomático.
 *
 * Formato de nota: [semitono, corcheas]. `semitono` = intervalo RELATIVO A LA TÓNICA (0 =
 * tónica, 3 = 3ª menor, 6 = blue note b5, 7 = 5ª, 10 = b7, 12 = octava; negativos = octava
 * abajo). `corcheas` = duración en corcheas (el despacho las convierte a steps). Se eligen
 * ESCALAS que funcionan sobre TODA la progresión del género (pentatónica menor sobre el
 * blues I-IV-V, dórico sobre el vamp de funk) → la frase no choca al cambiar el acorde.
 *
 * VARIEDAD: 4-5 frases por género (pickPhrase rota por canción) para que el lick no se repita
 * entre canciones del mismo género — distintos contornos, registros y ritmos.
 *
 * Flag: window.PHRASE_BANK (default ON; =false vuelve al n-gram para estos géneros).
 */
(function () {
  "use strict";

  // Cada frase: { name, notes: [[semitono, corcheas], ...] }. Pensadas como PREGUNTA-
  // RESPUESTA de 2-4 compases (8 corcheas/compás en 4/4) con contorno y reposo idiomáticos.
  const PHRASES = {
    // BLUES — pentatónica menor (0,3,5,7,10) + blue note b5 (6). Funciona sobre I-IV-V.
    blues: [
      {
        name: "blues-call-descend",
        notes: [[10, 1], [7, 1], [6, 1], [5, 1], [3, 2], [0, 1], [3, 1],
                [0, 1], [-2, 1], [0, 2], [3, 1], [0, 3]],
      },
      {
        name: "blues-answer-ascend",
        notes: [[0, 1], [3, 1], [5, 1], [6, 1], [7, 2], [10, 1], [7, 1],
                [5, 1], [3, 1], [5, 1], [3, 1], [0, 3]],
      },
      {
        name: "blues-shuffle-riff",
        notes: [[0, 1], [3, 1], [5, 1], [7, 1], [5, 1], [3, 1], [0, 2],
                [10, 1], [7, 1], [6, 1], [5, 1], [3, 1], [0, 3]],
      },
      {
        name: "blues-high-wail",
        // Grito en registro agudo (octava arriba) que baja resolviendo — blues eléctrico feel.
        notes: [[12, 1], [15, 1], [17, 1], [15, 1], [12, 2], [10, 1], [7, 1],
                [10, 2], [7, 1], [3, 1], [0, 2]],
      },
      {
        name: "blues-slow-bend",
        // Frase lenta y expresiva (notas largas, bends implícitos) para versos/intros.
        notes: [[0, 3], [3, 2], [5, 1], [3, 2], [0, 3], [-2, 3]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "blues-turnaround",
        // El giro que cierra los doce compases y devuelve al principio.
        notes: [[0, 1], [3, 1], [5, 1], [6, 0.5], [7, 0.5], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "blues-llamada-aguda",
        // Arriba y con pocas notas: la llamada, antes de que responda la guitarra.
        notes: [[12, 2], [10, 1], [12, 1], [10, 2], [7, 2]],
      },
      {
        name: "blues-arrastre-grave",
        // Se descuelga por debajo de la tónica y vuelve: el arrastre perezoso.
        notes: [[0, 2], [-2, 1], [0, 1], [3, 2], [0, 2]],
      },
],
    // ROCK — pentatónica menor con saltos de 5ª/octava (riffs enérgicos). Sobre I-bVII-IV/menor.
    rock: [
      {
        name: "rock-pentatonic-riff",
        notes: [[0, 1], [3, 1], [5, 1], [5, 1], [3, 1], [0, 2], [7, 1],
                [5, 1], [3, 1], [0, 1], [-2, 1], [0, 3]],
      },
      {
        name: "rock-octave-hook",
        notes: [[0, 2], [7, 1], [12, 1], [10, 2], [7, 1], [5, 1],
                [7, 2], [5, 1], [3, 1], [0, 4]],
      },
      {
        name: "rock-answer",
        notes: [[7, 1], [5, 1], [3, 1], [5, 1], [3, 1], [0, 1], [3, 1], [0, 1],
                [-2, 1], [0, 2], [3, 1], [0, 3]],
      },
      {
        name: "rock-driving",
        // Motor de corcheas que empuja (verso enérgico).
        notes: [[0, 1], [0, 1], [3, 1], [5, 1], [3, 1], [5, 1], [7, 1], [5, 1],
                [3, 1], [0, 1], [3, 1], [0, 2]],
      },
      {
        name: "rock-high-lead",
        // Solo en registro agudo (octava arriba).
        notes: [[12, 1], [10, 1], [7, 1], [10, 1], [12, 2], [7, 1], [5, 1],
                [7, 2], [3, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "rock-riff-grave",
        // Baja de la tónica: el riff vive en la cuerda gorda, no en el agudo.
        notes: [[0, 1], [0, 0.5], [3, 0.5], [5, 1], [3, 1], [0, 1], [-2, 1], [0, 2]],
      },
      {
        name: "rock-bend-blue",
        // La b5 de paso rapidísima hacia la 5ª: eso es un bend, y es TODO el idioma.
        notes: [[3, 1], [5, 1], [6, 0.5], [7, 1.5], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "rock-octavas",
        // Salta a la octava y desciende: el gesto de abrir un estribillo.
        notes: [[0, 1], [12, 1], [10, 1], [7, 1], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "rock-cierre-largo",
        // Tres notas y una tenida de compás entero: el final sostenido.
        notes: [[7, 2], [5, 2], [3, 4], [0, 8]],
      },
],
    // FUNK — dórico (0,2,3,5,7,9,10) sincopado sobre un vamp de un acorde ("the One").
    funk: [
      {
        name: "funk-dorian-vamp",
        notes: [[0, 1], [3, 1], [5, 1], [3, 1], [5, 1], [7, 1], [9, 1], [7, 1],
                [5, 1], [3, 1], [0, 1], [3, 1], [0, 2]],
      },
      {
        name: "funk-stab-answer",
        notes: [[7, 1], [9, 1], [10, 1], [9, 1], [7, 2], [5, 1], [3, 1],
                [5, 1], [3, 1], [0, 2], [3, 1], [0, 2]],
      },
      {
        name: "funk-syncop-pop",
        // Sincopado con la tónica machacada y salto a la 9ª (color dórico).
        notes: [[0, 1], [0, 1], [3, 1], [0, 1], [5, 1], [3, 1], [2, 1], [0, 1],
                [9, 1], [7, 1], [5, 2]],
      },
      {
        name: "funk-descend-ninth",
        notes: [[10, 1], [9, 1], [7, 1], [5, 1], [3, 1], [2, 1], [3, 1], [5, 1],
                [3, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "funk-grito-corto",
        // Sube de golpe a la b7 y cae: el grito del metal, no una línea.
        notes: [[0, 0.5], [3, 0.5], [10, 1], [7, 0.5], [5, 0.5], [3, 1], [0, 2]],
      },
      {
        name: "funk-vamp-grave",
        // Se queda abajo dando vueltas: la línea que hace de percusión.
        notes: [[0, 0.5], [0, 0.5], [-2, 1], [0, 0.5], [3, 0.5], [0, 1],
                [0, 0.5], [0, 0.5], [5, 1], [3, 1]],
      },
      {
        name: "funk-respuesta-dorica",
        // La 6ª dórica como color y reposo en la b7: la respuesta de la sección de vientos.
        notes: [[9, 1], [7, 1], [9, 1], [10, 2], [7, 1], [5, 1], [3, 1], [0, 2]],
      },
],
    // POP — pentatónica MAYOR (0,2,4,7,9): hooks cantables, contorno de arco. Robusta sobre
    // las progresiones pop mayores (I-V-vi-IV…) → no choca al cambiar el acorde diatónico.
    pop: [
      {
        name: "pop-hook-arch",
        notes: [[0, 2], [2, 1], [4, 1], [7, 2], [4, 1], [2, 1], [4, 2], [2, 1], [0, 4]],
      },
      {
        name: "pop-lift-hook",
        notes: [[4, 1], [7, 1], [9, 2], [7, 1], [4, 1], [7, 2], [9, 1], [12, 1],
                [9, 2], [7, 1], [4, 3]],
      },
      {
        name: "pop-answer-cadence",
        notes: [[9, 1], [7, 1], [4, 1], [2, 1], [4, 2], [2, 1], [0, 1], [2, 2], [0, 4]],
      },
      {
        name: "pop-verse-simple",
        // Verso simple y silábico (poco rango, cantable).
        notes: [[0, 1], [0, 1], [2, 1], [4, 1], [2, 1], [0, 2], [4, 1], [2, 1], [0, 3]],
      },
      {
        name: "pop-high-topline",
        // Topline agudo del estribillo (octava arriba).
        notes: [[7, 1], [9, 1], [12, 2], [9, 1], [7, 1], [9, 1], [7, 1], [4, 2], [7, 1], [4, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "pop-hook-repetido",
        // La misma célula tres veces con la cola distinta cada vez: así se pega un hook.
        notes: [[5, 1], [5, 1], [7, 2], [5, 1], [5, 1], [3, 2],
                [5, 1], [5, 1], [7, 2], [9, 1], [7, 1], [5, 2]],
      },
      {
        name: "pop-salto-quinta",
        // El salto de 5ª al principio y bajada por grados: cantable a la primera.
        notes: [[0, 2], [7, 2], [5, 1], [4, 1], [2, 2]],
      },
      {
        name: "pop-descenso-cantable",
        // Baja desde la 6ª hasta la tónica sin saltos: la melodía que cualquiera repite.
        notes: [[9, 1], [7, 1], [5, 2], [4, 1], [2, 1], [0, 2]],
      },
      {
        name: "pop-prechorus-tension",
        // Se queda en la 2ª, sin resolver: es el pre-estribillo, tiene que pedir el estribillo.
        notes: [[4, 2], [5, 2], [7, 2], [5, 1], [4, 1], [2, 4]],
      },
],
    // SOUL — blues MAYOR (0,2,3,4,7,9): pentatónica mayor + b3 blue note (el desliz b3→3
    // gospel). Call-and-response con melisma. Robusta sobre soul (Motown mayor/dórico).
    soul: [
      {
        name: "soul-call-bluenote",
        notes: [[0, 1], [3, 1], [4, 2], [2, 1], [0, 1], [4, 1], [7, 2], [4, 1], [2, 1], [0, 4]],
      },
      {
        name: "soul-response-melisma",
        notes: [[9, 1], [7, 1], [9, 1], [7, 2], [4, 1], [3, 1], [4, 1], [2, 1],
                [0, 1], [2, 1], [0, 4]],
      },
      {
        name: "soul-verse",
        notes: [[0, 1], [2, 1], [4, 1], [2, 1], [0, 1], [4, 1], [3, 1], [2, 1], [0, 3]],
      },
      {
        name: "soul-climb",
        // Subida gospel con el desliz b3→3.
        notes: [[0, 1], [3, 1], [4, 1], [7, 1], [9, 1], [7, 1], [4, 1], [3, 1],
                [4, 2], [2, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "soul-melisma",
        // Tres notas rápidas sobre una sílaba y reposo: el adorno vocal del góspel.
        notes: [[5, 0.5], [7, 0.5], [5, 1], [3, 2], [0, 0.5], [2, 0.5], [3, 1], [0, 2]],
      },
      {
        name: "soul-mayor-menor",
        // Roza la b3 y resuelve en la 3ª mayor: el claroscuro que define al soul.
        notes: [[0, 1], [3, 1], [4, 2], [5, 1], [4, 1], [2, 1], [0, 3]],
      },
      {
        name: "soul-frase-larga",
        // Una línea sola en dos compases, con el aire de una voz que sostiene.
        notes: [[7, 3], [9, 1], [7, 2], [5, 2], [4, 2], [2, 2], [0, 4]],
      },
],
    // JAZZ — dórico (0,2,3,5,7,9,10) con cromatismo de aproximación (enclosure bebop). Dórico
    // funciona sobre el pool jazz (dorian/minor/mixolydian modal + el ii-menor del ii-V-I);
    // el color de tonos-guía (3ª/7ª) da el sabor bebop sin tener que seguir cada acorde.
    jazz: [
      {
        name: "jazz-bebop-line",
        notes: [[0, 1], [2, 1], [3, 1], [5, 1], [7, 1], [9, 1], [10, 1], [9, 1],
                [7, 1], [5, 1], [3, 1], [2, 1], [0, 2]],
      },
      {
        name: "jazz-guide-tones",
        notes: [[10, 1], [9, 1], [7, 2], [5, 1], [3, 1], [5, 2], [3, 1], [2, 1], [0, 3]],
      },
      {
        name: "jazz-arpeggio-m7",
        // Arpegio de m7 ascendente-descendente (color modal).
        notes: [[0, 1], [3, 1], [7, 1], [10, 1], [9, 1], [7, 1], [5, 1], [3, 1],
                [2, 1], [0, 2]],
      },
      {
        name: "jazz-turnaround",
        // Giro cromático que cadencia en tónica.
        notes: [[2, 1], [3, 1], [5, 1], [7, 1], [5, 1], [3, 1], [2, 1], [0, 1],
                [-2, 1], [0, 3]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "jazz-bebop-carrerilla",
        // Corcheas seguidas que aterrizan en la 3ª: la línea de bebop clásica.
        notes: [[0, 1], [2, 1], [3, 1], [5, 1], [6, 1], [7, 1], [9, 1], [10, 1], [9, 4]],
      },
      {
        name: "jazz-balada-aire",
        // Cuatro notas en dos compases: la balada vive del silencio entre ellas.
        notes: [[9, 3], [7, 1], [5, 4], [3, 4], [2, 4]],
      },
      {
        name: "jazz-encierro-cromatico",
        // Rodea la nota de destino por arriba y por abajo antes de tocarla (enclosure).
        notes: [[6, 0.5], [4, 0.5], [5, 2], [3, 0.5], [1, 0.5], [2, 2], [0, 2]],
      },
      {
        name: "jazz-cita-alta",
        // Se va a la 9ª y baja con la 6ª de color: el remate de un solo de saxo.
        notes: [[14, 2], [12, 1], [10, 1], [9, 2], [7, 1], [5, 1], [3, 2], [2, 2]],
      },
],
    // RAGGAMUFFIN — pentatónica menor, TOASTING: el gancho dancehall insiste en la nota
    // ancla y rebota corto alrededor (rango estrecho, sincopado, repetición deliberada —
    // lo contrario de la melodía sostenida del roots). Pase de nutrición 2026-09-01
    // (excelencia 54: melodía 33; era el flojo REAL, no reggae/ska que puntúan 96/93).
    raggamuffin: [
      {
        name: "ragga-toast-insistente",
        notes: [[0, 1], [0, 1], [3, 1], [0, 1], [5, 2], [3, 1], [0, 1], [0, 4]],
      },
      {
        name: "ragga-riddim-rebote",
        notes: [[3, 1], [3, 1], [0, 1], [3, 1], [5, 1], [3, 1], [0, 2], [0, 4]],
      },
      {
        name: "ragga-pregunta-calle",
        notes: [[7, 1], [7, 1], [5, 1], [3, 2], [5, 1], [3, 1], [0, 1], [0, 4]],
      },
      {
        name: "ragga-bajada-dancehall",
        notes: [[10, 1], [7, 1], [5, 1], [7, 1], [5, 1], [3, 2], [0, 1], [0, 4]],
      },
      {
        name: "ragga-doble-golpe",
        notes: [[0, 1], [3, 1], [0, 1], [3, 1], [0, 1], [3, 1], [5, 2], [3, 4]],
      },
      {
        name: "ragga-sube-corta",
        notes: [[0, 2], [3, 1], [5, 1], [7, 2], [5, 1], [7, 1], [5, 4]],
      },
      {
        name: "ragga-cierre-grave",
        notes: [[5, 1], [3, 1], [0, 2], [3, 1], [0, 1], [-2, 2], [0, 4]],
      },
    ],
    // REGGAE — pentatónica menor (0,3,5,7,10): melodía "one-drop" suave, notas sostenidas y
    // sincopadas. Robusta sobre el pool reggae (deepHouse/minor/modal = menor/modal).
    reggae: [
      {
        name: "reggae-one-drop",
        notes: [[0, 2], [3, 1], [5, 1], [3, 2], [0, 1], [-2, 1], [0, 4]],
      },
      {
        name: "reggae-skank-answer",
        notes: [[7, 1], [5, 1], [3, 1], [5, 2], [3, 1], [0, 1], [3, 1], [0, 4]],
      },
      {
        name: "reggae-melodica",
        // Línea de melódica sostenida que sube a la 5ª.
        notes: [[0, 2], [3, 1], [5, 1], [7, 2], [5, 1], [3, 1], [0, 4]],
      },
      {
        name: "reggae-rise",
        notes: [[3, 1], [5, 1], [7, 1], [10, 2], [7, 1], [5, 1], [3, 2], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "reggae-skank-melodico",
        // Una nota corta y tres tiempos de aire, cuatro veces: el hueco ES el reggae.
        notes: [[0, 1], [0, 3], [3, 1], [0, 3], [5, 1], [0, 3], [3, 1], [0, 3]],
      },
      {
        name: "reggae-linea-vocal",
        // Cinco notas por grados en el registro de la voz: nada de alardes.
        notes: [[3, 2], [5, 1], [3, 1], [2, 2], [0, 2]],
      },
      {
        name: "reggae-respuesta-alta",
        // La respuesta del metal, arriba y descendiendo hasta el reposo.
        notes: [[9, 1], [7, 1], [5, 2], [3, 1], [2, 1], [0, 2]],
      },
],
    // SKA — mixolidio (0,2,4,5,7,9,10): stabs de brass staccato, upbeats enérgicos. Mayor con
    // b7 → casa con el pool ska (major/mixolydian).
    ska: [
      {
        name: "ska-brass-stab",
        notes: [[0, 1], [4, 1], [7, 1], [7, 1], [4, 1], [0, 1], [4, 2], [2, 1], [0, 2]],
      },
      {
        name: "ska-upbeat-line",
        notes: [[7, 1], [9, 1], [10, 1], [9, 1], [7, 1], [4, 1], [2, 1], [0, 2], [4, 1], [0, 2]],
      },
      {
        name: "ska-run-up",
        // Carrerilla ascendente de la sección de vientos.
        notes: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [9, 1], [10, 1], [9, 1],
                [7, 2], [4, 1], [0, 2]],
      },
      {
        name: "ska-horn-punch",
        notes: [[7, 1], [7, 1], [9, 1], [7, 1], [4, 1], [4, 1], [2, 1], [0, 2], [4, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "ska-metales-corto",
        // Sube de un tirón y cae: el apunte de la sección de vientos entre frase y frase.
        notes: [[0, 0.5], [3, 0.5], [5, 0.5], [7, 0.5], [5, 1], [3, 1], [0, 2], [0, 2]],
      },
      {
        name: "ska-upbeat-riff",
        // Arranca arriba en el contratiempo y baja escalonando: enérgico, sin respirar.
        notes: [[7, 0.5], [7, 0.5], [9, 1], [7, 0.5], [5, 0.5], [3, 1], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "ska-fanfarria",
        // Arpegio mayor hasta la octava y vuelta: la fanfarria luminosa del género.
        notes: [[0, 1], [4, 1], [7, 1], [12, 1], [7, 1], [4, 1], [0, 2]],
      },
],
    // SALSA — pentatónica mayor arpegiada (montuno de trompeta/piano). Sobre soulfulHouse/disco/pop.
    salsa: [
      {
        name: "salsa-montuno-lead",
        notes: [[0, 1], [4, 1], [7, 1], [4, 1], [0, 1], [7, 1], [4, 1], [7, 1], [9, 1], [7, 1], [4, 2]],
      },
      {
        name: "salsa-trumpet-hit",
        notes: [[7, 1], [9, 1], [12, 2], [9, 1], [7, 1], [9, 2], [7, 1], [4, 1], [0, 2]],
      },
      {
        name: "salsa-guajeo",
        // Guajeo (patrón arpegiado del piano/tres sobre el que descansa la clave).
        notes: [[4, 1], [7, 1], [9, 1], [7, 1], [4, 1], [2, 1], [4, 1], [7, 1], [4, 1], [2, 1], [0, 2]],
      },
      {
        name: "salsa-mambo-hit",
        notes: [[0, 1], [7, 1], [12, 1], [9, 1], [7, 1], [4, 1], [7, 2], [4, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "salsa-montuno-alto",
        // Célula de dos que se repite subiendo: el montuno del piano hecho melodía.
        notes: [[0, 0.5], [4, 0.5], [7, 1], [4, 0.5], [7, 0.5], [12, 1],
                [7, 0.5], [4, 0.5], [0, 1], [4, 0.5], [0, 0.5], [-5, 1]],
      },
      {
        name: "salsa-pregon",
        // Frase corta y aire para que conteste el coro: llamada y respuesta.
        notes: [[7, 1], [9, 1], [7, 2], [4, 2], [0, 2]],
      },
      {
        name: "salsa-mambo-metales",
        // El bloque de metales: notas cortas, todas iguales, empujando el clímax.
        notes: [[0, 0.5], [0, 0.5], [4, 0.5], [4, 0.5], [7, 1], [4, 0.5], [0, 0.5], [4, 1], [0, 2]],
      },
],
    // LATIN — pentatónica mayor (línea de montuno más melódica que salsa). Mismo pool mayor.
    latin: [
      {
        name: "latin-montuno-line",
        notes: [[0, 1], [2, 1], [4, 1], [7, 1], [9, 1], [7, 1], [4, 1], [2, 1], [0, 2], [4, 1], [2, 1], [0, 2]],
      },
      {
        name: "latin-answer",
        notes: [[9, 1], [7, 1], [4, 1], [7, 1], [4, 1], [2, 1], [4, 1], [0, 2], [2, 1], [0, 3]],
      },
      {
        name: "latin-cascade",
        // Cascada descendente desde la octava.
        notes: [[12, 1], [9, 1], [7, 1], [4, 1], [2, 1], [0, 1], [4, 1], [7, 1], [4, 1], [2, 1], [0, 2]],
      },
      {
        name: "latin-son-montuno",
        notes: [[0, 1], [2, 1], [4, 1], [4, 1], [2, 1], [0, 1], [7, 1], [4, 1], [2, 2], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "latin-clave-melodica",
        // Los acentos caen donde la clave, no en el pulso: el idioma antes que la escala.
        notes: [[0, 1.5], [3, 1.5], [5, 1], [0, 1.5], [3, 1.5], [7, 1]],
      },
      {
        name: "latin-guajira",
        // Sube por el arpegio mayor y se descuelga: luminosa y campesina.
        notes: [[0, 1], [4, 1], [7, 2], [9, 1], [7, 1], [4, 2], [0, 2], [4, 2], [2, 2], [0, 2]],
      },
      {
        name: "latin-cierre-seco",
        // Dos golpes y silencio: el remate al unísono de toda la banda.
        notes: [[7, 1], [0, 1], [0, 6]],
      },
],
    // BOSSANOVA — mayor/jónico (0,2,4,5,7,9,11): frase lírica y suave, notas largas (jazz brasileño).
    bossanova: [
      {
        name: "bossa-lyric",
        notes: [[0, 2], [2, 1], [4, 2], [5, 1], [4, 1], [2, 2], [0, 2], [-1, 1], [0, 4]],
      },
      {
        name: "bossa-answer",
        notes: [[9, 1], [7, 2], [5, 1], [4, 1], [2, 2], [0, 1], [2, 1], [0, 4]],
      },
      {
        name: "bossa-descend-maj7",
        // Descenso lírico con la maj7 (color de acorde mayor 7 brasileño).
        notes: [[11, 1], [9, 1], [7, 1], [5, 1], [4, 2], [2, 1], [0, 2], [2, 1], [0, 3]],
      },
      {
        name: "bossa-syncop",
        // Frase sincopada al estilo de la bossa de los 50 (arpegio suave).
        notes: [[0, 1], [4, 1], [7, 1], [9, 1], [7, 2], [4, 1], [5, 1], [4, 1], [2, 2], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "bossa-nota-repetida",
        // Una sola nota repetida sobre acordes que cambian debajo (bossa nova pura): la melodía
        // no se mueve, se mueve la armonía. Lo contrario de lo que hace un generador.
        notes: [[2, 1], [2, 1], [2, 2], [2, 1], [2, 1], [2, 2],
                [2, 1], [2, 1], [0, 2], [2, 4]],
      },
      {
        name: "bossa-caida-suave",
        // Baja por grados con la 9ª y la 6ª de color, sin acentuar nada.
        notes: [[9, 2], [7, 2], [5, 2], [4, 2], [2, 4], [0, 4]],
      },
      {
        name: "bossa-sincopa-adelantada",
        // Las notas entran medio tiempo antes del acorde: la síncopa característica.
        notes: [[0, 1.5], [4, 1.5], [2, 1], [0, 1.5], [7, 1.5], [4, 1]],
      },
],
    // METAL — frigio (0,1,3,5,7,8,10): galope de corcheas en la tónica (palm-mute) + la b2/b6
    // oscuras. Casa con el pool metal (phrygian/harmonicMinor/minor).
    metal: [
      {
        name: "metal-gallop",
        notes: [[0, 1], [0, 1], [0, 1], [1, 1], [0, 1], [3, 1], [1, 1], [0, 1], [5, 1], [3, 1], [1, 1], [0, 2]],
      },
      {
        name: "metal-power-riff",
        notes: [[0, 2], [7, 1], [8, 1], [7, 2], [5, 1], [3, 1], [1, 1], [0, 4]],
      },
      {
        name: "metal-tremolo",
        // Tremolo de tónica que alterna con b2/b3 (frigio oscuro).
        notes: [[0, 1], [0, 1], [0, 1], [0, 1], [3, 1], [3, 1], [1, 1], [1, 1], [0, 2], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "metal-phrygian-descent",
        // Descenso frigio desde la octava (b7-b6 oscuros).
        notes: [[12, 1], [10, 1], [8, 1], [7, 1], [5, 1], [3, 1], [1, 1], [0, 4]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "metal-galope",
        // Tónica martilleada en galope con la b2 asomando: la palm mute hecha melodía.
        notes: [[0, 0.5], [0, 0.5], [0, 1], [0, 0.5], [0, 0.5], [1, 1],
                [0, 0.5], [0, 0.5], [3, 1], [0, 2]],
      },
      {
        name: "metal-tritono",
        // Tónica contra b5: el intervalo del diablo, alternado sin disimulo.
        notes: [[0, 1], [6, 1], [0, 1], [6, 1], [7, 2], [6, 2]],
      },
      {
        name: "metal-neoclasico",
        // Escala rápida que sube y se para en seco: el shred con freno.
        notes: [[0, 0.5], [3, 0.5], [5, 0.5], [7, 0.5], [8, 0.5], [7, 0.5], [5, 0.5], [3, 0.5], [0, 4]],
      },
],
    // PUNK — pentatónica menor (0,3,5,7,10): riffs rápidos y simples, mucha tónica machacada.
    punk: [
      {
        name: "punk-power-riff",
        notes: [[0, 1], [0, 1], [7, 1], [0, 1], [5, 1], [0, 1], [3, 1], [0, 1], [0, 2]],
      },
      {
        name: "punk-answer",
        notes: [[7, 1], [5, 1], [3, 1], [0, 1], [3, 1], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "punk-verse-drive",
        // Verso machacando la tónica (energía constante).
        notes: [[0, 1], [0, 1], [0, 1], [3, 1], [0, 1], [0, 1], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "punk-octave-jump",
        // Salto de octava agresivo.
        notes: [[0, 1], [12, 1], [0, 1], [12, 1], [7, 1], [5, 1], [3, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "punk-dos-notas",
        // Tónica y 4ª, y ya está. Cuanto menos, más punk.
        notes: [[0, 2], [5, 2], [0, 2], [5, 2]],
      },
      {
        name: "punk-grito",
        // Repite y salta: se canta gritando, no se toca.
        notes: [[0, 1], [0, 1], [3, 2], [0, 1], [0, 1], [5, 2]],
      },
      {
        name: "punk-descarga",
        // Cuatro semicorcheas de arranque y a correr.
        notes: [[0, 0.5], [0, 0.5], [0, 0.5], [0, 0.5], [3, 1], [0, 1], [5, 1], [3, 1], [0, 2]],
      },
],
    // FLAMENCO — falsetas frigias REALES (vocabulario del toque andaluz, dominio público). Solo
    // se usan en palos FRIGIOS (soleá/bulería/tangos…); alegrías/rumba (mayor) siguen con el
    // generador. Frigia 0,1,3,5,7,8,10 + la 3ª MAYOR picante (4) en la resolución (frigio
    // dominante andaluz). El despacho aplica flamenco-idiom encima (ligados/apoyaturas/mordentes).
    flamenco: [
      {
        name: "falseta-cascada-hijaz",
        // La cascada andaluza descendente b6-5-4-b3-b2-1 (el picado que resuelve a la tónica).
        notes: [[8, 1], [7, 1], [5, 1], [3, 2], [1, 1], [0, 3], [3, 1], [5, 1], [3, 1], [1, 1], [0, 4]],
      },
      {
        name: "falseta-cadencia-arpegio",
        // Arpegio DESCENDENTE de la cadencia andaluza (iv-III-II-i: Am-G-F-E) — la firma armónica
        // del flamenco, con la 3ª mayor (4) en el acorde de la tónica (la picardía del "por arriba").
        notes: [[12, 1], [8, 1], [5, 1], [10, 1], [7, 1], [3, 1], [8, 1], [5, 1], [1, 1], [7, 1], [4, 1], [0, 3]],
      },
      {
        name: "falseta-remate-picante",
        // Remate con la 3ª mayor picante + apoyatura b2→1 (el cierre andaluz).
        notes: [[7, 1], [8, 1], [7, 1], [5, 1], [4, 1], [3, 1], [1, 1], [0, 2], [4, 1], [3, 1], [1, 1], [0, 4]],
      },
      {
        name: "falseta-buleria-festera",
        // Falseta festera rítmica (ascenso-descenso ágil, remate b2→1).
        notes: [[0, 1], [3, 1], [5, 1], [7, 1], [8, 1], [7, 1], [5, 1], [3, 1], [1, 1], [0, 1], [3, 1], [1, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "flamenco-remate-frigio",
        // Baja la cadencia andaluza hasta la tónica: b2 → tónica, el cierre del palo.
        notes: [[5, 2], [4, 1], [3, 1], [1, 2], [0, 4]],
      },
      {
        name: "flamenco-quejio",
        // Nota larga, adorno rápido alrededor y vuelta: el ay de la voz, no una escala.
        notes: [[0, 4], [1, 0.5], [0, 0.5], [1, 1], [0, 2], [4, 2], [1, 2], [0, 4]],
      },
      {
        name: "flamenco-picado-rapido",
        // Escala descendente en semicorcheas: el picado de la mano derecha.
        notes: [[8, 0.5], [7, 0.5], [5, 0.5], [4, 0.5], [3, 0.5], [1, 0.5], [0, 1], [0, 4]],
      },
],

    // ─── ELECTRÓNICA ─────────────────────────────────────────────────────────
    // En electrónica el "gancho" es un RIFF/TOPLINE repetitivo hipnótico, no una frase
    // cantable → el despliegue teselado (la frase se repite) ES idiomático. Escala coherente
    // con el pool de cada subgénero (menor trance/dnb/synthwave, phrygian psy/goa, dórico
    // house) para no repetir el choque escala↔progresión. 0.5 corcheas = semicorcheas (16avos).

    // FUSION — electro-funk de banda. No tenía frases (ni modelo, ni backoff): su lead
    // salía del corpus de pop. Estas siete son el vocabulario del género: el vamp dórico
    // que no resuelve, la síncopa que se adelanta al tiempo, el grito corto de los metales
    // y la línea de clavinet que hace de percusión. Ninguna canta más de dos compases: en
    // el funk la frase deja sitio al groove, que es quien manda.
    fusion: [
      {
        name: "fusion-vamp-dorico",
        // No resuelve a la tónica: se queda en la b7 y vuelve a empezar. El vamp.
        notes: [[0, 1], [3, 0.5], [5, 0.5], [3, 1], [10, 2], [7, 1], [5, 1], [3, 2]],
      },
      {
        name: "fusion-sincopa-adelantada",
        // Las notas entran medio tiempo antes: el empuje que define la mano derecha.
        notes: [[0, 0.5], [0, 0.5], [3, 1], [5, 0.5], [3, 0.5], [0, 1], [10, 0.5], [7, 0.5], [5, 1], [3, 2]],
      },
      {
        name: "fusion-grito-de-metales",
        // Sube de golpe a la 9ª y cae: la sección de vientos puntuando, no cantando.
        notes: [[7, 0.5], [10, 0.5], [14, 1], [10, 1], [7, 1], [5, 2], [3, 2]],
      },
      {
        name: "fusion-clavinet-percusivo",
        // Casi todo la misma nota, corta y repetida: la línea que hace de percusión.
        notes: [[0, 0.5], [0, 0.5], [0, 1], [3, 0.5], [0, 0.5], [0, 1],
                [5, 0.5], [3, 0.5], [0, 1], [0, 0.5], [0, 0.5], [3, 1]],
      },
      {
        name: "fusion-linea-de-sinte",
        // Aquí sí canta, y con saltos amplios: es el lado electrónico del género.
        notes: [[0, 1], [7, 1], [10, 2], [12, 1], [10, 1], [7, 2], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "fusion-pregunta-corta",
        // Dos compases: pregunta seca, silencio largo, respuesta que cierra en la 5ª.
        notes: [[3, 0.5], [5, 0.5], [3, 1], [0, 4], [10, 0.5], [7, 0.5], [5, 1], [7, 2]],
      },
      {
        name: "fusion-subida-al-drop",
        // Escalera dórica que se acelera: el puente entre la banda y la máquina.
        notes: [[0, 1], [3, 1], [5, 0.5], [7, 0.5], [10, 0.5], [12, 0.5],
                [10, 0.5], [7, 0.5], [5, 0.5], [3, 0.5], [0, 2]],
      },
    ],
    // TRANCE — menor natural (0,2,3,5,7,8,10): topline arpegiado uplifting + pluck-hook.
    trance: [
      {
        name: "trance-uplifting-topline",
        notes: [[0, 0.5], [3, 0.5], [7, 0.5], [10, 0.5], [12, 0.5], [10, 0.5], [7, 0.5], [3, 0.5],
                [5, 0.5], [8, 0.5], [12, 0.5], [8, 0.5], [5, 0.5], [3, 0.5], [0, 1]],
      },
      // Cinco frases que no acaban en la raíz (2026-11-02, «cae muchas veces a lo mismo»: 64 % de las frases cerraban ahí).
      { name: "trance-pregunta-abierta", notes: [[0, 2], [3, 1], [5, 1], [7, 2], [10, 2], [12, 2], [10, 1], [7, 3]] },
      { name: "trance-baja-a-la-tercera", notes: [[7, 2], [8, 1], [7, 1], [5, 2], [3, 2], [5, 2], [7, 2], [3, 4]] },
      { name: "trance-escalera-rota", notes: [[0, 1], [3, 1], [2, 1], [5, 1], [3, 1], [7, 1], [5, 2], [10, 2], [7, 2], [8, 4]] },
      { name: "trance-novena-suspendida", notes: [[12, 3], [10, 1], [7, 2], [10, 2], [14, 4], [12, 2], [14, 2]] },
      { name: "trance-respuesta-larga", notes: [[3, 4], [5, 2], [7, 2], [8, 4], [7, 2], [5, 2]] },
      {
        name: "trance-pluck-hook",
        notes: [[0, 1], [7, 1], [10, 1], [7, 1], [12, 1], [7, 1], [10, 1], [8, 2], [7, 1], [3, 1], [0, 2]],
      },
      {
        name: "trance-anthem-hook",
        // El himno: notas LARGAS que suben — lo que canta el público en el break.
        notes: [[0, 2], [3, 2], [7, 2], [10, 2], [12, 2], [10, 2], [8, 2], [7, 2]],
      },
      {
        name: "trance-gate-riff",
        // Corcheas con la octava recortada: el gate del trance clásico.
        notes: [[7, 0.5], [7, 0.5], [12, 0.5], [7, 0.5], [10, 0.5], [7, 0.5], [8, 0.5], [7, 0.5],
                [5, 0.5], [5, 0.5], [10, 0.5], [5, 0.5], [8, 0.5], [5, 0.5], [7, 0.5], [3, 0.5]],
      },
      {
        name: "trance-emotional-fall",
        // La caída melancólica que resuelve en la tónica.
        notes: [[12, 2], [10, 1], [8, 1], [7, 2], [5, 1], [3, 1], [2, 2], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30: el pool entero arrancaba en la tónica y subía. —
      {
        name: "trance-descenso-desde-arriba",
        // Entra en la octava y cae: la topline que ya viene lanzada, no la que despega.
        notes: [[12, 2], [10, 1], [8, 1], [7, 2], [5, 1], [3, 1], [0, 4]],
      },
      {
        name: "trance-pedal-y-salto",
        // Insiste en la tónica y se descuelga a la octava: tensión por repetición.
        notes: [[0, 1], [0, 1], [0, 1], [7, 1], [0, 1], [0, 1], [12, 2], [10, 1], [7, 1], [5, 2]],
      },
      {
        name: "trance-gate-16avos",
        // Semicorcheas con hueco (el gate del trance), no corcheas cantadas.
        notes: [[7, 0.5], [7, 0.5], [10, 0.5], [7, 0.5], [5, 1], [7, 0.5], [7, 0.5], [3, 1], [0, 2], [0, 1]],
      },
      {
        name: "trance-cadencia-larga",
        // Cuatro notas en dos compases: el breakdown, donde la línea por fin respira.
        notes: [[5, 4], [3, 4], [7, 4], [0, 4]],
      },
],
    // PSYTRANCE — phrygian (0,1,3,5,7,8,10): línea rodante de 16avos con la b2 hipnótica.
    psytrance: [
      {
        name: "psy-rolling-line",
        notes: [[0, 0.5], [1, 0.5], [0, 0.5], [3, 0.5], [0, 0.5], [5, 0.5], [3, 0.5], [1, 0.5],
                [0, 0.5], [7, 0.5], [5, 0.5], [3, 0.5], [1, 0.5], [0, 0.5], [0, 1]],
      },
      {
        name: "psy-morphing-lead",
        notes: [[0, 0.5], [0, 0.5], [8, 0.5], [7, 0.5], [0, 0.5], [0, 0.5], [10, 0.5], [8, 0.5],
                [7, 0.5], [5, 0.5], [3, 0.5], [1, 0.5], [0, 1]],
      },
      {
        name: "psy-acid-twist",
        // Pedal de tónica con la b2 mordiendo entre medias.
        notes: [[0, 0.5], [0, 0.5], [1, 0.5], [0, 0.5], [7, 0.5], [0, 0.5], [8, 0.5], [0, 0.5],
                [0, 0.5], [0, 0.5], [3, 0.5], [0, 0.5], [10, 0.5], [8, 0.5], [7, 0.5], [5, 0.5]],
      },
      {
        name: "psy-octave-chase",
        // La tónica alterna con toda la escala descendiendo: hipnosis por repetición.
        notes: [[0, 0.5], [12, 0.5], [0, 0.5], [10, 0.5], [0, 0.5], [8, 0.5], [0, 0.5], [7, 0.5],
                [0, 0.5], [5, 0.5], [0, 0.5], [3, 0.5], [0, 0.5], [1, 0.5], [0, 1]],
      },
      {
        name: "psy-dark-question",
        // Frase más lenta para el breakdown, con la b2 sostenida.
        notes: [[0, 1], [3, 1], [1, 2], [0, 1], [8, 1], [7, 2]],
      },
          // — AMPLIACIÓN 2026-08-30: su pool era todo 16avos rodantes. —
      {
        name: "psy-hueco-hipnotico",
        // Dos notas y aire: el hueco es lo que hipnotiza, no el relleno.
        notes: [[0, 1], [0, 1], [7, 2], [0, 1], [0, 1], [10, 2]],
      },
      {
        name: "psy-cascada-descendente",
        // Baja la escala entera en 16avos y se para en seco sobre la tónica.
        notes: [[12, 0.5], [10, 0.5], [8, 0.5], [7, 0.5], [5, 0.5], [3, 0.5], [2, 0.5], [0, 0.5], [0, 4]],
      },
      {
        name: "psy-pedal-tenido",
        // Una nota tenida casi el compás entero y un remate: lo contrario del rodante.
        notes: [[0, 6], [3, 1], [0, 1]],
      },
      {
        name: "psy-alternancia-octava",
        // Alterna con la octava y va bajando la nota alta: el efecto de motor que se abre.
        notes: [[0, 0.5], [12, 0.5], [0, 0.5], [12, 0.5], [0, 0.5], [10, 0.5], [0, 0.5], [10, 0.5],
                [0, 0.5], [8, 0.5], [0, 0.5], [8, 0.5], [0, 2]],
      },
],
    // GOA — phrygian: línea acid ondulante ascendente-descendente.
    goa: [
      {
        name: "goa-acid-line",
        notes: [[0, 0.5], [3, 0.5], [5, 0.5], [7, 0.5], [8, 0.5], [7, 0.5], [5, 0.5], [3, 0.5],
                [1, 0.5], [0, 0.5], [7, 0.5], [0, 0.5], [8, 0.5], [0, 1]],
      },
      {
        name: "goa-rolling-303",
        // 16avos rodantes (1 compás exacto): pregunta que sube y cae con la b2.
        notes: [[0, 0.5], [3, 0.5], [1, 0.5], [0, 0.5], [5, 0.5], [3, 0.5], [1, 0.5], [0, 0.5],
                [7, 0.5], [5, 0.5], [3, 0.5], [1, 0.5], [8, 0.5], [7, 0.5], [5, 0.5], [0, 0.5]],
      },
      {
        name: "goa-morph-lead",
        // Motivo más lento (1 compás) con la b6 oscura.
        notes: [[0, 1], [1, 1], [3, 1], [1, 1], [8, 1], [7, 1], [5, 1], [0, 1]],
      },
      {
        name: "goa-hypno-pedal",
        // Pedal de tónica con la b2 y la b6 asomando: el trance de Goa es hipnosis.
        notes: [[0, 0.5], [0, 0.5], [1, 0.5], [0, 0.5], [0, 0.5], [8, 0.5], [0, 0.5], [7, 0.5],
                [0, 0.5], [0, 0.5], [3, 0.5], [1, 0.5], [0, 0.5], [10, 0.5], [8, 0.5], [7, 0.5]],
      },
      {
        name: "goa-ascending-spiral",
        // Espiral que sube por la escala y se desploma a la tónica.
        notes: [[0, 1], [1, 1], [3, 1], [5, 1], [7, 1], [8, 1], [10, 1], [12, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "goa-mantra",
        // Célula de tres que se repite y luego se abre: la repetición ES el mantra.
        notes: [[0, 1], [3, 1], [0, 1], [0, 1], [3, 1], [0, 1], [5, 1], [3, 1]],
      },
      {
        name: "goa-espiral-descendente",
        // Baja en espiral (dos pasos abajo, uno arriba): la caída que no acaba de caer.
        notes: [[10, 0.5], [8, 0.5], [7, 1], [8, 0.5], [7, 0.5], [5, 1],
                [7, 0.5], [5, 0.5], [3, 1], [5, 0.5], [3, 0.5], [0, 1]],
      },
      {
        name: "goa-respiracion",
        // Cinco notas en dos compases: el claro en medio de la maquinaria.
        notes: [[0, 4], [7, 2], [8, 2], [7, 4], [0, 4]],
      },
      {
        name: "goa-pregunta-aguda",
        // Vive por encima de la octava y no baja: el lead que se queda arriba, brillante.
        notes: [[12, 1], [10, 1], [12, 1], [15, 1], [12, 2], [10, 2]],
      },
],
    // HOUSE — dórico (0,2,3,5,7,9,10): stab groovy + hook vocal.
    house: [
      {
        name: "house-stab-riff",
        notes: [[0, 1], [3, 1], [5, 1], [7, 2], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "house-vocal-hook",
        notes: [[7, 1], [9, 1], [7, 1], [5, 1], [3, 1], [5, 1], [3, 1], [0, 2], [3, 1], [0, 2]],
      },
      {
        name: "house-piano-riff",
        // El piano house de Chicago: acorde roto que baja y rebota.
        notes: [[0, 1], [7, 1], [9, 1], [10, 1], [9, 1], [7, 1], [5, 1], [3, 1],
                [0, 2], [3, 1], [5, 1], [3, 2]],
      },
      {
        // RENOMBRADA (2026-09-15): se llamaba "house-organ-bounce" y el órgano salió del pool
        // de house el 09-09 ("suena a house de hace 20 años") — el nombre prometía un instrumento
        // que el género ya no quiere. La célula es buena y la tocan rhodes/pluck; se nombra por el
        // GESTO, que es lo que no cambia con el timbre.
        name: "house-bounce-sincopado",
        // Sincopada, dos células que se responden.
        notes: [[3, 0.5], [3, 0.5], [5, 1], [3, 0.5], [0, 0.5], [0, 1],
                [7, 0.5], [7, 0.5], [9, 1], [7, 0.5], [5, 0.5], [3, 1]],
      },
      {
        name: "house-diva-rise",
        // Línea de voz que sube hasta la 7ª dórica y se queda ahí.
        notes: [[0, 2], [3, 1], [5, 1], [7, 2], [9, 1], [10, 1], [9, 2], [7, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "house-piano-cascada",
        // Cae desde la octava y rebota antes de tocar suelo: el piano de Chicago.
        notes: [[12, 1], [10, 1], [7, 1], [5, 1], [7, 1], [3, 1], [5, 1], [0, 1]],
      },
      {
        name: "house-diva-llamada",
        // El salto de 6ª al empezar es el gesto: la voz que entra ya arriba y luego baja.
        notes: [[0, 2], [9, 2], [7, 1], [5, 1], [3, 2], [5, 1], [3, 1], [2, 1], [0, 3]],
      },
      {
        // RENOMBRADA (2026-09-15), mismo motivo que house-bounce-sincopado.
        name: "house-terciado",
        // Se mueve por terceras: acompaña y canta a la vez.
        notes: [[3, 1], [5, 1], [7, 2], [5, 1], [3, 1], [0, 2], [3, 1], [5, 1], [3, 1], [2, 1], [0, 2]],
      },
      {
        name: "house-loop-corto",
        // Cuatro notas y medio compás de silencio: para los tramos donde manda el groove.
        notes: [[7, 1], [5, 1], [3, 1], [0, 1], [0, 4]],
      },
],
    // TECHHOUSE — tenía ALIAS a `house` (2026-08-30): después de separarlo de house en
    // timbre, BPM, groove, progresión y perfil de compositor, seguía tocando literalmente
    // sus mismas cinco melodías. Y no es lo mismo: el house canta (piano, órgano, diva) y
    // el tech house NO — su "melodía" es un stab corto y percusivo que rebota entre los
    // bombos y deja el compás lleno de hueco. Pocas notas, registro estrecho, nada de
    // arcos líricos: la línea es un elemento rítmico más.
    techhouse: [
      {
        name: "tech-stab-rebote",
        // Dos notas y hueco: el stab entra en la "y" y no compite con el bombo.
        notes: [[0, 0.5], [0, 0.5], [3, 1], [0, 2], [3, 0.5], [5, 0.5], [3, 1], [0, 2]],
      },
      {
        name: "tech-bleep-corto",
        // Bleep agudo, célula de tres que se desplaza — la firma percusiva del género.
        notes: [[7, 0.5], [7, 0.5], [10, 1], [7, 2], [5, 0.5], [7, 0.5], [5, 1], [3, 2]],
      },
      {
        name: "tech-linea-baja",
        // Casi un bajo melódico: grave, corta y con la 5ª como pivote.
        notes: [[0, 1], [0, 0.5], [7, 0.5], [0, 1], [-2, 1], [0, 2], [3, 1], [0, 1]],
      },
      {
        name: "tech-hueco-y-respuesta",
        // Pregunta muy corta, silencio largo, respuesta que cierra: el fraseo del club.
        notes: [[3, 0.5], [5, 0.5], [3, 1], [0, 4], [3, 0.5], [5, 0.5], [7, 1], [3, 2]],
      },
      {
        name: "tech-ostinato-desplazado",
        // La misma célula dos veces, la segunda corrida medio tiempo (idioma del género).
        notes: [[0, 0.5], [3, 0.5], [0, 1], [0, 0.5], [3, 0.5], [0, 1],
                [5, 0.5], [3, 0.5], [0, 1], [5, 0.5], [3, 0.5], [0, 1]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "tech-nota-sola",
        // Una nota por compás. En tech house el hueco no es falta de ideas: es la idea.
        notes: [[0, 1], [0, 7], [3, 1], [0, 7]],
      },
      {
        name: "tech-triplete-seco",
        // Tres golpes secos y silencio: percusivo, casi un tom afinado.
        notes: [[0, 0.5], [0, 0.5], [3, 0.5], [0, 4.5], [7, 0.5], [7, 0.5], [5, 1]],
      },
      {
        name: "tech-subida-corta",
        // Sube cuatro notas y se corta: el gesto que anuncia el cambio de sección.
        notes: [[0, 0.5], [3, 0.5], [5, 0.5], [7, 0.5], [0, 6]],
      },
      {
        name: "tech-eco-de-octava",
        // La misma célula arriba y abajo, con hueco en medio: profundidad sin notas nuevas.
        notes: [[0, 0.5], [3, 0.5], [0, 3], [12, 0.5], [15, 0.5], [12, 3]],
      },
],
    // DEEPHOUSE — dórico groovy y suave.
    deephouse: [
      {
        name: "deep-groove-riff",
        notes: [[0, 1], [2, 1], [3, 1], [5, 1], [3, 1], [2, 1], [0, 2], [7, 1], [5, 1], [3, 2]],
      },
      {
        name: "deep-chord-stab",
        // Stab arpegiado groovy (2 compases exactos).
        notes: [[0, 1], [3, 1], [7, 1], [3, 1], [0, 1], [7, 1], [5, 1], [3, 1],
                [7, 1], [9, 1], [7, 2], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "deep-vocal-hook",
        // Hook vocal lírico (2 compases exactos), cadencia en tónica.
        notes: [[7, 1], [9, 1], [7, 2], [5, 1], [3, 1], [2, 2], [3, 1], [5, 1], [3, 1], [2, 1], [0, 4]],
      },
      {
        name: "deep-rhodes-fall",
        // Caída suave de rhodes, con la 2ª como nota de paso.
        notes: [[9, 1], [7, 1], [5, 2], [3, 1], [2, 1], [0, 2], [3, 1], [5, 1], [3, 2]],
      },
      {
        name: "deep-sub-hook",
        // Pocas notas y largas: el deep respira, no llena.
        notes: [[0, 2], [3, 2], [2, 2], [0, 2], [7, 2], [5, 2], [3, 4]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "deep-rhodes-suspiro",
        // Empieza en la 9ª, no en la tónica: entra ya dentro del acorde, como un Rhodes.
        notes: [[2, 2], [3, 2], [5, 4], [3, 2], [2, 2], [0, 4]],
      },
      {
        name: "deep-caida-jazzy",
        // Baja desde la 6ª dórica dos veces, la segunda se queda en el aire.
        notes: [[9, 1], [7, 1], [5, 2], [3, 1], [2, 1], [0, 2],
                [9, 1], [7, 1], [5, 1], [3, 1], [2, 2]],
      },
      {
        name: "deep-pregunta-abierta",
        // Termina en la 9ª sostenida: no cierra, invita al compás siguiente.
        notes: [[0, 2], [3, 1], [5, 1], [7, 2], [9, 2], [7, 1], [5, 1], [2, 4]],
      },
      {
        name: "deep-bajo-cantado",
        // Se descuelga por debajo de la tónica: el registro cálido del deep de madrugada.
        notes: [[0, 2], [-3, 1], [0, 1], [2, 2], [3, 2], [0, 4]],
      },
],
    // DRUMANDBASS — menor/pent menor: riff sincopado + stab agudo.
    drumandbass: [
      {
        name: "dnb-riff",
        notes: [[0, 1], [0, 1], [3, 1], [0, 1], [7, 1], [5, 1], [3, 1], [0, 1], [10, 1], [7, 1], [5, 2]],
      },
      {
        name: "dnb-lead-stab",
        notes: [[12, 1], [10, 1], [7, 1], [10, 1], [12, 2], [7, 1], [3, 1], [0, 2]],
      },
      {
        name: "dnb-vocal-chop",
        // Trozos cortos de voz picada, la firma del liquid.
        notes: [[10, 0.5], [10, 0.5], [12, 1], [10, 0.5], [7, 0.5], [5, 1],
                [3, 0.5], [0, 0.5], [0, 1], [3, 1], [0, 1]],
      },
      {
        name: "dnb-liquid-line",
        // Liquid: melódica y con aire, no todo stabs.
        notes: [[7, 1], [10, 1], [12, 2], [10, 1], [7, 1], [5, 2], [3, 1], [5, 1], [7, 2]],
      },
      {
        name: "dnb-amen-stab",
        // Stabs secos contra el break, con el pedal de tónica.
        notes: [[0, 1], [0, 0.5], [3, 0.5], [0, 1], [7, 1], [0, 1],
                [10, 0.5], [7, 0.5], [5, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "dnb-half-time-lento",
        // Cinco notas largas CONTRA la batería rápida: el contraste que define el liquid.
        notes: [[0, 4], [3, 2], [5, 2], [3, 4], [0, 4]],
      },
      {
        name: "dnb-reese-grave",
        // Dos notas graves que se balancean: la línea es el bajo, no la melodía.
        notes: [[0, 2], [-2, 2], [0, 2], [3, 2]],
      },
      {
        name: "dnb-picado-agudo",
        // Picoteo arriba, en 16avos: el stab que contesta al break.
        notes: [[12, 0.5], [10, 0.5], [12, 0.5], [15, 0.5], [12, 1],
                [10, 0.5], [7, 0.5], [10, 1], [7, 1], [12, 2]],
      },
      {
        name: "dnb-cierre-cadencial",
        // Baja por grados y se posa en la tónica: cierra de verdad, para finales de sección.
        notes: [[7, 1], [5, 1], [3, 2], [2, 1], [0, 3]],
      },
],
    // DUBSTEP — menor: lead growl a medio tiempo, notas largas.
    dubstep: [
      {
        name: "dubstep-growl-lead",
        notes: [[0, 2], [3, 1], [0, 1], [7, 2], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "dubstep-wobble-riff",
        // Riff de wobble a medio tiempo (2 compases exactos), tónica machacada.
        notes: [[0, 2], [0, 2], [3, 2], [0, 2], [7, 2], [5, 2], [3, 2], [0, 2]],
      },
      {
        name: "dubstep-dark-lead",
        // Lead oscuro con la b6 (2 compases exactos).
        notes: [[0, 2], [3, 1], [5, 1], [3, 2], [8, 2], [7, 1], [5, 1], [3, 2], [0, 4]],
      },
      {
        name: "dubstep-half-time-hook",
        // A medio tiempo de verdad: una nota por compás y silencio alrededor.
        notes: [[0, 4], [3, 2], [0, 2], [7, 4], [5, 2], [3, 2]],
      },
      {
        name: "dubstep-riser-line",
        // Sube hasta la octava para dejar caer el drop.
        notes: [[0, 1], [3, 1], [5, 1], [7, 1], [8, 1], [10, 1], [12, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "dubstep-dos-notas",
        // Dos notas en dos compases. Todo lo demás es sitio para el bajo, que es el tema.
        notes: [[0, 2], [3, 6], [0, 8]],
      },
      {
        name: "dubstep-chirrido-alto",
        // Corto y agudo, y se queda tenido: el chirrido que responde al growl.
        notes: [[12, 1], [10, 1], [12, 1], [8, 1], [7, 4]],
      },
      {
        name: "dubstep-caida",
        // Cuatro notas larguísimas que bajan: la caída lenta antes del drop.
        notes: [[7, 4], [5, 4], [3, 4], [0, 4]],
      },
      {
        name: "dubstep-tresillo-implicito",
        // Grupos de tres sobre un compás de cuatro: el cruce que descoloca sin salirse.
        notes: [[0, 1], [3, 1], [5, 1], [0, 1], [3, 1], [5, 1], [0, 2]],
      },
],
    // DUBSTEP MELÓDICO (2026-12-06, juez de caras, dubstep:melodic: su carta es la melodía cantable sobre el drop, cuatro
    // notas o más por compás, y cantaba las frases de medio tiempo del resto del dubstep: tres notas a negras, saltando,
    // sin una sola frase acabada en nota larga). Menor natural, por grados y la última nota tenida: lo que se tararea
    // encima del drop. Cada frase suma 15 corcheas, no 16: la nota larga entra en la segunda negra del segundo compás y
    // deja la última corchea en silencio. Con la larga pegada al final, la respiración de cadencia la recortaba a una
    // corchea y la frase se quedaba sin reposo. Solo esa cara (resolverClave).
    'dubstep-melodic': [
      {
        name: "dubstep-canta-sube",
        notes: [[3, 1], [5, 1], [7, 2], [5, 1], [3, 1], [2, 2], [3, 1], [5, 1], [8, 1], [7, 4]],
      },
      {
        name: "dubstep-canta-baja",
        // Desde la octava, bajando sin prisa.
        notes: [[12, 2], [10, 1], [8, 1], [7, 2], [8, 1], [7, 1], [5, 1], [3, 1], [5, 1], [3, 4]],
      },
      {
        name: "dubstep-canta-arco",
        // Sube a la quinta y vuelve a dejarse caer en la segunda: pregunta abierta.
        notes: [[0, 1], [2, 1], [3, 2], [5, 1], [7, 1], [5, 2], [3, 1], [2, 1], [3, 1], [2, 4]],
      },
      {
        name: "dubstep-canta-repite",
        // La nota repetida sobre el acorde que cambia: el gancho más sencillo de cantar.
        notes: [[7, 1], [7, 1], [8, 2], [7, 1], [5, 1], [7, 2], [5, 1], [5, 1], [7, 1], [3, 4]],
      },
      {
        name: "dubstep-canta-alto",
        // La cima de la canción: arriba de la quinta a la octava y reposo en la quinta.
        notes: [[7, 2], [8, 1], [10, 1], [12, 2], [10, 1], [8, 1], [7, 1], [8, 1], [5, 1], [7, 4]],
      },
      {
        name: "dubstep-canta-espera",
        // Baja un poco, vuelve a subir y cae despacio hasta la tónica: la frase que cierra.
        notes: [[5, 2], [3, 1], [2, 1], [3, 2], [5, 1], [7, 1], [5, 1], [3, 1], [2, 1], [0, 4]],
      },
      {
        name: "dubstep-canta-vuelve",
        // Da vueltas alrededor de la tercera sin alejarse: la más íntima.
        notes: [[0, 1], [3, 1], [2, 1], [3, 1], [5, 2], [3, 1], [2, 1], [0, 1], [2, 1], [3, 1], [2, 4]],
      },
    ],
    // DRUM AND BASS LIQUID (2026-12-07, juez de caras, drumandbass:liquid SALTARINA: la cara melódica del género cantaba los
    // riffs de golpes pentatónicos del resto, 21-41 % de movimientos por grados). Mayor, por grados, la nota larga una negra
    // antes del final (15 corcheas, como las de 'dubstep-melodic' y por la misma razón). Solo esa cara (resolverClave).
    'dnb-liquid': [
      {
        name: "liquid-canta-sube",
        notes: [[4, 1], [5, 1], [7, 2], [5, 1], [4, 1], [2, 2], [4, 1], [5, 1], [9, 1], [7, 4]],
      },
      {
        name: "liquid-canta-baja",
        // Desde la octava, sin prisa, hasta la tercera.
        notes: [[12, 2], [11, 1], [9, 1], [7, 2], [9, 1], [7, 1], [5, 1], [4, 1], [5, 1], [4, 4]],
      },
      {
        name: "liquid-canta-arco",
        // Sube a la quinta y se deja caer en la segunda: pregunta abierta.
        notes: [[0, 1], [2, 1], [4, 2], [5, 1], [7, 1], [5, 2], [4, 1], [2, 1], [4, 1], [2, 4]],
      },
      {
        name: "liquid-canta-repite",
        // La nota repetida sobre el acorde que cambia.
        notes: [[7, 1], [7, 1], [9, 2], [7, 1], [5, 1], [7, 2], [5, 1], [5, 1], [7, 1], [4, 4]],
      },
      {
        name: "liquid-canta-alto",
        // La cima: de la quinta a la octava y reposo en la quinta.
        notes: [[7, 2], [9, 1], [11, 1], [12, 2], [11, 1], [9, 1], [7, 1], [9, 1], [5, 1], [7, 4]],
      },
      {
        name: "liquid-canta-espera",
        // Baja un poco, vuelve a subir y cae despacio a la tónica: la que cierra.
        notes: [[5, 2], [4, 1], [2, 1], [4, 2], [5, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 4]],
      },
      {
        name: "liquid-canta-vuelve",
        // Vueltas alrededor de la tercera, sin alejarse.
        notes: [[0, 1], [4, 1], [2, 1], [4, 1], [5, 2], [4, 1], [2, 1], [0, 1], [2, 1], [4, 1], [2, 4]],
      },
    ],
    // DRILL MELÓDICO (2026-12-09, juez de caras, drill:melodico SALTARINA: 41 % de movimientos por grados). Desde el 12-06
    // la cara va en menor (su carta), pero las frases de drill están escritas en frigio (el ♭2 que roza) y, encajadas en la
    // menor, el ♭2 cae en la tónica o en la segunda y la frase se vuelve terceras: 35-43 % de terceras. El piano del drill
    // melódico canta triste y por grados, en menor, con la sexta que llora y la sensible que sube a la tónica. 15 corcheas,
    // la nota larga al final, como las de 'dnb-liquid'. Solo esa cara (resolverClave).
    'drill-melodic': [
      {
        name: "drill-canta-baja",
        // De la quinta, rozando la sexta, baja sin prisa a la tónica.
        notes: [[7, 2], [8, 1], [7, 1], [5, 2], [3, 1], [2, 1], [3, 2], [2, 1], [0, 4]],
      },
      {
        name: "drill-canta-pregunta",
        // Sube por grados y se queda en la cuarta: pregunta abierta.
        notes: [[0, 1], [2, 1], [3, 2], [5, 1], [3, 1], [2, 2], [3, 1], [5, 1], [7, 1], [5, 4]],
      },
      {
        name: "drill-canta-sexta",
        // La sexta menor que llora, vuelve y cae hasta la tercera.
        notes: [[8, 2], [7, 1], [5, 1], [7, 2], [8, 1], [7, 1], [5, 1], [3, 1], [2, 1], [3, 4]],
      },
      {
        name: "drill-canta-repite",
        // La nota repetida sobre el acorde que cambia.
        notes: [[3, 1], [3, 1], [5, 2], [3, 1], [2, 1], [0, 2], [2, 1], [2, 1], [3, 1], [2, 4]],
      },
      {
        name: "drill-canta-sensible",
        // Desde la octava, la sensible que sube y la bajada a la quinta.
        notes: [[12, 2], [11, 1], [12, 1], [10, 2], [8, 1], [7, 1], [8, 1], [7, 1], [5, 1], [7, 4]],
      },
      {
        name: "drill-canta-arco",
        // Sube a la quinta y se deja caer a la tónica: la que cierra.
        notes: [[0, 2], [3, 1], [5, 1], [7, 2], [5, 1], [3, 1], [5, 1], [3, 1], [2, 1], [0, 4]],
      },
      {
        name: "drill-canta-vuelve",
        // De la cuarta a la segunda y vuelta a subir hasta la quinta.
        notes: [[5, 1], [3, 1], [2, 2], [3, 1], [5, 1], [7, 2], [8, 1], [7, 1], [5, 1], [7, 4]],
      },
    ],
    // EDM — pentatónica mayor (0,2,4,7,9): topline de festival + hook supersaw.
    edm: [
      {
        name: "edm-festival-topline",
        notes: [[7, 1], [9, 1], [12, 2], [9, 1], [7, 1], [4, 1], [7, 2], [9, 1], [7, 1], [4, 2]],
      },
      {
        name: "edm-supersaw-hook",
        notes: [[0, 1], [4, 1], [7, 1], [12, 2], [7, 1], [9, 1], [7, 1], [4, 2], [0, 2]],
      },
      {
        name: "edm-drop-anthem",
        // Notas largas y pocas: el drop no necesita más para cantarse.
        notes: [[9, 2], [7, 2], [4, 2], [7, 2], [12, 2], [9, 2], [7, 4]],
      },
      {
        name: "edm-pluck-arp",
        // Arpegio de pluck que sube y baja la pentatónica.
        notes: [[0, 0.5], [4, 0.5], [7, 0.5], [12, 0.5], [9, 0.5], [7, 0.5], [4, 0.5], [0, 0.5],
                [2, 0.5], [4, 0.5], [9, 0.5], [7, 0.5], [4, 0.5], [2, 0.5], [0, 1]],
      },
      {
        name: "edm-vocal-chop",
        // Chop vocal sincopado, el gancho de radio.
        notes: [[12, 1], [12, 0.5], [9, 0.5], [7, 1], [9, 1], [7, 0.5], [4, 0.5], [2, 1], [4, 1], [0, 2]],
      },
          // — AMPLIACIÓN 2026-08-30 —
      {
        name: "edm-drop-grave",
        // Bajo el registro: el drop no siempre es una topline aguda, a veces es un motivo grave.
        notes: [[0, 1], [0, 1], [-2, 1], [0, 1], [3, 2], [0, 2]],
      },
      {
        name: "edm-pregunta-respuesta",
        // Dos compases con las dos mitades claras: abre fuera de la tónica, cierra en ella.
        notes: [[7, 1], [9, 1], [7, 2], [5, 2], [3, 1], [5, 1], [3, 2],
                [0, 2], [3, 1], [5, 1], [7, 2]],
      },
      {
        name: "edm-sincopa-corta",
        // Ataques a contratiempo en semicorcheas: percusivo, para los tramos de máquina.
        notes: [[0, 0.5], [3, 0.5], [0, 1], [5, 0.5], [3, 0.5], [0, 1], [7, 0.5], [5, 0.5], [3, 1], [0, 2]],
      },
      {
        name: "edm-topline-lenta",
        // Cinco notas en dos compases: lo contrario del festival, para verso y break.
        notes: [[3, 4], [5, 2], [7, 2], [5, 4], [3, 4]],
      },
],
    // DARK — menor frigio, escaso y ominoso (2026-08-11, "¿el dark no tiene frases?" — no
    // las tenía: único electrónico con familia propia fuera del banco; su lead salía del
    // generador genérico). Cinco gestos del género: la 2ªb como amenaza, descensos al
    // abismo, y MUCHO aire entre notas — en dark el silencio también narra. Ninguna usa
    // el tritono (la lección del locrio: sobre pedal es inestabilidad, no color).
    dark: [
      {
        name: "dark-descenso",
        // Cae de la 5ª a la tónica pasando por la 2ªb: la amenaza que se acerca.
        notes: [[7, 2], [5, 2], [3, 2], [1, 3], [0, 5]],
      },
      {
        name: "dark-pendulo",
        // Tónica ↔ 2ªb, el péndulo siniestro; remata subiendo a la 3ªm y cayendo.
        notes: [[0, 2], [1, 2], [0, 2], [1, 2], [3, 3], [0, 5]],
      },
      {
        name: "dark-llamada",
        // Salto a la 8ª y descenso lento: la llamada desde arriba que nadie contesta.
        notes: [[0, 2], [12, 3], [10, 2], [7, 3], [3, 2], [0, 4]],
      },
      {
        name: "dark-acecho",
        // Semitonos reptando desde la 5ª: el acecho. Nota final larga, sin resolver.
        notes: [[7, 2], [8, 2], [7, 2], [5, 2], [3, 2], [1, 6]],
      },
      {
        name: "dark-campana",
        // Dos campanadas y el eco: casi todo silencio — el gesto más dark de los cinco.
        notes: [[0, 3], [7, 3], [0, 10]],
      },
          // — AMPLIACIÓN 2026-08-30: su pool era todo notas larguísimas; faltaba movimiento. —
      {
        name: "dark-goteo",
        // Una nota corta cada tres tiempos: el goteo que inquieta porque no llena nada.
        notes: [[0, 1], [0, 3], [3, 1], [0, 3], [1, 1], [0, 3], [3, 1], [0, 3]],
      },
      {
        name: "dark-subida-lenta",
        // Asciende por la b2: la tensión que crece sin resolver nunca.
        notes: [[0, 4], [1, 2], [3, 2], [5, 4], [7, 4]],
      },
      {
        name: "dark-eco",
        // La misma nota en dos octavas, como una respuesta lejana.
        notes: [[7, 2], [0, 2], [7, 2], [0, 2], [8, 2], [0, 2], [7, 4]],
      },
      {
        name: "dark-quinta-vacia",
        // Solo tónica y quinta: sin tercera no hay mayor ni menor, y ahí está el vacío.
        notes: [[0, 2], [7, 2], [0, 2], [7, 2], [0, 4], [7, 4]],
      },
],
    // SYNTHWAVE — menor. FRASES DE CUATRO COMPASES (2026-09-08, referencia El coche fantástico):
    // las frases de 1-2 compases se teselaban con el resto del compás en silencio y el lead
    // tocaba un compás sí y otro no (medido: "viva pero muda 75 %" en verso y clímax) — y la
    // misma célula cada dos compases sonaba a bucle, no a melodía. Ahora cada frase es una
    // pregunta de dos compases y una respuesta de dos, con notas largas, una sola respiración
    // (null = silencio) y el reposo al final: el lead canta ~85 % del tiempo y no se repite
    // hasta el compás 5. Unidad = corchea; 32 corcheas = 4 compases.
    synthwave: [
      // ("synthwave-arp" RETIRADA 2026-09-08: el banco solo lo lee el LEAD, y esa frase era un
      //  arpegio de semicorcheas — el lead se convertía en un segundo arp encima del motor.
      //  Medido en directo: lead con generador PhraseBank:synthwave-arp en retro-anthem.)
      {
        name: "synthwave-lead",
        // Pregunta: sube a la sexta menor y baja a casa. Respuesta: sube a la séptima y se queda en la tercera.
        notes: [[0, 2], [3, 1], [7, 1], [8, 4], [7, 2], [3, 2], [0, 4],
                [0, 2], [3, 1], [7, 1], [10, 4], [8, 2], [7, 2], [3, 2], [null, 2]],
      },
      {
        name: "synthwave-neon-hook",
        // El gancho de neón: sexta menor sostenida y caída a la tónica; la respuesta llega a la octava.
        notes: [[7, 1], [8, 1], [10, 4], [8, 1], [7, 1], [3, 4], [5, 1], [3, 1], [0, 2],
                [7, 1], [8, 1], [10, 4], [12, 2], [10, 1], [8, 1], [7, 4], [null, 2]],
      },
      {
        name: "synthwave-chase",
        // Outrun: la tónica alterna con la escala subiendo, carretera de noche; la segunda vuelta resuelve.
        notes: [[0, 0.5], [7, 0.5], [0, 0.5], [8, 0.5], [0, 0.5], [10, 0.5], [0, 0.5], [12, 0.5], [10, 0.5], [8, 0.5], [7, 0.5], [5, 0.5], [3, 0.5], [2, 0.5], [0, 2], [null, 1], [7, 1], [8, 1], [7, 1], [3, 2], [null, 1],
                [0, 0.5], [7, 0.5], [0, 0.5], [8, 0.5], [0, 0.5], [10, 0.5], [0, 0.5], [12, 0.5], [10, 0.5], [8, 0.5], [7, 0.5], [5, 0.5], [3, 1], [5, 1], [3, 2], [0, 3], [null, 3]],
      },
      {
        name: "synthwave-ballad",
        // Balada de créditos: dos notas por compás; la respuesta sube un escalón y descansa.
        notes: [[0, 2], [3, 2], [5, 2], [7, 2], [8, 2], [7, 2], [3, 2], [0, 2],
                [5, 2], [7, 2], [8, 2], [10, 2], [8, 4], [7, 2], [null, 2]],
      },
      {
        name: "synthwave-bajo-melodico",
        // Salta a la 4ª grave: el bajo cantado de los 80; el cuarto compás abre hacia la quinta.
        notes: [[0, 1], [-5, 1], [0, 1], [3, 1], [0, 1], [-5, 1], [3, 1], [0, 1],
                [0, 1], [-5, 1], [0, 1], [5, 1], [3, 1], [0, 1], [-2, 1], [0, 1],
                [0, 1], [-5, 1], [0, 1], [3, 1], [0, 1], [-5, 1], [3, 1], [0, 1],
                [3, 1], [5, 1], [7, 2], [5, 1], [3, 1], [0, 2]],
      },
      {
        name: "synthwave-cromatismo-noir",
        // Sube por el cromatismo (b5 y b6): banda sonora oscura; la respuesta alcanza la séptima.
        notes: [[0, 2], [3, 1], [5, 1], [6, 1], [7, 2], [8, 1], [7, 4], [5, 4],
                [0, 2], [3, 1], [5, 1], [6, 1], [7, 2], [8, 1], [10, 4], [7, 2], [null, 2]],
      },
      {
        name: "synthwave-pulso-corchea",
        // Corcheas constantes: dos compases iguales, el tercero sube, el cuarto se abre en blancas.
        notes: [[0, 1], [3, 1], [5, 1], [7, 1], [5, 1], [3, 1], [0, 1], [12, 1],
                [0, 1], [3, 1], [5, 1], [7, 1], [8, 1], [7, 1], [5, 1], [3, 1],
                [0, 1], [3, 1], [5, 1], [7, 1], [5, 1], [3, 1], [0, 1], [12, 1],
                [0, 1], [3, 1], [7, 1], [8, 1], [10, 2], [7, 2]],
      },
      {
        name: "synthwave-balada-alta",
        // Vive arriba y se queda; la respuesta vuelve a la séptima y baja a la quinta.
        notes: [[12, 4], [10, 2], [8, 2], [7, 4], [5, 2], [3, 2],
                [12, 4], [10, 2], [8, 2], [10, 4], [8, 2], [7, 2]],
      },
],
    // SEMILLAS PARA LOS QUE NO TENÍAN (2026-09-09, el usuario: "¿puedes añadir más frases?"). De los
    // 65 géneros, 27 tenían banco. Estas doce entradas NO son melodías completas como las de arriba:
    // son CÉLULAS de 4-6 notas, la unidad con la que un compositor arranca. Con el tema escrito
    // leyendo el banco como semilla (partitura-de-cancion), una célula rinde más que una melodía
    // cerrada: el período la desarrolla —A, A', secuencia, ápice, cadencia— y no se agota, que es
    // justo donde fallaban las melodías enteras ("las de deephouse se parecen", "flamenco se atasca").
    // Grados en semitonos desde la tónica, como el resto del banco.
    hiphop: [
      { name: "hiphop-lofi-cell", notes: [[0, 2], [2, 2], [3, 4], [2, 2], [0, 4]] },
      { name: "hiphop-bounce-cell", notes: [[5, 1], [3, 1], [0, 2], [3, 1], [5, 1], [7, 2]] },
      { name: "hiphop-vinilo-cell", notes: [[10, 2], [7, 2], [5, 2], [3, 2], [0, 4]] },
      { name: "hiphop-boom-cell", notes: [[0, 2], [3, 1], [5, 1], [3, 2], [0, 2]] },
      { name: "hiphop-jazzy-cell", notes: [[7, 1], [10, 1], [12, 2], [10, 1], [7, 2]] },
      { name: "hiphop-soul-cell", notes: [[0, 1], [3, 1], [7, 2], [5, 1], [3, 3]] },
      { name: "hiphop-cloud-cell", notes: [[12, 2], [10, 2], [7, 4], [5, 2], [3, 4]] },
    ],
    trap: [
      { name: "trap-hook-cell", notes: [[7, 1], [7, 1], [10, 2], [7, 2], [3, 2]] },
      { name: "trap-club-cell", notes: [[0, 1], [3, 1], [0, 1], [7, 1], [0, 4]] },
      { name: "trap-flauta-cell", notes: [[10, 1], [12, 1], [10, 1], [7, 1], [5, 4]] },
      { name: "trap-bell-cell", notes: [[0, 1], [0, 1], [3, 2], [7, 2], [3, 2]] },
      { name: "trap-dark-cell", notes: [[7, 2], [6, 1], [5, 1], [3, 4], [0, 4]] },
      { name: "trap-melodic-cell", notes: [[12, 2], [10, 1], [7, 1], [8, 2], [7, 4]] },
      { name: "trap-laid-cell", notes: [[3, 3], [5, 1], [7, 2], [5, 2], [3, 4]] },
    ],
    drill: [
      { name: "drill-piano-cell", notes: [[8, 2], [7, 2], [5, 2], [3, 2], [1, 4]] },
      { name: "drill-uk-cell", notes: [[3, 1], [0, 1], [3, 1], [5, 2], [3, 3]] },
      // Cae a la quinta de abajo al final (12-26, juez: MELODIA-PLANA en uk-drill canción 3, ámbito de 4 semitonos): la célula
      // se quedaba en tres notas pegadas, y el gesto del drill es justo ese, el deslizamiento largo hacia abajo.
      { name: "drill-slide-cell", notes: [[0, 3], [1, 1], [3, 2], [1, 2], [0, 2], [-5, 2]] },
      { name: "drill-siniestra", notes: [[0, 1], [1, 1], [0, 1], [8, 3], [7, 2]] },
      { name: "drill-tensa", notes: [[7, 1], [8, 1], [7, 1], [5, 1], [3, 4]] },
      { name: "drill-melodic-cell", notes: [[12, 2], [11, 1], [8, 1], [7, 4], [3, 2]] },
      { name: "drill-ny-cell", notes: [[0, 2], [3, 1], [1, 1], [0, 4], [8, 2]] },
    ],
    reggaeton: [
      { name: "reggaeton-dembow-cell", notes: [[0, 1], [3, 1], [0, 1], [5, 1], [3, 4]] },
      { name: "reggaeton-cumbia-cell", notes: [[4, 1], [2, 1], [0, 2], [2, 1], [4, 1], [5, 2]] },
      { name: "reggaeton-old-cell", notes: [[7, 1], [7, 1], [5, 1], [3, 1], [0, 4]] },
      { name: "reggaeton-silabica", notes: [[0, 1], [0, 1], [3, 1], [5, 1], [3, 2], [0, 2]] },
      { name: "reggaeton-romantica", notes: [[7, 2], [5, 1], [3, 1], [5, 2], [7, 4]] },
      { name: "reggaeton-perreo-cell", notes: [[3, 1], [5, 1], [7, 1], [5, 1], [3, 2], [0, 2]] },
      { name: "reggaeton-pop-cell", notes: [[0, 2], [4, 1], [7, 1], [9, 2], [7, 2]] },
    ],
    // LA BALADA DEL REGGAETÓN (2026-12-27, juez en cuatro canciones: romantico). Las de arriba son ganchos de pista, en
    // terceras y cuartas; el saxo de la balada anda por grados y se queda en la última. Solo la cara que nombra este banco
    // (`bancoDeFrases` en su receta, eleccion-de-frase.js): ningún género se resuelve a esta clave.
    'reggaeton-balada': [
      { name: "balada-confesion", notes: [[2, 1], [3, 1], [5, 2], [7, 4]] },
      { name: "balada-suspiro", notes: [[8, 1], [7, 1], [5, 1], [3, 1], [2, 4]] },
      { name: "balada-espera", notes: [[0, 1], [2, 1], [3, 1], [5, 1], [7, 4]] },
      { name: "balada-despedida", notes: [[7, 2], [5, 1], [3, 1], [2, 4]] },
      { name: "balada-promesa", notes: [[3, 1], [5, 1], [7, 1], [8, 1], [7, 4]] },
      { name: "balada-noche", notes: [[10, 1], [8, 1], [7, 2], [5, 4]] },
      { name: "balada-vuelta", notes: [[7, 1], [5, 1], [3, 1], [2, 1], [0, 4]] },
    ],
    afrobeats: [
      { name: "afrobeats-log-cell", notes: [[0, 2], [7, 1], [9, 1], [7, 2], [4, 2]] },
      { name: "afrobeats-guitarra-cell", notes: [[9, 1], [7, 1], [4, 1], [2, 1], [0, 4]] },
      { name: "afrobeats-swing-cell", notes: [[2, 1], [4, 1], [7, 2], [9, 1], [7, 3]] },
      { name: "afrobeats-highlife-cell", notes: [[0, 1], [4, 1], [7, 1], [9, 1], [7, 2], [4, 2]] },
      { name: "afrobeats-amapiano-cell", notes: [[7, 2], [9, 1], [7, 1], [4, 2], [2, 2]] },
      { name: "afrobeats-alte-cell", notes: [[0, 2], [2, 1], [4, 1], [7, 4]] },
      { name: "afrobeats-azonto-cell", notes: [[4, 1], [7, 1], [9, 1], [11, 1], [9, 2], [7, 2]] },
    ],
    country: [
      { name: "country-outlaw-cell", notes: [[0, 2], [-3, 2], [0, 2], [4, 4]] },
      // RENOMBRADA (2026-09-15): pedía "steel" y no hay banco de pedal steel — la tocan el fiddle
      // o la guitarra limpia, y ambos SÍ hacen esa caída ligada, que es el gesto de la célula.
      { name: "country-caida-ligada", notes: [[9, 2], [7, 2], [4, 4], [2, 4]] },
      { name: "country-train-cell", notes: [[0, 1], [0, 1], [4, 1], [4, 1], [7, 2], [4, 2]] },
      { name: "country-honky-cell", notes: [[0, 1], [4, 1], [7, 2], [4, 1], [0, 3]] },
      { name: "country-fiddle-cell", notes: [[7, 1], [9, 1], [7, 1], [4, 1], [0, 4]] },
      { name: "country-balada-cell", notes: [[0, 2], [2, 2], [4, 4], [2, 2], [0, 4]] },
      { name: "country-bluegrass-cell", notes: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [4, 2]] },
    ],
    gospel: [
      { name: "gospel-run-cell", notes: [[7, 1], [9, 1], [11, 1], [12, 2], [9, 2]] },
      { name: "gospel-marcha-cell", notes: [[0, 2], [4, 1], [5, 1], [7, 4]] },
      { name: "gospel-testigo-cell", notes: [[9, 2], [7, 2], [5, 2], [4, 2], [0, 4]] },
      { name: "gospel-shout-cell", notes: [[0, 1], [3, 1], [4, 1], [7, 2], [9, 2]] },
      { name: "gospel-coro-cell", notes: [[7, 2], [9, 1], [7, 1], [4, 2], [0, 4]] },
      { name: "gospel-hammond-cell", notes: [[4, 1], [5, 1], [7, 2], [5, 1], [4, 3]] },
      { name: "gospel-amen-cell", notes: [[5, 2], [4, 2], [2, 2], [0, 6]] },
    ],
    rnb: [
      { name: "rnb-storm-cell", notes: [[5, 3], [3, 1], [2, 2], [0, 4]] },
      { name: "rnb-melisma-cell", notes: [[7, 1], [8, 1], [7, 1], [5, 1], [3, 2], [2, 2]] },
      { name: "rnb-bajo-cell", notes: [[0, 2], [2, 1], [3, 1], [5, 2], [7, 4]] },
      { name: "rnb-quiet-cell", notes: [[0, 3], [3, 1], [5, 2], [3, 2], [2, 4]] },
      { name: "rnb-neo-cell", notes: [[10, 2], [9, 1], [7, 1], [5, 2], [3, 4]] },
      { name: "rnb-slow-cell", notes: [[7, 4], [5, 2], [3, 2], [0, 6]] },
      { name: "rnb-riff-cell", notes: [[3, 1], [5, 1], [7, 1], [10, 1], [7, 2], [5, 2]] },
    ],
    grunge: [
      { name: "grunge-verso-cell", notes: [[0, 2], [-2, 2], [0, 2], [3, 4]] },
      { name: "grunge-himno-cell", notes: [[5, 2], [7, 2], [8, 4], [7, 4]] },
      { name: "grunge-garaje-cell", notes: [[0, 1], [3, 1], [5, 1], [3, 1], [0, 4]] },
      { name: "grunge-quiet-cell", notes: [[0, 2], [3, 2], [5, 4], [3, 4]] },
      { name: "grunge-loud-cell", notes: [[0, 1], [0, 1], [5, 2], [3, 2], [0, 2]] },
      { name: "grunge-sludge-cell", notes: [[0, 4], [1, 2], [0, 2], [8, 6]] },
      { name: "grunge-melanco-cell", notes: [[7, 2], [5, 2], [3, 2], [2, 2], [0, 4]] },
    ],
    hardrock: [
      { name: "hardrock-blues-cell", notes: [[0, 2], [3, 1], [4, 1], [5, 2], [3, 2]] },
      { name: "hardrock-power-cell", notes: [[7, 2], [5, 1], [3, 1], [0, 4]] },
      { name: "hardrock-boogie-cell", notes: [[0, 1], [4, 1], [7, 1], [10, 1], [7, 2], [4, 2]] },
      { name: "hardrock-riff-cell", notes: [[0, 1], [0, 1], [3, 1], [5, 1], [7, 2], [5, 2]] },
      { name: "hardrock-arena-cell", notes: [[0, 2], [7, 2], [5, 2], [7, 4]] },
      { name: "hardrock-stoner-cell", notes: [[0, 3], [3, 1], [5, 2], [3, 2], [0, 4]] },
      { name: "hardrock-solo-cell", notes: [[12, 1], [10, 1], [7, 1], [5, 1], [3, 4]] },
    ],
    techno: [
      { name: "techno-peak-cell", notes: [[0, 1], [3, 1], [0, 1], [7, 1], [0, 2]] },
      { name: "techno-industrial-cell", notes: [[0, 2], [1, 2], [0, 4]] },
      { name: "techno-warehouse-cell", notes: [[10, 2], [7, 2], [3, 2], [0, 2]] },
      { name: "techno-stab-cell", notes: [[0, 1], [0, 1], [3, 2], [0, 2]] },
      { name: "techno-hipnotico-cell", notes: [[0, 2], [7, 2], [0, 2], [10, 2]] },
      { name: "techno-melodico-cell", notes: [[0, 2], [3, 2], [7, 4], [3, 2]] },
      { name: "techno-dub-cell", notes: [[7, 4], [5, 2], [3, 6]] },
    ],
    minimal: [
      { name: "minimal-pedal-cell", notes: [[0, 4], [0, 2], [3, 2]] },
      { name: "minimal-punto-cell", notes: [[7, 1], [0, 1], [7, 1], [0, 3]] },
      { name: "minimal-aire-cell", notes: [[3, 2], [5, 2], [3, 4], [0, 4]] },
      { name: "minimal-click-cell", notes: [[0, 1], [3, 1], [0, 2]] },
      { name: "minimal-micro-cell", notes: [[0, 2], [5, 2], [3, 4]] },
      { name: "minimal-dub-cell", notes: [[3, 4], [0, 4], [7, 4]] },
      { name: "minimal-loop-cell", notes: [[0, 1], [0, 1], [3, 1], [0, 3]] },
    ],
  };

  // ALIAS de género → clave del banco: los sub-géneros de una familia reutilizan sus frases
  // (funkrock toca el vocabulario de funk; hardrock y grunge ya tienen sus siete frases). Sin esto caerían al
  // n-gram porque hasPhrases casa por clave EXACTA (el género real es "hardrock", no "rock").
  const ALIAS = {
    funkrock: "funk",
    // Electrónicos: variantes de nombre → clave del banco.
    dnb: "drumandbass",
    drumnbass: "drumandbass",
    psy: "psytrance",
    // techhouse YA NO alias de house (2026-08-30): tiene sus propias frases arriba.
  };

  // Las caras que cantan con banco propio en vez del de su género.
  const BANCO_DE_LA_CARA = { dubstep: { melodic: 'dubstep-melodic' }, drumandbass: { liquid: 'dnb-liquid' }, drill: { melodico: 'drill-melodic' },
    fusion: { 'cine-breaks': 'fusion-cine-breaks' } };
  function resolverClave(genre) {
    const key = String(genre || "").toLowerCase();
    // RAGGAJUNGLE CANTA EL TOASTING DE RAGGAMUFFIN (2026-10-08, jungle-por-cara.js); el resto de jungle, sin banco.
    if (key === "jungle" && window.JunglePorCara && window.JunglePorCara.claveDeFrases()) return window.JunglePorCara.claveDeFrases();
    // LA BOSSA DEL JAZZ CANTA BOSSA (2026-10-17, boletín: guitarra solista de la cara bossa con paso 25 % y ámbito de
    // frase 18 st). La clave era el género, no la cara: la bossa del jazz sacaba frases de bebop y el arpegio de m7, y
    // de ahí también el CONTORNO del tema de la partitura (contornoDelBanco) — Sol-Si-Re-Fa# subiendo en 66 de 96
    // compases. Una melodía de bossa va por grados, con notas largas y la nota repetida sobre la armonía que cambia
    // (los estándares de la bossa): son las siete frases del banco de bossanova. Knob: window.JAZZ_BOSSA_CANTA_BOSSA = false.
    if (key === "jazz" && window.JAZZ_BOSSA_CANTA_BOSSA !== false && window.UtilesDeClipMidi
        && typeof window.UtilesDeClipMidi.recetaVivaDeCancion === "function"
        && String((window.UtilesDeClipMidi.recetaVivaDeCancion() || {}).subgenre || "").toLowerCase() === "bossa") return "bossanova";
    // EL DUBSTEP MELÓDICO Y EL LIQUID CANTAN SUS FRASES (2026-12-06 y 12-07): ver 'dubstep-melodic' y 'dnb-liquid' arriba.
    if (BANCO_DE_LA_CARA[key] && window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.recetaVivaDeCancion === "function") {
      const recetaDelBanco = window.UtilesDeClipMidi.recetaVivaDeCancion() || {};
      const bancoDeLaCara = BANCO_DE_LA_CARA[key][String(recetaDelBanco.name || "").toLowerCase()];
      if (bancoDeLaCara && String(recetaDelBanco.genre || key).toLowerCase() === key) return bancoDeLaCara;
    }
    return ALIAS[key] || key;
  }

  function hasPhrases(genre) {
    const key = resolverClave(genre);
    return Array.isArray(PHRASES[key]) && PHRASES[key].length > 0;
  }

  // La ELECCIÓN de la frase de cada canción (orden barajado, frases cruzadas, tema B) vive en eleccion-de-frase.js,
  // que se carga justo después y cuelga `pickPhrase` y `cruzarFrases` de este mismo namespace.
  window.PhraseBank = { PHRASES, hasPhrases, resolverClave };
  if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) console.log("[PhraseBank] cargado");
})();

/**
 * OrchestralMelodyGenerator — melodía procedural para géneros ORQUESTALES/ACÚSTICOS
 * sin generador propio: classical, orchestral, cinematic, newage.
 *
 * Antes estos géneros caían al fallback del n-gram → byGenre.pop (no tienen datos
 * propios ni backoff), así que TODOS tocaban la melodía de POP y sonaban iguales
 * entre sí ("la base del lead se repite en todos los géneros"). Este generador les
 * da una línea idiomática: movimiento escalar conjunto + arpegios de tríada +
 * desarrollo del motivo (secuencia/inversión) + arco dinámico, con un FEEL acústico
 * (frases que respiran, notas largas) en vez del riff electrónico hacia el drop.
 *
 * Interfaz idéntica a los demás generadores (generateRhythmicPhrase / generatePhrase /
 * toMidi). Opt-out: window.ORCHESTRAL_MELODY_ENABLED = false. Géneros:
 * window.ORCHESTRAL_MELODY_GENRES.
 */
(function () {
  'use strict';

  const DEGREE_SEMITONES = {
    '1': 0, 'b2': 1, '2': 2, 'b3': 3, '3': 4, '4': 5, 'b5': 6, '5': 7, 'b6': 8, '6': 9, 'b7': 10, '7': 11, '#4': 6,
  };

  // Familias por carácter orquestal: escala (grados diatónicos — la cuantización a la
  // escala activa del género ajusta el color final), notas de reposo donde cadenciar,
  // arpegio del acorde para los gestos amplios, y feel rítmico.
  //  - classical:  mayor, movimiento conjunto elegante con arpegios de tríada (feel fluido).
  //  - epic:       mayor amplio, fanfarria de arpegios y saltos grandes (feel grandioso).
  //  - cinematic:  menor/suspendido, tensión que se construye hacia el clímax (feel creciente).
  //  - newage:     pentatónico mayor abierto, 5ªs/octavas, muy espaciado (feel flotante).
  const ORCHESTRAL_FAMILIES = {
    classical: { escala: ['1', '2', '3', '4', '5', '6', '7'], reposo: ['1', '3', '5'], arpeggio: ['1', '3', '5', '7'], feel: 'fluido' },
    epic:      { escala: ['1', '2', '3', '4', '5', '6', '7'], reposo: ['1', '5', '3'], arpeggio: ['1', '3', '5', '7'], feel: 'grandioso' },
    cinematic: { escala: ['1', '2', 'b3', '4', '5', 'b6', 'b7'], reposo: ['1', '5', 'b3'], arpeggio: ['1', 'b3', '5', 'b7'], feel: 'creciente' },
    newage:    { escala: ['1', '2', '3', '5', '6'], reposo: ['1', '5', '3'], arpeggio: ['1', '5', '3'], feel: 'flotante' },
    // CANCIÓN DE AUTOR (2026-09-03, "rehaz acústico con melodía propia"): diatónica, por
    // grados conjuntos, reposa en la tríada y arpegia con la sexta (el color del cantautor).
    // La escala VIVA de la cara (menor/dórico/mayor) manda sobre esta base. Motivo que se
    // enuncia y se desarrolla: la voz de la "guitarra que canta" repite lo que dijo.
    cancion:   { escala: ['1', '2', '3', '4', '5', '6', '7'], reposo: ['1', '3', '5'], arpeggio: ['1', '3', '5', '6'], feel: 'fluido' },
    // ANCESTRAL (ingravidez): canto modal ANTIGUO e INFINITO. La escala viva la
    // sobreescribe (ingravidez rota arabic/japanese/hungarian/harmonicMinor → color
    // exótico real). Reposo SIN tónica (4ª/5ª/7ª/2ª) → las frases nunca cierran del
    // todo = sensación de melodía que no acaba, que "te lleva". Sin arpegios (lo
    // orquestal-épico no pega; esto es una sola voz que serpentea por el modo).
    ancestral: { escala: ['1', '2', 'b3', '4', '5', 'b6', 'b7'], reposo: ['4', '5', 'b7', '2'], arpeggio: ['1', '4', '5'], feel: 'ancestral' },
    // GYPSY/MANOUCHE/CSARDAS (gypsyswing, balkanbeats): violín virtuoso sobre menor
    // armónica/húngara. La 2ª aumentada b6→7 es EL color gitano/balcánico; el arpegio
    // 1-b3-5-7 (menor-mayor7) es la firma del solo manouche. Antes estos géneros caían al
    // n-gram genérico ('mixed') → frases repetitivas y sin carácter. El feel 'virtuoso'
    // da las CARRERAS rápidas (runs de 16avos) puntuadas por notas sostenidas (rubato).
    // OJO CON LA SENSIBLE (probado y revertido 2026-07-28): quitar el '7' de `reposo` NO
    // reduce su uso. Se probó y la sensible seguía al 20% de las notas del `instrument`,
    // porque no viene de aquí sino de la ESCALA —la húngara y la armónica menor la
    // incluyen, y las carreras virtuosas la recorren—. El problema medido no es que la
    // toque sino que la SOSTIENE mientras el bajo mantiene la tónica: el detector de
    // choque vertical da ~25% de 2ª/9ª menor entre `instrument` y `bass` en balcánica.
    // Si se ataca, el sitio es la DURACIÓN de la sensible, no su frecuencia.
    gypsy: { escala: ['1', '2', 'b3', '4', '5', 'b6', '7'], reposo: ['1', '5', '7'], arpeggio: ['1', 'b3', '5', '7'], feel: 'virtuoso' },
    // RAGA (asiandub): fusión índica sobre dub. Escala bhairav (b2 + 3 mayor + b6 = el color
    // hindustani), reposo en Sa(1)/Pa(5) (vadi/samvadi), notas sostenidas rubato (feel ancestral,
    // como el alap) con espacio para el eco dub. Antes asiandub caía al n-gram REGGAE = fraseo
    // jamaicano con escala rara pegada. El deslizamiento (meend) lo pone trigger-one-shot.
    raga: { escala: ['1', 'b2', '3', '4', '5', 'b6', '7'], reposo: ['1', '5'], arpeggio: ['1', '3', '5'], feel: 'ancestral' },
    // MONODIA (medieval, 2026-09-08): canto llano y trovador — Palästinalied, Hildegard. Una sola
    // voz por GRADOS CONJUNTOS sobre bordón, sin arpegios de tríada (no existían), reposo en la
    // finalis y su quinta. Medido antes: medieval caía a 'classical' (arpegios de fanfarria y
    // cadencia V-I) o al n-gram; la ficha daba conjunto 0,13-0,45 frente a la franja ≥ 0,57 del
    // canto llano. Dórico como base; la escala viva del modo manda. Feel 'fluido' (frases que
    // cierran, a diferencia del serpenteo 'ancestral').
    // (Dórico. Se parece a la lista de jazz-melody pero SIN la sensible: en el canto llano no hay 7 mayor — guardián de gemelas.)
    monodia: { escala: ['1', '2', 'b3', '4', '5', '6', 'b7'], reposo: ['1', '5', '1'], arpeggio: ['1', '2', '1'], feel: 'fluido' },
  };

  // Género → familia.
  const ORCHESTRAL_FAMILY_BY_GENRE = {
    classical: 'classical',
    orchestral: 'epic',
    cinematic: 'cinematic',
    newage: 'newage',
    // ambient: textura que FLOTA sin meta (familia newage: notas larguísimas, sin arpegios de
    // tríada ni cadencias pregunta-respuesta). Antes faltaba → caía a 'classical' (melodía de cámara).
    ambient: 'newage',
    // nativeamerican: canto pentatónico ANCESTRAL rubato, sin cierre tonal (familia ancestral, como
    // ingravidez). Antes faltaba → caía a 'classical' (arpegios de fanfarria + cadencia resuelta).
    nativeamerican: 'ancestral',
    ingravidez: 'ancestral',
    gypsyswing: 'gypsy',
    balkanbeats: 'gypsy',
    balkan: 'gypsy',
    flamenco: 'gypsy',   // runs frigios/menores sobre guitarra; el color andaluz lo da la escala phrygian
    asiandub: 'raga',    // fusión índica sobre dub (antes n-gram reggae)
    acustico: 'cancion', // la guitarra que canta: motivo + desarrollo, no fraseo jazz
    medieval: 'monodia', // canto llano por grados conjuntos sobre bordón (09-08)
  };

  // CLÁSICA Y ORQUESTAL CANTAN POR GRADOS (2026-11-01, oído: «no sé si decía todo lo que tenía que decir»; censo: 36-41 %
  // de paso, y solo 32-34 % al salir del generador, antes de ninguna capa). La escritura clásica camina y el salto es el
  // acento: con estos pesos, un paso de cada tres del motivo era una tercera o más y hasta un compás de cada dos, una
  // fanfarria. Solo estos dos géneros: cinematic, newage y lo gitano tienen su propio idioma. El tema y las cadencias
  // no cambian; cambia el camino hasta ellas. Lo leen también el registro del clip y el período del solista.
  // + MONODIA (2026-12-03, lector `melodia`: medieval SALTARINA en 3 de 8 canciones, 20-40 % de paso en las tonadas). El
  // canto llano es la familia que MÁS camina y no estaba: espiado en el motor, el generador devolvía «1 3 5 ♭7» y
  // «2 5 4 ♭7» (61 % de paso al salir, frente al 82 % en seco), porque su compás de arpegio caía una de cada cuatro veces.
  const FAMILIAS_POR_GRADOS = /^(classical|epic|monodia)$/;
  // …Y LA CARA QUE LO PIDE (2026-11-26, juez de caras: el lamento de cinematic, «línea larga y descendente», salía
  // SALTARINA con 42 % de paso: el idioma de cinematic es la fanfarria, y un lamento camina). `cantaPorGrados: true`.
  function cantaPorGrados(genreKey) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (receta && receta.cantaPorGrados === true) return true;
    return FAMILIAS_POR_GRADOS.test(nombreDeFamilia(genreKey) || '');
  }

  // LA VOZ DE LA CARA NO SIEMPRE ESTÁ EN `lead` (2026-12-25, juez de caras: SALTARINA en slow-bossa, 43 %, y en moderna,
  // 23-43 %). En bossa canta la flauta de `guitar_lead` o el vibráfono de `instrument`, y las capas que cuidan la línea que
  // camina (el tema en su octava, el motivo que entra por grado, el pliegue de la frase entera) solo miraban `lead`: la voz
  // se plegaba nota a nota y un Do-Si sonaba como una séptima. `vocesPorGrados: ['guitar_lead']` en la receta dice qué
  // pista canta en esa cara; lo que acompaña (el contracanto del vibráfono, la contramelodía) sigue con lo suyo.
  function laCaraLaCantaPorGrados(pista) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return Array.isArray(receta?.vocesPorGrados) && receta.vocesPorGrados.includes(String(pista || '').toLowerCase());
  }
  function esPistaQueCamina(genreKey, pista) {
    return (String(pista || '').toLowerCase() === 'lead' && cantaPorGrados(genreKey)) || laCaraLaCantaPorGrados(pista);
  }

  // LA LÍNEA DE BLANCAS QUE CAMINA (2026-12-04, lector `melodia`: orquestal adagio y nocturno y clásica «oscuro» SALTARINA,
  // 12-30 % de paso). La cara de `fraseo: 'sostenido'` lleva dos notas tenidas por compás, y TODAS son «fuertes» para las
  // tres capas que miran el acorde (el tema al escribirse, el ancla del solista y FuerteEsAcorde): caen en el 1 o en el 3
  // y son largas. Las tres las posaban en el acorde y la voz que aquí se escribe por grados (La Si Do♯) salía en arpegio
  // (La La Do♯; el tema, «Re Fa♯ | Do♯ Fa♯»). En un adagio la blanca del 3 es la nota de paso: donde esto responde que
  // sí, el acorde manda solo en el 1. La mordida de verdad —la tenida a un semitono de una nota del acorde— se sigue quitando.
  function lineaDeBlancasQueCamina(genreKey) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return !!(receta && receta.fraseo === 'sostenido') && cantaPorGrados(genreKey);
  }

  // …Y EN CLÁSICA «OSCURO», TAMBIÉN EN EL 1 (2026-12-25, juez: SALTARINA, 45 % de paso). Su línea es casi una nota por compás,
  // así que casi todas caen en el 1 y la regla de arriba no la aliviaba: el generador escribe 53 % de paso y el ancla del
  // solista quita cuarenta y tantos por canción, y FuerteEsAcorde los que le queden. La nota larga a la que se llega o de la
  // que se sale por grado es la apoyatura del lamento: se queda si no está a un semitono de una nota del acorde.
  // La cara lo pide con `laBlancaCamina: true`. `esDelAcorde(clase)` lo da quien pregunta: cada capa tiene su acorde.
  function esApoyaturaDeLaLinea(genreKey, altura, vecinas, esDelAcorde) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (!receta || receta.laBlancaCamina !== true || !lineaDeBlancasQueCamina(genreKey)) return false;
    if (esDelAcorde((altura + 11) % 12) || esDelAcorde((altura + 1) % 12)) return false;
    return vecinas.some((vecina) => vecina && Math.abs(Math.round(Number(vecina.pitch)) - altura) >= 1 && Math.abs(Math.round(Number(vecina.pitch)) - altura) <= 2);
  }

  // EL RETOQUE DEL GA NO TOCA LA LÍNEA QUE CAMINA (2026-12-25, juez de caras: canto llano 49 % de paso con carta ≥70 %,
  // pastoral 54 % con ≥60 %). Espiado en canto llano 1, etapa a etapa: de aquí la voz sale con 80 % de paso y tras el GA de
  // melodía (melody-fitness, modo solo-mutación) queda en 59 %; le cambia 73 de 98 compases. Su nota premia 50-85 % de
  // grados conjuntos y algún cambio de dirección, así que a la escala que camina («2 3 4 5») le gana siempre su rotación
  // («3 4 5 2»): la primera nota pasa al final —un salto de cuarta— y el compás deja de empezar donde acabó el anterior
  // (cruces de barra por paso: 57 → 31 de 97). El «aire» hace lo mismo por dentro: calla la nota de paso y queda la
  // tercera. En las familias que caminan (clásica, orquestal, monodia) la frase llega al clip como se escribió.
  // Fuera a propósito, sin medir: las caras que lo piden por receta (`cantaPorGrados`: lamento, balcánicas, tabla-step,
  // santuario de newage); con ellas dentro cambia lo que suena en géneros que hoy llevan otras sesiones.
  function elGaNoRetocaLaLinea(genreKey) {
    return FAMILIAS_POR_GRADOS.test(nombreDeFamilia(genreKey) || '');
  }

  // EL GÉNERO DE MODELO LLEVA APELLIDO (2026-12-03). El compositor simbólico no pide «medieval»: pide «medieval-monodia»,
  // «medieval-cantiga», «medieval-arsnova» o «medieval-danza» (el modelo de frases de cada cara), y ninguno estaba en la
  // tabla, así que la voz medieval caía en la familia clásica: la monodia no había cantado NUNCA en el motor (espiado: el
  // generador devolvía «1 3 5 ♭7 1» en canto llano). Las tres caras cantadas van a la monodia. La danza (estampie,
  // saltarello) se queda donde estaba a propósito: medido con ella dentro, la estampie pasó de 63 a 46 % de paso.
  const FAMILIA_POR_APELLIDO = { 'medieval-monodia': 'monodia', 'medieval-cantiga': 'monodia', 'medieval-arsnova': 'monodia' };
  function nombreDeFamilia(genreKey) {
    const clave = String(genreKey || '').toLowerCase();
    return ORCHESTRAL_FAMILY_BY_GENRE[clave] || FAMILIA_POR_APELLIDO[clave] || '';
  }

  function getFamily(genreKey) {
    return ORCHESTRAL_FAMILIES[nombreDeFamilia(genreKey) || 'classical'];
  }

  // Estado del MOTIVO (module-level → continuidad entre compases/clips). El motivo es
  // una secuencia de PASOS por grado de escala (predominantemente conjuntos) que se
  // reutiliza y desarrolla. Incluye `genre` para renovarlo al cambiar de género.
  // Estado de motivo POR VOZ (config.voice = trackId): lead/winds/instrument del
  // clásico compartían UN solo motifState → se corrompían la frase entre sí. Cada
  // voz desarrolla su propio motivo y su propia pregunta-respuesta.
  const motifStates = new Map();
  function getMotifState(voice) {
    const clave = String(voice || 'main');
    let st = motifStates.get(clave);
    if (!st) {
      st = { pasos: null, ritmo: null, escalaLen: 0, barInPhrase: 0, phraseLength: 0, lastIndex: 2, genre: '', lastAbsBar: null, barStartIndex: 2 };
      motifStates.set(clave, st);
    }
    return st;
  }

  // AZAR SEMBRADO (2026-10-16, PLAN-DIEZ F5.2): este archivo tiraba 20 veces de Math.random por compás, así que
  // la canción del enlace ?n= no se reproducía igual en clásica, cinematic y orquestal. El dado se resiembra al
  // cambiar de compás con (género, canción, compás) y dentro del compás es una secuencia fija: misma canción,
  // misma música. Knob: ORQUESTA_SEMBRADA = false → Math.random como antes.
  let azarDelCompas = Math.random;
  function resembrar(genreKey, absBar) {
    if (window.ORQUESTA_SEMBRADA === false || !window.Semillas) { azarDelCompas = Math.random; return; }
    const cancion = Number((typeof state !== 'undefined' && state && state.autoComposerSongCounter) || 0);
    azarDelCompas = window.Semillas.azar(String(genreKey || 'orquesta'), cancion, 'orquesta:' + (Number.isFinite(absBar) ? absBar : 0) + window.Semillas.salDeLaSesion());
  }
  function pickRandom(arr) { return arr[Math.floor(azarDelCompas() * arr.length)]; }

  // Motivo orquestal: 3-5 pasos PEQUEÑOS (grados conjuntos ±1/±2, algún salto de 3ª)
  // — la escritura clásica es mayormente por grados conjuntos con saltos ocasionales.
  // ANCESTRAL CANTA POR GRADOS (2026-10-26, censo SALTARINA en asiandub tabla-step, meditación y steppers: 43 % de
  // intervalos de paso, lo cantable ronda el 60-70 %). Con los pesos de la escritura clásica, uno de cada cuatro pasos
  // del motivo es de DOS grados (3-4 semitonos: ya es salto para el oído) y uno de cada dieciséis de tres. El alap de
  // un raga, el canto nativo o la frase fantasmal serpentean por grados conjuntos y el salto es el acento, no la
  // norma: 4 de cada 5 pasos a un grado. Las demás familias no cambian.
  function nuevoMotivo(feel, porGrados) {
    const numeroPasos = 3 + Math.floor(azarDelCompas() * 3); // 3-5 pasos
    // ARCO (marcador eval:bandmelody: reversos ~67-71% = contorno casi aleatorio). El motivo
    // llevaba 38% de contra-pasos (los reversos que rompen el arco); se recortan según
    // MELODY_ARC_STRENGTH → motivo más direccional. La RESPUESTA (inversión, línea ~276) da la
    // caída → motivo ascendente + su espejo = arco pregunta-respuesta. Def 0.8; 0 = comportamiento previo.
    const arcStr = Number.isFinite(Number(window.MELODY_ARC_STRENGTH))
      ? Math.max(0, Math.min(1, Number(window.MELODY_ARC_STRENGTH))) : 0.8;
    const down = 1 - 0.5 * arcStr;   // multiplicador de los pasos ATRÁS (arcStr=0.8 → 0.6)
    const opciones = [1, -1, 2, -2, 3];
    const pesos = porGrados
      ? [0.60, 0.40 * down, 0.05, 0.03 * down, 0.01]              // clásica y orquestal: la tercera es un acento
      : feel === 'ancestral'
        ? [0.56, 0.36 * down, 0.09, 0.05 * down, 0.03]            // ancestral: por grados conjuntos
        : [0.42, 0.28 * down, 0.16, 0.10 * down, 0.06];   // +1 · -1 · +2 · -2 · +3
    const total = pesos.reduce((a, b) => a + b, 0);
    const pasos = [];
    for (let i = 0; i < numeroPasos; i += 1) {
      const t = azarDelCompas() * total;
      let acc = 0, val = 3;
      for (let k = 0; k < pesos.length; k += 1) { acc += pesos[k]; if (t < acc) { val = opciones[k]; break; } }
      pasos.push(val);
    }
    // EL LAMENTO CAE (2026-12-26, juez: lamento-epico SALTARINA en 3 canciones). Los pesos empujan hacia arriba: el motivo
    // era «Do Re» y, para no salirse, cada frase se tiraba una octava o una quinta abajo antes de volver a subir. La carta
    // pide lo contrario, el suspiro que desciende («Re Do»): la cara lo dice con `motivoQueCae: true` y el motivo se espeja.
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return receta && receta.motivoQueCae === true ? pasos.map((paso) => -paso) : pasos;
  }

  // Ritmo por feel. STEPS por compás (barDuration) ≈ 16 (16avos). Las familias acústicas
  // respiran: notas largas y frases con reposo, no el 16avo motor de la electrónica.
  function generarRitmo(feel, barDuration, desarrollo, porGrados) {
    const durations = [];
    let restante = barDuration;
    const dev = Number.isFinite(desarrollo) ? desarrollo : 0.5;
    if (feel === 'ancestral') {
      // Canto antiguo que SE MUEVE: antes eran notas-pedal larguísimas (5-10 steps) →
      // la línea casi no avanzaba ("no se mueve"). Ahora más MELISMAS (rachas de 2-4
      // notas ligadas = el ornato que serpentea) y notas sostenidas MÁS CORTAS (anclas
      // que respiran, no pedales). Sigue siendo rubato/calmo, pero CANTA y avanza.
      while (restante >= 1) {
        const haceMelisma = azarDelCompas() < 0.5 && restante >= 3;
        if (haceMelisma) {
          const ornato = 2 + Math.floor(azarDelCompas() * 3); // 2-4 notas cortas (movimiento)
          for (let k = 0; k < ornato && restante >= 1; k += 1) { durations.push(1); restante -= 1; }
        } else {
          const duracion = Math.min(restante, 2 + Math.floor(azarDelCompas() * 4)); // 2-5 steps (no pedal)
          durations.push(duracion); restante -= duracion;
        }
      }
    } else if (feel === 'virtuoso') {
      // Gypsy/manouche/csardas: RÁFAGAS rápidas (carreras de 16avos = el vuelo del violín
      // gitano) puntuadas por notas SOSTENIDAS (el rubato dramático que respira). Alterna
      // runs veloces y reposos → virtuosismo con frase, no ametralladora uniforme.
      while (restante >= 1) {
        const haceCarrera = azarDelCompas() < 0.6 && restante >= 3;
        if (haceCarrera) {
          const carrera = 3 + Math.floor(azarDelCompas() * 4); // 3-6 notas veloces ligadas
          for (let k = 0; k < carrera && restante >= 1; k += 1) { durations.push(1); restante -= 1; }
        } else {
          const duracion = Math.min(restante, 2 + Math.floor(azarDelCompas() * 3)); // nota sostenida 2-4
          durations.push(duracion); restante -= duracion;
        }
      }
    } else if (feel === 'flotante') {
      // New age: 2-3 notas por compás, muy sostenidas y espaciadas (rubato sereno).
      while (restante >= 2) {
        const duracion = Math.min(restante, 4 + Math.floor(azarDelCompas() * 5)); // 4-8 steps
        durations.push(duracion); restante -= duracion;
      }
    } else if (feel === 'sostenido') {
      // Adagio (2026-11-08, su carta: ≥60 % de notas de 8 pasos o más y ≤4 ataques por compás). El chelo canta en
      // redondas y blancas; la negra solo aparece detrás de una nota larga, donde el retardo resuelve bajando.
      const dado = azarDelCompas();
      const mitad = Math.max(1, Math.round(barDuration / 2));
      const cuarto = Math.max(1, Math.round(barDuration / 4));
      const figuras = dado < 0.25 ? [barDuration]
        : dado < 0.60 ? [mitad, barDuration - mitad]
          : dado < 0.80 ? [barDuration - cuarto, cuarto]
            : [mitad, cuarto, barDuration - mitad - cuarto];
      for (const duracion of figuras) { if (duracion > 0) { durations.push(duracion); restante -= duracion; } }
    } else if (feel === 'grandioso') {
      // Orchestral: notas largas con algún arpegio; gesto amplio y noble.
      while (restante >= 2) {
        const duracion = azarDelCompas() < 0.55 ? Math.min(restante, 4) : 2;
        durations.push(duracion); restante -= duracion;
      }
    } else if (feel === 'creciente') {
      // Cinematic: empieza sostenido (poca densidad) y se acorta/densifica hacia el
      // clímax (development alto) → tensión que crece.
      while (restante >= 1) {
        const dado = azarDelCompas();
        const corta = dado < 0.3 + dev * 0.4;        // más corcheas/16avos al crecer
        const duracion = corta ? (dado < 0.15 + dev * 0.2 ? 1 : 2) : Math.min(restante, 4);
        durations.push(Math.min(duracion, restante)); restante -= Math.min(duracion, restante);
      }
    } else {
      // Fluido (classical): corcheas y negras escalares, regular pero cantábile.
      while (restante >= 1) {
        // Cantábile (2026-07-10 'grillos'): negras/blancas, sin semicorcheas — CANTA, no chirría.
        // Clásica: más corcheas. Con tres notas por compás todas caen en parte y el acorde se las lleva: no hay línea.
        const _r = azarDelCompas();
        const duracion = porGrados
          ? (_r < 0.35 ? 4 : (_r < 0.85 ? 2 : (_r < 0.95 ? 8 : 6)))
          : (_r < 0.4 ? 4 : (_r < 0.72 ? 2 : (_r < 0.92 ? 8 : 6)));
        durations.push(Math.min(duracion, restante)); restante -= Math.min(duracion, restante);
      }
    }
    if (restante > 0) durations.push(restante);
    return durations.length ? durations : [barDuration];
  }

  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    const motifState = getMotifState(config.voice);
    const barDuration = Math.max(2, Number(config.barDuration) || 16);
    const desarrollo = Math.max(0, Math.min(1, Number(config.development) || 0));
    // LA CARA PUEDE PEDIR FRASEO SOSTENIDO (2026-11-08): `fraseo: 'sostenido'` en la receta (orquestal adagio). La
    // familia del género (épica: negras y corcheas) no deja escribir las notas largas que un adagio necesita; la cara
    // cambia el ritmo y conserva la escala, el reposo y el arpegio de su familia.
    const recetaDelFraseo = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    const fraseoSostenido = !!(recetaDelFraseo && recetaDelFraseo.fraseo === 'sostenido'
      && (!recetaDelFraseo.genre || String(recetaDelFraseo.genre).toLowerCase() === String(genreKey || '').toLowerCase()));
    const familia = fraseoSostenido ? Object.assign({}, getFamily(genreKey), { feel: 'sostenido' }) : getFamily(genreKey);
    const porGrados = cantaPorGrados(genreKey);
    // ESCALA VIVA (reroll por canción): componer EN la escala de la canción conservando
    // el FEEL orquestal de la familia — antes el contorno se pensaba en la escala fija
    // y la recuantización lo aplastaba.
    const live = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    const escala = (live && live.escala) || familia.escala;
    const reposoVivo = (live && live.reposo) || familia.reposo;
    // LA MONODIA NO ARPEGIA NI CON LA ESCALA VIVA (2026-12-03): su «arpegio» es a propósito un floreo de segunda (1-2-1:
    // en el canto llano no hay tríadas), pero la escala viva de la canción trae el suyo (1-3-5-7) y lo pisaba. Aquí el
    // floreo se monta sobre los dos primeros grados de la escala que suena.
    const arpegioVivo = familia === ORCHESTRAL_FAMILIES.monodia || getFamily(genreKey) === ORCHESTRAL_FAMILIES.monodia
      ? [escala[0], escala[1], escala[0]]
      : ((live && live.arpeggio) || familia.arpeggio);
    const ultimoIndice = escala.length - 1;

    // Avance de frase SOLO al cambiar de compás REAL (no en cada llamada): el GA de
    // melodía invoca 4×/compás para elegir candidata → barInPhrase saltaba de 4 en 4
    // y la longitud de frase (2-4) se agotaba en UN compás, así que la estructura
    // pregunta-respuesta NUNCA cuajaba ("melodías pobres/a trompicones", oído
    // 2026-07-10). Ahora avanza una vez por compás absoluto (config.absBar); los
    // candidatos del GA comparten el estado congelado y solo varían por el azar interno.
    const absBarActual = Number(config.absBar);
    const compasCambio = !Number.isFinite(absBarActual) || absBarActual !== motifState.lastAbsBar;
    if (compasCambio) {
      resembrar(genreKey, absBarActual);
      motifState.lastAbsBar = absBarActual;
      motifState.barStartIndex = Number.isFinite(motifState.lastIndex) ? motifState.lastIndex : 2;
      motifState.barInPhrase = (motifState.barInPhrase || 0) + 1;
    }
    if (compasCambio && (motifState.genre !== genreKey || !motifState.pasos
        || motifState.barInPhrase > motifState.phraseLength)) {
      const mismoGenero = motifState.genre === genreKey && Array.isArray(motifState.pasos);
      // PREGUNTA-RESPUESTA (antecedente-consecuente, EL gesto clásico): la respuesta
      // reutiliza los pasos de la pregunta y cadencia en tónica; la pregunta queda
      // abierta. Tras la respuesta, motivo nuevo.
      const esAncestral = familia.feel === 'ancestral';
      // LA CONVERSACIÓN TERMINA DENTRO DE LA VENTANA (2026-07-31, la lección de la
      // falseta — oído: "pasa parecido en orquesta y clásica"): las frases se elegían
      // SIN saber dónde acaba la ventana del clip. Aquí es peor que en flamenco por el
      // par pregunta+respuesta: si la ventana corta tras la pregunta, el loop repite
      // preguntas SIN respuesta. Cura: la pregunta nueva se capa a la MITAD de la
      // ventana restante (deja sitio a su respuesta gemela); la respuesta, a lo que
      // queda. Con 1 solo compás restante y motivo en mano, se cierra con una
      // respuesta-remate de 1 compás en vez de enunciar algo que no cabrá.
      const restantesVentana = Number(config.barsRestantesEnClip);
      const hayVentana = Number.isFinite(restantesVentana) && restantesVentana >= 1;
      const caparA = (largo, tope) => (hayVentana ? Math.max(1, Math.min(largo, tope)) : largo);
      if (esAncestral) {
        // ANCESTRAL: la melodía es "infinita" → casi siempre PREGUNTA (cadencia abierta),
        // frases LARGAS (5-8 compases) que serpentean sin cerrar. La respuesta-que-cierra
        // es rara (1 de cada ~5). El capado a la ventana solo evita el TRONCHADO del
        // serpenteo; su carácter abierto no cambia.
        const cerrarAhora = mismoGenero && motifState.rol === 'pregunta' && azarDelCompas() < 0.2;
        motifState.rol = cerrarAhora ? 'respuesta' : 'pregunta';
        if (motifState.rol === 'respuesta') {
          motifState.pasos = motifState.pasos.slice();
          motifState.phraseLength = caparA(Math.max(2, motifState.phraseLength), restantesVentana);
        } else {
          motifState.pasos = nuevoMotivo(familia.feel, porGrados);
          motifState.ritmo = null;   // motivo nuevo, ritmo nuevo (ver EL MOTIVO TIENE RITMO)
          motifState.phraseLength = caparA(5 + Math.floor(azarDelCompas() * 4), restantesVentana); // 5-8 compases (líneas largas)
        }
      } else if (mismoGenero
        && (motifState.rol === 'pregunta' || (hayVentana && restantesVentana === 1))) {
        // Respuesta normal tras la pregunta — o respuesta-remate de 1 compás si la
        // ventana se acaba (mejor cerrar la idea que enunciar una nueva que no cabe).
        motifState.rol = 'respuesta';
        motifState.pasos = motifState.pasos.slice();
        motifState.phraseLength = caparA(Math.max(2, motifState.phraseLength), restantesVentana);
      } else {
        motifState.rol = 'pregunta';
        motifState.pasos = nuevoMotivo(familia.feel, porGrados);
        motifState.ritmo = null;   // motivo nuevo, ritmo nuevo (ver EL MOTIVO TIENE RITMO)
        // Mitad de la ventana para la pregunta: su respuesta gemela (misma longitud)
        // cabe entera detrás y el par completo cierra dentro del clip.
        motifState.phraseLength = caparA(2 + Math.floor(azarDelCompas() * 3),
          hayVentana ? Math.max(1, Math.floor(restantesVentana / 2)) : 4); // 2-4 compases
      }
      // IDIOMA DE LA CARA (2026-09-09): la cara íntima frasea corto y la épica largo, sobre lo que
      // haya elegido la rama de arriba. Se vuelve a capar a la ventana para no romper el par
      // pregunta-respuesta dentro del clip. Ver idioma-de-la-cara.js.
      if (window.IdiomaDeLaCara) {
        const largoCara = window.IdiomaDeLaCara.largoDeFrase(motifState.phraseLength);
        motifState.phraseLength = hayVentana ? Math.max(1, Math.min(largoCara, restantesVentana)) : largoCara;
      }
      motifState.escalaLen = escala.length;
      motifState.barInPhrase = 1;
      motifState.genre = genreKey;
    }
    const esUltimoCompasDeFrase = motifState.barInPhrase >= motifState.phraseLength;

    // Desarrollo del motivo según posición en la frase: enunciar / secuencia / inversión.
    const variacionDesarrollo = motifState.barInPhrase === 1
      ? 'enunciar'
      : (azarDelCompas() < 0.5 ? 'secuencia' : (azarDelCompas() < 0.5 ? 'inversion' : 'enunciar'));

    const degrees = [];

    // ¿Compás de ARPEGIO? Los gestos amplios (fanfarria/arpegio de tríada) son la firma
    // de lo orquestal/épico; más probable hacia el clímax.
    // Ancestral: SIN arpegios (una sola voz que serpentea por el modo, no fanfarrias).
    // Clásica y orquestal: la fanfarria es un gesto, no la mitad del discurso (crece igual hacia el clímax).
    const probabilidadArpegio = familia.feel === 'ancestral'
      ? 0
      : (porGrados ? 0.07 + desarrollo * 0.1
        : (familia.feel === 'grandioso' ? 0.45 : (familia.feel === 'virtuoso' ? 0.4 : 0.22)) + desarrollo * 0.2);
    // EL MOTIVO SE ENUNCIA CANTANDO (2026-10-18, boletín: clásica «saltarina», 29-38 % de paso). El compás que enuncia
    // la frase también podía salir arpegiado, y ese compás es el que PeriodoDelSolista captura como motivo de la canción
    // y expone en A y A' de cada frase: espiado en clásica 1, el motivo era Do-Mi-Sol y media canción iba por terceras.
    // La idea se presenta por grados; la fanfarria es gesto de desarrollo, dentro de la frase. El azar se consume igual
    // (misma secuencia para el resto de decisiones). Knob: window.MOTIVO_SE_ENUNCIA_CANTANDO = false.
    const sorteoDelArpegio = azarDelCompas() < probabilidadArpegio;
    const enunciaElMotivo = window.MOTIVO_SE_ENUNCIA_CANTANDO !== false && motifState.barInPhrase === 1;
    const usarArpegio = sorteoDelArpegio && !enunciaElMotivo;
    // CARRERA VIRTUOSA DE 2 OCTAVAS (gypsy/manouche/csardas — el vuelo del violín gitano que
    // "vuela y resuelve", tipo dúo manouche de guitarra y violín). Barrido escalar direccional por DOS octavas
    // (base + octava GRAVE con sufijo ',' → rango real del violín 55-79, hacia abajo = con muestra,
    // no chilla). Solo feel 'virtuoso'; resuelve en nota de reposo.
    const usarCarreraVirtuosa = familia.feel === 'virtuoso' && true
      && !usarArpegio && azarDelCompas() < (0.30 + desarrollo * 0.28);

    // ============================================================================
    // EL MOTIVO TIENE RITMO (2026-08-31, oído: "el compositor de clásica y en general
    // aún pueden mejorar; tienen buena intención pero se quedan cortos todavía")
    // ============================================================================
    // El motivo guardaba sus PASOS de altura y nada más: `generarRitmo` se llamaba en cada
    // compás y devolvía duraciones nuevas. Pero un motivo se reconoce por el RITMO tanto o
    // más que por las notas —los cuatro golpes de la Quinta son ritmo puro—, así que con el
    // ritmo cambiando cada compás el oyente nunca llegaba a reconocer el tema: había
    // intención de motivo, y no había motivo. Eso es "se queda corto".
    //   Ahora el motivo nace con su ritmo y lo CONSERVA mientras se enuncia, se secuencia o
    // se invierte. Se le deja variar donde un compositor lo haría:
    //     · AUMENTACIÓN en el último compás de frase — el motivo a valores largos, que es
    //       cómo se cierra un periodo sin frenar de golpe.
    //     · FRAGMENTACIÓN en pleno desarrollo — solo la CABEZA del motivo, repetida y más
    //       apretada. Es el recurso de clímax de todo el clasicismo (Beethoven vive de él)
    //       y era justo lo que no tenía: el motor sabía repetir y espejar, no APRETAR.
    // Los compases de arpegio y de carrera virtuosa siguen con ritmo libre: ahí el gesto es
    // el barrido, no el motivo.
    const motivoConRitmo = true;
    const esCompasDeMotivo = !usarArpegio && !usarCarreraVirtuosa;
    let durations;
    if (!motivoConRitmo || !esCompasDeMotivo) {
      durations = generarRitmo(familia.feel, barDuration, desarrollo, porGrados);
    } else {
      if (!Array.isArray(motifState.ritmo) || !motifState.ritmo.length) {
        motifState.ritmo = generarRitmo(familia.feel, barDuration, desarrollo, porGrados);
      }
      durations = motifState.ritmo.slice();
      if (esUltimoCompasDeFrase) {
        // AUMENTACIÓN: el motivo se ensancha para cerrar. Se estiran los valores y se
        // recorta la cola para no pasarse del compás.
        const ensanchado = [];
        let cabe = barDuration;
        for (const valor of durations) {
          const largo = Math.min(cabe, Math.max(1, Math.round(valor * 1.5)));
          if (largo < 1) break;
          ensanchado.push(largo); cabe -= largo;
          if (cabe <= 0) break;
        }
        if (cabe > 0 && ensanchado.length) ensanchado[ensanchado.length - 1] += cabe;
        if (ensanchado.length) durations = ensanchado;
      } else if (variacionDesarrollo === 'secuencia' && desarrollo > 0.5 && azarDelCompas() < 0.45) {
        // FRAGMENTACIÓN: solo la cabeza (las 2-3 primeras figuras), repetida hasta llenar
        // el compás. El motivo se reconoce igual y la tensión sube porque vuelve antes.
        const cabeza = durations.slice(0, Math.max(2, Math.min(3, durations.length - 1)));
        if (cabeza.length) {
          const apretado = [];
          let cabe = barDuration;
          while (cabe > 0) {
            for (const valor of cabeza) {
              if (cabe <= 0) break;
              const largo = Math.min(cabe, valor);
              apretado.push(largo); cabe -= largo;
            }
          }
          if (apretado.length) durations = apretado;
        }
      }
    }

    let indiceActual = Number.isFinite(motifState.barStartIndex)
      ? Math.max(0, Math.min(ultimoIndice, motifState.barStartIndex)) : 2;

    if (usarCarreraVirtuosa) {
      // Escalera de 2 octavas de GRAVE (índice 0) a agudo (base top).
      const escalera = [];
      for (let k = 0; k <= ultimoIndice; k += 1) escalera.push(escala[k] + ',');   // octava grave
      for (let k = 0; k <= ultimoIndice; k += 1) escalera.push(escala[k]);          // octava base
      const topEsc = escalera.length - 1;
      const asciende = azarDelCompas() < 0.6;   // el manouche tiende a subir volando
      for (let i = 0; i < durations.length; i += 1) {
        const pos = asciende ? Math.min(topEsc, i) : Math.max(0, topEsc - i);
        degrees.push(escalera[Math.max(0, Math.min(topEsc, pos))]);
      }
      // Resuelve en nota de reposo (la firma: la carrera aterriza, no queda colgando).
      degrees[degrees.length - 1] = pickRandom(reposoVivo);
      const idxReposo = escala.indexOf(degrees[degrees.length - 1]);
      if (idxReposo >= 0) indiceActual = idxReposo;
    } else if (usarArpegio) {
      // Arpegio del acorde recorrido arriba/abajo (gesto amplio y noble).
      const arpegio = arpegioVivo;
      const ascendente = azarDelCompas() < 0.7;
      for (let i = 0; i < durations.length; i += 1) {
        const posicion = ascendente ? i : (durations.length - 1 - i);
        degrees.push(arpegio[((posicion % arpegio.length) + arpegio.length) % arpegio.length]);
      }
      const indiceReposo = escala.indexOf(pickRandom(reposoVivo));
      if (indiceReposo >= 0) indiceActual = indiceReposo;
    } else {
      // Paseo por el motivo (grados conjuntos): aplica los pasos cíclicamente.
      let pasos = motifState.pasos.slice();
      if (variacionDesarrollo === 'secuencia') {
        indiceActual = Math.max(0, Math.min(ultimoIndice, indiceActual + (azarDelCompas() < 0.5 ? 1 : 2)));
      } else if (variacionDesarrollo === 'inversion') {
        pasos = pasos.map((paso) => -paso); // espejo
      }
      const gradoDeLaCadencia = () => (motifState.rol === 'pregunta'
        ? (reposoVivo.find((x) => x !== '1') || '5')
        : (reposoVivo.includes('1') ? '1' : reposoVivo[0]));
      for (let i = 0; i < durations.length; i += 1) {
        const esUltimaNota = i === durations.length - 1;
        // La cadencia se ALCANZA: la penúltima nota se pone a un grado del reposo en vez de caer sobre él desde donde
        // dejó el motivo (la frase que camina y acaba de un salto no reposa, se tira).
        const indiceDeLaCadencia = escala.indexOf(gradoDeLaCadencia());
        if (porGrados && esUltimoCompasDeFrase && i === durations.length - 2 && indiceDeLaCadencia >= 0
            && Math.abs(indiceActual - indiceDeLaCadencia) > 2) {
          const lado = indiceActual > indiceDeLaCadencia ? 1 : -1;
          indiceActual = Math.max(0, Math.min(ultimoIndice, indiceDeLaCadencia + lado));
          degrees.push(escala[indiceActual]);
        } else if (esUltimaNota && esUltimoCompasDeFrase) {
          // Cadencia de frase: la RESPUESTA reposa en tónica; la PREGUNTA queda abierta
          // (semicadencia en la 5ª u otro reposo) → tensión-resolución entre frases.
          const gradoReposo = gradoDeLaCadencia();
          const indiceReposo = escala.indexOf(gradoReposo);
          if (indiceReposo >= 0) indiceActual = indiceReposo;
          degrees.push(gradoReposo);
        } else {
          const paso = pasos[i % pasos.length];
          let siguiente = indiceActual + paso;
          // Tocar el PICO/valle en vez de rebotar (el rebote metía un reverso duro a mitad de
          // subida). El guard siguiente===indiceActual de abajo hace girar en el borde = arco limpio.
          const rebotaBorde = Number(window.MELODY_ARC_STRENGTH) === 0;
          if (siguiente > ultimoIndice) siguiente = rebotaBorde ? ultimoIndice - (1 + Math.floor(azarDelCompas() * 2)) : ultimoIndice;
          if (siguiente < 0) siguiente = rebotaBorde ? 1 + Math.floor(azarDelCompas() * 2) : 0;
          siguiente = Math.max(0, Math.min(ultimoIndice, siguiente));
          if (siguiente === indiceActual) siguiente = indiceActual < ultimoIndice ? indiceActual + 1 : Math.max(0, indiceActual - 1);
          indiceActual = siguiente;
          degrees.push(escala[indiceActual]);
        }
      }
    }

    motifState.lastIndex = indiceActual;

    // PROBADO Y DESCARTADO (2026-07-28): resolver a la tónica las sensibles LARGAS.
    //
    // El razonamiento parecía sólido —la sensible está a un semitono de la tónica que
    // sostiene el bajo, y el detector de choque vertical daba ~25% de 2ª/9ª menor entre
    // `instrument` y `bass` en balcánica— pero al medirlo con A/B resultó que apenas hay
    // sensibles largas: 4, 0 y 1 en balkan, balkanbeats y gypsyswing sobre ~200 notas. Con
    // el arreglo puesto salían 3, 1 y 1. O sea ruido.
    //
    // EL ROCE NO VIENE DE LA DURACIÓN SINO DE LA FRECUENCIA: hay ~27 sensibles CORTAS por
    // clip, y cada una roza igual mientras el bajo mantiene la tónica. Y esa frecuencia
    // viene de la ESCALA (la armónica menor y la húngara incluyen la sensible; las carreras
    // virtuosas la recorren), no de una tabla que se pueda ajustar aquí.
    //
    // Si alguien retoma esto: mirar el BAJO, que sostiene la tónica el 36-43% del tiempo.
    // Puede que el roce se quite antes moviendo el bajo que la melodía — o puede que sea el
    // color de esas escalas y haya que dejarlo. Eso ya es cuestión de oído.

    const tokens = degrees.map((grado, i) => `${grado}:${durations[i]}`);
    const totalDuration = durations.reduce((a, b) => a + b, 0);
    return { tokens, degrees, durations, totalDuration };
  }

  function generatePhrase(genreKey, chordSymbol, options) {
    const length = Math.max(1, Math.min(64, Number(options && options.length) || 4));
    return generateRhythmicPhrase(genreKey, chordSymbol, { barDuration: length * 2 }).degrees.slice(0, length);
  }

  function toMidi(degree, chordSymbol, keyRootMidi) {
    const root = Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
    // SUFIJO DE OCTAVA (para la carrera virtuosa de 2 octavas del gypsy — el vuelo manouche):
    // ',' = octava abajo (−12), "'" = octava arriba. Solo lo emite la carrera; el resto intacto.
    let octava = 0;
    let d = String(degree);
    while (d.endsWith(',')) { octava -= 12; d = d.slice(0, -1); }
    while (d.endsWith("'")) { octava += 12; d = d.slice(0, -1); }
    const semitonos = DEGREE_SEMITONES[d];
    return root + (semitonos != null ? semitonos : 0) + octava;
  }

  // Reset de MOTIVOS por CANCIÓN (simétrico a Pop/Pentatonic/Electronic): los motifStates por voz
  // solo se renovaban al cambiar de género → el tema de la canción vieja seguía en la nueva.
  function resetSongTheme() {
    motifStates.clear();
  }

  window.OrchestralMelodyGenerator = {
    isReady: () => window.ORCHESTRAL_MELODY_ENABLED !== false,
    generateRhythmicPhrase,
    generatePhrase,
    toMidi,
    resetSongTheme,
    FAMILIES: ORCHESTRAL_FAMILIES,
    ORCHESTRAL_FAMILY_BY_GENRE,
    cantaPorGrados,
    laCaraLaCantaPorGrados,
    esPistaQueCamina,
    lineaDeBlancasQueCamina,
    esApoyaturaDeLaLinea,
    elGaNoRetocaLaLinea,
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[OrchestralMelodyGenerator] cargado — motivo+desarrollo para classical/orchestral/cinematic/newage');
  }
})();

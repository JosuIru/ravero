/**
 * PentatonicMelodyGenerator — melodía idiomática para blues / funk / reggae.
 *
 * Igual que el MaqamMelodyGenerator hizo con arabic (un generador procedural con
 * carácter propio en vez del n-gram genérico), este produce líneas PENTATÓNICAS con:
 *   - escala por género (blues = pentatónica menor + blue note b5; funk = pentatónica
 *     menor + 2ª/9ª dórica; reggae = pentatónica mayor),
 *   - paseo con ARCO de frase (sube en la 1ª mitad, baja en la 2ª) y ANTI-OSCILACIÓN
 *     A-B-A (no se queda pegado entre dos notas) — lo mismo que pulimos en el maqam,
 *   - fraseo CALL-RESPONSE (una frase corta y su "respuesta"), reposos en notas guía,
 *   - énfasis de BLUE NOTE en blues (la b5 como nota de paso/adorno expresivo),
 *   - feel rítmico por género (blues shuffle de tresillos, funk sincopado, reggae al
 *     contratiempo con aire).
 *
 * Interfaz idéntica a MaqamMelodyGenerator (generateRhythmicPhrase / generatePhrase /
 * toMidi) → symbolic-composer.pickMelodySampler lo elige para esos géneros y el resto
 * del pipeline (cuantización a escala, voice-leading, registro, longitud de clip) es
 * común. Opt-out: window.PENTATONIC_MELODY_ENABLED = false.
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 31 tiradas de este archivo eligen QUÉ nota y QUÉ figura;
  // con Math.random la canción del enlace ?n= no se repetía. Cada frase toma el dado de su compás
  // (Semillas.dadoDelCompas). Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDelCompas = Math.random;

  // Semitonos de cada grado respecto a la tónica (nombres compartidos con el resto
  // del sistema). La cuantización de symbolic-composer respeta estos grados porque la
  // pentatónica es subconjunto de la escala del género (dorian/minor/major).
  const DEGREE_SEMITONES = {
    // 'b2'/'b6' AÑADIDOS: el perfil metal (escala frigia) y la pentatónica del modo vivo (reggae/ska
    // en frigio) los EMITEN; sin entrada, toMidi devolvía root+0 → ~2/7 de las notas clavadas en la
    // tónica y el color frigio desaparecía.
    '1': 0, 'b2': 1, '2': 2, 'b3': 3, '3': 4, '4': 5, 'b5': 6, '5': 7, 'b6': 8, '6': 9, 'b7': 10, '7': 11,
  };

  // Perfil por género: escala (lista de grados), grados de reposo (donde cae la frase),
  // grado "color"/blue note para adornar, y feel rítmico.
  const PENTATONIC_PROFILES = {
    blues: {
      escala: ['1', 'b3', '4', 'b5', '5', 'b7'],   // pentatónica menor + blue note (b5)
      gradosReposo: ['1', '5', 'b3'],
      blueNote: 'b5',
      feel: 'shuffle',
      // El blues no repite un lick igual dos veces: cuando el tema vuelve, vuelve movido.
      hookMiddleMutation: 0.5, hookRhythmVariation: 0.55,
    },
    funk: {
      escala: ['1', '2', 'b3', '4', '5', '6', 'b7'], // dórica/pentatónica menor con 9ª y 6ª
      gradosReposo: ['1', '5', 'b7'],
      blueNote: 'b3',
      feel: 'sincopado',
      // En el funk la línea se desplaza sobre el groove: el ritmo es lo que más varía.
      hookMiddleMutation: 0.45, hookRhythmVariation: 0.55,
    },
    funkrock: {
      escala: ['1', '2', 'b3', '4', '5', 'b7'],
      gradosReposo: ['1', '5', 'b3'],
      blueNote: 'b3',
      feel: 'sincopado',
      hookMiddleMutation: 0.4, hookRhythmVariation: 0.5,
    },
    reggae: {
      escala: ['1', '2', '3', '5', '6'],           // pentatónica MAYOR (luminosa)
      gradosReposo: ['1', '5', '3'],
      blueNote: '6',
      feel: 'contratiempo',
      seguirEscalaViva: true,                       // pent. mayor fija chocaba con el reroll de modo
      // Poca: en el reggae manda el hueco y la línea es un ostinato que se reconoce.
      hookMiddleMutation: 0.25, hookRhythmVariation: 0.3,
    },
    // ska: enrutaba a pentatónico SIN perfil → caía al default 'blues' (shuffle menor
    // bluesy, equivocado). El ska es BRILLANTE (pent. mayor) y enérgico: líneas de metales
    // SINCOPADAS y rápidas, no el one-drop sparse del reggae.
    ska: {
      escala: ['1', '2', '3', '5', '6'],           // pentatónica MAYOR
      gradosReposo: ['1', '5', '3'],
      blueNote: '6',
      feel: 'sincopado',
      seguirEscalaViva: true,
      // La sección de metales del ska responde distinto cada vez que entra.
      hookMiddleMutation: 0.35, hookRhythmVariation: 0.45,
    },
    // ROCK / metal / etc.: el solo de guitarra es PENTATÓNICA MENOR + blue note (el sonido
    // de rock-blues). Antes rock caía al n-gram genérico ("no suena a rock"). Metal añade
    // la b2/b6 (oscuro/frigio) para la agresividad.
    // COUNTRY (2026-09-07): pentatónica MAYOR (1 2 3 5 6) con la b3 como nota de paso —
    // el "chicken pickin'" y el lick de Telecaster viven ahí. Reposo en 1, 3 y 5 (acorde), y
    // el gancho se REPITE: un lick de country vuelve igual, no se desarrolla como el blues.
    country: {
      escala: ['1', '2', '3', '5', '6', 'b3'],
      gradosReposo: ['1', '3', '5'],
      blueNote: 'b3',
      feel: 'rock',
      hookRepeat: 0.6,
      hookMiddleMutation: 0.2, hookRhythmVariation: 0.3,
    },
    rock: {
      escala: ['1', 'b3', '4', 'b5', '5', 'b7'],   // pentatónica menor + blue note
      gradosReposo: ['1', '5', 'b7'],
      blueNote: 'b5',
      feel: 'rock',
      hookMiddleMutation: 0.3, hookRhythmVariation: 0.35,
    },
    hardrock: {
      escala: ['1', 'b3', '4', 'b5', '5', 'b7'],
      gradosReposo: ['1', '5', 'b7'],
      blueNote: 'b5',
      feel: 'rock',
      hookRepeat: 0.35,
      hookTailMutation: 0.85,
      hookMiddleMutation: 0.45,
      hookRhythmVariation: 0.5,
    },
    punk: {
      escala: ['1', 'b3', '4', '5', 'b7'],         // pentatónica menor cruda
      gradosReposo: ['1', '5'],
      blueNote: 'b3',
      feel: 'rock',
      // La menor de todas a propósito: en el punk repetir igual ES la actitud.
      hookMiddleMutation: 0.15, hookRhythmVariation: 0.2,
    },
    grunge: {
      escala: ['1', 'b3', '4', 'b5', '5', 'b7'],
      gradosReposo: ['1', '5', 'b3'],
      blueNote: 'b5',
      feel: 'rock',
      // Desaliñado a propósito: el tema vuelve parecido, nunca exacto.
      hookMiddleMutation: 0.35, hookRhythmVariation: 0.4,
    },
    metal: {
      escala: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'], // frigio/menor oscuro (agresivo)
      gradosReposo: ['1', '5', 'b2'],
      blueNote: 'b5',
      feel: 'rock',
      // El riff de metal es preciso: se respeta y se varía en el remate.
      hookMiddleMutation: 0.25, hookRhythmVariation: 0.3,
    },
    // SOUL / R&B: pentatónica MAYOR con b3 expresiva (mezcla mayor/menor de gospel/soul),
    // groove sincopado. Antes caía al n-gram de pop (sin identidad propia).
    soul: {
      escala: ['1', '2', 'b3', '3', '5', '6'],
      gradosReposo: ['1', '3', '5'],
      blueNote: 'b3',
      feel: 'sincopado',
      // Una voz de soul jamás canta dos veces igual: la más alta del catálogo.
      hookMiddleMutation: 0.5, hookRhythmVariation: 0.55,
    },
    // AFROBEATS / WORLD NO TENÍAN PERFIL (2026-08-30). Están en PENTATONIC_MELODY_GENRES,
    // así que llegaban hasta aquí… y `getPerfil` los mandaba al perfil por defecto, que es
    // BLUES: pentatónica menor, blue note b5 y feel de shuffle. O sea, un afrobeats cantando
    // un lick de blues de Misisipi. El highlife y el afrobeat son pentatónica MAYOR y
    // luminosos, con la línea de guitarra en ciclos que se repiten y se desplazan —
    // `seguirEscalaViva` para que el reroll de modo no los deje en un mayor fijo.
    afrobeats: {
      escala: ['1', '2', '3', '5', '6'],           // pentatónica MAYOR (highlife)
      gradosReposo: ['1', '5', '3'],
      blueNote: '6',
      feel: 'sincopado',
      seguirEscalaViva: true,
      // El ciclo que vuelve ES el idioma; varía por desplazamiento, no por notas nuevas.
      hookMiddleMutation: 0.2, hookRhythmVariation: 0.3,
    },
    // FUSION — electro-funk: dórica con 9ª y 6ª como el funk, pero con la b7 como reposo
    // principal (el vamp que no resuelve) y saltos algo más amplios, que es lo que separa
    // una línea de sintetizador de un chank de guitarra. Variación alta: el género vive de
    // que la frase vuelva movida.
    fusion: {
      escala: ['1', '2', 'b3', '4', '5', '6', 'b7'],
      gradosReposo: ['1', 'b7', '5'],
      blueNote: 'b3',
      feel: 'sincopado',
      seguirEscalaViva: true,
      hookMiddleMutation: 0.45, hookRhythmVariation: 0.5,
    },
    // raggamuffin TOCABA FOLK INGLÉS (2026-08-31). No estaba en ninguna lista del
    // despachador melódico y tampoco tiene datos n-gram propios: su melodía salía de
    // `byGenre.pop`, que es un corpus de folk inglés. Su primo reggae sí tenía perfil.
    // (country, gospel, rnb y disco tienen el mismo problema pero NO son géneros
    // alcanzables —sin tempo, sin blueprint, sin opción en la interfaz—, así que darles
    // perfil sería una fila muerta: 'disco' en el HTML es la PROGRESIÓN I-IV-vi-V.)
    raggamuffin: {
      escala: ['1', 'b3', '4', '5', 'b7'],         // menor: más oscuro y duro que su primo reggae
      gradosReposo: ['1', '5', 'b3'],
      blueNote: 'b7',
      feel: 'contratiempo',
      seguirEscalaViva: true,   // 2026-09-02: como reggae/fusion — sin esto pisaba la escala de la sesión
      // 0.2/0.3→0.35/0.45 (2026-09-02, "siempre su mismo rollo"): sigue siendo ostinato,
      // pero la mutación del medio y el ritmo respiran lo justo para no ser un bucle exacto.
      hookMiddleMutation: 0.35, hookRhythmVariation: 0.45,
    },
    world: {
      escala: ['1', '2', '3', '5', '6'],
      gradosReposo: ['1', '5', '3'],
      blueNote: '6',
      feel: 'sincopado',
      seguirEscalaViva: true,
      hookMiddleMutation: 0.25, hookRhythmVariation: 0.3,
    },
  };

  function getPerfil(genreKey) {
    const key = String(genreKey || '').toLowerCase();
    let base = PENTATONIC_PROFILES[key] || PENTATONIC_PROFILES.blues;
    // IDIOMA DE LA CARA (2026-09-09): este generador cubre 16 géneros de banda y NO miraba la cara
    // — todas las caras de un blues o un rock escribían su hook igual (misma mutación al volver,
    // misma variación rítmica). La intención de la cara la ajusta: la íntima repite su lick, la
    // visceral no lo dice dos veces igual. Ver idioma-de-la-cara.js. Knob: IDIOMA_DE_LA_CARA=false.
    if (window.IdiomaDeLaCara && typeof window.IdiomaDeLaCara.aplicarAHook === 'function') {
      base = window.IdiomaDeLaCara.aplicarAHook(base);
    }
    // RAGGAMUFFIN POR CARA (2026-09-03): el toasting de las caras rápidas (singjay,
    // dancehall-trap) es flow, no melodía — ráfagas de semicorcheas casi sin mutar. El
    // afro-dancehall es cantado y sincopado. El resto conserva el contratiempo del riddim.
    if (key === 'raggamuffin') {
      const cara = String(window.state?.autoComposerSongRecipe?.subgenre || '').toLowerCase();
      if (cara === 'singjay' || cara === 'dhtrap') {
        base = { ...base, feel: 'singjay', gradosReposo: ['1', 'b3'], hookMiddleMutation: 0.18, hookRhythmVariation: 0.2 };
      } else if (cara === 'afro' || cara === 'consciente') {
        // Estas dos caras llevan progresión MAYOR (reggaeOne): la pentatónica menor del
        // ragga ponía la b3 contra el acorde mayor (oído 2026-09-03: "el órgano suena a
        // veces disonante"). Pentatónica mayor con la 6ª como nota de color.
        base = { ...base, escala: ['1', '2', '3', '5', '6'], gradosReposo: ['1', '5', '3'], blueNote: '6', seguirEscalaViva: false,
          feel: 'sincopado', hookMiddleMutation: 0.4, hookRhythmVariation: 0.45 };
      }
    }
    // ESCALA VIVA solo para perfiles opt-in (seguirEscalaViva, p.ej. reggae): su
    // pentatónica MAYOR fija chocaba al rerollear el modo de la canción. Los perfiles
    // de pentatónica MENOR (blues/rock/funk...) NO siguen la escala viva A PROPÓSITO:
    // tocar pentatónica menor + blue note sobre cualquier tonalidad ES el idioma.
    if (base.seguirEscalaViva && typeof window.getLiveScaleDegrees === 'function') {
      const live = window.getLiveScaleDegrees();
      if (live && Array.isArray(live.pentatonica) && live.pentatonica.length >= 5) {
        return { ...base, escala: escalaDeDosOctavas(live.pentatonica), gradosReposo: live.reposo };
      }
    }
    return { ...base, escala: escalaDeDosOctavas(base.escala) };
  }

  // DOS OCTAVAS (2026-08-23). La escala era UNA octava (6 índices): el "pico" del arco era
  // siempre el mismo grado (la b7) y los saltos de 3ª/4ª se clavaban contra el techo →
  // eval:bandmelody medía topNote 30-37 % (una de cada tres notas, la más aguda) en blues,
  // soul y rock con el arco ya afinado. Un solo de guitarra o de saxo vive en dos octavas
  // (las "cajas" de la pentatónica). El grado agudo se escribe con apóstrofo (b3' = b3 + 12)
  // y toMidi lo traduce; reposos, blue note y turnaround se resuelven en la OCTAVA MÁS
  // CERCANA a la nota actual, para que cerrar una frase no sea saltar una octava entera.
  // El voice-leading del consumidor (±7 st) deja subir y bajar porque cada paso es corto.
  function escalaDeDosOctavas(escalaBase) {
    return escalaBase.concat(escalaBase.map((grado) => `${grado}'`));
  }
  function indiceEnOctavaCercana(grado, escala, indiceReferencia) {
    const candidatos = [escala.indexOf(grado), escala.indexOf(`${grado}'`)].filter((i) => i >= 0);
    if (!candidatos.length) return -1;
    const ref = Number.isFinite(indiceReferencia) ? indiceReferencia : 0;
    return candidatos.reduce((mejor, i) => (Math.abs(i - ref) < Math.abs(mejor - ref) ? i : mejor), candidatos[0]);
  }

  // Estado de motivo por continuidad (igual que el maqam): mantiene el índice de la
  // última nota para que la línea SIGA entre compases, y el arco de frase.
  //
  // MEMORIA DE MOTIVO (window.PENTATONIC_HOOK): además de la continuidad, guarda la
  // "célula A" — la secuencia de grados+duraciones de la PRIMERA frase de la canción —
  // y la RE-ENUNCIA al empezar frases posteriores (igual que PopMelodyGenerator captura
  // su hook de 1 compás y lo repite). Sin esto, cada frase era un paseo aleatorio nuevo
  // y "las melodías no se pegaban". Replica el patrón del pop: capturar una vez, repetir
  // con variación ligera (no loop idéntico). themeCell = { degrees, durations }.
  const motifState = {
    genre: '', lastIndex: null, barInPhrase: 0, phraseLength: 0,
    themeCell: null,        // célula A capturada (degrees + durations)
    phrasesSeen: 0,         // nº de frases arrancadas en esta canción
    reEnunciarAhora: false, // este compás es una RE-ENUNCIACIÓN de la célula
  };

  function pickRandom(arr) {
    return arr[Math.floor(azarDelCompas() * arr.length)];
  }

  // Re-enuncia la célula A con VARIACIÓN ligera para que suene a "tema que vuelve" y NO a
  // loop calcado: transpone el grado al acorde/escala del compás cuando hace falta y muta
  // la ÚLTIMA nota (cola distinta, como el hook del pop). Mantiene el ritmo de la célula.
  function reEnunciarCelula(cell, escala, perfil, esUltimoCompasDeFrase) {
    const ultimoIndice = escala.length - 1;
    const degrees = [];
    const durations = cell.durations.slice();
    for (let i = 0; i < cell.degrees.length; i += 1) {
      const g = cell.degrees[i];
      // Si el grado de la célula no está en la escala viva (reroll de modo cambió la
      // pentatónica), lo plegamos a un grado válido de la escala actual (mismo índice
      // posicional acotado), para no enunciar una nota fuera de la tonalidad.
      degrees.push(escala.indexOf(g) >= 0 ? g : escala[Math.min(ultimoIndice, i % escala.length)]);
    }
    // Variación de la cola: la última nota cambia (transpone un grado dentro de la escala),
    // salvo en el último compás de frase, donde se respeta la cadencia (reposo).
    const tailMutationChance = Number.isFinite(Number(perfil.hookTailMutation))
      ? Number(perfil.hookTailMutation) : 0.6;
    if (degrees.length > 1 && !esUltimoCompasDeFrase && azarDelCompas() < tailMutationChance) {
      const i = degrees.length - 1;
      const cur = escala.indexOf(degrees[i]);
      if (cur >= 0) {
        const step = azarDelCompas() < 0.5 ? 1 : -1;
        degrees[i] = escala[Math.max(0, Math.min(ultimoIndice, cur + step))];
      }
    }
    const middleMutationChance = Number.isFinite(Number(perfil.hookMiddleMutation))
      ? Number(perfil.hookMiddleMutation) : 0;
    if (degrees.length > 3 && !esUltimoCompasDeFrase && azarDelCompas() < middleMutationChance) {
      const i = 1 + Math.floor(azarDelCompas() * (degrees.length - 2));
      const cur = escala.indexOf(degrees[i]);
      if (cur >= 0) {
        const step = azarDelCompas() < 0.65 ? 1 : 2;
        degrees[i] = escala[Math.max(0, Math.min(ultimoIndice, cur + (azarDelCompas() < 0.5 ? -step : step)))];
      }
    }
    const rhythmVariationChance = Number.isFinite(Number(perfil.hookRhythmVariation))
      ? Number(perfil.hookRhythmVariation) : 0;
    if (durations.length > 2 && azarDelCompas() < rhythmVariationChance) {
      const donor = durations.findIndex((duration) => Number(duration) >= 2);
      const receiver = durations.findIndex((duration, index) => index !== donor && Number(duration) >= 1);
      if (donor >= 0 && receiver >= 0) {
        durations[donor] -= 1;
        durations[receiver] += 1;
      }
    }
    if (esUltimoCompasDeFrase && degrees.length) {
      // Cierra en reposo igual que el paseo normal (cadencia call-response).
      degrees[degrees.length - 1] = perfil.gradosReposo.includes('1') ? '1' : perfil.gradosReposo[0];
    }
    // Mantener la continuidad de altura: dejar lastIndex en el grado final.
    const finalIdx = escala.indexOf(degrees[degrees.length - 1]);
    if (finalIdx >= 0) motifState.lastIndex = finalIdx;
    return { degrees, durations };
  }

  // Genera el RITMO del compás según el feel del género. Devuelve un array de
  // duraciones (en steps) que suman barDuration.
  function generarRitmo(feel, barDuration, desarrollo, densidadExtra) {
    const durs = [];
    let rem = barDuration;
    // densidadExtra (0..1, fix BLUES_TEMPO_DENSITY): sesga el shuffle hacia MÁS subdivisión
    // (tresillos/16avos) cuando el tempo es lento o es solo. 0 = comportamiento previo.
    const dens = Number.isFinite(Number(densidadExtra)) ? Math.max(0, Math.min(1, Number(densidadExtra))) : 0;
    if (feel === 'singjay') {
      // SINGJAY (2026-09-03, caras dancehall-trap y singjay de raggamuffin): la métrica de
      // ametralladora — ráfagas de semicorcheas en dos o tres alturas, y una nota larga
      // que cierra la frase y deja el hueco donde entra el eco del toasting. Tres moldes;
      // con desarrollo, la ráfaga se alarga. No es una melodía: es un flow.
      const moldes = [
        [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 4],
        [1, 1, 1, 1, 2, 1, 1, 1, 1, 2, 4],
        [2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 4],
      ];
      const molde = moldes[Math.floor(azarDelCompas() * moldes.length)].slice();
      if (dens > 0.5) { const i = molde.indexOf(2); if (i >= 0) { molde.splice(i, 1, 1, 1); } }
      let suma = 0;
      for (const d of molde) { if (suma + d > barDuration) break; durs.push(d); suma += d; }
      if (barDuration - suma > 0) durs.push(barDuration - suma);
      return durs;
    }
    if (feel === 'shuffle') {
      // Blues: tresillos (parejas largo-corto 2+1) con notas sostenidas ocasionales y
      // ESPACIOS (call-response) → no llena todo el compás. Con densidadExtra se favorecen
      // los tresillos/fills y se penalizan las notas largas (a tempo lento sobran adornos).
      const probTresillo = 0.45 + dens * 0.25;        // más tresillos shuffle
      const probSostenida = 0.7 - dens * 0.30;         // menos notas largas (umbral acumulado)
      while (rem >= 3) {
        const r = azarDelCompas();
        if (r < probTresillo) {
          // A densidad alta, parte el tresillo en tres 16avos (1+1+1) → fill rápido idiomático.
          if (dens > 0.5 && rem >= 3 && azarDelCompas() < (dens - 0.5) * 1.2) {
            durs.push(1); durs.push(1); durs.push(1); rem -= 3;       // fill de 16avos
          } else { durs.push(2); durs.push(1); rem -= 3; }            // tresillo shuffle
        } else if (r < Math.max(probTresillo, probSostenida)) { const dS = Math.min(rem, 4); durs.push(dS); rem -= dS; } // sostenida (clamp: con rem=3 empujaba 4 → compás de 17 = deriva contra la batería)
        else { durs.push(2); rem -= 2; }                              // negra
      }
      if (rem > 0) durs.push(rem);
    } else if (feel === 'sincopado') {
      // Funk: semicorcheas con acentos sincopados; rachas rápidas (riff).
      while (rem >= 2) {
        const r = azarDelCompas();
        if (r < 0.55) { durs.push(1); rem -= 1; }                     // semicorchea
        else if (r < 0.8) { durs.push(2); rem -= 2; }                 // corchea
        else { const dP = Math.min(rem, 3); durs.push(dP); rem -= dP; } // puntillo (clamp: con rem=2 empujaba 3 → compás de 17)
      }
      if (rem > 0) durs.push(rem);
    } else if (feel === 'rock') {
      // Rock/metal: EMPUJE. Corcheas motor + semicorcheas de relleno + sostenidas con
      // bend, con algún espacio para que la frase respire (solo de guitarra pentatónico).
      while (rem >= 2) {
        const r = azarDelCompas();
        if (r < 0.5) { durs.push(2); rem -= 2; }               // corchea (motor)
        else if (r < 0.78) { durs.push(1); rem -= 1; }         // semicorchea (fill rápido)
        else { const d = Math.min(rem, 4); durs.push(d); rem -= d; } // sostenida (bend)
      }
      if (rem > 0) durs.push(rem);
    } else {
      // Reggae: AIRE. Pocas notas, en contratiempos, sostenidas. Mucho espacio.
      while (rem >= 2) {
        const r = azarDelCompas();
        // Clamp la duración a lo que QUEDA: antes empujaba 4 (o 3) con solo 2 steps
        // libres → la suma de durations superaba el compás y el reggae se desfasaba.
        const d = Math.min(rem, r < 0.5 ? 4 : (r < 0.8 ? 2 : 3));
        durs.push(d);
        rem -= d;
      }
      if (rem > 0) durs.push(rem);
    }
    // Densidad por desarrollo: en clímax (desarrollo alto) parte alguna nota larga en
    // dos para animar; al inicio deja más aire. Suave para no romper el feel.
    if (desarrollo != null && desarrollo > 0.6 && durs.length > 2 && azarDelCompas() < 0.4) {
      const idx = durs.findIndex((d) => d >= 2);
      if (idx >= 0) { const d = durs[idx]; durs[idx] = Math.ceil(d / 2); durs.splice(idx + 1, 0, Math.floor(d / 2) || 1); }
    }
    return durs.length ? durs : [barDuration];
  }

  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    azarDelCompas = (window.AZAR_SEMBRADO !== false && window.Semillas)
      ? window.Semillas.dadoDelCompas('pentatonica', String(genreKey || ''), config.voice, config.absBar) : Math.random;
    const genre = String(genreKey || '').toLowerCase();
    const barDuration = Math.max(2, Number(config.barDuration) || 16);
    const desarrollo = Number.isFinite(config.development) ? config.development : null;
    // Contexto de sección/tempo/ciclo (symbolic-composer lo propaga; ausente = comportamiento
    // previo). Cada uso va detrás de su flag para ser reversible sin tocar el resto.
    const seccion = String(config.section || '').toLowerCase();
    const esSolo = config.isSolo === true || seccion === 'solo';
    const bpmActual = Number.isFinite(Number(config.bpm)) ? Number(config.bpm) : null;
    const barInCycle = Number.isFinite(Number(config.barInCycle)) ? Number(config.barInCycle) : null;
    const perfil = getPerfil(genre);
    const escala = perfil.escala;
    const ultimoIndice = escala.length - 1;

    // Avance de frase (arco). Frases de 2-4 compases; al renovarla, arranque fresco.
    if (motifState.genre !== genre) {
      motifState.genre = genre;
      motifState.lastIndex = null;
      motifState.barInPhrase = 0;
      motifState.phraseLength = 0;
      // Cambio de género = canción/contexto nuevo → olvidar la célula del anterior
      // (su pentatónica/idioma no aplica). El reroll por canción también recompone.
      motifState.themeCell = null;
      motifState.phrasesSeen = 0;
    }
    motifState.barInPhrase = (motifState.barInPhrase || 0) + 1;
    let esInicioDeFrase = false;
    if (!motifState.phraseLength || motifState.barInPhrase > motifState.phraseLength) {
      // Frases más largas (4-7 compases) y, al renovar, NO reiniciar el índice de altura
      // (antes lastIndex=null = arranque fresco) → la frase nueva continúa desde donde
      // quedó la anterior = línea de viento/solo con continuidad, no "trozos sueltos".
      motifState.phraseLength = 4 + Math.floor(azarDelCompas() * 4); // 4-7 compases
      // LA CONVERSACIÓN TERMINA DENTRO DE LA VENTANA (2026-07-31, lección de la falseta):
      // con ventanas de clip de 4 y frases de 4-7, la frase se cortaba por el borde y el
      // loop repetía la llamada sin su respuesta. La frase nueva se capa a los compases
      // que quedan de ventana → el reposo/resolución cae dentro; lejos del borde,
      // conserva sus 4-7.
      const restantesVentana = Number(config.barsRestantesEnClip);
      if (Number.isFinite(restantesVentana) && restantesVentana >= 1 && restantesVentana < motifState.phraseLength) {
        motifState.phraseLength = Math.max(1, Math.floor(restantesVentana));
      }
      motifState.barInPhrase = 1;
      esInicioDeFrase = true;
      motifState.phrasesSeen = (motifState.phrasesSeen || 0) + 1;
      motifState.peakTouched = false;   // arco nuevo: aún no se ha tocado el pico de esta frase
      // lastIndex se conserva (continuidad melódica entre frases).
      // lastIndex se conserva (continuidad melódica entre frases).
    }
    const esUltimoCompasDeFrase = motifState.barInPhrase >= motifState.phraseLength;

    // RE-ENUNCIACIÓN DE LA CÉLULA A (flag window.PENTATONIC_HOOK, default true). Al EMPEZAR
    // una frase NUEVA (no la primera) y con la célula ya capturada, ~60% de las veces se
    // vuelve a enunciar el tema en vez de pasear nota a nota → "el tema vuelve". El resto
    // de las frases siguen siendo paseo fresco (variedad). Con el flag false, no se toca.
    const hookActivo = true;
    // PROBABILIDAD DE RE-ENUNCIAR EL HOOK por género/sección (fix repetición blues, flag
    // el solo, siempre). El blues VIVE de improvisar: re-enunciar la célula el
    // ~60% de las frases lo hacía repetitivo. En blues bajamos a ~0.25 y en la SECCIÓN DE SOLO
    // lo desactivamos (el solo no repite el tema, improvisa). Hard rock necesita motivo,
    // pero más variado para no clonar riffs entre secciones.
    let probReEnunciar = Number.isFinite(Number(perfil.hookRepeat)) ? Number(perfil.hookRepeat) : 0.6;
    if (genre === 'blues') {
      probReEnunciar = (esSolo) ? 0 : 0.25;
    }
    if (hookActivo && probReEnunciar > 0 && esInicioDeFrase && motifState.phrasesSeen > 1
        && motifState.themeCell && Array.isArray(motifState.themeCell.degrees)
        && motifState.themeCell.degrees.length
        // Solo re-enunciar si la célula encaja en el compás actual (mismo barDuration):
        // un clip de otra longitud dejaría el compás a medio llenar o desbordado.
        && motifState.themeCell.barDuration === barDuration
        && azarDelCompas() < probReEnunciar) {
      const reenunciada = reEnunciarCelula(motifState.themeCell, escala, perfil, esUltimoCompasDeFrase);
      const tokensRe = reenunciada.degrees.map((degree, index) => `${degree == null ? '·' : degree}:${reenunciada.durations[index]}`);
      const totalRe = reenunciada.durations.reduce((sum, value) => sum + value, 0);
      return { tokens: tokensRe, degrees: reenunciada.degrees, durations: reenunciada.durations, totalDuration: totalRe };
    }

    // DENSIDAD POR TEMPO
    // blues shuffle pedía MÁS adornos (tresillos/16avos) — INVERSO al tempo. Solo aplica a
    // shuffle (blues) para no saturar otros feels. Por encima de ~95 BPM no añade densidad.
    // El solo también densifica un poco (improvisación más activa).
    let densidadTempo = 0;
    if (perfil.feel === 'shuffle') {
      if (bpmActual != null && bpmActual < 95) {
        // 95 BPM → 0 ; 60 BPM → ~0.7 (rampa lineal acotada). Tempo lento = más adornos.
        densidadTempo = Math.min(0.7, (95 - bpmActual) / 50);
      }
      if (esSolo) densidadTempo = Math.min(0.85, densidadTempo + 0.25);
    }

    // CADA CANCIÓN, SUS RITMOS (2026-12-27; en rock duro, metal y raggamuffin siete u ocho compases de cada diez llevaban un ritmo
    // que ya sonaba en otra canción): figura a figura, el dado acaba siempre en las mismas corcheas. Ver ritmos-de-la-cancion.js.
    const ritmoDeLaCancion = barDuration === 16 && perfil.feel !== 'singjay'   // la ráfaga del singjay es su idioma
      ? window.RitmosDeLaCancion?.duracionesDelCompas({ genero: genre, compas: config.absBar, sitio: motifState.barInPhrase - 1, cierra: esUltimoCompasDeFrase }) : null;
    const durations = ritmoDeLaCancion || generarRitmo(perfil.feel, barDuration, desarrollo, densidadTempo);
    const degrees = [];
    let accumulated = 0;
    let indiceActual = Number.isFinite(motifState.lastIndex)
      ? Math.max(0, Math.min(ultimoIndice, motifState.lastIndex))
      : Math.floor(azarDelCompas() * 2);   // arranca grave si es frase nueva
    let penultimoIndice = -1;

    for (let index = 0; index < durations.length; index += 1) {
      const esTiempoFuerte = accumulated % 4 === 0;
      const esFinalCompas = index === durations.length - 1;
      let grado;

      if (esFinalCompas && esUltimoCompasDeFrase) {
        // Cadencia de frase: reposar en la tónica/quinta (call-response cierra aquí).
        const gradoReposo = perfil.gradosReposo.includes('1') ? '1' : perfil.gradosReposo[0];
        const ni = indiceEnOctavaCercana(gradoReposo, escala, indiceActual);
        if (ni >= 0) { penultimoIndice = indiceActual; indiceActual = ni; grado = escala[ni]; }
        else grado = gradoReposo;
      } else if (!esFinalCompas && esTiempoFuerte && azarDelCompas() < 0.22) {
        // Ancla en tiempo fuerte: nota de reposo o blue note expresiva (en la octava cercana).
        const gradoAncla = azarDelCompas() < 0.3 ? perfil.blueNote : pickRandom(perfil.gradosReposo);
        const ni = indiceEnOctavaCercana(gradoAncla, escala, indiceActual);
        if (ni >= 0) { penultimoIndice = indiceActual; indiceActual = ni; grado = escala[ni]; }
        else grado = escala[indiceActual];
      } else {
        // Paseo VARIADO con arco de frase: paso conjunto en la dirección del arco,
        // con floreo y saltos de 3ª/4ª. Anti-oscilación A-B-A (no vuelve a la nota de
        // hace dos pasos). Idéntico al patrón que pulimos en el maqam.
        // ARCO SIN MARTILLEAR EL PICO (07-24, eval:bandmelody topNote 50-60% en soul/funk/rock): antes,
        // en la mitad ascendente el paseo se clavaba en la nota más alta (clamp) y ping-pongueaba con la
        // de debajo = "grita arriba, repetitivo". Ahora, una vez TOCADO el pico, el resto de la frase
        // RESUELVE hacia abajo (arco de verdad: sube una vez, baja).
        const resolverTrasPico = motifState.peakTouched;
        const arcoFase = resolverTrasPico ? -1 : (motifState.barInPhrase <= (motifState.phraseLength / 2) ? 1 : -1);
        // ARCO FUERTE (marcador eval:bandmelody: reversos ~67% = paseo casi aleatorio, "no sabe
        // hacia dónde evolucionar"). Se recorta el FLOREO (paso atrás = el reverso que rompe el
        // arco) y, al llegar al tope del registro, se TOCA EL PICO en vez de rebotar (el rebote
        // metía un reverso duro a mitad de subida). Resultado buscado: sube a un pico y resuelve.
        // Knob: window.MELODY_ARC_STRENGTH (0 = comportamiento previo, floreo 0.18; 1 = arco fuerte,
        // floreo ~0.05). Def 0.8. Verificable: eval:bandmelody → reversos debe bajar.
        const arcStr = Number.isFinite(Number(window.MELODY_ARC_STRENGTH))
          ? Math.max(0, Math.min(1, Number(window.MELODY_ARC_STRENGTH))) : 0.8;
        const corteFloreo = 0.5 + (0.18 - 0.16 * arcStr);   // arcStr=0.8 → floreo hasta 0.552 (~5%)
        const r = azarDelCompas();
        let paso;
        if (r < 0.5) paso = arcoFase;                        // paso conjunto en la dirección del arco
        else if (r < corteFloreo) paso = -arcoFase;          // floreo (recortado por el arco)
        else if (r < corteFloreo + 0.24) paso = arcoFase * 2; // salto de 3ª/4ª EN la dirección
        else paso = arcoFase * 3;                            // salto amplio (más rango = más variedad)
        let siguiente = indiceActual + paso;
        // Tocar el borde (pico/valle) en vez de rebotar: si ya estaba en el borde, el guard de
        // abajo (siguiente===indiceActual) lo hace girar — peak-and-descend = arco limpio.
        const rebota = window.MELODY_ARC_STRENGTH === 0 || arcStr <= 0;
        if (siguiente > ultimoIndice) siguiente = rebota ? ultimoIndice - (1 + Math.floor(azarDelCompas() * 2)) : ultimoIndice;
        if (siguiente < 0) siguiente = rebota ? 1 + Math.floor(azarDelCompas() * 2) : 0;
        siguiente = Math.max(0, Math.min(ultimoIndice, siguiente));
        if (siguiente === indiceActual) {
          siguiente = indiceActual < ultimoIndice ? indiceActual + 1 : Math.max(0, indiceActual - 1);
        }
        if (siguiente === penultimoIndice && penultimoIndice !== indiceActual) {
          siguiente = Math.max(0, Math.min(ultimoIndice, indiceActual + arcoFase * (1 + Math.floor(azarDelCompas() * 2))));
          if (siguiente === indiceActual) siguiente = indiceActual < ultimoIndice ? indiceActual + 1 : Math.max(0, indiceActual - 1);
        }
        penultimoIndice = indiceActual;
        indiceActual = siguiente;
        // Pico tocado → a partir de aquí la frase resuelve hacia abajo (no repica la nota más alta).
        if (indiceActual >= ultimoIndice) motifState.peakTouched = true;
        grado = escala[indiceActual];
      }
      degrees.push(grado);
      accumulated += durations[index];
    }
    // Continuar la línea en el siguiente compás (sin saltos bruscos de registro).
    motifState.lastIndex = indiceActual;

    // GESTO DE RIQUEZA — carrera escalar / arpegio largo (lo que pedía el usuario: "más
    // escalas, arpegios más largos, compases más completos"). De vez en cuando el compás es
    // un BARRIDO amplio — la escala completa de punta a punta, o el arpegio de notas de
    // reposo — en rejilla densa, en vez del paseo por pasos. Resuelve en nota de reposo.
    let gestureApplied = false;
    // En shuffle (blues) el barrido escalar de 16avos es poco idiomático (suena a
    // ejercicio, no a frase): mucho menos frecuente que en funk/rock. PERO en la sección
    // de SOLO el blues SÍ pide carreras y arpegios (improvisación) → subimos el factor.
    const soloGestureBoost = (esSolo && perfil.feel === 'shuffle') ? 2.2 : 1;
    const gestureFeelScale = (perfil.feel === 'shuffle' ? 0.35 : 1) * soloGestureBoost;
    const gestureChance = (0.18 + (desarrollo != null ? desarrollo : 0) * 0.22) * gestureFeelScale;
    if (azarDelCompas() < gestureChance && barDuration >= 6) {
      gestureApplied = true;
      const arcoFase = motifState.barInPhrase <= (motifState.phraseLength / 2) ? 1 : -1;
      const ascending = arcoFase > 0 ? (azarDelCompas() < 0.72) : (azarDelCompas() < 0.28);
      const useArpeggio = azarDelCompas() < 0.45;
      const stepBase = (!useArpeggio && azarDelCompas() < 0.5) ? 1 : 2; // 16avos = carrera rápida
      const gestureDurs = ritmoDeLaCancion ? ritmoDeLaCancion.slice() : [];   // la carrera, también sobre el ritmo de la canción
      let restSteps = ritmoDeLaCancion ? 0 : barDuration;
      while (restSteps > 0) { const d = Math.min(stepBase, restSteps); gestureDurs.push(d); restSteps -= d; }
      const palette = useArpeggio ? perfil.gradosReposo.slice() : escala; // arpegio (1/3/5) o escala
      const startIdx = Math.max(0, Math.min(palette.length - 1, indiceActual % palette.length));
      degrees.length = 0;
      durations.length = 0;
      for (let i = 0; i < gestureDurs.length; i += 1) {
        const offset = ascending ? i : -i;
        const idx = (((startIdx + offset) % palette.length) + palette.length * 16) % palette.length;
        degrees.push(palette[idx]);
        durations.push(gestureDurs[i]);
      }
      const restDeg = esUltimoCompasDeFrase
        ? (perfil.gradosReposo.includes('1') ? '1' : perfil.gradosReposo[0])
        : pickRandom(perfil.gradosReposo);
      const closeIdx = indiceEnOctavaCercana(restDeg, escala, indiceActual);
      degrees[degrees.length - 1] = closeIdx >= 0 ? escala[closeIdx] : restDeg;
      if (closeIdx >= 0) motifState.lastIndex = closeIdx;
    }

    // ADORNO de blue note: en blues/funk, sobre una nota rápida suelta, deslizar a la
    // blue note vecina → "bend" característico. Aislado (no encadena, evita oscilación).
    // (Se omite si el compás es un GESTO: el barrido ya es su propio idioma.)
    if (!gestureApplied && perfil.feel !== 'contratiempo') {
      for (let i = 1; i < degrees.length - 1; i += 1) {
        if (durations[i] === 1 && azarDelCompas() < 0.16) {
          const idxBlue = indiceEnOctavaCercana(perfil.blueNote, escala, escala.indexOf(degrees[i]));
          degrees[i] = idxBlue >= 0 ? escala[idxBlue] : perfil.blueNote;
          i += 1;
        }
      }
    }

    // AIRE call-response (shuffle/blues): el fraseo blues VIVE de los huecos — frase
    // corta y silencio que "contesta". Antes el compás iba siempre lleno (~8-26
    // notas/bar = ametralladora, "ni siquiera son frases de blues") y además agotaba
    // el cap de voces (12) → mudos intermitentes. En compases PARES de la frase (la
    // "respuesta") la 2ª mitad se vacía casi siempre; en el resto caen notas sueltas.
    // Se conservan el arranque del compás y la cadencia. El consumidor
    // (symbolic-composer) salta los degree null avanzando el cursor (silencio real).
    if (perfil.feel === 'shuffle' && !gestureApplied) {
      const mitadCompas = barDuration / 2;
      const esCompasRespuesta = (motifState.barInPhrase % 2) === 0;
      // AIRE POR SECCIÓN
      // 2ª mitad al 75% — demasiado hueco para un SOLO o un clímax (development alto). En esos
      // casos reducimos el vaciado a ~la mitad para que el solo "hable" más; en versos de baja
      // energía se conserva el aire idiomático del blues. factorAire 1 = comportamiento previo.
      const desarrolloAlto = desarrollo != null && desarrollo > 0.6;
      const reducirAire = (esSolo || desarrolloAlto) && true;
      const factorAire = reducirAire ? 0.5 : 1;
      let posicion = 0;
      for (let i = 0; i < degrees.length; i += 1) {
        const esPrimeraNota = i === 0;
        const esCadenciaFinal = i === degrees.length - 1 && esUltimoCompasDeFrase;
        if (!esPrimeraNota && !esCadenciaFinal) {
          const enSegundaMitad = (posicion % barDuration) >= mitadCompas;
          const restChanceBase = (esCompasRespuesta && enSegundaMitad) ? 0.75
            : (enSegundaMitad ? 0.3 : 0.12);
          if (azarDelCompas() < restChanceBase * factorAire) degrees[i] = null;
        }
        posicion += durations[i];
      }
    }

    // TURNAROUND DEL 12-BAR
    // en frases de 4-7 compases, desalineadas del ciclo de 12 → las frases cruzaban el ciclo
    // sin resolver. Aquí, SOLO en el último compás del ciclo (barInCycle == 11) en blues,
    // sobrescribimos los grados con un lick de turnaround idiomático que baja y RESUELVE a la
    // tónica (b7→5→b3→1 plegado a la rejilla rítmica ya generada). Conservador: respeta las
    // duraciones existentes (no toca la estructura) y solo cambia las alturas de UN compás.
    if ((genre === 'blues')
        && barInCycle === 11 && degrees.length >= 2) {
      const turnaround = ['b7', '5', '4', 'b3', '1']; // gesto descendente clásico → tónica
      for (let i = 0; i < degrees.length; i += 1) {
        // Mapear cada nota del compás a un grado del lick (estirado a la longitud real),
        // garantizando que la ÚLTIMA sea la tónica (resolución) y saltando los silencios.
        if (degrees[i] == null) continue;
        const esUltima = i === degrees.length - 1;
        if (esUltima) { degrees[i] = '1'; continue; }
        const idx = Math.min(turnaround.length - 1,
          Math.floor((i / Math.max(1, degrees.length - 1)) * (turnaround.length - 1)));
        const g = turnaround[idx];
        const idxG = indiceEnOctavaCercana(g, escala, motifState.lastIndex);
        degrees[i] = idxG >= 0 ? escala[idxG] : '1'; // si la escala no tiene el grado, tónica
      }
      const idxFinal = indiceEnOctavaCercana('1', escala, motifState.lastIndex);
      if (idxFinal >= 0) motifState.lastIndex = idxFinal;
    }

    // CAPTURA DE LA CÉLULA A: el PRIMER compás de la PRIMERA frase de la canción (paseo
    // recién generado) se guarda como tema recurrente. Se exige una célula "cantábile":
    // sin huecos (degrees no nulos) y de longitud razonable, para que al re-enunciarla
    // suene a frase y no a fragmento. Las frases siguientes la re-enuncian (arriba).
    // No capturar como tema un compás de turnaround (lick de cierre, no célula cantábile).
    const esCompasTurnaround = (genre === 'blues') && barInCycle === 11;
    if (hookActivo && !motifState.themeCell && motifState.phrasesSeen === 1
        && motifState.barInPhrase === 1 && !esCompasTurnaround) {
      const sinHuecos = degrees.every((d) => d != null);
      if (sinHuecos && degrees.length >= 3 && degrees.length <= 16) {
        motifState.themeCell = { degrees: degrees.slice(), durations: durations.slice(), barDuration };
      }
    }

    const tokens = degrees.map((degree, index) => `${degree == null ? '·' : degree}:${durations[index]}`);
    const totalDuration = durations.reduce((sum, value) => sum + value, 0);
    return { tokens, degrees, durations, totalDuration };
  }

  function generatePhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    const length = Math.max(1, Math.min(64, Number(config.length) || 4));
    const rhythmic = generateRhythmicPhrase(genreKey, chordSymbol, { barDuration: length * 2 });
    return rhythmic.degrees.slice(0, length);
  }

  // Conversión a MIDI relativa a la tónica del tema (la melodía pentatónica/blues se
  // toca sobre la misma escala en todo el blues, no se transpone por acorde — ese es
  // el sonido). La cuantización y el registro los aplica symbolic-composer después.
  function toMidi(degree, chordSymbol, keyRootMidi) {
    const root = Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
    const texto = String(degree || '');
    const octavaArriba = /'$/.test(texto) ? 12 : 0;
    const semis = DEGREE_SEMITONES[texto.replace(/'+$/, '')];
    return root + (semis != null ? semis : 0) + octavaArriba;
  }

  // Olvida la célula recurrente al empezar canción nueva (lo llama el reroll por canción).
  function resetSongTheme() {
    motifState.themeCell = null;
    motifState.phrasesSeen = 0;
  }

  window.PentatonicMelodyGenerator = {
    isReady: () => window.PENTATONIC_MELODY_ENABLED !== false,
    generatePhrase,
    generateRhythmicPhrase,
    toMidi,
    resetSongTheme,
    PENTATONIC_PROFILES,
    DEGREE_SEMITONES,
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[PentatonicMelodyGenerator] cargado — blues/funk/reggae pentatónico');
  }
})();

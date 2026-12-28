/**
 * LA SOLISTA CONVERSA CON LA BANDA (2026-11-01, el usuario: «los fraseos muy básicos… la riqueza e idoneidad de las frases,
 * la duración, la comunicación entre instrumentos, el desarrollo»). Medido en thrash y groove: 86-120 frases en 96
 * compases, mediana de 1-2 tiempos, tocando en casi todos los compases: fragmentos sin aire, sobre el riff y sin relación con él.
 *
 * En las caras con riff de canción (riffs-de-metal.js) la solista deja de rellenar y toma la palabra cuando tiene algo que decir:
 *   · el motivo es de la canción (dos compases) y vuelve transformado: otro final, una cuarta arriba, adelantado.
 *   · cada frase de ocho elige su plan: contestar al final, dialogar dos veces, una frase larga o callar. Con el primer
 *     intento (siempre los mismos compases) sonaba a fórmula (usuario, 11-01: «suena mecánico»).
 *   · cada frase tiene arco de dinámica y las notas largas llegan con bend: la mano, no la rejilla.
 *   · el estribillo nace del motivo: el mismo dibujo al doble de largo, y la respuesta acaba más arriba.
 *   · vocabulario de guitarra de metal, uno por canción: canto, pedal (la nota que vuelve entre las del dibujo), trémolo y
 *     galope. Un paseo aleatorio de grados, por bien repartido que esté, sigue sonando a ejercicio. En la respuesta del estribillo entra la segunda guitarra a terceras.
 * El solo y el puente siguen con su escritor de siempre. Vocabulario propio, no transcripción.
 * Cuelga de RiffDeBajoDeCancion.solista (sin global nuevo).
 */
(function () {
  'use strict';

  const PASOS = 16;
  // UNA CUERDA MÁS ABAJO (2026-11-05, el usuario: «la leader sigue sonando siempre muy aguda»). Medido con el suelo en 64:
  // mediana Si4, p10 Sol4, p90 Re#5 — vivía en la prima. La solista de metal canta en la cuerda media y sube solo para
  // la llamada; la respuesta baja aún más (SUELO_DE_LA_RESPUESTA).
  const SUELO_DE_LA_SOLISTA = 56;
  const TECHO_DE_LA_SOLISTA = 69;
  const TECHO_DE_LA_LLAMADA = 76;
  const GRADOS_SI_NO_HAY_ESCALA = [0, 2, 3, 5, 7, 8, 10];
  const SUBIDA_DE_LA_VUELTA = 3;
  const MAYOR_ALEJAMIENTO_DE_LA_TONICA = 7;
  // [paso, duración] sobre dos compases: entra tras el golpe del riff y acaba antes del paso 28, el cierre de la banda.
  const RITMOS_DEL_MOTIVO = [
    [[8, 2], [10, 2], [12, 4], [16, 3], [19, 1], [20, 8]],
    [[8, 4], [12, 2], [14, 2], [16, 8], [24, 4]],
    [[10, 2], [12, 2], [14, 1], [15, 1], [16, 4], [20, 2], [22, 6]],
    [[8, 3], [11, 3], [14, 2], [16, 6], [22, 2], [24, 4]],
  ];
  // CADA CANCIÓN, SU MOTIVO (2026-12-27): cuatro ritmos para todas se reconocían. Ahora se arma con una entrada (medio compás,
  // tras el golpe del riff) y una llegada que se queda: las mismas reglas que los cuatro de arriba, que salen de aquí.
  const ENTRADAS_DEL_MOTIVO = [[[8, 2], [10, 2], [12, 4]], [[8, 4], [12, 2], [14, 2]], [[10, 2], [12, 2], [14, 1], [15, 1]], [[8, 3], [11, 3], [14, 2]], [[8, 2], [10, 4], [14, 2]],
    [[12, 2], [14, 2]], [[8, 6], [14, 2]], [[8, 1], [9, 1], [10, 2], [12, 4]], [[8, 4], [12, 4]], [[10, 3], [13, 3]]];
  const LLEGADAS_DEL_MOTIVO = [[[16, 3], [19, 1], [20, 8]], [[16, 8], [24, 4]], [[16, 4], [20, 2], [22, 6]], [[16, 6], [22, 2], [24, 4]], [[16, 2], [18, 2], [20, 8]], [[16, 4], [20, 8]],
    [[16, 3], [19, 3], [22, 6]], [[16, 12]], [[16, 2], [18, 6], [24, 4]], [[18, 2], [20, 8]]];
  const NOTAS_CON_PRISA = 5;
  function ritmoDelMotivo(aleatorio, conPrisa) {
    const elegir = (lista) => lista[Math.floor(aleatorio() * lista.length) % lista.length];
    if (!window.Semillas) return elegir(RITMOS_DEL_MOTIVO);
    for (let intento = 0; intento < 8; intento += 1) {
      const ritmo = elegir(ENTRADAS_DEL_MOTIVO).concat(elegir(LLEGADAS_DEL_MOTIVO));
      if (ritmo.length >= 4 && (!conPrisa || ritmo.length <= NOTAS_CON_PRISA)) return ritmo;
    }
    return RITMOS_DEL_MOTIVO[conPrisa ? 1 : 0];
  }
  // Planes de una frase de ocho: [compás en que entra, compases que habla, registro]. Vacío = la banda sola: también es
  // decir algo. LLAMADA Y RESPUESTA (2026-11-04, el usuario: «frase aguda, respuesta atronadora»): 'alto' es el motivo
  // una sexta arriba y más fuerte; 'grave' es la solista bajando a doblar el riff al unísono con la rítmica y el bajo,
  // en la cuerda grave (40-51): la banda entera contesta a la frase.
  const PLANES_DE_FRASE = [[[6, 2]], [[2, 2], [6, 2]], [[4, 4]], [], [[3, 1], [6, 2]], [[5, 3]], [[6, 2]], [], [[3, 2, 'alto'], [6, 2, 'grave']], [[4, 2, 'alto'], [6, 2, 'grave']]];
  const PLANES_DEL_PRIMER_VERSO = [[[6, 2]], [], [[5, 3]], [[4, 2, 'alto'], [6, 2, 'grave']]];
  const LLAMADA_ARRIBA = 4;
  const SUELO_DE_LA_RESPUESTA = 40;
  const FUERZA_DE_LA_RESPUESTA = 118;
  // A PARTIR DE AQUÍ LA SOLISTA NO CORRE (11-04, «va todo demasiado rápido, el metal es más denso y pesado que rápido»):
  // por encima de 140 BPM solo canta con los motivos de pocas notas; trémolo, pedal y galope son semicorcheas.
  const BPM_DE_PRISA = 140;

  function azarDeLaCancion(sal = 0) {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const utiles = window.StrudelPatterns;
    return utiles && typeof utiles.mulberry32 === 'function' ? utiles.mulberry32(((cancion + 1) * 2654435761 + sal * 40503) >>> 0) : () => 0.5;
  }

  // Sube hacia el centro de la frase y cae al final, con la irregularidad de una mano.
  function fuerzaEnLaFrase(indice, total, aleatorio) {
    return Math.round(86 + 24 * Math.sin(Math.PI * (indice + 0.5) / total) + (aleatorio() * 10 - 5));
  }

  // Lo que dice en una frase: el motivo tantas veces como quepa, una vuelta más transformado cada vez. Pasos desde el inicio del plan.
  function dichoDelPlan([entra, compases, registro], motivo, vuelta, aleatorio) {
    const dicho = [];
    // La respuesta grave no es el motivo: es el riff del compás, que se resuelve al escribir (hace falta la raíz).
    if (registro === 'grave') {
      for (let compas = 0; compas < compases; compas += 1) dicho.push({ paso: (entra + compas) * PASOS, duracion: PASOS, grado: 0, velocidad: FUERZA_DE_LA_RESPUESTA, bend: false, grave: true });
      return dicho;
    }
    const arriba = registro === 'alto' ? LLAMADA_ARRIBA : 0;
    for (let repeticion = 0; repeticion * 2 < compases; repeticion += 1) {
      const notas = vueltaDelMotivo(motivo, vuelta + repeticion).filter(({ paso }) => paso + repeticion * 32 < compases * PASOS);
      notas.forEach((golpe, indice) => dicho.push({
        ...golpe, grado: golpe.grado + arriba, alto: arriba > 0, paso: entra * PASOS + golpe.paso + repeticion * 32,
        velocidad: fuerzaEnLaFrase(indice, notas.length, aleatorio) + (arriba ? 8 : 0),
        bend: golpe.duracion >= 6 && aleatorio() < (arriba ? 0.8 : 0.6),
      }));
    }
    return dicho;
  }

  // La respuesta: las notas del riff de ese compás (no el pedal muteado), en la cuerda grave y al unísono con la banda.
  function respuestaGrave(raiz, compasAbsoluto, pasoBase) {
    const riffs = window.RiffDeBajoDeCancion;
    if (!riffs || typeof riffs.compas !== 'function' || !Number.isFinite(raiz)) return [];
    let base = Math.round(raiz);
    while (base < SUELO_DE_LA_RESPUESTA) base += 12;
    while (base >= SUELO_DE_LA_RESPUESTA + 12) base -= 12;
    const nota = (pitch, startStep, durationSteps, velocity) => ({ pitch, startStep, durationSteps, velocity });
    let golpes = [];
    try { golpes = riffs.compas('metal', { nota, esLaGuitarra: true }, base, pasoBase, 100, 1, compasAbsoluto, null) || []; } catch (e) { golpes = []; }
    return golpes.filter((golpe) => golpe && golpe.velocity >= 80).map((golpe) => ({ ...golpe, velocity: FUERZA_DE_LA_RESPUESTA }));
  }

  // El estribillo es el motivo al doble de largo; la respuesta acaba más arriba. Calla el último compás para que cierre la banda.
  function dichoDelEstribillo(motivo, vuelta, aleatorio) {
    const altura = vuelta % 3 === 2 ? 2 : 0;
    const dicho = [];
    [0, 1].forEach((respuesta) => {
      const notas = motivo.ritmo.map(([paso, duracion], indice) => ({
        paso: (paso - motivo.ritmo[0][0]) * 2 + respuesta * 48, duracion: duracion * 2,
        grado: motivo.grados[indice] + altura + (respuesta && indice >= motivo.ritmo.length - 2 ? 3 : 0),
      })).filter(({ paso }) => paso < 104);
      notas.forEach((golpe, indice) => {
        const velocidad = fuerzaEnLaFrase(indice, notas.length, aleatorio) + 6;
        dicho.push({ ...golpe, velocidad, bend: golpe.duracion >= 8 && aleatorio() < 0.5 });
        // La segunda guitarra entra en la respuesta, a una tercera de la escala: la idea crece sin cambiar.
        if (respuesta) dicho.push({ ...golpe, grado: golpe.grado + 2, velocidad: velocidad - 12, bend: false });
      });
    });
    return dicho;
  }

  // Un paseo por grados: pasos cortos, un salto de vez en cuando, y a casa en la última nota.
  function paseoDeGrados(notas, aleatorio) {
    let grado = aleatorio() < 0.5 ? 4 : 2;
    const grados = Array.from({ length: notas }, (sinUso, indice) => {
      if (indice === 0) return grado;
      const salto = aleatorio() < 0.2 ? 3 : (aleatorio() < 0.6 ? 1 : 2);
      grado += aleatorio() < (grado > 5 ? 0.75 : 0.4) ? -salto : salto;
      grado = Math.max(0, Math.min(8, grado));
      return grado;
    });
    grados[notas - 1] = 2;
    return grados;
  }

  const VOCABULARIOS_DEL_MOTIVO = {
    canto(aleatorio) {
      const ritmo = ritmoDelMotivo(aleatorio, false);
      return { ritmo, grados: paseoDeGrados(ritmo.length, aleatorio) };
    },
    // La nota pedal vuelve entre las del dibujo, a semicorcheas, y la frase se suelta en una nota larga.
    pedal(aleatorio) {
      const pedal = aleatorio() < 0.5 ? 7 : 4;
      const dibujo = paseoDeGrados(6, aleatorio).map((grado) => grado + 1);
      const ritmo = []; const grados = [];
      dibujo.forEach((grado, indice) => {
        ritmo.push([8 + indice * 3, 1], [9 + indice * 3, 1], [10 + indice * 3, 1]);
        grados.push(pedal, grado, grado);
      });
      ritmo.push([26, 2]); grados.push(2);
      return { ritmo, grados };
    },
    // Cada nota de la línea se repite a semicorcheas: el canto lo lleva la púa.
    tremolo(aleatorio) {
      const dibujo = paseoDeGrados(4, aleatorio);
      const ritmo = []; const grados = [];
      dibujo.forEach((grado, indice) => {
        for (let golpe = 0; golpe < 5; golpe += 1) { ritmo.push([8 + indice * 5 + golpe, 1]); grados.push(grado); }
      });
      return { ritmo, grados };
    },
    // Corchea y dos semicorcheas, la figura del caballo, cambiando de nota en cada galope.
    galope(aleatorio) {
      const dibujo = paseoDeGrados(5, aleatorio);
      const ritmo = []; const grados = [];
      dibujo.forEach((grado, indice) => {
        ritmo.push([8 + indice * 4, 2], [10 + indice * 4, 1], [11 + indice * 4, 1]);
        grados.push(grado, grado, grado);
      });
      return { ritmo, grados };
    },
  };

  function escribirMotivo(aleatorio) {
    const bpm = Number(window.state?.bpm) || 120;
    if (bpm >= BPM_DE_PRISA) {
      // Con prisa, canto con los dos ritmos de menos notas: la frase respira aunque la banda corra.
      const ritmo = ritmoDelMotivo(aleatorio, true);
      return { ritmo, grados: paseoDeGrados(ritmo.length, aleatorio) };
    }
    const nombres = Object.keys(VOCABULARIOS_DEL_MOTIVO);
    return VOCABULARIOS_DEL_MOTIVO[nombres[Math.floor(aleatorio() * nombres.length)]](aleatorio);
  }

  // Cada vuelta transforma la idea: igual, otro final, más arriba y adelantada. Más arriba es una cuarta de la escala, no
  // una octava: el motivo ya llega al techo del atril, así que la octava (hasta ~100 MIDI) la deshacía el pliegue y, si no
  // cabía entera, partía la frase. La cuarta se oye: la frase sube y sigue en la cuerda media que pidió el oído.
  function vueltaDelMotivo(motivo, vuelta) {
    const tipo = vuelta % 4;
    const ultimo = motivo.ritmo.length - 1;
    return motivo.ritmo.map(([paso, duracion], indice) => {
      let grado = motivo.grados[indice];
      if (tipo >= 1 && indice >= ultimo - 1) grado += indice === ultimo ? 2 : 1;
      if (tipo === 2) grado += SUBIDA_DE_LA_VUELTA;
      return { paso: tipo === 3 ? Math.max(6, paso - 2) : paso, duracion, grado };
    });
  }

  function tonicaViva() {
    const estado = window.state || {};
    return (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
  }

  function tonicaEnSuRegistro() {
    let tonica = tonicaViva();
    while (tonica < SUELO_DE_LA_SOLISTA) tonica += 12;
    while (tonica >= SUELO_DE_LA_SOLISTA + 12) tonica -= 12;
    return tonica;
  }

  // La raíz en la octava más cercana a la del acorde anterior, sin alejarse de la tónica más de lo que da una cuarta y
  // media: el mismo grado se mueve poco al cambiar de acorde. Con un corte fijo en la octava, de Mi a Re saltaba diez
  // semitonos, y ese mismo salto volvía a salir del iv al v si cada acorde se colocaba solo frente a la tónica.
  function baseCercana(raiz, referencia, tonica) {
    let base = Math.round(raiz);
    while (base < referencia - 6) base += 12;
    while (base > referencia + 5) base -= 12;
    if (base > tonica + MAYOR_ALEJAMIENTO_DE_LA_TONICA) base -= 12;
    if (base < tonica - MAYOR_ALEJAMIENTO_DE_LA_TONICA) base += 12;
    return base;
  }

  function escalera(base) {
    let grados = null;
    try { grados = window.gradosParaJuzgarAfinacion?.('solista-de-metal'); } catch (e) { grados = null; }
    const tonica = tonicaViva();
    const clases = new Set((Array.isArray(grados) && grados.length >= 5 ? grados : GRADOS_SI_NO_HAY_ESCALA).map((grado) => (((tonica + grado) % 12) + 12) % 12));
    const alturas = [];
    for (let altura = base; alturas.length < 20; altura += 1) if (clases.has(((altura % 12) + 12) % 12)) alturas.push(altura);
    return alturas;
  }

  function seccionDelCompas(compas) {
    try { return String(window.getArrangementContextForStep?.(compas * PASOS)?.section?.name || ''); } catch (e) { return ''; }
  }

  function compasDentroDeLaSeccion(compas) {
    try {
      const dentro = Number(window.getArrangementContextForStep?.(compas * PASOS)?.barInSection);
      return Number.isFinite(dentro) ? dentro : null;
    } catch (e) { return null; }
  }

  function dichoDelVerso(vuelta, motivo) {
    const delPlan = azarDeLaCancion(vuelta + 1);
    const planes = vuelta < 2 ? PLANES_DEL_PRIMER_VERSO : PLANES_DE_FRASE;
    return planes[Math.floor(delPlan() * planes.length)].flatMap((tramo) => dichoDelPlan(tramo, motivo, vuelta, delPlan));
  }

  // ¿Dice algo la solista en este compás del verso? Lo pregunta el bajo. El estribillo no cuenta: ahí tocan juntos. undefined = no aplica.
  function solistaHabla(compasAbsoluto) {
    const seccion = seccionDelCompas(compasAbsoluto);
    if (!/^(verse|verso|groove)/i.test(seccion)) return undefined;
    const enLaCancion = window.RiffDeBajoDeCancion.compasEnLaCancion(compasAbsoluto);
    const enLaFrase = ((enLaCancion % 8) + 8) % 8;
    return dichoDelVerso(Math.floor(enLaCancion / 8), escribirMotivo(azarDeLaCancion())).some(({ paso }) => Math.floor(paso / PASOS) === enLaFrase);
  }

  function solista(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition }) {
    const riffs = window.RiffDeBajoDeCancion;
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    // Basta un compás de solo o puente para ceder el clip: mirando solo el primero, un clip que empezaba en el verso y
    // entraba en el solo dejaba esos compases mudos, porque aquí no se escribe nada para ellos.
    for (let compas = 0; compas < compases; compas += 1) {
      if (/^(solo|bridge|puente)/i.test(seccionDelCompas(compasInicial + compas))) return false;
    }
    const aleatorio = azarDeLaCancion();
    const motivo = escribirMotivo(aleatorio);
    const raizDe = (compas) => {
      const delCompas = Array.isArray(chordRootPerBarForClip) ? Number(chordRootPerBarForClip[compas]) : NaN;
      return Number.isFinite(delCompas) ? delCompas : Number(chordRootForClip);
    };
    const tonica = tonicaEnSuRegistro();
    const basesPorCompas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      basesPorCompas.push(baseCercana(raizDe(compas), compas ? basesPorCompas[compas - 1] : tonica, tonica));
    }
    const notas = [];
    const poner = (paso, duracion, grado, velocidad, bend, alto) => {
      const compas = Math.floor(paso / PASOS);
      if (compas >= compases) return;
      const alturas = escalera(basesPorCompas[compas]);
      let pitch = alturas[Math.max(0, Math.min(alturas.length - 1, grado))];
      // El atril de la solista lo pliega este escritor (la foto de abajo se salta el pase de registro): medido 11-04
      // sin esto, mediana Sol#5 y p90 Do6 — la llamada se iba por encima de la cuerda prima.
      while (pitch > (alto ? TECHO_DE_LA_LLAMADA : TECHO_DE_LA_SOLISTA)) pitch -= 12;
      while (pitch < SUELO_DE_LA_SOLISTA - 9) pitch += 12;
      notas.push({ pitch, startStep: paso, durationSteps: Math.min(duracion, compases * PASOS - paso), velocity: Math.max(60, Math.min(124, velocidad)), ...(bend ? { bendUpCents: 100 } : {}) });
    };
    for (let compas = 0; compas < compases; compas += 1) {
      const enLaCancion = riffs.compasEnLaCancion(compasInicial + compas);
      const enLaFrase = ((enLaCancion % 8) + 8) % 8;
      const vuelta = Math.floor(enLaCancion / 8);
      const seccion = seccionDelCompas(compasInicial + compas);
      // Los clips son más cortos que la frase: cada compás escribe solo lo que le toca de ella, según su sitio en la canción.
      let dicho = [];
      let compasDeLaFrase = enLaFrase;
      if (/^(chorus|drop|peak|final|estribillo)/i.test(seccion)) {
        // El estribillo arranca con su sección, no con el múltiplo de ocho de la canción: en metal el primero entra en el
        // compás 20 y la frase le empezaba a la mitad, con la entrada del motivo perdida.
        const dentro = compasDentroDeLaSeccion(compasInicial + compas);
        if (dentro === null) dicho = dichoDelEstribillo(motivo, vuelta, azarDeLaCancion(vuelta + 1000));
        else {
          compasDeLaFrase = dentro % 8;
          const vueltaDelEstribillo = Math.floor((enLaCancion - dentro) / 8) + Math.floor(dentro / 8);
          dicho = dichoDelEstribillo(motivo, vueltaDelEstribillo, azarDeLaCancion(vueltaDelEstribillo + 1000));
        }
      } else if (/^(verse|verso|groove)/i.test(seccion)) {
        dicho = dichoDelVerso(vuelta, motivo);
      }
      for (const { paso, duracion, grado, velocidad, bend, grave, alto } of dicho) {
        if (Math.floor(paso / PASOS) !== compasDeLaFrase) continue;
        if (grave) notas.push(...respuestaGrave(raizDe(compas), compasInicial + compas, compas * PASOS));
        else poner(compas * PASOS + paso % PASOS, duracion, grado, velocidad, bend, alto);
      }
    }
    midiClip.notes = notas;
    midiClip.length = compases * PASOS;
    // La foto que el final de la cadena restaura (como el riff de banda): la respuesta grave vive en 40-51 y el atril
    // de la solista (55-74) la subiría una octava, que es justo lo que no es una respuesta atronadora.
    midiClip.__notasDelRiffDeBanda = notas.map((golpe) => ({ ...golpe }));
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    if (window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.marcarClipModificado === 'function') window.UtilesDeClipMidi.marcarClipModificado(midiClip);
    if (typeof traceComposition === 'function') traceComposition({ generator: 'SolistaDeMetal', role: 'lead' });
    return true;
  }

  if (window.RiffDeBajoDeCancion) Object.assign(window.RiffDeBajoDeCancion, { solista, solistaHabla });
})();

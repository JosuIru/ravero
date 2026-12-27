/**
 * LOS METALES QUE RESPONDEN AL GANCHO — llamada y respuesta entre secciones (PLAN-DIEZ F6.3, 2026-11-03).
 * ============================================================================
 * Medido con el lector `respuesta-al-gancho` antes de escribir esto: en funk, soul y ska entre el 59 y el 100 % de
 * los golpes de la sección de metales caían ENCIMA de una nota del gancho. La sección tocaba sus figuras de familia
 * (el hit en el 3 y el 10, el stab a contratiempo) sin mirar qué cantaba la voz: dos voces hablando a la vez, y la
 * que tapa es la sección, que va en bloque. En una banda de soul o de funk los metales hacen lo contrario: el gancho
 * canta, deja aire, y la sección CONTESTA en ese aire con un eco de lo que acaba de oír.
 *
 * Aquí, por compás: se busca el hueco más largo que deja el gancho (los pasos en que no suena ninguna de sus notas) y
 * la respuesta se escribe ahí, derivada de la COLA de la frase del gancho —sus últimos ataques antes del hueco: el
 * mismo ritmo relativo y el mismo contorno, posado en notas del acorde del compás—. Cambia por sección:
 *   · VERSO (fuera del pico): corta —las dos últimas notas de la cola, a dos voces—. Un comentario, no una frase.
 *   · ESTRIBILLO (pico): completa —hasta cuatro notas— y armonizada a tres voces en bloque.
 *   · ÚLTIMO ESTRIBILLO (el shout, isSongClimax): variada —una canción la sube de altura (al siguiente grado del acorde
 *     por encima) y otra la desplaza un paso (la respuesta que llega a destiempo, empujando)—.
 * La duración nunca baja de la emisión del metal (la pasa quien llama) y nada se alarga hasta el siguiente ataque del
 * gancho: si no cabe, el golpe se quita. Sin hueco no hay respuesta en ese compás; sin gancho, quien llama toca su
 * figura de siempre.
 *
 * El clip queda sellado como derivado del gancho (`__dobladoDeClip`): si el gancho se regenera, el mantenimiento
 * rehace la respuesta, igual que el tema a dos vientos del jazz.
 *
 * Diagnóstico: window.MetalesQueResponden.stats().
 */
(function () {
  'use strict';

  // Por dónde canta el gancho: funk `lead`, soul `guitar_lead` (el saxo), ska `keys` (la trompeta): la primera de la
  // lista que exista en el arreglo (ver notasDelGancho).
  const PISTAS_DEL_GANCHO = ['lead', 'guitar_lead', 'keys'];
  const GENEROS_QUE_RESPONDEN = /^(funk|funkrock|soul|rnb|ska)$/;
  // EL STAB DEL SKA ES ACOMPAÑAMIENTO, NO RESPUESTA (2026-11-03, medido): respondiendo solo en el hueco, la sección de
  // ska pasaba de 49-57 compases sonando a 11-24 —la trompeta del gancho apenas deja aire— y el ska se quedaba sin su
  // seña, el golpe a contratiempo. En ska, el compás sin hueco vuelve a la figura de siempre; responde donde hay aire.
  const GENEROS_QUE_PUNTUAN_SIN_HUECO = /^(ska)$/;
  const NOTAS_DE_LA_COLA = { verso: 2, estribillo: 4, ultimo: 4 };
  const VOCES_POR_SECCION = { verso: 2, estribillo: 3, ultimo: 3 };
  const REGISTRO_DE_LA_VOZ_DE_ARRIBA = [55, 79];
  const contadores = { clips: 0, compasesRespondidos: 0, compasesSinHueco: 0, golpesQuitados: 0, sinGancho: 0, ganchoPorPista: {} };

  function clase(altura) { return ((Math.round(altura) % 12) + 12) % 12; }

  function respondeEsteGenero(genero) { return GENEROS_QUE_RESPONDEN.test(String(genero || '').toLowerCase()); }

  // El clip del gancho que cubre el compás inicial de este clip, con sus notas en pasos relativos a este clip.
  function notasDelGancho(clip, pasosPorCompas) {
    if (typeof window.getClipsForTrack !== 'function' || !window.midiClips) return null;
    const compasDeEsteClip = Math.round(Number(clip.startBar) || 0);
    // LA VOZ DEL GANCHO ES UNA, NO LA PRIMERA QUE TENGA NOTAS AQUÍ (2026-11-03, medido en soul): probando pista a pista
    // por compás, donde el saxo (`guitar_lead`) descansaba se tomaba `keys` —el órgano que acompaña— y la sección le
    // contestaba al órgano, encima del saxo cuando volvía (soul 59-69 % → 70-90 % encima). El gancho es la primera
    // de la lista que EXISTE en el arreglo; si en estos compases no tiene clip, no hay a quién responder.
    const pista = PISTAS_DEL_GANCHO.find((candidata) => (window.getClipsForTrack(candidata) || []).length > 0);
    if (pista) {
      const clipDelGancho = (window.getClipsForTrack(pista) || []).find((otro) => {
        const inicio = Math.round(Number(otro.startBar) || 0);
        return compasDeEsteClip >= inicio && compasDeEsteClip < inicio + Math.max(1, Math.round(Number(otro.durationBars) || 1));
      });
      const midiDelGancho = clipDelGancho && clipDelGancho.midiClipId != null ? window.midiClips[clipDelGancho.midiClipId] : null;
      if (!midiDelGancho || !Array.isArray(midiDelGancho.notes) || midiDelGancho.notes.length < 2) return null;
      const desfase = (Math.round(Number(clipDelGancho.startBar) || 0) - compasDeEsteClip) * pasosPorCompas;
      const notas = midiDelGancho.notes
        .filter((nota) => nota && Number.isFinite(Number(nota.pitch)))
        .map((nota) => ({ altura: Math.round(Number(nota.pitch)), inicio: Math.round(Number(nota.startStep) || 0) + desfase,
          duracion: Math.max(1, Math.round(Number(nota.durationSteps) || 1)) }))
        .sort((a, b) => a.inicio - b.inicio);
      return { pista, notas, midiDelGancho, idDelClip: String(midiDelGancho.id || clipDelGancho.midiClipId || '') };
    }
    return null;
  }

  // El hueco más largo del compás en que el gancho calla, y hasta dónde llega (el siguiente ataque del gancho, aunque
  // caiga en el compás siguiente: la respuesta puede rematar sobre la barra, nunca sobre la voz).
  function huecoDelCompas(notas, inicioDelCompas, pasosPorCompas) {
    const suena = new Set();
    for (const nota of notas) for (let paso = nota.inicio; paso < nota.inicio + nota.duracion; paso += 1) suena.add(paso);
    let mejor = null;
    let desde = null;
    for (let paso = inicioDelCompas; paso <= inicioDelCompas + pasosPorCompas; paso += 1) {
      const libre = paso < inicioDelCompas + pasosPorCompas && !suena.has(paso);
      if (libre && desde === null) desde = paso;
      if (!libre && desde !== null) {
        if (!mejor || paso - desde > mejor.hasta - mejor.desde) mejor = { desde, hasta: paso };
        desde = null;
      }
    }
    if (!mejor) return null;
    const siguienteAtaque = notas.find((nota) => nota.inicio >= mejor.desde);
    const limite = siguienteAtaque ? siguienteAtaque.inicio : inicioDelCompas + pasosPorCompas + 2;
    return { desde: mejor.desde, hasta: Math.min(limite, inicioDelCompas + pasosPorCompas + 2) };
  }

  // La nota del acorde más cercana a una altura.
  function posarEnElAcorde(altura, clasesDelAcorde) {
    for (let distancia = 0; distancia <= 6; distancia += 1) {
      if (clasesDelAcorde.has(clase(altura - distancia))) return altura - distancia;
      if (clasesDelAcorde.has(clase(altura + distancia))) return altura + distancia;
    }
    return altura;
  }
  function notaDelAcordeDebajo(altura, clasesDelAcorde) {
    for (let distancia = 1; distancia <= 12; distancia += 1) if (clasesDelAcorde.has(clase(altura - distancia))) return altura - distancia;
    return altura - 12;
  }
  function notaDelAcordeEncima(altura, clasesDelAcorde) {
    for (let distancia = 1; distancia <= 12; distancia += 1) if (clasesDelAcorde.has(clase(altura + distancia))) return altura + distancia;
    return altura + 12;
  }

  /**
   * La respuesta de UN compás. Devuelve golpes [{ paso, duracion, alturas }] en pasos del clip, [] si el gancho no deja
   * hueco (la sección calla ese compás), o null si no hay gancho que responder (quien llama decide).
   * @param {Object} gancho     lo que devuelve notasDelGancho
   * @param {Object} opciones   { compas, pasosPorCompas, suelo, clasesDelAcorde (Set), seccion: 'verso'|'estribillo'|'ultimo', variante (0|1) }
   */
  function respuestaDelCompas(gancho, opciones) {
    const { compas, pasosPorCompas, suelo, clasesDelAcorde, seccion, variante } = opciones;
    const inicioDelCompas = compas * pasosPorCompas;
    const hueco = huecoDelCompas(gancho.notas, inicioDelCompas, pasosPorCompas);
    if (!hueco || hueco.hasta - hueco.desde < suelo) { contadores.compasesSinHueco += 1; return []; }
    // La cola de la frase: los últimos ataques del gancho antes del hueco (la llamada que se contesta).
    const cola = gancho.notas.filter((nota) => nota.inicio < hueco.desde).slice(-NOTAS_DE_LA_COLA[seccion]);
    if (!cola.length) { contadores.compasesSinHueco += 1; return []; }
    // Se respira un paso tras la llamada si el hueco da para ello; en el último estribillo, la variante desplazada
    // entra un paso más tarde aún (empuja contra el tiempo).
    const respiro = hueco.hasta - hueco.desde >= 6 ? 1 : 0;
    const desplazamiento = seccion === 'ultimo' && variante === 1 ? 1 : 0;
    const golpes = [];
    let paso = hueco.desde + respiro + desplazamiento;
    for (let indice = 0; indice < cola.length; indice += 1) {
      const separacion = indice + 1 < cola.length ? Math.max(cola[indice + 1].inicio - cola[indice].inicio, suelo) : suelo;
      if (paso + suelo > hueco.hasta) { contadores.golpesQuitados += cola.length - indice; break; }
      const siguientePaso = paso + separacion;
      // El último golpe se sostiene lo que sostenía la nota del gancho, sin salirse del hueco.
      const esElUltimo = indice === cola.length - 1;
      const duracion = Math.max(suelo, Math.min(esElUltimo ? cola[indice].duracion : separacion, hueco.hasta - paso));
      golpes.push({ paso, duracion, alturaDelGancho: cola[indice].altura });
      paso = siguientePaso;
    }
    if (!golpes.length) return [];
    // El contorno del gancho, posado en el acorde y llevado al registro de la sección.
    const alturasDelGancho = golpes.map((golpe) => golpe.alturaDelGancho);
    const media = alturasDelGancho.reduce((suma, altura) => suma + altura, 0) / alturasDelGancho.length;
    let octava = 0;
    while (media + octava > REGISTRO_DE_LA_VOZ_DE_ARRIBA[1] - 4) octava -= 12;
    while (media + octava < REGISTRO_DE_LA_VOZ_DE_ARRIBA[0] + 4) octava += 12;
    const voces = VOCES_POR_SECCION[seccion];
    let anterior = null;
    for (const golpe of golpes) {
      let arriba = posarEnElAcorde(golpe.alturaDelGancho + octava, clasesDelAcorde);
      // EL CONTORNO SOBREVIVE AL ACORDE: si el gancho se movía y posar en el acorde deja la nota repetida, se toma la
      // siguiente nota del acorde en la dirección en que iba el gancho (sube si subía, baja si bajaba).
      if (anterior && arriba === anterior.arriba && golpe.alturaDelGancho !== anterior.delGancho) {
        arriba = golpe.alturaDelGancho > anterior.delGancho ? notaDelAcordeEncima(arriba, clasesDelAcorde) : notaDelAcordeDebajo(arriba, clasesDelAcorde);
      }
      anterior = { arriba, delGancho: golpe.alturaDelGancho };
      // La otra variante del último estribillo canta un grado del acorde más arriba: la misma respuesta, otra altura.
      if (seccion === 'ultimo' && variante === 0) {
        const subida = notaDelAcordeEncima(arriba, clasesDelAcorde);
        if (subida <= REGISTRO_DE_LA_VOZ_DE_ARRIBA[1]) arriba = subida;   // sin techo, se queda: plegarla rompería el contorno
      }
      while (arriba > REGISTRO_DE_LA_VOZ_DE_ARRIBA[1]) arriba -= 12;
      while (arriba < REGISTRO_DE_LA_VOZ_DE_ARRIBA[0]) arriba += 12;
      const alturas = [arriba];
      while (alturas.length < voces) alturas.push(notaDelAcordeDebajo(alturas[alturas.length - 1], clasesDelAcorde));
      golpe.alturas = alturas;
      delete golpe.alturaDelGancho;
    }
    contadores.compasesRespondidos += 1;
    return golpes;
  }

  /**
   * Escribe en `notas` la respuesta del compás, en bloque (homorritmia, la voz de arriba más fuerte). El último golpe
   * remata como la figura de la sección (cae al soltar o, en el shout de las almas, sube). Devuelve true si el compás
   * queda resuelto; false si quien llama debe tocar su figura (sin hueco en un género que puntúa: el ska).
   */
  function escribirElCompas(notas, gancho, opciones) {
    const clasesDelAcorde = opciones.clasesDelAcorde || new Set((opciones.alturasDelAcorde || []).map(clase));
    const golpes = respuestaDelCompas(gancho, { ...opciones, clasesDelAcorde });
    if (!golpes.length && GENEROS_QUE_PUNTUAN_SIN_HUECO.test(String(opciones.genero || '').toLowerCase())) return false;
    golpes.forEach((golpe, indice) => {
      const primeraVoz = notas.length;
      golpe.alturas.forEach((altura, voz) => notas.push(opciones.crearNota(altura, golpe.paso, golpe.duracion, Math.max(28, opciones.velocidadBase - voz * 9))));
      if (indice === golpes.length - 1 && golpe.duracion >= 2) {
        for (let posicion = primeraVoz; posicion < notas.length; posicion += 1) notas[posicion].remate = opciones.remateFinal;
      }
    });
    return true;
  }

  // El gancho al que responde este clip de metales, o null (el género no responde, o el gancho no está escrito aún).
  // Sin gancho escrito todavía —el clip de metales se generó antes que el suyo— la sección toca su figura y queda en
  // espera: el mantenimiento de doblados la rehace en cuanto el gancho tenga clip en estos compases.
  function ganchoDelClip(midiClip, clip, genero, pasosPorCompas) {
    if (!respondeEsteGenero(genero)) return null;
    const gancho = notasDelGancho(clip, pasosPorCompas);
    if (gancho) delete midiClip.__esperaAlGancho;
    else { contadores.sinGancho += 1; midiClip.__esperaAlGancho = true; }
    return gancho;
  }

  function sellarComoDerivado(midiClip, gancho) {
    midiClip.__dobladoDeClip = gancho.idDelClip;
    midiClip.__dobladoDeVersion = Number(gancho.midiDelGancho.modifiedAt) || 0;
    contadores.clips += 1;
    contadores.ganchoPorPista[gancho.pista] = (contadores.ganchoPorPista[gancho.pista] || 0) + 1;
  }

  window.MetalesQueResponden = {
    respondeEsteGenero,
    ganchoDelClip,
    escribirElCompas,
    notasDelGancho,
    respuestaDelCompas,
    sellarComoDerivado,
    // ¿Ya hay gancho al que responder en los compases de este clip? (lo pregunta el mantenimiento para los que esperan)
    hayGanchoPara: (clip) => !!notasDelGancho(clip, window.STEPS || 16),
    stats: () => Object.assign({}, contadores, { ganchoPorPista: { ...contadores.ganchoPorPista } }),
  };
})();

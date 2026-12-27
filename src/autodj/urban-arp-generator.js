/**
 * EL ARP URBANO — campanas de trap, no arpegio de trance
 * ============================================================================
 * EL HUECO, medido con `npm run audita`: en trap y hiphop la pista `arp` la escribía
 * ClipNotes —la ruta genérica— con 90 y 102 notas. Y no es una pista de relleno: el plan de
 * secciones le da el SPOTLIGHT del build en los dos géneros ("build: spotlight: arp"), con
 * el fader a 0,67. O sea, la voz protagonista de esa sección tocaba material prestado.
 *
 * POR QUÉ NO BASTABA CON ABRIR LA PUERTA DEL ARP QUE YA HABÍA: `generarArpTrance` cubre
 * trance, goa, psytrance, synthwave, edm y fusion, y su idioma es el opuesto al que hace
 * falta aquí. El arp de trance es CONTINUO e hipnótico —dieciseisavos que no paran, la
 * cinta transportadora del género—. En el trap, esa misma continuidad es lo que suena a
 * demo de teclado: el arp urbano es una CAMPANA que puntúa y deja aire.
 *
 * QUÉ TOCA, y por qué así:
 *
 *  · UNA FIGURA CORTA QUE VUELVE. Un compás, repetido, con la misma semilla toda la
 *    canción. En el trap el motivo de campanas ES el tema — lo que se tararea al salir. La
 *    variedad la ponen la batería y la voz, no él.
 *
 *  · CON HUECOS. Seis ataques por compás sobre dieciséis posiciones, no dieciséis. El aire
 *    entre notas es la mitad del género; llenarlo es lo que convierte una campana en un
 *    zumbido.
 *
 *  · EL ROLL, UNA VEZ. Cada cuatro compases, tres notas rápidas seguidas en el último
 *    tiempo: la firma del trap (el "triplet roll"). Una vez, no en todos — un adorno que
 *    aparece siempre deja de ser adorno.
 *
 *  · REGISTRO ALTO Y CORTO. De 72 para arriba, duraciones de un paso: campana, no pad. Ahí
 *    arriba no compite con el 808 ni con la voz, que es donde vive todo lo demás.
 *
 *  · SOBRE EL ACORDE DEL COMPÁS, con la 9ª como color. El trap es armónicamente sencillo
 *    pero sus campanas casi siempre llevan la novena: es lo que le da el aire melancólico.
 *
 * Knob: window.ARP_URBANO = false → vuelve a la ruta genérica.
 */
(function () {
  'use strict';

  const GENEROS = /^(trap|drill|hiphop|reggaeton|afrobeats|dancehall)$/;
  const REGISTRO_MIN = 72;
  const REGISTRO_MAX = 93;
  // Seis ataques sobre dieciséis: el aire es la mitad del idioma.
  const POSICIONES = [0, 3, 6, 8, 11, 14];
  // AFROBEATS NO TOCA LA CAMPANA DE TRAP (2026-12-12, lector escritor-comun): con las mismas posiciones, su arp
  // compartía figura con trap en el 28 % de las células. Su campana va sobre la CLAVE (3-3-4-2-…), la célula que
  // sostienen las percusiones del afropop; el 3-3-2 es del trap.
  const POSICIONES_POR_GENERO = { afrobeats: [0, 3, 6, 10, 12, 14] };

  function plegar(altura) {
    let nota = Math.round(altura);
    while (nota > REGISTRO_MAX) nota -= 12;
    while (nota < REGISTRO_MIN) nota += 12;
    return nota;
  }

  function semillaDeLaCancion() {
    const estado = window.state || {};
    // OJO: el contador de canciones es autoComposerSongCounter (con -er). Este generador
    // leía autoComposerSongCount, un campo que NADIE escribe: la semilla salía 0 en todas
    // las canciones y el arp de trap/hiphop elegía siempre la misma cara (2026-09-05).
    return (((Number(estado.autoComposerSongCounter) || 0) * 2654435761)
      ^ ((Number(estado.autoComposerPhraseRoot) || 48) * 40503)) >>> 0;
  }

  /**
   * Clases que la voz principal toca en ese compás. El arp vive arriba y la melodía también;
   * medido en hiphop, la v1 daba 12 choques de semitono `arp × melody`. Y en el peak la
   * melodía ES la protagonista (el plan le da el spotlight): quien acompaña, esquiva.
   */
  function clasesDeLaMelodia(compasAbsoluto) {
    const clases = new Set();
    try {
      const clips = (window.arrangementState && Array.isArray(window.arrangementState.clips))
        ? window.arrangementState.clips : [];
      const pasosPorCompas = Number(window.STEPS) || 16;
      for (const clip of clips) {
        if (!clip || !/^(melody|lead|vocal)/.test(String(clip.trackId || ''))) continue;
        const midi = (window.midiClips || {})[clip.midiClipId];
        if (!midi || !Array.isArray(midi.notes)) continue;
        for (const nota of midi.notes) {
          const compasNota = (Number(clip.startBar) || 0) + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
          if (compasNota === compasAbsoluto) clases.add(((Math.round(Number(nota.pitch)) % 12) + 12) % 12);
        }
      }
    } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'arp urbano: leer la melodía');
    }
    return clases;
  }

  const rozaASemitono = (altura, clases) => {
    if (!clases || !clases.size) return false;
    const clase = ((Math.round(altura) % 12) + 12) % 12;
    return clases.has((clase + 1) % 12) || clases.has((clase + 11) % 12);
  };

  // EL ARP LENTO DE AMBIENT Y CHILLOUT (2026-12-12, lector escritor-comun + mapa de escritores). Su pista `arp` la
  // escribía la ruta genérica (ClipNotes): UNA nota a negras, la misma en los dos géneros (27 % de las células de
  // ambient eran de chillout). Un arpegio de estos géneros abre el acorde despacio y lo deja sonar: el aire es el gesto.
  // Vive en esta puerta (la única del enrutador para arps fuera de trance) para no abrir otra ni otro global.
  //   · ambient: tres notas por compás, largas y solapadas (resuenan), del grave al agudo del acorde abierto.
  //   · chillout: pluck a corcheas con puntillo, más corto, con la 9ª de color: se mece sin correr.
  // Cada canción elige el orden del motivo; dentro de ella, el mismo (vuelve, como en el urbano).
  const ARP_LENTO = {
    ambient: { posiciones: [0, 6, 10], duracion: 10, registro: [60, 84], grados: (t, q) => [0, q, 12, 12 + t, 24], otrasFiguras: [[0, 8], [2, 6, 12], [0, 4, 10]] },
    chillout: { posiciones: [0, 3, 6, 10, 12], duracion: 3, registro: [62, 81], grados: (t, q) => [0, t, q, 12, 14], otrasFiguras: [[0, 3, 8, 11], [0, 6, 10, 12], [2, 5, 8, 12]] },
  };
  // QUE NO SEA UN BUCLE (2026-12-13, juez de caras: BUCLE:arp en ambient nocturno y orquestal y en chillout lounge, «el
  // mismo ritmo en el 74-87 % de sus compases»). El arpegio lento tocaba las mismas posiciones en todos los compases. La
  // frase es de cuatro: la figura de la cara, otra, la de la cara otra vez y una tercera; cada canción empieza la rueda
  // en un sitio distinto. El ritmo respira; las notas siguen saliendo del acorde abierto.
  const RUEDA_DE_FIGURAS = [0, 1, 0, 2];
  function figuraDelCompas(estilo, compasDeLaCancion, semilla) {
    const figuras = [estilo.posiciones, ...estilo.otrasFiguras];
    const turno = RUEDA_DE_FIGURAS[((compasDeLaCancion % RUEDA_DE_FIGURAS.length) + RUEDA_DE_FIGURAS.length) % RUEDA_DE_FIGURAS.length];
    return turno === 0 ? figuras[0] : figuras[1 + ((turno - 1 + semilla) % estilo.otrasFiguras.length)];
  }

  function generarArpLento(midiClip, contexto, estilo) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition, acordeDiatonicoDesde } = contexto;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const semilla = semillaDeLaCancion();
    const saltoDelMotivo = 1 + ((semilla >>> 5) % 4);
    const [suelo, techo] = estilo.registro;
    const alRegistro = (altura) => { let nota = Math.round(altura); while (nota > techo) nota -= 12; while (nota < suelo) nota += 12; return nota; };
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const porCompas = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length)
        ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)]) : NaN;
      const raiz = (Number.isFinite(porCompas) && porCompas >= 24) ? porCompas : Number(chordRootForClip);
      if (!Number.isFinite(raiz) || raiz < 24) continue;
      const calidad = acordeDiatonicoDesde(raiz, null, null) || {};
      const tercera = Number.isFinite(Number(calidad.tercera)) ? Number(calidad.tercera) : 3;
      const quinta = Number.isFinite(Number(calidad.quinta)) ? Number(calidad.quinta) : 7;
      const grados = estilo.grados(tercera, quinta);
      // La raíz del motivo se fija UNA vez por compás en el registro: así el acorde sube abierto y no se pliega a un racimo.
      const raizEnRegistro = alRegistro(raiz);
      figuraDelCompas(estilo, Math.round(Number(clip.startBar) || 0) + compas, semilla).forEach((paso, indice) => {
        const grado = grados[(semilla + indice * saltoDelMotivo) % grados.length];
        let altura = raizEnRegistro + grado;
        while (altura > techo) altura -= 12;
        const velocidad = indice === 0 ? 74 : 60 + ((semilla + indice * 7) % 10);
        notas.push(typeof window.createMidiNote === 'function'
          ? window.createMidiNote(altura, compas * pasosPorCompas + paso, estilo.duracion, velocidad)
          : { pitch: altura, startStep: compas * pasosPorCompas + paso, durationSteps: estilo.duracion, velocity: velocidad, selected: false });
      });
    }
    if (notas.length < 3) return false;
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') traceComposition({ generator: 'ArpLento', role: 'arp' });
    return true;
  }

  function generarArpUrbano(midiClip, contexto) {
    const generoDelArp = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (ARP_LENTO[generoDelArp] && midiClip && contexto && contexto.clip && typeof contexto.acordeDiatonicoDesde === 'function'
        && /^(arp|arpeggiator)/.test(String(contexto.trackLower || ''))) {
      return generarArpLento(midiClip, contexto, ARP_LENTO[generoDelArp]);
    }
    if (window.ARP_URBANO === false) return false;
    const { clip, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
      acordeDiatonicoDesde } = contexto || {};
    if (!midiClip || !clip) return false;
    if (!/^(arp|arpeggiator|bells?)/.test(String(trackLower || ''))) return false;
    if (!GENEROS.test(String((window.state || {}).autoComposerGenre || '').toLowerCase())) return false;
    if (typeof acordeDiatonicoDesde !== 'function') return false;

    const pasosPorCompas = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const semilla = semillaDeLaCancion();
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const posiciones = POSICIONES_POR_GENERO[genero] || POSICIONES;
    // EL MOTIVO RECORRE EL ACORDE (2026-12-12). Antes el grado era `(semilla + indice * 5) % 5`: con cinco grados,
    // indice * 5 no mueve nada y las seis notas caían en el MISMO grado — la «campana con la 9ª» era una nota
    // repetida en todas las canciones de trap, hiphop y drill. Ahora avanza con un salto de 1 a 4 grados (todos
    // primos con 5, así que pasa por todos) que elige la canción: cada canción, su motivo; dentro, siempre el mismo.
    const saltoDelMotivo = 1 + ((semilla >>> 3) % 4);
    const notas = [];
    const mk = (altura, paso, duracion, velocidad) => (typeof window.createMidiNote === 'function'
      ? window.createMidiNote(altura, paso, duracion, velocidad)
      : { pitch: altura, startStep: paso, durationSteps: duracion, velocity: velocidad, selected: false });

    for (let compas = 0; compas < compases; compas += 1) {
      const compasAbsoluto = compasInicial + compas;
      // Misma cautela que costó un 34 % de notas fuera en la moña: el array por compás trae
      // CEROS donde no hay acorde publicado, y `Number.isFinite(0)` es true.
      const RAIZ_MINIMA = 24;
      const porCompas = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length)
        ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)])
        : NaN;
      const raiz = (Number.isFinite(porCompas) && porCompas >= RAIZ_MINIMA) ? porCompas : Number(chordRootForClip);
      if (!Number.isFinite(raiz) || raiz < RAIZ_MINIMA) continue;

      const calidad = acordeDiatonicoDesde(raiz, null, null) || {};
      const tercera = Number.isFinite(Number(calidad.tercera)) ? Number(calidad.tercera) : 3;
      const quinta = Number.isFinite(Number(calidad.quinta)) ? Number(calidad.quinta) : 7;
      // La 9ª (14) es el color de la campana: casi todo el trap melódico la lleva.
      const grados = [0, tercera, quinta, 12, 14];
      const base = compas * pasosPorCompas;

      const clasesMelodia = clasesDeLaMelodia(compasAbsoluto);
      posiciones.forEach((paso, indice) => {
        // LA CAMPANA CEDE LA NOTA, NO EL GOLPE (2026-12-26, juez: el arpegio de trap melódico se quedaba en 4-5 ataques de
        // los 6 de su carta). Donde rozaba a la voz callaba, y el arpegio se rompía justo cuando la voz canta: ahora toma
        // el siguiente grado del acorde que no roce, y solo calla si rozan todos.
        const vuelta = grados.map((_, salto) => plegar(raiz + grados[(semilla + indice * saltoDelMotivo + salto) % grados.length]));
        const altura = vuelta.find((candidata) => !rozaASemitono(candidata, clasesMelodia));
        if (altura === undefined) return;
        const acento = (paso === 0) ? 92 : (paso % 4 === 0 ? 82 : 70);
        notas.push(mk(altura, base + paso, 1, acento));
      });

      // EL ROLL: tres semicorcheas seguidas al final, una vez cada cuatro compases.
      if (compasAbsoluto % 4 === 3) {
        const graveDelRoll = plegar(raiz + grados[(semilla + 2) % grados.length]);
        if (!rozaASemitono(graveDelRoll, clasesMelodia)) for (let golpe = 0; golpe < 3; golpe += 1) {
          notas.push(mk(graveDelRoll, base + (pasosPorCompas - 3) + golpe, 1, 74 + golpe * 6));
        }
      }
    }

    if (notas.length < 4) return false;
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') {
      window.normalizeMidiClipNotePositionsInClip(midiClip);
    }
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') traceComposition({ generator: 'ArpUrbano', role: 'arp' });
    return true;
  }

  window.generarArpUrbano = generarArpUrbano;
})();

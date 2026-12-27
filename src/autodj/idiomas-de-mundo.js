/**
 * IDIOMAS DE MUNDO · el eco del toasting y la heterofonía del ney
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, misma tanda. Cuerpo idéntico.
 *
 * LAS DOS VOCES DE IDIOMA que quedaban sueltas en el monolito, y que no se parecen en
 * nada salvo en eso: cada una imita un gesto humano concreto de su música.
 *
 *  · EL ECO DEL TOASTING (dancehall): el MC remata la frase y el ingeniero le mete el
 *    delay — repeticiones decrecientes que caen en el hueco. Dosificado, porque el eco es
 *    un gesto y no un tic.
 *  · LA HETEROFONÍA oud↔ney (árabe): no es contrapunto. Es UNA melodía que dos
 *    intérpretes tocan a la vez, y el segundo va retrasado, simplifica los melismas
 *    rápidos y pone SUS propios ornamentos donde el primero no puso ninguno.
 *  · EL RIFF DE TUMBI (bhangra, 2026-12-26): una cuerda sola y aguda que insiste en su gancho de un compás.
 */
(function() {
  'use strict';

  const pasosDelCompas = () => window.STEPS || 16;

  // ── ECO DEL TOASTING (2026-08-14, raggamuffin: "cosas típicas de ragga") ──────────
  // En el dancehall el MC remata la frase y el ingeniero le lanza la última sílaba al
  // eco ("echo out") — el gesto vocal del soundsystem. El lead de raggamuffin es el
  // toasting instrumental (hooks cortos que insisten): cuando una frase CIERRA (nota
  // seguida de silencio de 4+ pasos), la última nota gana 2 réplicas dotted
  // decrecientes que caen en el hueco. Dosificado (~60% de los cierres, determinista
  // por clip) — el eco es un gesto, no un tic.
  function aplicarEcoDeToasting(midiClip, contexto) {
    const { clip, trackId, genreForLead } = contexto || {};
    if (String(genreForLead || '') !== 'raggamuffin') return;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 4) return;
    const notas = midiClip.notes
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const semilla = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    const topeClip = Math.max(16, Number(midiClip.length) || 0);
    const ecos = [];
    for (let i = 0; i < notas.length; i += 1) {
      const nota = notas[i];
      const fin = (Number(nota.startStep) || 0) + Math.max(1, Number(nota.durationSteps) || 1);
      const siguiente = notas[i + 1];
      const hueco = (siguiente ? (Number(siguiente.startStep) || 0) : topeClip) - fin;
      if (hueco < 4) continue;   // la frase no cierra aquí
      const azar = ((Math.imul(semilla + i, 2654435761) >>> 0) % 1000) / 1000;
      if (azar > 0.6) continue;  // no todos los cierres se lanzan
      let velEco = Number(nota.velocity) || 90;
      let pasoEco = Number(nota.startStep) || 0;
      for (let eco = 1; eco <= 2; eco += 1) {
        pasoEco += 3;            // dotted: el eco nunca cae en el pulso
        velEco = Math.round(velEco * 0.45);
        if (pasoEco >= topeClip || velEco < 8) break;
        if (siguiente && pasoEco >= (Number(siguiente.startStep) || 0)) break;
        ecos.push(typeof createMidiNote === 'function'
          ? createMidiNote(Number(nota.pitch), pasoEco, 1, velEco)
          : { pitch: Number(nota.pitch), startStep: pasoEco, durationSteps: 1, velocity: velEco, selected: false });
      }
    }
    if (ecos.length) midiClip.notes = midiClip.notes.concat(ecos);
  }

  // ARABIC — HETEROFONÍA oud↔ney (Lote 3, molde de CeltaUnison): la música de takht no
  // es contrapunto — es UNA melodía y cada intérprete la varía a la vez. El ney toca la
  // línea del oud pero como 2º intérprete: RETRASADO un pelo (va "detrás" del oud, nunca
  // delante), SIMPLIFICANDO los melismas rápidos (sostiene el esqueleto mientras el oud
  // florea) y con SUS ornamentos (apoyatura desde abajo — el gesto de soplo del ney)
  // donde el oud no los puso. Determinista por compás+nota. Si el lead aún no generó su
  // clip este ciclo, devuelve false y el ney cae a su ruta de apoyo de siempre.
  function generarHeterofoniaNey(midiClip, contexto) {
    const { clip, traceComposition } = contexto;
    // `pistaDeLead`: la segunda voz de la mezcla dobla la pista de voz de la base (capas-del-alma.js).
    const pistaDeLead = String((contexto && contexto.pistaDeLead) || "lead");
    let leadNotes = null;
    try {
      const leadClips = (typeof window.getClipsForTrack === "function") ? window.getClipsForTrack(pistaDeLead) : [];
      const lc = leadClips.find((c) => Math.round(Number(c.startBar) || 0) === Math.round(Number(clip.startBar) || 0));
      const lmc = lc && ((window.midiClips && lc.midiClipId != null) ? window.midiClips[lc.midiClipId] : (lc.midiClip || lc));
      if (lmc && Array.isArray(lmc.notes) && lmc.notes.length >= 3) leadNotes = lmc.notes;
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
    if (!leadNotes) return false;
    const spbNey = pasosDelCompas();
    const barsNey = Math.min(Math.max(1, Math.round(Number(clip.durationBars) || 1)), 8);
    const seedNey = (Math.round(Number(clip.startBar) || 0) * 2654435761) >>> 0;
    const jitNey = (i) => { let x = (seedNey + (i >>> 0) * 40503 + 0x9e3779b9) >>> 0; x ^= x >>> 15; x = (x * 2246822519) >>> 0; return (x >>> 0) % 100; };
    // Densidad por compás del lead: en pasajes melismáticos el ney NO clava cada nota —
    // sostiene el esqueleto (heterofonía real) y de paso no roba voces al directo.
    const notasPorCompasNey = {};
    leadNotes.forEach((n) => {
      const b = Math.floor((Number(n.startStep) || 0) / spbNey);
      notasPorCompasNey[b] = (notasPorCompasNey[b] || 0) + 1;
    });
    const notasNey = [];
    leadNotes.forEach((n, i) => {
      const startStep = Math.round(Number(n.startStep) || 0);
      let dur = Math.max(1, Math.round(Number(n.durationSteps) || 1));
      // LA SOMBRA HABLA, NO SE ARRASTRA (2026-09-01, oído del usuario en asiandub: "el ney
      // suena lento y arrastrado"). El ney clonaba la duración entera de las notas largas
      // del lead y, con el gate de breathy (×1.22), las colas se solapaban en un legato
      // perpetuo — la voz entera parecía ir a rastras. Tope de medio compás con un paso
      // de aire: sigue siendo el esqueleto sostenido, pero cada nota termina y respira.
      // Knob: NEY_SOMBRA_AGIL (inlineado el 2026-10-16: siempre activo) = false. Tope derivado del compás (no 8 a pelo:
      // la nota de EXACTAMENTE medio compás se escapaba del recorte y es la más común
      // del esqueleto sostenido) — y el gate breathy (×~1.34) aún alarga lo escrito.
      const mitadCompasNey = Math.floor(spbNey / 2);
      if (dur >= mitadCompasNey) dur = mitadCompasNey - 1;
      const compasDenso = (notasPorCompasNey[Math.floor(startStep / spbNey)] || 0) > 8;
      const h = jitNey(i);
      // Simplificación: las notas cortas fuera de pulso se saltan (más en compases densos).
      if (dur <= 1 && (startStep % 4 !== 0) && (compasDenso || h < 55)) return;
      if (compasDenso && dur <= 2 && (startStep % 4 !== 0) && h < 40) return;
      // Registro del ney (banco 62-93 desde 2026-08-23; antes EMPEZABA en 71 y el motor clampaba
      // 62-70 al suelo: la línea se amontonaba en el agudo): octava arriba del oud, plegado a 62..86.
      let pitch = (Number(n.pitch) || 60) + 12;
      while (pitch > 86) pitch -= 12;
      while (pitch < 62) pitch += 12;
      // RETRASO heterofónico (+8..+20ms sobre la agógica heredada del oud).
      const baseShift = Number(n.microShift) || 0;
      const microShift = Number((baseShift + 0.008 + (h % 13) * 0.001).toFixed(4));
      const velNey = Math.max(1, Math.round((Number(n.velocity) || 80) * (0.58 + (h % 15) * 0.006)));
      // Ornamento propio en nota larga (~18%): apoyatura desde ABAJO (el soplo que sube).
      if (dur >= 4 && h >= 60 && h < 78) {
        notasNey.push({ pitch: Math.max(62, pitch - 2), startStep, durationSteps: 1, velocity: Math.max(1, Math.round(velNey * 0.6)), microShift, selected: false });
        notasNey.push({ pitch, startStep: startStep + 1, durationSteps: dur - 1, velocity: velNey, microShift, selected: false });
        return;
      }
      notasNey.push({ pitch, startStep, durationSteps: dur, velocity: velNey, microShift, selected: false });
    });
    if (notasNey.length < 2) return false;
    midiClip.notes = notasNey;
    midiClip.length = barsNey * spbNey;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "NeyHeterophony", role: "wind-heterophony" });
    return true;
  }

  // ── EL RIFF DE TUMBI (2026-12-26, juez de caras: la carta de asiandub bhangra-dub pide «riff agudo de tumbi: notas cortas
  // repetidas, gancho de un compás, 6-12 notas» y la cuerda cantaba la frase larga del género, cinco notas de mediana) ──
  // El tumbi tiene UNA cuerda: la tónica al aire que insiste y dos o tres notas pisadas encima, todo seco. El gancho se dice
  // tres veces y a la cuarta contesta, bajando a casa; al final de cada frase de ocho la respuesta se queda corta y deja sitio
  // al dhol. Cada canción sortea dos ganchos: el de la estrofa y el de la pista llena. [paso, grado de la escala del modo]
  const GANCHOS_DE_TUMBI = [
    [[0, 0], [2, 0], [3, 2], [6, 0], [7, 3], [8, 2], [11, 0], [12, 1], [14, 0]],
    [[0, 4], [3, 3], [4, 4], [6, 2], [8, 3], [10, 2], [11, 0], [14, 0], [15, 0]],
    [[0, 0], [3, 0], [4, 1], [6, 2], [7, 0], [10, 3], [11, 2], [14, 1]],
    [[0, 2], [2, 3], [4, 4], [6, 4], [7, 3], [8, 0], [10, 0], [11, 2], [12, 0], [15, 6]],
  ];
  const RESPUESTAS_DE_TUMBI = [
    [[0, 4], [2, 3], [4, 2], [6, 3], [7, 2], [8, 1], [11, 0], [12, 0]],
    [[0, 0], [3, 2], [6, 3], [7, 4], [8, 3], [10, 2], [12, 1], [14, 0]],
  ];
  const TUMBI_SUELO = 60;   // la tónica entre Do4 y Si4; con la quinta encima cabe en el registro de la cuerda (40-74)

  function escribirRiffDeTumbi(midiClip, contexto) {
    const { clip, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    if (trackLower !== 'lead' || !Number.isFinite(chordRootForClip)) return false;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (!receta || receta.solista !== 'tumbi') return false;
    const semitonos = (typeof window.getLiveScaleDegrees === 'function' && window.getLiveScaleDegrees()?.semis) || [0, 2, 4, 5, 7, 9, 10];
    const pasosPorCompas = pasosDelCompas();
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    let tonica = (Number(state.autoComposerPhraseRoot) || 60) + (Number(state.autoComposerKeyShift) || 0);
    while (tonica < TUMBI_SUELO) tonica += 12;
    while (tonica >= TUMBI_SUELO + 12) tonica -= 12;
    const numeroDeCancion = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
    const ganchoDeEstrofa = numeroDeCancion % GANCHOS_DE_TUMBI.length;
    const ganchoDePista = (ganchoDeEstrofa + 1 + (numeroDeCancion >>> 2) % (GANCHOS_DE_TUMBI.length - 1)) % GANCHOS_DE_TUMBI.length;
    const respuesta = RESPUESTAS_DE_TUMBI[(numeroDeCancion >>> 1) % RESPUESTAS_DE_TUMBI.length];
    const alturaDe = (grado) => tonica + semitonos[grado % semitonos.length] - (grado >= 6 ? 12 : 0);
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const compasDeLaFrase = (compasInicial + compas) % 8;
      const fase = String(window.getAutoComposerPhaseAtBar?.(compasInicial + compas)?.key || '').toLowerCase();
      const ganchoDelCompas = GANCHOS_DE_TUMBI[/peak|drop|final/.test(fase) ? ganchoDePista : ganchoDeEstrofa];
      const figura = compasDeLaFrase % 4 === 3 ? respuesta.filter(([paso]) => compasDeLaFrase !== 7 || paso < 10) : ganchoDelCompas;
      const raizDelCompas = Number(Array.isArray(chordRootPerBarForClip) ? chordRootPerBarForClip[compas] : NaN);
      const raiz = Number.isFinite(raizDelCompas) ? raizDelCompas : chordRootForClip;
      const roza = (altura) => { const intervalo = (((altura - raiz) % 12) + 12) % 12; return intervalo === 1 || intervalo === 11; };
      for (const [paso, grado] of figura) {
        // La cuerda es del modo, no del acorde: solo se aparta al grado vecino cuando muerde la fundamental del compás.
        const altura = roza(alturaDe(grado)) ? alturaDe(grado === 0 ? 1 : grado - 1) : alturaDe(grado);
        const fuerza = (paso % 8 === 0 ? 92 : paso % 4 === 0 ? 84 : 74) + ((compas * 5 + paso * 3) % 5);
        notas.push(createMidiNote(altura, compas * pasosPorCompas + paso, 1, fuerza));
      }
    }
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    midiClip.__figuraQueNoSeRalea = true;   // el gancho del tumbi es su insistencia: raleado a cinco golpes deja de serlo
    midiClip.__melodiaConSuForma = true;    // …ni el contorno emocional lo parte en octavas ni el tema del pico lo pisa (CeltaDeClip.esTonadaIntacta)
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'RiffDeTumbi', role: 'riff' });
    return true;
  }

  window.IdiomasDeMundo = {
    escribirRiffDeTumbi,
    aplicarEcoDeToasting,
    generarHeterofoniaNey,
  };
})();

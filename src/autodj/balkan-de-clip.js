/**
 * BALCÁNICA · ACORDES DEL ACORDEÓN, RESPUESTA DE LOS METALES Y SUS DOS SANEOS
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, tercera familia que sale
 * (ingravidez y flamenco fueron antes). No hay reescritura: el cuerpo es el mismo línea
 * por línea, y la huella de `clip-midi-fingerprint` lo prueba.
 *
 * QUÉ VIVE AQUÍ: el acompañamiento acordal del acordeón, la respuesta de la sección de
 * metales, y los dos saneos que este idioma necesita y ningún otro — el del acordeón
 * (racimos que en modo frigio suenan a barro) y el de la voz monofónica, que existe
 * porque el saneador general conserva acordes a propósito y aquí eso llegaba al
 * clarinete como tres ataques a la vez.
 *
 * LOS AYUDANTES llegan por `window.UtilesDeClipMidi`, el mismo namespace que usa flamenco.
 */
(function() {
  'use strict';

  function generarAcordesBalkan(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB_BALKAN_CHORDS = window.STEPS || 16;
    const clipBarsBalkanChords = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / SPB_BALKAN_CHORDS)
      || 1
    ));
    const genBarsBalkanChords = window.BucleDeClip.compasesAEscribir(clipBarsBalkanChords, chordRootPerBarForClip);
    // La rejilla del aksak (dos ciclos por compás) sale de balkan-idiom (REJILLA_AKSAK): null en 4/4.
    const rejillaAksak = (typeof window.balkanMeter === "function" && typeof window.balkanMeter.rejilla === "function")
      ? window.balkanMeter.rejilla() : null;
    const pulseSteps = rejillaAksak ? rejillaAksak.pulsos : [0, 4, 8, 12];
    const strongSteps = new Set(rejillaAksak ? rejillaAksak.fuertes : [0, 8]);
    // EL OOM-PAH ERA UN OOM-OOM (2026-08-04, oído: "balcánica suena como sonaba el ska").
    // El acordeón tocaba `pulseSteps` ENTEROS — los mismos pasos que la tuba. Medido en el
    // histograma de onsets: 48 golpes de acordeón en el paso 0 y 48 en el 8, exactamente
    // donde la tuba pone sus 20 y 20. Los tres —tuba, acordeón y trompetas— atacando el
    // mismo instante suenan a bloque, no a banda: no había oom-pah, había oom-oom.
    //
    // El oom-pah ES el motor del género: la tuba pisa el tiempo fuerte (oom) y el acordeón
    // RESPONDE en el alterno (pah). Es el mismo error que el skank de ska tocando encima
    // del bajo, con otro instrumento — y se arregla igual, dándole al acompañamiento los
    // pasos que el grave deja libres. `strongSteps` ya marca los de la tuba, así que el
    // acordeón se queda con el complemento: 4/4 → [4,12] · 9/8 → [4,7] · 7/8 → [5].
    // EL PAH VA ENTRE LOS PULSOS, NO EN LOS PULSOS DÉBILES (2026-08-23, "va todo a golpes").
    // El complemento de la tuba dejaba al acordeón UN ataque por compás en 7/8 (el 5) y dos
    // en 9/8 — y la tuba también los tocaba. Resultado medido: el 100 % de las voces atacando
    // en 0/5/9 y silencio entre golpe y golpe. El oom-pah real es a CORCHEA: la tuba en los
    // pulsos del aksak y el acordeón en las corcheas intermedias de la rejilla (7/8:
    // 1,3,6,7 · 9/8: 1,3,5,7 de cada ciclo). En 4/4 (pravo) se mantiene el 2 y 4 clásico.
    // (knob retirado el 2026-10-17: maduro, inlineado).
    const pasosDelAcordeon = (() => {
      if (rejillaAksak) {
        const entrePulsos = rejillaAksak.corcheas.filter((s) => !pulseSteps.includes(s));
        if (entrePulsos.length) return entrePulsos;
      }
      const complemento = pulseSteps.filter((s) => !strongSteps.has(s));
      return complemento.length ? complemento : pulseSteps;   // métrica rara: no dejarlo mudo
    })();
    const minorBalkan = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "minor"));
    const thirdBalkan = minorBalkan ? 3 : 4;
    let balkanChordRoot = Number.isFinite(chordRootForClip) ? chordRootForClip : 52;
    while (balkanChordRoot > 60) balkanChordRoot -= 12;
    while (balkanChordRoot < 48) balkanChordRoot += 12;
    const chordNotes = [];
    const plegarAcordeonBalkan = (pitch) => {
      let nota = Math.round(Number(pitch) || 60);
      while (nota < 55) nota += 12;
      while (nota > 76) nota -= 12;
      return nota;
    };
    const pushBalkanChord = (pitch, startStep, durationSteps, velocity) => {
      const clamped = plegarAcordeonBalkan(pitch);
      const velAcordeon = Math.max(54, Math.min(108, Math.round(Number(velocity) || 64)));
      chordNotes.push(typeof createMidiNote === "function"
        ? createMidiNote(clamped, startStep, durationSteps, velAcordeon)
        : { pitch: clamped, startStep, durationSteps, velocity: velAcordeon, selected: false });
    };
    for (let bar = 0; bar < genBarsBalkanChords; bar += 1) {
      const barOffset = bar * SPB_BALKAN_CHORDS;
      const absBar = window.UtilesDeClipMidi.compasMusicalDelClip(clip) + bar;
      const phraseColor = Math.floor(absBar / 4) % 8;
      const perBarRoot = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[bar])
        : NaN;
      const barChordDelta = (Number.isFinite(perBarRoot) && Number.isFinite(chordRootForClip))
        ? perBarRoot - chordRootForClip
        : 0;
      const root = balkanChordRoot + barChordDelta;
      const skipWeakStep = (phraseColor === 1 || phraseColor === 5) ? pasosDelAcordeon[pasosDelAcordeon.length - 1] : -1;
      // EL ACORDEÓN SE RETIRA EN EL BREAK (2026-12-08, juez: balkan gankino SIN-RESPIRO y PLANA, valle 61 %). El oom-pah
      // daba sus pah en el break igual que en el clímax (12,8 notas por compás en el break contra 11 en el pico): la
      // banda nunca bajaba. En el break el acordeón marca uno de cada dos pah, sin la quinta, y deja el hueco a la
      // melodía; vuelve entero con el build. La fase es la del compás que suena, no la viva (el clip se escribe antes).
      const compasDeLaCancion = Math.max(0, Math.round(Number(clip && clip.startBar) || 0)) + bar;
      const enElBreak = String(window.getAutoComposerPhaseAtBar?.(compasDeLaCancion)?.key || "").toLowerCase() === "break";
      for (const [indiceDelPah, step] of pasosDelAcordeon.entries()) {
        if (!strongSteps.has(step) && step === skipWeakStep) continue;
        if (enElBreak && indiceDelPah % 2 === 1) continue;
        // Con el oom-pah, NINGUN paso del acordeón es "strong" (esos son de la tuba): el
        // pah pasa a ser su propio acento y necesita cuerpo, o el acordeón se queda en un
        // relleno flojo. El primer pah del compás manda; el resto responde.
        const strong = strongSteps.has(step) || step === pasosDelAcordeon[0];
        // DIÁLOGO POR COMPÁS (2026-07-31, extendido desde flamenco): el acordeón deja
        // el hueco donde ataca el lead (clarinete/violín) — los golpes DÉBILES se
        // saltan; los acentos del aksak son sagrados (el cojo no se toca) y solo
        // ceden un punto de velocity.
        const pisaLeadBalkan = window.UtilesDeClipMidi.leadAtacaEnPaso(clip, barOffset + step, SPB_BALKAN_CHORDS);
        // Con el pah a corchea el guard anti-lead se lo comía casi entero (el clarinete
        // también va a corchea): ya no se salta, solo cede velocity (abajo).
        // EL PAH DURA LA CORCHEA ENTERA (2026-08-23, "se cortan sin completar"): 1 paso son
        // 107 ms a 140 BPM — un clic de fuelle. Ahora dura hasta la siguiente posición de la
        // rejilla del aksak (2-3 pasos); puede solapar el oom de la tuba, como en la banda real.
        const siguienteDelAcordeon = (() => {
          const posteriores = pasosDelAcordeon.filter((s) => s > step);
          const siguientePah = posteriores.length ? posteriores[0] : SPB_BALKAN_CHORDS;
          const siguientePulso = pulseSteps.find((s) => s > step);
          return Math.min(siguientePah, Number.isFinite(siguientePulso) ? siguientePulso + 1 : SPB_BALKAN_CHORDS);
        })();
        // En el aksak la corchea es ~1 paso (dos ciclos por compás): el pah dura hasta el
        // siguiente pah o pulso, entre 1 y 2 pasos — una corchea larga, no un clic.
        const dur = rejillaAksak
          ? Math.max(1, Math.min(2, siguienteDelAcordeon - step))
          : (strong ? (phraseColor === 6 ? 1 : 2) : 1);
        let vel = (strong ? 88 : 68) + ((absBar + step + phraseColor) % 4 === 0 ? 5 : -2);
        if (pisaLeadBalkan) vel = Math.round(vel * 0.86);
        // Acordeón rítmico: el "oom" grave ya lo hace la tuba/bajo. Si el acordeón
        // duplica graves con acordes de 4 voces, el banco real se emborrona y aparece
        // el halo "fantasmal". Aquí toca el "pah": voces medias, cortas y presentes.
        // 3ª Y 5ª DIATÓNICAS (2026-07-28): la 5ª iba clavada a 7. En los modos con algún
        // grado de quinta disminuida —y en arabic, cuyo b2 desplaza todo el apilado— eso
        // metía una nota ajena en el acompañamiento mientras la melodía iba bien. Mismo
        // fallo que ya se corrigió en el pad; aquí se quedó sin arreglar y era la mitad de
        // lo que hacía sonar el acordeón balcánico "en otro idioma".
        const acordeBalkan = window.UtilesDeClipMidi.acordeDiatonicoDesde(root, thirdBalkan, 10);
        const acordeonRoot = plegarAcordeonBalkan(root);
        pushBalkanChord(acordeonRoot, barOffset + step, dur, vel);
        pushBalkanChord(acordeonRoot + acordeBalkan.tercera, barOffset + step, dur, Math.round(vel * 0.86));
        if (strong && !enElBreak) {
          pushBalkanChord(acordeonRoot + (acordeBalkan.quinta ?? 7), barOffset + step, Math.min(dur, 2), Math.round(vel * 0.74));
        }
      }
    }
    midiClip.notes = chordNotes;
    midiClip.length = genBarsBalkanChords * SPB_BALKAN_CHORDS;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "BalkanOomPah", role: "rhythm" });
    return true;
  }

  // LA CARA QUE LOS QUIERE CALLADOS (2026-12-27, juez: racenica PLANA). Los metales se escriben antes de la puerta del plan de
  // capas, así que un `planDeCapas` que los apagaba en la copla no los callaba nunca. Solo caras con su propio reparto.
  function laCaraCallaLosMetales(clip) {
    const receta = typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null;
    if (!receta || !receta.planDeCapas || typeof window.sectionLayerPlanSaysRest !== "function") return false;
    const fase = String(window.getAutoComposerPhaseAtBar?.(Math.max(0, Math.round(Number(clip && clip.startBar) || 0)))?.key || "");
    return Boolean(fase) && window.sectionLayerPlanSaysRest(state.autoComposerGenre, fase, "brass");
  }

  function generarRespuestaBrassBalkan(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    if (laCaraCallaLosMetales(clip)) return false;   // la puerta del plan, más abajo, deja el clip vacío
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / SPB)
      || 1
    ));
    const genBars = window.BucleDeClip.compasesAEscribir(clipBars, chordRootPerBarForClip);
    const rejillaAksak = (typeof window.balkanMeter === "function" && typeof window.balkanMeter.rejilla === "function")
      ? window.balkanMeter.rejilla() : null;
    const scaleName = String(state.autoComposerScale || "").toLowerCase();
    const intervals = /arabic|dominant/.test(scaleName) ? [0, 1, 4, 5, 7, 8, 11]
      : (/hungarian|balkan/.test(scaleName) ? [0, 2, 3, 6, 7, 8, 11]
      : (/harmonic/.test(scaleName) ? [0, 2, 3, 5, 7, 8, 11]
      : (/phryg/.test(scaleName) ? [0, 1, 3, 5, 7, 8, 10]
      : [0, 2, 3, 5, 7, 8, 10])));
    const quantize = (pitch, root) => {
      const rootPc = ((Math.round(root) % 12) + 12) % 12;
      const rel = ((Math.round(pitch - rootPc) % 12) + 12) % 12;
      if (intervals.includes(rel)) return pitch;
      let best = pitch;
      let bestDist = Infinity;
      for (let d = -2; d <= 2; d += 1) {
        const cand = pitch + d;
        const candRel = ((Math.round(cand - rootPc) % 12) + 12) % 12;
        if (!intervals.includes(candRel)) continue;
        const dist = Math.abs(d);
        if (dist < bestDist || (dist === bestDist && d < 0)) {
          best = cand;
          bestDist = dist;
        }
      }
      return best;
    };
    const notes = [];
    const push = (pitch, startStep, durationSteps, velocity) => {
      let p = Math.round(Number(pitch) || 60);
      while (p < 58) p += 12;
      while (p > 78) p -= 12;
      notes.push(typeof createMidiNote === "function"
        ? createMidiNote(p, startStep, durationSteps, velocity)
        : { pitch: p, startStep, durationSteps, velocity, selected: false });
    };
    for (let bar = 0; bar < genBars; bar += 1) {
      // Compás MUSICAL (ver nota en la respuesta flamenca): `cell` y `longTurn` cuelgan de
      // aquí, y con el compás local la fanfarria repetía la misma célula cada vuelta.
      const absBar = window.UtilesDeClipMidi.compasMusicalDelClip(clip) + bar;
      const rootRaw = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[bar])
        : NaN;
      const root = Number.isFinite(rootRaw)
        ? rootRaw
        : (Number.isFinite(chordRootForClip) ? chordRootForClip : Number(state.autoComposerPhraseRoot) || 52);
      const modalRoot = Number.isFinite(Number(state.autoComposerPhraseRoot))
        ? Number(state.autoComposerPhraseRoot)
        : root;
      const base = bar * SPB;
      const longTurn = Math.floor(absBar / 16) % 4;
      const cell = (Math.floor(absBar / 2) + longTurn) % 8;
      // En aksak (dos ciclos por compás) la entrada cae en el cojo del 1er ciclo y la respuesta
      // en el del 2º: pregunta y respuesta de ciclo a ciclo. En el 11/8 (un ciclo por compás) no hay
      // 2º ciclo: la entrada va al largo del centro y la respuesta al penúltimo apoyo (el 10).
      const entryBase = rejillaAksak ? rejillaAksak.fuertes[1] : 8;
      const answerBase = rejillaAksak
        ? (rejillaAksak.fuertes[3] ?? rejillaAksak.pulsos[rejillaAksak.pulsos.length - 2]) : 12;
      let entryStep = Math.max(1, Math.min(SPB - 2, entryBase + ([0, 1, 0, -1, 0, 2, -1, 1][cell] || 0)));
      let answerStep = Math.max(entryStep + 1, Math.min(SPB - 1, answerBase + ([0, 0, 1, -1, 2, 0, -1, 1][cell] || 0)));
      // DIÁLOGO POR COMPÁS (2026-07-31, extendido desde flamenco): la respuesta del
      // metal entra en el hueco del compás QUE SUENA — si su paso coincide con un
      // ataque del lead, se corre un paso (como la segunda guitarra flamenca).
      if (window.UtilesDeClipMidi.leadAtacaEnPaso(clip, base + entryStep, SPB)) {
        const alternativa = [entryStep + 1, entryStep - 1]
          .find((s) => s >= 1 && s < SPB - 1 && !window.UtilesDeClipMidi.leadAtacaEnPaso(clip, base + s, SPB));
        if (Number.isFinite(alternativa)) entryStep = alternativa;
      }
      if (window.UtilesDeClipMidi.leadAtacaEnPaso(clip, base + answerStep, SPB)) {
        const alternativa = [answerStep + 1, answerStep - 1]
          .find((s) => s > entryStep && s < SPB && !window.UtilesDeClipMidi.leadAtacaEnPaso(clip, base + s, SPB));
        if (Number.isFinite(alternativa)) answerStep = alternativa;
      }
      // En el 7/8 el paso 4 de cada ciclo es la semicorchea de relleno, no una corchea: la
      // entrada y la respuesta del metal van a la corchea más cercana (la siguiente si empata).
      if (rejillaAksak) {
        const aCorchea = (paso) => rejillaAksak.corcheas.reduce((mejor, corchea) => (
          Math.abs(corchea - paso) < Math.abs(mejor - paso) ? corchea : mejor), rejillaAksak.corcheas[0]);
        if (!rejillaAksak.corcheas.includes(entryStep)) entryStep = aCorchea(entryStep + 0.5);
        if (!rejillaAksak.corcheas.includes(answerStep)) answerStep = Math.max(entryStep + 1, aCorchea(answerStep + 0.5));
      }
      const firstInterval = [7, 8, 11, 7, 5, 8, 10, 7][cell] || 7;
      const secondInterval = [11, 12, 8, 5, 10, 11, 7, 12][cell] || 12;
      // EL METAL RESPIRA (2026-08-18, oido: "en balkan el brass, el clarinete y el acordeon
      // suenan a notas cortas y melodias pobres; su sonido no deberia ser mas constante,
      // notas mas largas?"). Medido antes de tocar nada: la trompeta de balkan daba mediana
      // 0,72 pasos y **0 %** de notas de >=2 pasos — NI UNA. Es staccato absoluto, y en un
      // instrumento de AIRE eso contradice como suena: la trompeta suena mientras se sopla.
      //
      // Eran DOS causas sumadas, y por eso lo medido salia aun mas corto que lo escrito:
      //   1. aqui se escribia `1` paso fijo para la entrada y la respuesta;
      //   2. la articulacion emocional multiplica la duracion por 0,45..1,25 mas abajo
      //      (trigger-one-shot), asi que un `1` escrito llega a la voz como ~0,7.
      // Se corrige donde esta la intencion musical (el compositor), no capando el
      // multiplicador emocional: ese hace su trabajo bien y vale para todos los generos.
      //
      // OJO a lo que NO se alarga: los pulsos del aksak de mas abajo siguen en 1 paso a
      // proposito. Eso es el "pah" del oom-pah, que ES corto — es el armazon ritmico, no
      // la voz. Lo que canta es la entrada y la respuesta, y eso es lo que ahora se tiene.
      const metalRespira = true;
      // 2026-08-23 ("las trompetas se cortan sin completar"): 2 pasos a 140 BPM son 214 ms
      // — la trompeta no llegaba a decir la nota. Entrada 3-4, respuesta 3.
      const dur1 = (cell === 3 || cell === 6) ? (metalRespira ? 4 : 2) : (metalRespira ? 3 : 1);
      push(quantize(root + 12 + firstInterval, modalRoot), base + entryStep, dur1, cell >= 4 ? 69 : 72);
      if (absBar % 2 === 1 || cell === 6) {
        push(quantize(root + 12 + secondInterval, modalRoot), base + answerStep, metalRespira ? 3 : 1, cell >= 4 ? 63 : 66);
      }
      // LA FANFARRIA, CUANDO TOCA (2026-08-03, oído: "balcánica suena feo, no hay
      // melodía reconocible"). Lo de arriba es una RESPUESTA: una nota por compás y
      // media más en los impares — medido, 0,9-1,6 notas por compás. Pero los Balcanes
      // SON los metales: las fanfarrias rumanas y serbias son una pared de trompeta y
      // trombón LLEVANDO el tema, no un adorno que contesta al clarinete. Aquí el metal
      // se convierte en sección en las fases fuertes: añade el remate del oom-PAH en el
      // pulso del aksak y un tresillo de empuje, con la tónica y la quinta (el
      // vocabulario de una fanfarria, no melodía nueva que compita con el lead).
      // En intro/break se queda como estaba: la respuesta escasa, que es lo que hace
      // que la entrada de la sección en el clímax IMPRESIONE.
      const faseBrassBalkan = String(state.autoComposerMacroPhase || "").toLowerCase();
      const faseFuerte = /peak|drop|build|final|chorus/.test(faseBrassBalkan);
      // GROOVE CON ARMAZÓN LIGERO (2026-08-26, cierre del pendiente 08-23: "en groove y
      // loop el metal toca 1 nota/compás" — el AutoDJ vive ahí la mayor parte del tiempo
      // y media canción sin metales no es Balkan). En groove/loop entra la tónica tenida
      // del pulso 0 más UN pah alterno — fanfarria PRESENTE sin gastar el tutti, que
      // sigue reservado a las fases fuertes para que el clímax impresione.
      const faseMedia = /groove|loop|verse/.test(faseBrassBalkan);
      if (faseFuerte || faseMedia) {
        // Pulsos del aksak: donde el tapan marca, el metal remata.
        const pulsosTodos = rejillaAksak ? rejillaAksak.pulsos : [0, 4, 8, 12];
        const pulsos = faseFuerte ? pulsosTodos
          : [0, pulsosTodos[1 + (cell % (pulsosTodos.length - 1))] ?? pulsosTodos[1]];
        for (const pulso of pulsos) {
          if (pulso === entryStep || pulso === answerStep) continue;
          // SIN el guard de "no pisar al clarinete" que sí llevan la entrada y la
          // respuesta: estas notas no son una voz que dialoga, son el ARMAZÓN armónico
          // de la sección (tónica y quinta sobre el pulso del aksak). En una fanfarria
          // el metal y el clarinete suenan A LA VEZ — están en registros y papeles
          // distintos. Con el guard puesto, un lead denso las anulaba casi todas
          // (medido: 7 notas de metal contra 40 de clarinete) y la sección no llegaba
          // a existir, que era justo el problema.
          const grado = (pulso === 0) ? 0 : ((pulso + cell) % 2 === 0 ? 7 : 12);
          // La TONICA del pulso 0 sostiene (es el ancla de la seccion y la nota que la
          // fanfarria deja sonar); los demas pulsos son el "pah" y se quedan cortos.
          // Pulsos del armazón: 2 pasos (una corchea), no 1 — el remate del oom-PAH es corto
          // pero un metal necesita la corchea entera para sonar a metal y no a clic.
          const durPulso = pulso === 0 ? 3 : 2;
          push(quantize(root + 12 + grado, modalRoot), base + pulso, durPulso, pulso === 0 ? 74 : 66);
        }
      }
    }
    midiClip.notes = notes;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "BalkanBrassResponse", role: "brass-response" });
    return true;
  }

  function sanearAcordeonBalkanFinal(clip) {
    if (!clip || String(window.state?.autoComposerGenre || "").toLowerCase() !== "balkan") return;
    if (String(clip.trackId || "").toLowerCase() !== "chords") return;
    const midiClip = clip.midiClipId && typeof window.getMidiClip === "function"
      ? window.getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const startBar = window.UtilesDeClipMidi.compasMusicalDelClip(clip);
    for (const nota of midiClip.notes) {
      let pitch = Math.round(Number(nota.pitch) || 60);
      while (pitch < 55) pitch += 12;
      while (pitch > 76) pitch -= 12;
      nota.pitch = pitch;
      const step = Math.round(Number(nota.startStep) || 0);
      const local = ((step % (window.STEPS || 16)) + (window.STEPS || 16)) % (window.STEPS || 16);
      // Acento según el compás VIVO, no 0/8 vs 4/12 (en 9/8 el acordeón tocaba 4 y 7 y su
      // única nota fuerte recibía −2: relieve contra el compás). El primer pah de cada ciclo
      // (paso 1 del medio compás en aksak) manda; el resto, plano — la tuba ya pone los fuertes.
      const rejillaDelAksak = typeof window.balkanMeter === "function" && typeof window.balkanMeter.rejilla === "function"
        ? window.balkanMeter.rejilla() : null;
      // El primer pah de cada ciclo: 1 y 9 en 7/8 y 9/8 (dos ciclos por compás); 1 en 11/8 (uno).
      const primerosPah = rejillaDelAksak
        ? rejillaDelAksak.inicios.map((inicio) => inicio + 1)
        : [];
      const acento = rejillaDelAksak
        ? (primerosPah.includes(local) ? 3 : 0)
        : (local === 0 || local === 8 ? 4 : (local === 4 || local === 12 ? -2 : 0));
      const vida = (((startBar + 3) * 17 + (step + 5) * 11 + pitch) % 7) - 3;
      nota.velocity = Math.max(56, Math.min(112, Math.round((Number(nota.velocity) || 72) + acento + vida)));
      nota.durationSteps = Math.max(1, Math.min(2, Math.round(Number(nota.durationSteps) || 1)));
    }
    midiClip.modifiedAt = Date.now();
  }


  // LA VOZ PISA LAS CORCHEAS DEL AKSAK (2026-12-25, gankino). El idioma la cuantiza al escribirla, pero después el tema
  // escrito de la canción, sus cadencias y las notas de paso cuentan en rejilla de 4/4 (0, 4, 8, 12): en el 11/8 el paso 8
  // no es ninguna corchea, es la media que queda entre la quinta y la sexta, y la frase tropezaba ahí (medido en el pico:
  // 14-22 % de las notas de gankino y 11-23 % de las de kopanica). El ataque que cae en un relleno va a la corchea vecina
  // que esté libre; si las dos suenan ya, es una nota de una carrera y se queda. Los adornos viajan con su nota.
  function pisarLasCorcheasDelAksak(notas) {
    const corcheas = window.balkanMeter?.rejilla?.()?.corcheas;
    if (!Array.isArray(corcheas) || !(Number(window.STEPS) > 0)) return;
    const pasosPorCompas = Number(window.STEPS);
    const pasoDe = (nota) => Math.round(Number(nota?.startStep) || 0);
    const esCorchea = (paso) => corcheas.includes(((paso % pasosPorCompas) + pasosPorCompas) % pasosPorCompas);
    const ocupados = new Set(notas.map(pasoDe));
    for (const paso of [...ocupados].sort((a, b) => a - b)) {
      if (esCorchea(paso)) continue;
      const finDelCompas = (Math.floor(paso / pasosPorCompas) + 1) * pasosPorCompas;
      const destino = [paso + 1, paso - 1].find((vecino) => esCorchea(vecino) && !ocupados.has(vecino) && vecino < finDelCompas);
      if (destino === undefined) continue;
      for (const nota of notas) {
        const inicio = pasoDe(nota);
        const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
        if (inicio === paso) {
          nota.startStep = destino;
          nota.durationSteps = Math.max(1, duracion + paso - destino);   // acaba donde acababa
        } else if (inicio < destino && inicio + duracion === paso) {
          nota.durationSteps = Math.max(1, destino - inicio);            // la ligada llega hasta su nota siguiente
        }
      }
      ocupados.delete(paso);
      ocupados.add(destino);
    }
  }

  // Una voz balcánica solista no puede convertirse en un acorde por accidente.
  // SymbolicComposer puede devolver varias notas con el mismo startStep; el saneador
  // monofónico general las deja intactas porque necesita conservar acordes en otras pistas.
  // En Balkan eso llegaba al clarinete/trompeta como 2-3 ataques simultáneos y sonaba a
  // músico perdido. Se conservan las notas con microShift: son gracias/portamentos
  // intencionados del idioma balcánico, no duplicados del compositor.
  function sanearVozBalkanMonofonica(clip) {
    if (!clip || String(window.state?.autoComposerGenre || '').toLowerCase() !== 'balkan') return;
    const trackId = String(clip.trackId || '').toLowerCase();
    if (!/^(lead|brass)$/.test(trackId)) return;
    const midiClip = clip.midiClipId && typeof window.getMidiClip === 'function'
      ? window.getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;

    const groups = new Map();
    for (const note of midiClip.notes) {
      const step = Math.round(Number(note?.startStep) || 0);
      if (!groups.has(step)) groups.set(step, []);
      groups.get(step).push(note);
    }
    const salida = [];
    for (const notesAtStep of groups.values()) {
      const intencionadas = notesAtStep.filter((note) => Number.isFinite(Number(note?.microShift)));
      const normales = notesAtStep.filter((note) => !Number.isFinite(Number(note?.microShift)));
      if (normales.length > 1) {
        normales.sort((a, b) => {
          const scoreA = (Number(a.velocity) || 0) + (Number(a.durationSteps) || 0) * 4;
          const scoreB = (Number(b.velocity) || 0) + (Number(b.durationSteps) || 0) * 4;
          return scoreB - scoreA;
        });
      }
      salida.push(...intencionadas, ...(normales.length ? [normales[0]] : []));
    }
    midiClip.notes = salida.sort((a, b) => {
      const stepDiff = (Number(a.startStep) || 0) - (Number(b.startStep) || 0);
      return stepDiff || (Number(a.microShift) || 0) - (Number(b.microShift) || 0);
    });
    const ordenadas = midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    for (let i = 0; i < ordenadas.length - 1; i += 1) {
      const current = ordenadas[i];
      const next = ordenadas[i + 1];
      if (Number.isFinite(Number(current.microShift)) || Number.isFinite(Number(next.microShift))) continue;
      const start = Math.round(Number(current.startStep) || 0);
      const nextStart = Math.round(Number(next.startStep) || 0);
      const duration = Math.max(1, Math.round(Number(current.durationSteps) || 1));
      if (start + duration > nextStart) current.durationSteps = Math.max(1, nextStart - start);
    }
    midiClip.modifiedAt = Date.now();
  }

  // El saneo final de la voz: primero el compás, luego una sola altura por ataque.
  function sanearLaVozFinal(clip) {
    if (/^(lead|brass)$/.test(String(clip?.trackId || '').toLowerCase()) && typeof window.getMidiClip === 'function') {
      const midiClip = clip.midiClipId ? window.getMidiClip(clip.midiClipId) : null;
      if (Array.isArray(midiClip?.notes)) pisarLasCorcheasDelAksak(midiClip.notes);
    }
    sanearVozBalkanMonofonica(clip);
  }

  window.BalkanDeClip = {
    generarAcordes: generarAcordesBalkan,
    generarRespuestaBrass: generarRespuestaBrassBalkan,
    sanearAcordeonFinal: sanearAcordeonBalkanFinal,
    sanearVozMonofonica: sanearLaVozFinal,
  };
})();

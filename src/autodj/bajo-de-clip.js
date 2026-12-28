/**
 * EL BAJO · QUIÉN LLEVA EL GRAVE Y CÓMO LO TOCA
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14 (novena familia). Cuerpo
 * idéntico línea por línea, probado con `clip-midi-fingerprint`.
 *
 * ERA EL BLOQUE MÁS LIMPIO DE TODO EL MONOLITO: cero dependencias del scope de la IIFE,
 * ni una sola. Se explica solo — el bajo decide su línea mirando la progresión y el
 * género, y no le pide nada a nadie.
 *
 * QUÉ CONTESTA, en orden: quién lleva el grave (si el género delega en el sintético y si
 * existe de verdad la pista que lo recibiría), cómo se reparten las capas cuando hay tres
 * bajos a la vez —la jerarquía de dnb, que nació de una pared de graves medida—, y cómo
 * se toca: la línea general, el riff de banda, el bajo de ngram bachiano y la firma de
 * órbita.
 */
(function() {
  'use strict';

  // VIDA DE LA NOTA, SEMBRADA (2026-11-03, PLAN-DIEZ F5.2): la mano en la velocidad y el golpe que se suelta salen
  // de (pista, compás de la canción, paso), no del orden de las llamadas: la misma nota tiene la misma vida aunque
  // otra pista se escriba antes. Knob: AZAR_SEMBRADO = false → Math.random.
  const vidaDeLaNota = (...partes) => (window.Semillas ? window.Semillas.tiradaPorClave('bajo-de-clip', ...partes) : Math.random());

  function generarBajoBachNgram(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition } = contexto;
    const stepsPorCompasBach = window.STEPS || 16;
    const compasesBach = Math.min(Math.max(1, Math.round(Number(clip.durationBars) || 1)), 8);
    const notasBach = [];
    for (let b = 0; b < compasesBach; b += 1) {
      const raizCompas = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[b])))
        ? Number(chordRootPerBarForClip[b]) : chordRootForClip;
      const fraseBar = window.BassNgramSampler.generateBassForClip(
        String(state.autoComposerGenre || "").toLowerCase(),
        state.autoComposerBandChordSymbol || "I",
        raizCompas,
        sectionForClip,
      );
      if (Array.isArray(fraseBar)) {
        for (const n of fraseBar) notasBach.push({ ...n, startStep: (Number(n.startStep) || 0) + b * stepsPorCompasBach });
      }
    }
    if (notasBach.length >= 4) {
      // SNAP A ESCALA del bajo n-gram (afinación 07-20, sonda eval:tuning): el modelo
      // aprendido (contrapunto tipo Bach) emite notas cromáticas de paso que no encajan
      // en la escala del género lento (chillout/ambient mixolidio/menor) → choques de b9
      // (medido chillout 6.7%). Cuantizar a la escala vigente conserva raíces y contorno,
      // corrige solo las de paso fuera de escala.
      if (typeof window.quantizeToGenreScale === "function") {
        const tonicaBach = (Number(state.autoComposerPhraseRoot) || 36) + (Number(state.autoComposerKeyShift) || 0);
        let intervalosBach = null;
        try {
          const perfilBach = (typeof window.getAutoComposerGenreProfile === "function") ? window.getAutoComposerGenreProfile() : null;
          intervalosBach = (typeof window.getAutoComposerScaleIntervals === "function") ? window.getAutoComposerScaleIntervals(perfilBach) : null;
        } catch (e) { intervalosBach = null; }
        if (Array.isArray(intervalosBach) && intervalosBach.length) {
          for (const n of notasBach) {
            if (n && Number.isFinite(n.pitch)) n.pitch = window.quantizeToGenreScale(Math.round(n.pitch), tonicaBach, intervalosBach);
          }
        }
      }
      midiClip.notes = notasBach;
      midiClip.length = compasesBach * stepsPorCompasBach;
      // CITA CRUZADA DEL TEMA (F3, song-theme.js): en el peak el bajo enuncia
      // el tema de la canción una vez — solo pilotos vía SONG_THEME_ENGINE.
      if (typeof window.applySongThemeBassQuote === "function") {
        window.applySongThemeBassQuote(midiClip, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          durationBars: compasesBach,
          chordRootPerBar: chordRootPerBarForClip,
        });
      }
      if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "BassNgramBach", role: "bass" });
      return true;
    }
    return false;
  }

  // JERARQUÍA DE CAPAS DE BAJO (07-12, auditoría post-fix reese): en la familia
  // dnb el blueprint lleva TRES pistas de bajo (bass fundación + bass_synth +
  // reese) y, curado el fm-piano, las tres tocaban línea COMPLETA a toda
  // velocidad — medido: dubstep bass −11.2 / reese −12 / bass_synth −13.9, las
  // tres 6-7 dB SOBRE la batería = pared de graves. Falta jerarquía: la
  // FUNDACIÓN manda (wobble/sub protagonista), reese pasa a capa MEDIA móvil
  // (+1 octava — deja el sótano libre — y más lejos) y bass_synth queda de SUB
  // de anclas (solo cabezas de medio compás, largas y suaves). Acotado a la
  // familia dnb: en techno/hardtechno/acid bass_synth ES la capa principal y no
  // se toca.
  function aplicarJerarquiaBajoSecundario(midiClip, trackLower) {
    if (!Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const generoJerarquia = String(state.autoComposerGenre || "").toLowerCase();
    if (!/(drumandbass|dubstep|breakbeat|jungle)/.test(generoJerarquia)) return;
    if (trackLower === "reese") {
      // DUBSTEP: EL REESE RESPIRA (oído 2026-09-02, "el reese tapa todo constantemente, lo
      // convierte en monótono"). Debajo ya hay un sub que sostiene el compás ENTERO (rama de
      // abajo); si el reese también pedalea compases enteros una octava arriba, son dos
      // pedales apilados sin un hueco. Aquí el reese es el WUB, no el suelo: notas de 6
      // pasos como mucho, en los compases impares de la frase solo el golpe del 3
      // (half-time puro), y un punto menos de velocity. dnb/breakbeat/jungle intactos.
      const reeseRespira = generoJerarquia === "dubstep" && true;
      const SPB_REESE = window.STEPS || 16;
      const conHueco = [];
      for (const nota of midiClip.notes) {
        nota.pitch = Math.min(62, (Number(nota.pitch) || 36) + 12);
        nota.velocity = Math.max(1, Math.round((Number(nota.velocity) || 90) * (reeseRespira ? 0.62 : 0.72)));
        if (reeseRespira && nota.__delWub !== true) {   // la frase del wub ya trae sus huecos (frase-del-wub.js)
          const paso = Number(nota.startStep) || 0;
          const compasDeNota = Math.floor(paso / SPB_REESE);
          const pasoEnCompas = paso - compasDeNota * SPB_REESE;
          if (compasDeNota % 2 === 1 && pasoEnCompas !== 8) continue;   // compás impar: solo el 3
          nota.durationSteps = Math.min(Number(nota.durationSteps) || 4, 6);
        }
        conHueco.push(nota);
      }
      if (reeseRespira && conHueco.length) midiClip.notes = conHueco;
    } else if (trackLower === "bass_synth") {
      // v2 (07-12, sonda de notas): el raleo por medio-compás era INOFENSIVO — el
      // idioma reese YA escribe en múltiplos de 8, así que bass_synth quedaba como
      // CLON nota-a-nota de la fundación con el mismo preset (+6 dB de pared).
      // Papel real: SUB-DRONE — UNA nota por compás (la cabeza), compás entero,
      // una octava ABAJO (plegada a ≥24) y suave: el sub profundo bajo el wobble.
      const SPB_JERARQUIA = window.STEPS || 16;
      const compasesVistos = new Set();
      const subDrone = [];
      for (const nota of midiClip.notes) {
        const paso = Number(nota.startStep) || 0;
        const compasDeNota = Math.floor(paso / SPB_JERARQUIA);
        if (compasesVistos.has(compasDeNota)) continue;
        compasesVistos.add(compasDeNota);
        let pitchSub = (Number(nota.pitch) || 36) - 12;
        while (pitchSub < 24) pitchSub += 12;
        nota.pitch = pitchSub;
        nota.startStep = compasDeNota * SPB_JERARQUIA; // siempre la cabeza del compás
        nota.durationSteps = SPB_JERARQUIA;            // sostiene el compás entero
        nota.velocity = Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.55));
        subDrone.push(nota);
      }
      if (subDrone.length) midiClip.notes = subDrone;
    }
  }

  /**
   * ¿Este género quiere el bajo SINTÉTICO en vez del de la pista `bass`?
   *
   * Nueve géneros (hardtechno, industrial, gabber, hardcore, acid, drumandbass, dubstep,
   * dark, trance) asignan instrumento a `bass_synth` en el mapa —infernalbass, reese,
   * acid…— y NO asignan nada a `bass`. La intención es clara: en esa música el grave lo
   * lleva el sintético. Pero la pista `bass` se sembraba igual con la MISMA línea, así que
   * sonaban las dos.
   *
   * Y no "parecidas": IDÉNTICAS. Medido en un snapshot de hardtechno, nota por nota:
   *     bass        45@1 45@2 33@3 45@5 45@6 45@9 45@10 45@11
   *     bass_synth  45@1 45@2 33@3 45@5 45@6 45@9 45@10 45@11
   * Dos señales iguales sumadas son +6 dB en la banda con menos margen de la mezcla. El
   * usuario lo oyó como "al entrar el bass se distorsiona todo", en hard techno e
   * industrial, y su telemetría lo enseñaba: trigger bass 547 y bass_synth 547, con 1094
   * notas realmente disparadas.
   *
   */
  function elGraveLoLlevaElSintetico(trackLower) {
    if (String(trackLower || '').toLowerCase() !== 'bass') return false;
    const mapa = window.GENRE_TRACK_INSTRUMENTS || null;
    const genero = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
    const porGenero = mapa && mapa[genero];
    if (!porGenero) return false;
    const tieneSintetico = typeof porGenero.bass_synth === 'string' && porGenero.bass_synth;
    const tieneBass = typeof porGenero.bass === 'string' && porGenero.bass;
    if (!tieneSintetico || tieneBass) return false;
    // …Y EL DESTINATARIO TIENE QUE EXISTIR (2026-08-03). El mapa dice a QUIÉN se delega el
    // grave, pero quien crea las pistas es el blueprint, y son dos tablas distintas. En
    // trance/goa/psytrance/dark el mapa delegaba a `bass_synth` y el blueprint no creaba esa
    // pista: se vaciaba el clip de `bass` y no había nadie al otro lado. Medido con espía
    // sobre triggerBass: 400 pasos con clip de bajo activo, los 400 con MIDI vacío, CERO
    // disparos en toda la canción — cuatro géneros de repertorio sonando sin grave.
    // Delegar a nadie es peor que no delegar: si el receptor no está, se queda el bajo.
    return existeLaPistaQueRecibeElGrave(genero);
  }

  /**
   * ¿Crea el blueprint del género la pista `bass_synth` que va a recibir el grave delegado?
   *
   * Conservador por diseño: si no se puede consultar el blueprint (arneses headless, orden de
   * carga), devuelve true y se mantiene el comportamiento anterior. Así este guardia solo
   * puede RESCATAR géneros mudos, nunca resucitar el bajo doblado que costó +6 dB de grave.
   */
  function existeLaPistaQueRecibeElGrave(genero) {
    const leerBlueprints = window.getAutoDjComposerTrackBlueprints;
    if (typeof leerBlueprints !== 'function') return true;
    let pistasDelBlueprint;
    try {
      pistasDelBlueprint = leerBlueprints(genero);
    } catch (_error) {
      return true;
    }
    if (!Array.isArray(pistasDelBlueprint) || !pistasDelBlueprint.length) return true;
    const blueprintLaDeclara = pistasDelBlueprint.some((pista) => String(pista && pista.id || '').toLowerCase() === 'bass_synth');
    if (!blueprintLaDeclara) return false;
    // …Y EL ARREGLO REAL LA TIENE (2026-08-14, maratón: palimpsesto ALTA rol-sin-notas).
    // El blueprint de palimpsesto declara bass_synth ("Peso") pero el arreglo real nunca
    // la materializó — la guardia miraba el PAPEL y el bajo se vaciaba confiando en un
    // receptor fantasma: canción entera sin grave. Preguntar a la realidad: si la pista
    // no tiene clips en el arreglo, el bajo NO se delega (mejor bajo normal que silencio;
    // si bass_synth aparece después, el siguiente refresh delega y el clip de bass se
    // vacía — ventana de doblado de un ciclo, frente a una canción muda).
    try {
      if (typeof window.getClipsForTrack === 'function') {
        const clipsReceptor = window.getClipsForTrack('bass_synth');
        if (!Array.isArray(clipsReceptor) || !clipsReceptor.length) return false;
      }
    } catch (_e) { window.RedDeFallos?.avisar(_e, "sin consulta posible: se respeta el blueprint, como antes"); }
    return true;
  }
  // Expuesta porque track-step-trigger NECESITA saberlo (bajo mudo, 07-29): allí, un clip
  // managed vacío corta la ejecución por "silencio compuesto" ANTES de llegar a la ruta de
  // patrón — que es justo la que esta función da por supuesta al vaciar el clip. Sin este
  // puente, las dos decisiones son correctas por separado y juntas dejan el grave MUDO.
  window.elGraveLoLlevaElSintetico = elGraveLoLlevaElSintetico;

  // EL BAJO DE ÓRBITA CUENTA LA FORMA (2026-10-15, «nuestra apuesta personal… están muy sosos»). Medido en una
  // canción de warehouse: la misma octava en corcheas (raíz-grave, raíz) en el 80 % de los 96 compases, igual en la
  // intro que en el break y en el pico — solo cambiaba la raíz. El pulso no subía ni bajaba con la nave. Ahora la
  // figura sigue a la sección: intro y outro en blancas (la nave en reposo), break sostenido (flota), la subida con
  // la octava rodante de siempre y el pico y los finales al GALOPE, tres semicorcheas detrás de cada bombo (el
  // rodillo psy/goa que la cara warehouse ya cita). La raíz es la nota más grave que el generador escribió en el
  // compás; un compás que vino vacío se queda vacío (silencio a propósito). Knob: window.ORBITA_BAJO_POR_SECCION=false.
  function figuraDelBajoDeOrbitaPorSeccion(notas, clip) {
    if (window.ORBITA_BAJO_POR_SECCION === false || !Array.isArray(notas) || !notas.length) return notas;
    if (!(typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode())) return notas;
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return notas;
    const pasosPorCompas = window.STEPS || 16;
    const compasDeInicio = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
    const porCompas = new Map();
    for (const nota of notas) {
      const compas = Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      if (!porCompas.has(compas)) porCompas.set(compas, []);
      porCompas.get(compas).push(nota);
    }
    const nota = (pitch, startStep, durationSteps, velocity) => ({ pitch, startStep, durationSteps, velocity, selected: false });
    // EL GALOPE ES DE LAS CARAS DURAS, Y CADA CANCIÓN TIENE EL SUYO (2026-12-18). La primera vez que el juez midió órbita:
    // las diez caras con el mismo bajo en el pico (12 ataques por compás; las cartas de profunda, interestelar, pista y
    // groove piden entre 1 y 10) y sin material nuevo desde que el pico empieza. El galope se le puso a todas el 10-15,
    // y el idioma que cada receta declara (deephouse redondo, funk, trance rodante) solo se oía en el groove. Ahora
    // galopan las que lo declaran (`bajoDelPico: 'galope'` en ORBITA_RECIPES: oscura, lisérgica, portal, warehouse, rave)
    // y las demás llegan al pico con SU línea. Y el galope no es uno: tres dibujos, uno por canción (la octava al
    // final de cada tiempo, la octava delante, o seguido y con el salto solo en el último tiempo del compás).
    const recetaDeOrbita = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const galopaEnElPico = recetaDeOrbita.bajoDelPico === 'galope';
    const GALOPES = [() => [0, 0, 12], () => [12, 0, 0], (tiempo) => (tiempo === 3 ? [0, 12, 12] : [0, 0, 0])];
    // …Y EN LA SEGUNDA MITAD DEL ÚLTIMO PICO, LOS OTROS DOS (2026-12-25, juez: COLA-RECICLADA del bajo en portal, lisérgica,
    // warehouse y rave, 24-26 compases). El galope de la canción era una sola figura en todos sus picos.
    const cancion = Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    const galopeDelCompas = (compas) => GALOPES[(cancion + (window.SeccionQueVuelve?.ultimaVuelta?.tramo?.(compasDeInicio + compas) || 0)) % GALOPES.length];
    const salida = [];
    for (const [compas, delCompas] of porCompas) {
      let fase = '';
      try { fase = String((window.getAutoComposerPhaseAtBar(compasDeInicio + compas) || {}).key || '').toLowerCase(); } catch (e) { window.RedDeFallos?.avisar(e, 'figuraDelBajoDeOrbitaPorSeccion'); }
      const grave = Math.min(...delCompas.map((n) => Math.round(Number(n.pitch) || 48)));
      const base = compas * pasosPorCompas;
      const palabra = window.OrbitaVacio?.bajoDeLaPalabra?.(compasDeInicio + compas);   // en las caras con pelea, el pico toca lo que ha dicho la máquina
      if (/^(intro|outro)$/.test(fase)) {
        salida.push(nota(grave, base, 7, 84), nota(grave, base + 8, 7, 72));
      } else if (/^(break|breakdown)$/.test(fase)) {
        salida.push(nota(grave, base, pasosPorCompas, 72));
      } else if (palabra) {
        salida.push(...palabra.map(({ paso, largo, salto, fuerza }) => nota(grave + salto, base + paso, largo, fuerza)));
      } else if (/^(peak|final|drop)$/.test(fase) && galopaEnElPico) {
        for (let tiempo = 0; tiempo < 4; tiempo += 1) {
          const golpe = base + tiempo * 4;
          const saltos = galopeDelCompas(compas)(tiempo);
          salida.push(nota(grave + saltos[0], golpe + 1, 1, 74), nota(grave + saltos[1], golpe + 2, 1, 82), nota(grave + saltos[2], golpe + 3, 1, 90));
        }
      } else {
        salida.push(...delCompas);
      }
    }
    return salida.sort((a, b) => Number(a.startStep) - Number(b.startStep));
  }

  function aplicarFirmaOrbitaAlBajo(notas, contexto) {
    if (!(typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode())) return notas;
    if (!(typeof window.getOrbitaSignature === 'function')) return notas;
    const signature = window.getOrbitaSignature();
    const stepsPerBar = window.STEPS || 16;
    const bars = Math.min(8, Math.max(1, Math.round(Number(contexto.clip?.durationBars) || 1)));
    const roots = Array.isArray(contexto.chordRootPerBarForClip) ? contexto.chordRootPerBarForClip : [];
    const existing = new Set((Array.isArray(notas) ? notas : []).map((nota) => Number(nota.startStep)));
    const out = Array.isArray(notas) ? notas.slice() : [];
    // LA FIRMA NO CABE SIEMPRE (2026-12-22, juez: órbita groove, 9 ataques por compás donde su carta pide 4-8). La célula
    // sumaba hasta cuatro golpes encima de una línea ya llena. La cara que declara `ataquesDelBajoHasta` solo la deja
    // entrar hasta ese tope: la línea del bajista de la canción manda y la firma rellena el sitio que quede.
    const recetaConTope = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const topeDeAtaques = Number(recetaConTope.ataquesDelBajoHasta) || Infinity;
    for (let bar = 0; bar < bars; bar += 1) {
      const root = Number(roots[bar] ?? contexto.chordRootForClip) || 48;
      let ataquesDelCompas = Array.from(existing).filter((paso) => Math.floor(paso / stepsPerBar) === bar).length;
      for (let i = 0; i < signature.steps.length; i += 1) {
        const startStep = bar * stepsPerBar + signature.steps[i];
        if (existing.has(startStep) || ataquesDelCompas >= topeDeAtaques) continue;
        existing.add(startStep);
        ataquesDelCompas += 1;
        out.push({
          pitch: Math.max(28, Math.min(72, Math.round(root + (signature.intervals[i] || 0)))),
          startStep,
          durationSteps: i === signature.steps.length - 1 ? 1 : 2,
          velocity: 58 + (i === 0 ? 12 : 0),
          selected: false,
        });
      }
    }
    return out.sort((a, b) => Number(a.startStep) - Number(b.startStep));
  }

  // LA PAREJA BOMBO-BAJO DEL HOUSE (2026-10-24, motor de club C1). Medido en el DIRECTO contra 8 referencias de house:
  // entre golpe y golpe el grave quedaba 7-8 dB más hueco (columna «entre» de oido:ficha: −12/−13 frente a −4,6). Lo que
  // escribían las tres caras: «peak», contratiempos de una corchea que dejaban hueco hasta el bombo siguiente;
  // «progressive», corcheas staccato también ENCIMA del bombo (se tapan); «dark», síncopas que pisan el golpe. En el house
  // el bombo da el golpe y el bajo vive en su hueco: entra después del golpe y sostiene hasta antes del siguiente. Aquí,
  // con la rejilla real del bombo: la nota que cae encima de un golpe pasa al contratiempo si está libre (si no, sale) y
  // cada nota se alarga hasta un paso antes del siguiente golpe o de la siguiente nota.
  // Knob: window.PAREJA_BOMBO_BAJO = false.
  const GENEROS_DE_LA_PAREJA = /^(house|deephouse|techhouse)$/;
  function parejaConElBombo(notas, rejillaDelBombo, pasosPorCompas) {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (window.PAREJA_BOMBO_BAJO === false || !GENEROS_DE_LA_PAREJA.test(genero) || !Array.isArray(notas) || !notas.length) return notas;
    // La cara cuyo bajo CAE con el bombo (disco-house: la raíz en el golpe y la octava en la corchea) no se recoloca:
    // mover la raíz al contratiempo, donde ya está la octava, la borraba y dejaba cuatro notas planas (10-30, cartas).
    if (typeof window.getActiveSongRecipe === 'function' && (window.getActiveSongRecipe() || {}).bajoEnElBombo === true) return notas;
    const golpes = Array.isArray(rejillaDelBombo) && rejillaDelBombo.some(Boolean)
      ? rejillaDelBombo.map((golpe, paso) => (golpe ? paso : -1)).filter((paso) => paso >= 0)
      : [0, 4, 8, 12];
    const esGolpe = (paso) => golpes.includes(((paso % pasosPorCompas) + pasosPorCompas) % pasosPorCompas);
    const ocupados = new Set(notas.map((nota) => Math.round(Number(nota.startStep) || 0)));
    const recolocadas = [];
    for (const nota of notas) {
      const paso = Math.round(Number(nota.startStep) || 0);
      if (!esGolpe(paso)) { recolocadas.push(nota); continue; }
      const contratiempo = paso + 2;
      if (!ocupados.has(contratiempo) && !esGolpe(contratiempo)) {
        ocupados.add(contratiempo);
        recolocadas.push(Object.assign({}, nota, { startStep: contratiempo }));
      }
    }
    recolocadas.sort((a, b) => Number(a.startStep) - Number(b.startStep));
    for (let indice = 0; indice < recolocadas.length; indice += 1) {
      const nota = recolocadas[indice];
      const inicio = Math.round(Number(nota.startStep) || 0);
      let siguienteGolpe = inicio + 1;
      while (!esGolpe(siguienteGolpe) && siguienteGolpe < inicio + pasosPorCompas) siguienteGolpe += 1;
      const siguienteNota = indice + 1 < recolocadas.length ? Math.round(Number(recolocadas[indice + 1].startStep) || 0) : Infinity;
      const tope = Math.min(siguienteGolpe, siguienteNota) - inicio;
      const actual = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      if (tope > actual) nota.durationSteps = Math.max(actual, tope - (tope > 2 ? 0.5 : 0));
    }
    return recolocadas;
  }

  function generarLineaDeBajo(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;

    const STEPS_PER_BAR_GEN = window.STEPS || 16;
    const clipBarsGen = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const compasesDelBajo = window.BucleDeClip.compasesAEscribir(clipBarsGen, chordRootPerBarForClip);
    // ACOPLE BAJO↔BOMBO: pasamos la rejilla REAL del kick (state.patterns.kick, 16
    // pasos, escrita por applyBandDrumPattern). El generador ancla notas de raíz a los
    // onsets del kick en las familias donde "bombo+bajo al unísono" ES el sonido
    // (rock/funk/reggae/metal/punk). Sin el array, comportamiento legacy (posiciones
    // fijas). Flag: window.BASS_FOLLOWS_KICK (default true). Snapshot del compás 1: el
    // kick puede variar por compás, pero el ancla de los beats fuertes es estable.
    const kickPatternForBass = (window.BASS_FOLLOWS_KICK !== false)
      ? (Array.isArray(state.patterns && state.patterns.kick) ? state.patterns.kick.slice(0, 16) : null)
      : null;
    // EL SOLO DE CONTRABAJO (jazz, último turno de un solo largo — ver combo-solo-turns.js):
    // el clip entero tiene que ser del contrabajo, como el piano con su turno.
    const generoDelBajo = String(state.autoComposerGenre || "").toLowerCase();
    if (generoDelBajo === "jazz" && window.ComboSoloTurns?.clipEnteroEsDelContrabajo?.(generoDelBajo, clip.startBar, Math.min(clipBarsGen, 8))) {
      const compasesDelSolo = Math.min(clipBarsGen, 8);
      const raizPorCompas = Array.from({ length: compasesDelSolo }, (_, compas) => {
        const raizDelCompas = Array.isArray(chordRootPerBarForClip) ? Number(chordRootPerBarForClip[compas]) : NaN;
        return Number.isFinite(raizDelCompas) ? raizDelCompas : Number(chordRootForClip) || 43;
      });
      midiClip.notes = window.ComboSoloTurns.fraseDeContrabajo({
        raizPorCompas,
        compasDeInicio: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        compases: compasesDelSolo,
        pasosPorCompas: STEPS_PER_BAR_GEN,
        crearNota: (altura, paso, duracion, fuerza) => (typeof createMidiNote === "function"
          ? createMidiNote(altura, paso, duracion, fuerza)
          : { pitch: altura, startStep: paso, durationSteps: duracion, velocity: fuerza, selected: false }),
      });
      midiClip.length = compasesDelSolo * STEPS_PER_BAR_GEN;
      if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "SoloDeContrabajo", role: "bass" });
      return true;
    }
    let notasGeneradas = window.generateBassLineForClip({
      chordRoot: chordRootForClip,
      chordRootPerBar: chordRootPerBarForClip,
      // ÓRBITA 🛰: el bajo fantasmal de ingravidez no baila — el modo pide un
      // idioma bailable POR RECETA (bassIdiom en ORBITA_RECIPES): 'deephouse'
      // redondo para las profundas, 'trance' rodante con acentos de octava para
      // las energéticas ("el bajo todo el rato igual": el pedal de deephouse
      // sobre progresión drone clavaba una sola nota; el rolling se MUEVE).
      // Órbita manda su idioma por receta; en el resto el bajo respeta el BLEND por rol
      // (getBlendedGenreForRole('bass'), anclado al primario) en vez de leer
      // state.autoComposerGenre CRUDO → al combinar géneros el bajo deja de "ir a su bola
      // siempre igual" y adopta a veces la familia del segundo mundo. Sin mezcla activa
      // (secondary 'none' o blend 0) devuelve el primario = comportamiento de antes.
      genre: (typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode())
        ? (String((typeof window.getActiveSongRecipe === "function" && window.getActiveSongRecipe() || {}).bassIdiom || "") || "deephouse")
        : ((typeof window.getBlendedGenreForRole === "function")
          ? window.getBlendedGenreForRole("bass")
          : state.autoComposerGenre),
      bars: compasesDelBajo,
      stepsPerBar: STEPS_PER_BAR_GEN,
      energy: Number(state.autoComposerEnergy) || 0.6,
      kickPattern: kickPatternForBass,
      // Posición GLOBAL del clip en compases → el bajo rodante varía por compás absoluto
      // (no reinicia su figura/octava en cada clip → deja de salir idéntico clip a clip).
      barOffset: Math.max(0, Math.round(Number(clip.startBar) || 0)),
    });
    if (Array.isArray(notasGeneradas) && notasGeneradas.length) {
      notasGeneradas = aplicarFirmaOrbitaAlBajo(notasGeneradas, {
        clip,
        chordRootForClip,
        chordRootPerBarForClip,
      });
      // DESPUÉS de la firma: la célula de la receta rellena 0-4-8-12 y taparía el hueco del galope y el break sostenido.
      notasGeneradas = figuraDelBajoDeOrbitaPorSeccion(notasGeneradas, clip);
      // El toque de la canción en los bajos de banda (variacion-de-la-figura.js): la misma línea, tocada por ESTA canción.
      if (window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.toqueDeBanda === "function") {
        notasGeneradas = window.RiffDeBajoDeCancion.toqueDeBanda(notasGeneradas, state.autoComposerGenre, STEPS_PER_BAR_GEN);
      }
      // Y en industrial la máquina cambia de marcha por tramos de la canción (riff-de-bajo-de-cancion.js).
      if (window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.maquinaQueCambiaDeMarcha === "function") {
        notasGeneradas = window.RiffDeBajoDeCancion.maquinaQueCambiaDeMarcha(notasGeneradas, state.autoComposerGenre, STEPS_PER_BAR_GEN, Math.max(0, Math.round(Number(clip.startBar) || 0)));
      }
      notasGeneradas = parejaConElBombo(notasGeneradas, kickPatternForBass, STEPS_PER_BAR_GEN);
      // Y el dibujo de alturas de ESTA canción (motivo-de-bajo.js): el ritmo de arriba no se toca.
      if (window.MotivoDeBajo) {
        notasGeneradas = window.MotivoDeBajo.aplicar(notasGeneradas, {
          genero: state.autoComposerGenre,
          compasBase: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          raices: chordRootPerBarForClip, raiz: chordRootForClip, pasosPorCompas: STEPS_PER_BAR_GEN,
        });
      }
    }
    // SILENCIO INTENCIONAL DEL BAJO ≠ "el generador declina" (2026-07-26). generateBassLineForClip
    // devuelve [] en dos sitios y los DOS son decisiones artísticas: el celta con lead de GAITA
    // (`el bordón de gaita ES el bajo` — un contrabajo encima sobra, lo notó el usuario) y el
    // DROP del dub (~30% de compases el bajo SE VA, que es la firma del género). Como el único
    // consumidor trataba [] como "no he generado nada", caía por las ramas de abajo hasta
    // PatternFallback, que rellenaba el hueco con un patrón genérico Y con la velocity a 127 en
    // cada nota (el patrón on/off no trae dinámica) → medido en celta: 36 notas clavadas a tope
    // sobre el bordón, justo lo que la regla quería evitar. Al ser el ÚNICO consumidor, un array
    // vacío puede significar sin ambigüedad "aquí no va bajo, y es a propósito".
    if (Array.isArray(notasGeneradas) && !notasGeneradas.length) {
      midiClip.notes = [];
      midiClip.length = compasesDelBajo * STEPS_PER_BAR_GEN;
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "BassIntentionalRest", role: "bass" });
      return true;   // GESTIONADO: que nadie de abajo "arregle" este silencio
    }
    if (Array.isArray(notasGeneradas) && notasGeneradas.length) {
      midiClip.notes = notasGeneradas;
      // MINI-PLAN DE FRASE COMPARTIDO: el bajo respira con el MISMO arco de tensión
      // por frase de 4 compases absolutos que el lead (shared-phrase-arc.js) → los
      // dos empujan al mismo clímax de frase. Solo dinámica (la respiración de
      // cadencia es cosa del lead; el bajo sostiene el suelo).
      if (typeof window.applySharedPhraseArcToClipNotes === "function") {
        midiClip.notes = window.applySharedPhraseArcToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: STEPS_PER_BAR_GEN,
          role: "bass",
        });
      }
      // ÓRBITA ("el bajo no vive bien con el resto"): el bajo respira la MISMA
      // oleada de 16 que batería/coro/pads — el empuje crece hacia la cresta y
      // el ÚLTIMO beat del compás pre-drop se calla con toda la percusión (el
      // silencio en conjunto antes del bloom es lo que hace que "vayan a una").
      if (typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode()
          && typeof window.orbitaWave01AtBar === "function") {
        const clipBaseParaOla = Math.max(0, Math.round(Number(clip.startBar) || 0));
        midiClip.notes = midiClip.notes.filter((nota) => {
          const pasoNota = Number(nota.startStep) || 0;
          const compasAbsNota = clipBaseParaOla + Math.floor(pasoNota / STEPS_PER_BAR_GEN);
          if (window.orbitaIsPreDropBar(compasAbsNota)
              && (pasoNota % STEPS_PER_BAR_GEN) >= STEPS_PER_BAR_GEN - 4) return false;
          const olaNota = window.orbitaWave01AtBar(compasAbsNota);
          nota.velocity = Math.max(1, Math.round((Number(nota.velocity) || 80) * (0.88 + 0.2 * olaNota)));
          return true;
        });
      }
      midiClip.length = compasesDelBajo * STEPS_PER_BAR_GEN;
      // CITA CRUZADA DEL TEMA (F3, song-theme.js): en el peak el bajo enuncia
      // el tema de la canción una vez — solo pilotos vía SONG_THEME_ENGINE.
      if (typeof window.applySongThemeBassQuote === "function") {
        window.applySongThemeBassQuote(midiClip, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          durationBars: compasesDelBajo,
          chordRootPerBar: chordRootPerBarForClip,
        });
      }
      aplicarJerarquiaBajoSecundario(midiClip, String(clip.trackId || "").toLowerCase());
      // Los bajos de preset (reese, sub, infernalbass…) nacen en el registro de su capa (2026-11-05, F2): la misma regla
      // que el pliegue, que ya solo comprueba. En dnb y edm era lo único que le quedaba por plegar.
      if (window.AcabadoSaneoYRegistro?.colocarEnSuCapa) window.AcabadoSaneoYRegistro.colocarEnSuCapa(midiClip.notes, clip.trackId);
      if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "BassLineGen", role: "bass" });
      return true;
    }
    return false;
  }

  function generarRiffDeBajoBanda(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const bandBassRiff = Array.isArray(state.autoComposerBandBassRiff) ? state.autoComposerBandBassRiff : null;
    if (bandBassRiff && bandBassRiff.length) {
      const STEPS_PER_BAR = window.STEPS || 16;
      const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
      const genBars = window.BucleDeClip.compasesAEscribir(clipBars, chordRootPerBarForClip);
      // EL RIFF SIGUE EL ACORDE DE CADA COMPÁS (2026-08-17). Antes se construía UNA vez
      // sobre `chordRootForClip` y se COPIABA idéntico a todos los compases del clip: el
      // bajo de banda tocaba la misma raíz durante todo el clip aunque la progresión
      // cambiara debajo. Es la causa dominante de la patología `armonia-inerte`, la más
      // frecuente del corpus (65 casos ALTA en 27 géneros): "bass: una SOLA raíz en 50
      // compases (declara 3 raíces)". La progresión SÍ se calculaba —chordRootPerBarForClip
      // ya venía resuelta por getBandChordOffsetForBar— y este generador no la recibía.
      const raicesPorCompas = Array.isArray(chordRootPerBarForClip) ? chordRootPerBarForClip : null;
      const sigueElAcorde = raicesPorCompas;
      const construirRiff = (raiz) => window.buildRiffNotes(bandBassRiff, raiz, -12, {
        durationSteps: 2, voiceLeading: true, scaleFit: false, powerChord: false, extendSparseNotes: true,
      }) || [];
      const baseOne = construirRiff(chordRootForClip);
      if (baseOne.length) {
        const expanded = [];
        for (let bar = 0; bar < genBars; bar += 1) {
          const off = bar * STEPS_PER_BAR;
          const raizDelCompas = sigueElAcorde ? Number(raicesPorCompas[bar]) : NaN;
          // Solo se reconstruye si ESE compás trae una raíz distinta: así el riff
          // conserva su figura y solo cambia de altura, que es lo que hace un bajista.
          const notasDelCompas = (Number.isFinite(raizDelCompas) && raizDelCompas !== chordRootForClip)
            ? construirRiff(raizDelCompas)
            : baseOne;
          for (const n of notasDelCompas) expanded.push({ ...n, startStep: (Number(n.startStep) || 0) + off });
        }
        // LA MANO DEL BAJISTA (2026-08-23; eval:patologias `interpretacion-mecanica` ALTA en
        // metal: "bass: 2 velocity distintas y UNA sola duración en 44 notas"). buildRiffNotes
        // escribe todo a 2 pasos y dos velocidades: una secuencia, no un bajista. Un bajista
        // acentúa por POSICIÓN métrica —el 1 más que el 3, el 3 más que el 2 y el 4, los
        // contratiempos menos, las semicorcheas de paso como fantasma— con la pequeña
        // irregularidad de la mano; y el golpe del tiempo fuerte lo DEJA SONAR hasta la
        // siguiente nota (ligado) en vez de cortarlo a corchea. Las figuras del riff no se
        // tocan: solo dinámica y duración.
        if (expanded.length > 1) {
          expanded.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
          for (let i = 0; i < expanded.length; i += 1) {
            const nota = expanded[i];
            const paso = ((Math.round(Number(nota.startStep) || 0) % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
            const factor = paso === 0 ? 1.0
              : paso === 8 ? 0.94
              : (paso % 4 === 0) ? 0.88
              : (paso % 2 === 0) ? 0.78
              : 0.68;
            const humano = (vidaDeLaNota('mano', (Number(clip && clip.startBar) || 0), Number(nota.startStep) || 0, nota.pitch) * 8) - 4;
            nota.velocity = Math.max(20, Math.min(127, Math.round((Number(nota.velocity) || 90) * factor + humano)));
            if (paso % 4 === 0) {
              const siguiente = expanded[i + 1];
              const hueco = siguiente ? (Number(siguiente.startStep) || 0) - (Number(nota.startStep) || 0) : 4;
              nota.durationSteps = Math.max(Number(nota.durationSteps) || 2, Math.min(4, hueco));
            }
          }
        }
        midiClip.notes = expanded;
        midiClip.length = genBars * STEPS_PER_BAR;
        if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "BandBassRiff", role: "bass" });
        return true;
      }
    }
    return false;
  }

  // EL BAJO DE AMBIENT ES UN DRON (2026-10-20, identidad de ambient, elegido por el usuario). Medido con el
  // arnés: un 35 % de los clips iba por el contrapunto bachiano (3,3 notas por compás, sorteado con
  // Math.random) y el resto por el bajo etéreo (una nota suelta, 58 % de compases callados). Ninguno es el
  // suelo de un ambient, que es una nota grave que no se mueve mientras arriba pasa todo. Aquí: el pedal se
  // decide por bloques de 8 compases de la canción (la raíz del primer compás del bloque que cae en el
  // clip: la armonía se sigue, pero muy despacio) y cada tramo es UNA nota larga, sin reataques. La octava
  // la pone el atril de ambient (bass 31-43, el grave del sub) en la pasada de registro.
  // Knob: window.AMBIENT_BAJO_EN_PEDAL = false.
  const COMPASES_DEL_PEDAL = 8;
  function generarDronDeAmbient(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const pasosPorCompas = window.STEPS || 16;
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const raizDelCompas = (indice) => (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[indice]))
      ? Number(chordRootPerBarForClip[indice]) : Number(chordRootForClip));
    // Los clips del cuerpo son de dos compases y una nota no cruza de un clip a otro: el pedal de cada
    // bloque se recuerda por canción (lo fija el primer clip que lo toca) para que no cambie de nota a
    // cada clip, y las continuaciones entran más suaves, que el reataque suene a respiración y no a golpe.
    const estado = window.state || {};
    const cancion = Number(estado.autoComposerSongCounter) || 0;
    if (!estado.__pedalDeAmbient || estado.__pedalDeAmbient.cancion !== cancion) estado.__pedalDeAmbient = { cancion, porBloque: {} };
    const pedalPorBloque = estado.__pedalDeAmbient.porBloque;
    const notas = [];
    let indice = 0;
    while (indice < compases) {
      const bloque = Math.floor((compasInicial + indice) / COMPASES_DEL_PEDAL);
      const hasta = Math.min(compases, (bloque + 1) * COMPASES_DEL_PEDAL - compasInicial);
      const raiz = raizDelCompas(indice);
      if (!Number.isFinite(pedalPorBloque[bloque]) && Number.isFinite(raiz)) pedalPorBloque[bloque] = Math.round(raiz);
      const altura = pedalPorBloque[bloque];
      if (Number.isFinite(altura)) {
        const inicio = indice * pasosPorCompas;
        const duracion = (hasta - indice) * pasosPorCompas;
        const entraElBloque = (compasInicial + indice) % COMPASES_DEL_PEDAL === 0;
        const fuerza = entraElBloque ? 72 : 54;
        notas.push(typeof createMidiNote === 'function'
          ? createMidiNote(altura, inicio, duracion, fuerza)
          : { pitch: altura, startStep: inicio, durationSteps: duracion, velocity: fuerza, selected: false });
      }
      indice = hasta;
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "DronDeAmbient", role: "bass" });
    return true;
  }

  // LA CARA QUE NO LLEVA BAJISTA (2026-12-26, decisión del usuario: «quita el bajo en la bossa violão e voz»). João Gilberto
  // solo: el grave lo hace el pulgar de la guitarra en el 1 y el 3 (generarBatidaBossa), y el contrabajo lo doblaba. La
  // receta lo declara con `sinBajo: true`. Vacía el clip del bajo; devuelve true si lo hizo.
  const laCaraNoLlevaBajo = () => window.UtilesDeClipMidi.recetaVivaDeCancion().sinBajo === true;
  function sinBajoEnLaCara(midiClip, traceComposition) {
    if (!midiClip || !laCaraNoLlevaBajo()) return false;
    midiClip.notes = [];
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    if (typeof traceComposition === 'function') traceComposition({ generator: 'CaraSinBajo', role: 'bass-muted' });
    return true;
  }

  window.BajoDeClip = {
    laCaraNoLlevaBajo,
    sinBajoEnLaCara,
    generarDronDeAmbient,
    generarBajoBachNgram,
    aplicarJerarquiaBajoSecundario,
    elGraveLoLlevaElSintetico,
    existeLaPistaQueRecibeElGrave,
    aplicarFirmaOrbitaAlBajo,
    generarLineaDeBajo,
    generarRiffDeBajoBanda,
  };
})();

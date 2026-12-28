/**
 * ELECTRÓNICA · LO QUE PULSA — stabs, la 303, el arp y el acorde con cola
 * ============================================================================
 * POR QUÉ JUNTAS: son las voces que MARCAN el pulso en la electrónica, frente a los pads
 * que lo sostienen (`electronica-pads.js`). El stab hipnótico del techno, la línea de 303
 * del acid —que en acid ES el tema—, el arp de trance con su forma de velocidad, el stab
 * de house y el acorde de techno con cola. Todas contestan la misma pregunta: cuándo
 * golpear y con cuánta fuerza.
 *
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14 (quinta tanda: antes salieron
 * ingravidez, flamenco, balcánica y el comping). No hay reescritura: el cuerpo es el mismo
 * línea por línea, y la huella de `clip-midi-fingerprint` lo prueba.
 *
 * LOS AYUDANTES COMPARTIDOS llegan por `window.UtilesDeClipMidi`, el namespace único que
 * ya usan las otras familias extraídas.
 */
(function() {
  'use strict';
  // EL STAB DE PIANO DE RAVE ES UN ACORDE (2026-11-22, cara «neo-rave» de hard techno: receta.acordeDelStab). La nota del
  // riff queda arriba —el contorno que se oye— y debajo, dentro de la octava, la 3ª y la 5ª del acorde del compás (los
  // intervalos ya en la escala viva), un poco más suaves: el golpe de acorde del piano de los 90, no tres melodías.
  function notasDelAcordeDelStab(notaDeArriba, raizDelCompas, intervalos) {
    const notas = [];
    intervalos.forEach((intervalo) => {
      let notaDelAcorde = raizDelCompas + intervalo;
      while (notaDelAcorde >= notaDeArriba) notaDelAcorde -= 12;
      while (notaDelAcorde < notaDeArriba - 12) notaDelAcorde += 12;
      if (notaDelAcorde !== notaDeArriba - 12 && !notas.includes(notaDelAcorde)) notas.push(notaDelAcorde);
    });
    return notas;
  }


  function generarStabHipnotico(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    // LA VARIEDAD DEL STAB, DE LA CANCIÓN Y DE LA CARA (2026-11-12, «todos parecidos»). Salía de autoComposerSongVariant,
    // que en hard techno es el índice de BOMBO de la variante (0-3, pickHardtechnoVariant): registro, ritmo y carácter
    // caían en cuatro combinaciones y la respiración —floor(songVar/4)— siempre en la primera (15 %, el muro).
    const recetaDeLaVariedad = contexto.recetaDelAlma || (typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}) : {});   // recetaDelAlma: la cara del invitado sobre una banda (12-09)
    const songVar = window.Semillas && typeof window.Semillas.indiceEstable === 'function'
      ? window.Semillas.indiceEstable(`hypno|${contexto.generoDelAlma ? contexto.generoDelAlma + ':' : ''}${recetaDeLaVariedad.name || ''}|${Number(state.autoComposerSongCounter) || 0}`, 1000)
      : (((Number(state.autoComposerSongVariant) || 0) % 1000) + 1000) % 1000;
    // REGISTRO POR CANCIÓN: cada tema ancla el stab en una ventana distinta (grave pulsante /
    // medio / agudo chillón). Antes un stabOct fijo se PLEGABA de vuelta a [41,62] → el
    // registro NUNCA cambiaba ("el lead no cambia nunca" aunque las notas mutaran). Ahora la
    // ventana de plegado varía por canción → unas suenan graves y machaconas, otras agudas.
    const REGISTER_WINDOWS = [[41, 58], [36, 53], [48, 65], [43, 60]];
    const reg = REGISTER_WINDOWS[songVar % REGISTER_WINDOWS.length];
    // Ancla en la base de la ventana de ESTA canción, compás a compás cuando hay progresión.
    const anclarEnVentana = (raiz) => {
      let anclada = raiz;
      while (anclada > reg[0] + 12) anclada -= 12;
      while (anclada < reg[0]) anclada += 12;
      return anclada;
    };
    const raizStabDelCompas = window.UtilesDeClipMidi.raizPorCompasSiHayProgresion(chordRootPerBarForClip, chordRootForClip);
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    // RITMO POR CANCIÓN: el patrón de golpes cambia de tema a tema → el cambio más AUDIBLE
    // entre canciones (no solo las alturas). Antes era SIEMPRE el offbeat [2,6,10,14], lo que
    // hacía que todos los temas sonaran con el mismo pulso. Tunable: window.HYPNO_STAB_RHYTHM.
    const RHYTHM_PATTERNS = [
      [2, 6, 10, 14],                 // offbeat clásico (contratiempo)
      [0, 2, 4, 6, 8, 10, 12, 14],    // 8ths relentless
      [2, 3, 6, 10, 11, 14],          // sincopado (doble golpe)
      [0, 6, 8, 14],                  // sparse / empujado
      [2, 4, 6, 10, 12, 14],          // gallop
      [0, 4, 8, 12],                  // on-beat machacante
    ];
    const rhythmIdx = Number.isFinite(Number(window.HYPNO_STAB_RHYTHM))
      ? ((Number(window.HYPNO_STAB_RHYTHM) % RHYTHM_PATTERNS.length) + RHYTHM_PATTERNS.length) % RHYTHM_PATTERNS.length
      : songVar % RHYTHM_PATTERNS.length;
    // EL GOLPE DE LA CARA (2026-11-12, el usuario: «los timbres me suenan un poco todos parecidos, tirirí, tirirí»). Cada
    // cara de hard techno declara su `golpe` —hipnótico, dos golpes largos de medio compás; schranz, cuatro de 3 pasos;
    // hard-groove, el sincopado corto— y aquí no llegaba: todas tocaban notas de UN paso en el ritmo del sorteo. Con
    // golpe, la cara manda dónde cae y cuánto dura; sin él, el ritmo por canción de siempre.
    const recetaDelStab = contexto.recetaDelAlma || (typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}) : {});
    const golpeDeLaCara = (/^(peak|drop|final)$/.test(String(state.autoComposerMacroPhase || '').toLowerCase()) && window.ElementoDelDrop?.figuraDelPico?.()) || (recetaDelStab.golpe && Array.isArray(recetaDelStab.golpe.pasos) && recetaDelStab.golpe.pasos.length ? recetaDelStab.golpe : null);   // en el pico, la figura del elemento del drop si la hay (elemento-del-drop.js)
    const offbeats = golpeDeLaCara ? golpeDeLaCara.pasos.slice() : RHYTHM_PATTERNS[rhythmIdx];   // patrón de golpes de ESTA canción
    const acordeDelStab = recetaDelStab.acordeDelStab === true;
    const duracionDelGolpe = golpeDeLaCara ? Math.max(1, Math.min(SPB, Math.round(Number(golpeDeLaCara.dur) || 1))) : 1;
    const mkStab = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    // RIFF HIPNÓTICO: antes el stab tocaba SIEMPRE la raíz (1 nota repetida = monótono,
    // medido en vivo: MIDI 51 ×12). Ahora se mueve por una escala menor oscura (idioma
    // hardtechno/acid: raíz dominante + saltos a 5ª/octava/3ªm/7ªm), formando un riff
    // corto que SE REPITE (hipnótico, no caótico) y varía por canción. El ancla sigue
    // en la raíz (~55% del tiempo) para no volverlo "melódico/progressive".
    // Grados (semitonos sobre la raíz) de menor pentatónica oscura: 3ªm=3, 5ª=7, 7ªm=10,
    // octava=12.
    const riffOn = true;
    // Probabilidad de RAÍZ (ancla hipnótica). Antes 0.55 FIJO → demasiado machacón
    // ("solo evolucionan, no cambian"): cada variante salía ~95% raíz al oído. Bajada a
    // 0.40 (más contorno: 5ª/octava/3ª/7ª) y ajustable en vivo:
    // window.HYPNO_STAB_ROOT_PROB (0 = melódico, 0.9 = casi solo raíz; def 0.40).
    // CARÁCTER por canción: unas más HIPNÓTICAS (más raíz), otras más MELÓDICAS (menos).
    // Antes 0.40 fijo → mismo carácter en todos los temas. El knob lo fuerza si se quiere.
    const hypnoRootProb = Number.isFinite(Number(window.HYPNO_STAB_ROOT_PROB))
      ? Math.max(0, Math.min(0.9, Number(window.HYPNO_STAB_ROOT_PROB)))
      : (0.30 + (songVar % 4) * 0.07);   // 0.30 / 0.37 / 0.44 / 0.51 según la canción
    // DENSIDAD por canción: unas densas (casi no respira), otras sparse (muchos huecos).
    const hypnoBreath = 0.15 + (Math.floor(songVar / 4) % 4) * 0.06;   // 15% / 21% / 27% / 33% (menos muro)
    // Hash determinista (semillaBloque, offbeat) → [0,1). Sustituye al riff de 8 pasos
    // que se REPETÍA en bucle todo el tema: ahora el contorno depende de la POSICIÓN
    // (bloque de compases), así muta a lo largo de la canción. Incluye songVariant →
    // distinto por canción; mismo (bloque,offbeat) → mismo grado (coherente entre clips).
    const hypnoHash = (blockSeed, offbeatIndex) => {
      let h = ((songVar + 1) * 2654435761   // la semilla de la canción y la cara (arriba), no el índice de bombo
        + blockSeed * 668265263 + offbeatIndex * 374761393) >>> 0;
      h = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    // OSCURIDAD/MENACE: proporción de intervalos "malignos" (b2 = semitono, tritono = b5,
    // el "diabolus in musica") como ACENTOS de tensión, no constantes. Es lo que da el aire
    // tenebroso/agresivo del hardtechno oscuro sin embarrar. window.HYPNO_STAB_DARK (0-1, def
    // 0.28). El stab escribe notas directas y NO pasa por el scale-fit, así que estos
    // intervalos disonantes SOBREVIVEN (intencional: la disonancia ES el carácter aquí).
    const hypnoDark = Number.isFinite(Number(window.HYPNO_STAB_DARK))
      ? Math.max(0, Math.min(1, Number(window.HYPNO_STAB_DARK))) : 0.40;  // AGRESIVIDAD #4: 0.28→0.40 más acentos b2/tritono (más tenebroso/disonante; el usuario lo quería "más oscuro")
    // Grado (semitonos sobre la raíz): raíz (ancla) + acentos oscuros (b2/tritono) + el resto
    // de la pentatónica menor (5ª/octava/3ªm/7ªm).
    // EL GRADO OSCURO, PERO DE LA ESCALA (2026-09-06, oído: "hardtechno no suena bien").
    // Los acentos oscuros eran semitonos FIJOS —b2 y tritono— sin mirar la escala viva. En
    // FRIGIO la b2 es el grado característico y suena a lo que tiene que sonar; en MENOR ni
    // la b2 ni el tritono existen, así que con HYPNO_STAB_DARK=0,40 el 40 % de los ataques
    // caían fuera de la tonalidad. Medido en los informes del usuario: el stab entre el 17 %
    // y el 34 % de notas fuera, canción tras canción, y con el resto de la mesa a 0-2 %.
    // La disonancia ES el carácter de este género y no se quita: se ANCLA. Si el grado
    // oscuro pertenece a la escala se usa tal cual; si no, se coge el grado MÁS GRAVE
    // disponible por encima de la raíz, que es el más tenso que esa escala puede dar.
    const gradosDelModo = (() => {
      try {
        const esc = (typeof window.gradosArmonicosVivos === 'function')
          ? window.gradosArmonicosVivos('hypnostab') : null;
        if (!Array.isArray(esc) || esc.length < 5) return null;
        return [...new Set(esc.map((x) => (((Number(x) % 12) + 12) % 12)))].sort((a, b) => a - b);
      } catch (e) { return null; }
    })();
    // LA ESCALA ESTÁ EN LA TÓNICA; EL GRADO, SOBRE LA RAÍZ DEL COMPÁS (2026-09-11, dos fichas de
    // hardtechno hipnótico con el stab al 12 % fuera: Do#4 sobre Sib en Do menor, Si sobre Do).
    // gradosDelModo son clases respecto a la TÓNICA, pero el grado se suma a la raíz del acorde del
    // compás: con la raíz en la tónica coincidían, con la progresión (Sib, Lab…) la "3ª del modo"
    // caía fuera. `desplazamientoRaiz` = raíz − tónica (mod 12): se juzga la clase REAL que suena.
    const perteneceAlModo = (grado, desplazamientoRaiz) =>
      gradosDelModo.includes((((grado + desplazamientoRaiz) % 12) + 12) % 12);
    const gradoOscuro = (deseado, desplazamientoRaiz) => {
      if (!gradosDelModo) return deseado;
      if (perteneceAlModo(deseado, desplazamientoRaiz)) return deseado;
      // El más grave por encima de la raíz: en menor la b2 pasa a la 2ª, el tritono a la 4ª.
      for (let grado = 1; grado < 12; grado += 1) {
        if (perteneceAlModo(grado, desplazamientoRaiz)) return grado;
      }
      return deseado;
    };
    // Y los grados NO oscuros también: la 7ª menor no existe en armónica menor, así que el
    // riff seguía saliendo fuera aunque la b2 y el tritono ya estuvieran anclados. Aquí no se
    // busca tensión sino pertenencia: el grado más CERCANO de la escala. La octava y la raíz
    // se dejan como están (son el ancla del riff).
    const gradoEnEscala = (deseado, desplazamientoRaiz) => {
      if (!gradosDelModo || deseado === 0 || deseado === 12) return deseado;
      if (perteneceAlModo(deseado, desplazamientoRaiz)) return deseado;
      for (let distancia = 1; distancia <= 6; distancia += 1) {
        if (perteneceAlModo(deseado - distancia, desplazamientoRaiz)) return deseado - distancia;
        if (perteneceAlModo(deseado + distancia, desplazamientoRaiz)) return deseado + distancia;
      }
      return deseado;
    };
    const hypnoDegree = (blockSeed, offbeatIndex, desplazamientoRaiz) => {
      if (!riffOn) return 0;
      const r = hypnoHash(blockSeed, offbeatIndex);
      if (r < hypnoRootProb) return 0;                       // raíz (ancla hipnótica)
      const rest = (r - hypnoRootProb) / (1 - hypnoRootProb);
      if (rest < hypnoDark * 0.55) return gradoOscuro(1, desplazamientoRaiz);    // b2 si el modo la tiene (frigio)
      if (rest < hypnoDark) return gradoOscuro(6, desplazamientoRaiz);           // tritono si el modo lo tiene
      const rest2 = (rest - hypnoDark) / (1 - hypnoDark);
      if (rest2 < 0.34) return gradoEnEscala(7, desplazamientoRaiz);             // 5ª
      if (rest2 < 0.60) return 12;                                               // octava (acento)
      if (rest2 < 0.82) return gradoEnEscala(3, desplazamientoRaiz);             // 3ª menor (mayor si el modo lo es)
      return gradoEnEscala(10, desplazamientoRaiz);                              // 7ª (la que tenga el modo)
    };
    const tonicaDelStab = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    // El riff MUTA cada N compases (def 2): el contorno se mantiene 2 compases (sigue
    // siendo hipnótico, no caótico) y cambia en el siguiente bloque → deja de ser el
    // MISMO bucle todo el tema. La semilla del bloque usa la posición ABSOLUTA
    // (clip.startBar + bar) → la mutación es coherente cruzando fronteras de clip.
    // Tunable: window.HYPNO_STAB_MUTATE_BARS (def 2).
    const hypnoMutateBars = Math.max(1, Math.min(8, Math.round(Number(window.HYPNO_STAB_MUTATE_BARS) || 2)));
    const clipStartBarAbs = Number(clip.startBar) || 0;
    const foldStab = (p) => { while (p > reg[1]) p -= 12; while (p < reg[0]) p += 12; return p; };
    // DROP: en la fase peak/drop el stab sube una OCTAVA con probabilidad → tensión chillona
    // extra justo cuando vuelve el kick (firma del dark hardtechno: el stab grita en el clímax).
    // Fuera del drop nunca sube (no toca el groove).
    const _stabPhase = String((typeof state !== 'undefined' && state && state.autoComposerMacroPhase) || '').toLowerCase();
    const _stabInDrop = /^(peak|drop)$/.test(_stabPhase);
    const stabDropOctave = _stabInDrop;
    // "ROTO" (stutter glitch): con probabilidad, un golpe se RE-DISPARA un step después a menor
    // velocidad → ratatá entrecortado, el carácter "roto"/maquinal que pidió el usuario. Más
    // probable en el drop (más caótico) que en el groove. window.HYPNO_STAB_BROKEN (0-1, def 0.12).
    const hypnoBroken = Number.isFinite(Number(window.HYPNO_STAB_BROKEN))
      ? Math.max(0, Math.min(0.6, Number(window.HYPNO_STAB_BROKEN))) : 0.12;
    const stabLen = genBars * SPB;
    const stabNotes = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const absoluteBar = clipStartBarAbs + bar;
      const blockSeed = Math.floor(absoluteBar / hypnoMutateBars);
      const off = bar * SPB;
      const stabRoot = anclarEnVentana(raizStabDelCompas(bar));
      const desplazamientoRaizDelCompas = (((stabRoot - tonicaDelStab) % 12) + 12) % 12;
      // Azar sembrado por compás (2026-10-16, F5.2): la respiración y el «roto» eran Math.random y la canción del enlace no se repetía.
      const dadoDelCompas = window.Semillas ? window.Semillas.azar('hypno-stab', absoluteBar, String(blockSeed) + window.Semillas.salDeLaSesion()) : Math.random;
      for (let oi = 0; oi < offbeats.length; oi += 1) {
        const deg = hypnoDegree(blockSeed, oi, desplazamientoRaizDelCompas);
        if (dadoDelCompas() < hypnoBreath) continue;  // respiración por-canción (densidad variable)
        const vel = 70 + Math.round(dadoDelCompas() * 16);
        const octShift = (stabDropOctave && dadoDelCompas() < 0.35) ? 12 : 0;
        const step = off + offbeats[oi];
        // La nota dura lo que pide la cara, sin pisar el golpe siguiente del compás.
        const siguienteGolpe = offbeats.find((paso) => paso > offbeats[oi]);
        const duracion = Math.max(1, Math.min(duracionDelGolpe, (siguienteGolpe === undefined ? SPB : siguienteGolpe) - offbeats[oi]));
        stabNotes.push(mkStab(foldStab(stabRoot + deg) + octShift, step, duracion, vel));
        if (acordeDelStab) notasDelAcordeDelStab(foldStab(stabRoot + deg) + octShift, stabRoot, [gradoEnEscala(3, desplazamientoRaizDelCompas), gradoEnEscala(7, desplazamientoRaizDelCompas)])
          .forEach((nota) => stabNotes.push(mkStab(nota, step, duracion, Math.round(vel * 0.82))));   // el acorde del piano de rave (neo-rave)
        // Stutter "roto": eco entrecortado un step después (si cabe en el clip), más probable en drop. Solo con golpes cortos:
        // en uno largo, el eco cortaba la nota que la cara quiere dejar sonar.
        const brokenProb = hypnoBroken * (_stabInDrop ? 1.8 : 1);
        if (duracion <= 2 && dadoDelCompas() < brokenProb && step + 1 < stabLen) {
          stabNotes.push(mkStab(foldStab(stabRoot + deg) + octShift, step + 1, 1, Math.max(50, Math.round(vel * 0.7))));
        }
      }
    }
    if (stabNotes.length > 0) {
      // Arco de frase+macro compartido: el stab empuja al MISMO clímax que lead y
      // bajo (dramaturgia F3 — antes solo lead/bass pasaban por el pase).
      midiClip.notes = (typeof window.applySharedPhraseArcToClipNotes === "function")
        ? window.applySharedPhraseArcToClipNotes(stabNotes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: SPB, role: "stab" })
        : stabNotes;
      // El riff es distinto por compás (genBars); sin fijar length el reproductor
      // repetiría solo el 1er compás y se perdería la variación multi-compás.
      midiClip.length = genBars * SPB;
      if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      if (typeof traceComposition === 'function') traceComposition({ generator: 'HypnoStab', role: 'hypno-stab' });
      return true;
    }
    return false;
  }

  function generarLinea303(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    // La misma secuencia tocada por OTRO timbre (el riff de un lead supersaw/pluck de goa): más arriba y sin el resbalón,
    // que es cosa del 303. Ver GOA_LEAD_SECUENCIA en refresh-managed-clip-midi.
    const octavasArriba = Math.max(0, Math.min(2, Math.round(Number(contexto.octavasArriba) || 0)));
    const sinResbalon = Boolean(contexto.sinResbalon);
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    // Registro 303: grave-medio (el squelch vive abajo) — la raíz del acorde
    // plegada a ~E2-E3; los saltos '^' del generador suben desde ahí.
    const anclar303 = (raiz) => {
      let anclada = raiz;
      while (anclada > 52) anclada -= 12;
      while (anclada < 40) anclada += 12;
      return anclada;
    };
    const raiz303DelCompas = window.UtilesDeClipMidi.raizPorCompasSiHayProgresion(chordRootPerBarForClip, chordRootForClip);
    // LA ESCALA NO SE TRANSPORTA CON EL ACORDE (2026-09-05, informe del panel del usuario:
    // psytrance forest, el lead a 21 % de notas fuera y 83 % escritas sobre una raíz que no
    // era la del compás). `AcidSequenceGenerator.toMidi(grado, …, raiz)` interpreta el grado
    // como intervalo DESDE LA TÓNICA, pero aquí se le pasa la raíz del ACORDE: con tónica Fa
    // y el acorde en La, el grado "1" devolvía La, o sea la 6ª mayor —que no existe en la
    // armónica menor de Fa—. Cada acorde arrastraba la escala entera con él.
    // La línea SIGUE moviéndose con la armonía (es la gracia del 303, y por eso no se ancla
    // a la tónica a secas): sólo se devuelve cada nota a la escala viva de la canción.
    // Opt-out para comparar a oído: ACID303_EN_ESCALA (inlineado el 2026-10-16: siempre activo) = false.
    const tonica303 = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    const gradosDe303 = (typeof window.gradosArmonicosVivos === 'function')
      ? window.gradosArmonicosVivos('acid303') : null;
    const enEscala303 = (altura) => {
      if (!Array.isArray(gradosDe303) || gradosDe303.length < 5) return altura;
      if (typeof window.quantizeToGenreScale !== 'function') return altura;
      return window.quantizeToGenreScale(Math.round(altura), tonica303, gradosDe303);
    };
    const notas303 = [];
    const gen303 = window.AcidSequenceGenerator;
    // UN 303 ES UN SECUENCIADOR, NO UN IMPROVISADOR (2026-09-05). La frase se pedía de nuevo
    // EN CADA COMPÁS, y `generateRhythmicPhrase` sortea por dentro: salía una línea distinta
    // cada compás, medido en repetición 0,03-0,09 — o sea, nada vuelve nunca. Eso es justo lo
    // contrario del idioma: en el acid la secuencia se REPITE y lo que se mueve es el filtro;
    // la hipnosis viene de reconocer el patrón. El usuario lo describió como "está un poco
    // loco" y como "no va a ningún sitio".
    // Ahora la frase se sortea UNA vez por bloque de compases y se repite dentro del bloque;
    // en el siguiente bloque muta. La línea sigue moviéndose con la armonía, porque la raíz
    // se recalcula compás a compás: se repite la FIGURA, no las alturas.
    // El bloque se numera con la posición ABSOLUTA, así que la mutación es coherente cruzando
    // fronteras de clip (si no, cada clip reempezaría su propio ciclo).
    // Knobs: window.ACID303_COMPASES_POR_BLOQUE (def 4), = 1 recupera el comportamiento viejo.
    const compasesPorBloque303 = Math.max(1, Math.min(16,
      Math.round(Number(window.ACID303_COMPASES_POR_BLOQUE) || 4)));
    const compasInicial303 = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const acentosQueGiran = String(state.autoComposerGenre || '').toLowerCase() === 'acid' && !octavasArriba && !sinResbalon
      && typeof gen303.acentoQueGiraEn === 'function';
    let fraseDelBloque303 = null;
    let bloqueAnterior303 = null;
    for (let bar = 0; bar < genBars; bar += 1) {
      const off = bar * SPB;
      const root303 = anclar303(raiz303DelCompas(bar));
      const bloque303 = Math.floor((compasInicial303 + bar) / compasesPorBloque303);
      if (bloque303 !== bloqueAnterior303) {
        bloqueAnterior303 = bloque303;
        // LA 303 QUE SE ESCRIBE SOLA (forma-del-material.js, acid/goa/psytrance): una frase por
        // canción que muta un paso por bloque y VUELVE a la original en el drop.
        const generoDe303 = String(state.autoComposerGenre || '').toLowerCase();
        const fraseQueMuta = (/^(acid|goa|psytrance)$/.test(generoDe303) && window.FormaDelMaterial)
          ? window.FormaDelMaterial.fraseDe303(bloque303 * compasesPorBloque303, compasesPorBloque303, () => {
            try { return gen303.generateRhythmicPhrase('acid', 'i', { barDuration: SPB, development: 0, absBar: bloque303 * compasesPorBloque303 }); } catch (e) { return null; }
          })
          : null;
        if (fraseQueMuta) {
          fraseDelBloque303 = fraseQueMuta;
        } else {
          try {
            fraseDelBloque303 = gen303.generateRhythmicPhrase('acid', 'i', {
              barDuration: SPB,
              absBar: compasInicial303 + bar,   // sin él la línea salía de un azar suelto: el enlace de una canción no la repetía
              development: genBars > 1 ? bar / (genBars - 1) : 0,
            });
          } catch (_e) { fraseDelBloque303 = null; }
        }
      }
      const frase303 = fraseDelBloque303;
      if (!frase303 || !Array.isArray(frase303.degrees)) continue;
      let cursor303 = 0;
      let pitchAnterior303 = null;
      for (let i = 0; i < frase303.degrees.length && cursor303 < SPB; i += 1) {
        const grado = String(frase303.degrees[i]);
        const dur = Math.max(1, Math.round(Number(frase303.durations[i]) || 1));
        const pitch = Math.max(28, Math.min(76 + 12 * octavasArriba, enEscala303(gen303.toMidi(grado, 'i', root303 + 12 * octavasArriba))));
        // El acento viene en el patrón (AcidSequenceGenerator); sin esa fila, el de antes: el tiempo fuerte.
        // En acid la fila de acentos gira contra el compás (AcidSequenceGenerator.acentoQueGiraEn); en los demás, la del patrón.
        const acento = acentosQueGiran ? gen303.acentoQueGiraEn((compasInicial303 + bar) * SPB + cursor303)
          : (Array.isArray(frase303.accents) ? Boolean(frase303.accents[i]) : (cursor303 % 4) === 0);
        const nota303 = (typeof createMidiNote === 'function')
          ? createMidiNote(pitch, off + cursor303, dur, acento ? 100 : 64)
          : { pitch, startStep: off + cursor303, durationSteps: dur, velocity: acento ? 100 : 64, selected: false };
        // El acento viaja marcado: la velocity la reescalan las pasadas de sección y un umbral no lo reconocería.
        nota303.acento303 = acento;
        if (!sinResbalon && /~$/.test(grado) && pitchAnterior303 !== null && pitchAnterior303 !== pitch) {
          nota303.slideFromMidi = pitchAnterior303;
        }
        notas303.push(nota303);
        pitchAnterior303 = pitch;
        cursor303 += dur;
      }
    }
    window.FormaDelMaterial?.dejarSoloElGesto?.(notas303, clip, SPB);
    if (notas303.length >= 3) {
      midiClip.notes = notas303;
      // Sello del patrón: el fraseo del solista (aplicarFraseoAlSalir) no reescribe esta lista. Se sella la LISTA, no el
      // clip: si otro generador la sustituye después, el sello deja de valer solo.
      midiClip.__patronDe303 = notas303;
      midiClip.length = genBars * SPB;
      if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: octavasArriba || sinResbalon ? "SecuenciaDeLead" : "AcidLine303", role: "arp" });
      return true;
    }
    return false;
  }

  function velocidadDeArpConForma(paso, acento, compasAbsoluto, compasLocal, seed) {
    const base = paso === 0 ? 104 : (acento ? 92 : (paso % 4 === 2 ? 74 : 56));
    const crecimientoFrase = (compasAbsoluto % 4) * 2;                                        // +0 … +6 hacia el 4.º compás
    const jitterDet = ((((seed >> 7) + compasLocal * 13 + paso * 5) % 7) + 7) % 7 - 3;         // −3 … +3
    return Math.max(20, Math.min(127, base + crecimientoFrase + jitterDet));
  }

  // GUAU GUAU, NO PUY PUY (2026-10-21, el usuario oyendo goa y acid: «muy puy puy puy, tiene que ser más guau guau»:
  // notas cortas y picadas, muchas, con el filtro cerrado → notas LARGAS con el filtro abriéndose y resonando, menos).
  // Medido en goa forest: lead 268 notas, 160 de UN paso; arp 125, todas de un paso. Knob: window.CLUB_GUAU_GUAU = false.
  function clubQuiereGuauGuau() {
    if (window.CLUB_GUAU_GUAU === false) return false;
    const generoVivo = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    return /^(goa|psytrance|acid|trance)$/.test(generoVivo);
  }
  // EL ARPEGIO DE TRANCE, CADA CANCIÓN EL SUYO (2026-11-05, el usuario: «en trance la que suena siempre igual es el
  // arp»). Medido en 6 canciones: en 4 era la MISMA figura —corcheas seguidas, vaivén 1-3-5-8-5-3-1-3— y en el 73-94 % de
  // sus compases la figura entera (ritmo y grados) estaba también en otra canción: la tabla por cara solo cambiaba la
  // velocidad, el registro y los huecos, y el orden era uno de dos. Por canción (nº de canción): el orden (vaivén,
  // subida, bajada, quebrado 1-5-3-8, pedal en la raíz, pedal arriba), el ritmo de las caras de corcheas (corcheas,
  // 3-3-2, galope) y a veces la novena en lugar de la octava (si es de la escala). La firma de la cara se queda.
  const ORDENES_DEL_ARP_DE_TRANCE = {
    vaiven: [0, 1, 2, 3, 2, 1, 0, 1], subida: [0, 1, 2, 3, 0, 1, 2, 3], bajada: [3, 2, 1, 0, 3, 2, 1, 0],
    quebrado: [0, 2, 1, 3, 0, 2, 1, 3], pedalAbajo: [0, 1, 0, 2, 0, 3, 0, 2], pedalArriba: [1, 3, 2, 3, 1, 3, 2, 3],
  };
  const RITMOS_DEL_ARP_EN_CORCHEAS = { corcheas: [0, 2, 4, 6, 8, 10, 12, 14], tresTresDos: [0, 3, 6, 8, 11, 14], galope: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15] };
  // EL DIBUJO DEL ARPEGIO DEL ALMA (2026-12-14, medida de mezclas del 12-13 con el lector escritor-comun: la pista
  // `maquina` tocaba la misma figura con synthwave que con edm de alma —48-57 % de sus células iguales sobre rock, funk y
  // reggae—). Las caras del alma (CARAS_DEL_ARPEGIO de maquina-del-alma.js) solo mueven paso, registro y huecos; el orden de
  // las notas era el vaivén de siempre para todas, y una subida-bajada en semicorcheas es la misma figura en cualquier
  // octava. Lo que distingue a estos arpegios de oído es su DIBUJO: el motor de octavas del synthwave, el pedal agudo
  // sincopado del pluck de edm, el rodillo que gira del goa y el galope sobre la raíz del psytrance. Posiciones sobre
  // [raíz, tercera, quinta, octava]; dos por alma, una por canción. Trance de alma toma las suyas de las tablas de arriba.
  const DIBUJO_DEL_ARP_DEL_ALMA = {
    synthwave: { ordenes: [[0, 3, 0, 3, 0, 2, 0, 3], [0, 2, 3, 2, 0, 2, 3, 2]] },
    edm: { ordenes: [[3, 0, 3, 1, 3, 2, 3, 1], [0, 3, 1, 3, 2, 3, 1, 3]], ritmos: [RITMOS_DEL_ARP_EN_CORCHEAS.tresTresDos, [0, 3, 6, 10, 12, 14]] },
    goa: { ordenes: [[0, 1, 2, 1, 0, 1, 3, 1], [0, 2, 1, 2, 3, 2, 1, 2]] },
    psytrance: { ordenes: [[0, 0, 2, 0, 0, 1, 0, 3], [0, 0, 1, 0, 0, 2, 0, 1]] },
  };
  /** `generoDelAlma`: cuando el arpegio lo toca la máquina del alma sobre una banda, el dibujo es el del alma. */
  function arpDeTranceDeLaCancion(generoDelAlma) {
    const cancion = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
    const dibujoDelAlma = DIBUJO_DEL_ARP_DEL_ALMA[generoDelAlma];
    if (dibujoDelAlma) {
      return {
        orden: dibujoDelAlma.ordenes[(cancion * 3 + 1) % dibujoDelAlma.ordenes.length],
        ritmo: dibujoDelAlma.ritmos ? dibujoDelAlma.ritmos[(cancion * 5 + 2) % dibujoDelAlma.ritmos.length] : null,
        ritmoAunqueRuede: Boolean(dibujoDelAlma.ritmos),
        conNovena: false,
      };
    }
    if (String(generoDelAlma || state.autoComposerGenre || '').toLowerCase() !== 'trance') return null;
    const ordenes = Object.keys(ORDENES_DEL_ARP_DE_TRANCE);
    const ritmos = Object.keys(RITMOS_DEL_ARP_EN_CORCHEAS);
    return {
      orden: ORDENES_DEL_ARP_DE_TRANCE[ordenes[(cancion * 5 + 3) % ordenes.length]],
      ritmo: RITMOS_DEL_ARP_EN_CORCHEAS[ritmos[(cancion * 7 + 1) % ritmos.length]],
      conNovena: ((cancion * 3 + 1) % 4) === 0,
    };
  }

  function generarArpTrance(midiClip, contexto) {
    const { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    // FIRMA SONORA POR RECETA (cazado por eval:variety:audible: fullon↔anthem
    // salían CLÓNICOS — LUFS/crest/centroide idénticos — porque el arp era el
    // mismo para las 6 recetas). Cada sub-estilo mueve las palancas que se OYEN:
    // paso (semicorcheas vs corcheas), registro (centroide), huecos (densidad),
    // espiral de octava y duración del pluck. Fallback = el clásico de siempre.
    const ARP_POR_RECETA = {
      fullon: { paso: 1, registro: [55, 67], lift: true, huecos: 0.04, updownFijo: false, durPaso: 1 },      // rodillo grave 16ths
      anthem: { paso: 2, registro: [67, 79], lift: true, huecos: 0, updownFijo: true, durPaso: 2 },          // pluck uplifting agudo a corcheas
      progressive: { paso: 2, registro: [60, 72], lift: false, huecos: 0.22, updownFijo: true, durPaso: 2 }, // sincopado con aire
      // 'campana' (trance, 09-09): el arpegio vive ARRIBA porque el timbre es un pluck de campana
      // y ahí es donde brilla; con aire entre notas para que cada tañido se oiga entero y no se
      // convierta en un rodillo. Es la firma que separa esta cara de anthem, que va más abajo.
      campana: { paso: 2, registro: [72, 84], lift: true, huecos: 0.16, updownFijo: true, durPaso: 2 },
      // ('minimal-psy' RETIRADA 2026-08-17: esa receta ya no existe en reroll-song-variation
      //  —synthwave dejó de compartir tranceFamily—, así que la fila era inalcanzable.)
      // ('oscuro' RETIRADA 2026-08-17: el nombre solo existe en trapFamily y classicalFamily,
      //  y a este arp solo se llega desde trance/goa/psytrance/synthwave/edm y techno.)
      forest: { paso: 1, registro: [57, 69], lift: true, huecos: 0.18, updownFijo: true, durPaso: 1 },       // orgánico con huecos
      // GOA/PSYTRANCE (censo 08-26, mismo bug que synthwave 07-18): 5 caras sin firma
      // caían al fallback genérico — el mismo arp para media familia.
      oldschool: { paso: 1, registro: [55, 67], lift: true,  huecos: 0.05, updownFijo: false, durPaso: 1 },   // el rodillo 16ths del goa 93
      melodic:   { paso: 2, registro: [62, 74], lift: true,  huecos: 0.10, updownFijo: true,  durPaso: 2 },   // pluck melódico agudo con aire
      night:     { paso: 1, registro: [48, 60], lift: false, huecos: 0.22, updownFijo: false, durPaso: 1 },   // grave nocturno con huecos
      twilight:  { paso: 2, registro: [57, 69], lift: false, huecos: 0.15, updownFijo: true,  durPaso: 2 },   // medio hipnótico
      darkpsy:   { paso: 1, registro: [45, 57], lift: false, huecos: 0.06, updownFijo: false, durPaso: 1 },   // rodillo abisal sin tregua
      // SYNTHWAVE (oído 07-18 "las bases se repiten, no cambian entre canciones"): sus 6
      // recetas NO estaban aquí → las 6 caían al fallback = mismo arp para todo el género.
      // EL ARP ES EL MOTOR (2026-09-08, "sin el frenesí del coche fantástico por ningún lado"): en
      // synthwave el arpegio es el ostinato de semicorcheas que no para desde el compás 1, no un
      // adorno. Todas las caras a paso 1 (la balada a corcheas), pocos huecos, registro medio-grave
      // (52-67) para que empuje en vez de brillar por encima del lead, y up/down fijo: el motor se
      // reconoce porque no cambia.
      'neon-noir':    { paso: 1, registro: [52, 64], lift: false, huecos: 0.10, updownFijo: false, durPaso: 1 }, // sombrío, pero el motor no para
      outrun:         { paso: 1, registro: [55, 67], lift: true,  huecos: 0.02, updownFijo: true,  durPaso: 1 }, // el rodillo outrun 16ths
      'vhs-ballad':   { paso: 2, registro: [57, 69], lift: false, huecos: 0.08, updownFijo: true,  durPaso: 2 }, // balada: a corcheas, pero sin parar
      'arcade-chase': { paso: 1, registro: [60, 72], lift: true,  huecos: 0,    updownFijo: true,  durPaso: 1 }, // denso (chiptune), una octava menos agudo
      'retro-anthem': { paso: 1, registro: [55, 67], lift: true,  huecos: 0.03, updownFijo: true,  durPaso: 1 }, // el ostinato del himno: 16ths en medio-grave
      'night-drive':  { paso: 1, registro: [50, 62], lift: false, huecos: 0.08, updownFijo: true,  durPaso: 1 }, // grave nocturno rodando
      'darksynth':    { paso: 1, registro: [48, 60], lift: false, huecos: 0.04, updownFijo: false, durPaso: 1 }, // rodillo grave que muerde (darksynth)
      // El más duro del género: semicorchea continua, SIN un solo hueco, y en registro grave
      // para que muerda en vez de brillar.
      'carpenter':    { paso: 1, registro: [45, 57], lift: false, huecos: 0,    updownFijo: true,  durPaso: 1 },
      // BARRIDO COMPLETO DE FIRMAS (2026-08-30). Censo cruzando las familias que llegan a
      // este arp contra las claves de esta tabla: **27 caras sin firma**, cayendo todas al
      // mismo arpegio genérico. No eran solo las recién añadidas — `edm` y `techno` no
      // tenían NI UNA (los dos géneros enteros con el mismo arp) y trance tenía 7 de 9 sin
      // entrada, cuatro de ellas desde siempre. Es el bug que la nota de arriba dice haber
      // curado para synthwave en 07-18: se curó ese género y no se terminó el barrido.
      // Criterio: `paso` 1=16ths / 2=corcheas / 4=lento · `registro` dónde vive · `huecos`
      // cuánto respira · `lift` si trepa en el build · `updownFijo` contorno fijo o libre.
      // ── TRANCE ──
      uplifting:      { paso: 2, registro: [67, 79], lift: true,  huecos: 0.02, updownFijo: true,  durPaso: 2 }, // el himno agudo, sin aire
      vocal:          { paso: 2, registro: [60, 72], lift: false, huecos: 0.28, updownFijo: true,  durPaso: 2 }, // deja SITIO a la voz
      'tech-trance':  { paso: 1, registro: [55, 67], lift: false, huecos: 0.08, updownFijo: false, durPaso: 1 }, // 16ths secos de club
      dream:          { paso: 4, registro: [64, 76], lift: false, huecos: 0.32, updownFijo: true,  durPaso: 3 }, // lento y etéreo, mucho aire
      'hard-trance':  { paso: 1, registro: [50, 62], lift: true,  huecos: 0.03, updownFijo: false, durPaso: 1 }, // rodillo grave que empuja
      balearic:       { paso: 2, registro: [57, 69], lift: false, huecos: 0.26, updownFijo: true,  durPaso: 3 }, // cálido, sin prisa
      'hands-up':     { paso: 2, registro: [69, 81], lift: true,  huecos: 0,    updownFijo: true,  durPaso: 2 }, // brillante y directo
      // ── GOA ──
      'full-on':      { paso: 1, registro: [55, 67], lift: true,  huecos: 0.04, updownFijo: false, durPaso: 1 }, // el rodillo de festival
      morning:        { paso: 2, registro: [64, 76], lift: true,  huecos: 0.08, updownFijo: true,  durPaso: 2 }, // luminoso de amanecer
      // ── SYNTHWAVE ──
      'pursuit-theme':{ paso: 2, registro: [57, 69], lift: false, huecos: 0.20, updownFijo: true,  durPaso: 2 }, // cede el mando al bajo de 16ths
      'italo-disco':  { paso: 1, registro: [62, 74], lift: true,  huecos: 0,    updownFijo: true,  durPaso: 1 }, // el arpegio ES la melodía
      // ── EDM (no tenía ninguna) ──
      'big-room':     { paso: 2, registro: [67, 79], lift: true,  huecos: 0.02, updownFijo: true,  durPaso: 2 },
      future:         { paso: 2, registro: [60, 72], lift: false, huecos: 0.18, updownFijo: false, durPaso: 2 },
      festival:       { paso: 1, registro: [64, 76], lift: true,  huecos: 0,    updownFijo: true,  durPaso: 1 },
      electro:        { paso: 1, registro: [48, 60], lift: false, huecos: 0.10, updownFijo: false, durPaso: 1 },
      melodico:       { paso: 2, registro: [62, 74], lift: true,  huecos: 0.10, updownFijo: true,  durPaso: 2 },
      bounce:         { paso: 2, registro: [57, 69], lift: false, huecos: 0.22, updownFijo: false, durPaso: 2 },
      // Las tres caras nuevas de edm (2026-08-31). Las viscerales arpegian en semicorchea
      // continua y sin aire —el vértigo es la falta de hueco—, y `rave` sube (lift) mientras
      // `hardstyle` se queda abajo martilleando. future-bass es lo contrario: paso ancho,
      // registro medio y mucho hueco, que es lo que le da el aire emotivo.
      rave:           { paso: 1, registro: [64, 79], lift: true,  huecos: 0,    updownFijo: true,  durPaso: 1 },
      hardstyle:      { paso: 1, registro: [55, 67], lift: false, huecos: 0,    updownFijo: true,  durPaso: 1 },
      'future-bass':  { paso: 3, registro: [60, 72], lift: true,  huecos: 0.28, updownFijo: false, durPaso: 3 },
      // ── TECHNO (tampoco tenía ninguna) ──
      hipnotico:      { paso: 1, registro: [55, 67], lift: false, huecos: 0.05, updownFijo: false, durPaso: 1 },
      peaktime:       { paso: 1, registro: [60, 72], lift: true,  huecos: 0.02, updownFijo: false, durPaso: 1 },
      'deep-dub':     { paso: 2, registro: [48, 60], lift: false, huecos: 0.30, updownFijo: true,  durPaso: 2 },
      'industrial-push': { paso: 1, registro: [45, 57], lift: false, huecos: 0.06, updownFijo: false, durPaso: 1 },
      warehouse:      { paso: 1, registro: [52, 64], lift: false, huecos: 0.12, updownFijo: false, durPaso: 1 },
      melodica:       { paso: 2, registro: [62, 74], lift: true,  huecos: 0.12, updownFijo: true,  durPaso: 2 },
      // bunker (2026-09-14): la cara de sala negra. Registro GRAVE —el más bajo del bloque, por
      // debajo incluso de industrial-push— porque su arpegio no canta, ronda; sin lift (no sube
      // al clímax: la tensión no se resuelve) y sin huecos, que el hueco da aire y aquí no lo hay.
      bunker:         { paso: 1, registro: [43, 55], lift: false, huecos: 0.03, updownFijo: true,  durPaso: 1 },
      // FUSIÓN (2026-08-26): el arp es la mitad electrónica del género — cada cara con su firma.
      'rave-melodico':  { paso: 1, registro: [57, 69], lift: true,  huecos: 0.02, updownFijo: true,  durPaso: 1 }, // rave melódico: el arpegio largo que evoluciona, 16ths
      'big-beat':       { paso: 1, registro: [50, 62], lift: false, huecos: 0.10, updownFijo: false, durPaso: 1 }, // rodillo grave sucio
      'dark-synthpop':  { paso: 2, registro: [52, 64], lift: false, huecos: 0.15, updownFijo: true,  durPaso: 2 }, // synthpop frío: menor frío a corcheas
      'cine-breaks':    { paso: 1, registro: [55, 67], lift: true,  huecos: 0.08, updownFijo: true,  durPaso: 1 }, // ostinato de acción
      'art-electronica':{ paso: 4, registro: [60, 72], lift: false, huecos: 0.30, updownFijo: true,  durPaso: 3 }, // lento, con aire
      'dub-cinematico': { paso: 4, registro: [48, 60], lift: false, huecos: 0.35, updownFijo: false, durPaso: 3 }, // dub cinematográfico: grave, espacioso
      'indie-electro':  { paso: 2, registro: [64, 76], lift: true,  huecos: 0.12, updownFijo: true,  durPaso: 1 }, // juguetón agudo
      'breaks-psicodelicos':       { paso: 1, registro: [50, 62], lift: true,  huecos: 0.06, updownFijo: false, durPaso: 1 }, // línea ácida rodante
      'electro-cumbia': { paso: 2, registro: [57, 69], lift: false, huecos: 0.18, updownFijo: true,  durPaso: 1 }, // guacharaca sintética
      'indus-jungle':   { paso: 1, registro: [48, 60], lift: false, huecos: 0.12, updownFijo: false, durPaso: 1 }, // rodillo grave roto
      'electro-flamenca': { paso: 2, registro: [52, 64], lift: false, huecos: 0.20, updownFijo: false, durPaso: 1 }, // picado con aire
      'electro-arabe':    { paso: 4, registro: [50, 62], lift: false, huecos: 0.30, updownFijo: true,  durPaso: 3 }, // gotas bajo el maqam
      'electro-celta':    { paso: 1, registro: [57, 69], lift: true,  huecos: 0.10, updownFijo: true,  durPaso: 1 }, // el rodillo del reel
      'electro-balcan':   { paso: 2, registro: [52, 64], lift: false, huecos: 0.12, updownFijo: false, durPaso: 1 }, // ostinato que empuja
      'electro-clasica':  { paso: 4, registro: [55, 67], lift: false, huecos: 0.35, updownFijo: true,  durPaso: 4 }, // pulso minimal lento
      'ragga-digital':    { paso: 2, registro: [48, 60], lift: false, huecos: 0.25, updownFijo: true,  durPaso: 2 }, // el bubble grave
      'hard-techno':    { paso: 1, registro: [45, 57], lift: false, huecos: 0,    updownFijo: true,  durPaso: 1 }, // el rumble-secuencia machacón
      'trip-hop':       { paso: 4, registro: [55, 67], lift: false, huecos: 0.35, updownFijo: true,  durPaso: 3 }, // gotas lentas con aire
      'fundamental':    { paso: 2, registro: [50, 62], lift: false, huecos: 0.15, updownFijo: false, durPaso: 1 }, // ostinato grave oriental
      'digital-hardcore': { paso: 1, registro: [50, 62], lift: true, huecos: 0,   updownFijo: false, durPaso: 1 }, // sierra sin tregua
      'ebm':            { paso: 1, registro: [45, 57], lift: false, huecos: 0.04, updownFijo: true,  durPaso: 1 }, // el bajo-secuencia marcial ES el arp
      'campanasprog':       { paso: 2, registro: [60, 72], lift: true,  huecos: 0.05, updownFijo: true,  durPaso: 2 }, // el ostinato de campanas del rock progresivo
      'french-electro': { paso: 2, registro: [48, 60], lift: false, huecos: 0.08, updownFijo: false, durPaso: 1 }, // bajo-riff gordo del French electro
      'andina':         { paso: 4, registro: [55, 67], lift: false, huecos: 0.30, updownFijo: true,  durPaso: 3 }, // gotas orgánicas lentas
      'outrun-fusion':  { paso: 2, registro: [52, 64], lift: false, huecos: 0.10, updownFijo: false, durPaso: 2 }, // night-drive nocturno
      // ÓRBITA PSICODÉLICA (2026-09-27): el arp de goa en las caras de viaje, cada una con su giro.
      'orbita-lisergica':    { paso: 1, registro: [57, 69], lift: true,  huecos: 0.10, updownFijo: false, durPaso: 1 }, // la espiral que no para
      'orbita-rave':         { paso: 1, registro: [55, 67], lift: true,  huecos: 0.03, updownFijo: false, durPaso: 1 }, // el rodillo de goa 93
      'orbita-oscura':       { paso: 1, registro: [45, 57], lift: false, huecos: 0.08, updownFijo: false, durPaso: 1 }, // darkpsy abisal
      'orbita-portal':       { paso: 2, registro: [64, 76], lift: true,  huecos: 0.12, updownFijo: true,  durPaso: 2 }, // campanas del ritual, a corcheas
      'orbita-interestelar': { paso: 2, registro: [60, 72], lift: true,  huecos: 0.08, updownFijo: true,  durPaso: 2 }, // el himno de nave
    };
    try { window.ARP_POR_RECETA = ARP_POR_RECETA; } catch (e) { window.RedDeFallos?.avisar(e, 'exponer ARP_POR_RECETA'); }
    // `caraDelArp`: quien escribe el arpegio de OTRO género (la máquina del alma sobre una banda) dice de qué cara es; la
    // receta activa es la de la banda y no está en la tabla, así que todas las almas caían al arpegio de reserva.
    const recetaArp = contexto.caraDelArp ? { name: contexto.caraDelArp }
      : ((typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : state.autoComposerSongRecipe);
    const firmaArpDeLaCara = (recetaArp && ARP_POR_RECETA[recetaArp.name])
      || { paso: 1, registro: [60, 72], lift: true, huecos: 0.06, updownFijo: null, durPaso: 1 };
    // Guau guau (ver clubQuiereGuauGuau): el rodillo a semicorcheas de un paso pasa a notas de dos pasos con más aire.
    const firmaArp = (clubQuiereGuauGuau() && firmaArpDeLaCara.durPaso === 1)
      ? { ...firmaArpDeLaCara, durPaso: 2, huecos: Math.min(0.5, (Number(firmaArpDeLaCara.huecos) || 0) + 0.2) }
      : firmaArpDeLaCara;
    // EL REGISTRO ACOTA EL ARPEGIO, NO SU RAÍZ (2026-09-07, panel de synthwave: arp con el
    // 58 % de las notas por encima de do5, máx MIDI 79, mediana 74 con la ventana del atril
    // en [66,78]). La raíz se plegaba DENTRO de `registro` y sobre ella se apilaban tercera,
    // quinta y octava —y la espiral otra octava más—: el arpegio vivía hasta 12 semitonos
    // por encima del techo declarado (24 con lift), justo lo contrario de lo que dice la
    // cabecera de la tabla ("registro (centroide)"). Ahora la raíz se coloca de modo que la
    // octava del arpegio [raíz, raíz+12] quede CENTRADA en la franja: el centroide cae donde
    // la firma lo pide y la espiral sigue subiendo una octava, que es su gesto.
    const centroRegistroArp = (firmaArp.registro[0] + firmaArp.registro[1]) / 2;
    const plegarRaizAlCentroDelArp = (raiz) => {
      let plegada = raiz;
      // La octava del arpegio va de raíz a raíz+12: su centro es raíz+6.
      while (plegada + 6 > centroRegistroArp + 6) plegada -= 12;
      while (plegada + 6 < centroRegistroArp - 6) plegada += 12;
      return plegada;
    };
    const arpRoot = plegarRaizAlCentroDelArp(chordRootForClip);
    // La ventana que este generador DECIDIÓ, publicada para que el panel juzgue contra ella y
    // no contra la tabla del atril (el arp no pasa por aplicarPliegueRegistroLead).
    try {
      window.__VENTANA_EFECTIVA_POR_PISTA = window.__VENTANA_EFECTIVA_POR_PISTA || {};
      window.__VENTANA_EFECTIVA_POR_PISTA[String(trackId || 'arp').toLowerCase()] = [
        Math.round(centroRegistroArp - 12), Math.round(centroRegistroArp + 12) + (firmaArp.lift ? 12 : 0)];
    } catch (e) { window.RedDeFallos?.avisar(e, 'publicar la ventana efectiva del arp'); }
    const esMenor = window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale);
    // (arpChord RETIRADO 2026-08-17: se calculaba por clip —incluida una llamada a
    // acordeDiatonicoDesde, que construye Sets y ordena— y no lo leía nadie; lo sustituyó
    // acordeCompas, que lo recalcula por compás.)
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    // updown sube y baja (8 posiciones), up repite la subida (4) — estable por clip
    // salvo que la firma de la receta lo fije.
    const updown = firmaArp.updownFijo === null ? (seed & 1) === 1 : firmaArp.updownFijo;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    const mkArp = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(Math.max(48, Math.min(96, p)), st, d, v)
      : { pitch: Math.max(48, Math.min(96, p)), startStep: st, durationSteps: d, velocity: v, selected: false });
    const arpNotes = [];
    // LA MÁQUINA CITA A LA BANDA (fusión, oído 08-26 "que se entiendan mejor"): en el
    // compás de CADENCIA de cada frase de 4 (donde el lead respira, vía SHARED_PHRASE_ARC)
    // el arp deja el acorde y toca el HOOK del lead plegado a su registro — el sinte
    // contestando con el tema de la banda, que es el gesto de fusión por excelencia.
    const hookParaCita = ((String(state.autoComposerGenre || '').toLowerCase() === 'fusion')
      && Array.isArray(state.autoComposerHookNotes) && state.autoComposerHookNotes.length >= 4)
      ? state.autoComposerHookNotes : null;
    const compasBaseArp = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const arpDeLaCancion = arpDeTranceDeLaCancion(contexto.generoDelAlma);
    const escalaDelArp = window.FuerteEsAcorde && typeof window.FuerteEsAcorde.escalaViva === 'function' ? window.FuerteEsAcorde.escalaViva() : null;
    for (let bar = 0; bar < genBars; bar += 1) {
      const off = bar * SPB;
      // RAÍZ POR COMPÁS (oído 07-18 synthwave "las bases no evolucionan"): el arp se
      // quedaba clavado en el acorde base del clip aunque la progresión se moviera —
      // ahora sigue la armonía compás a compás, como ya hacía el bajo.
      const perBarRootArp = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[bar]) : NaN; // índice LOCAL: el builder llena 0..totalBars-1 (absBar leía el acorde de otro compás al inicio de canción)
      const rootCompas = plegarRaizAlCentroDelArp(Number.isFinite(perBarRootArp) ? perBarRootArp : arpRoot);
      // LA QUINTA TAMBIÉN ES DIATÓNICA (2026-09-07, ficha de trance: arp con 5 notas fuera,
      // todas el La sobre el ii de Do menor — la quinta fija +7 sobre un grado disminuido
      // es la nota ajena; mismo caso que [[power-chord-quinta-fuera-del-modo]]).
      const acordeDelArp = window.UtilesDeClipMidi.acordeDiatonicoDesde(rootCompas, esMenor ? 3 : 4, 10);
      const quintaDelArp = Number.isFinite(Number(acordeDelArp.quinta)) ? Number(acordeDelArp.quinta) : 7;
      const novenaDeLaCancion = arpDeLaCancion && arpDeLaCancion.conNovena && escalaDelArp && escalaDelArp.pcs.has((((rootCompas + 14) % 12) + 12) % 12) ? rootCompas + 14 : null;
      const acordeCompas = [rootCompas, rootCompas + acordeDelArp.tercera, rootCompas + quintaDelArp, novenaDeLaCancion || rootCompas + 12];
      // EL ARPEGIO QUE SE ENSANCHA (forma-del-material.js, trance/goa/psytrance/edm): a lo largo del
      // build la escalera suma la tercera y la quinta de la octava de arriba y llega abierta al clímax.
      // Synthwave NO: allí el arp es el motor que se reconoce porque no cambia.
      const notasDeEnsanche = (/^(trance|goa|psytrance|edm)$/.test(String(state.autoComposerGenre || '').toLowerCase())
        && window.FormaDelMaterial) ? window.FormaDelMaterial.notasDeEnsanche(compasBaseArp + bar) : 0;
      if (notasDeEnsanche >= 1) acordeCompas.push(rootCompas + 12 + acordeDelArp.tercera);
      if (notasDeEnsanche >= 2) acordeCompas.push(rootCompas + 12 + quintaDelArp);
      // Dirección que ROTA por bloque de 4 compases (determinista por seed) y huecos
      // deterministas por posición — el Math.random puro producía un muro estadísticamente
      // idéntico compás tras compás.
      const updownCompas = ((seed >> 4) + (bar >> 2)) % 2 === 1 ? !updown : updown;
      const ultimaPosicion = acordeCompas.length - 1;
      const subida = Array.from({ length: acordeCompas.length }, (_, indice) => indice);
      const ordenCompas = ultimaPosicion === 3
        ? (arpDeLaCancion ? arpDeLaCancion.orden : (updownCompas ? [0, 1, 2, 3, 2, 1, 0, 1] : [0, 1, 2, 3, 0, 1, 2, 3]))
        : (updownCompas ? subida.concat(subida.slice(1, ultimaPosicion).reverse()) : subida);
      // Compases alternos suben de octava la 2ª mitad (la "espiral" trance).
      const liftHalf = firmaArp.lift && ((seed >> 2) + bar) % 2 === 1;
      // Compás de cadencia absoluto (startBar+bar)%4===3: la cita del hook, a corcheas
      // y con acento, para que se LEA como frase y no como más rodillo.
      if (hookParaCita && ((compasBaseArp + bar) % 4) === 3) {
        for (let s = 0; s < SPB; s += 2) {
          let pitchCita = Math.round(Number(hookParaCita[(s / 2) % hookParaCita.length]) || rootCompas);
          while (pitchCita > centroRegistroArp + 12) pitchCita -= 12;
          while (pitchCita < centroRegistroArp - 12) pitchCita += 12;
          arpNotes.push(mkArp(pitchCita, off + s, 2, s % 4 === 0 ? 100 : 78));
        }
        continue;
      }
      const pasosDelCompas = arpDeLaCancion && arpDeLaCancion.ritmo && (firmaArp.paso === 2 || arpDeLaCancion.ritmoAunqueRuede) && SPB === 16
        ? arpDeLaCancion.ritmo : Array.from({ length: Math.ceil(SPB / firmaArp.paso) }, (_, indice) => indice * firmaArp.paso);
      for (const [idxPos, s] of pasosDelCompas.entries()) {
        const pos = ordenCompas[idxPos % ordenCompas.length];
        let pitch = acordeCompas[pos];
        if (liftHalf && s >= SPB / 2) pitch += 12;
        const acento = s % 4 === 0;
        // VELOCITY CON FORMA (2026-09-08, vara del fraseo: el arp tenía jitter 8-9 sin forma). Un
        // secuenciador moderno acentúa por POSICIÓN métrica, no al azar: el 1 manda, los otros
        // tiempos fuertes algo menos, la "y" de corchea media, la semicorchea débil fantasma; y
        // la frase de 4 compases crece hacia su cuarto compás. El azar queda en ±3, determinista
        // por (seed, compás, paso) para que la misma canción suene igual.
        const vel = velocidadDeArpConForma(s, acento, compasBaseArp + bar, bar, seed);
        // Huecos por receta, DETERMINISTAS por (seed, compás, paso): el hueco cae en
        // sitios fijos que se desplazan por compás → groove reconocible que evoluciona.
        const gateHueco = (((seed >> 5) + bar * 7 + idxPos * 3) % 100 + 100) % 100;
        if (!acento && gateHueco < Math.round(firmaArp.huecos * 100)) continue;
        arpNotes.push(mkArp(pitch, off + s, firmaArp.durPaso, vel));
      }
    }
    // Arco de frase+macro compartido (dramaturgia F3): el arp respira y crece con
    // la misma curva que lead/bajo en vez de mantener acento fijo toda la canción.
    midiClip.notes = (typeof window.applySharedPhraseArcToClipNotes === "function")
      ? window.applySharedPhraseArcToClipNotes((window.AcabadoSaneoYRegistro?.colocarEnSuCapa ? window.AcabadoSaneoYRegistro.colocarEnSuCapa(arpNotes, trackId) : arpNotes), {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: SPB, role: "arp" })
      : arpNotes;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "TranceArp", role: "arp" });
    return true;
  }

  function generarAcordeDeTechnoConCola(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, golpesPorCompas, traceComposition } = contexto;
    if (!Number.isFinite(chordRootForClip)) return false;
    const SPB = window.STEPS || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip && clip.durationBars) || 1)));
    const compasBase = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
    // A CONTRATIEMPO (2026-11-03, PLAN-DIEZ F5.3; lector `contratiempo-de-club`: el acorde de techno caía el 100 % en el
    // tiempo, en el 2 y el 4, donde ya están la palmada y el bombo). El acorde con cola del techno contesta al bombo en la
    // «y»: en la del 2 en las caras escasas (el eco lo lleva hasta la del 3) y en las del 2 y el 4 en las que pegan dos
    // veces. El de la «y» del 4 empuja a la barra y, si el acorde cambia en el compás siguiente, ya lo toca.
    const golpes = (Number(golpesPorCompas) === 2) ? [6, 14] : [6];
    const vocesDelCompas = (compas) => {
      const raizDelCompas = (Array.isArray(chordRootPerBarForClip)
        && Number.isFinite(Number(chordRootPerBarForClip[compas])))
        ? Number(chordRootPerBarForClip[compas]) : chordRootForClip;
      // Registro medio: ni compite con el bajo ni se va al brillo que el género no quiere.
      let raiz = Math.round(raizDelCompas);
      while (raiz > 60) raiz -= 12;
      while (raiz < 48) raiz += 12;
      const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, null, null);
      return [raiz, raiz + acorde.tercera, raiz + acorde.quinta];
    };
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const compasAbsoluto = compasBase + compas;
      // En las caras escasas, un golpe cada DOS compases: el silencio es parte del idioma.
      if (golpes.length === 1 && (compasAbsoluto % 2) !== 0) continue;
      const vocesPropias = vocesDelCompas(compas);
      const vocesQueVienen = compas + 1 < compases ? vocesDelCompas(compas + 1) : null;
      const cambia = vocesQueVienen && vocesQueVienen[0] !== vocesPropias[0];
      for (const paso of golpes) {
        const voces = (cambia && paso >= SPB - 2) ? vocesQueVienen : vocesPropias;
        const inicio = compas * SPB + paso;
        // Duración corta: lo que suena largo es la COLA del preset, no la nota escrita.
        // Si se escribiera larga, el filtro no cerraría y el acorde taparía el groove. Dos pasos y no tres (10-30, carta
        // de deep-dub: el stab del dub techno berlinés es un golpe de semicorchea larga; el eco hace el resto).
        const duracion = 2;
        const velocidadBase = (paso === golpes[0]) ? 84 : 72;
        voces.forEach((altura, indiceVoz) => {
          const velocidad = Math.max(1, Math.round(velocidadBase * (indiceVoz === 0 ? 1 : 0.86)));
          notas.push(typeof createMidiNote === 'function'
            ? createMidiNote(altura, inicio, duracion, velocidad)
            : { pitch: altura, startStep: inicio, durationSteps: duracion, velocity: velocidad, selected: false });
        });
      }
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    midiClip.length = compases * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'TechnoChordTail', role: 'acorde' });
    return true;
  }

  // EL ARPEGIO DE HOUSE (2026-10-21, el usuario: «el house cara progressive no parece en absoluto progressive»). Las
  // once caras pedían `bancos.arp` y la pista no existía (composer-track-blueprints la crea ahora). Solo ESCRIBE en
  // las caras que declaran `arpegio: true` (progressive, melodic-house, peak, dark), con la firma por receta del
  // arp de trance (progressive: corcheas con aire); en las demás la pista descansa en vez de caer a la frase
  // genérica anti-silencio. Knob: window.HOUSE_ARPEGIO = false.
  function generarArpDeHouse(midiClip, contexto) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    // La progresión por compás viaja entera al arp de trance: es él quien hace el voice-leading.
    const { chordRootForClip, chordRootPerBarForClip } = contexto;
    if (receta.arpegio === true && Number.isFinite(chordRootForClip)
        && generarArpTrance(midiClip, Object.assign({}, contexto, { chordRootPerBarForClip }))) return true;
    midiClip.notes = [];
    midiClip.modifiedAt = Date.now();
    contexto.traceComposition({ generator: "ArpDeHouse", role: "reposo-sin-arpegio" });
    return true;
  }

  // LA MANO DEL TECLISTA SE QUEDA DONDE ESTÁ (2026-11-03, PLAN-DIEZ 4.3; lector `conduccion`: el stab de house movía
  // 4,2-4,6 semitonos por voz y trasladaba el bloque entero en un tercio de los cambios, deep y techhouse igual). Cada
  // acorde iba en fundamental sobre su raíz plegada a 55-66: de Fa a Do a Sol el bloque baja una cuarta y sube una
  // quinta, y eso suena a preset. El organista de house deja la nota común donde está y mueve las demás por grado: la
  // misma conducción del comping de jazz (voice-leading.js), con memoria por compás absoluto para que siga entre clips.
  // Las notas del acorde (7.ª y 9.ª incluidas) son las mismas: solo cambia la octava de cada una. Sin semitonos en todo
  // el registro, que en un acorde picado es un voicing roto. CENTRO FIJO de la pista (Mi4): el primer compás de un clip
  // escrito antes que su vecino no tiene acorde anterior, y con el centro de su propia fundamental cada raíz caía en su
  // sitio —el salto volvía en cada arranque de clip—; con un centro común todos los acordes se colocan alrededor de la
  // misma mano, se escriban en el orden que se escriban. Reescribe `acorde` en su sitio.
  function conducirElStab(trackId, acorde, compasAbsoluto) {
    const voicing = window.UtilesDeClipMidi.voicingConducido(trackId, acorde, { min: 55, max: 79, centro: 64, barAbs: compasAbsoluto, sinSemitonos: true });
    if (Array.isArray(voicing) && voicing.length >= 3) acorde.splice(0, acorde.length, ...voicing);
  }

  // EL STAB QUE EMPUJA (2026-11-03, PLAN-DIEZ F5.3; lector `contratiempo-de-club`: el golpe del 14 sonaba en el 63-100 %
  // de las «y», pero el acorde nuevo no llegaba NUNCA antes de la barra —anticipo armónico 0 en house, deep y tech house—).
  // El teclista de house y de garage adelanta el cambio: en la «y» del 4 ya toca el acorde que viene, y el 1 siguiente
  // lo confirma. Solo donde el acorde CAMBIA y el compás siguiente está en este clip (el clip recorta en su borde).
  //   · patrón con golpe en el 14 o el 15 (órgano a contratiempo, anticipado, garage): ese golpe lleva el acorde que viene;
  //   · cara de acordes LARGOS (`stab.dur` ≥ 4: la sábana de progressive, el acorde tenido de deep): un empujón corto en
  //     el 14 con el acorde que viene, que llega a la barra, sin quitarle el 1 al compás siguiente;
  //   · el resto (el riff piano-house en 0-3-7-10-12) tiene su síncopa en otra parte y no se toca.
  // EL STAB ESCRIBE DENTRO DEL TOPE DE SU PAPEL (2026-11-05, F3; el usuario eligió escribir dentro del tope). El director
  // de frase deja 5 golpes al que acompaña y 3 al que responde y borraba el resto por puntuación (house peak: 1.707 notas
  // por canción). Aquí se elige el patrón: el golpe con el que abre, luego los contratiempos —la seña del stab de house—
  // y después el resto; si responde, la segunda mitad del compás primero. El golpe que empuja (14-15) es un contratiempo.
  function patronDentroDelTope(patron, golpesMaximos) {
    if (!Array.isArray(patron) || !Number.isFinite(golpesMaximos) || patron.length <= golpesMaximos) return patron;
    const responde = golpesMaximos <= 3;
    const peso = (paso, indice) => (indice === 0 && !responde ? -100 : 0) + ((paso % 4) === 2 ? -50 : 0) + (responde && paso >= 8 ? -30 : 0) + paso / 100;
    return patron.map((paso, indice) => ({ paso, peso: peso(paso, indice) }))
      .sort((a, b) => a.peso - b.peso).slice(0, golpesMaximos).map((entrada) => entrada.paso).sort((a, b) => a - b);
  }

  function golpesDelStab({ acordesDelClip, patron, durDeLaCara, seed, pasosPorCompas, mkStab }) {
    const notas = [];
    const firmaDelAcorde = (acorde) => [...new Set(acorde.map((altura) => ((altura % 12) + 12) % 12))].sort((a, b) => a - b).join('.');
    const cambiaAlSiguiente = (bar) => bar + 1 < acordesDelClip.length
      && firmaDelAcorde(acordesDelClip[bar].acorde) !== firmaDelAcorde(acordesDelClip[bar + 1].acorde);
    const patronEmpuja = patron.some((paso) => paso >= pasosPorCompas - 2);
    const caraDeAcordeLargo = durDeLaCara !== null && durDeLaCara >= 4;
    for (let bar = 0; bar < acordesDelClip.length; bar += 1) {
      const { acorde, vocesDeColor, compasAbsolutoStab, claseNovenaFueraDelFuerte } = acordesDelClip[bar];
      const acordeQueViene = cambiaAlSiguiente(bar) ? acordesDelClip[bar + 1].acorde : null;
      const off = bar * pasosPorCompas;
      const dadoDelStab = window.Semillas ? window.Semillas.azar('house-stab', bar, String(seed) + window.Semillas.salDeLaSesion()) : Math.random;   // F5.2: sembrado por compás
      for (let i = 0; i < patron.length; i += 1) {
        const paso = patron[i];
        // Respiración: algún golpe se cae (~12%), nunca el primero del compás.
        if (i > 0 && dadoDelStab() < 0.12) continue;
        const acento = paso === patron[0] || paso % 4 === 2;
        // Staccato 1 step; el golpe final del compás a veces sostiene 2 (release del órgano).
        const dur = durDeLaCara !== null ? durDeLaCara : ((paso >= pasosPorCompas - 3 && dadoDelStab() < 0.4) ? 2 : 1);
        const velBase = acento ? 88 : 74;
        const vocesDelGolpe = (acordeQueViene && paso >= pasosPorCompas - 2) ? acordeQueViene : acorde;
        const enElFuerte = paso % Math.floor(pasosPorCompas / 2) === 0 && vocesDelGolpe === acorde;
        for (let voz = 0; voz < vocesDelGolpe.length; voz += 1) {
          const velocidadDelGolpe = velBase + voz - Math.round(dadoDelStab() * 6);
          if (enElFuerte && claseNovenaFueraDelFuerte !== null && claseNovenaFueraDelFuerte !== undefined
              && ((vocesDelGolpe[voz] % 12) + 12) % 12 === claseNovenaFueraDelFuerte) continue;
          const notaDelStab = mkStab(vocesDelGolpe[voz], off + paso, dur, velocidadDelGolpe);
          // Cada voz del acorde con su sitio: la raíz al centro, el color abriéndose a los lados.
          if (vocesDeColor !== null) notaDelStab.panEspacial = window.FormaDelMaterial.panDeVozHouse(voz, compasAbsolutoStab);
          notas.push(notaDelStab);
        }
      }
      if (acordeQueViene && !patronEmpuja && caraDeAcordeLargo) {
        // El empujón no tira dados: los golpes de siempre salen idénticos, solo se añade este.
        for (let voz = 0; voz < acordeQueViene.length; voz += 1) notas.push(mkStab(acordeQueViene[voz], off + pasosPorCompas - 2, 2, 78 + voz));
      }
    }
    return notas;
  }

  // EL CARÁCTER DE CADA INVITADO (2026-12-09): de alma sobre una banda, house, deep y tech house comparten casi todos los
  // patrones de sus caras (2-6-10-14, 2-10) y sonaban igual en 2 de cada 3 canciones aunque cada uno tomara la suya.
  // Lo que los separa en la pista es el acorde: deep, grave y largo con séptima y novena; tech house, agudo, seco y sin
  // tercera. Solo con `generoDelAlma`: el house de verdad sigue como estaba.
  const CARACTER_DEL_STAB_INVITADO = {
    deephouse: { registro: [48, 59], voces: 2, duracion: 1.6 },
    techhouse: { registro: [60, 71], sinTercera: true, duracion: 0.6 },
  };
  function caracterDelStabInvitado(generoDelAlma) {
    return { registro: [55, 66], duracion: 1, ...(CARACTER_DEL_STAB_INVITADO[generoDelAlma] || {}) };
  }
  // Duración en pasos de la cara (null si la cara no trae pasos), estirada o encogida por el carácter del invitado.
  function duracionDelStabInvitado(durDeLaCara, caracter, pasosPorCompas) {
    const base = Number.isFinite(durDeLaCara) ? Math.max(1, Math.min(pasosPorCompas, Math.round(durDeLaCara || 1))) : null;
    return caracter.duracion === 1 ? base : Math.max(1, Math.min(pasosPorCompas, Math.round((base || 1) * caracter.duracion)));
  }

  // EL STAB TAMBIÉN ESQUIVA A QUIEN CANTA (2026-12-28, lector roce: deep house «lounge», lead+synth_stab con roce tenido en
  // 8 de 38 compases). Los acordes tenidos, el colchón y la rítmica ceden a la melodía desde agosto; el stab de la cara no
  // miraba a nadie. Espiado: el vibráfono sostiene la 9.ª (Mi4, ocho pasos) y el golpe del 10 —acorde de cuatro pasos—
  // pone la 3.ª menor una novena menor encima (Fa5); sobre el iv prestado el gancho tiene el Sol4 pegado al La♭4 del
  // stab. Es acompañamiento picado contra una nota larga: cede el stab, con la regla de los acordes (la voz que muerde
  // tenida se calla en ese golpe si le quedan tres; si no, entra muy floja) y con las alturas que suenan, no la clase:
  // el m9 de la cara vive de la 9.ª y la 7.ª contra la melodía, y solo se quita la mordida de semitono o novena menor.
  // El sello es el de todos: si el gancho llega después que el stab, el mantenimiento lo reescribe (run-bar-maintenance).
  // Medido: lounge 8 → 0 de 38 compases; solo cambian esos ocho. LÍMITE, espiado en la cara «deep»: allí el stab se escribe
  // en Do3-Fa4 y una pasada posterior lo sube una octava; la novena menor contra el Mi♭5 del gancho nace después de este
  // esquive, que no la ve (6 de 61 compases, igual que antes: por debajo del umbral del lector). Queda sin resolver.
  function stabEnSuCapaQueEsquivaAQuienCanta(notas, { midiClip, clip, trackId, pasosPorCompas }) {
    // En la octava de su capa al escribir (2026-11-05, F2): la misma regla que el pliegue, que ya solo comprueba. Antes
    // del esquive: la mordida se mira con el registro ya puesto.
    if (window.AcabadoSaneoYRegistro?.colocarEnSuCapa) window.AcabadoSaneoYRegistro.colocarEnSuCapa(notas, trackId);
    const esquivar = window.RitmicasDeGenero && window.RitmicasDeGenero.esquivarAQuienCanta;
    if (typeof esquivar !== 'function') return notas;
    const esquive = esquivar(notas, { trackId, compasInicial: Math.max(0, Math.round(Number(clip.startBar) || 0)), pasosPorCompas });
    midiClip.__esquivaMelodia = true;
    midiClip.__esquiveDeLeadVersion = esquive.version;
    return esquive.notas;
  }

  function generarStabHouse(midiClip, contexto) {
    const { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    // Con `generoDelAlma` (máquina del alma) el patrón de reserva también es del invitado (12-09).
    const desvioDelAlma = contexto.generoDelAlma ? [...String(contexto.generoDelAlma)].reduce((suma, letra) => suma + letra.charCodeAt(0), 0) : 0;
    const songVar = ((((Number(state.autoComposerSongVariant) || 0) + desvioDelAlma) % 1000) + 1000) % 1000;
    // Patrones rítmicos del stab (por canción): offbeat de órgano, síncopa
    // piano-house, y el anticipado garage.
    const PATRONES_STAB = [
      [2, 6, 10, 14],           // offbeat clásico (organ stab)
      [0, 3, 7, 10, 12],        // riff piano-house (síncopa que camina)
      [3, 6, 11, 14],           // anticipado (empuja las "y")
      [2, 6, 8, 11, 14],        // doble golpe garage
    ];
    // EL STAB ES DE LA CARA (2026-10-21, el usuario: «el house cara progressive no parece en absoluto progressive»).
    // Cada cara de house trae `stab: { pasos, dur }` (progressive: dos acordes LARGOS de 6 pasos en 0 y 8, la sábana
    // de supersaw; deep: dos largos; disco-house: a negras), pero este escritor solo miraba su propia baraja de
    // órgano picado: medido en progressive, 204 notas de un paso en 24 compases, el 2-6-10-14 del house clásico
    // con supersaw. La firma por receta (signature-layers) sí lo leía, este no. Si la cara declara sus pasos, mandan.
    // Knob: window.STAB_DE_LA_CARA = false.
    const stabDeLaCara = window.STAB_DE_LA_CARA === false ? null
      : (contexto.recetaDelAlma ? contexto.recetaDelAlma.stab : (typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}).stab : null));
    const pasosDeLaCara = (stabDeLaCara && Array.isArray(stabDeLaCara.pasos) && stabDeLaCara.pasos.length)
      ? stabDeLaCara.pasos.map((paso) => Math.max(0, Math.min(SPB - 1, Math.round(Number(paso) || 0)))) : null;
    const caracterDelAlma = caracterDelStabInvitado(contexto.generoDelAlma);
    const durDeLaCara = duracionDelStabInvitado(pasosDeLaCara ? Number(stabDeLaCara.dur) : null, caracterDelAlma, SPB);
    const patron = pasosDeLaCara || PATRONES_STAB[songVar % PATRONES_STAB.length];
    const esMenor = /minor|phryg|dor|aeol|harmonic/i.test(String(state.autoComposerScale || 'minor'));
    const mkStab = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    const notas = [];
    // Primero el acorde de cada compás y después los golpes: el golpe que empuja al compás siguiente necesita saber
    // qué acorde viene (ver golpesDelStab, EL STAB QUE EMPUJA).
    const acordesDelClip = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const raizBar = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar])))
        ? Number(chordRootPerBarForClip[bar]) : chordRootForClip;
      // Registro medio (58-72): el stab pica por encima del bajo, debajo del lead.
      let raiz = raizBar;
      while (raiz > caracterDelAlma.registro[1]) raiz -= 12;
      while (raiz < caracterDelAlma.registro[0]) raiz += 12;
      // Voicing m7/7 (la sonoridad house); la mitad de las canciones añade la 9ª.
      const dHouse = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, esMenor ? 3 : 4, esMenor ? 10 : 11);
      // La quinta también DIATÓNICA: dejarla en `raiz + 7` mientras la tercera se apila de
      // la escala choca a semitono en los grados donde esa tercera sale a 8 — era el racimo.
      // MAJ7 → 6/9 (2026-09-07, ficha de fusión: 34 choques a semitono del stab con bajo, teclas,
      // pad y metales en 120 s). Sobre los grados con séptima MAYOR (III y VII del dórico, IV y
      // I del jónico) la séptima queda a un semitono de la raíz que doblan las demás pistas.
      // El piano de house no toca maj7 ahí: toca 6/9, que es la misma calidez sin el roce.
      const septimaDelStab = (Number(dHouse.septima) === 11) ? 9 : dHouse.septima;
      // EL ACORDE QUE SE REVELA (forma-del-material.js): en house el stab abre con la tríada y suma
      // color por sección. `null` = idea apagada o género sin ella (fusion): el voicing de siempre.
      const compasAbsolutoStab = Math.max(0, Math.round(Number(clip.startBar) || 0)) + bar;
      const vocesQueSeRevelan = (/^(house|deephouse|techhouse)$/.test(String(state.autoComposerGenre || '').toLowerCase())
        && window.FormaDelMaterial) ? window.FormaDelMaterial.vocesDeColorHouse(compasAbsolutoStab) : null;
      // LA SÉPTIMA DE LA CARA NO SE REVELA, SE TIENE (2026-10-30, cartas de idioma: deep «≥60 % de compases con m7/m9»,
      // medido 53-66). Las caras que declaran `stab.septima` (deep, melodic-house) viven del acorde de jazz desde el
      // primer compás —el deep house de Chicago y de Nueva Jersey—; con la tríada en intro y groove el color llegaba en el build. Lo
      // que se sigue revelando por sección es la novena.
      const septimaDeLaCara = Boolean(stabDeLaCara && stabDeLaCara.septima === true);
      const vocesSinColorDelAlma = (vocesQueSeRevelan !== null && septimaDeLaCara) ? Math.max(1, vocesQueSeRevelan) : vocesQueSeRevelan;
      const vocesDeColor = Number.isFinite(caracterDelAlma.voces) ? caracterDelAlma.voces : vocesSinColorDelAlma;
      const acorde = caracterDelAlma.sinTercera ? [raiz, raiz + 7, raiz + 12] : window.UtilesDeClipMidi.sinRocesDeSemitono(vocesDeColor === null
        ? [raiz, raiz + dHouse.tercera, raiz + (dHouse.quinta || 7), raiz + septimaDelStab]
        : [raiz, raiz + dHouse.tercera, raiz + (dHouse.quinta || 7)].concat(vocesDeColor >= 1 ? [raiz + septimaDelStab] : []));
      // LA NOVENA, SOLO SI NO MUERDE (2026-09-04). El usuario lo oyó y lo trajo en una traza:
      // el stab de órgano tocaba 72 y 73 A LA VEZ. La 9ª se añadía a pelo, y sobre una escala
      // de CINCO notas la séptima apilada sale 15 en dos de los cinco grados —simulado sobre
      // la pentatónica menor [0,3,5,7,10]: grados 0 y 7 dan [0,5,10,14,15]—, así que la 9ª
      // caía pegada a ella. Un semitono entre dos pistas es roce, a veces buscado; dentro del
      // mismo acorde es un voicing roto, y suena a error en cualquier género.
      // Se comprueba contra TODAS las voces, no contra la séptima: si mañana cambia el
      // apilado, la regla sigue valiendo. Medido con los RACIMOS de `npm run audita`.
      // NOVENA DIATÓNICA (2026-09-07, ficha de fusión en Fa dórico: el stab sobre el VI (Re)
      // apilaba +14 fijo = Mi, fuera del modo). La novena es el segundo grado por encima de la
      // raíz, no catorce semitonos: se ciñe a la escala viva como la raíz del compás.
      const tonicaDelStab = (Number(state.autoComposerPhraseRoot) || 60) + (Number(state.autoComposerKeyShift) || 0);
      const novena = (typeof window.UtilesDeClipMidi.raizDentroDeLaEscala === 'function') ? window.UtilesDeClipMidi.raizDentroDeLaEscala(raiz + 14, tonicaDelStab) : raiz + 14;
      const quiereNovena = vocesDeColor === null ? (seed % 2) === 0 : vocesDeColor >= 2;
      // …Y DE LA ESCALA QUE SUENA (2026-11-05, F2): raizDentroDeLaEscala parte de la tónica de la frase; la escala viva
      // (la que juzgan FuerteEsAcorde y los lectores) puede ser otra, y la 9.ª caía fuera de ella, a semitono del acorde
      // de chords (house peak: 61 contra 60 en 17 de 69 compases). Si no es de la escala viva, no entra.
      const escalaQueSuena = window.FuerteEsAcorde && typeof window.FuerteEsAcorde.escalaViva === 'function' ? window.FuerteEsAcorde.escalaViva() : null;
      const novenaEnLaEscala = !escalaQueSuena || escalaQueSuena.pcs.has(((novena % 12) + 12) % 12);
      // …Y SOBRE LA 3.ª MENOR, SOLO A CONTRATIEMPO: en un acorde menor la 9.ª queda a medio tono de la 3.ª, que tocan también
      // chords y pad en su registro (house progressive en Si♭m: Do del stab contra Re♭ de chords, 17 de 69 compases).
      // FuerteEsAcorde la subía a la 3.ª en los golpes del 1 y el 3 y la dejaba en los demás: el m9 se oía en las «y».
      // Eso mismo se escribe ahora (golpesDelStab quita la 9.ª de esos dos golpes).
      const novenaRozaLaTercera = Math.abs(((((novena - raiz - dHouse.tercera) % 12) + 12) % 12) - 6) === 5;
      // …Y NUNCA LA NOVENA MENOR (2026-12-22, roces entre voces en house progressive): sobre el v de menor el segundo grado de la
      // escala queda a UN semitono de la raíz (Do-Re♭ en Fa menor) y roza con la raíz que doblan chords y pad. Ahí, m7 a secas.
      const novenaMuerdeLaRaiz = (((novena - raiz) % 12) + 12) % 12 === 1;
      const llevaNovena = quiereNovena && novenaEnLaEscala && !novenaMuerdeLaRaiz && !acorde.some((voz) => Math.abs(voz - novena) === 1);
      if (llevaNovena) acorde.push(novena);
      conducirElStab(trackId, acorde, compasAbsolutoStab);
      acordesDelClip.push({ acorde, vocesDeColor, compasAbsolutoStab, claseNovenaFueraDelFuerte: llevaNovena && novenaRozaLaTercera ? ((novena % 12) + 12) % 12 : null });
    }
    notas.push(...golpesDelStab({ acordesDelClip, patron: patronDentroDelTope(patron, window.AcabadoSaneoYRegistro?.golpesMaximosDelClip?.(clip) ?? 99), durDeLaCara, seed, pasosPorCompas: SPB, mkStab }));
    if (notas.length < 4) return false;
    const notasQueNoMuerden = stabEnSuCapaQueEsquivaAQuienCanta(notas, { midiClip, clip, trackId, pasosPorCompas: SPB });
    midiClip.notes = (typeof window.applySharedPhraseArcToClipNotes === 'function')
      ? window.applySharedPhraseArcToClipNotes(notasQueNoMuerden, {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: SPB, role: 'stab' })
      : notasQueNoMuerden;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'HouseStab', role: 'stab' });
    return true;
  }

  /**
   * EL LEAD DE GOA ES UN RIFF, NO UNA CANCIÓN (2026-10-22, usuario: «mucha melodía tipo composición para banda y poco
   * trance progresivo»). En goa/psytrance la 303 escribe el lead solo si la cara pide `lead: acid`; cuatro de las siete
   * caras de goa (melodic, night, full-on, morning: supersaw o pluck) recibían la melodía genérica —tema que se compone,
   * frases que evolucionan—. El goa de verdad es una SECUENCIA de semicorcheas que se repite y muta por bloques mientras
   * se mueve el filtro: aquí, la figura de la 303 una octava arriba y sin resbalón, con el timbre de la cara.
   * Medido (melodic, 24 compases): ritmos distintos 12 → 3, la figura vuelve a los 4 compases 35 % → 75 %.
   * Devuelve las opciones de generarLinea303, o null si el lead no lleva secuencia. Knob: GOA_LEAD_SECUENCIA = true (desde el 10-25).
   */
  function opcionesDeLaSecuenciaDelLead(genero, leadDeCara) {
    // LA CARA DE TECH HOUSE CUYA VOZ ES LA 303 (2026-12-06, juez de caras, techhouse:acido-con-filo: su carta es la línea
    // 303 en semicorcheas con resbalones, 8-16 notas por compás, y con el timbre `acid` cantaba las frases del banco de
    // tech house: cinco notas, una de ellas de tres negras). Solo la cara que declara `linea303`; el resto de tech house
    // sigue con su banco. Una octava sobre el registro de la 303 de acid (Mi2-Mi3): ahí abajo ya está el sub de la cara.
    if (genero === 'techhouse') {
      const recetaDeTechHouse = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      return recetaDeTechHouse.linea303 === true ? { octavasArriba: 1 } : null;
    }
    if (!leadDeCara || leadDeCara === 'acid') return {};
    // …PERO SE QUEDABA EN LOS HUESOS (2026-10-25, el usuario: «las melodías y frases de goa son como muy simples… han de ser
    // más orgánicas como edm»). Medido con el arnés: el lead de goa melodic recorría 4 alturas en un ámbito de 4 semitonos por
    // frase de 8 (psy 9-16 y 15-25, trance 10-13, edm 11-15). Sin la secuencia, la cara toca el banco de frases de goa
    // (goa-rolling-303, goa-morph-lead…: secuencias frigias que suben y caen, no la melodía de banda): 14 alturas, 8 clases,
    // 21 semitonos, 39 dibujos de 2 compases. La secuencia queda detrás del knob: GOA_LEAD_SECUENCIA = true.
    if (genero === 'goa' && window.GOA_LEAD_SECUENCIA === true) return { octavasArriba: 1, sinResbalon: true };
    return null;
  }

  // EL 303 DEL GOA SE ESTIRA (2026-10-25, el usuario: «lo que me raya es el lead acid… alargando más sus notas lo
  // podíamos volver mucho más goa»). Medido en goa forest: el lead del 303 salía con 2-3 pasos de mediana y huecos de
  // 4 detrás de cada figura — la secuencia escribe notas que se alargan sobre los pasos apagados, pero la cadena de
  // acabado ralea y recorta después y nadie vuelve a ligar. En el goa de los 90 la 303
  // CANTA: cada nota aguanta hasta la siguiente y el filtro (genre-synth-character.js) hace el resto. Va al final de
  // la cadena; cada nota llega a la siguiente, como mucho 8 pasos (lo que queda detrás es silencio de frase de verdad).
  function ligarElAcidoDeGoa(clip) {
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'goa') return;
    if (String(clip && clip.trackId || '').toLowerCase() !== 'lead') return;
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    if (receta.lead !== 'acid') return;
    const midiDelLead = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiDelLead || !Array.isArray(midiDelLead.notes) || midiDelLead.notes.length < 2) return;
    const pasosDelClip = Math.max(16, Number(midiDelLead.length) || 0);
    const ordenadas = midiDelLead.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    for (let indice = 0; indice < ordenadas.length; indice += 1) {
      const nota = ordenadas[indice];
      const inicio = Number(nota.startStep) || 0;
      let siguienteInicio = pasosDelClip;
      for (let j = indice + 1; j < ordenadas.length; j += 1) {
        const otroInicio = Number(ordenadas[j].startStep) || 0;
        if (otroInicio > inicio) { siguienteInicio = otroInicio; break; }
      }
      const hastaLaSiguiente = Math.min(8, siguienteInicio - inicio);
      if (hastaLaSiguiente > (Number(nota.durationSteps) || 1)) nota.durationSteps = hastaLaSiguiente;
    }
  }

  // LAS DOS 303 DE ACID SE TURNAN (2026-11-10). El mapa de acid da el preset «acid» al `arp` (AcidLine303) y a
  // `instrument` (AcidSequenceGenerator): dos secuencias independientes, de dos generadores, en registros que se
  // solapan (45-64 y 41-71). Medido en las grabaciones del arnés: sonaban juntas en 42-44 de 96 compases, unas 20
  // notas de 303 por compás — la queja de fondo del usuario con acid («mucho líder, muchos sonidillos, muy puy puy»).
  // En el género son dos máquinas que se contestan, no dos que hablan a la vez: por bloques de cuatro compases (el
  // mismo bloque en que se repite la frase de la 303) toca una y la otra calla; qué máquina abre lo decide la canción.
  // En el pico y el drop suenan las dos: ahí la canción suma. Solo cuando las DOS pistas llevan el timbre «acid»; si
  // la cara le da otro a una de ellas, ya son dos instrumentos y no se toca nada.
  const COMPASES_POR_TURNO_DE_303 = 4;
  const PISTAS_DE_303 = ['arp', 'instrument'];
  function turnarLas303DeAcid(clip) {
    const pista = String((clip && clip.trackId) || '').toLowerCase();
    if (!PISTAS_DE_303.includes(pista)) return false;
    const estado = window.state || {};
    if (String(estado.autoComposerGenre || '').toLowerCase() !== 'acid') return false;
    const bancoDe = window.UtilesDeClipMidi && window.UtilesDeClipMidi.bancoEfectivoDePista;
    if (typeof bancoDe !== 'function' || !PISTAS_DE_303.every((una) => String(bancoDe(una) || '').toLowerCase() === 'acid')) return false;
    const midiDelClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiDelClip || !Array.isArray(midiDelClip.notes) || !midiDelClip.notes.length) return false;
    const pasosPorCompas = window.STEPS || 16;
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const tocaEnElCompas = (compasAbsoluto) => {
      const compasMusical = typeof window.normalizarCompasAlRelojMusical === 'function'
        ? window.normalizarCompasAlRelojMusical(compasAbsoluto) : compasAbsoluto;
      let fase = '';
      // La fase se pregunta con el compás del clip tal cual: getAutoComposerPhaseAtBar ya lo lleva ella al reloj musical.
      try { fase = String((typeof window.getAutoComposerPhaseAtBar === 'function' && (window.getAutoComposerPhaseAtBar(compasAbsoluto) || {}).key) || ''); } catch (e) { fase = ''; }
      if (/^(peak|drop|climax|final)$/.test(fase)) return true;
      const turno = (Math.floor(compasMusical / COMPASES_POR_TURNO_DE_303) + cancion) % 2;
      return PISTAS_DE_303[turno] === pista;
    };
    const lasQueSuenan = midiDelClip.notes.filter((nota) => tocaEnElCompas(compasInicial + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas)));
    if (lasQueSuenan.length === midiDelClip.notes.length) return false;
    // El sello del patrón de la 303 va en la LISTA (generarLinea303): se pasa a la nueva, o el fraseo del solista la reescribiría.
    if (midiDelClip.__patronDe303 === midiDelClip.notes) midiDelClip.__patronDe303 = lasQueSuenan;
    midiDelClip.notes = lasQueSuenan;
    midiDelClip.modifiedAt = Date.now();
    return true;
  }

  window.ElectronicaQuePulsa = {
    turnarLas303DeAcid,
    ligarElAcidoDeGoa,
    opcionesDeLaSecuenciaDelLead,
    generarStabHipnotico,
    generarLinea303,
    velocidadDeArpConForma,
    generarArpTrance,
    generarAcordeDeTechnoConCola,
    generarStabHouse,
    generarArpDeHouse,
  };
})();

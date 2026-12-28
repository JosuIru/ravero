/**
 * INGRAVIDEZ · SOSTENIDOS, ECO EN EL LEAD Y SANEO DE ROCES
 * ============================================================================
 * Las tres piezas que acompañan a la frase fantasmal (`ingravidez-frase-fantasmal.js`):
 * el colchón de notas tenidas, el eco del fantasma cuando quien canta es el `lead`, y el
 * saneo que separa las voces que se rozan al final.
 *
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14 (no reescrito: el cuerpo es el
 * mismo, línea por línea). El monolito iba por 15.608 líneas —×5 en dos meses— y
 * `AUDITORIA-MONOLITO-app-js.md` ya había dibujado el criterio: trocear por
 * RESPONSABILIDAD, y los candidatos naturales son los generadores por familia. Ingravidez
 * es el primero porque era el más grande (≈1.000 líneas) y el más aislado: de todo el
 * scope de aquella IIFE solo necesitaba tres ayudantes, y ninguna de sus funciones llama a
 * otra familia. Sale en DOS archivos y no en uno porque `check:tamano` no deja nacer a
 * nadie con más de 800 líneas — y tenía razón.
 *
 * LOS TRES AYUDANTES que se quedaron en el monolito llegan por `window.UtilesDeClipMidi`:
 * la semilla estable de variante, el acorde diatónico y la pregunta de si la escala tiene
 * tercera menor. Se resuelven en el momento de la llamada, así que el orden de los
 * `<script>` da igual.
 *
 * `traceComposition` NO es uno de esos ayudantes: viene dentro del `contexto` que pasa
 * quien llama, igual que antes.
 */
(function() {
  'use strict';

  function generarSostenidosIngravidez(midiClip, contexto) {
    // chordRootPerBarForClip POR FIN CONSUMIDO (2026-08-05): el caller lo pasaba desde
    // el 08-04 y esta función no lo destructuraba — cada capa congelaba el acorde del
    // MOMENTO en que se escribió su clip, y chords/strings escritos en momentos
    // distintos quedaban sosteniendo armonías distintas (medido con género fijo:
    // chords E5 contra strings D#4, 32 pasos de 9ª menor — el 29.5 % de choque de
    // ingravidez). La misma clase de bug que el colchón gitano, dos veces.
    const { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    const esChords = trackLower === 'chords';
    const esStringsCapa = trackLower === 'strings';
    // chords: registro MEDIO (era 72+ "alto campanil" de cuando chords=glass —
    // el acorde del clímax subía a 84-96 = LOS CASCABELES repetidos cazados con
    // censo de pitches; ahora chords=pad y vive abajo). strings medio; pad medio.
    // REPARTO REAL DE REGISTROS (2026-08-13, decisión del usuario: "domar a medias").
    // Las tres ventanas iban casi solapadas (48-60/50-62/56-68) → medido 54% del
    // tiempo con 3+ voces en la MISMA octava (hasta 7 alturas): turbidez de arreglo.
    // Ahora cada capa tiene su piso: pad abajo (44), chords en medio (52), strings
    // arriba (62) — la niebla sigue siendo niebla, pero en tres alturas distintas.
    const low = esChords ? 52 : (esStringsCapa ? 62 : 44);
    const high = low + 12;
    const plegarABanda = (n) => { let p = n; while (p > high) p -= 12; while (p < low) p += 12; return p; };
    const raizDeCompas = (bar) => {
      const porCompas = Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar]))
        ? Number(chordRootPerBarForClip[bar]) : chordRootForClip;
      return plegarABanda(porCompas);
    };
    const baseN = plegarABanda(chordRootForClip);
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    // El clip entero, no 8 (la mitad ciclada desfasaba capas — la lección del gitano).
    const genBars = Math.min(clipBars, 16);
    // LAS CAPAS SOSTENIDAS, EN ESCALA (2026-08-13, "domar a medias"): los intervalos
    // fijos [0,7,12,3,5] sobre las escalas exóticas que ingravidez rota (arabic/
    // japanese/hungarian) metían el b3 u otra clase FUERA del modo — y una tenida
    // fuera contra la tenida en-escala de la capa vecina es 2ª menor sostenida a
    // plena voz (29% audible medido). El roce DELIBERADO del género (la voz fantasma
    // del GHOST_RUB, floja) se conserva: esto solo cuantiza el colchón principal.
    const snapSusAEscala = (() => {
      if (typeof window.quantizeToGenreScale !== 'function') return (p) => p;
      try {
        const perfilSus = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
        const intervalosSus = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(perfilSus) : null;
        if (!Array.isArray(intervalosSus) || !intervalosSus.length) return (p) => p;
        const tonicaSus = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
        return (p) => window.quantizeToGenreScale(Math.round(Number(p) || 60), tonicaSus, intervalosSus);
      } catch (e) { return (p) => p; }
    })();
    const mkSus = (p, st, d, v) => {
      // PLIEGUE, NO CLAMP (2026-09-07, ficha de órbita: strings con 21 de 34 notas fuera de
      // escala, todas en el 76). El techo se aplicaba con Math.min DESPUÉS de cuantizar: las
      // cuerdas viven en [62,74] y suman +12 y +19, así que la quinta y la octava altas
      // aterrizaban en un Mi fijo (76) fuera del modo —en Fa eólico, la sensible sostenida
      // un compás entero contra Fa y Mib—. Y lo mismo en chords y pad cuando la ola llena
      // apila la octava. Plegar por octavas conserva la clase de la escala; el clamp la
      // sustituía por la nota que tocase en el borde ([[clamps-y-suelos-resucitan]]).
      let pAjustado = snapSusAEscala(p);
      while (pAjustado > 76) pAjustado -= 12;
      while (pAjustado < 36) pAjustado += 12;
      return typeof createMidiNote === 'function'
        ? createMidiNote(pAjustado, st, d, v)
        : { pitch: pAjustado, startStep: st, durationSteps: d, velocity: v, selected: false };
    };
    const susNotes = [];
    // CADA CAPA SOSTIENE SU NOTA DE LA TRÍADA (2026-08-14, segunda mano de la doma).
    // El pool común [0,7,12,3,5] con semilla POR CAPA dejaba a dos capas sosteniendo
    // grados VECINOS de la escala (maratón: D#5 vs E5, 29% de roce audible — la
    // primera mano solo curó el caso fuera-de-escala). Voicing repartido por pisos:
    // pad=raíz/octava (el suelo), chords=tercera diatónica (el color), strings=quinta
    // (el aire) — tríada abierta entre TRES registros, semitono entre capas imposible.
    const terceraSus = (typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function')
      ? (Number(window.UtilesDeClipMidi.acordeDiatonicoDesde(48, window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale) ? 3 : 4, 10).tercera) || 3)
      : 3;
    const INTERVALOS = esChords ? [terceraSus, 0, terceraSus]
      : (esStringsCapa ? [7, 12, 7] : [0, 12, 0]);
    const clipBaseBar = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const _olaSleep = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode());
    const _orbitaMode = (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode());
    for (let bar = 0; bar < genBars; bar += 1) {
      // OLEADA ÉPICA de 8 compases (por posición ABSOLUTA → coherente entre capas):
      // crece 0→1 hacia el compás 7 (clímax) y el 8 calla (retirada antes de la
      // siguiente ola). El "épico" es el ARCO, no el volumen plano.
      const olaPos = (clipBaseBar + bar) % 8;
      // MODO SUEÑO: sin oleada épica — nivel suave y CONSTANTE (no se dispara el
      // clímax ola>0.7 ni el voicing "trailer"), el colchón respira sin subir y
      // bajar de forma que saque del duermevela. Ver ingravidez-sleep-mode.js.
      let ola = _olaSleep ? 0.28 : (olaPos === 7 ? 0 : olaPos / 6); // 0..1 en compases 0-6, retirada en el 7
      let retiradaOla = !_olaSleep && olaPos === 7;
      // LA APERTURA DE SUEÑO (2026-10-25, «¿le falta un poco de épica?»): una vez por canción el colchón
      // se ensancha despacio sin pasar de 0,68 —el voicing «trailer» de ola > 0,7 no se dispara nunca—.
      // Ver apertura-de-sueno.js.
      const aperturaDelCompas = (_olaSleep && window.AperturaDeSueno) ? window.AperturaDeSueno.en(clipBaseBar + bar) : 0;
      if (aperturaDelCompas > 0) ola = 0.28 + aperturaDelCompas * 0.4;
      // ÓRBITA ("le falta ir en conjunto"): el colchón deja su ola propia de 8 y
      // sigue el RELOJ MAESTRO de 16 (orbita-mode helpers) — crece con el riser y
      // los hats y abre pleno en el bloom con el coro. El pre-drop retira el último
      // golpe de ritmo, pero no debe vaciar las capas armónicas durante un compás.
      if (!_olaSleep && _orbitaMode
          && typeof window.orbitaWave01AtBar === 'function') {
        const compasAbsOla = clipBaseBar + bar;
        retiradaOla = window.orbitaIsPreDropBar(compasAbsOla);
        ola = retiradaOla ? 0 : (window.orbitaIsBloomBar(compasAbsOla) ? 1 : window.orbitaWave01AtBar(compasAbsOla) * 0.85);
      }
      // Respiración (menos probable cerca del clímax). En sueño no puede vaciar
      // clips enteros: la hipnosis necesita una cama continua, no agujeros negros.
      // La variación puede retirar un compás en otros modos. En Orbita mantenemos
      // una cama continua: los cortes rítmicos ya se aplican al último beat.
      if (!_olaSleep && !_orbitaMode && ola < 0.6 && ((seed >> (bar % 5)) + bar) % 3 === 0) continue;
      if (retiradaOla && trackLower !== 'pad' && !_orbitaMode) continue;
      // EL BREAK SE VACÍA DE VERDAD (2026-09-23, lector `dramaturgia`: SIN-RESPIRO, el break con las
      // mismas 3,0 voces que el groove). La ola respira dentro de cada clip, pero ningún bloque de la
      // canción bajaba: el viaje no tenía valle antes del pico. En el break quedan el colchón y la voz;
      // las cuerdas y las teclas vuelven con el build. Ni sueño (cama continua) ni órbita (su ritual).
      if (!_olaSleep && !_orbitaMode
          && (esStringsCapa || trackLower === 'keys') && typeof window.getAutoComposerPhaseAtBar === 'function') {
        const faseDelCompas = window.getAutoComposerPhaseAtBar(clipBaseBar + bar);
        if (faseDelCompas && faseDelCompas.key === 'break') continue;
      }
      const off = bar * SPB;
      const iv = INTERVALOS[(seed + bar) % INTERVALOS.length];
      // FLOTA, NO MARCHA (2026-09-23, lector `fraseo`: strings 92 % en tiempo fuerte, rigidez 68).
      // Las entradas caían siempre en negra (0/4/8): una marcha lenta, no ingravidez. Ahora entran
      // también entre pulsos (3, 6, 10) — la nota que aparece sin que se note cuándo. En sueño se
      // queda como estaba (allí el pulso quieto es lo que duerme).
      const flota = !_olaSleep;
      const entradas = flota ? [0, 3, 6, 10] : [0, 4, 8];
      const entrada = ola > 0.7 ? 0 : entradas[(seed + bar * 2) % entradas.length];
      const velBase = Math.round(34 + ola * 24 + ((seed + bar) % 8));
      // MODO SUEÑO: SOSTÉN/legato suave — la nota cruza APENAS el compás (×1.15), un
      // empalme tenue que da continuidad sin dejar una disonancia colgando sobre el
      // cambio de acorde (eso conmovía/desvelaba). Para dormir. Ver ingravidez-sleep-mode.js.
      const durSus = _olaSleep ? (Math.round(SPB * 1.15) - entrada) : (SPB - entrada);
      // SE PLIEGA EL GOLPE ENTERO (2026-09-07, segunda ficha de órbita tras quitar el clamp:
      // chords con racimos 62+63 en el golpe [62,63,74]). Plegar cada voz por su cuenta
      // bajaba la octava alta a un semitono de la fundamental; si la pila no cabe bajo el
      // techo, baja entera y conserva sus distancias (misma lección que en
      // aplicarPliegueRegistroLead).
      let baseCompas = raizDeCompas(bar);
      // LA VOZ QUE SE ABRE NO MUERDE A LA TRÍADA (2026-12-28, barrido: semitono tenido entre pad, chords y cuerdas). Cada capa
      // sostiene su nota de la tríada y el acorde abierto le sumaba SU quinta: sobre la quinta sale la novena, que en menor queda
      // a un semitono de la tercera de los chords (sol contra la bemol) y en los modos con segunda menor, de la raíz del pad;
      // sobre la tercera sale la séptima mayor, que muerde la raíz doblada encima (do sostenido contra re). Un compás entero,
      // a plena voz. Donde muerde, se abre a la raíz; donde no, se queda.
      const raizEnEscala = snapSusAEscala(baseCompas), terceraEnEscala = snapSusAEscala(baseCompas + terceraSus);
      const vozAbierta = snapSusAEscala(baseCompas + iv + 7);
      const semitonoEntre = (una, otra) => [1, 11].includes((((una - otra) % 12) + 12) % 12);
      const muerdeLaTriada = !_olaSleep && !_orbitaMode
        && (semitonoEntre(vozAbierta, raizEnEscala) || semitonoEntre(vozAbierta, terceraEnEscala));
      const vozQueAbre = muerdeLaTriada && iv % 12 !== 0 ? 12 - iv : 7;
      const alturaDeLaPila = ola > 0.7 ? (esStringsCapa ? 19 : 12) : 7;
      while (baseCompas + iv + alturaDeLaPila > 76 && baseCompas + iv - 12 >= 36) baseCompas -= 12;
      susNotes.push(mkSus(baseCompas + iv, off + entrada, durSus, velBase));
      // CLÍMAX (compases 5-6 de la ola): voicing AMPLIO de quintas abiertas
      // (root+7+12, y +19 en strings/cello) — el acorde "trailer".
      // Con `flota`, el acorde abierto se ABRE voz a voz (1, 3 y 5 pasos después) en vez de caer en bloque.
      if (aperturaDelCompas >= 0.5) {
        // El cielo abierto: la misma tríada en más aire. Las cuerdas no se mueven y abren quinta arriba y
        // octava abajo (entrando una tras otra): para meter la octava ARRIBA bajo el techo de sueño (Mi5) la
        // pila entera tenía que bajar, y el cielo se hundía en vez de abrirse. El acorde del medio suma su
        // quinta y el pad hunde el suelo una octava.
        const abiertaDesde = (retraso) => off + entrada + retraso;
        const duracionAbierta = (retraso) => Math.max(1, durSus - retraso);
        if (esStringsCapa) {
          susNotes.push(mkSus(baseCompas + iv + 7, abiertaDesde(2), duracionAbierta(2), Math.round(velBase * 0.6)));
          if (baseCompas + iv - 12 >= 48) susNotes.push(mkSus(baseCompas + iv - 12, abiertaDesde(5), duracionAbierta(5), Math.round(velBase * 0.5)));
        } else if (esChords) {
          susNotes.push(mkSus(baseCompas + iv + 7, abiertaDesde(3), duracionAbierta(3), Math.round(velBase * 0.65)));
        } else if (baseCompas + iv - 12 >= 36) {
          susNotes.push(mkSus(baseCompas + iv - 12, abiertaDesde(0), duracionAbierta(0), Math.round(velBase * 0.6)));
        }
      } else if (ola > 0.7) {
        const abre = (retraso) => (flota ? retraso : 0);
        susNotes.push(mkSus(baseCompas + iv + vozQueAbre, off + abre(1), SPB - abre(1), Math.round(velBase * 0.8)));
        susNotes.push(mkSus(baseCompas + iv + 12, off + abre(3), SPB - abre(3), Math.round(velBase * 0.65)));
        if (esStringsCapa) susNotes.push(mkSus(baseCompas + iv + 12 + vozQueAbre, off + abre(5), SPB - abre(5), Math.round(velBase * 0.5)));
      } else if ((seed + bar) % 4 === 1) {
        // Segunda voz ocasional (quinta), aún más suave, fuera del clímax.
        susNotes.push(mkSus(baseCompas + iv + vozQueAbre, off + entrada + 2, SPB - entrada - 2, 30));
      }
    }
    if (_olaSleep && susNotes.length === 0) {
      const motion = (typeof window.getIngravidezSleepMotion === 'function')
        ? window.getIngravidezSleepMotion(Number(clip && clip.startBar) || 0)
        : { breath: 1, droneDegree: 0 };
      let p = baseN + Number(motion.droneDegree || 0);
      while (p > high) p -= 12;
      while (p < low) p += 12;
      susNotes.push(mkSus(p, 0, Math.max(SPB, genBars * SPB - 1), Math.round(26 * Number(motion.breath || 1))));
    }
    // DERIVA ESTÉREO DEL COLCHÓN (2026-09-18, medido en el WAV de sueño: corrLR 0,944 global
    // y 0,99 en la banda que manda). Los graves son mono y deben serlo, pero las tres capas
    // sostenidas estaban CLAVADAS en su paneo de rol (pad +0,30, chords −0,10, strings −0,30):
    // un campo estéreo inmóvil. En música para dormir el espacio no lo da el brillo —que aquí
    // está apagado a propósito, ver ingravidez-sleep-mode.js— sino que el campo RESPIRE.
    // Cada capa flota alrededor de su sitio con un período larguísimo (11 compases al tempo
    // casi parado de sueño son minutos) y las tres van desfasadas 120°, así que nunca coinciden
    // y ninguna hace un gesto audible: no hay nada que despierte, solo aire que se mueve.
    // Va por `panEspacial` (el mecanismo que ya existía para el pan por nota), así que el
    // paneo de rol se conserva a un tercio como color — ver track-step-trigger.
    // Knob: window.SUENO_DERIVA_ESTEREO (0 = capas clavadas como antes; def 0,28).
    if (_olaSleep && susNotes.length) {
      const amplitudDeDeriva = Number.isFinite(Number(window.SUENO_DERIVA_ESTEREO))
        ? Math.max(0, Math.min(1, Number(window.SUENO_DERIVA_ESTEREO))) : 0.28;
      if (amplitudDeDeriva > 0) {
        const COMPASES_POR_VUELTA = 11;
        const faseDeLaCapa = esChords ? (2 * Math.PI / 3) : (esStringsCapa ? (4 * Math.PI / 3) : 0);
        for (const nota of susNotes) {
          const compasDeLaNota = clipBaseBar + Math.floor((Number(nota.startStep) || 0) / SPB);
          const vuelta = (compasDeLaNota / COMPASES_POR_VUELTA) * 2 * Math.PI;
          nota.panEspacial = amplitudDeDeriva * Math.sin(vuelta + faseDeLaCapa);
        }
      }
    }
    midiClip.notes = susNotes;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "IngravidezSustain", role: trackLower });
    return true;
  }

  function aplicarFantasmaIngravidezAlLead(midiClip, contexto) {
    const { clip, trackId } = contexto;
    // DETERMINISTA POR CLIP (2026-08-17): `clip` y `trackId` se recibían y se tiraban,
    // y esta era la ÚNICA del grupo ingravidez que sorteaba con Math.random() — el
    // mismo clip sonaba distinto en cada reescritura, mientras sus hermanas (eco,
    // técnica, ragga…) ya usaban stableClipVariantSeed. Mismo idioma que ellas.
    const semillaFantasma = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    let pasoAzar = 0;
    const azarEstable = () => {
      pasoAzar += 1;
      return ((Math.imul(semillaFantasma + pasoAzar, 2654435761) >>> 0) % 1000) / 1000;
    };
    const ghostSource = midiClip.notes
      .filter((n) => n && Number.isFinite(n.pitch))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    // Parámetros desde la RECETA de canción (nocturno/amanecer/abismo): cada
    // sub-estilo de ingravidez tiene su rango de presencia y su deriva.
    const ghostRecipe = (typeof window.getActiveSongRecipe === "function")
      ? (window.getActiveSongRecipe()?.ghost || null) : null;
    const presenceLo = ghostRecipe && Number.isFinite(ghostRecipe.presenceLo) ? ghostRecipe.presenceLo : 0.2;
    const presenceHi = ghostRecipe && Number.isFinite(ghostRecipe.presenceHi) ? ghostRecipe.presenceHi : 0.7;
    const presence = presenceLo + azarEstable() * Math.max(0, presenceHi - presenceLo);
    const driftChance = ghostRecipe && Number.isFinite(ghostRecipe.drift) ? ghostRecipe.drift : 0.35;
    const driftClip = azarEstable() < driftChance;
    // DISONANCIA fantasmal (0-1, por receta): cuánto se permite "romper" lo
    // armónico — notas cromáticas que rozan y ecos a la octava desafinada.
    const ghostDissonance = clamp(
      ghostRecipe && Number.isFinite(ghostRecipe.dissonance) ? ghostRecipe.dissonance : 0.15, 0, 1);
    const ghostMelt = clamp(
      ghostRecipe && Number.isFinite(ghostRecipe.melt) ? ghostRecipe.melt : 0, 0, 1);
    const orbitChance = clamp(
      ghostRecipe && Number.isFinite(ghostRecipe.orbitChance) ? ghostRecipe.orbitChance : 0, 0, 1);
    const orbitIntervals = Array.isArray(ghostRecipe?.orbitIntervals) && ghostRecipe.orbitIntervals.length
      ? ghostRecipe.orbitIntervals.map((v) => Number(v)).filter(Number.isFinite)
      : [6, 11, 13];
    const tonicMidi = Number(state.autoComposerPhraseRoot) || 48;
    // El `toLowerCase()` de antes fallaba contra las claves camelCase del mapa
    // ("harmonicMinor" → "harmonicminor" → miss) y mandaba la capa ghost a LIDIO
    // sobre canciones en menor armónica: un #4 flotando encima de media rotación.
    // Ahora resuelve por clave canónica (y avisa si el modo no existe).
    const ghostScale = typeof gradosDeEscalaViva === 'function'
      ? gradosDeEscalaViva('capa-ghost')
      : (window.AUTO_COMPOSER_SCALE_MAP || {}).minor || [0, 2, 3, 5, 7, 8, 10];
    const quantizeGhost = (pitch) => {
      const pc = ((pitch - tonicMidi) % 12 + 12) % 12;
      if (ghostScale.includes(pc)) return pitch;
      let bestPc = ghostScale[0];
      let bestDist = 12;
      for (const degreePc of ghostScale) {
        const up = (degreePc - pc + 12) % 12;
        const down = (pc - degreePc + 12) % 12;
        const dist = Math.min(up, down);
        if (dist < bestDist) { bestDist = dist; bestPc = degreePc; }
      }
      const up = (bestPc - pc + 12) % 12;
      const down = (pc - bestPc + 12) % 12;
      return up <= down ? pitch + up : pitch - down;
    };
    // EL ECO TAMBIÉN DUERME BAJO MI5 (2026-12-17, crítica de sueño): la pila del colchón ya respetaba el techo, pero los
    // ecos a la octava y las órbitas se escribían hasta 96-98 y en sueño sonaban Do6 y Re6 en todas las canciones. En
    // sueño se bajan por octavas hasta el techo (SUENO_PITCH_CEIL, el mismo del compositor y del pliegue).
    const techoFantasmaDeSueno = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode())
      ? (Number.isFinite(Number(window.SUENO_PITCH_CEIL)) ? Number(window.SUENO_PITCH_CEIL) : 76) : Infinity;
    const mkGhostNote = (pitchPedido, startStep, durationSteps, velocity) => {
      let pitch = pitchPedido;
      while (pitch > techoFantasmaDeSueno && pitch - 12 >= 36) pitch -= 12;
      return (typeof createMidiNote === "function"
        ? createMidiNote(pitch, startStep, durationSteps, velocity)
        : { pitch, startStep, durationSteps, velocity });
    };
    const ghostNotes = [];
    const totalGhost = ghostSource.length;
    let inGap = false;
    let driftOffset = 0;
    for (let gi = 0; gi < totalGhost; gi += 1) {
      const src = ghostSource[gi];
      const progress = totalGhost > 1 ? gi / (totalGhost - 1) : 0;
      const keepChance = inGap ? presence * 0.55 : Math.min(0.92, presence * 1.35);
      if (azarEstable() > keepChance) { inGap = true; continue; }
      inGap = false;
      let pitch = Number(src.pitch);
      if (driftClip) {
        if (azarEstable() < 0.5) {
          driftOffset += (azarEstable() < 0.5 ? -1 : 1) * (azarEstable() < 0.75 ? 1 : 2);
        }
        if (ghostMelt > 0 && azarEstable() < ghostMelt * 0.35) {
          driftOffset += (azarEstable() < 0.5 ? -1 : 1) * (2 + Math.floor(azarEstable() * 3));
        }
        driftOffset = clamp(driftOffset, -7 - Math.round(ghostMelt * 5), 7 + Math.round(ghostMelt * 5));
        pitch = quantizeGhost(pitch + driftOffset);
      }
      pitch = clamp(pitch, 50, 96);
      const step = Number(src.startStep) || 0;
      const dur = Math.max(Number(src.durationSteps) || 1, 6 + Math.floor(azarEstable() * 6));
      const fade = driftClip ? (1 - progress * 0.45) : 1;
      let velocity = Math.round(clamp(
        (Number(src.velocity) || 88) * (0.4 + azarEstable() * 0.3) * fade, 22, 72));
      // Nota "equivocada" fantasmal: a veces la nota se queda UN semitono
      // fuera de la escala (cromática que ROZA) y aún más floja — la
      // inquietud suave del ambient de los 90, sin romper la tonalidad
      // (es una nota aislada, floja, que el reverb difumina).
      if (azarEstable() < ghostDissonance * 0.55) {
        pitch = clamp(pitch + (azarEstable() < 0.5 ? -1 : 1), 50, 96);
        velocity = Math.max(20, Math.round(velocity * 0.82));
      }
      ghostNotes.push(mkGhostNote(pitch, step, dur, velocity));
      // ORBITAS psicotrópicas: una sombra extremadamente floja se mueve a
      // tritono/7ª/octava rota unos steps después. No es una segunda melodía:
      // es un reflejo subliminal que el reverb convierte en espacio raro.
      if (orbitChance > 0 && azarEstable() < orbitChance) {
        const interval = orbitIntervals[Math.floor(azarEstable() * orbitIntervals.length)] || 6;
        const orbitStep = step + 1 + Math.floor(azarEstable() * 6);
        const orbitPitch = clamp(pitch + interval + (azarEstable() < ghostMelt * 0.4 ? (azarEstable() < 0.5 ? -1 : 1) : 0), 48, 98);
        ghostNotes.push(mkGhostNote(
          orbitPitch,
          orbitStep,
          Math.max(4, Math.round(dur * (0.45 + azarEstable() * 0.25))),
          Math.max(12, Math.round(velocity * (0.28 + azarEstable() * 0.18)))
        ));
      }
      // ECOS fantasma. La receta puede pedir CADENA DUB (echoChain>1): la nota
      // dispara 2-3 repeticiones escritas a paso fijo (echoStepGap=3 → corchea
      // con puntillo, el delay "dotted" clásico del dub), cada una a ~52% de la
      // anterior y más corta — la nota vive en el eco, no en el ataque.
      const echoChance = ghostRecipe && Number.isFinite(ghostRecipe.echoChance) ? ghostRecipe.echoChance : 0.34;
      const echoChain = ghostRecipe && Number.isFinite(ghostRecipe.echoChain) ? Math.max(1, Math.round(ghostRecipe.echoChain)) : 1;
      const echoStepGap = ghostRecipe && Number.isFinite(ghostRecipe.echoStepGap) ? Math.max(2, Math.round(ghostRecipe.echoStepGap)) : null;
      if (azarEstable() < echoChance) {
        let echoVel = velocity;
        let echoStep = step;
        let echoDur = dur;
        // Eco a la octava: con disonancia, a veces la octava sale "ROTA"
        // (+13/+11, octava desafinada un semitono) — el eco vuelve mal,
        // como cinta vieja. Muy fantasmal, en dosis pequeñas.
        let echoInterval = azarEstable() < 0.3 ? 12 : 0;
        if (echoInterval === 12 && azarEstable() < ghostDissonance * 0.5) {
          echoInterval = azarEstable() < 0.5 ? 13 : 11;
        }
        const echoPitchBase = clamp(pitch + echoInterval, 50, 96);
        for (let echoIdx = 0; echoIdx < echoChain; echoIdx += 1) {
          echoStep += echoStepGap !== null ? echoStepGap : (3 + Math.floor(azarEstable() * 3));
          // Decaimiento con JITTER (cinta real: ninguna repetición decae
          // exactamente igual) — antes ×0.52/×0.75 fijos = mecánico.
          echoVel = Math.max(14, Math.round(echoVel * (0.46 + azarEstable() * 0.14)));
          echoDur = Math.max(3, Math.round(echoDur * (0.68 + azarEstable() * 0.16)));
          ghostNotes.push(mkGhostNote(echoPitchBase, echoStep, echoDur, echoVel));
          if (echoVel <= 14) break; // el eco ya se perdió en el fondo
        }
      }
    }
    // Red mínima: el clip nunca queda totalmente mudo — 1 nota larga lejana.
    if (ghostNotes.length === 0 && ghostSource.length > 0) {
      const anchor = ghostSource[Math.floor(azarEstable() * ghostSource.length)];
      ghostNotes.push(mkGhostNote(
        clamp(Number(anchor.pitch), 50, 96), Number(anchor.startStep) || 0, 12, 30));
    }
    midiClip.notes = ghostNotes;
    return false;
  }

  function sanearRoceIngravidez(clip) {
    if (String(state.autoComposerGenre || "").toLowerCase() !== "ingravidez") return;
    const pista = String(clip.trackId || "").toLowerCase();
    // AMPLIADO A TODAS LAS CAPAS (2026-08-14, tercera mano de la doma): solo mediaba
    // lead↔instrument, y el maratón midió el roce dominante del lead fantasma contra
    // las TENIDAS de strings/pad/chords (E5 vs D#4, 17-32% por canción). El melódico
    // CEDE (se pliega al grado vecino), el colchón nunca se mueve.
    const hermanas = {
      lead: ["instrument", "strings", "pad", "chords"],
      instrument: ["lead", "strings", "pad", "chords"],
    };
    const pistasHermanas = hermanas[pista];
    if (!pistasHermanas || typeof window.getClipsForTrack !== "function") return;
    const midiClipMio = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClipMio || !Array.isArray(midiClipMio.notes) || !midiClipMio.notes.length) return;
    const notasHermana = [];
    for (const pistaHermana of pistasHermanas) {
      const clipHermano = (window.getClipsForTrack(pistaHermana) || [])
        .find((c) => Math.round(Number(c.startBar) || 0) === Math.round(Number(clip.startBar) || 0));
      const mcHermano = (clipHermano && clipHermano.midiClipId && window.midiClips) ? window.midiClips[clipHermano.midiClipId] : null;
      if (mcHermano && Array.isArray(mcHermano.notes)) {
        for (const n of mcHermano.notes) {
          if (n && (Number(n.durationSteps) || 1) >= 3) notasHermana.push(n);
        }
      }
    }
    if (!notasHermana.length) return;
    const escalaIng = (typeof window.getAutoComposerScaleIntervals === "function")
      ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(escalaIng) || !escalaIng.length) return;
    const tonicaIng = ((((Number(state.autoComposerPhraseRoot) || 60) + (Number(state.autoComposerKeyShift) || 0)) % 12) + 12) % 12;
    const enEscala = (p) => escalaIng.some((x) => ((x % 12) + 12) % 12 === ((((p - tonicaIng) % 12) + 12) % 12));
    for (const nMia of midiClipMio.notes) {
      const durMia = Number(nMia.durationSteps) || 1;
      if (durMia < 3) continue;   // las cortas (suspiro/gracia) son tensión que resuelve: se quedan
      const iniMia = Number(nMia.startStep) || 0;
      for (const nH of notasHermana) {
        const iniH = Number(nH.startStep) || 0;
        const solape = Math.min(iniMia + durMia, iniH + (Number(nH.durationSteps) || 1)) - Math.max(iniMia, iniH);
        if (solape < 2) continue;
        const dist = Math.abs(((Number(nMia.pitch) - Number(nH.pitch)) % 12 + 12) % 12);
        if (dist !== 1 && dist !== 11) continue;
        // plegar ALEJÁNDOSE de la hermana, al siguiente grado de la escala (máx 3 st).
        // PROBADO Y REVERTIDO (2026-08-14): ampliar a 5 st EMPEORÓ (4/4 canciones en
        // ALTA 17-24% vs 1/3 con el tope en 3) — una nota movida tan lejos cae a
        // semitono de OTRA capa: mover el problema, no resolverlo. Con la niebla de
        // 5-6 voces, el saneo nota-a-nota no converge más allá de esto.
        const direccion = Number(nMia.pitch) >= Number(nH.pitch) ? 1 : -1;
        for (let paso = 1; paso <= 3; paso += 1) {
          const cand = Number(nMia.pitch) + direccion * paso;
          const distCand = Math.abs(((cand - Number(nH.pitch)) % 12 + 12) % 12);
          if (enEscala(cand) && distCand !== 1 && distCand !== 11) { nMia.pitch = cand; break; }
        }
        break;
      }
    }
  }

  // UN namespace por módulo (plan antifrágil): nada de cuatro globals sueltas.

  window.SostenidosIngravidez = {
    generar: generarSostenidosIngravidez,
    aplicarFantasmaAlLead: aplicarFantasmaIngravidezAlLead,
    sanearRoce: sanearRoceIngravidez,
  };
})();

/**
 * EL SOLISTA (1/2) · la voz que canta, escrita con modelo
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14. Cuerpo idéntico línea por línea.
 *
 * La ruta del LEAD: la que decide qué canta la voz principal. Trae consigo sus cuatro
 * ayudantes exclusivos —el tope de densidad del clip melódico, los ataques fuertes (por
 * clip y por compás) y el anclaje de las sostenidas al acorde del compás—, que no usa
 * nadie más.
 *
 * Su otra mitad, en `frase-real-y-tema.js`: la frase real del banco, el tema de la canción
 * y el reprise.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('lead-con-modelo') : Math.random());

  // Limita la DENSIDAD de un clip melódico gestionado en función de su duración real.
  // El modelo aprendido a veces genera ostinatos kilométricos (113-135 notas con un
  // bloque que se repite ~8 veces) en el comp/lead → "repetitivo" + medio saturado.
  // Adelgazamos a un máximo de notas proporcional al span (≈0.6 notas/step), preservando
  // el reparto temporal (muestreo equiespaciado). Frases legítimamente largas sobre clips
  // largos (p.ej. el taqsim del ney árabe, 130 notas sobre muchos compases) se conservan
  // casi enteras porque su span también es grande.
  function capMelodicClipDensity(midiClip) {
    const notes = midiClip && Array.isArray(midiClip.notes) ? midiClip.notes : null;
    if (!notes || notes.length < 24) return; // frases normales: no tocar
    // min/max del startStep en una sola pasada: evita el array intermedio `steps` y el
    // spread Math.max(...steps) (caro y con riesgo de stack en clips de 130+ notas).
    let minStep = Infinity;
    let maxStep = -Infinity;
    for (let i = 0; i < notes.length; i += 1) {
      const step = Number(notes[i] && notes[i].startStep) || 0;
      if (step < minStep) minStep = step;
      if (step > maxStep) maxStep = step;
    }
    const span = (maxStep - minStep) + 1;
    const maxNotes = Math.max(8, Math.min(80, Math.round(span * 0.6)));
    if (notes.length <= maxNotes) return;
    // Orden in-place: el array original se descarta al reasignar midiClip.notes abajo,
    // así que ordenarlo directamente ahorra la copia de notes.slice().
    notes.sort((a, b) =>
      (Number(a && a.startStep) || 0) - (Number(b && b.startStep) || 0));
    const stride = notes.length / maxNotes;
    const thinned = [];
    for (let i = 0; i < maxNotes; i += 1) {
      const note = notes[Math.floor(i * stride)];
      if (note) thinned.push(note);
    }
    midiClip.notes = thinned;
  }

  // DIÁLOGO LEAD↔RÍTMICA — extrae los ONSETS FUERTES del lead (el "canto" que la
  // rítmica debe respetar), reducidos al paso DENTRO del compás (0..stepsPerBar-1) para
  // que valgan en cualquier compás del clip. Fuerte = nota LARGA (≥3 steps) o ACENTUADA
  // (velocity por encima de la media de la frase). Devuelve un Set de pasos 0..15.
  function computeLeadStrongOnsets(notes, stepsPerBar) {
    if (!Array.isArray(notes) || !notes.length) return null;
    const spb = Math.max(8, Number(stepsPerBar) || 16);
    let sumVel = 0;
    let count = 0;
    for (const note of notes) {
      if (!note || !Number.isFinite(note.pitch)) continue;
      sumVel += Number(note.velocity) || 0;
      count += 1;
    }
    if (!count) return null;
    const velMedia = sumVel / count;
    const pasosFuertes = new Set();
    for (const note of notes) {
      if (!note || !Number.isFinite(note.pitch)) continue;
      const esLarga = (Number(note.durationSteps) || 1) >= 3;
      const esAcentuada = (Number(note.velocity) || 0) >= velMedia;
      if (esLarga || esAcentuada) {
        pasosFuertes.add(((Number(note.startStep) || 0) % spb + spb) % spb);
      }
    }
    return pasosFuertes.size ? Array.from(pasosFuertes) : null;
  }

  // Gemela POR COMPÁS de computeLeadStrongOnsets(2026-07-31, "el rasgueo no empatiza"):
  // mismos criterios de "ataque fuerte", pero SIN colapsar los compases — devuelve un
  // array de compases con sus pasos locales, para el detalle del diálogo.
  function computeLeadStrongOnsetsPorCompas(notes, stepsPerBar) {
    if (!Array.isArray(notes) || !notes.length) return null;
    const spb = Math.max(8, Number(stepsPerBar) || 16);
    let sumVel = 0;
    let count = 0;
    for (const note of notes) {
      if (!note || !Number.isFinite(note.pitch)) continue;
      sumVel += Number(note.velocity) || 0;
      count += 1;
    }
    if (!count) return null;
    const velMedia = sumVel / count;
    const compases = [];
    for (const note of notes) {
      if (!note || !Number.isFinite(note.pitch)) continue;
      const esLarga = (Number(note.durationSteps) || 1) >= 3;
      const esAcentuada = (Number(note.velocity) || 0) >= velMedia;
      if (!esLarga && !esAcentuada) continue;
      const pasoAbs = Math.max(0, Math.round(Number(note.startStep) || 0));
      const compasLocal = Math.floor(pasoAbs / spb);
      const pasoLocal = pasoAbs % spb;
      if (!compases[compasLocal]) compases[compasLocal] = [];
      if (!compases[compasLocal].includes(pasoLocal)) compases[compasLocal].push(pasoLocal);
    }
    return compases.length ? compases.map((compas) => compas || []) : null;
  }

  // TENIDA = NOTA DEL ACORDE (helper compartido, 2026-08-07). Regla clásica de
  // escritura: la nota LARGA pertenece al acorde; el movimiento corto va libre. Se
  // aplica al lead de los ELECTRÓNICOS, donde una sensible aparcada un compás entero
  // contra el pad es un roce sostenido y no una tensión de estilo (en jazz/banda sí lo
  // es, por eso quedan fuera).
  // Vive aquí porque el lead se escribe por DOS rutas —el compositor simbólico y el
  // banco de frases— y la segunda hace `return true` antes: tenía el ancla solo una de
  // ellas, así que los hooks de electrónica (trance, house) se quedaban sin ella.
  // Medido en trance: el detector `choque-vertical` marcaba ALTA con 8,1% de 2ª menor
  // entre lead y pad, con el pad perfectamente anclado y el hook del banco sin anclar.
  // CUÁNTO TIENE QUE DURAR UNA NOTA PARA SER «TENIDA», POR GÉNERO (2026-11-16, «sigue con el generador»: la línea saltarina de
  // trance). Con el umbral general de una negra, en trance se anclaba la topline ENTERA: el generador escribe casi todas sus
  // notas de 4-13 pasos, así que 67-69-63-63-67 salía 67-67-62-62-67 —solo notas del acorde, repetidas y a saltos de 4.ª—,
  // y el tema de la canción la capturaba así y la repetía (espiado en la cara campana; lector `melodia`: paso 8-21 %,
  // repetidas 36-58 %). El caso que motivó la regla es la sensible aparcada un compás ENTERO contra el pad: medio compás
  // lo sigue cubriendo, y la negra de la topline vuelve a ser melodía.
  const UMBRAL_DE_TENIDA_POR_GENERO = { trance: 8 };
  function anclarSostenidasAlAcordeDelCompas(notas, chordRootPerBar, chordRootFallback, minPasos) {
    if (!Array.isArray(notas) || typeof window.UtilesDeClipMidi.acordeDiatonicoDesde !== 'function') return;
    if (typeof window.isElectronicGenre !== 'function'
      || !window.isElectronicGenre(state.autoComposerGenre)) return;
    const pasosPorCompas = window.STEPS || 16;
    // …Y POR CARA (2026-12-07, juez de caras, breakbeat:nuskool SALTARINA: el generador sortea un 72 % de pasos de un grado
    // y la línea salía con un tercio de terceras; sus notas de 4-5 pasos —casi todas las del groove— se anclaban al acorde,
    // el mismo caso de trance). La cara lo declara con `umbralDeTenida` en su receta.
    const recetaDelAncla = typeof window.getActiveSongRecipe === 'function' ? (window.getActiveSongRecipe() || {}) : {};
    const umbralDeLaCara = String(recetaDelAncla.genre || '').toLowerCase() === String(state.autoComposerGenre || '').toLowerCase() ? Number(recetaDelAncla.umbralDeTenida) : NaN;
    for (const nota of notas) {
      const umbralPasos = Number.isFinite(Number(minPasos)) ? Number(minPasos)
        : (Number.isFinite(umbralDeLaCara) && umbralDeLaCara > 0 ? umbralDeLaCara : (UMBRAL_DE_TENIDA_POR_GENERO[String(state.autoComposerGenre || '').toLowerCase()] || 4));
      if (!nota || Math.max(1, Number(nota.durationSteps) || 1) < umbralPasos) continue;
      const compas = Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      const raiz = (Array.isArray(chordRootPerBar) && chordRootPerBar.length
          && Number.isFinite(Number(chordRootPerBar[compas % chordRootPerBar.length])))
        ? Number(chordRootPerBar[compas % chordRootPerBar.length])
        : Number(chordRootFallback);
      if (!Number.isFinite(raiz)) continue;
      const calidad = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, 3, 10);
      const claseRaiz = ((Math.round(raiz) % 12) + 12) % 12;
      const clasesDelAcorde = new Set([0, calidad.tercera, calidad.quinta]
        .map((x) => (claseRaiz + (((x % 12) + 12) % 12)) % 12));
      if (clasesDelAcorde.has(((Math.round(nota.pitch) % 12) + 12) % 12)) continue;
      for (let delta = 1; delta <= 4; delta += 1) {
        let anclada = false;
        for (const signo of [-1, 1]) {
          const candidata = Math.round(nota.pitch) + signo * delta;
          if (clasesDelAcorde.has(((candidata % 12) + 12) % 12)) { nota.pitch = candidata; anclada = true; break; }
        }
        if (anclada) break;
      }
    }
  }

  /**
   * ADAPTARSE, NO TOCAR MÁS RÁPIDO (2026-10-06, el usuario sobre techno + arabic: «no es tocar más rápido
   * sino adaptarse, ¿no?»). La frase del alma se escribe en pasos por compás, ciega al tempo: el oud que
   * a 110 frasea en negras, sobre el techno a 140 toca lo mismo un 27 % más deprisa, y el flamenco a 98
   * sobre techno, un 43 %. Un músico de otro mundo no acelera su fraseo: lo abre a MEDIO TIEMPO sobre el
   * pulso rápido de la base (el taqsim sobre el four-on-the-floor, la falseta sobre el sub). Si la base
   * corre al menos un 12 % más que el centro del tempo propio de quien canta, cada paso vale el doble y
   * la frase ocupa el clip con la mitad de notas. Vale para cualquier pareja.
   */
  // Se llama desde el PUNTO ÚNICO de la cadena de acabado (refresh-managed-clip-midi, antes del paso
  // del solista): puesta dentro del lead con modelo se perdía, porque el acabado vuelve a densificar
  // (medido 10-06: 13 notas → 8 estiradas → 20 tras los pasos del solista). La firma de las notas la
  // hace idempotente: un clip que vuelve a pasar sin reescribirse no se estira dos veces.
  function adaptarLaVozDelAlmaAlPulsoDeLaBase(midiClip, clip, generoDeLaVoz, traceComposition) {
    if (!window.RepartoDePapeles || !midiClip || !Array.isArray(midiClip.notes)) return false;
    // Idempotencia: cada escritor crea una traza NUEVA (writeTrace); si la traza es la misma que la
    // última vez que se estiró, el clip no se ha reescrito (ancla de continuidad, tema protegido…) y
    // estirarlo otra vez lo dejaría a un cuarto. Las pasadas posteriores (paso del solista) añaden
    // notas sin cambiar la traza, por eso la firma de notas sola no valía.
    if (midiClip.__aSuTiempoTraza && midiClip.__aSuTiempoTraza === midiClip.__compositionTrace) return false;
    const reparto = window.RepartoDePapeles.actual();
    const voz = String(generoDeLaVoz || '').toLowerCase();
    if (!reparto.activo || !voz || voz === reparto.base) return false;
    const rangoDeLaVoz = (typeof window.rangoTempoDelGenero === 'function') ? window.rangoTempoDelGenero(voz) : null;
    if (!rangoDeLaVoz || !Number.isFinite(rangoDeLaVoz.min) || !Number.isFinite(rangoDeLaVoz.max)) return false;
    const tempoPropioDeLaVoz = (rangoDeLaVoz.min + rangoDeLaVoz.max) / 2;
    const tempoDeLaBase = Number(state.bpm) || 0;
    // Umbral al 12 % (10-06): house a 126 sobre el árabe (centro 110) es un 15 % más rápido y se quedaba
    // fuera con el 20 %; a oído, la voz de otro mundo prefiere abrirse antes que acelerar.
    if (!(tempoPropioDeLaVoz > 0) || !(tempoDeLaBase > 0) || tempoDeLaBase / tempoPropioDeLaVoz < 1.12) return false;
    const pasosPorCompas = window.STEPS || 16;
    const pasosDelClip = Math.max(1, Math.round(Number(clip && clip.durationBars) || 1)) * pasosPorCompas;
    const abiertas = [];
    for (const nota of midiClip.notes) {
      const inicio = (Number(nota.startStep) || 0) * 2;
      if (inicio >= pasosDelClip) continue;
      const duracion = Math.min(pasosDelClip - inicio, Math.max(1, (Number(nota.durationSteps) || 1) * 2));
      abiertas.push(Object.assign({}, nota, { startStep: inicio, durationSteps: duracion }));
    }
    if (!abiertas.length) return false;
    midiClip.notes = abiertas;
    midiClip.__aSuTiempoTraza = midiClip.__compositionTrace || (midiClip.__compositionTrace = { generator: 'sin-traza' });
    Object.assign(midiClip.__compositionTrace, { aSuTiempo: 'medio-tiempo', tempoPropio: tempoPropioDeLaVoz, tempoBase: tempoDeLaBase });
    if (typeof traceComposition === 'function') traceComposition({ aSuTiempo: 'medio-tiempo' });
    return true;
  }

  /**
   * LA VOZ DEL ALMA, POR ENCIMA DEL BAJO DE MEDIOS (2026-10-08, el usuario en techno + flamenco: «apenas se
   * oyen las guitarras»). Medido en vivo, canal a canal en el pico: la falseta a −20 dB RMS en Sol3-Sol4
   * (196-392 Hz) y el `bass_mid` del techno a −15 dB en 100-400 Hz — la misma franja, 5 dB más fuerte, más
   * el bombo y los stabs. No le faltaba fader: le faltaba sitio. En su género la falseta vive ahí (MIDI
   * 45-71, el cuadro no tiene nada más en esa octava); sobre una base que tiene bajo de medios, sube una
   * octava, que es lo único que no toca la armonía. Solo si la mediana cae bajo el techo de ese bajo y la
   * octava de arriba cabe. Idempotente por traza, como el medio tiempo. Knob: VOZ_DEL_ALMA_SOBRE_EL_BAJO.
   */
  const TECHO_DEL_BAJO_DE_MEDIOS = 67;   // Sol4 ≈ 392 Hz: donde acaba la franja de bass_mid
  const TECHO_DE_LA_VOZ_SUBIDA = 88;
  function subirLaVozDelAlmaSobreElBajoDeLaBase(midiClip) {
    if (window.VOZ_DEL_ALMA_SOBRE_EL_BAJO === false || !window.RepartoDePapeles || !midiClip || !Array.isArray(midiClip.notes)) return false;
    if (midiClip.__sobreElBajoTraza && midiClip.__sobreElBajoTraza === midiClip.__compositionTrace) return false;
    const reparto = window.RepartoDePapeles.actual();
    if (!reparto.activo || typeof window.getAutoDjComposerTrackBlueprints !== 'function') return false;
    let pistasDeLaBase = [];
    try { pistasDeLaBase = window.getAutoDjComposerTrackBlueprints(reparto.base) || []; } catch (e) { return false; }
    if (!pistasDeLaBase.some((pista) => String((pista && pista.id) || '').toLowerCase() === 'bass_mid')) return false;
    const alturas = midiClip.notes.map((nota) => Math.round(Number(nota && nota.pitch))).filter(Number.isFinite).sort((a, b) => a - b);
    if (!alturas.length) return false;
    const mediana = alturas[Math.floor(alturas.length / 2)];
    if (mediana >= TECHO_DEL_BAJO_DE_MEDIOS) return false;
    // Sube la frase entera; la nota suelta que se pasara del techo vuelve a su octava (medido: con «solo si
    // cabe entera», una sola nota aguda dejaba abajo 12 de 13 clips).
    for (const nota of midiClip.notes) {
      if (!nota || !Number.isFinite(Number(nota.pitch))) continue;
      const subida = Math.round(Number(nota.pitch)) + 12;
      nota.pitch = subida > TECHO_DE_LA_VOZ_SUBIDA ? subida - 12 : subida;
    }
    midiClip.__sobreElBajoTraza = midiClip.__compositionTrace || (midiClip.__compositionTrace = { generator: 'sin-traza' });
    midiClip.__compositionTrace.sobreElBajo = '+12';
    return true;
  }

  /**
   * El gancho del PUNTO ÚNICO de la cadena de acabado (refresh-managed-clip-midi, antes del paso del
   * solista a propósito: la línea queda con sus notas definitivas y los pasos se tallan sobre ESA). Solo
   * lo que escribió una VOZ (traza con papel 'lead'): el proceso de la base (ProcesoTechno, talea/color)
   * también vive en `instrument` y no se estira (medido 10-06 en techno + flamenco).
   */
  function adaptarLaVozDelAlmaEnElPuntoUnico(clip) {
    if (!clip || !window.RepartoDePapeles) return false;
    const generoDeLaBase = String(state.autoComposerGenre || '').toLowerCase();
    const generoDeLaVoz = window.RepartoDePapeles.generoDeLaVozEnPista(String(clip.trackId || '').toLowerCase(), generoDeLaBase);
    if (generoDeLaVoz === generoDeLaBase) return false;
    const midiClipDeLaVoz = window.midiClips && window.midiClips[clip.midiClipId];
    const trazaDeLaVoz = midiClipDeLaVoz && midiClipDeLaVoz.__compositionTrace;
    if (!trazaDeLaVoz || String(trazaDeLaVoz.role || '') !== 'lead') return false;
    const aSuTiempo = adaptarLaVozDelAlmaAlPulsoDeLaBase(midiClipDeLaVoz, clip, generoDeLaVoz, null);
    const sobreElBajo = subirLaVozDelAlmaSobreElBajoDeLaBase(midiClipDeLaVoz);
    return aSuTiempo || sobreElBajo;
  }

  function generarLeadConModelo(midiClip, contexto) {
    const { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, genreForLead, isLeadForModel, bandLeadSectionMode, traceComposition } = contexto;
    // REPRISE (emoción #1): si el tema debe VOLVER, redesplegar el motivo guardado (transformado)
    // en vez de generar material nuevo → el gancho del principio regresa. Antes que nada.
    if (window.FraseRealYTema.desplegarTemaReprise(midiClip, contexto)) return true;
    // PALIMPSESTO: el género con memoria entre canciones. Su lead NO se genera — se CITA
    // del corpus persistente (motivos heredados de canciones anteriores, correcciones,
    // decadencia). Va antes que el reprise no: el reprise es memoria DENTRO de la canción
    // y el palimpsesto la tiene ENTRE canciones; conviven (reprise redespliega lo que el
    // corpus escribió). Ver src/autocomposer/palimpsesto-corpus.js.
    if (String(genreForLead || state.autoComposerGenre || '').toLowerCase() === 'palimpsesto'
        && (isLeadForModel || /(lead|solo|melody)/.test(String(trackLower || '')))
        && window.PalimpsestoCorpus && window.PalimpsestoCorpus.isReady()
        && window.PalimpsestoCorpus.componerClipLead(midiClip, { clip, keyShiftForClip, traceComposition })) {
      return true;
    }
    // INGRAVIDEZ COMO ALMA (2026-10-08): su voz es la frase fantasmal, no un n-gram orquestal con eco. El escritor
    // fantasma no mira el género del estado, así que vale sobre cualquier base (techno + ingravidez).
    if (genreForLead === "ingravidez" && window.FraseFantasmalIngravidez && typeof window.FraseFantasmalIngravidez.generar === "function"
        && window.FraseFantasmalIngravidez.generar(midiClip, contexto)) return true;
    // Tonada celta real ANTES del n-gram: si hay tune para la receta, se toca entero.
    if (window.CeltaDeClip.generarTonadaReal(midiClip, contexto)) return true;
    // La cara de cine que trae su melodía escrita sobre sus propios acordes (fanfarria de batalla, salto de asombro).
    if (window.FraseRealYTema.generarSobreLosCambios?.(midiClip, contexto)) return true;
    // Frase compuesta real (blues/rock/funk…) ANTES del n-gram: mismo enfoque que celta.
    if (window.FraseRealYTema.generarFraseRealDeBanco(midiClip, contexto)) return true;
    if (typeof window.SymbolicComposer.beginSyncCycle === "function") {
      const clipTag = `${trackId}:${clip.id || ""}:${Number(clip.startBar) || 0}:${Number(clip.durationBars) || 0}:${Date.now()}`;
      window.SymbolicComposer.beginSyncCycle(`refresh:${clipTag}`);
    }
    // MEZCLA DE GÉNEROS: con probabilidad = blend, esta frase usa el estilo melódico
    // del 2º género (su n-gram), sobre la tonalidad/escala del primario → la mezcla se
    // OYE en la melodía, no solo en el tono/batería. Sin secundario, devuelve el primario.
    // FUSIÓN: el LEAD ancla el género primario (sesgo por rol) → en mezcla suena a la vez que la
    // capa secundaria, que lleva el otro mundo, en vez de alternar frases enteras al azar.
    // `generoDeLaFrase` lo pide un invitado SIN mezcla (la falseta del techno, falseta-del-techno.js): sin él
    // la frase saldría del techno, que es lo que da el reparto cuando no hay segundo género.
    const melodyGenre = contexto.generoDeLaFrase || ((typeof window.getBlendedGenreForRole === "function")
      ? window.getBlendedGenreForRole("lead")
      : ((typeof window.getBlendedGenre === "function") ? window.getBlendedGenre() : state.autoComposerGenre));
    const learnedMelody = window.SymbolicComposer.generateMelodyForClip(clip, {
      keyRootMidi: (Number(state.autoComposerPhraseRoot) || 48) + keyShiftForClip,
      chordRootMidi: chordRootForClip,
      chordRootMidiPerBar: chordRootPerBarForClip,
      genre: melodyGenre,
      section: sectionForClip,
      scaleName: state.autoComposerScale,
    });
    if (learnedMelody && Array.isArray(learnedMelody.notes) && learnedMelody.notes.length > 0) {
      midiClip.notes = learnedMelody.notes;
      window.AcabadoSaneoYRegistro?.responderConLaColaDeLaFrase?.(clip, midiClip);   // F3: si responde, la cola de la frase
      // TENIDA = NOTA DEL ACORDE, también en el LEAD electrónico (2026-08-07, trance:
      // el lead aparcaba la SENSIBLE un compás entero contra el pad tónico — B3 vs C,
      // 2ª/9ª sostenida). Regla clásica de escritura: la nota LARGA es del acorde; el
      // movimiento va libre (las de paso cortas no se tocan). Solo electrónicos: en
      // jazz/banda las tensiones sostenidas son idioma.
      anclarSostenidasAlAcordeDelCompas(midiClip.notes, chordRootPerBarForClip, chordRootForClip);
      // TEMA DE CANCIÓN (identidad): la primera frase de ESTRIBILLO de cada canción
      // se guarda como TEMA y sus 2 primeros compases se REINSERTAN en los demás
      // estribillos de la misma canción → hay algo reconocible que VUELVE, que es lo
      // que hace que suene a "canción" y no a stream infinito (cada frase era nueva
      // y nada se repetía de forma reconocible). El reroll lo limpia (canción nueva
      // = tema nuevo) y la escala es estable intra-canción (lock determinista), así
      // que la reinserción literal es armónicamente segura.
      window.FraseRealYTema.aplicarTemaDeCancionAlLead(midiClip, { clip, trackId, genreForLead, sectionForClip });
      // OSTINATO CÍCLICO (cyclic-ostinato.js): kalimba/đàn tranh no tocan frases
      // lineales — su idioma son células que ciclan siguiendo la armonía. Tesela la
      // célula del primer compás (material del modelo, no inventado) con transposición
      // por compás y variación de octava cada 4º. ANTES de los folds de registro
      // (que re-encajan cualquier transposición fuera de tesitura).
      if (typeof window.applyCyclicOstinato === "function") {
        const ostinatoNotes = window.applyCyclicOstinato(midiClip.notes, {
          bankId: (typeof getGenreTrackInstrument === "function"
            ? String(getGenreTrackInstrument(state.autoComposerGenre, trackId) || "") : ""),
          stepsPerBar: window.STEPS || 16,
          bars: Math.max(1, Math.round(Number(clip.durationBars) || 1)),
          chordRootPerBar: chordRootPerBarForClip,
        });
        // La marca la lee PeriodoDelSolista: un ciclo de lamelófono no es una frase que exponer y variar.
        midiClip.__cicloDeLamelofono = Array.isArray(ostinatoNotes) && ostinatoNotes.length > 0;
        if (midiClip.__cicloDeLamelofono) {
          midiClip.notes = ostinatoNotes;
          traceComposition({ generator: "CyclicOstinato", role: "lead" });
        }
      }
      // REGISTRO de la guitarra: el lead llegaba a MIDI 74 (D5) en estribillos =
      // "muy aguda para rock". En vez de bajar una octava a ciegas, PLEGAMOS cada
      // nota a un registro fijo de guitarra de rock [40-67] (E2-G4): las notas
      // demasiado agudas bajan una octava, las muy graves suben → la guitarra se
      // queda siempre en su sitio, ni chillona ni embarrada. Ajustable en vivo:
      //   window.GUITAR_LEAD_FLOOR (def 40) / window.GUITAR_LEAD_CEIL (def 67).
      // Banco REAL asignado a este track. Salsa/latin ponen TROMPETA en guitar_lead:
      // NO debe usar el registro de guitarra [40-67] (la trompeta no llega a 40-51 →
      // suena grave/turbia/desafinada); tiene su propio plegado al sweet spot abajo.
      const trackInstrumentBankForFold = window.UtilesDeClipMidi.bancoEfectivoDePista(trackId);
      const trackIsWindBrass = /(trumpet|cornet|flugelhorn|fluegelhorn|trombone|sax|brass|horn|tuba|clarinet|flute|ney)/.test(trackInstrumentBankForFold);
      if (/guitar/.test(trackLower) && !trackIsWindBrass) {
        const floor = Number(window.GUITAR_LEAD_FLOOR) || 40;
        // Techo 67→64 (G4→E4): por encima de ~E4 la guitarra lead se oía "muy aguda y
        // afilada" (el cuerpo del ampli a 280Hz no calienta esas notas). Bajar 3 semitonos
        // la mantiene en su zona con cuerpo. Ajustable: window.GUITAR_LEAD_CEIL.
        const ceil = Number(window.GUITAR_LEAD_CEIL) || 64;
        for (let ni = 0; ni < midiClip.notes.length; ni += 1) {
          const note = midiClip.notes[ni];
          if (note && Number.isFinite(note.pitch)) {
            let p = note.pitch;
            while (p > ceil) p -= 12;
            while (p < floor) p += 12;
            note.pitch = p;
          }
        }
      }
      // (La trompeta se pliega ahora en aplicarPliegueRegistroLead — tabla acousticFold —
      // para cubrir por igual el lead Y la sección; el bloque inline de antes era solo
      // para el lead. Ver el helper más abajo, se llama justo después.)
      // CUERDA/VIENTO solista — el MISMO problema que la trompeta de arriba, generalizado
      // a los demás bancos acústicos de tesitura limitada (violín/fiddle/cello/sax/
      // clarinete). Cada uno canta en un registro; por encima el sample se estira
      // (fino/CHILLÓN) o sale del rango muestreado (desafine). El clamp del SymbolicComposer
      // ya los protege en su ruta, pero cuando el compositor devuelve null (dado de
      // learnedChance / guard de duplicado) el lead cae a signature-layers/clipNotes SIN
      // ese clamp → aquí lo plegamos como RED DE SEGURIDAD final, sobre los pitches ya
      // resueltos, sea cual sea su origen. Topes = zona cantábile (ver symbolic-composer:
      // LEAD_REGISTER_CEIL).
      window.UtilesDeClipMidi.aplicarPliegueRegistroLead(midiClip, { trackInstrumentBankForFold, trackIdParaRegistro: trackId });
      // GAITA: el chanter es agudo y estrecho (G4-G5 = MIDI 67-79). Si la gaita es
      // el lead activo, plegamos la melodía a su registro NATIVO [67-81]: si no, la
      // línea (centrada ~55-66) se tocaba pitch-shifteada una octava abajo desde la
      // muestra de G4 → sonaba grave, turbia y floja ("no la aprecio por ningún
      // lado"). El techo 84 hacía que algunos adornos saltasen a una zona demasiado
      // brillante; 81 conserva el carácter sin chillar tanto.
      if (state.autoComposerSessionLeadBank === "bagpipe") {
        for (let ni = 0; ni < midiClip.notes.length; ni += 1) {
          const note = midiClip.notes[ni];
          if (note && Number.isFinite(note.pitch)) {
            let p = note.pitch;
            while (p < 67) p += 12;
            while (p > 81) p -= 12;
            note.pitch = p;
          }
        }
      }
      // LEAD ELECTRÓNICO — domar el registro: el modelo de goa/psy genera frases
      // que saltan 3-4 octavas (MIDI 36→84) → "una locura" caótica en un synth.
      // Plegamos cada nota a una ventana de ~2 octavas [55-79] (G3-G5): mantiene
      // el contorno y el pitch-class pero sin saltos enormes. Solo electrónicos
      // (la guitarra/gaita/banda ya tienen su propio plegado arriba).
      if (!/guitar/.test(trackLower)
          && state.autoComposerSessionLeadBank !== "bagpipe"
          && typeof window.isElectronicGenre === "function"
          && window.isElectronicGenre(state.autoComposerGenre)) {
        const foldFloor = Number(window.ELECTRONIC_LEAD_FLOOR) || 55;
        const foldCeil = Number(window.ELECTRONIC_LEAD_CEIL) || 79;
        for (let ni = 0; ni < midiClip.notes.length; ni += 1) {
          const note = midiClip.notes[ni];
          if (note && Number.isFinite(note.pitch)) {
            let p = note.pitch;
            while (p > foldCeil) p -= 12;
            while (p < foldFloor) p += 12;
            note.pitch = p;
          }
        }
      }
      // VARIACIÓN DE REGISTRO del stab/arp por CANCIÓN: el reroll cambia escala/tónica
      // pero el stab se sentía "siempre la misma línea". Lo desplazamos de octava según
      // la variante de canción (autoComposerSongVariant) → cada tema coloca el stab en un
      // registro distinto (grave/medio/agudo). Solo stab/arp de electrónica.
      if (/(stab|arp)/.test(trackLower) && typeof window.isElectronicGenre === "function"
          && window.isElectronicGenre(state.autoComposerGenre)) {
        // Tercera ruta con la misma tabla sesgada: equilibrada el 2026-09-05 por el mismo
        // motivo que las otras dos. OJO, deuda que NO se toca aquí: abajo se CLAMPEA a
        // 40..88 y el bloque de 2026-08-10 explica por qué eso aplasta (todas las notas
        // pasadas acaban en el mismo pitch = pitido plano); la vía buena es plegar por
        // octavas. Se deja anotado en vez de cambiarlo a ciegas dentro de este monolito.
        const stabOctByVariant = [0, 12, -12, 0];
        const stabOct = stabOctByVariant[(((Number(state.autoComposerSongVariant) || 0) % 4) + 4) % 4];
        if (stabOct) {
          for (let ni = 0; ni < midiClip.notes.length; ni += 1) {
            const note = midiClip.notes[ni];
            if (note && Number.isFinite(note.pitch)) {
              note.pitch = Math.max(40, Math.min(88, note.pitch + stabOct));
            }
          }
        }
      }
      // BANDA modo 'riff' (verse/prechorus/intro/outro): frase ADELGAZADA en
      // ráfagas + velocity ×0.85 → el lead acompaña sin protagonizar; la frase
      // PLENA queda reservada a chorus/solo/bridge (contraste de canción real).
      if (bandLeadSectionMode === "riff" && midiClip.notes.length > 4) {
        const riffModeSource = midiClip.notes
          .filter((n) => n && Number.isFinite(n.pitch))
          .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
        const thinnedNotes = [];
        let inThinGap = false;
        for (const note of riffModeSource) {
          const keepChance = inThinGap ? 0.4 : 0.75;
          if (tiradaDelCompas() > keepChance) { inThinGap = true; continue; }
          inThinGap = false;
          note.velocity = Math.max(1, Math.round((Number(note.velocity) || 90) * 0.85));
          thinnedNotes.push(note);
        }
        if (thinnedNotes.length >= 3) midiClip.notes = thinnedNotes;
      }
      // INGRAVIDEZ — melodía FANTASMAL con deriva: el modelo devuelve frases
      // completas y constantes (8-16 notas, velocity 80-106) que cobran
      // demasiada fuerza para un género de flotar/dormir. Por clip:
      //  1) PRESENCIA variable (0.2-0.7): a veces casi no existe, a veces medio
      //     presente → la melodía va y viene, no es constante.
      //  2) huecos en RÁFAGAS (estando en silencio cuesta volver a entrar) →
      //     silencios largos, no picoteo; las notas supervivientes se ALARGAN
      //     (se desvanecen en el reverb 0.74 / delay 0.66 del género).
      //  3) velocity hundido (×0.4-0.7) = lejanía.
      //  4) ECOS fantasma: ~1/3 de las notas se replican unos steps después,
      //     flojas y a veces una octava arriba (espectral).
      //  5) DERIVA (~35% de los clips): random-walk acumulativo de la altura,
      //     cuantizado a la escala activa, y el final se va perdiendo (cada vez
      //     más flojo) → "desvaría" sin romper la tonalidad.
      if (genreForLead === "ingravidez"
          && midiClip.notes.length > 2) {
        window.SostenidosIngravidez.aplicarFantasmaAlLead(midiClip, { clip, trackId });
      }
      capMelodicClipDensity(midiClip);
      window.UtilesDeClipMidi.applyDeterministicClipVariation(midiClip, clip, trackId, bandLeadSectionMode === "riff" ? "lead-riff" : "lead");
      // Técnica de guitarrista (slides/bends/gracias/ring-out) DESPUÉS de la variación:
      // la variación reordena/poda alturas y un slide escrito antes apuntaría a una nota
      // que ya no existe.
      window.GuitarrasDeClip.aplicarTecnicaDeGuitarraBanda(midiClip, { clip, trackId, genreForLead });
      // FRASEO DE CANTAUTOR — EN LA CADENA QUE SU LEAD USA DE VERDAD (2026-08-05).
      // El primer intento lo colgué de la ruta genérica de clipNotes y no tuvo efecto
      // medible: el lead de acustico sale por ESTA cadena (compositor simbólico). El
      // perfil del género declara restChance 0.40 y nadie lo leía — medido: 83 % de
      // ocupación con 2 respiraciones en 10 clips, un chorro. Una voz frasea en tramos
      // de ~2 compases y RESPIRA: al final de cada compás impar se abre una ventana de
      // 4 pasos; la última nota antes del hueco se tiende hasta su borde (el cantante
      // sostiene y luego toma aire).
      if (genreForLead === 'acustico'
          && Array.isArray(midiClip.notes) && midiClip.notes.length >= 4) {
        const SPBcant = window.STEPS || 16;
        const barsCant = Math.max(1, Math.round((Number(midiClip.length) || SPBcant) / SPBcant));
        for (let bC = 0; bC < barsCant; bC += 1) {
          if ((bC % 2) !== 1) continue;
          const inicioHueco = bC * SPBcant + (SPBcant - 4);
          const finHueco = (bC + 1) * SPBcant;
          let ultimaAntes = null;
          midiClip.notes = midiClip.notes.filter((nC) => {
            const iniC = Math.round(Number(nC.startStep) || 0);
            if (iniC >= inicioHueco && iniC < finHueco) return false;
            if (iniC < inicioHueco) {
              const finC = iniC + Math.max(1, Math.round(Number(nC.durationSteps) || 1));
              if (finC > inicioHueco) nC.durationSteps = Math.max(1, inicioHueco - iniC);
              if (!ultimaAntes || iniC > Math.round(Number(ultimaAntes.startStep) || 0)) ultimaAntes = nC;
            }
            return true;
          });
          if (ultimaAntes) {
            const iniU = Math.round(Number(ultimaAntes.startStep) || 0);
            ultimaAntes.durationSteps = Math.max(Number(ultimaAntes.durationSteps) || 1, inicioHueco - iniU);
          }
        }
      }
      // CELTA: idioma de tonada — re-tiempo a 6/8 (jig/muiñeira) + ornamentos cut/roll/grace.
      // Tras todos los plegados de registro (opera sobre los pitches finales). Solo actúa
      // si el género es celta; el módulo se autogestiona por receta (reel/polca = 4/4 intacto).
      // ORNAMENTACIÓN DEL MAQAM (r262): mordente, apoyatura desde abajo y portamento por
      // grados de la escala viva. El maqam ya tenía escala real y microtonos, pero las
      // notas salían RECTAS — y un maqam recto suena a escala exótica, no a música árabe.
      if (typeof window.applyMaqamIdiom === "function") {
        window.applyMaqamIdiom(midiClip, {
          genre: state.autoComposerGenre,
          stepsPerBar: window.STEPS || 16,
          seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
          trackId,
          startBar: window.UtilesDeClipMidi.compasMusicalDelClip(clip),   // el director necesita saber dónde cae la cadencia
        });
      }
      if (typeof window.applyCeltaIdiom === "function") {
        window.applyCeltaIdiom(midiClip, {
          genre: state.autoComposerGenre,
          recipe: window.UtilesDeClipMidi.recetaVivaDeCancion().name,
          stepsPerBar: window.STEPS || 16,
          seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
          // Compás MUSICAL: de aquí salen el rol de frase de la tonada (pregunta/respuesta)
          // Y la cadencia del director. Con el compás local, la forma AABB se reiniciaba en
          // cada vuelta de la ventana del arreglo.
          barIndex: window.UtilesDeClipMidi.compasMusicalDelClip(clip),
        });
      }
      // BANDA: anclar las notas ESTRUCTURALES del lead al acorde del compás. El lead del
      // SymbolicComposer compone su propia melodía (no dobla el riff) y a veces sus notas largas/
      // fuertes chocan con la armonía → "cada uno va por su lado". Anclar solo lo estructural lo
      // encaja con la banda sin matar el movimiento melódico. Solo géneros de banda (celta/
      // electrónico/balcánico tienen su propio idioma). Opera sobre los pitches finales.
      if (typeof window.anchorBandLeadToChord === "function") {
        const genreKeyLead = String(state.autoComposerGenre || "").toLowerCase();
        const esGeneroBanda = (typeof window.isBandGenre === "function")
          ? window.isBandGenre(genreKeyLead)
          : !!(window.AUTO_COMPOSER_REAL_BAND_GENRES
            && typeof window.AUTO_COMPOSER_REAL_BAND_GENRES.has === "function"
            && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(genreKeyLead));
        // ORQUESTA TAMBIÉN (2026-07-29). El anclaje era sólo para géneros de banda, y
        // classical/orchestral/cinematic no lo son: sus voces melódicas —lead, winds,
        // instrument— componían cada una por su lado sin mirar el acorde del compás. Medido
        // con el detector de patologías: `lead × winds` con 10,3% de 2ª menor y 8,1% de 9ª
        // menor SOSTENIDAS (compás 53: G#4 contra A5). Una 9ª menor mantenida entre dos
        // voces cantando a la vez no es color, es descoordinación.
        // Es seguro para el idioma clásico: el módulo sólo mueve notas ESTRUCTURALES (largas
        // o en pulso fuerte), con un tope de ±2 semitonos, así que una disonancia lejana se
        // respeta como color intencional y las notas de paso no se tocan.
        const esOrquestal = /^(classical|orchestral|cinematic)$/.test(genreKeyLead)
         ;
        // raggamuffin (2026-09-02): mismo motivo que la ruta de banco — sin ancla su lead
        // ignoraba raggaSleng/raggaBounce y sostenía notas contra el acorde del compás.
        if (esGeneroBanda || esOrquestal || genreKeyLead === 'raggamuffin') {
          const phraseRootLead = Number(state.autoComposerPhraseRoot);
          window.anchorBandLeadToChord(midiClip, {
            genre: genreKeyLead,
            chordRootPerBar: chordRootPerBarForClip,
            tonic: Number.isFinite(phraseRootLead) ? phraseRootLead + keyShiftForClip : phraseRootLead,
            scaleIntervals: (typeof window.getAutoComposerScaleIntervals === "function")
              ? window.getAutoComposerScaleIntervals(null) : null,
            stepsPerBar: window.STEPS || 16,
          });
        }
      }
      // SKA/REGGAE: articular la LÍNEA DE METALES (trompeta lead) como sección con carácter por
      // subestilo — stabs picados (ska/steppers/dancehall) o swells legato (roots/dub/lovers).
      // Tras el anclaje al acorde (opera sobre la articulación, no los pitches).
      if (typeof window.applyReggaeHorns === "function") {
        window.applyReggaeHorns(midiClip, {
          genre: state.autoComposerGenre,
          stepsPerBar: window.STEPS || 16,
        });
      }
      // BALCÁNICO: idioma aksak — encaje en escala (frigio dominante / 2ª aumentada) +
      // acento en los pulsos fuertes del esqueleto impar + ornamentación densa (trinos/cuts).
      // Solo actúa si el género es balcánico; se autogestiona por receta (compás del nombre).
      if (typeof window.applyBalkanIdiom === "function") {
        window.applyBalkanIdiom(midiClip, {
          genre: state.autoComposerGenre,
          seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
          stepsPerBar: window.STEPS || 16,
          startBar: window.UtilesDeClipMidi.compasMusicalDelClip(clip),   // el director necesita saber dónde cae la cadencia
          pista: trackId,   // el glissando es del violín, no del clarinete ni de la trompeta (expresar)
        });
      }
      // GYPSY SWING / MANOUCHE: enclosures cromáticos (aproximación bebop del manouche) sobre la
      // línea del lead. El swing ternario lo pone get-step-timing; esto añade el encierro. Solo gypsyswing.
      if (typeof window.applyGypsySwingIdiom === "function") {
        window.applyGypsySwingIdiom(midiClip, {
          genre: state.autoComposerGenre,
          seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
        });
      }
      // ELECTRÓNICO: glide de 303, retrigger que acelera, salto de octava y acento de
      // máquina. La familia con MÁS géneros era la única sin idioma de ornamentación —
      // 24/100 de media en "adornos", con edm/minimal/techhouse/deephouse a cero.
      if (typeof window.applyElectronicIdiom === "function") {
        window.applyElectronicIdiom(midiClip, {
          genre: state.autoComposerGenre,
          trackId,
          seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
          startBar: window.UtilesDeClipMidi.compasMusicalDelClip(clip),   // el gate de trance solo entra en la subida
        });
      }
      // MEDIEVAL: organum paralelo (la melodía duplicada a la quinta), hoquetus, doble
      // final ouvert/clos y cadencia de doble sensible. Son técnicas documentadas de los
      // siglos IX-XIV, no adornos: es lo que separa este género de "un celta lento".
      if (typeof window.applyMedievalIdiom === "function") {
        window.applyMedievalIdiom(midiClip, {
          genre: state.autoComposerGenre,
          trackId,
          seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
        });
      }
      // FLAMENCO: ornamentación del TOQUE sobre la línea del lead — ligados/apoyaturas y
      // mordentes/quejíos (la falseta), con el color del b2 frigio. Solo actúa en flamenco.
      if (typeof window.applyFlamencoIdiom === "function") {
        window.applyFlamencoIdiom(midiClip, {
          genre: state.autoComposerGenre,
          seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
          startBar: window.UtilesDeClipMidi.compasMusicalDelClip(clip),
        });
      }
      if (typeof normalizeMidiClipNotePositionsInClip === "function") {
        normalizeMidiClipNotePositionsInClip(midiClip);
      }
      midiClip.modifiedAt = Date.now();
      // FORMA DE TONADA AABB: una tonada irlandesa RECURRE (A A B B y vuelta), no es variación
      // infinita — esa repetición reconocible es lo que la hace "una tonada". Cacheamos la frase
      // del lead por SLOT de un periodo de 8 compases; cuando vuelve el mismo slot, REUSAMOS la
      // frase (transpuesta al acorde actual, contorno intacto) → la tonada vuelve. Reset por
      // canción (autoComposerSongCounter). Solo celta lead.
      if (!midiClip.__celtaTuned   // si la plantilla de tonada actuó, ya hay forma AABB → no doblar
          && /(celtic|celta)/.test(genreForLead) && isLeadForModel
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        // SET/MEDLEY también en canciones de MODELO (las de plantilla ya rotan
        // vía CELTA_SET_BARS): la clave incluye el SET de 32 compases → cada
        // set re-cachea una frase nueva del modelo = la sesión encadena
        // tonadas en vez de recurrir la misma 96 compases ("no parece que
        // cambie"). Knob: CELTA_MODEL_SET_BARS (def 32).
        const setBarsModelo = Math.max(8, Math.round(Number(window.CELTA_MODEL_SET_BARS) || 32));
        const songIdTune = (Number(state.autoComposerSongCounter) || 0) * 131
          + Math.floor(Math.max(0, Math.round(Number(clip.startBar) || 0)) / setBarsModelo);
        if (state.__celtaTuneSong !== songIdTune || !state.__celtaTuneCache) {
          state.__celtaTuneCache = {}; state.__celtaTuneSong = songIdTune;
        }
        // Periodo 16 = tonada AABB: parte A (compases 0-7, registro base) + parte B ("the turn",
        // 8-15, melodía distinta MÁS AGUDA). El tema AB recurre cada 16 compases (reconocible).
        const periodoTune = 16;
        const slotTune = (((Math.round(Number(clip.startBar) || 0)) % periodoTune) + periodoTune) % periodoTune;
        const esParteB = slotTune >= 8;                            // B = "the turn" (segunda mitad)
        const cachedTune = state.__celtaTuneCache[slotTune];
        const rootNowTune = Math.round(Number(chordRootForClip) || 0);
        if (cachedTune && Array.isArray(cachedTune.notes) && cachedTune.notes.length) {
          let shiftTune = rootNowTune - cachedTune.root;
          while (shiftTune > 6) shiftTune -= 12;
          while (shiftTune < -6) shiftTune += 12;                 // transposición mínima (mantiene registro)
          midiClip.notes = cachedTune.notes.map((n) => ({ ...n, pitch: Math.max(36, Math.min(96, (Number(n.pitch) || 60) + shiftTune)) }));
          if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
          midiClip.modifiedAt = Date.now();
        } else {
          // Primera vez en este slot. La parte B "gira" hacia arriba (the turn): +5 (4ª justa),
          // acotada a 81 para no chillar (queja histórica "violines muy agudos"). Flag CELTA_AABB_TURN.
          if (esParteB) {
            midiClip.notes = midiClip.notes.map((n) => ({ ...n, pitch: Math.min(81, (Number(n.pitch) || 60) + 5) }));
            if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
            midiClip.modifiedAt = Date.now();
          }
          state.__celtaTuneCache[slotTune] = { root: rootNowTune, notes: midiClip.notes.map((n) => ({ ...n })) };
        }
      }
      // DOBLES CUERDAS DEL FIDDLE: ver aplicarDoblesCuerdasFiddle. Solo violín/fiddle, tras la caché AABB (no se
      // hornea en la tonada).
      if (/(celtic|celta)/.test(genreForLead) && isLeadForModel
          && /(violin|fiddle)/.test(trackInstrumentBankForFold)
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        window.CeltaDeClip.aplicarDoblesCuerdasFiddle(midiClip, (barIdx) => ((Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[barIdx])))
          ? Number(chordRootPerBarForClip[barIdx])
          : (Number.isFinite(chordRootForClip) ? chordRootForClip : 62)));
      }
      // RESPIRACIÓN DE VIENTOS (wind-breath.js): si el banco del lead es un viento/
      // metal, recorta la nota previa cada pocas notas para dejar SILENCIO real —
      // el humanizer solo retrasaba el onset y el viento sonaba en legato perpetuo.
      // Antes del arco de frase (que añade su propia respiración de cadencia encima).
      if (typeof window.applyWindBreathToClipNotes === "function") {
        window.applyWindBreathToClipNotes(midiClip.notes, {
          bankId: trackInstrumentBankForFold || state.autoComposerSessionLeadBank || "",
        });
      }
      // ARTICULACIÓN POR CLASE (instrument-articulation.js): arcos LIGAN (huecos
      // accidentales de 1-2 steps se cierran), pulsados/mazas RESUENAN (duraciones
      // cortas estrangulaban el decay natural en el gate del sampler). Solo toca
      // duraciones, nunca pitches/onsets. Vientos fuera (WIND_BREATH manda).
      // Opt-out A/B: INSTRUMENT_ARTICULATION (inlineado el 2026-10-16: siempre activo) = false.
      if (typeof window.applyInstrumentArticulation === "function") {
        window.applyInstrumentArticulation(midiClip.notes, {
          bankId: trackInstrumentBankForFold || state.autoComposerSessionLeadBank || "",
        });
      }
      // CUERDA PULSADA POR BANCO (plucked-string-expression.js, 2026-08-22): las capas que
      // separan una guitarra de un secuenciador —la cuerda RESUENA hasta la siguiente pulsación
      // y ningún guitarrista pulsa dos notas iguales— nacieron en flamenco y se generalizaron
      // hace un mes… pero solo las llamaban flamenco y gypsy swing. Cantautor (acustico), cuyo
      // solista ES la guitarra española, y bossa nova no las recibían: la guitarra que canta
      // salía nota a nota, con aire delante de cada una. Aquí se decide por BANCO (como
      // wind-breath y la articulación de clase), y se deja fuera a los géneros con idioma
      // propio, que ya las aplican con sus parámetros. Solo las dos capas FÍSICAS: el acento
      // de compás es idiomático (2-4 en manouche, 3-6-8-10-12 en flamenco) y no se adivina.
      // Opt-out A/B: window.PLUCKED_STRING_EXPRESSION = false (apaga también flamenco/manouche).
      {
        const bancoDelLead = String(trackInstrumentBankForFold || state.autoComposerSessionLeadBank || "").toLowerCase();
        // +ELÉCTRICA (2026-08-28, oído: "toca como notas sueltas sin continuidad"): el
        // regex solo cubría las pulsadas ACÚSTICAS — el lead eléctrico de rock/blues
        // nunca ligaba. Una eléctrica sostiene aún más que una española: el legato es
        // su idioma. Los guitarristas cantabile (lamento/fuzz-wah/mariposa) ligan con
        // hueco más ancho: sus frases viven del sustain.
        const esGuitarraPulsada = /(guitar-spanish|guitar-classical|guitar-flamenca|guitar-kar|guitar-electric|distorted|nylon|ukulele|saz|sitar|banjo|oud)/.test(bancoDelLead);
        const generoConIdiomaPropio = /^(flamenco|gypsyswing|balkan|balkanbeats)$/.test(genreForLead);
        if (esGuitarraPulsada && !generoConIdiomaPropio && typeof window.aplicarLegatoDeCuerda === "function") {
          const modeloLegato = window.GuitarristaDeLaCancion ? window.GuitarristaDeLaCancion.modelo() : null;
          const huecoLegato = (modeloLegato && /^(lamento|fuzz-wah|mariposa)$/.test(modeloLegato.nombre)) ? 3 : 2;
          window.aplicarLegatoDeCuerda(midiClip.notes, { huecoMaximo: huecoLegato });
          if (typeof window.aplicarArcoDinamico === "function") {
            window.aplicarArcoDinamico(midiClip.notes, { seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip), profundidad: 0.18, jitterDedos: 6 });
          }
        }
      }
      // MINI-PLAN DE FRASE COMPARTIDO (shared-phrase-arc.js): arco de tensión por
      // frase de 4 compases ABSOLUTOS (mismo para el bajo) + respiración de cadencia
      // (los últimos steps del compás de cadencia quedan en silencio real → la frase
      // termina y el counterline antifónico tiene dónde contestar). Tras la caché
      // celta AABB (el arco no se hornea en la tonada cacheada) y antes de publicar
      // los onsets del diálogo (que deben reflejar las notas finales).
      // FRASEO DE VIENTO (wind-phrasing.js): respiración real cada ~2 compases y
      // cierre de frase SOSTENIDO, decidido por BANCO (sax/metal/madera), no por
      // género. Va antes de las apoyaturas para darles notas largas donde apoyar.
      if (typeof window.applyWindPhrasingToClipNotes === "function") {
        midiClip.notes = window.applyWindPhrasingToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
          track: trackId,
          genre: genreForLead,
        });
      }
      // CONTORNO EMOCIONAL (emotion-contour.js): ver la nota gemela en
      // generarDesdeClipNotes. Solo corrige las frases que CONTRADICEN la emoción
      // declarada; las que ya van en su dirección salen intactas.
      if (typeof window.applyEmotionContourToClipNotes === "function") {
        midiClip.notes = window.applyEmotionContourToClipNotes(midiClip.notes);
        midiClip.__emotionShaped = true;   // sello para eval:artistica: este clip pasó por el pase emocional
      }
      // APOYATURAS DE TENSIÓN (dramaturgia F3-2, ver tension-ornaments.js): la
      // línea del lead APOYA (disonancia breve que resuelve) con densidad ∝ la
      // tensión del compás. Antes del arco de frase, para que el arco module
      // también las apoyaturas.
      if (typeof window.applyTensionOrnamentsToClipNotes === "function") {
        midiClip.notes = window.applyTensionOrnamentsToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
        });
      }
      // AGÓGICA (dramaturgia F3-3, ver melodic-agogics.js): rubato dentro de la
      // rejilla para géneros expresivos (jazz/blues/étnicos…); gate por género
      // dentro del propio pase.
      if (typeof window.applyMelodicAgogicsToClipNotes === "function") {
        midiClip.notes = window.applyMelodicAgogicsToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
        });
      }
      // CLAVE (dramaturgia F4, ver clave-grid.js): el lead de salsa/latin respira
      // con la clave 3-2/2-3 de la canción (gate por género dentro del pase).
      if (typeof window.applyClaveAccentsToClipNotes === "function") {
        midiClip.notes = window.applyClaveAccentsToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
        });
      }
      if (typeof window.applySharedPhraseArcToClipNotes === "function") {
        midiClip.notes = window.applySharedPhraseArcToClipNotes(midiClip.notes, {
          startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          stepsPerBar: window.STEPS || 16,
          role: "lead",
          // Acorde por compás → resolución de cadencia (gramática de frase):
          // la nota final de cada frase se guía a tónica/3ª/5ª del compás.
          chordRootPerBar: chordRootPerBarForClip,
        });
      }
      if (window.FlamencoDeClip.sanearClipFinal(midiClip, trackLower)) {
        if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
      }
      // LA MELODÍA APRENDIDA SE POSA EN EL ACORDE AL ESCRIBIRSE (2026-11-06, PLAN-PARTITURA-VERTICAL F6): la frase del
      // banco y el período ya se posaban (F4 t1); esta ruta no, y FuerteEsAcorde.aplicar le pasaba la regla del solista
      // después (lead de disco: 333 notas por canción; guitar_lead de soul: 88). Con las notas en su sitio final, tras
      // fraseo, ornamentos y agógica. El riff no: se respeta tal cual (esRiffQueSeRespeta).
      if (bandLeadSectionMode !== "riff") {
        window.FraseRealYTema?.posarLaFraseEnElAcorde?.(midiClip, trackLower, chordRootPerBarForClip);
      }
      // DIÁLOGO LEAD↔RÍTMICA:
      // cuando el lead es el PROTAGONISTA (modo melody, no el riff adelgazado),
      // publicamos sus ONSETS FUERTES (notas largas/acentuadas) por paso-de-compás.
      // La guitarra rítmica los lee y deja hueco (salta rasgueos débiles que caen
      // encima) → embrión de call-response, "la banda se escucha". Solo informa; no
      // toca el lead. En modo riff/otros, limpiamos para no dejar onsets rancios.
      if (bandLeadSectionMode !== "riff") {
        state.autoComposerLeadOnsets = computeLeadStrongOnsets(midiClip.notes, window.STEPS || 16);
        // EL DETALLE VIAJA CON EL PLANO (2026-07-31): este publicador re-escribía solo
        // el set colapsado y dejaba el detalle por compás RANCIO (de otro clip) — el
        // acompañamiento habría dialogado contra una falseta que ya no suena. Ambos se
        // publican del MISMO clip, con base en su compás musical real.
        const detallePorCompas = computeLeadStrongOnsetsPorCompas(midiClip.notes, window.STEPS || 16);
        state.autoComposerLeadOnsetsPorCompas = detallePorCompas
          ? { base: window.UtilesDeClipMidi.compasMusicalDelClip(clip), compases: detallePorCompas }
          : null;
        // Y LA TESITURA (2026-09-09, registro negociado): el lead publicaba CUÁNDO ataca pero no
        // DÓNDE vive. Sin eso, el acompañamiento no puede apartarse en altura y las dos voces se
        // emborronan en la misma octava. Se publica del mismo clip y caduca con él, igual que los
        // onsets — la lección del detalle rancio de arriba vale igual aquí.
        const alturasLead = midiClip.notes
          .map((n) => Math.round(Number(n && n.pitch)))
          .filter((p) => Number.isFinite(p));
        state.autoComposerLeadTesitura = alturasLead.length
          ? { min: Math.min(...alturasLead), max: Math.max(...alturasLead) }
          : null;
      } else {
        state.autoComposerLeadOnsets = null;
        state.autoComposerLeadOnsetsPorCompas = null;
        state.autoComposerLeadTesitura = null;
      }
      // MOTOR DE TEMA (song-theme.js): la observación/inyección vivía AQUÍ (solo rama learned)
      // → los géneros 100% banco (toda la electrónica) y ~40% de banda NUNCA recibían la
      // dramaturgia F1-F4 (fragmentación build/apoteosis peak/cita del bajo) = "SIN-MOTIVO"
      // medido en el eval. Movida al caller común (tras generarLeadConModelo) para cubrir
      // TODAS las rutas (banco/celta/learned). Auditoría composición 07-23, Fase 1.
      traceComposition({
        generator: learnedMelody.meta?.generator || "SymbolicComposer",
        role: bandLeadSectionMode === "riff" ? "lead-riff" : "lead",
        chordSymbol: learnedMelody.meta?.chordSymbol || state.autoComposerBandChordSymbol || "",
      });
      return true;
    }
    return false;
  }

  window.LeadConModelo = {
    capMelodicClipDensity,
    computeLeadStrongOnsets,
    computeLeadStrongOnsetsPorCompas,
    anclarSostenidasAlAcordeDelCompas,
    generarLeadConModelo,
    adaptarLaVozDelAlmaAlPulsoDeLaBase,
    adaptarLaVozDelAlmaEnElPuntoUnico,
  };
})();

/**
 * ============================================================================
 * ARRANGEMENT HELPERS MODULE
 * Funciones auxiliares, iconos y utilidades del arrangement
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // IS AUDIO ARRANGEMENT CLIP
  // ============================================

  function isAudioArrangementClip(clip) {
    if (!clip) return false;
    const clipType = String(clip.type || "").toLowerCase();
    return clipType === "audio" || clipType === "loop" || Boolean(clip.audioBuffer || clip.audioId);
  }

  // ============================================
  // C MAJOR DIATONIC CHORDS
  // ============================================

  const C_MAJOR_DIATONIC_CHORDS = [
    [60, 64, 67], // C (I)
    [62, 65, 69], // Dm (ii)
    [64, 67, 71], // Em (iii)
    [65, 69, 72], // F (IV)
    [67, 71, 74], // G (V)
    [69, 72, 76], // Am (vi)
    [71, 74, 77], // Bdim (vii°)
  ];

  // ============================================
  // GET ARRANGEMENT DIATONIC CHORD
  // ============================================

  // EL ACORDE-MOMENTO TAMBIÉN MANDA EN EL ARREGLO (2026-09-07, ficha de house: 27 notas del
  // bajo, 23 de chords y 15 del stab en desacuerdo de raíz, y choques bajo×stab). La cadencia
  // final (V→I), la submediante del clímax y la transgresión salen de chordMomentOffsetAtBar,
  // que consultaban los clips y la banda pero NO getArrangementDiatonicChord — y de aquí leen
  // el bajo en vivo (apply-bass-role, trigger-bass), los patrones por paso (track-step-trigger,
  // get-instrument-midi) y el panel. En los compases más dramáticos de cada canción los clips
  // cerraban en V→I mientras los patrones seguían el bucle. Una autoridad, no dos.
  // Devuelve el índice de grado a usar: el del momento si lo hay, si no el del bucle.
  function gradoDelAcordeMomento(safeBar, scaleIntervals, gradoDelBucle) {
    if (typeof window.chordMomentOffsetAtBar !== "function") return gradoDelBucle;
    let momento = null;
    try { momento = window.chordMomentOffsetAtBar(safeBar); } catch (e) { momento = null; }
    if (!Number.isFinite(momento)) return gradoDelBucle;
    const claseMomento = ((Math.round(momento) % 12) + 12) % 12;
    const clases = scaleIntervals.map((x) => ((Number(x) % 12) + 12) % 12);
    let mejor = gradoDelBucle; let distancia = 99;
    clases.forEach((c, i) => {
      const d = Math.min(Math.abs(c - claseMomento), 12 - Math.abs(c - claseMomento));
      if (d < distancia) { distancia = d; mejor = i; }
    });
    return mejor;
  }

  // EL GOA NO CAMBIA DE ACORDE (2026-10-23, el usuario: «suena chatarrero; lo de fuera tiene graves y progresiones
  // mucho mejor hechas»). Medido con demucs sobre 9 goa de referencia (psy británico, goa francés y melódico,
  // goa alemán…): el bajo se queda 17-56 compases en el mismo centro y lo que se mueve es el riff y el
  // filtro. El motor hacía lo contrario: bajo en pedal (bien) y pad, stab y lead cambiando de acorde CADA compás con la
  // progresión de trance épico de la cara (uplifting i-VI-III-VII), con un Fa mayor sobre el bajo en Fa#. Aquí, en las tres
  // fuentes de la raíz (esta, raizDelAcordeDelClip y raicesPorCompasDelClip), goa se queda en la tónica. Knob: GOA_CENTRO_FIJO.
  function centroFijoDeClub(genero) {
    if (window.GOA_CENTRO_FIJO === false) return false;
    return String(genero || (window.state || {}).autoComposerGenre || "").toLowerCase() === "goa";
  }

  // UN BORDÓN TAMBIÉN ES UNA PROGRESIÓN (2026-11-01, auditoría punto 32). Se exigían dos grados distintos para
  // no tomar por armonía un [0,0,0,0] sin más, y el pedal legítimo (i-i-i-i: bordón de asiandub, medieval, gabber,
  // minimal) caía a la tabla: bajo de Do paseando por La, Fa y Sol debajo de un bordón que no se mueve. Lo que hay
  // que tirar son los grados RANCIOS, los de otra canción u otro género, no los que repiten acorde; con el sello de
  // phrase-plan se sabe cuál es cuál, y sin él un resto del género anterior con dos grados pasaba por bueno.
  function gradosCompartidosVigentes(state) {
    const cancionActual = Number(state.autoComposerSongCounter) || 0;
    const hayGrados = (grados) => Array.isArray(grados) && grados.length > 0;
    const fotoDeLaCancion = state.__progresionCongeladaCancion;
    if (fotoDeLaCancion && fotoDeLaCancion.cancion === cancionActual && hayGrados(fotoDeLaCancion.grados)) return fotoDeLaCancion.grados;
    const sello = state.activeProgressionStamp;
    const selloFresco = sello && Number(sello.cancion) === cancionActual
      && String(sello.genero || "").toLowerCase() === String(state.autoComposerGenre || "").toLowerCase();
    return selloFresco && hayGrados(state.activeProgressionDegrees) ? state.activeProgressionDegrees : null;
  }

  // Las filas de GENRE_CHORD_PROGRESSIONS que arrancan en vi están escritas en la RELATIVA MAYOR (vi-IV-I-V por
  // i-VI-III-VII), pero el índice se aplica a la escala viva: sobre una menor, vi es el VI y toda la canción se
  // apoyaba en la sexta. Sobre una escala de tercera menor se corren dos grados, para que el vi sea la tónica.
  function gradoDeFilaSobreLaEscala(filaDeLaTabla, gradoDeLaFila, intervalosDeLaEscala) {
    const filaEnRelativaMayor = filaDeLaTabla[0] === 5;
    const escalaMenor = Array.isArray(intervalosDeLaEscala) && intervalosDeLaEscala.length === 7 && intervalosDeLaEscala[2] === 3;
    return filaEnRelativaMayor && escalaMenor ? (gradoDeLaFila + 2) % 7 : gradoDeLaFila;
  }

  function getArrangementDiatonicChord(barIndex = 0) {
    const state = window.state || {};
    const GENRE_CHORD_PROGRESSIONS = window.GENRE_CHORD_PROGRESSIONS || { default: [0, 3, 4, 0] };

    const safeBar = Math.max(0, Number(barIndex) || 0);
    let scaleDegree;
    let filaDeLaTabla = null;
    // ENSAMBLE (05-10, src/mando/mando-companero.js): con otro Ravero máster en la sala, manda el suyo. Sin él, AlineacionExterna no existe.
    const acordeExterno = window.AlineacionExterna?.acordeEn?.(safeBar);
    if (acordeExterno) return acordeExterno;

    // AUTORIDAD DE BANDA (2026-09-03, revisión de las autoridades armónicas): en los
    // géneros de banda los acordes por compás salen de band-composer
    // (bandState.currentProgression → getBandChordOffsetForBar), pero esta función —la
    // que leen el bajo de pasos, el midi legacy de instrumento y la traza de armonía—
    // seguía leyendo los grados del plan de frase, que para los géneros de banda
    // ESTRICTOS ni se publican (phrase-plan cede el mando) y quedaban rancios del género
    // anterior, o los de HarmonyEngine en pop/jazz/soul, que no son los que suenan en
    // los acordes. Dos verdades. Aquí, en banda, manda la de band-composer: la misma
    // tónica del plan más el offset del compás, en tríada diatónica. Knob:
    // window.ARMONIA_BANDA_CANONICA = false vuelve a los grados del plan.
    if (window.ARMONIA_BANDA_CANONICA !== false) {
      const generoBanda = String(state.autoComposerGenre || "").toLowerCase();
      const esBanda = (typeof window.isBandGenre === "function" && window.isBandGenre(generoBanda))
        || (window.AUTO_COMPOSER_REAL_BAND_GENRES instanceof Set && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(generoBanda));
      const bc = window.BandComposer || window._autoDjBandComposer;
      if (esBanda && bc && typeof bc.getBandChordOffsetForBar === "function") {
        const offsetBanda = bc.getBandChordOffsetForBar(generoBanda, safeBar);
        if (Number.isFinite(offsetBanda)) {
          const escalaBanda = (typeof window.getAutoComposerScaleIntervals === "function")
            ? window.getAutoComposerScaleIntervals(null) : null;
          const keyShiftBanda = Number(state.autoComposerKeyShift) || 0;
          const rootPlan = Number(state.autoComposerPhraseRoot);
          const tonicaPc = Number.isFinite(rootPlan) ? ((rootPlan % 12) + 12) % 12 : 0;
          const tonicaMidi = 60 + (tonicaPc > 6 ? tonicaPc - 12 : tonicaPc) + keyShiftBanda;
          const raizBanda = tonicaMidi + offsetBanda;
          if (bc.calidadDeFuera?.(raizBanda)) return [raizBanda, raizBanda + 4, raizBanda + 7];   // acorde de fuera: mayor
          if (Array.isArray(escalaBanda) && escalaBanda.length >= 5) {
            // Tercera y quinta diatónicas sobre la raíz de banda (el grado lo pone la escala).
            const clases = escalaBanda.map((x) => ((Number(x) % 12) + 12) % 12);
            const claseRaiz = ((raizBanda - tonicaMidi) % 12 + 12) % 12;
            let idx = clases.indexOf(claseRaiz);
            if (idx < 0) { let mejor = 0, dist = 99; clases.forEach((c, i) => { const d = Math.min(Math.abs(c - claseRaiz), 12 - Math.abs(c - claseRaiz)); if (d < dist) { dist = d; mejor = i; } }); idx = mejor; }
            const nota = (k) => { const c = clases[(idx + k) % clases.length]; let n = raizBanda + (((c - claseRaiz) % 12) + 12) % 12; if (n < raizBanda) n += 12; return n; };
            return [raizBanda, nota(2), nota(4)];
          }
          return [raizBanda, raizBanda + 4, raizBanda + 7];
        }
      }
    }

    const cambiosDeFuera = window.BandComposer?.cambiosDeFuera?.();
    if (cambiosDeFuera) {
      const tonica = 60 + (((Number(state.autoComposerPhraseRoot) || 0) % 12) + 12) % 12 + (Number(state.autoComposerKeyShift) || 0);
      const raiz = tonica + cambiosDeFuera[safeBar % cambiosDeFuera.length];
      const { tercera = 4, quinta = 7 } = window.UtilesDeClipMidi?.acordeDiatonicoDesde?.(raiz, 4, 11) || {};
      return [raiz, raiz + tercera, raiz + quinta];
    }

    // Fase 2 (coherencia armónica): si la melodía expuso su progresión, el bajo la
    // SIGUE (mismos grados, un acorde por compás como la melodía) en vez de su tabla
    // independiente. Así bajo y melodía tocan los mismos acordes, no solo la misma escala.
    //
    // LA MISMA FOTO QUE EL RESTO DE LA BANDA (2026-08-12, maratón: trance con bajo E
    // contra A# en tritono 7/13 compases). El builder de chordRootPerBar (refresh) usa
    // la progresión CONGELADA POR CANCIÓN (state.__progresionCongeladaCancion) y aquí
    // se leían los grados VIVOS: cuando phrase-plan avanza su plan a mitad de canción,
    // los consumidores de esta función (trigger-bass, get-instrument-midi) quedaban en
    // OTRA progresión que los clips del arreglo — dos fuentes legítimas descoordinadas,
    // el 4º motor del choque vertical. Prioridad: foto congelada de ESTA canción →
    // grados vivos → tabla por género. Qué vale y qué no: ver gradosCompartidosVigentes.
    const sharedDegreesCrudos = gradosCompartidosVigentes(state);
    // Período fundamental, no el log expandido — el mismo arreglo que el builder de
    // refresh-managed-clip-midi (ver el comentario largo allí): la publicación de
    // phrase-plan trae el ciclo REPETIDO hasta los compases del plan, y indexar con la
    // longitud del log desalinea la armonía a partir del primer wrap.
    const sharedDegrees = (() => {
      const g = sharedDegreesCrudos;
      if (!Array.isArray(g) || g.length < 2) return g;
      for (let p = 1; p < g.length; p += 1) {
        let repite = true;
        for (let i = p; i < g.length; i += 1) {
          if (Number(g[i]) !== Number(g[i % p])) { repite = false; break; }
        }
        if (repite) return g.slice(0, p);
      }
      return g;
    })();
    if (sharedDegrees) {
      scaleDegree = sharedDegrees[safeBar % sharedDegrees.length];
    } else {
      // Fallback: tabla por género (legacy), un acorde cada 2 compases.
      const genre = String(state.autoComposerGenre || "").toLowerCase();
      filaDeLaTabla = GENRE_CHORD_PROGRESSIONS[genre] || GENRE_CHORD_PROGRESSIONS.default;
      scaleDegree = filaDeLaTabla[Math.floor(safeBar / 2) % filaDeLaTabla.length];
    }
    const centroFijo = centroFijoDeClub();
    if (centroFijo) scaleDegree = 0;

    // Construir la triada diatónica sobre la ESCALA y TÓNICA REALES del AutoComposer.
    // Antes devolvía siempre C_MAJOR_DIATONIC_CHORDS (Do mayor fijo) → el bajo chocaba
    // con la melodía cuando el tema estaba en otra tonalidad o en modo menor (3ª mayor
    // contra menor). Fallback a Do mayor solo si no hay escala de 7 grados disponible.
    // Grados de la progresión sobre la escala ARMÓNICA (madre de las pentatónicas): con
    // cinco grados el acorde del compás caía fuera de la escala (2026-09-04).
    let scaleIntervals = (typeof window.gradosArmonicosVivos === "function")
      ? window.gradosArmonicosVivos("getArrangementDiatonicChord")
      : ((typeof window.getAutoComposerScaleIntervals === "function") ? window.getAutoComposerScaleIntervals(null) : null);
    // ESCALAS CORTAS → LA MADRE (2026-09-07, medido en deep house sobre pentatónica menor con
    // la ficha): apilar [d, d+2, d+4] sobre cinco grados daba acordes SIN TERCERA (Do-Fa-Si♭,
    // Sol♯-Do-Fa: cuartas y séptimas), y el usuario oyó "los eléctricos han perdido belleza".
    // El fallback anterior (Do mayor fijo) daba tríadas con tercera pero en la tonalidad
    // equivocada (27 % fuera). La escala madre con la tónica real da tríadas con tercera en la
    // tonalidad de verdad. El A/B del 2026-09-04 ("madre suena aplanado") comparaba en realidad
    // madre contra ese Do mayor luminoso, no contra la pentatónica. ARREGLO_ESCALAS_CORTAS=false
    // vuelve al Do mayor de antes.
    if ((Array.isArray(scaleIntervals) && scaleIntervals.length > 0 && scaleIntervals.length < 7) && typeof window.gradosParaJuzgarAfinacion === "function") {
      const madre = window.gradosParaJuzgarAfinacion("getArrangementDiatonicChord");
      if (Array.isArray(madre) && madre.length >= 7) scaleIntervals = madre;
    }
    // ESCALAS CORTAS (2026-09-06, ficha de breakbeat/oldskool en Re blues): con 6 grados
    // (blues) o 5 (pentatónicas) esto exigía 7 y caía al fallback de DO MAYOR fijo — la
    // ficha veía acordes de Fa, Mi y Do mayores sobre Re blues y el lead, el pad y el
    // instrument los seguían (16-31 % fuera). Apilar sobre la escala viva desde 5 grados,
    // con la tónica REAL, es lo que ya hace la rama de banda de arriba. Sobre una
    // pentatónica la tríada sale con 2ª/6ª/9ª: el color abierto que el usuario prefirió.
    // ARREGLO_ESCALAS_CORTAS=false vuelve a exigir 7 grados (y al fallback de Do mayor): knob de
    // comparación tras el oído del 2026-09-07 ("los eléctricos han perdido belleza").
    if (filaDeLaTabla && !centroFijo) scaleDegree = gradoDeFilaSobreLaEscala(filaDeLaTabla, scaleDegree, scaleIntervals);
    if (Array.isArray(scaleIntervals) && scaleIntervals.length >= (5)) {
      const keyShift = Number(state.autoComposerKeyShift) || 0;
      // TÓNICA REAL: la del AutoComposer (phraseRoot, rotada por el reroll por canción),
      // no Do fijo — con tónica fija el bajo/colchón de fallback quedaba una 2ª-5ª
      // desplazado de la melodía en ~4 de cada 5 canciones (el fix anterior arregló la
      // ESCALA pero dejó la tónica en 60). Plegada al registro de C4 (±6 semitonos)
      // para conservar el registro esperado por los consumidores.
      const phraseRootMidi = Number(state.autoComposerPhraseRoot);
      const tonicPc = Number.isFinite(phraseRootMidi) ? ((phraseRootMidi % 12) + 12) % 12 : 0;
      const tonicMidi = 60 + (tonicPc > 6 ? tonicPc - 12 : tonicPc) + keyShift;
      const degree = centroFijo ? 0 : gradoDelAcordeMomento(safeBar, scaleIntervals,
        ((scaleDegree % scaleIntervals.length) + scaleIntervals.length) % scaleIntervals.length);
      return [degree, degree + 2, degree + 4].map((d) => tonicMidi + scaleIntervals[d % scaleIntervals.length]);
    }
    return C_MAJOR_DIATONIC_CHORDS[((scaleDegree % C_MAJOR_DIATONIC_CHORDS.length) + C_MAJOR_DIATONIC_CHORDS.length) % C_MAJOR_DIATONIC_CHORDS.length];
  }

  // ============================================
  // GET INSTRUMENT ICON BY CATEGORY
  // ============================================

  function getInstrumentIconByCategory(categoryOrName = "") {
    const hint = String(categoryOrName || "").toLowerCase();
    if (/(kick|snare|hat|drum|perc|conga|bongo)/.test(hint)) return "🥁";
    if (/(bass|sub|808)/.test(hint)) return "🎸";
    if (/(guitar|nylon|electric|gtr)/.test(hint)) return "🎸";
    if (/(piano|keys|rhodes|organ)/.test(hint)) return "🎹";
    if (/(string|violin|cello)/.test(hint)) return "🎻";
    if (/(brass|trumpet|sax|flute)/.test(hint)) return "🎺";
    if (/(synth|lead|pad)/.test(hint)) return "🎛️";
    if (/(audio|loop|vocal)/.test(hint)) return "🎤";
    return "🎵";
  }

  // ============================================
  // GET CLIP TYPE ICON SVG
  // ============================================

  function getClipTypeIconSvg(isAudioClip) {
    if (isAudioClip) {
      return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v4a5 5 0 0010 0v-4M12 4a3 3 0 00-3 3v5a3 3 0 006 0V7a3 3 0 00-3-3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    }
    return `<svg class="clip-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  }

  // ============================================
  // GET INSTRUMENT ICON SVG
  // ============================================

  function getInstrumentIconSvg(categoryOrName = "") {
    const hint = String(categoryOrName || "").toLowerCase();

    if (/(kick|snare|hat|drum|perc|conga|bongo)/.test(hint)) {
      return `<svg class="clip-instrument-icon" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="14" rx="8" ry="5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="4" y1="14" x2="4" y2="8" stroke="currentColor" stroke-width="2"/><line x1="20" y1="14" x2="20" y2="8" stroke="currentColor" stroke-width="2"/></svg>`;
    }
    if (/(bass|sub|808)/.test(hint)) {
      return `<svg class="clip-instrument-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21V7a4 4 0 018 0v14" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
    }
    if (/(guitar|nylon|electric|gtr)/.test(hint)) {
      return `<svg class="clip-instrument-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4l1-1 3 3-1 1M9.5 7.5L4 18l2 2L16.5 14.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
    }
    if (/(piano|keys|rhodes|organ)/.test(hint)) {
      return `<svg class="clip-instrument-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="2"/><line x1="8" y1="6" x2="8" y2="14" stroke="currentColor" stroke-width="1"/><line x1="12" y1="6" x2="12" y2="14" stroke="currentColor" stroke-width="1"/><line x1="16" y1="6" x2="16" y2="14" stroke="currentColor" stroke-width="1"/></svg>`;
    }
    if (/(synth|lead|pad|theremin|sawblade)/.test(hint)) {
      return `<svg class="clip-instrument-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    }
    if (/(audio|loop|vocal)/.test(hint)) {
      return `<svg class="clip-instrument-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v4a5 5 0 0010 0v-4M12 4a3 3 0 00-3 3v5a3 3 0 006 0V7a3 3 0 00-3-3z" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
    }

    return `<svg class="clip-instrument-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="currentColor" stroke-width="2"/></svg>`;
  }

  // ============================================
  // IS PATTERN STEP ACTIVE
  // ============================================

  function isPatternStepActive(stepValue) {
    if (stepValue === null || stepValue === undefined) return false;
    if (typeof stepValue === "boolean") return stepValue;
    if (typeof stepValue === "number") return stepValue > 0;
    if (typeof stepValue === "object") {
      // Ramas RESCATADAS de la copia pisada (is-pattern-step-active.js, auditoría
      // 2026-07-08): un step como ARRAY no vacío o como objeto {notes:[...]} debía
      // contar como activo — esta versión los devolvía false.
      if (Array.isArray(stepValue)) return stepValue.length > 0;
      if (Array.isArray(stepValue.notes)) return stepValue.notes.length > 0;
      return Boolean(stepValue.active || stepValue.velocity > 0);
    }
    return Boolean(stepValue);
  }

  // ============================================
  // NORMALIZE STEP VELOCITY
  // ============================================

  function normalizeStepVelocity(stepValue) {
    if (!stepValue) return 0;
    if (typeof stepValue === "number") return Math.min(1, Math.max(0, stepValue));
    if (typeof stepValue === "object" && stepValue.velocity !== undefined) {
      return Math.min(1, Math.max(0, Number(stepValue.velocity) || 0));
    }
    return isPatternStepActive(stepValue) ? 0.8 : 0;
  }

  // ============================================
  // NORMALIZE STEP DURATION
  // ============================================

  function normalizeStepDuration(stepValue) {
    if (!stepValue || typeof stepValue !== "object") return 1;
    return Math.max(0.1, Math.min(4, Number(stepValue.duration) || 1));
  }

  // ============================================
  // RESOLVE STEP START
  // ============================================

  function resolveStepStart(stepValue, stepIndex) {
    if (typeof stepValue === "object" && stepValue.start !== undefined) {
      return Number(stepValue.start) || stepIndex;
    }
    return stepIndex;
  }

  // ============================================
  // RESOLVE STEP PITCH
  // ============================================

  function resolveStepPitch(stepValue, baseNote) {
    if (typeof stepValue === "object" && stepValue.pitch !== undefined) {
      return Number(stepValue.pitch) || baseNote;
    }
    return baseNote;
  }

  // ============================================
  // POPULATE MIDI CLIP FROM PATTERN
  // ============================================

  function populateMidiClipFromPattern(midiClip, patternData, baseNote = 60) {
    if (!midiClip || !patternData) return;

    midiClip.notes = [];
    const steps = Array.isArray(patternData) ? patternData : (patternData.steps || []);

    steps.forEach((stepValue, stepIndex) => {
      if (!isPatternStepActive(stepValue)) return;

      // normalizeStepVelocity devuelve 0-1 (convención del secuenciador), pero las
      // notas MIDI usan 0-127 (createMidiNote). Sin esta conversión las notas salían
      // con velocity=1 (~mudo para el lector /127) y el suelo+makeup del trigger las
      // levantaba a un golpe CONSTANTE sin dinámica ("misma nota repitiéndose alta").
      const velocity = Math.max(1, Math.round(normalizeStepVelocity(stepValue) * 127));
      const duration = normalizeStepDuration(stepValue);
      const start = resolveStepStart(stepValue, stepIndex);
      const pitch = resolveStepPitch(stepValue, baseNote);
      if (typeof window.createMidiNote === "function") {
        midiClip.notes.push(window.createMidiNote(pitch, start, duration, velocity));
      } else {
        midiClip.notes.push({
          pitch,
          startStep: start,
          durationSteps: duration,
          velocity,
          selected: false,
        });
      }
    });

    // DINÁMICA PARA PATRONES PLANOS (r268). El secuenciador guarda los steps como on/off,
    // así que normalizeStepVelocity devuelve 1 y TODAS las notas nacen a 127. Eso no es
    // solo "sin matiz": la velocity ELIGE la capa del sampler, de modo que la voz queda
    // condenada a su capa ff en cada golpe (duro, sin cuerpo). Medido con el detector
    // interpretacion-mecanica sobre snapshots frescos: chords, guitar_rhythm, keys, arp,
    // pad y synth_stab con "1 velocity distinta y CLAVADA a 127" en balkan, flamenco,
    // house, jazz, orchestral y trance — 7 hallazgos ALTOS.
    // r264 ya curó este mismo mal en el bajo de fallback; esto lo cura en la FUENTE, así
    // que cubre también a los clips SEMBRADOS, que no pasan por el pipeline de refresh
    // (el snapshot los etiqueta 'PreservedMidi' precisamente porque nadie los tocó).
    // Solo se interviene si el patrón venía PLANO: si trae dinámica real, se respeta.
    if (Array.isArray(midiClip.notes) && midiClip.notes.length > 1) {
      const velocidades = new Set(midiClip.notes.map((nota) => Math.round(Number(nota.velocity) || 0)));
      if (velocidades.size === 1 && [...velocidades][0] >= 120) {
        for (const nota of midiClip.notes) {
          const paso = Math.round(Number(nota.startStep) || 0);
          const posEnCompas = ((paso % 16) + 16) % 16;
          const acento = posEnCompas === 0 ? 10 : (posEnCompas === 8 ? 5 : 0);
          // Jitter DETERMINISTA por posición (mismo clip → misma interpretación).
          const jitter = (((paso + 1) * 2654435761) >>> 0) % 9 - 4;
          nota.velocity = Math.max(1, Math.min(127, 90 + acento + jitter));
        }
      }
    }
  }

  // ============================================
  // GET TRACK BASE NOTE
  // ============================================

  function getTrackBaseNote(trackId) {
    const trackLower = String(trackId || "").toLowerCase();

    if (/(bass|sub|808)/.test(trackLower)) return 36;
    if (/(kick)/.test(trackLower)) return 36;
    if (/(snare)/.test(trackLower)) return 38;
    if (/(hihat|hat)/.test(trackLower)) return 42;
    if (/(clap)/.test(trackLower)) return 39;
    if (/(tom)/.test(trackLower)) return 45;
    if (/(lead|melody)/.test(trackLower)) return 60;
    if (/(pad|strings)/.test(trackLower)) return 48;

    return 60;
  }

  // ============================================
  // REFRESH ARRANGEMENT BUTTON
  // ============================================

  // refreshArrangementButton: la versión CANÓNICA (con i18n vía tUi) vive en app.js.
  // Aquí había una copia divergente con texto hardcoded que app.js pisaba (inalcanzable);
  // eliminada para resolver la colisión global app.js↔src.

  // ============================================
  // EXPORTACION
  // ============================================

  const HelpersModule = {
    isAudioArrangementClip,
    C_MAJOR_DIATONIC_CHORDS,
    getArrangementDiatonicChord,
    getInstrumentIconByCategory,
    getClipTypeIconSvg,
    getInstrumentIconSvg,
    isPatternStepActive,
    normalizeStepVelocity,
    normalizeStepDuration,
    resolveStepStart,
    resolveStepPitch,
    populateMidiClipFromPattern,
    getTrackBaseNote,
  };

  // Export interno
  window._arrangementHelpers = HelpersModule;

  // Exports publicos
  window.isAudioArrangementClip = isAudioArrangementClip;
  window.populateMidiClipFromPattern = populateMidiClipFromPattern;
  window.getArrangementDiatonicChord = getArrangementDiatonicChord;
  getArrangementDiatonicChord.centroFijoDeClub = centroFijoDeClub;   // la regla de goa, sin otro global (ver arriba)
  window.getInstrumentIconByCategory = getInstrumentIconByCategory;
  window.getClipTypeIconSvg = getClipTypeIconSvg;
  window.getInstrumentIconSvg = getInstrumentIconSvg;
  window.isPatternStepActive = isPatternStepActive;
  window.normalizeStepVelocity = normalizeStepVelocity;
  window.normalizeStepDuration = normalizeStepDuration;
  window.resolveStepStart = resolveStepStart;
  window.resolveStepPitch = resolveStepPitch;
  window.getTrackBaseNote = getTrackBaseNote;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ArrangementHelpers] Modulo cargado');

})();

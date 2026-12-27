/**
 * AUTO-COMPOSER — Phrase Composer
 *
 * Compositor de frases largas basado en motivos reutilizables.
 * Sustituye el "random walk" step-by-step por una estructura AA'BA'' con:
 *   - un motivo base de 4-6 notas diatonicas generado al inicio de la frase,
 *   - variaciones diatonicas (transposicion / inversion / ornamentacion) bar a bar,
 *   - mapeo motivo→16 steps con un patron ritmico estable por genero.
 *
 * API principal:
 *   - ensurePhraseState(barsInPhrase) → `state.autoComposerActivePhrase`
 *   - buildPhraseClip(profile, root, intensity, options) → array de 16 steps
 *   - resetPhraseMotif(reason) → fuerza nuevo motivo en el proximo bar
 *
 * El estado vive en `state.autoComposerActivePhrase = { motif, scale, root, genreKey,
 *   sectionKey, barIndex, totalBars, intervals, rhythm }`.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 11 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('phrase-composer') : Math.random());

  // ============================================================
  // Step rhythms por seccion. Indica en que steps suena una nota
  // del motivo (acento) y en cuales ornamentacion / silencio.
  // ============================================================
  const SECTION_RHYTHMS = {
    verse:    { accents: [0, 4, 8, 12],          fills: [2, 6, 10, 14],       rest: [1, 3, 5, 7, 9, 11, 13, 15] },
    chorus:   { accents: [0, 2, 4, 6, 8, 10, 12, 14], fills: [3, 7, 11, 15], rest: [1, 5, 9, 13] },
    drop:     { accents: [0, 3, 4, 6, 8, 10, 12, 15], fills: [2, 7, 11, 14],  rest: [1, 5, 9, 13] },
    build:    { accents: [0, 4, 8, 12],          fills: [2, 6, 10, 14],       rest: [1, 3, 5, 7, 9, 11, 13, 15] },
    bridge:   { accents: [0, 4, 8, 12],          fills: [6, 10, 14],          rest: [1, 2, 3, 5, 7, 9, 11, 13, 15] },
    break:    { accents: [0, 8],                 fills: [4, 12],              rest: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15] },
    intro:    { accents: [0, 8],                 fills: [4, 12],              rest: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15] },
    outro:    { accents: [0, 8],                 fills: [4, 12],              rest: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15] },
    loop:     { accents: [0, 4, 8, 12],          fills: [2, 6, 10, 14],       rest: [1, 3, 5, 7, 9, 11, 13, 15] },
  };

  // ============================================================
  // Contornos melodicos: cada contorno es una secuencia de grados
  // relativos al grado 0 de la escala. El motivo toma 4-6 grados.
  // ============================================================
  const CONTOURS = [
    [0, 2, 4, 2, 0],        // arco
    [0, 1, 2, 3, 2, 0],     // subida y resolucion
    [0, -1, -2, -1, 0],     // valle
    [0, 4, 2, 0],           // salto de cuarta y vuelta
    [0, 2, 4, 6, 4],        // ascenso sostenido
    [0, 2, 1, 3, 0],        // zig-zag
    [0, -2, -1, 2, 0],      // pregunta-respuesta simple
    [0, 4, 2, 5, 2],        // esquema tipo hook
  ];

  // ============================================================
  // Perfiles por genero: nota objetivo final ("cadence degree") y
  // rango de salto permitido en semitonos dentro del motivo.
  // ============================================================
  // variationAmount: probabilidad de que el motivo cambie entre frases. Subido
  // (~+0.12) para que la melodía tenga más vida y no clone el mismo motivo;
  // cap ~0.45 para no perder por completo la identidad del tema.
  const MOTIF_VARIATION_HINTS = {
    rock:      { cadence: 0, leapMax: 7, variationAmount: 0.34 },    hardrock:  { cadence: 0, leapMax: 9, variationAmount: 0.36 },
    funkrock:  { cadence: 0, leapMax: 5, variationAmount: 0.42 },  // el motivo se re-trocea, no se transporta
    grunge:    { cadence: 0, leapMax: 7, variationAmount: 0.26 },  // se machaca poco variado: es su gesto
    punk:      { cadence: 0, leapMax: 5, variationAmount: 0.30 },
    metal:     { cadence: 0, leapMax: 12, variationAmount: 0.40 },
    pop:       { cadence: 2, leapMax: 7, variationAmount: 0.36 },
    reggae:    { cadence: 0, leapMax: 5, variationAmount: 0.28 },
    ska:       { cadence: 0, leapMax: 5, variationAmount: 0.28 },
    reggaeton: { cadence: 0, leapMax: 7, variationAmount: 0.34 },
    afrobeats: { cadence: 2, leapMax: 7, variationAmount: 0.34 },
    synthwave: { cadence: 4, leapMax: 12, variationAmount: 0.42 },
    drill:     { cadence: 0, leapMax: 7, variationAmount: 0.38 },
    trance:    { cadence: 4, leapMax: 12, variationAmount: 0.44 },
    goa:       { cadence: 4, leapMax: 14, variationAmount: 0.45 },
    techno:    { cadence: 0, leapMax: 7, variationAmount: 0.38 },
    house:     { cadence: 2, leapMax: 7, variationAmount: 0.34 },
    ambient:   { cadence: 0, leapMax: 5, variationAmount: 0.24 },
    mixed:     { cadence: 0, leapMax: 7, variationAmount: 0.34 },
  };

  function clampFn(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function degreeToMidi(scale, root, degree) {
    const len = scale.length;
    const octaveShift = Math.floor(degree / len);
    const idx = ((degree % len) + len) % len;
    const semi = Number(scale[idx]) || 0;
    return Math.max(24, Math.min(96, Math.round(root + semi + octaveShift * 12)));
  }

  // ============================================================
  // Construye un motivo nuevo de 4-6 grados diatonicos.
  // Devuelve { degrees: [0, 2, 4, 2, 0], midi: [60, 64, ...] }.
  // ============================================================
  function buildMotif(scale, root, genreKey, sectionKey) {
    const hints = MOTIF_VARIATION_HINTS[genreKey] || MOTIF_VARIATION_HINTS.mixed;
    const contour = CONTOURS[Math.floor(tiradaDelCompas() * CONTOURS.length)];
    // Decide longitud 4-6 segun seccion
    const targetLen = sectionKey === 'chorus' || sectionKey === 'drop' ? 5 + Math.floor(tiradaDelCompas() * 2) : 4;
    const degrees = contour.slice(0, Math.min(contour.length, targetLen));
    // Garantiza que el motivo cierre en grado cadencial (0, 2 o hint)
    if (degrees.length < targetLen) degrees.push(hints.cadence);
    if (degrees[degrees.length - 1] !== hints.cadence && tiradaDelCompas() < 0.7) {
      degrees[degrees.length - 1] = hints.cadence;
    }
    // Limita saltos en semitonos
    let last = degreeToMidi(scale, root, degrees[0]);
    const midi = [last];
    for (let i = 1; i < degrees.length; i += 1) {
      let next = degreeToMidi(scale, root, degrees[i]);
      if (Math.abs(next - last) > hints.leapMax) {
        next = last + Math.sign(next - last) * hints.leapMax;
      }
      next = Math.max(24, Math.min(96, Math.round(next)));
      midi.push(next);
      last = next;
    }
    return { degrees, midi };
  }

  // ============================================================
  // Variaciones del motivo segun la posicion en la frase AA'BA''.
  //   variant "A"   → motivo original
  //   variant "A'"  → transposicion diatonica +1 grado, ornamentacion leve
  //   variant "B"   → contraste (inversion intervalica) o transposicion +2/-1
  //   variant "A''" → resolucion (termina en tonica)
  // ============================================================
  function developMotif(base, variant, scale, root, genreKey) {
    const hints = MOTIF_VARIATION_HINTS[genreKey] || MOTIF_VARIATION_HINTS.mixed;
    const degrees = [...base.degrees];
    if (variant === 'A') {
      // Sin cambios
    } else if (variant === "A'") {
      // Transpone diatonicamente +1 grado
      for (let i = 0; i < degrees.length; i += 1) degrees[i] += 1;
    } else if (variant === 'B') {
      // Contraste: inversion intervalica (reflejar alrededor del primer grado)
      const pivot = degrees[0];
      for (let i = 0; i < degrees.length; i += 1) degrees[i] = pivot - (degrees[i] - pivot);
    } else if (variant === "A''") {
      // Resolucion: obliga ultimo grado a cadencia
      degrees[degrees.length - 1] = hints.cadence;
      // Ornamenta penultimo grado con un paso cromatico aproximado
      if (degrees.length >= 2) {
        degrees[degrees.length - 2] = degrees[degrees.length - 1] + (tiradaDelCompas() < 0.5 ? 1 : -1);
      }
    }
    // Mapea a midi respetando rango
    let last = degreeToMidi(scale, root, degrees[0]);
    const midi = [last];
    for (let i = 1; i < degrees.length; i += 1) {
      let next = degreeToMidi(scale, root, degrees[i]);
      if (Math.abs(next - last) > hints.leapMax) {
        next = last + Math.sign(next - last) * hints.leapMax;
      }
      next = Math.max(24, Math.min(96, Math.round(next)));
      midi.push(next);
      last = next;
    }
    return { degrees, midi };
  }

  // ============================================================
  // Elige la variante segun el indice del bar en la frase (totalBars).
  // Patron AABA por defecto; chorus/drop usa ABAC para mas movimiento.
  // ============================================================
  function pickVariantForBar(barIndex, totalBars, sectionKey) {
    const pattern = (sectionKey === 'chorus' || sectionKey === 'drop')
      ? ['A', 'B', "A'", "A''"]
      : ['A', "A'", 'B', "A''"];
    const safeTotal = Math.max(1, totalBars);
    // Mapea barIndex ∈ [0, safeTotal-1] a slot ∈ [0, pattern.length-1]
    const slot = Math.min(pattern.length - 1, Math.floor((barIndex / safeTotal) * pattern.length));
    let variante = pattern[slot];
    // La MEMORIA de la curva emocional (2026-08-17: se calculaba y nadie la leía):
    // memoria alta (nostalgia, outro) mira atrás → el contraste B cede a la variante
    // del motivo; memoria baja (build) olvida → la variante suave sube a contraste.
    // Misma decisión que el resto del cableado de hoy: apagado hasta oírlo a solas.
    return variante;
  }

  // ============================================================
  // Mapea un motivo (p.ej. 4 notas) a 16 steps usando el rhythm de seccion.
  // - accents: cada paso consecutivo toma la siguiente nota del motivo
  // - fills: opcionalmente inserta nota intermedia con baja velocity
  // - intensity y density modulan cuantas notas "fill" sobreviven
  // ============================================================
  // ============================================================
  // Duracion por defecto del motivo segun genero (en steps).
  // Permite que el scheduler emita notas largas/staccato acordes
  // al idioma del genero sin depender solo de signature-layers.
  // ============================================================
  const GENRE_MOTIF_DEFAULT_DURATION = {
    ambient:   8,
    chillout:  4,
    synthwave: 4,
    lofi:      2,
    deephouse: 2,
    arabic:    2,
    jazz:      2,
    minimal:   2,
    pop:       2,
    reggae:    1,
    ska:       1,
    funk:      1,
    fusion:    1,   // célula corta de funk: el motivo muerde y deja sitio al groove
    blues:     2,
    house:     1,
    trance:    1,
    techno:    1,
    techhouse: 1,
    goa:       1,
    hardtechno:1,
    industrial:1,
    metal:     1,
    rock:      1,
    hardrock:  1,
    funkrock:  1,
    grunge:    1,
    punk:      1,
    reggaeton: 1,
    afrobeats: 1,
    edm:       1,
    breakbeat: 1,
    drumandbass: 1,
    psytrance: 1,
    dark:      1,
    acid:      1,
    hardcore:  1,
    gabber:    1,
    dubstep:   2,
    hiphop:    1,
    trap:      1,
    drill:     1,
    mixed:     1,
  };

  function getMotifDurationForGenre(genreKey) {
    const normalized = String(genreKey || '').toLowerCase();
    const fromMap = GENRE_MOTIF_DEFAULT_DURATION[normalized];
    return Number.isFinite(fromMap) && fromMap > 0 ? fromMap : 1;
  }

  function motifToClip(motif, sectionKey, density, intensity, policy) {
    const clip = new Array(16).fill(null);
    const midi = motif.midi;
    if (!Array.isArray(midi) || midi.length === 0) return clip;

    const genreKey = (window.state && String(window.state.autoComposerGenre || '').toLowerCase()) || 'mixed';
    const defaultDuration = getMotifDurationForGenre(genreKey);
    // ornamentPolicy del plan (2026-08-17): estas tres claves se afinaban por sección
    // y nadie las leía. restBias sube el silencio (intro/outro/break respiran),
    // allowPassingTones gobierna las notas de paso de los fills, y transitionShape
    // da la forma de velocity del compás (build=rampa, break/intro/outro=plano).
    // restBias APAGADO POR DEFECTO (2026-08-17, mismo día, tras oírlo): añade silencio
    // en intro/verso/break y se sumó a los otros adelgazamientos del día — el usuario lo
    // oyó como "va muy lento". El cableado se conserva para validarlo a solas.
    // Encender con: window.ORNAMENT_REST_BIAS = true
    // TODO EL CABLEADO DE ornamentPolicy, APAGADO POR DEFECTO (2026-08-17, mismo día).
    // Por la mañana se le dio lector a restBias, allowPassingTones y transitionShape, que
    // llevaban tiempo escritos y mudos. Sobre el papel está bien; en la práctica se sumó a
    // los otros adelgazamientos del día y el usuario oyó "va muy lento". Se conserva
    // entero para validarlo A SOLAS y de oído. (knob retirado el 2026-10-17: maduro, inlineado)
    const politicaViva = false;
    const restBias = politicaViva ? clampFn(Number(policy?.restBias) || 0, 0, 1) : 0;
    const permitePaso = politicaViva ? (policy?.allowPassingTones !== false) : true;
    const formaVelocity = (step, base) => {
      if (!politicaViva) return base;
      if (policy?.transitionShape === 'ramp') return base * (0.82 + (step / 16) * 0.3);
      if (policy?.transitionShape === 'hold') return base * 0.95;
      return base;
    };

    // Prioridad: si el motif trae un rhythm (construido con GENRE_MOTIF_RHYTHMS),
    // usarlo como fuente de verdad. Es la gramatica ritmica del genero.
    if (Array.isArray(motif.rhythm) && motif.rhythm.length > 0) {
      motif.rhythm.forEach((slot) => {
        if (!slot || !Number.isFinite(slot.step)) return;
        const degreeIdx = Number.isFinite(slot.degreeIdx) ? slot.degreeIdx : 0;
        const note = midi[degreeIdx % midi.length];
        const weight = clampFn(Number(slot.weight) || 0.7, 0.1, 1);
        // Modula la probabilidad de sonar por density/intensity
        const playChance = clampFn((density * 0.6 + intensity * 0.2 + weight * 0.4) * (1 - restBias * 0.35), 0.2, 1);
        if (tiradaDelCompas() < playChance) {
          const slotDuration = Number.isFinite(slot.duration) && slot.duration > 0
            ? slot.duration
            : defaultDuration;
          // Humanización: acento en downbeat + jitter ±7% para que el lead no
          // suene robótico (velocity constante era una queja real).
          const accent = (slot.step % 4 === 0) ? 1.05 : (slot.step % 2 === 0 ? 1.0 : 0.93);
          const humanizedVelocity = clampFn(formaVelocity(slot.step, weight * accent * (0.93 + tiradaDelCompas() * 0.14)), 0.1, 1);
          clip[slot.step] = { midi: note, velocity: humanizedVelocity, duration: slotDuration };
        }
      });
      return clip;
    }

    // Fallback: SECTION_RHYTHMS generico (accents + fills)
    const rhythm = SECTION_RHYTHMS[sectionKey] || SECTION_RHYTHMS.loop;
    rhythm.accents.forEach((step, idx) => {
      const note = midi[idx % midi.length];
      const velocity = clampFn(formaVelocity(step, 0.9 * ((step % 4 === 0) ? 1.04 : 0.96) * (0.93 + tiradaDelCompas() * 0.14)), 0.1, 1);
      clip[step] = { midi: note, velocity, duration: defaultDuration };
    });
    const fillChance = clampFn((density * 0.65 + intensity * 0.15) * (1 - restBias * 0.4), 0.05, 0.8);
    rhythm.fills.forEach((step, idx) => {
      if (tiradaDelCompas() < fillChance) {
        const nearAccentNote = midi[idx % midi.length];
        // Las notas de paso (±2) solo donde la política de la sección las permite;
        // en intro/verso/break el fill repite la nota del motivo (más quieto).
        const offset = (!permitePaso || tiradaDelCompas() < 0.5) ? 0 : (tiradaDelCompas() < 0.5 ? -2 : 2);
        const note = Math.max(24, Math.min(96, nearAccentNote + offset));
        const velocity = clampFn(0.62 * (0.9 + tiradaDelCompas() * 0.16), 0.1, 1);
        clip[step] = { midi: note, velocity, duration: Math.max(1, Math.floor(defaultDuration / 2)) };
      }
    });
    return clip;
  }

  // ============================================================
  // Estado persistente: state.autoComposerActivePhrase
  // Guarda motivo base (A) para reusarlo durante toda la frase.
  // ============================================================
  function ensurePhraseState(totalBarsHint) {
    const state = window.state || {};
    const phrase = state.autoComposerActivePhrase;
    const totalBars = Math.max(2, Math.min(32, Math.round(Number(totalBarsHint) || 4)));
    if (!phrase || typeof phrase !== 'object') {
      state.autoComposerActivePhrase = {
        motif: null,
        scale: null,
        root: null,
        genreKey: null,
        sectionKey: null,
        barIndex: 0,
        totalBars,
      };
    } else if (!Number.isFinite(phrase.totalBars) || phrase.totalBars <= 0) {
      phrase.totalBars = totalBars;
    }
    return state.autoComposerActivePhrase;
  }

  function resetPhraseMotif(reason) {
    const state = window.state || {};
    if (state.autoComposerActivePhrase) {
      state.autoComposerActivePhrase.motif = null;
      state.autoComposerActivePhrase.barIndex = 0;
      if (reason) state.autoComposerActivePhrase.lastReset = String(reason);
    }
  }

  // ============================================================
  // Funcion principal: construye el clip de 16 steps para el bar actual
  // de la frase, garantizando continuidad con el motivo.
  //
  // Si existe window.autoComposerPhrasePlan (phrase-plan.js), delega:
  //   - el plan decide progresion, motifs AA'BA'', cadencia y registro
  //   - este composer solo renderiza clip (motifToClip) para el bar actual
  //   - avanza el barIndex del plan
  //
  // Fallback: si no hay phrase-plan.js cargado, usa la logica inline
  // (motivo + desarrollo dentro de state.autoComposerActivePhrase).
  //
  // options: { sectionKey, totalBars, forceNewMotif, density }
  // ============================================================
  function buildPhraseClip(profile, root, intensity, options) {
    const state = window.state || {};
    const opts = options || {};
    const buildScale = window.buildAutoComposerScaleSteps
      || (() => [0, 2, 3, 5, 7, 8, 10]);
    // MODO SUEÑO (duelo): saltar el "scale leak" — usar la ESCALA pineada (aeolian/
    // phrygian, 3ª MENOR) en vez de profile.intervals, que en ingravidez trae la 3ª
    // MAYOR [0,2,4,...] y volvía la melodía/pad brillante pese al pin de escala menor.
    // Ver src/audio/ingravidez-sleep-mode.js.
    const sleepDuelo = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
    const scale = (!sleepDuelo && Array.isArray(profile?.intervals) && profile.intervals.length >= 5)
      ? profile.intervals.filter((n) => n >= 0 && n <= 12)
      : buildScale(state.autoComposerScale || 'minor');
    const genreKey = String(state.autoComposerGenre || 'mixed').toLowerCase();
    const getSectionKey = window.getAutoComposerSectionKey || (() => 'loop');
    const sectionKey = String(opts.sectionKey || getSectionKey('') || 'loop');
    const safeRoot = Math.max(24, Math.min(84, Math.round(Number(root) || 48)));

    // --- Ruta preferida: phrasePlan como fuente unica de verdad ---
    if (window.autoComposerPhrasePlan && typeof window.autoComposerPhrasePlan.ensurePhrasePlan === 'function') {
      const planApi = window.autoComposerPhrasePlan;
      const totalBars = Math.max(2, Math.min(32, Math.round(Number(opts.totalBars) || 4)));
      if (opts.forceNewMotif) planApi.expirePhrasePlan('lead', 'forceNewMotif');
      const plan = planApi.ensurePhrasePlan({
        trackRole: 'lead',
        sectionKey,
        genreKey,
        totalBars,
        root: safeRoot,
        density: opts.density,
      });
      // plan === null → genero de banda; cae al fallback legacy (band composer gobierna)
      if (plan) {
        const motifInfo = planApi.getMotifMidiForBar(plan, scale);
        let density = clampFn(
          Number(opts.density) || (plan.ornamentPolicy?.densityMul || 0.5),
          0.12,
          0.9,
        );
        // La DENSIDAD de la curva emocional por fin llega al sonido (2026-08-17:
        // EmotionDirector la calculaba por compás y ningún consumidor la leía).
        // Neutro (×1.0) con densidad 0.5; el rango completo mueve ±30%.
        // Misma decisión: apagado hasta validarlo de oído por separado.
        const clip = motifToClip(
          {
            midi: motifInfo.midi,
            degrees: motifInfo.motif.degrees,
            rhythm: motifInfo.motif.rhythm,
          },
          sectionKey,
          density,
          clampFn(Number(intensity) || 0, 0, 1),
          plan.ornamentPolicy,
        );
        // Signature layer por genero (303 line acid, 808 trap, skank reggae, etc.)
        // Se aplica ANTES de la triada del bar para que la triada pueda completar
        // el downbeat si la firma deja step 0 vacio.
        if (window.applySignatureLayer) {
          try {
            window.applySignatureLayer(clip, genreKey, plan, scale);
          } catch (err) { window.RedDeFallos?.avisar(err, "ignore"); }
        }

        // Inyecta la triada del acorde del bar en el primer accent del bar (downbeat).
        // Esto da cuerpo armonico audible por bar y hace sentir la progresion.
        if (Array.isArray(motifInfo.chordNotes) && motifInfo.chordNotes.length > 1) {
          const firstAccent = clip[0];
          if (firstAccent && Number.isFinite(firstAccent.midi)) {
            clip[0] = {
              ...firstAccent,
              notes: motifInfo.chordNotes.slice(0, 4),
            };
          } else {
            // Si el primer step no tiene melody, al menos marca el acorde
            clip[0] = {
              midi: motifInfo.chordNotes[0],
              notes: motifInfo.chordNotes.slice(0, 4),
              velocity: 0.85,
            };
          }
        }
        planApi.advancePhrasePlan('lead');
        state.autoComposerLastMidi = motifInfo.midi[motifInfo.midi.length - 1];
        return clip;
      }
    }

    // --- Fallback legacy: motivo inline en state.autoComposerActivePhrase ---
    const phrase = ensurePhraseState(opts.totalBars);

    const needNewMotif = opts.forceNewMotif === true
      || !phrase.motif
      || phrase.root !== safeRoot
      || phrase.genreKey !== genreKey
      || phrase.sectionKey !== sectionKey
      || phrase.barIndex >= phrase.totalBars;

    if (needNewMotif) {
      phrase.motif = buildMotif(scale, safeRoot, genreKey, sectionKey);
      phrase.scale = scale;
      phrase.root = safeRoot;
      phrase.genreKey = genreKey;
      phrase.sectionKey = sectionKey;
      phrase.barIndex = 0;
      if (Number.isFinite(Number(opts.totalBars))) {
        phrase.totalBars = Math.max(2, Math.min(32, Math.round(Number(opts.totalBars))));
      }
    }

    const variant = pickVariantForBar(phrase.barIndex, phrase.totalBars, sectionKey);
    const development = variant === 'A'
      ? phrase.motif
      : developMotif(phrase.motif, variant, scale, safeRoot, genreKey);

    const density = clampFn(
      Number(opts.density)
      || (Number(profile?.density) || 0.35) + intensity * 0.25,
      0.12,
      0.9,
    );

    const clip = motifToClip(development, sectionKey, density, clampFn(Number(intensity) || 0, 0, 1));

    // Avanza el puntero dentro de la frase
    phrase.barIndex += 1;
    state.autoComposerLastMidi = development.midi[development.midi.length - 1];

    return clip;
  }

  window.buildAutoComposerPhraseClip = buildPhraseClip;
  window.resetAutoComposerPhraseMotif = resetPhraseMotif;

  console.log('[AutoComposer.PhraseComposer] Modulo cargado');
})();

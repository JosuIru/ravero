/**
 * PHRASE RENDERER — fuente unica estructural para MIDI.
 *
 * Toma las 3 autoridades (phrasePlan, macroHarmonyPlan, songPlan) y produce
 * notas MIDI que quedan escritas en state.clipNotes Y en los midiClips managed.
 *
 * IMPORTANTE: Este modulo NO deprecia state.clipNotes — lo usa como bus de
 * salida (para que el resto del sistema siga funcionando). Lo que cambia es
 * que las notas ya no se generan en build-clip-from-profile (random walk local)
 * sino que se derivan del plan estructural.
 *
 * API:
 *   - renderPhraseToClipNotes({ sectionKey, barIndex, genreKey, scale, root })
 *     → escribe state.clipNotes[0..15] con notas derivadas de phrasePlan.motifs[variant]
 *       transpuestas a la progression[barIndex].chordRoot actual.
 *   - isPhrasePlanRenderingActive(trackRole) → true si hay plan activo para ese role.
 *
 * Se activa solo si phrasePlan existe y esta locked para el track 'lead'.
 * En caso contrario, el generator legacy sigue corriendo.
 */
(function() {
  'use strict';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function cloneNote(note) { return note ? { ...note, notes: Array.isArray(note.notes) ? note.notes.slice() : note.notes } : null; }

  function findNearestExistingStep(notes, preferredSteps) {
    for (const step of preferredSteps) {
      if (notes[step]) return step;
    }
    for (let i = 0; i < notes.length; i += 1) {
      if (notes[i]) return i;
    }
    return -1;
  }

  function scaleVelocity(note, factor, min = 0.2, max = 1) {
    if (!note) return null;
    return { ...note, velocity: clamp((Number(note.velocity) || 0.7) * factor, min, max) };
  }

  function shapeClipNotesForSection(clipNotes, plan) {
    const sectionKey = String(plan?.sectionKey || 'loop').toLowerCase();
    const totalBars = Math.max(1, Number(plan?.totalBars) || 1);
    const barIndex = Math.max(0, Number(plan?.barIndex) || 0);
    const progress = clamp(barIndex / Math.max(1, totalBars - 1), 0, 1);
    const shaped = clipNotes.map(cloneNote);

    const accentSteps = [0, 4, 8, 12];
    const anchorStep = findNearestExistingStep(shaped, [0, 4, 8, 12]);
    const liftStep = findNearestExistingStep(shaped, [12, 14, 15, 10, 8]);

    if (sectionKey === 'intro' || sectionKey === 'outro') {
      for (let i = 0; i < shaped.length; i += 1) {
        if (i !== anchorStep && i !== 8) shaped[i] = null;
      }
      if (anchorStep >= 0 && shaped[anchorStep]) {
        shaped[anchorStep] = {
          ...scaleVelocity(shaped[anchorStep], sectionKey === 'intro' ? 0.8 : 0.68, 0.18, 0.76),
          duration: sectionKey === 'intro' ? 4 : 3,
        };
      }
      if (sectionKey === 'outro' && shaped[8]) {
        shaped[8] = { ...scaleVelocity(shaped[8], 0.62, 0.16, 0.65), duration: 2 };
      }
      return shaped;
    }

    if (sectionKey === 'break') {
      for (let i = 0; i < shaped.length; i += 1) {
        const keep = i === anchorStep || i === 12 || (progress > 0.7 && i === 15);
        if (!keep) shaped[i] = null;
      }
      if (anchorStep >= 0 && shaped[anchorStep]) {
        shaped[anchorStep] = { ...scaleVelocity(shaped[anchorStep], 0.82, 0.2, 0.8), duration: 3 };
      }
      if (shaped[12]) shaped[12] = { ...scaleVelocity(shaped[12], 0.72, 0.18, 0.72), duration: 2 };
      if (progress > 0.7 && shaped[15]) shaped[15] = { ...scaleVelocity(shaped[15], 0.88, 0.22, 0.9), duration: 0.5 };
      return shaped;
    }

    if (sectionKey === 'build') {
      const removeWeakSteps = progress < 0.34
        ? new Set([2, 6, 10, 14, 15])
        : (progress < 0.68 ? new Set([2, 6, 10]) : new Set());
      for (let i = 0; i < shaped.length; i += 1) {
        if (removeWeakSteps.has(i)) shaped[i] = null;
      }
      for (const step of accentSteps) {
        if (shaped[step]) shaped[step] = { ...scaleVelocity(shaped[step], 0.88 + progress * 0.18, 0.22, 0.95), duration: progress > 0.6 ? 1 : 2 };
      }
      const pickupSource = liftStep >= 0 ? shaped[liftStep] : null;
      if (progress > 0.45 && pickupSource) {
        shaped[14] = { ...scaleVelocity(pickupSource, 0.78 + progress * 0.2, 0.24, 0.92), duration: 0.5 };
      }
      if (progress > 0.72 && pickupSource) {
        const highNote = clamp((Number(pickupSource.midi) || 60) + 2, 24, 96);
        shaped[15] = {
          ...scaleVelocity({ ...pickupSource, midi: highNote, notes: null }, 0.92 + progress * 0.12, 0.24, 1),
          duration: 0.35,
        };
      }
      return shaped;
    }

    if (sectionKey === 'chorus' || sectionKey === 'drop') {
      for (const step of accentSteps) {
        if (shaped[step]) shaped[step] = { ...scaleVelocity(shaped[step], 1.12, 0.3, 1), duration: 1.25 };
      }
      if (liftStep >= 0 && shaped[liftStep]) {
        shaped[liftStep] = { ...scaleVelocity(shaped[liftStep], 1.08, 0.28, 1), duration: 0.75 };
      }
      return shaped;
    }

    if (sectionKey === 'verse' || sectionKey === 'loop') {
      for (let i = 0; i < shaped.length; i += 1) {
        if (!shaped[i]) continue;
        const isOffbeat = i % 4 !== 0;
        if (isOffbeat && (i === 2 || i === 10 || i === 14)) shaped[i] = null;
        else if (isOffbeat) shaped[i] = { ...scaleVelocity(shaped[i], 0.9, 0.2, 0.88), duration: Math.min(1, Number(shaped[i].duration) || 1) };
      }
      return shaped;
    }

    return shaped;
  }

  /**
   * Renderiza el bar actual del plan a state.clipNotes (16 steps).
   * Devuelve true si escribio notas, false si no habia plan activo.
   */
  function renderPhraseToClipNotes(options = {}) {
    if (typeof getAutoComposerPhrasePlan !== 'function') return false;
    const trackRole = options.trackRole || 'lead';
    const plan = getAutoComposerPhrasePlan(trackRole);
    if (!plan || plan.status !== 'active') return false;
    if (!Array.isArray(plan.progression) || plan.progression.length === 0) return false;

    const state = window.state || {};
    // ESCALA DEL MOTIVO — antes: `options.scale || plan.scale || [0,2,4,5,7,9,11]`.
    // Los dos operandos eran SIEMPRE undefined (el llamante pasa `profile?.scale` y
    // ningún perfil tiene esa clave —usan `preferredScales`—; la fábrica de planes
    // tampoco emite `scale`), así que el lead componía SIEMPRE en jónico. Y no era
    // cosmético: esta escala entra en getMotifMidiForBar (barRoot = root + rootOffset
    // + scale[degree]) y en buildChordTriad, o sea que las RAÍCES DE ACORDE y la
    // tríada del motivo se construían con grados mayores en flamenco (frigio), maqam,
    // balcánica (húngara), celta y gypsyswing. Ahora manda la escala VIVA de la canción.
    const scale = Array.isArray(options.scale) && options.scale.length
      ? options.scale
      : (Array.isArray(plan.scale) && plan.scale.length
        ? plan.scale
        : (typeof gradosDeEscalaViva === 'function'
          ? gradosDeEscalaViva('phrase-renderer')
          : [0, 2, 3, 5, 7, 8, 10]));
    // getAutoComposerMotifMidiForBar ya devuelve las notas colocadas en el acorde del
    // bar (barRoot = plan.root + prog.rootOffset + scale[degree]). NO se vuelve a
    // transponer aquí: hacerlo duplicaba el offset y disparaba el lead una octava
    // arriba, aplastándolo contra el techo del clamp.

    // Variante del motif (A / A' / B / A'')
    const variant = typeof getAutoComposerMotifVariantForBar === 'function'
      ? getAutoComposerMotifVariantForBar(plan)
      : 'A';
    const motifMidi = typeof getAutoComposerMotifMidiForBar === 'function'
      ? getAutoComposerMotifMidiForBar(plan, scale)
      : null;
    if (!motifMidi || !Array.isArray(motifMidi.midi) || motifMidi.midi.length === 0) return false;

    // Rhythm slots: del motif.rhythm si hay, o fallback a section rhythm
    const rhythm = Array.isArray(motifMidi.motif?.rhythm) && motifMidi.motif.rhythm.length > 0
      ? motifMidi.motif.rhythm
      : null;

    // Reconstruir clipNotes[16] desde el plan
    const clipNotes = new Array(16).fill(null);
    const midiArr = motifMidi.midi;

    if (rhythm) {
      // Usar rhythm slots del genre (acid=16th, minimal=sparse, etc.)
      rhythm.forEach((slot) => {
        if (!slot || !Number.isFinite(slot.step)) return;
        if (slot.step < 0 || slot.step >= 16) return;
        const degreeIdx = Number.isFinite(slot.degreeIdx) ? slot.degreeIdx : 0;
        const noteBase = midiArr[degreeIdx % midiArr.length];
        const transposed = clamp(Number(noteBase), 24, 96);
        const velocity = clamp(Number(slot.weight) || 0.7, 0.15, 1);
        const duration = Number.isFinite(slot.duration) && slot.duration > 0 ? slot.duration : 1;
        clipNotes[slot.step] = {
          midi: transposed,
          notes: Array.isArray(motifMidi.chordNotes) ? motifMidi.chordNotes.slice() : null,
          velocity,
          duration,
          offset: 0,
        };
      });
    } else {
      // Fallback: distribuir motif en accents clasicos (0,4,8,12 + fills en 2,6,10,14)
      const accents = [0, 4, 8, 12];
      const fills = [2, 6, 10, 14];
      accents.forEach((step, idx) => {
        const note = midiArr[idx % midiArr.length];
        const transposed = clamp(Number(note), 24, 96);
        clipNotes[step] = {
          midi: transposed,
          notes: Array.isArray(motifMidi.chordNotes) ? motifMidi.chordNotes.slice() : null,
          velocity: 0.88,
          duration: 1,
          offset: 0,
        };
      });
      // Fills con menor velocity, cada otra por default
      fills.forEach((step, idx) => {
        if (idx % 2 === 0) return;
        const note = midiArr[(idx + 2) % midiArr.length];
        const transposed = clamp(Number(note), 24, 96);
        clipNotes[step] = {
          midi: transposed,
          notes: null,
          velocity: 0.58,
          duration: 0.5,
          offset: 0,
        };
      });
    }

    const shapedClipNotes = shapeClipNotesForSection(clipNotes, plan);

    // Escribir al state.clipNotes (bus de salida)
    if (!Array.isArray(state.clipNotes) || state.clipNotes.length !== 16) {
      state.clipNotes = new Array(16).fill(null);
    }
    for (let i = 0; i < 16; i += 1) {
      state.clipNotes[i] = shapedClipNotes[i];
    }
    // Marcar origen para que el escritor unificado sepa que estas notas son "canonical"
    if (window.AutoriaMelodica && typeof window.AutoriaMelodica.firmar === 'function') {
      window.AutoriaMelodica.firmar('phrase-renderer', { variant, barIndex: plan.barIndex });
    } else {
      state.clipNotesSource = 'phrase-renderer';
      state.clipNotesVariant = variant;
      state.clipNotesBarIndex = plan.barIndex;
    }

    // CRITICO: avanzar barIndex del plan. Sin esto, todos los bars renderizaban
    // el mismo contenido (bar 0 eterno) → sensacion de "suena al principio y
    // luego silencio" cuando algun otro path limpiaba clipNotes sin que nadie
    // las regenerara con contenido distinto. Ahora cada bar progresa la
    // progression y el motif variant.
    if (typeof advancePhrasePlan === 'function') {
      advancePhrasePlan('lead');
    } else if (plan) {
      // Fallback si advancePhrasePlan no esta expuesto globalmente
      plan.barIndex = (Number(plan.barIndex) || 0) + 1;
      if (plan.totalBars && plan.barIndex >= plan.totalBars) {
        plan.status = 'committed';
      }
    }

    return true;
  }

  function isPhrasePlanRenderingActive(trackRole) {
    if (typeof isPhrasePlanStructurallyLocked !== 'function') return false;
    return Boolean(isPhrasePlanStructurallyLocked(trackRole || 'lead'));
  }

  window.renderPhraseToClipNotes = renderPhraseToClipNotes;
  window.isPhrasePlanRenderingActive = isPhrasePlanRenderingActive;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[PhraseRenderer] Modulo cargado (fuente unica MIDI)');
  }
})();

/**
 * ============================================================================
 *  NEON GRID MIXER - Musical Motifs System
 * ============================================================================
 *  Sistema de motivos musicales para mejorar la creatividad del Auto DJ.
 *
 *  Responsabilidades:
 *  - Generación de motivos/hooks musicales
 *  - Variaciones: transposición, inversión, retrogradación, aumentación
 *  - Call and Response entre instrumentos
 *  - Desarrollo temático a lo largo de la sesión
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURACIÓN
  // ============================================

  const MOTIF_CONFIG = {
    minLength: 3,
    maxLength: 8,
    defaultOctave: 4,
    variationProbability: 0.3,
    callResponseDelay: 4, // steps
    maxActiveMotifs: 4,
    motifLifespanBars: 32,
  };

  // Intervalos comunes para generar motivos melódicos
  const MELODIC_INTERVALS = {
    stepwise: [1, 2, -1, -2],
    leaps: [3, 4, 5, -3, -4, -5],
    dramatic: [7, 8, 12, -7, -8, -12],
  };

  // Patrones rítmicos comunes para motivos
  const RHYTHMIC_PATTERNS = {
    simple: [1, 0, 1, 0, 1, 0, 1, 0],
    syncopated: [1, 0, 0, 1, 0, 1, 0, 0],
    driving: [1, 1, 1, 1, 0, 0, 1, 0],
    sparse: [1, 0, 0, 0, 1, 0, 0, 0],
    triplet: [1, 0, 1, 1, 0, 1, 0, 0],
    offbeat: [0, 1, 0, 1, 0, 1, 0, 1],
    funk: [1, 0, 1, 0, 0, 1, 1, 0],
    reggae: [0, 0, 1, 0, 0, 0, 1, 0],
  };

  // ============================================
  // ESTADO DEL SISTEMA
  // ============================================

  const motifState = {
    activeMotifs: [],
    motifHistory: [],
    currentTheme: null,
    callResponseQueue: [],
    lastMotifId: 0,
    sessionStartTime: Date.now(),
  };

  // ============================================
  // CLASE MOTIF
  // ============================================

  /**
   * Representa un motivo musical
   */
  class Motif {
    constructor(notes, rhythm, options = {}) {
      this.id = ++motifState.lastMotifId;
      this.notes = notes; // Array de semitonos relativos a la raíz
      this.rhythm = rhythm; // Array de 0/1 para el ritmo
      this.rootNote = options.rootNote || 60; // MIDI note (C4)
      this.velocity = options.velocity || 0.8;
      this.createdAt = Date.now();
      this.playCount = 0;
      this.variations = [];
      this.genre = options.genre || 'mixed';
      this.energy = options.energy || 0.5;
      this.tags = options.tags || [];
    }

    /**
     * Obtiene las notas MIDI absolutas del motivo
     */
    getMidiNotes() {
      return this.notes.map(semitone => this.rootNote + semitone);
    }

    /**
     * Crea una transposición del motivo
     */
    transpose(semitones) {
      const transposedNotes = this.notes.map(note => note + semitones);
      const variation = new Motif(transposedNotes, [...this.rhythm], {
        rootNote: this.rootNote,
        velocity: this.velocity,
        genre: this.genre,
        energy: this.energy,
        tags: [...this.tags, 'transposed'],
      });
      variation.parentId = this.id;
      this.variations.push(variation);
      return variation;
    }

    /**
     * Crea una inversión del motivo (espejo vertical)
     */
    invert() {
      const invertedNotes = this.notes.map(note => -note);
      const variation = new Motif(invertedNotes, [...this.rhythm], {
        rootNote: this.rootNote,
        velocity: this.velocity,
        genre: this.genre,
        energy: this.energy,
        tags: [...this.tags, 'inverted'],
      });
      variation.parentId = this.id;
      this.variations.push(variation);
      return variation;
    }

    /**
     * Crea una retrogradación del motivo (espejo horizontal)
     */
    retrograde() {
      const retroNotes = [...this.notes].reverse();
      const retroRhythm = [...this.rhythm].reverse();
      const variation = new Motif(retroNotes, retroRhythm, {
        rootNote: this.rootNote,
        velocity: this.velocity,
        genre: this.genre,
        energy: this.energy,
        tags: [...this.tags, 'retrograde'],
      });
      variation.parentId = this.id;
      this.variations.push(variation);
      return variation;
    }

    /**
     * Crea una aumentación (duplica duración)
     */
    augment() {
      const augmentedRhythm = [];
      for (const beat of this.rhythm) {
        augmentedRhythm.push(beat, 0);
      }
      const variation = new Motif([...this.notes], augmentedRhythm, {
        rootNote: this.rootNote,
        velocity: this.velocity * 0.9,
        genre: this.genre,
        energy: this.energy * 0.8,
        tags: [...this.tags, 'augmented'],
      });
      variation.parentId = this.id;
      this.variations.push(variation);
      return variation;
    }

    /**
     * Crea una disminución (reduce duración a la mitad)
     */
    diminish() {
      const diminishedRhythm = this.rhythm.filter((_, index) => index % 2 === 0);
      const variation = new Motif([...this.notes], diminishedRhythm, {
        rootNote: this.rootNote,
        velocity: this.velocity * 1.1,
        genre: this.genre,
        energy: this.energy * 1.2,
        tags: [...this.tags, 'diminished'],
      });
      variation.parentId = this.id;
      this.variations.push(variation);
      return variation;
    }

    /**
     * Crea una variación con ornamentación
     */
    ornament() {
      const ornamentedNotes = [];
      for (let i = 0; i < this.notes.length; i++) {
        ornamentedNotes.push(this.notes[i]);
        // Añadir nota de paso o bordadura con cierta probabilidad
        if (i < this.notes.length - 1 && Math.random() < 0.3) {
          const nextNote = this.notes[i + 1];
          const passingNote = Math.round((this.notes[i] + nextNote) / 2);
          ornamentedNotes.push(passingNote);
        }
      }

      // Ajustar ritmo para las notas adicionales
      const ornamentedRhythm = [];
      let rhythmIndex = 0;
      for (let i = 0; i < ornamentedNotes.length && rhythmIndex < this.rhythm.length; i++) {
        if (i < this.notes.length) {
          ornamentedRhythm.push(this.rhythm[rhythmIndex]);
          rhythmIndex++;
        } else {
          ornamentedRhythm.push(1); // Nota de ornamento
        }
      }

      const variation = new Motif(ornamentedNotes, ornamentedRhythm.slice(0, 16), {
        rootNote: this.rootNote,
        velocity: this.velocity * 0.95,
        genre: this.genre,
        energy: this.energy,
        tags: [...this.tags, 'ornamented'],
      });
      variation.parentId = this.id;
      this.variations.push(variation);
      return variation;
    }

    /**
     * Genera una variación aleatoria
     */
    randomVariation() {
      const variationTypes = ['transpose', 'invert', 'retrograde', 'augment', 'diminish', 'ornament'];
      const randomType = variationTypes[Math.floor(Math.random() * variationTypes.length)];

      switch (randomType) {
        case 'transpose':
          const intervals = [-7, -5, -4, -3, 3, 4, 5, 7, 12];
          return this.transpose(intervals[Math.floor(Math.random() * intervals.length)]);
        case 'invert':
          return this.invert();
        case 'retrograde':
          return this.retrograde();
        case 'augment':
          return this.augment();
        case 'diminish':
          return this.diminish();
        case 'ornament':
          return this.ornament();
        default:
          return this.transpose(0);
      }
    }
  }

  // ============================================
  // GENERACIÓN DE MOTIVOS
  // ============================================

  /**
   * Genera un motivo basado en una escala
   * @param {number[]} scale - Grados de la escala (ej: [0,2,4,5,7,9,11] para mayor)
   * @param {Object} options - Opciones de generación
   */
  function generateMotifFromScale(scale, options = {}) {
    const {
      length = 4 + Math.floor(Math.random() * 4),
      startDegree = 0,
      contour = 'mixed', // 'ascending', 'descending', 'arch', 'mixed'
      rhythmStyle = 'simple',
      genre = 'mixed',
      energy = 0.5,
    } = options;

    const notes = [];
    let currentDegree = startDegree;

    for (let i = 0; i < length; i++) {
      // Obtener nota de la escala
      const octaveOffset = Math.floor(currentDegree / scale.length) * 12;
      const scaleIndex = ((currentDegree % scale.length) + scale.length) % scale.length;
      notes.push(scale[scaleIndex] + octaveOffset);

      // Determinar siguiente grado según contorno
      let direction = 0;
      switch (contour) {
        case 'ascending':
          direction = Math.random() < 0.7 ? 1 : -1;
          break;
        case 'descending':
          direction = Math.random() < 0.7 ? -1 : 1;
          break;
        case 'arch':
          direction = i < length / 2 ? 1 : -1;
          break;
        case 'mixed':
        default:
          direction = Math.random() < 0.5 ? 1 : -1;
      }

      // Movimiento mayormente por grados conjuntos
      const stepSize = Math.random() < 0.7 ? 1 : (Math.random() < 0.5 ? 2 : 3);
      currentDegree += direction * stepSize;
    }

    // Obtener patrón rítmico
    const rhythm = RHYTHMIC_PATTERNS[rhythmStyle] || RHYTHMIC_PATTERNS.simple;
    const adjustedRhythm = adjustRhythmToNotes(rhythm, notes.length);

    return new Motif(notes, adjustedRhythm, { genre, energy });
  }

  /**
   * Ajusta un patrón rítmico para que coincida con el número de notas
   */
  function adjustRhythmToNotes(rhythm, noteCount) {
    const result = [];
    let noteIndex = 0;

    for (let i = 0; i < 16 && noteIndex < noteCount; i++) {
      if (rhythm[i % rhythm.length] === 1) {
        result.push(1);
        noteIndex++;
      } else {
        result.push(0);
      }
    }

    // Rellenar si es necesario
    while (result.length < 16) {
      result.push(0);
    }

    return result.slice(0, 16);
  }

  /**
   * Genera un motivo adaptado al género
   */
  function generateGenreMotif(genre, scale, energy = 0.5) {
    const genreSettings = {
      house: { rhythmStyle: 'syncopated', contour: 'mixed', lengthRange: [4, 6] },
      techno: { rhythmStyle: 'driving', contour: 'mixed', lengthRange: [3, 5] },
      trance: { rhythmStyle: 'simple', contour: 'arch', lengthRange: [6, 8] },
      lofi: { rhythmStyle: 'sparse', contour: 'descending', lengthRange: [3, 5] },
      ambient: { rhythmStyle: 'sparse', contour: 'mixed', lengthRange: [4, 7] },
      drumandbass: { rhythmStyle: 'syncopated', contour: 'mixed', lengthRange: [4, 6] }, // clave canónica (no 'dnb')
      trap: { rhythmStyle: 'triplet', contour: 'descending', lengthRange: [3, 5] },
      rock: { rhythmStyle: 'driving', contour: 'arch', lengthRange: [4, 6] },
      funk: { rhythmStyle: 'funk', contour: 'mixed', lengthRange: [4, 6] },
      reggae: { rhythmStyle: 'reggae', contour: 'mixed', lengthRange: [3, 5] },
      jazz: { rhythmStyle: 'syncopated', contour: 'mixed', lengthRange: [5, 8] },
    };

    const settings = genreSettings[genre] || genreSettings.house;
    const length = settings.lengthRange[0] +
      Math.floor(Math.random() * (settings.lengthRange[1] - settings.lengthRange[0]));

    return generateMotifFromScale(scale, {
      length,
      contour: settings.contour,
      rhythmStyle: settings.rhythmStyle,
      genre,
      energy,
    });
  }

  // ============================================
  // CALL AND RESPONSE
  // ============================================

  /**
   * Genera una respuesta a un motivo (call and response)
   */
  function generateResponse(callMotif, responseType = 'complementary') {
    switch (responseType) {
      case 'echo':
        // Repetición exacta
        return new Motif([...callMotif.notes], [...callMotif.rhythm], {
          rootNote: callMotif.rootNote,
          velocity: callMotif.velocity * 0.9,
          genre: callMotif.genre,
          energy: callMotif.energy,
          tags: ['response', 'echo'],
        });

      case 'answer':
        // Respuesta que termina en la tónica
        const answerNotes = [...callMotif.notes];
        answerNotes[answerNotes.length - 1] = 0; // Resolver a tónica
        return new Motif(answerNotes, [...callMotif.rhythm], {
          rootNote: callMotif.rootNote,
          velocity: callMotif.velocity,
          genre: callMotif.genre,
          energy: callMotif.energy,
          tags: ['response', 'answer'],
        });

      case 'contrary':
        // Movimiento contrario
        return callMotif.invert();

      case 'complementary':
      default:
        // Variación que complementa
        const variation = Math.random() < 0.5 ?
          callMotif.transpose(Math.random() < 0.5 ? 5 : 7) : // 4ta o 5ta
          callMotif.invert();
        variation.tags.push('response', 'complementary');
        return variation;
    }
  }

  /**
   * Programa un call and response
   */
  function scheduleCallResponse(callMotif, instrument1, instrument2, options = {}) {
    const {
      responseType = 'complementary',
      delaySteps = MOTIF_CONFIG.callResponseDelay,
      repetitions = 2,
    } = options;

    const responseMotif = generateResponse(callMotif, responseType);

    motifState.callResponseQueue.push({
      call: { motif: callMotif, instrument: instrument1 },
      response: { motif: responseMotif, instrument: instrument2 },
      delaySteps,
      repetitions,
      currentRep: 0,
      scheduledAt: Date.now(),
    });

    return { call: callMotif, response: responseMotif };
  }

  // ============================================
  // GESTIÓN DE MOTIVOS ACTIVOS
  // ============================================

  /**
   * Añade un motivo a los activos
   */
  function addActiveMotif(motif) {
    // Limitar número de motivos activos
    if (motifState.activeMotifs.length >= MOTIF_CONFIG.maxActiveMotifs) {
      // Eliminar el más antiguo
      motifState.activeMotifs.shift();
    }
    motifState.activeMotifs.push(motif);
    return motif;
  }

  /**
   * Obtiene un motivo activo aleatorio
   */
  function getRandomActiveMotif() {
    if (motifState.activeMotifs.length === 0) return null;
    return motifState.activeMotifs[Math.floor(Math.random() * motifState.activeMotifs.length)];
  }

  /**
   * Desarrolla el tema actual (crea variación del motivo principal)
   */
  function developTheme() {
    if (!motifState.currentTheme) return null;

    const variation = motifState.currentTheme.randomVariation();
    addActiveMotif(variation);
    return variation;
  }

  /**
   * Establece el tema principal de la sesión
   */
  function setCurrentTheme(motif) {
    motifState.currentTheme = motif;
    addActiveMotif(motif);
    return motif;
  }

  /**
   * Limpia motivos expirados
   */
  function cleanupExpiredMotifs() {
    const now = Date.now();
    const maxAge = MOTIF_CONFIG.motifLifespanBars * 4 * 60000 / 120; // Aproximación basada en 120 BPM

    motifState.activeMotifs = motifState.activeMotifs.filter(motif => {
      const age = now - motif.createdAt;
      return age < maxAge;
    });
  }

  // ============================================
  // CONVERSIÓN A PATRONES DEL SECUENCIADOR
  // ============================================

  /**
   * Convierte un motivo a formato de patrón del secuenciador
   */
  function motifToSequencerPattern(motif, options = {}) {
    const { steps = 16 } = options;

    return {
      pattern: motif.rhythm.slice(0, steps),
      notes: motif.getMidiNotes(),
      velocities: motif.rhythm.map((active, i) =>
        active ? motif.velocity * (0.9 + Math.random() * 0.2) : 0
      ),
    };
  }

  /**
   * Aplica un motivo al estado del secuenciador
   */
  function applyMotifToTrack(motif, trackName = 'bass') {
    const pattern = motifToSequencerPattern(motif);

    // Obtener estado global
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    if (!globalState) return false;

    // Aplicar patrón
    if (globalState.patterns && globalState.patterns[trackName]) {
      globalState.patterns[trackName] = pattern.pattern;
    }

    // Aplicar notas si es track melódico
    if (trackName === 'bass' && globalState.bassNotesByStep) {
      const midiNotes = motif.getMidiNotes();
      let noteIndex = 0;
      for (let i = 0; i < 16; i++) {
        if (pattern.pattern[i] && noteIndex < midiNotes.length) {
          // El motivo viene en registro de melodía: plegado a la ventana del bajo (28-48),
          // como los demás escritores de bassNotesByStep (ver enhanced-markov 2026-09-01).
          let notaGraveMotivo = Math.round(Number(midiNotes[noteIndex]) || 36);
          while (notaGraveMotivo > 48) notaGraveMotivo -= 12;
          while (notaGraveMotivo < 28) notaGraveMotivo += 12;
          globalState.bassNotesByStep[i] = notaGraveMotivo;
          noteIndex++;
        } else {
          globalState.bassNotesByStep[i] = null;
        }
      }
    }

    // Aplicar notas a pista instrument usando clipNotes
    // IMPORTANTE: No sobrescribir si app.js ya generó melodía en este ciclo
    if (trackName === 'instrument' && Array.isArray(globalState.clipNotes)) {
      // Verificar si ya hay contenido generado por el Auto DJ principal
      const hasExistingContent = globalState.clipNotes.some(note => note !== null && note.midi);
      const autoComposerJustWrote = globalState.autoComposerHookBarsLeft > 6; // app.js setea esto a 8 cuando escribe

      if (hasExistingContent && autoComposerJustWrote) {
        // No sobrescribir - app.js tiene contenido reciente
        console.log('[MusicalMotifs] Respetando melodía existente del Auto DJ principal');
        motif.playCount++;
        return true;
      }

      const midiNotes = motif.getMidiNotes();
      let noteIndex = 0;
      for (let i = 0; i < 16; i++) {
        if (pattern.pattern[i] && noteIndex < midiNotes.length) {
          globalState.clipNotes[i] = {
            midi: midiNotes[noteIndex],
            velocity: motif.velocity || 0.8,
            duration: 0.25,
          };
          noteIndex++;
        } else {
          globalState.clipNotes[i] = null;
        }
      }
      // Habilitar la reproduccion del clip
      globalState.clipEnabled = true;
    }

    // Incrementar contador de uso
    motif.playCount++;

    return true;
  }

  /**
   * Crea un clip de arrangement con las notas del motivo para la pista instrument
   * Útil cuando el arrangement está habilitado
   */
  function createArrangementClipFromMotif(motif, options = {}) {
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    const arrangementState = window.arrangementState;

    if (!globalState || !arrangementState || !arrangementState.enabled) {
      return null;
    }

    // Obtener funciones globales necesarias
    const addClip = window.addClip;
    const getMidiClip = window.getMidiClip;
    const createMidiNote = window.createMidiNote;
    const upsertMidiClip = window.upsertMidiClip;

    if (typeof addClip !== 'function') {
      console.warn('[MusicalMotifs] addClip no disponible');
      return null;
    }

    const trackId = options.trackId || 'instrument';
    const startBar = options.startBar ?? Math.floor((globalState.playbackStepCounter || 0) / 16);
    const durationBars = options.durationBars || 2;
    const patternId = options.patternId || 0;

    // Verificar si ya hay un clip que SOLAPE la ventana [startBar, startBar+durationBars).
    // BUG CORREGIDO: antes solo buscaba clips que CUBRIERAN startBar, pero addClip rechaza
    // CUALQUIER solape → un clip en startBar+1 no se encontraba, addClip fallaba y el hook
    // reintentaba en CADA frontera de frase para siempre (spam '[MusicalMotifs] No se pudo
    // crear clip' + toast + motivo generado y tirado — coste en móvil). Con detección de
    // solape real, el clip existente se REUTILIZA (que era la intención).
    const existingClip = arrangementState.clips?.find(clip =>
      clip.trackId === trackId &&
      clip.startBar < startBar + durationBars &&
      clip.startBar + clip.durationBars > startBar
    );

    let clip = existingClip;

    if (!clip) {
      // Crear nuevo clip
      clip = addClip(trackId, patternId, startBar, durationBars);
      if (!clip) {
        console.warn('[MusicalMotifs] No se pudo crear clip');
        return null;
      }
    }

    // Marcar como gestionado por Auto DJ
    window.ClipOwnership.marcarComoDelMotor(clip);
    clip.__motifGenerated = true;

    // Obtener o crear el midiClip asociado
    let midiClip = clip.midiClipId ? getMidiClip?.(clip.midiClipId) : null;

    if (!midiClip && typeof window.ensureMidiClipFromArrangementClip === 'function') {
      window.ensureMidiClipFromArrangementClip(clip);
      midiClip = clip.midiClipId ? getMidiClip?.(clip.midiClipId) : null;
    }

    if (!midiClip) {
      console.warn('[MusicalMotifs] No se pudo obtener/crear midiClip');
      return clip;
    }

    // Generar notas MIDI del motivo
    const pattern = motifToSequencerPattern(motif);
    const midiNotes = motif.getMidiNotes();
    const newNotes = [];
    let noteIndex = 0;

    for (let step = 0; step < 16; step++) {
      if (pattern.pattern[step] && noteIndex < midiNotes.length) {
        const midiValue = midiNotes[noteIndex];
        const noteObj = typeof createMidiNote === 'function'
          ? createMidiNote(
              Math.max(24, Math.min(96, midiValue)),
              step,
              Math.max(1, Math.round((motif.velocity || 0.8) * 2)),
              Math.max(40, Math.min(120, Math.round((motif.velocity || 0.8) * 100)))
            )
          : {
              id: `motif_${motif.id}_${step}_${Date.now()}`,
              pitch: Math.max(24, Math.min(96, midiValue)),
              startStep: step,
              durationSteps: Math.max(1, Math.round((motif.velocity || 0.8) * 2)),
              velocity: Math.max(40, Math.min(120, Math.round((motif.velocity || 0.8) * 100))),
            };
        newNotes.push(noteObj);
        noteIndex++;
      }
    }

    // Asignar notas al midiClip
    if (newNotes.length > 0) {
      midiClip.notes = newNotes;
      midiClip.__motifId = motif.id;
      if (typeof upsertMidiClip === 'function') {
        upsertMidiClip(midiClip);
      }
      console.log(`[MusicalMotifs] Clip de arrangement creado con ${newNotes.length} notas del motivo ${motif.id}`);
    }

    // Actualizar UI si está disponible
    if (typeof window.updateArrangementUI === 'function') {
      window.updateArrangementUI();
    }

    return clip;
  }

  // ============================================
  // INTEGRACIÓN CON AUTO DJ
  // ============================================

  /**
   * Aplica motivo a instrument, eligiendo el método según el modo actual
   */
  function applyMotifToInstrument(motif) {
    const arrangementState = window.arrangementState;
    const useArrangement = arrangementState?.enabled;

    if (useArrangement) {
      // Modo arrangement: crear clip con notas
      return createArrangementClipFromMotif(motif, { trackId: 'instrument' });
    } else {
      // Modo secuenciador: usar clipNotes
      return applyMotifToTrack(motif, 'instrument');
    }
  }

  /**
   * Hook para el Auto DJ - genera y aplica motivos
   */
  function autoDjMotifHook(genre, intensity, isPhraseBoundary) {
    let actionsCount = 0;

    // Solo actuar en boundaries de frase con cierta probabilidad
    if (!isPhraseBoundary) return actionsCount;
    if (Math.random() > 0.3 + intensity * 0.3) return actionsCount;

    // Limpiar motivos expirados
    cleanupExpiredMotifs();

    // Obtener escala actual
    const globalState = window.state || (typeof state !== 'undefined' ? state : null);
    const currentScale = globalState?.currentScale || [0, 2, 4, 5, 7, 9, 11]; // Mayor por defecto

    // Verificar si hay samples reales cargados para instrument.
    // OJO arabic: el track `lead` (oud) YA lleva la melodía maqam rica y variada
    // (vía refreshAutoDjManagedClipMidi). En arabic el `instrument` también es oud,
    // así que aplicarle aquí un TEMA FIJO recurrente hace que suenen DOS ouds: el
    // lead variando y el instrument repitiendo el mismo motivo encima → en la mezcla
    // "el oud cae en repetición" aunque en solo el lead varíe. Además arabic es
    // monofónico (un solo oud). Por eso NO aplicamos el motivo fijo al instrument en
    // arabic; el lead manda. (El motivo sí se sigue usando en el bass.)
    const genreIsArabic = String(genre || globalState?.autoComposerGenre || '').toLowerCase() === 'arabic';
    const hasRealSamples = !genreIsArabic
      && globalState?.instrumentSamplerBank
      && globalState.instrumentSamplerBank !== 'none'
      && globalState.autoComposerInstrumentEnabled !== false;

    // Decidir qué hacer
    const action = Math.random();

    if (action < 0.3 && !motifState.currentTheme) {
      // Crear nuevo tema
      const theme = generateGenreMotif(genre, currentScale, intensity);
      setCurrentTheme(theme);
      applyMotifToTrack(theme, 'bass');
      // Aplicar también a instrument si hay samples reales
      if (hasRealSamples && Math.random() < 0.6) {
        applyMotifToInstrument(theme);
        console.log('[MusicalMotifs] Tema aplicado a instrument con samples reales');
      }
      actionsCount++;
      console.log('[MusicalMotifs] Nuevo tema creado:', theme.id);
    } else if (action < 0.6 && motifState.currentTheme) {
      // Desarrollar tema existente
      const variation = developTheme();
      if (variation) {
        applyMotifToTrack(variation, 'bass');
        // Aplicar variación a instrument con probabilidad
        if (hasRealSamples && Math.random() < 0.5) {
          applyMotifToInstrument(variation);
          console.log('[MusicalMotifs] Variación aplicada a instrument');
        }
        actionsCount++;
        console.log('[MusicalMotifs] Tema desarrollado:', variation.id);
      }
    } else if (action < 0.8 && motifState.activeMotifs.length > 0) {
      // Usar variación de motivo existente
      const existingMotif = getRandomActiveMotif();
      if (existingMotif) {
        const variation = existingMotif.randomVariation();
        addActiveMotif(variation);
        applyMotifToTrack(variation, 'bass');
        // Aplicar a instrument si está habilitado
        if (hasRealSamples && Math.random() < 0.4) {
          applyMotifToInstrument(variation);
          console.log('[MusicalMotifs] Variación de motivo aplicada a instrument');
        }
        actionsCount++;
        console.log('[MusicalMotifs] Variación aplicada:', variation.id);
      }
    }

    return actionsCount;
  }

  // ============================================
  // DIAGNÓSTICO
  // ============================================

  function getMotifSystemInfo() {
    return {
      activeMotifs: motifState.activeMotifs.length,
      hasTheme: !!motifState.currentTheme,
      themeId: motifState.currentTheme?.id || null,
      callResponseQueueLength: motifState.callResponseQueue.length,
      totalMotifsCreated: motifState.lastMotifId,
      sessionDuration: Date.now() - motifState.sessionStartTime,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const MusicalMotifs = {
    // Configuración
    MOTIF_CONFIG,
    MELODIC_INTERVALS,
    RHYTHMIC_PATTERNS,

    // Clase
    Motif,

    // Generación
    generateMotifFromScale,
    generateGenreMotif,

    // Call and Response
    generateResponse,
    scheduleCallResponse,

    // Gestión
    addActiveMotif,
    getRandomActiveMotif,
    developTheme,
    setCurrentTheme,
    cleanupExpiredMotifs,

    // Conversión
    motifToSequencerPattern,
    applyMotifToTrack,

    // Arrangement integration
    createArrangementClipFromMotif,
    applyMotifToInstrument,

    // Auto DJ Hook
    autoDjMotifHook,

    // Estado
    getState: () => motifState,
    getMotifSystemInfo,
    getCurrentTheme: () => motifState.currentTheme,
    getActiveMotifs: () => motifState.activeMotifs,
  };

  // Exportación dual
  window.MusicalMotifs = MusicalMotifs;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MusicalMotifs;
  }

  console.log('[MusicalMotifs] Sistema de motivos musicales cargado');

})();

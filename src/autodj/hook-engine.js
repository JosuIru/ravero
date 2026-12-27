/**
 * ============================================================================
 * AUTO DJ HOOK ENGINE
 * Genera una "firma melódica" (hook) por canción y la reutiliza
 * coherentemente en secciones clave (chorus, peak, final chorus, drop).
 * ============================================================================
 *
 * Un hook es un motivo corto de 8-16 steps que:
 *  - se genera una sola vez por canción (cycle)
 *  - se transpone según el acorde actual
 *  - se reinyecta en las secciones de mayor energía
 *
 * Esto convierte una salida "correcta" en una salida "memorable".
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 4 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('hook-engine') : Math.random());

  const safeCall = window.safeCall || ((fn, ...args) => typeof fn === "function" ? fn(...args) : undefined);
  const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

  // ============================================
  // ESCALAS POR GÉNERO
  // Offsets semitonales desde la raíz, una octava
  // ============================================

  const HOOK_SCALES = {
    rock:     [0, 3, 5, 7, 10, 12],
    hardrock: [0, 3, 5, 7, 10, 12],
    punk:     [0, 5, 7, 12],
    metal:    [0, 3, 5, 6, 7, 10, 12],
    grunge:   [0, 3, 5, 7, 10, 12],
    funkrock: [0, 3, 5, 7, 10, 12],
    blues:    [0, 3, 5, 6, 7, 10, 12],
    reggae:   [0, 2, 4, 5, 7, 9, 11, 12],
    // raggamuffin: pentatónica menor — el riddim dancehall es modal menor, no el mayor roots.
    raggamuffin: [0, 3, 5, 7, 10, 12],
    ska:      [0, 2, 4, 5, 7, 9, 11, 12],
    house:    [0, 2, 4, 5, 7, 9, 11, 12],
    techno:   [0, 2, 3, 5, 7, 10, 12],
    trance:   [0, 2, 3, 5, 7, 8, 10, 12],   // MENOR (2026-09-02): era la mayor — un gancho mayor sobre las progresiones menores del género
    drumandbass: [0, 2, 3, 5, 7, 10, 12], // clave canónica (antes 'dnb' = muerta: lookup por género crudo)
    dubstep:  [0, 3, 5, 7, 10, 12],
    trap:     [0, 2, 3, 5, 7, 8, 10, 12],
    fusion:   [0, 2, 3, 5, 7, 9, 10, 12],  // dórica — el modo del funk (caía a la mayor del default)
    ambient:  [0, 2, 4, 5, 7, 9, 11, 12],
    lofi:     [0, 2, 3, 5, 7, 9, 10, 12],
    jazz:     [0, 2, 3, 5, 7, 9, 10, 12],
    // Modos árabes (aproximación sin microtonos).
    // hijaz:   1-#3-4-5-b6-7    → sonido característico árabe/balcánico
    // nahawand: casi menor natural pero con 2ª mayor
    arabic:   [0, 1, 4, 5, 7, 8, 11, 12],
    hijaz:    [0, 1, 4, 5, 7, 8, 11, 12],
    nahawand: [0, 2, 3, 5, 7, 8, 10, 12],
    // RED POR DEBAJO COMPLETA (2026-09-02, dictamen "escala 40"): sin fila el hook caía a la
    // MAYOR del default — un gancho mayor sobre trance, synthwave, reggaetón o cinematic en
    // menor, y sobre goa/hardtechno/dark en frigio. Alineado con genreScales del plan
    // armónico (primera escala) y con GENRE_SIGNATURE_SCALE del compositor simbólico.
    soul:     [0, 2, 3, 5, 7, 9, 10, 12],   // dórico
    synthwave: [0, 2, 3, 5, 7, 8, 10, 12],  // menor
    reggaeton: [0, 2, 3, 5, 7, 8, 10, 12],
    hiphop:   [0, 3, 5, 7, 10, 12],         // pentatónica menor
    hardcore: [0, 2, 3, 5, 7, 8, 10, 12],
    jungle:   [0, 2, 3, 5, 7, 8, 10, 12],
    cinematic: [0, 2, 3, 5, 7, 8, 10, 12],
    hardtechno: [0, 1, 3, 5, 7, 8, 10, 12], // frigio
    gabber:   [0, 1, 3, 5, 7, 8, 10, 12],
    industrial: [0, 1, 3, 5, 7, 8, 10, 12],
    dark:     [0, 1, 3, 5, 7, 8, 10, 12],
    drill:    [0, 1, 3, 5, 7, 8, 10, 12],
    goa:      [0, 1, 3, 5, 7, 8, 10, 12],
    psytrance: [0, 1, 3, 5, 7, 8, 10, 12],
    acid:     [0, 1, 3, 5, 7, 8, 10, 12],
    techhouse: [0, 2, 3, 5, 7, 9, 10, 12],  // dórico
    minimal:  [0, 2, 3, 5, 7, 9, 10, 12],
    breakbeat: [0, 2, 3, 5, 7, 9, 10, 12],
    chillout: [0, 2, 3, 5, 7, 9, 10, 12],
    medieval: [0, 2, 3, 5, 7, 9, 10, 12],
    world:    [0, 2, 3, 5, 7, 9, 10, 12],
    asiandub: [0, 2, 3, 5, 7, 9, 10, 12],
    nativeamerican: [0, 3, 5, 7, 10, 12],
    gypsyswing: [0, 2, 3, 5, 7, 8, 11, 12], // menor armónica
    flamenco: [0, 1, 3, 5, 7, 8, 10, 12],
    balkan:   [0, 2, 3, 6, 7, 8, 11, 12],   // húngara
    balkanbeats: [0, 2, 3, 6, 7, 8, 11, 12],
    celtic:   [0, 2, 4, 5, 7, 9, 10, 12],   // mixolidio
    newage:   [0, 2, 4, 6, 7, 9, 11, 12],   // lidio
    default:  [0, 2, 4, 5, 7, 9, 11, 12],
  };

  // ============================================
  // CONTORNOS MELÓDICOS
  // Formas de gancho (perfil de altura, -1..+1)
  // ============================================

  const HOOK_CONTOURS = {
    arch:       [0.0, 0.35, 0.7, 1.0, 0.85, 0.55, 0.25, 0.0],
    ascending:  [0.0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.0],
    descending: [1.0, 0.85, 0.7, 0.55, 0.4, 0.25, 0.1, 0.0],
    zigzag:     [0.0, 0.6, 0.15, 0.75, 0.3, 0.85, 0.45, 1.0],
    callback:   [0.5, 0.8, 0.5, 0.2, 0.5, 0.8, 0.5, 1.0],
    anchor:     [0.0, 0.5, 0.0, 0.7, 0.0, 0.5, 0.0, 1.0],
    question:   [0.2, 0.4, 0.6, 0.9, 0.7, 0.5, 0.3, 0.1],
  };

  // ============================================
  // PATRONES RÍTMICOS DEL HOOK
  // 16 steps con velocidades; 0 = silencio
  // ============================================

  const HOOK_RHYTHMS = {
    pulse:   [1.0, 0, 0.7, 0, 0.9, 0, 0.7, 0, 1.0, 0, 0.7, 0, 0.9, 0, 0.8, 0],
    dotted:  [1.0, 0, 0, 0.7, 0, 0.8, 0, 0, 1.0, 0, 0, 0.7, 0, 0.85, 0, 0.6],
    syncopated:[0, 0.9, 0, 0.7, 1.0, 0, 0.8, 0, 0, 0.9, 0, 0.7, 1.0, 0, 0.8, 0.6],
    straight:[1.0, 0.8, 0.9, 0.7, 1.0, 0.75, 0.9, 0.7, 1.0, 0.8, 0.9, 0.7, 1.0, 0.75, 0.9, 0.7],
    sparse:  [1.0, 0, 0, 0, 0.8, 0, 0, 0.6, 0.9, 0, 0, 0, 0.8, 0, 0.7, 0],
    anthem:  [0.95, 0, 0.75, 0, 0.9, 0, 0.75, 0.6, 0.95, 0, 0.75, 0, 0.9, 0, 0.85, 0.7],
    // Ritmos árabes
    // maqsum: D-T-t-D-t-T (donde D=dum grave, T=tak agudo) traducido a velocidades
    maqsum:     [1.0, 0, 0.9, 0, 0.6, 0, 0.9, 0, 0.95, 0, 0.55, 0, 0.9, 0, 0.9, 0.5],
    // baladi: patrón lento con acentos en 1, 2, 5, 8
    baladi:     [1.0, 0, 0, 0.85, 0, 0, 0.9, 0, 0, 0.7, 0, 0, 0.9, 0, 0.7, 0],
    // ornamental: muchos adornos pequeños (melisma típico árabe)
    ornamental: [1.0, 0.4, 0.6, 0.5, 0.8, 0.4, 0.7, 0.5, 1.0, 0.45, 0.7, 0.55, 0.85, 0.4, 0.8, 0.6],
  };

  const GENRE_RHYTHM = {
    rock: ['pulse', 'dotted', 'anthem'],
    hardrock: ['anthem', 'pulse'],
    punk: ['straight', 'pulse'],
    metal: ['straight', 'dotted'],
    grunge: ['dotted', 'pulse'],
    funkrock: ['syncopated', 'pulse'],
    reggae: ['syncopated', 'sparse'],
    raggamuffin: ['syncopated', 'sparse'],
    ska: ['syncopated', 'pulse'],
    blues: ['dotted', 'sparse'],
    jazz: ['syncopated', 'dotted'],
    house: ['pulse', 'straight'],
    techno: ['straight', 'pulse'],
    trance: ['anthem', 'straight'],
    drumandbass: ['syncopated', 'dotted'], // clave canónica (antes 'dnb' = muerta)
    dubstep: ['sparse', 'dotted'],
    trap: ['syncopated', 'sparse'],
    // EDM extremos: relentless, sparse mecánico
    hardtechno: ['straight', 'pulse'],
    gabber: ['straight'],
    goa: ['pulse', 'anthem'],
    industrial: ['straight', 'sparse'],
    ambient: ['sparse'],
    lofi: ['sparse', 'dotted'],
    arabic: ['maqsum', 'baladi', 'ornamental'],
    default: ['pulse', 'anthem'],
  };

  const GENRE_CONTOUR = {
    rock: ['arch', 'callback', 'anthem'],
    hardrock: ['anthem', 'arch'],
    punk: ['ascending', 'callback'],
    metal: ['descending', 'zigzag'],
    grunge: ['descending', 'question'],
    funkrock: ['callback', 'zigzag'],
    reggae: ['arch', 'anchor'],
    // toasting: el gancho insiste en una nota ancla y rebota alrededor.
    raggamuffin: ['anchor', 'zigzag'],
    ska: ['arch', 'zigzag'],
    blues: ['question', 'descending'],
    jazz: ['question', 'callback', 'arch'],
    house: ['arch', 'callback'],
    techno: ['anchor', 'ascending'],
    trance: ['arch', 'ascending'],
    drumandbass: ['zigzag', 'arch'], // clave canónica (antes 'dnb' = muerta)
    dubstep: ['descending', 'anchor'],
    trap: ['anchor', 'zigzag'],
    // EDM extremos: hipnótico (anchor) o ascending (build infinito psy)
    hardtechno: ['anchor', 'ascending'],
    gabber: ['anchor'],
    goa: ['ascending', 'arch'],
    industrial: ['anchor', 'descending'],
    ambient: ['arch'],
    lofi: ['anchor', 'question'],
    // Árabe: prioriza arcos y callback (frase con respuesta en el taqsim)
    arabic: ['arch', 'callback', 'question'],
    default: ['arch', 'callback'],
  };

  // ============================================
  // ESTADO
  // ============================================

  const hookState = {
    currentHook: null,      // { pattern: [...], genre, contour, rhythm, createdAt }
    lastSongStartStep: -1,  // Para detectar canciones nuevas
    injectionCount: 0,      // Cuántas veces se ha reinyectado
  };

  // ============================================
  // GENERACIÓN DE HOOK
  // ============================================

  function pickFromList(list, bias = 0) {
    if (!Array.isArray(list) || list.length === 0) return null;
    const idx = Math.min(list.length - 1, Math.floor(tiradaDelCompas() * list.length + bias * 0.5));
    return list[Math.max(0, idx)];
  }

  function snapToScale(continuousValue, scale) {
    if (!Array.isArray(scale) || scale.length === 0) return 0;
    const maxSemitone = scale[scale.length - 1];
    const target = continuousValue * maxSemitone;
    let best = scale[0];
    let bestDist = Math.abs(target - best);
    for (const s of scale) {
      const d = Math.abs(target - s);
      if (d < bestDist) { best = s; bestDist = d; }
    }
    return best;
  }

  /**
   * Genera un nuevo hook para un género. Acepta overrides para poder
   * evolucionar el hook manteniendo contour O rhythm (ver evolveHookIncrementally).
   */
  function generateHook(genre, opts = {}) {
    const g = String(genre || 'default').toLowerCase();
    // ESCALA VIVA primero: HOOK_SCALES era fija por género e ignoraba la escala/tónica
    // de la canción (reroll) → trance/house (tabla MAYOR) metían 3ª/7ª mayores sobre
    // canción menor en cada estribillo, y en arabic inyectaba hijaz fijo con grados
    // ajenos al maqam rotado. El hook se regenera por canción (getCurrentHook), así que
    // captura la escala vigente tras el reroll. La tabla queda como fallback.
    const liveIntervals = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null)
      : null;
    const scale = (Array.isArray(liveIntervals) && liveIntervals.length >= 5)
      ? [...liveIntervals.map(Number).filter((n) => Number.isFinite(n) && n >= 0 && n < 12), 12]
      : (HOOK_SCALES[g] || HOOK_SCALES.default);
    const contourName = opts.contourName || pickFromList(GENRE_CONTOUR[g] || GENRE_CONTOUR.default, 0);
    const rhythmName = opts.rhythmName || pickFromList(GENRE_RHYTHM[g] || GENRE_RHYTHM.default, 0);
    const contour = HOOK_CONTOURS[contourName] || HOOK_CONTOURS.arch;
    const rhythm = HOOK_RHYTHMS[rhythmName] || HOOK_RHYTHMS.pulse;

    // Construir patrón de 16 steps
    const pattern = new Array(16).fill(null);
    const contourPoints = contour.length;

    for (let step = 0; step < 16; step++) {
      const velocity = rhythm[step] || 0;
      if (velocity <= 0) continue;

      // Interpolar posición en el contorno
      const pos = (step / 15) * (contourPoints - 1);
      const loIdx = Math.floor(pos);
      const hiIdx = Math.min(contourPoints - 1, loIdx + 1);
      const t = pos - loIdx;
      const contourValue = contour[loIdx] * (1 - t) + contour[hiIdx] * t;

      const offset = snapToScale(contourValue, scale);
      const accent = (step % 4 === 0) ? 1.05 : 1.0;

      pattern[step] = {
        offset,
        velocity: clamp(velocity * accent, 0.35, 1.15),
        duration: 0.55 + tiradaDelCompas() * 0.35,
      };
    }

    return {
      pattern,
      meta: {
        genre: g,
        contour: contourName,
        rhythm: rhythmName,
        createdAt: Date.now(),
      },
    };
  }

  /**
   * Evoluciona el hook de forma incremental — no lo reemplaza por completo.
   * Preserva parte de la identidad melódica mientras introduce variación.
   *   35%: cambiar solo el contorno (mantiene ritmo reconocible)
   *   30%: cambiar solo el ritmo (mantiene altura general)
   *   35%: regenerar completamente (como antes)
   * Si no hay hook previo, genera uno nuevo.
   */
  function evolveHookIncrementally(currentHook, genre) {
    if (!currentHook || !currentHook.meta) return generateHook(genre);

    const roll = tiradaDelCompas();
    if (roll < 0.35) {
      // Cambiar solo contorno
      const g = String(genre || 'default').toLowerCase();
      const contours = GENRE_CONTOUR[g] || GENRE_CONTOUR.default;
      const available = contours.filter((c) => c !== currentHook.meta.contour);
      const newContour = available.length ? pickFromList(available) : pickFromList(contours);
      return generateHook(genre, {
        contourName: newContour,
        rhythmName: currentHook.meta.rhythm,  // mantener ritmo
      });
    } else if (roll < 0.65) {
      // Cambiar solo ritmo
      const g = String(genre || 'default').toLowerCase();
      const rhythms = GENRE_RHYTHM[g] || GENRE_RHYTHM.default;
      const available = rhythms.filter((r) => r !== currentHook.meta.rhythm);
      const newRhythm = available.length ? pickFromList(available) : pickFromList(rhythms);
      return generateHook(genre, {
        contourName: currentHook.meta.contour,  // mantener contorno
        rhythmName: newRhythm,
      });
    }
    // Regeneración completa (fallback para frescura ocasional)
    return generateHook(genre);
  }

  /**
   * Obtiene el hook actual, creándolo si no existe o si la canción cambió.
   *
   * Antes el hook solo se regeneraba al cambiar de canción/género, lo que
   * causaba melodías estancadas en géneros sin sección-changes frecuentes
   * (dark, ambient, industrial, techno). Ahora también se regenera:
   *   - Cada N inyecciones (mantiene frescura sin cambio brusco)
   *   - Tras un tiempo máximo desde la última generación (seguridad)
   *
   * La regeneración puede forzarse llamando resetHook() o cambiando
   * state.autoComposerSongStartStep.
   */
  // Regenerar hook cada N inyecciones o cada 45s (lo que ocurra primero).
  // A ~1 inyección por chorus bar en géneros EDM esto rota el gancho
  // aproximadamente cada 12-16 bars (30-45s), evitando repetición percibida.
  // UN ESTRIBILLO QUE CAMBIA NO ES UN ESTRIBILLO (2026-08-31, oído: "les falta… tener un
  // estribillo memorable" como el del coche fantástico).
  //   El gancho se regeneraba por EDAD cada 45 segundos y por uso cada 14 inyecciones. Una
  // canción dura varios minutos: eso son tres o cuatro ganchos distintos dentro del MISMO
  // tema. Lo que hace memorable a un estribillo es volver IGUAL — es la repetición la que
  // lo fija en el oído, y aquí nunca llegaba a repetirse lo suficiente.
  //   La regeneración por CANCIÓN y por GÉNERO se mantiene intacta (songStartStep y genre,
  // abajo): cada tema estrena su gancho, que es lo correcto. Lo que se quita es que mute a
  // mitad de canción. La variedad la ponen la interpretación y las capas, no cambiarle la
  // melodía al estribillo cada 45 segundos.
  //   Knobs para volver atrás: window.HOOK_MAX_INJECTIONS y window.HOOK_MAX_AGE_MS.
  const HOOK_MAX_INJECTIONS = Number.isFinite(Number(window.HOOK_MAX_INJECTIONS))
    ? Number(window.HOOK_MAX_INJECTIONS) : 64;
  const HOOK_MAX_AGE_MS = Number.isFinite(Number(window.HOOK_MAX_AGE_MS))
    ? Number(window.HOOK_MAX_AGE_MS) : 600000;   // 10 min: en la práctica, toda la canción

  function getCurrentHook() {
    const state = window.state || {};
    const songStartStep = Number(state.autoComposerSongStartStep) || 0;
    const genre = String(state.autoComposerGenre || 'default').toLowerCase();
    const now = Date.now();

    const existing = hookState.currentHook;
    const ageMs = existing ? (now - Number(existing.meta?.createdAt || 0)) : Infinity;

    const needsNewHook = (
      !existing ||
      existing.meta.genre !== genre ||
      songStartStep !== hookState.lastSongStartStep ||
      hookState.injectionCount >= HOOK_MAX_INJECTIONS ||
      ageMs >= HOOK_MAX_AGE_MS
    );

    if (needsNewHook) {
      const reason = !existing ? 'inicial'
        : existing.meta.genre !== genre ? 'cambio-género'
        : songStartStep !== hookState.lastSongStartStep ? 'nueva-canción'
        : hookState.injectionCount >= HOOK_MAX_INJECTIONS ? `uso-repetido(${hookState.injectionCount})`
        : `edad(${Math.round(ageMs / 1000)}s)`;

      // Si el género cambia o es hook inicial → regenerar desde cero.
      // Si sigue el mismo género pero toca rotar por edad/uso → evolucionar
      // incrementalmente (preserva parte de la identidad melódica).
      const preserveIdentity = existing &&
        existing.meta.genre === genre &&
        songStartStep === hookState.lastSongStartStep;
      hookState.currentHook = preserveIdentity
        ? evolveHookIncrementally(existing, genre)
        : generateHook(genre);
      hookState.lastSongStartStep = songStartStep;
      hookState.injectionCount = 0;
      safeCall(window.autoDjLog,
        ` [HookEngine] Hook ${preserveIdentity ? 'evolucionado' : 'nuevo'} (${genre}/${hookState.currentHook.meta.contour}/${hookState.currentHook.meta.rhythm}) · ${reason}`);
    }

    return hookState.currentHook;
  }

  /**
   * Política: ¿debe inyectarse el hook ahora mismo?
   */
  function shouldInjectHookNow(sectionInfo, phase) {
    const state = window.state || {};
    // Opt-out explícito (habilitado por defecto en ambos modos: auto-composer y banda)
    if (state.autoComposerHookEngineEnabled === false) return false;

    const section = sectionInfo?.section || '';
    // Default 0.72 para que el hook tenga presencia real cuando se activa
    const hookAmount = Number(state.autoComposerHookAmount);
    const amount = Number.isFinite(hookAmount) ? hookAmount : 0.72;

    // Secciones donde el hook manda
    const hookPrimarySections = new Set(['chorus', 'peak', 'drop', 'final', 'solo']);
    const hookSecondarySections = new Set(['prechorus', 'bridge', 'build']);

    if (hookPrimarySections.has(section)) return amount > 0.2;
    if (hookSecondarySections.has(section)) return amount > 0.55;
    if (phase === 'peak' || phase === 'final') return amount > 0.35;

    return false;
  }

  /**
   * Inyecta el hook en clipNotes, transponiéndolo al acorde actual.
   * Mezcla con lo existente: reemplaza steps donde el hook tiene nota,
   * conserva los silencios del hook solo parcialmente para dejar groove.
   */
  function injectHookIntoClipNotes(clipNotes, rootMidi, options = {}) {
    if (!Array.isArray(clipNotes)) return 0;

    const hook = getCurrentHook();
    if (!hook || !Array.isArray(hook.pattern)) return 0;

    const blend = clamp(Number(options.blend) || 0.8, 0, 1);
    const velocityBoost = Number(options.velocityBoost) || 1.0;
    const baseRoot = Number(rootMidi) || 48;
    const state = window.state || {};
    const structuredLead = state.clipNotesSource === 'phrase-renderer'
      || (typeof window.isPhrasePlanRenderingActive === 'function' && window.isPhrasePlanRenderingActive('lead'));
    let injected = 0;

    for (let step = 0; step < Math.min(16, hook.pattern.length, clipNotes.length); step++) {
      const hookNote = hook.pattern[step];

      if (hookNote) {
        const currentEntry = clipNotes[step];
        if (structuredLead && (!currentEntry || !Number.isFinite(Number(currentEntry.midi)))) {
          continue;
        }
        // E5: blend asimétrico. En downbeats (steps 0, 4, 8, 12) el hook
        // manda con full blend (ancla rítmica). En offbeats y subdivisiones
        // el blend se reduce al 30% para dejar respirar las notas originales.
        // Así el hook "marca" el pulso sin aplastar el resto del riff.
        const isDownbeat = step % 4 === 0;
        const effectiveBlend = isDownbeat ? blend : blend * 0.3;

        if (tiradaDelCompas() < effectiveBlend) {
          const midi = clamp(baseRoot + hookNote.offset, 30, 90);
          const vel = clamp(hookNote.velocity * velocityBoost, 0.3, 1.15);
          // COORDINACIÓN CON EL LEAD (no solo en phrase-renderer): si en ESTE step ya hay
          // una nota del lead, el hook NO la pisa — filtra disonancia y se APILA como voz de
          // acorde (≤3). Si el step está vacío (hueco/silencio del lead), el hook lo RELLENA
          // → complementa en vez de competir. Antes esto solo pasaba con structuredLead; en
          // el resto el hook SOBRESCRIBÍA la melodía (la causa de "el hook choca con el
          // lead").
          const coordinateWithLead = currentEntry && Number.isFinite(Number(currentEntry.midi));
          if (coordinateWithLead || (structuredLead && currentEntry && Number.isFinite(Number(currentEntry.midi)))) {
            // FILTRO DE DISONANCIA (portado de apply-genre-hook): descartar la nota del
            // hook si forma semitono (2ªm/7ªM) con CUALQUIER voz del lead, y tope de 3
            // voces (antes 4 sin chequeo → clusters ásperos fusionados con el lead).
            const notasLead = Array.isArray(currentEntry.notes) && currentEntry.notes.length
              ? currentEntry.notes.filter(Number.isFinite)
              : [Number(currentEntry.midi)].filter(Number.isFinite);
            const formaSemitono = notasLead.some((voz) => {
              const intervaloReducido = Math.abs(midi - voz) % 12;
              return intervaloReducido === 1 || intervaloReducido === 11;
            });
            if (formaSemitono) continue; // dejar el lead limpio en este step
            const nextNotes = Array.isArray(currentEntry.notes) && currentEntry.notes.length
              ? Array.from(new Set([...currentEntry.notes, midi])).slice(0, 3)
              : [Number(currentEntry.midi), midi].filter(Number.isFinite);
            clipNotes[step] = {
              ...currentEntry,
              notes: nextNotes,
              velocity: Math.max(Number(currentEntry.velocity) || 0.7, vel),
              duration: Math.max(Number(currentEntry.duration) || 0.7, Number(hookNote.duration) || 0.7),
            };
          } else {
            clipNotes[step] = {
              midi,
              velocity: vel,
              duration: hookNote.duration,
            };
          }
          injected++;
        }
      }
    }

    if (injected > 0) hookState.injectionCount++;
    return injected;
  }

  /**
   * Fuerza regeneración del hook
   */
  function resetHook(reason) {
    hookState.currentHook = null;
    hookState.lastSongStartStep = -1;
    hookState.injectionCount = 0;
    safeCall(window.autoDjLog, ` [HookEngine] Hook reiniciado${reason ? ': ' + reason : ''}`);
  }

  /**
   * Estado diagnóstico
   */
  function getHookEngineStatus() {
    return {
      hasHook: !!hookState.currentHook,
      meta: hookState.currentHook?.meta || null,
      injectionCount: hookState.injectionCount,
      lastSongStartStep: hookState.lastSongStartStep,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const HookEngineModule = {
    getCurrentHook,
    generateHook,
    shouldInjectHookNow,
    injectHookIntoClipNotes,
    resetHook,
    getHookEngineStatus,
    HOOK_SCALES,
    HOOK_CONTOURS,
    HOOK_RHYTHMS,
  };

  window._autoDjHookEngine = HookEngineModule;

  // Exports públicos
  window.shouldInjectAutoDjHook = shouldInjectHookNow;
  window.injectAutoDjHook = injectHookIntoClipNotes;

  console.log('[AutoDjHookEngine] Modulo cargado');

})();

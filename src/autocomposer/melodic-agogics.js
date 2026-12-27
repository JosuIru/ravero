// ============================================================================
// AGÓGICA MELÓDICA GENERALIZADA — rubato dentro de la rejilla (dramaturgia F3-3)
// ----------------------------------------------------------------------------
// La capa de expresión que vive ENTRE los pasos (el "duende" que la cuantización
// mata) existía solo en celta (almaAtlantica, ATLANTIC_SOUL). Esto la generaliza
// a los géneros donde el rubato es idiomático — jazz/blues/soul/étnicos/clásica —
// con el MISMO transporte: escribe `note.microShift` (segundos), que
// track-step-trigger ya suma al tiempo de disparo acotado (−40..+80ms) de forma
// genre-agnóstica.
//
// El patrón (destilado de almaAtlantica):
//  - notas LARGAS y CADENCIAS se DEMORAN (el peso llega tarde: canto),
//  - notas cortas fuera de pulso se ADELANTAN (pickups que empujan),
//  - jitter determinista por posición (2º intérprete, no metrónomo roto).
//
// Y la lección del modo drive de celta ligada al EmotionDirector: en los VALLES
// el rubato respira pleno; hacia el CLÍMAX el timing se TENSA (menos rubato,
// más relentless) — la agógica también cuenta el arco.
//
// FUERA: electrónicos (su groove ES la rejilla), celta (ya tiene su alma con
// calibración propia), ingravidez (flotación propia).
//        window.MELODIC_AGOGICS_MS (def 18 — celta usa 26; aquí más sutil)
//        window.AGOGIC_GENRES (lista viva de géneros)
// ============================================================================
(() => {
  "use strict";

  const DEFAULT_AGOGIC_GENRES = new Set([
    "jazz", "blues", "soul", "bossanova", "latin", "salsa",
    "arabic", "balkan", "flamenco", "tango", "klezmer", "indian",
    "nativeamerican", "classical", "orchestral", "country", "bluegrass",
    // ── Añadidos 2026-07-28 (F1 del plan): géneros que respiran y no estaban ──
    // El criterio es el mismo que para los de arriba: música tocada por personas que
    // estiran y encogen el tiempo. La electrónica de rejilla NO entra a propósito.
    "acustico",     // el rubato ES el cantautor: la voz (aquí la guitarra que canta) se demora y empuja
    "celtic",       // los slow airs son casi rubato puro; hasta los reels no van clavados
    "gypsyswing",   // el manouche respira en intros y baladas, como el jazz del que viene
    "medieval",     // la monodia y el canto llano NO tienen pulso métrico fijo: es lo suyo
    "balkanbeats",  // fanfarria en vivo: nadie toca un aksak con metrónomo
    "cinematic",    // orchestral ya estaba; su hermano de familia se había quedado fuera
    "newage",       // tempo deliberadamente elástico
    "world",
  ]);

  function applyMelodicAgogicsToClipNotes(notes, options = {}) {
    if (!Array.isArray(notes) || !notes.length) return notes;
    const genreKey = String(window.state?.autoComposerGenre || "").toLowerCase();
    const agogicGenres = window.AGOGIC_GENRES instanceof Set
      ? window.AGOGIC_GENRES : DEFAULT_AGOGIC_GENRES;
    // FUSIÓN CON VOZ REAL (2026-08-27, "los fraseos un poco pobres"): el género es de
    // rejilla a propósito, pero cuando el lead es un banco real (cello/oud/ney cruzado)
    // la voz merece el rubato de los géneros tocados — la máquina sigue clavada, solo
    // respira la voz.
    const recetaAgogica = ((genreKey === 'fusion')
      && typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    const vozRealFusion = recetaAgogica
      && !/^(distorted|supersaw|pluck|acid|industrial-stab|organ|clavinet|rhodes)$/.test(String(recetaAgogica.lead || 'distorted'));
    if (!agogicGenres.has(genreKey) && !vozRealFusion) return notes;

    const stepsPerBar = Math.max(4, Math.round(Number(options.stepsPerBar) || 16));
    const clipStartBar = Math.max(0, Math.round(Number(options.startBar) || 0));
    const baseMsRaw = Number(window.MELODIC_AGOGICS_MS);
    // El Director Artístico (F5) escala el rubato según la intención: la íntima
    // respira libre (×1.35), la hipnótica/festiva lo contienen.
    const directorKnob = (typeof window.ArtisticDirector?.getKnob === "function")
      ? window.ArtisticDirector.getKnob("rubato", 1) : 1;
    let baseMs = (Number.isFinite(baseMsRaw) ? Math.max(0, Math.min(60, baseMsRaw)) : 18) * directorKnob;
    // TAQSIM RUBATO (Lote 3 largo): la receta árabe 'taqsim' es improvisación LIBRE sobre
    // bordón — sin percusión (el iqa calla) y con el tiempo que RESPIRA. La agógica de
    // banda (±18ms) se queda corta; ×2.6 → ±45ms, el rubato de un taqsim real, solo en
    // esa receta (el resto de arabic conserva su pulso).
    if ((genreKey === 'arabic')
        && String(window.state?.autoComposerSongRecipe?.name || '').toLowerCase() === 'taqsim') {
      baseMs = Math.min(48, baseMs * 2.6);
    }
    // INTRO LIBRE (2026-08-23): con la percusión callada en la intro de arabic/indian (ver
    // track-step-trigger INTRO_LIBRE), el lead que sigue a tempo de metrónomo delata que no
    // hay nadie improvisando. Mismo rubato que el taqsim, solo mientras el clip cae en la intro
    // (fase del compás DESTINO: los clips se escriben por adelantado).
    if ((/^(arabic|indian)$/.test(String(genreKey || '')))
        && typeof window.getAutoComposerPhaseAtBar === 'function') {
      const faseDestino = window.getAutoComposerPhaseAtBar(clipStartBar);
      if (faseDestino && String(faseDestino.key).toLowerCase() === 'intro') baseMs = Math.min(48, Math.max(baseMs, 18) * 2.6);
    }
    if (baseMs <= 0) return notes;

    // Tensión por compás (memoizada): el rubato respira en los valles y se tensa
    // hacia el clímax (mismo espíritu que CELTA_FIDDLE_DRIVE).
    const directorOn = typeof window.EmotionDirector?.atBar === "function";
    const tensionByBar = new Map();
    const rubatoScaleAtBar = (absoluteBar) => {
      if (!directorOn) return 1;
      if (!tensionByBar.has(absoluteBar)) {
        const t = Number(window.EmotionDirector.atBar(absoluteBar)?.tension);
        tensionByBar.set(absoluteBar, Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0.5);
      }
      return 1 - 0.5 * tensionByBar.get(absoluteBar);
    };

    // Último onset de cada compás (la cadencia local, que se demora).
    const lastStepByBar = new Map();
    for (const note of notes) {
      const noteStep = Number(note?.startStep);
      if (!note || !Number.isFinite(noteStep)) continue;
      const localBar = Math.floor(Math.max(0, noteStep) / stepsPerBar);
      if (!lastStepByBar.has(localBar) || noteStep > lastStepByBar.get(localBar)) {
        lastStepByBar.set(localBar, noteStep);
      }
    }

    for (const note of notes) {
      const noteStep = Number(note?.startStep);
      if (!note || !Number.isFinite(noteStep)) continue;
      const noteDur = Number(note.durationSteps) || 1;
      const localBar = Math.floor(Math.max(0, noteStep) / stepsPerBar);
      const rubatoScale = rubatoScaleAtBar(clipStartBar + localBar);
      let shiftMs = 0;
      if (noteStep === lastStepByBar.get(localBar)) {
        shiftMs += baseMs;                                  // cadencia: llega tarde, canta
      } else if (noteDur >= 4) {
        shiftMs += baseMs * 0.8;                            // nota larga: peso demorado
      } else if (noteDur <= 1 && (noteStep % 4) !== 0) {
        shiftMs -= baseMs * 0.6;                            // pickup corto: empuja adelante
      }
      // Jitter determinista por posición (mismo resultado al re-renderizar).
      const jitterSeed = ((clipStartBar * 13 + noteStep * 5) % 7) - 3;   // −3..+3
      shiftMs += jitterSeed * (baseMs * 0.1);
      if (!shiftMs) continue;
      // SUMAR, NUNCA ASIGNAR (2026-08-06, oído: "las guitarras de flamenco suenan
      // extrañas"). Los idiomas ornamentan DENTRO del pulso vía microShift: la gracia
      // del ligado flamenco vive ~18 ms ANTES de la principal, el rebote del mordente
      // a medio paso, la carrera del picado a fusas. Asignar aquí aplastaba todo eso
      // (dos notas del mismo paso reciben el MISMO jitter) → gracia y principal
      // sonaban EN EL MISMO INSTANTE: el ligado como cluster de 2ª, el mordente como
      // ataque doblado (phaser) y la carrera tartamuda a mitad de velocidad. Medido
      // en el snapshot de bulerías: pares con microShift idéntico (−0,0038 los dos).
      // El rubato se SUMA al ornamento y ambos sobreviven; track-step-trigger ya
      // acota el total (−40..+80 ms).
      note.microShift = (Number(note.microShift) || 0) + (shiftMs * rubatoScale) / 1000;   // segundos
    }
    return notes;
  }

  window.applyMelodicAgogicsToClipNotes = applyMelodicAgogicsToClipNotes;
})();

/**
 * AUTO-COMPOSER — FORMA DE CANCIÓN (SONG_SHAPE): clímax final + despedida.
 *
 * La "canción" del AutoDJ (ciclo de songLengthBars entre rerolls) moría de forma
 * plana: el último estribillo sonaba igual que el primero y el reroll cortaba en
 * seco a mitad de energía → "secuencia de secciones", no canción que va a algún
 * sitio. Esta capa añade el arco GLOBAL que faltaba encima del arco por sección
 * (SectionOrchestration/energy) y por frase (SHARED_PHRASE_ARC):
 *
 *  - CLÍMAX FINAL (último ~cuarto de canción, hasta ~2 compases del final):
 *    rampa de velocity hasta +7% — el final empuja más que el principio, como
 *    el último estribillo de una canción real.
 *  - DESPEDIDA (últimos ~2 compases): rampa de bajada hasta −22% — la canción
 *    SE VA en lugar de cortarse; el reroll entra sobre un final que respira.
 *
 * Se aplica como multiplicador ÚNICO en los triggers (melódicos Y batería):
 * toda la banda respira el mismo arco a la vez — coherente con la rejilla de
 * acentos compartida. La posición la publica run-bar (que ya computa el ciclo
 * de canción para el reroll); si PERIODIC_REROLL está apagado no hay posición
 * → multiplicador 1.0 (no-op limpio).
 *
 *        window.SONG_SHAPE_LIFT — override global del lift (sin poner, manda la
 *        window.SONG_SHAPE_FADE — override global del fade    tabla por género)
 * Diagnóstico: window.__songShapeForma() → la forma efectiva del género actual.
 */
(function() {
  'use strict';

  // FORMA POR GÉNERO (2026-07-31, plan de referentes H5): el arco era idéntico para
  // techno y para ambient — clímax clavado en 0.70 y despedida de 2 compases para
  // todos. La forma es parte de la identidad: el viaje hipnótico (rave melódico, techno de Detroit,
  // electrónica de piano y ruido) revienta TARDE; el himno de festival pide el pico antes y más alto; la
  // atmósfera no tiene clímax de velocity y se despide despacio; la clásica hace el
  // arco romántico (pico pronto, caída ceremoniosa). Números conservadores alrededor
  // del default histórico (0.70/2/0.07/0.22) — se afinan a oído.
  // Los knobs globales SONG_SHAPE_LIFT / SONG_SHAPE_FADE siguen mandando sobre la
  // tabla cuando están puestos (son la palanca en caliente del usuario).
  const FORMA_POR_FAMILIA = {
    electronic: { climaxStart: 0.72, farewellBars: 2, lift: 0.07, fade: 0.22 },
    urban:      { climaxStart: 0.70, farewellBars: 2, lift: 0.06, fade: 0.22 },
    band:       { climaxStart: 0.66, farewellBars: 2, lift: 0.09, fade: 0.25 },
    world:      { climaxStart: 0.68, farewellBars: 3, lift: 0.08, fade: 0.28 },
  };
  const FORMA_POR_GENERO = {
    // Hipnóticos: el pico llega tarde — el viaje ES el tema.
    techno: { climaxStart: 0.80, lift: 0.06 },
    minimal: { climaxStart: 0.82, lift: 0.04 },
    trance: { climaxStart: 0.78, lift: 0.10 },
    psytrance: { climaxStart: 0.80, lift: 0.08 },
    goa: { climaxStart: 0.80, lift: 0.08 },
    hardtechno: { climaxStart: 0.78 },
    // Festival: drop-céntrico — pico antes y más alto.
    edm: { climaxStart: 0.62, lift: 0.11 },
    // Sin ceremonia: pico corto y salida seca.
    punk: { climaxStart: 0.75, farewellBars: 1, fade: 0.15 },
    gabber: { climaxStart: 0.75, farewellBars: 1, fade: 0.15 },
    // Atmósfera: sin clímax de velocity; la despedida es larga y honda.
    ambient: { lift: 0, farewellBars: 4, fade: 0.35 },
    ingravidez: { lift: 0, farewellBars: 4, fade: 0.35 },
    sueno: { lift: 0, farewellBars: 4, fade: 0.40 },
    newage: { lift: 0.02, farewellBars: 4, fade: 0.35 },
    chillout: { lift: 0.03, farewellBars: 3, fade: 0.30 },
    // Arco romántico: clímax pronto, resolución ceremoniosa.
    classical: { climaxStart: 0.60, lift: 0.10, farewellBars: 3, fade: 0.30 },
    orchestral: { climaxStart: 0.60, lift: 0.10, farewellBars: 3, fade: 0.30 },
    cinematic: { climaxStart: 0.65, lift: 0.12, farewellBars: 3, fade: 0.30 },
  };
  function formaDeCancion() {
    const genero = String((window.state || {}).autoComposerGenre || "").toLowerCase();
    const familia = (typeof window.getGenreFamily === "function")
      ? window.getGenreFamily(genero) : "electronic";
    const base = FORMA_POR_FAMILIA[familia] || FORMA_POR_FAMILIA.electronic;
    // GÉNERO VIRTUAL (2026-08-25): sueño llega como 'ingravidez' → su fila (fade 0.40,
    // más honda que la de ingravidez) era inalcanzable. Mismo helper que artistic-director.
    const claveVirtualForma = (typeof window.claveGeneroVirtual === "function")
      ? window.claveGeneroVirtual(FORMA_POR_GENERO, genero) : genero;
    const propia = FORMA_POR_GENERO[claveVirtualForma] || FORMA_POR_GENERO[genero];
    return propia ? Object.assign({}, base, propia) : base;
  }
  // EL CLÍMAX LO DICE EL PLAN (2026-10-07, fase E2 del plan de compositores). La fracción fija de la
  // tabla de arriba y PlanDeCancion.climaxEnBar (donde disparan la apoteosis del tema, el drop y los
  // risers) no se hablaban: la música subía de intensidad en un sitio y "llegaba" en otro. Si hay
  // plan, el empuje empieza en SU clímax, pasado a fracción de la canción —no a compás absoluto: esta
  // forma lleva su propio reloj (barsAbs % songBars) y mezclar relojes es el bug de siempre—. La
  // tabla queda como respaldo para las canciones sin plan. Knob: window.CLIMAX_DEL_PLAN = false.
  function inicioDelClimax(forma) {
    if (window.CLIMAX_DEL_PLAN === false) return forma.climaxStart;
    try {
      const plan = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
      if (!plan || !Number.isFinite(plan.climaxEnBar) || !(plan.total > 0)) return forma.climaxStart;
      const fraccion = (plan.climaxEnBar - (Number(plan.inicio) || 0)) / plan.total;
      return Number.isFinite(fraccion) && fraccion > 0.25 && fraccion < 0.95 ? fraccion : forma.climaxStart;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'SongShape.inicioDelClimax');
      return forma.climaxStart;
    }
  }

  // La despedida va por COMPASES, no por progreso continuo — la posición se actualiza
  // POR COMPÁS, así que una rampa continua hasta progress=1 nunca alcanzaba el fondo
  // (el último compás quedaba en −7%).

  function updateSongShapePosition(barsAbs, songBars) {
    const state = window.state || {};
    const safeSongBars = Math.max(8, Math.round(Number(songBars) || 32));
    const barInSong = ((Math.round(Number(barsAbs) || 0) % safeSongBars) + safeSongBars) % safeSongBars;
    if (!state.autoComposerSongShape) state.autoComposerSongShape = { barInSong: 0, songBars: safeSongBars };
    state.autoComposerSongShape.barInSong = barInSong;
    state.autoComposerSongShape.songBars = safeSongBars;
  }

  function getSongShapeProgress01() {
    const shape = (window.state || {}).autoComposerSongShape;
    if (!shape || !Number.isFinite(shape.barInSong) || !Number.isFinite(shape.songBars) || shape.songBars <= 0) {
      return null;
    }
    return Math.max(0, Math.min(1, shape.barInSong / shape.songBars));
  }

  // ¿Estamos en el clímax final (último cuarto, antes de la despedida)? Lo consume la
  // capa creativa para RELAJAR la verja del hook: el último estribillo trae capa extra.
  function isSongClimax() {
    const shape = (window.state || {}).autoComposerSongShape;
    const progress = getSongShapeProgress01();
    if (progress === null || !shape) return false;
    const forma = formaDeCancion();
    return progress >= inicioDelClimax(forma) && (shape.songBars - shape.barInSong) > forma.farewellBars;
  }

  function getSongShapeVelocityMul() {
    const state = window.state || {};
    const shape = state.autoComposerSongShape;
    const progress = getSongShapeProgress01();
    if (progress === null) return 1;
    // INTRO SUAVE: los 2 primeros compases de la canción entran algo más ralos
    // (0.90 → 0.96) — la canción "entra" en vez de arrancar a tope tras la despedida
    // de la anterior. Complementa el contraste despedida→intro.
    if (shape.barInSong === 0) return 0.9;
    if (shape.barInSong === 1) return 0.96;
    const forma = formaDeCancion();
    const liftRaw = Number(window.SONG_SHAPE_LIFT);
    const lift = Number.isFinite(liftRaw) ? Math.max(0, Math.min(0.25, liftRaw)) : forma.lift;
    // Despedida (últimos forma.farewellBars compases): escalones por compás desde el
    // pico del clímax hasta 1−fade en el último compás antes del reroll.
    const barsLeft = shape.songBars - shape.barInSong;
    if (barsLeft <= forma.farewellBars) {
      const fadeRaw = Number(window.SONG_SHAPE_FADE);
      const fade = Number.isFinite(fadeRaw) ? Math.max(0, Math.min(0.6, fadeRaw)) : forma.fade;
      const t = (forma.farewellBars - barsLeft + 1) / forma.farewellBars; // penúltimo 0.5, último 1
      return (1 + lift) + ((1 - fade) - (1 + lift)) * t;
    }
    const climaxStart = inicioDelClimax(forma);
    if (progress < climaxStart) return 1;
    // Clímax: rampa lineal 1.0 → 1+lift a lo largo del tramo final (pre-despedida).
    const farewellStartProgress = (shape.songBars - forma.farewellBars) / shape.songBars;
    const t = (progress - climaxStart) / Math.max(0.01, farewellStartProgress - climaxStart);
    return 1 + lift * Math.max(0, Math.min(1, t));
  }

  window.__songShapeForma = formaDeCancion;
  window.updateSongShapePosition = updateSongShapePosition;
  window.getSongShapeProgress01 = getSongShapeProgress01;
  window.getSongShapeVelocityMul = getSongShapeVelocityMul;
  window.isSongClimax = isSongClimax;
  console.log('[AutoComposer.SongShape] Modulo cargado');
})();

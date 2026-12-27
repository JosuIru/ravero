/**
 * AUTO-COMPOSER — Bass Role (Fase 1) · app.js:28071
 * Genera bassNotesByStep segun el rol seleccionado (octave/walk/arpeggio/pedal/...).
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 4 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-bass-role') : Math.random());

  const CADENCE_ELIGIBLE_GENRES = new Set(['rock', 'punk', 'reggae', 'ska', 'pop', 'reggaeton', 'afrobeats', 'metal', 'synthwave', 'drill']);
  // Los hermanos del rock también cierran frase con el bajo (cobertura 07-25).
  ['hardrock', 'funkrock', 'grunge'].forEach((g) => CADENCE_ELIGIBLE_GENRES.add(g));

  function stableBassVariant(state, genreKey) {
    const song = Math.max(0, Math.round(Number(state.autoComposerSongCounter) || 0));
    const bar = Math.max(0, Math.round(Number(state.autoComposerBarCounter) || 0));
    let h = 2166136261 >>> 0;
    const src = `${genreKey || ''}:${song}:${Math.floor(bar / 4)}`;
    for (let i = 0; i < src.length; i += 1) {
      h ^= src.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function applyGenreBassIdiom(genreKey, role, step, root, scale, midi, variant) {
    const genre = String(genreKey || '').toLowerCase();
    const beatStep = step % 16;
    const scaleAt = (idx, fallback) => Number(scale[Math.max(0, Math.min(scale.length - 1, idx))]) || fallback;

    if (genre === 'country') {
      // A DOS (2026-09-07, oído: el bajo hacía walking): raíz en el 1, quinta en el 3 —el "boom"
      // del boom-chick, lo que toca un contrabajista de honky-tonk— y, en la variante impar, un
      // paso de escala en el último pulso que conduce al acorde siguiente.
      const quintaAbajo = root - 5;
      if (beatStep === 0 || beatStep === 4) return root;
      if (beatStep === 8 || beatStep === 10) return quintaAbajo;
      if (beatStep === 12) return (variant & 1) ? root + scaleAt(1, 2) : quintaAbajo;
      if (beatStep === 14) return (variant & 1) ? root + scaleAt(2, 4) : root;
      return root;
    }
    if (genre === 'reggae') {
      // One-drop/dub: mucho peso fuera del 1, aproximaciones a quinta/octava en offbeats.
      if (beatStep === 0 && role !== 'pedal') return root + ((variant & 1) ? 0 : 7);
      if (beatStep === 3 || beatStep === 11) return root + 12;
      if (beatStep === 6 || beatStep === 14) return root + 7;
      return midi;
    }
    if (genre === 'ska') {
      // Walking/upbeat rapido: raiz-quinta-octava con pasos diatonicos cortos.
      const pattern = [0, scaleAt(1, 2), 7, 12, 10, 7, scaleAt(2, 4), 0];
      return root + pattern[(Math.floor(beatStep / 2) + (variant % 3)) % pattern.length];
    }
    if (genre === 'blues') {
      const blue = [0, 3, 5, 6, 7, 10, 7, 5];
      return root + blue[(Math.floor(beatStep / 2) + (variant % 2)) % blue.length];
    }
    if (genre === 'jazz' || genre === 'bossanova') {
      const walk = [0, scaleAt(1, 2), scaleAt(2, 4), 5, 7, scaleAt(5, 9), 10, 11];
      const idx = (Math.floor(beatStep / 2) + Math.floor(variant / 3)) % walk.length;
      return root + walk[idx] + (beatStep === 14 && (variant & 1) ? -1 : 0);
    }
    if (genre === 'funk' || genre === 'soul' || genre === 'funkrock') {
      const funk = [0, 0, 7, 10, 12, 7, 5, 3];
      return root + funk[(beatStep + (variant % 5)) % funk.length];
    }
    if (genre === 'salsa' || genre === 'latin') {
      const tumbao = [0, 7, 12, 10, 7, 5, 3, 7];
      return root + tumbao[(Math.floor(beatStep / 2) + (variant % 4)) % tumbao.length];
    }
    if (genre === 'rock' || genre === 'hardrock' || genre === 'grunge') {
      const riff = genre === 'grunge'
        ? [0, 0, 7, 0, 10, 7, 0, -2]
        : [0, 0, 7, 12, 7, 5, 0, 7];
      return root + riff[(Math.floor(beatStep / 2) + (variant % 2)) % riff.length];
    }
    if (genre === 'punk') {
      return root + (beatStep % 4 === 0 ? 0 : (beatStep % 8 === 6 ? 7 : 0));
    }

    // ── COBERTURA 2026-07-25 (el bajo era la dimensión más pobre del motor: 25/100) ──
    // Hasta aquí el idioma cubría banda y latin; TODO lo demás —étnicos, orquestales,
    // urbanos, metal, atmósfera— caía al `return midi` genérico, es decir, al mismo bajo
    // para 40 géneros. Cada bloque de abajo es el gesto que define al instrumento grave
    // de ese idioma, no una variación de volumen.

    // MAQAM/RAGA: el grave es un BORDÓN. La tónica se sostiene y todo lo demás se mueve
    // por encima — mover la raíz rompería el maqam (ver la exención del detector de
    // choque vertical, donde el bordón contra la 2ª bemol es el color, no un fallo).
    if (genre === 'arabic' || genre === 'indian') {
      return root + (beatStep === 8 && (variant & 1) ? 7 : 0);
    }
    // NATIVE AMERICAN: pulso de tambor sobre la tónica, con la quinta como respiración.
    if (genre === 'nativeamerican') {
      return root + (beatStep % 8 === 4 ? 7 : 0);
    }
    // CELTA: raíz y quinta del BORDÓN (bouzouki/bodhrán). Sin cromatismos ni walking —
    // el movimiento melódico es de la tonada, no del grave.
    if (genre === 'celtic' || genre === 'celta') {   // typo sistémico celtic≠celta
      const bordon = [0, 0, 7, 0, 0, 7, 0, 7];
      return root + bordon[(Math.floor(beatStep / 2) + (variant % 2)) % bordon.length];
    }
    // MEDIEVAL: BORDÓN de organum — raíz y quinta sostenidas bajo la melodía modal. Es el
    // grave de la zanfona/organistrum y del cello en las reconstrucciones, y aún MÁS estático
    // que el celta (allí el empuje lo da la tonada; aquí la música es modal y sin tensión
    // tonal). Nada de sensibles ni cromatismos: la quinta abierta ES el sonido de la época.
    if (genre === 'medieval') {
      const bordonMedieval = [0, 0, 0, 7, 0, 0, 7, 0];
      return root + bordonMedieval[(Math.floor(beatStep / 2) + (variant % 2)) % bordonMedieval.length];
    }
    // WORLD: es un PARAGUAS, no un idioma, así que el gesto es deliberadamente el
    // denominador común de las músicas de raíz con armonía —raíz en el pulso, quinta en el
    // medio, octava para respirar— y no la firma de ninguna en concreto, que sería
    // inventarle una identidad que no tiene. Lo importante es que SIGA la progresión (lo
    // que lo separa del bordón), porque world sí trae 5 progresiones modales propias.
    if (genre === 'world') {
      if (beatStep === 0) return root;
      if (beatStep === 4 || beatStep === 12) return root + 7;
      if (beatStep === 8) return root + ((variant & 1) ? 12 : 0);
      return root;
    }
    // BALCÁNICO: OOM-PAH de tuba — raíz en el pulso, quinta en el contratiempo. Es la
    // firma rítmica de la banda de metales; sin esto el bajo balcánico era genérico.
    if (genre === 'balkan' || genre === 'balkanbeats') {
      return root + (beatStep % 4 === 0 ? 0 : (beatStep % 2 === 0 ? 7 : 12));
    }
    // GYPSY SWING: "la pompe" — raíz y quinta alternas a negras, empuje constante.
    if (genre === 'gypsyswing') {
      const pompe = [0, 7, 0, 7, 0, 7, 0, scaleAt(5, 9)];
      return root + pompe[(Math.floor(beatStep / 2) + (variant % 3)) % pompe.length];
    }
    // FLAMENCO: raíz y quinta marcando el compás; la 2ª bemol frigia aparece como
    // apoyatura en la vuelta (el color andaluz también en el grave).
    if (genre === 'flamenco') {
      const compas = [0, 0, 7, 0, 7, 0, 1, 0];
      return root + compas[(Math.floor(beatStep / 2) + (variant % 2)) % compas.length];
    }
    // RIDDIM DIGITAL (ragga/jungle/asian dub): el reggae pasado por la caja de ritmos —
    // el bajo hace la línea, con el hueco en el uno y octavas de rebote.
    if (genre === 'raggamuffin' || genre === 'jungle' || genre === 'asiandub') {
      if (beatStep === 0) return root + ((variant & 1) ? 0 : 12);
      if (beatStep === 6 || beatStep === 14) return root + 7;
      if (beatStep === 10) return root + 12;
      return midi;
    }
    // METAL: galope sobre la tónica (el pedal de semicorcheas de la mano derecha), con
    // la octava como respiración cada dos compases.
    if (genre === 'metal') {
      if (beatStep % 8 === 6) return root + 12;
      return root + (beatStep % 8 === 3 ? scaleAt(1, 2) : 0);
    }
    // TRAP / DRILL / HIP-HOP: el 808 es una NOTA LARGA con caída — raíz sostenida y
    // deslizamientos a la quinta/octava en los huecos, no un patrón de corcheas.
    if (genre === 'trap' || genre === 'drill' || genre === 'hiphop') {
      if (beatStep === 0 || beatStep === 8) return root;
      if (beatStep === 11) return root + ((variant & 1) ? 7 : 5);
      if (beatStep === 14) return root + 12;
      return midi;
    }
    // ORQUESTAL/CINE: el contrabajo sostiene la fundamental y se mueve por GRADOS en la
    // cadencia; nada de saltos ni síncopas.
    if (genre === 'classical' || genre === 'orchestral' || genre === 'cinematic') {
      if (beatStep === 0) return root;
      if (beatStep === 8) return root + 7;
      if (beatStep === 14) return root + scaleAt(6, 11) - 12;   // sensible que resuelve
      return midi;
    }
    // ATMÓSFERA: pedal inmóvil. El grave es una capa, no una línea.
    if (genre === 'ambient' || genre === 'newage' || genre === 'chillout' || genre === 'ingravidez') {
      return root + (beatStep === 8 && (variant & 1) ? 7 : 0);
    }
    return midi;
  }

  function applyAutoComposerBassRole(genreKey, intensity, isPhraseBoundary) {
    const state = window.state || {};
    const STEPS = window.STEPS || 16;
    const getEnergy01 = window.getAutoComposerEnergy01 || (() => 0.58);
    const getCadenceRoot = window.getAutoComposerCadenceRoot || ((root) => root);
    const buildScaleSteps = window.buildAutoComposerScaleSteps || (() => [0, 2, 4, 5, 7, 9, 11]);
    const pickBassRole = window.pickAutoComposerBassRole || (() => 'default');
    const applyTurnaround = window.applyAutoComposerBassTurnaround;

    // phrasePlan integration: si hay plan activo del lead, el bajo SIGUE la progresion.
    // Esto significa:
    //   - Regenerar bassNotesByStep cada bar con el degree del bar actual (no solo en boundary)
    //   - Reusar el rol de bajo asignado en el primer bar para toda la frase
    const planApi = window.autoComposerPhrasePlan;
    const plan = (planApi && typeof planApi.getPhrasePlan === 'function') ? planApi.getPhrasePlan('lead') : null;
    const planActive = Boolean(plan && plan.status === 'active');

    // LA VARA, ANTES DE TOCAR NADA (2026-08-29). Esta función es probabilística: sin plan
    // de frase sólo corre en fronteras y además pasa un dado. Medirla "a ojo" mirando
    // `bassNotesByStep` una vez por género da resultados CONTRARIOS entre pasadas — y un
    // diagnóstico entero construido sobre eso estuvo a punto de dejar aquí un `return 0`
    // que apagaba la línea de bajo de todos los géneros. Así que el motor lleva su propio
    // contador acumulado: quién sale por dónde, por género, a lo largo de minutos.
    // En consola: window.bassRoleStats()  ·  window.bassRoleStats(true) lo pone a cero.
    const stats = (window.__bassRoleStats = window.__bassRoleStats || { porGenero: Object.create(null) });
    const claveGenero = String(genreKey || '?').toLowerCase();
    const fila = (stats.porGenero[claveGenero] = stats.porGenero[claveGenero]
      || { llamadas: 0, salePorFrontera: 0, salePorDado: 0, saleSinGolpes: 0, escribe: 0, notas: 0 });
    fila.llamadas += 1;
    // BAJO DE PULSO SECUENCIADO (2026-09-01, oído en fusión: "el bajo no pega lo que está
    // haciendo" — desafinado + sin pocket + aburrido a la vez). El campo `pulso` de las
    // recetas (pursuit-theme lo declara desde el 08-30) NO TENÍA LECTOR — otra intención
    // muerta. Aquí nace, y lo comparten las caras MÁQUINA de fusión (French electro / disco de secuenciador:
    // el bajo es un secuenciador raíz-octava clavado a la rejilla, sin walk ni
    // cromatismos — la misma lista de caras que ya cambia keys/chords a synth): las
    // caras banda conservan su rol de funk. Knob: window.BASS_PULSO = false.
    const recetaBajo = (typeof window.getActiveSongRecipe === 'function')
      ? (window.getActiveSongRecipe() || {}) : {};
    const caraMaquinaFusion = claveGenero === 'fusion'
      && /^(bigbeat|rave|darkpop|psicobeat|indusjungle|hardtek|fundamental|digitalduro|ebm|electrofrances|sintenocturno|art)$/
        .test(String(recetaBajo.subgenre || '').toLowerCase());
    const bajoDePulso = window.BASS_PULSO !== false
      && (Number(recetaBajo.pulso) > 0 || caraMaquinaFusion);

    // Contrato original: solo corre en phrase boundary. Cuando phrasePlan gobierna, la
    // frecuencia debe ser por bar para seguir la progresion.
    if (!planActive && !isPhraseBoundary) { fila.salePorFrontera += 1; return 0; }

    const energy = getEnergy01();
    // Random filter: lo mantenemos en boundary; con planActive corremos siempre para seguir progresion
    // El pulso no tira dado: un secuenciador que a veces no entra no es un secuenciador.
    if (!planActive && !bajoDePulso && tiradaDelCompas() > (0.12 + intensity * 0.08 + energy * 0.22)) { fila.salePorDado += 1; return 0; }
    // LA REJILLA QUE SUENA, NO LA DECLARADA (2026-08-25, quienSono() del usuario en indian:
    // la pista `bass` repitiendo la nota 41 veintitantas veces seguidas).
    //
    // Hay DOS rejillas de bajo en el repo y no están alineadas:
    //   · `state.patterns.bass` — la de AUTO_COMPOSER_GENRE_PATTERNS (pattern-configs), que
    //     es la que el SECUENCIADOR consulta para decidir si dispara el bajo en un paso.
    //   · `state.autoComposerBassPattern` — la tabla propia de apply-bass.js, que es la que
    //     esta función usa para decidir DÓNDE escribe notas en bassNotesByStep.
    // Medido: de los 35 géneros presentes en ambas, solo TRES tienen la misma rejilla, y
    // otros 19 (indian, arabic, salsa, latin, flamenco, bossanova, orchestral…) ni
    // siquiera están en la segunda, así que caían a `mixed` — una síncopa de pop.
    //
    // El resultado es peor que "una figura distinta": los pasos donde el secuenciador SÍ
    // dispara pero esta rejilla no escribió nota llegan a triggerBass con
    // `bassNotesByStep[step]` vacío, y ahí cae al fallback de la raíz del acorde. O sea que
    // el bajo pierde su línea compuesta y repite la tónica — el 41 clavado de indian, cuyo
    // idioma (generarCompasIndian: sam, quinta, vuelta a Sa) sí tiene contorno.
    //
    // La autoridad tiene que ser la rejilla que SUENA: se escriben notas exactamente en los
    // pasos que el secuenciador va a disparar. El número de golpes no cambia (lo fija el
    // patrón vivo, con sus variantes por canción y su resiembra por género); lo que cambia
    // es que cada golpe lleve la nota que le toca en vez de la raíz repetida.
    // Knob: BASS_REJILLA_VIVA (inlineado el 2026-10-16: siempre activo) = false vuelve a la tabla de apply-bass.js.
    const rejillaViva = (Array.isArray(state.patterns?.bass)
      && state.patterns.bass.length >= STEPS)
      ? state.patterns.bass.slice(0, STEPS).map((v) => ((v === true || Number(v) > 0) ? 1 : 0))
      : null;
    const pattern = (rejillaViva && rejillaViva.some((v) => v === 1))
      ? rejillaViva
      : (Array.isArray(state.autoComposerBassPattern) && state.autoComposerBassPattern.length === STEPS
        ? state.autoComposerBassPattern
        : Array.from({ length: STEPS }, () => 0));
    const buildScale = buildScaleSteps;
    const scale = buildScale(state.autoComposerScale);

    // Calculo del root para ESTE bar:
    //   - Con phrasePlan activo: plan.root + scale[progression.degree] + rootOffset, clamp al rango de bajo.
    //   - Sin plan: comportamiento legacy (phraseRoot + cadenceRoot opcional).
    let root;
    if (planActive) {
      // El lead ya avanzo plan.barIndex, asi que el bar "actual" renderizado
      // corresponde a barIndex - 1 (ya committed). Min 0 por seguridad.
      const currentBarIdx = Math.max(0, plan.barIndex - 1);
      const prog = planApi.getProgressionForBar(plan, currentBarIdx);
      const planRoot = Number(plan.root) || 48;
      const degree = Number(prog?.degree) || 0;
      const len = scale.length;
      const semi = Number(scale[((degree % len) + len) % len]) || 0;
      // Bajo en REGISTRO GRAVE real (E1-A3, ~28-48 el root): antes se plegaba solo
      // hasta ≤60 (C4) y se clampaba a 72 → el walking aterrizaba en 59-60, registro de
      // CHELO, no de bajo, y encima en el hueco de muestras del contrabajo (falta el 59)
      // → "notas que suenan mal / atascado en 2 notas agudas / sordo". Plegamos a ≤48 y
      // clampamos el root a 28-48; los saltos de octava por step se capan luego a ≤57.
      let barRoot = planRoot + semi + (Number(prog?.rootOffset) || 0);
      // UNA SOLA AUTORIDAD ARMÓNICA (2026-08-29). Esta raíz se reconstruía aquí a mano
      // —tónica del PLAN + grado del PLAN— mientras el resto de la banda (get-instrument-midi,
      // el fallback de trigger-bass, los clips del arreglo) lee `getArrangementDiatonicChord`,
      // que ya resuelve de forma canónica: progresión CONGELADA de la canción → grados vivos
      // → tabla del género, sobre la tónica real (`autoComposerPhraseRoot`) y la escala del
      // AutoComposer. Dos fuentes de verdad para la misma canción.
      //
      // Y las dos piezas que reconstruía estaban rotas, medido:
      //   · `plan.barIndex` se queda CLAVADO EN 0 mientras el compás avanza (15, 16, 31,
      //     39, 40 …), así que getProgressionForBar devolvía siempre el grado del PRIMER
      //     compás del plan. El mismo fallo de reloj que el `currentBar` de trigger-bass,
      //     una capa más arriba.
      //   · la tónica del plan no es la de la canción: medido, rock plan=7 contra acorde=2
      //     y techno plan=4 contra acorde=9 — CINCO semitonos constantes en los dos. En
      //     minimal sí coinciden (100 %), y es justo donde el bajo se portaba mejor.
      //
      // El plan sigue mandando en todo lo demás (rol, contorno, octava, turnaround): esto
      // sólo le quita la potestad de inventar una tonalidad propia.
      if (typeof window.getArrangementDiatonicChord === 'function') {
        const pasosPorCompas = STEPS;
        const barVivo = Math.max(0, Math.floor((Number(state.playbackStepCounter) || 0) / pasosPorCompas));
        const acordeCanonico = window.getArrangementDiatonicChord(barVivo);
        if (Array.isArray(acordeCanonico) && Number.isFinite(Number(acordeCanonico[0]))) {
          // Sólo la CLASE: la octava la pone el plegado de abajo, que conoce el registro
          // real del bajo (28-48). Sin esto el bajo cantaría en la octava del acorde.
          const claseCanonica = ((Math.round(Number(acordeCanonico[0])) % 12) + 12) % 12;
          barRoot = 36 + claseCanonica;
        }
      }
      while (barRoot > 48) barRoot -= 12;
      while (barRoot < 28) barRoot += 12;
      root = Math.max(28, Math.min(48, Math.round(barRoot)));
    } else {
      const baseRoot = Math.max(28, Math.min(48, Number(state.autoComposerPhraseRoot) || 40));
      const cadenceRoot = getCadenceRoot(baseRoot, genreKey);
      const cadenceActive = CADENCE_ELIGIBLE_GENRES.has(genreKey) && energy >= 0.35;
      root = cadenceActive ? cadenceRoot : baseRoot;
      // LA MISMA AUTORIDAD TAMBIÉN SIN PLAN. Esta rama legacy usaba la TÓNICA de la
      // canción (phraseRoot) como raíz del compás — o sea, el bajo se quedaba en la tónica
      // mientras la progresión recorría sus grados. Medido: en rock, donde el plan NO está
      // activo y entra por aquí, la raíz del bajo coincidía con la del acorde vigente el
      // 4 % de las veces. El acorde canónico ya sabe qué grado toca en este compás.
      // La cadencia (getCadenceRoot) se respeta: es un gesto de final de frase deliberado
      // y sigue ganando cuando está activa.
      if (!cadenceActive
          && typeof window.getArrangementDiatonicChord === 'function') {
        const barVivoLegacy = Math.max(0, Math.floor((Number(state.playbackStepCounter) || 0) / STEPS));
        const acordeLegacy = window.getArrangementDiatonicChord(barVivoLegacy);
        if (Array.isArray(acordeLegacy) && Number.isFinite(Number(acordeLegacy[0]))) {
          const claseLegacy = ((Math.round(Number(acordeLegacy[0])) % 12) + 12) % 12;
          let rootLegacy = 36 + claseLegacy;
          while (rootLegacy > 48) rootLegacy -= 12;
          while (rootLegacy < 28) rootLegacy += 12;
          root = rootLegacy;
        }
      }
    }
    // Persistencia de rol durante la frase: con plan activo, el rol se elige una
    // sola vez por plan (bar 0) y se reusa hasta que el plan expire.
    let role;
    if (planActive) {
      if (!plan.bassRole) plan.bassRole = pickBassRole(genreKey);
      role = plan.bassRole;
    } else {
      role = pickBassRole(genreKey);
    }
    // INGRAVIDEZ receta 'dub': el bajo es un PEDAL de sub — la raíz sostenida una
    // octava abajo (zona sub), sin walking/arpegios/cromatismos: el grave redondo
    // e inmóvil del dub sobre el que rebotan los ecos del lead y los stabs.
    const songRecipeForBass = (String(genreKey || '').toLowerCase() === 'ingravidez'
      && typeof window.getActiveSongRecipe === 'function')
      ? window.getActiveSongRecipe() : null;
    if (bajoDePulso) role = 'pulso';
    if (songRecipeForBass && songRecipeForBass.name === 'dub') {
      role = 'pedal';
      root -= 12;
      while (root < 24) root += 12;
    }
    // REGISTRO DE SUB PARA EL GRAVE DELEGADO (2026-09-01, quienSono del usuario en acid:
    // el bajo clavado en 54/57 = A3, registro de melodía). La ventana de raíz 28-48 está
    // pensada para el contrabajo muestreado, pero en los géneros donde el grave lo lleva
    // el SINTETIZADOR (acid, dnb, dubstep, trance…) esa línea la toca un sub: con raíz
    // aguda (42-45) más los +7/+12 de los roles, el sub cantaba una octava de más.
    // Mismo criterio que la delegación (no una lista gemela): si el grave es del synth,
    // la raíz baja a la ventana 28-40 y los saltos del rol quedan por debajo de ~52.
    if (typeof window.elGraveLoLlevaElSintetico === 'function'
        && window.elGraveLoLlevaElSintetico('bass') && root > 40) {
      root -= 12;
    }
    state.autoComposerBassRole = role;
    if (!Array.isArray(state.bassNotesByStep) || state.bassNotesByStep.length !== STEPS) {
      state.bassNotesByStep = Array.from({ length: STEPS }, () => null);
    }

    let walkIdx = Math.floor(scale.length / 2);
    const direction = tiradaDelCompas() < 0.5 ? -1 : 1;
    const arpeggioNotes = scale.length >= 4 ? [0, scale[2], scale[4], scale[6] || 12] : [0, scale[2] || 3, scale[4] || 7, 12];

    const bassVariant = stableBassVariant(state, genreKey);
    for (let step = 0; step < STEPS; step += 1) {
      const hit = Number(pattern[step]) === 1;
      if (!hit) {
        state.bassNotesByStep[step] = null;
        continue;
      }
      const accent = step % 4 === 0;
      const beat = Math.floor(step / 4);
      let midi = root;

      if (role === 'pulso') {
        // Raíz-octava alternando por corcheas, recto: el idioma del secuenciador. Sin
        // pasar por applyGenreBassIdiom (re-sincoparía justo lo que este rol endereza).
        state.bassNotesByStep[step] = (() => {
          let n = root + ((Math.floor(step / 2) % 2 === 1) ? 12 : 0);
          while (n > 57) n -= 12;
          while (n < 28) n += 12;
          return n;
        })();
        continue;
      }
      if (role === 'octave') {
        const octavePattern = [0, 12, 0, 7, 0, 12, 7, 12];
        midi = root + octavePattern[step % 8];
      } else if (role === 'walk') {
        if (accent) walkIdx = Math.max(0, Math.min(scale.length - 1, walkIdx + direction));
        const cadenceTone = step % 4 === 0 ? 0 : (step % 4 === 1 ? 2 : (step % 4 === 2 ? 4 : 5));
        const scaleNote = scale[Math.max(0, Math.min(scale.length - 1, cadenceTone))];
        const chromatic = (step % 4 === 3 && tiradaDelCompas() < 0.4) ? (tiradaDelCompas() < 0.5 ? -1 : 1) : 0;
        midi = root + scaleNote + chromatic;
      } else if (role === 'syncopated') {
        const jumps = [0, 7, 12, 10, 5, 3, 7, 0];
        const pick = accent ? 0 : jumps[(step + Math.floor(intensity * 10)) % jumps.length];
        midi = root + pick;
      } else if (role === 'arpeggio') {
        const arpeggioIdx = step % arpeggioNotes.length;
        const octaveShift = beat % 2 === 1 && intensity > 0.5 ? 12 : 0;
        midi = root + arpeggioNotes[arpeggioIdx] + octaveShift;
      } else if (role === 'pedal') {
        const pedalVariation = step % 8 === 4 ? 12 : (step % 8 === 6 ? 7 : 0);
        midi = root + pedalVariation;
      } else if (role === 'chromatic') {
        const chromaticOffset = (step % 4) * direction;
        const targetNote = beat % 2 === 0 ? 0 : 7;
        midi = root + targetNote + chromaticOffset;
      } else {
        midi = root + (accent ? 0 : (step % 8 === 6 ? 7 : 0));
      }
      midi = applyGenreBassIdiom(genreKey, role, step, root, scale, midi, bassVariant);
      // Techo en 57 (A3) por el rango bien muestreado del contrabajo (huecos en 59 y 64) —
      // pero PLEGANDO por octavas, no recortando (2026-09-01, quienSono del usuario en
      // acid: "se ha roto la gramática"): el Math.min() de antes convertía los saltos de
      // octava en LA MISMA NOTA repetida en el techo (raíz 45 + 12 = 57, y 55 y 59
      // también acababan en 57): el contorno del rol desaparecía justo con las raíces
      // agudas. El pliegue conserva la clase de nota, que es lo que el rol quería decir.
      let notaBajo = Math.round(midi);
      while (notaBajo > 57) notaBajo -= 12;
      while (notaBajo < 28) notaBajo += 12;
      state.bassNotesByStep[step] = notaBajo;
    }
    if (state.autoComposerBassTurnaroundBarsLeft > 0 && typeof applyTurnaround === 'function') {
      applyTurnaround(state.bassNotesByStep, root, scale);
    }
    // Cuántas notas quedaron escritas de verdad: es el dato que importa (una pasada que
    // "corre" pero deja los 16 pasos a null no ha compuesto nada).
    const escritas = Array.isArray(state.bassNotesByStep)
      ? state.bassNotesByStep.filter((n) => Number(n) > 0).length : 0;
    if (escritas > 0) { fila.escribe += 1; fila.notas += escritas; } else { fila.saleSinGolpes += 1; }
    return 1;
  }

  // Lectura para consola y sondas. Devuelve una tabla por género con el porqué de cada
  // salida; con `reiniciar` a true pone los contadores a cero para empezar una ventana.
  function bassRoleStats(reiniciar) {
    const stats = window.__bassRoleStats || { porGenero: {} };
    const salida = {};
    for (const [genero, f] of Object.entries(stats.porGenero || {})) {
      salida[genero] = {
        llamadas: f.llamadas,
        'sale: no es frontera': f.salePorFrontera,
        'sale: dado': f.salePorDado,
        'corre pero 0 notas': f.saleSinGolpes,
        escribe: f.escribe,
        'notas/escritura': f.escribe ? Number((f.notas / f.escribe).toFixed(1)) : 0,
        '% que escribe': f.llamadas ? Number((f.escribe * 100 / f.llamadas).toFixed(1)) : 0,
      };
    }
    if (reiniciar) window.__bassRoleStats = { porGenero: Object.create(null) };
    return salida;
  }

  window.bassRoleStats = bassRoleStats;
  window.applyAutoComposerBassRole = applyAutoComposerBassRole;
  console.log('[AutoComposer.ApplyBassRole] Modulo cargado');
})();
